// ============================================================================
// SERVICIO DE AUTENTICACIÓN GOOGLE + CLOUD FIRESTORE (CON FALLBACK LOCAL DEV)
// ============================================================================

import { FIREBASE_CONFIG, HAS_CUSTOM_FIREBASE_OVERRIDE, PRIMARY_ADMIN_EMAIL, PRIMARY_ADMIN_EMAILS, isFirebaseConfigured } from './firebase-config.js';
import { DEFAULT_PROFILE_DATA, PROFILE_SCHEMA_VERSION } from './profile-data.js';

const LOCAL_KEYS = {
    APPLICATIONS: 'tiare_intranet_applications_v1',
    PROFILE: 'tiare_intranet_profile_v1',
    AI_SETTINGS: 'tiare_intranet_ai_settings_v1',
    AUTH_EMAILS: 'tiare_intranet_authorized_emails_v1',
    PUBLIC_MEDIA: 'tiare_intranet_public_media_v1'
};

const OWNER_PROJECT_ID = 'curriculum-efcdf';
const OWNER_PROD_HOST = 'tiareperezconcha.github.io';

const FIREBASE_SDK_VERSION = '10.14.1';

class IntranetStorageService {
    constructor() {
        this.mode = 'uninitialized'; // 'firebase' | 'local-demo'
        this.app = null;
        this.auth = null;
        this.db = null;
        this.fbAuth = null;
        this.fbStore = null;
        this.currentUser = null;
        this.isClonedInstance = false;
    }

    isLocalhost() {
        const h = window.location.hostname;
        return h === 'localhost' || h === '127.0.0.1' || window.location.protocol === 'file:';
    }

    async checkIsClonedUnconfigured() {
        if (HAS_CUSTOM_FIREBASE_OVERRIDE) return false;
        if (FIREBASE_CONFIG.projectId !== OWNER_PROJECT_ID) return false;
        const host = (window.location.hostname || '').toLowerCase();
        if (host === OWNER_PROD_HOST) return false;
        if (!this.isLocalhost()) return true;
        try {
            const res = await fetch('js/tiare-seed.local.js', { method: 'HEAD', cache: 'no-store' });
            return !res.ok;
        } catch {
            return true;
        }
    }

    isPrimaryAdmin(email = '') {
        const clean = String(email).trim().toLowerCase();
        return PRIMARY_ADMIN_EMAILS.some(admin => admin.toLowerCase() === clean);
    }

    async initFirebase() {
        if (!isFirebaseConfigured()) {
            return { configured: false, clonedTemplate: false };
        }
        const cloned = await this.checkIsClonedUnconfigured();
        if (cloned) {
            this.isClonedInstance = true;
            return { configured: false, clonedTemplate: true };
        }
        if (this.app) {
            return { configured: true, clonedTemplate: false };
        }

        const [appMod, authMod, storeMod] = await Promise.all([
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth.js`),
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`)
        ]);

        this.fbAuth = authMod;
        this.fbStore = storeMod;
        this.app = appMod.initializeApp(FIREBASE_CONFIG);
        this.auth = authMod.getAuth(this.app);
        this.db = storeMod.getFirestore(this.app);
        this.mode = 'firebase';

        return { configured: true };
    }

    /**
     * Escucha cambios de sesión en Firebase Auth y valida autorización estricta.
     */
    subscribeAuth(onAuthorized, onSignedOut, onDenied) {
        if (!this.auth || !this.fbAuth) return () => {};

        return this.fbAuth.onAuthStateChanged(this.auth, async (user) => {
            if (!user) {
                this.currentUser = null;
                onSignedOut();
                return;
            }

            const email = (user.email || '').trim().toLowerCase();
            try {
                const allowed = await this.checkEmailAuthorized(email);
                if (!allowed) {
                    await this.fbAuth.signOut(this.auth);
                    this.currentUser = null;
                    onDenied(email);
                    return;
                }

                this.currentUser = {
                    uid: user.uid,
                    email,
                    displayName: user.displayName || 'Tiare Pérez Concha',
                    photoURL: user.photoURL || '',
                    isPrimaryAdmin: this.isPrimaryAdmin(email),
                    mode: 'firebase'
                };
                onAuthorized(this.currentUser);
            } catch (err) {
                console.error('Error verificando autorización:', err);
                await this.fbAuth.signOut(this.auth);
                this.currentUser = null;
                onDenied(email, err.message);
            }
        });
    }

    async signInWithGoogle() {
        await this.initFirebase();
        const provider = new this.fbAuth.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await this.fbAuth.signInWithPopup(this.auth, provider);
    }

    async signOut() {
        if (this.mode === 'firebase' && this.auth && this.fbAuth) {
            await this.fbAuth.signOut(this.auth);
        }
        this.currentUser = null;
    }

    /**
     * Activa modo prueba local / plantilla cuando Firebase aún no está conectado.
     */
    enterLocalPreviewMode() {
        this.mode = 'local-demo';
        this.currentUser = {
            uid: 'local-preview',
            email: this.isClonedInstance ? 'sin-bd-conectada@local' : PRIMARY_ADMIN_EMAIL,
            displayName: this.isClonedInstance ? 'Modo Plantilla Local (Sin BD)' : 'Modo Local',
            photoURL: '',
            isPrimaryAdmin: true,
            mode: 'local-demo'
        };
        return this.currentUser;
    }

    async checkEmailAuthorized(email) {
        const clean = String(email || '').trim().toLowerCase();
        if (!clean) return false;
        if (this.isPrimaryAdmin(clean)) return true;

        if (this.mode === 'firebase' && this.db) {
            const docRef = this.fbStore.doc(this.db, 'authorized_emails', clean);
            const snap = await this.fbStore.getDoc(docRef);
            return snap.exists();
        }
        return false;
    }

    // ==================== CORREOS AUTORIZADOS ====================

    async listAuthorizedEmails() {
        if (this.isClonedInstance && this.mode !== 'firebase') {
            return [];
        }
        const primaryEntries = PRIMARY_ADMIN_EMAILS.map(email => ({
            email,
            role: 'admin',
            label: 'Administradora principal (permanente)'
        }));

        if (this.mode === 'firebase' && this.db) {
            if (!this.currentUser?.isPrimaryAdmin) {
                return primaryEntries;
            }
            const snap = await this.fbStore.getDocs(this.fbStore.collection(this.db, 'authorized_emails'));
            const extras = [];
            snap.forEach(d => {
                if (!this.isPrimaryAdmin(d.id)) {
                    extras.push({ email: d.id, ...d.data() });
                }
            });
            extras.sort((a, b) => (a.email > b.email ? 1 : -1));
            return [...primaryEntries, ...extras];
        }

        const raw = localStorage.getItem(LOCAL_KEYS.AUTH_EMAILS);
        const extras = (raw ? JSON.parse(raw) : []).filter(e => !this.isPrimaryAdmin(e.email));
        return [...primaryEntries, ...extras];
    }

    async addAuthorizedEmail(email, note = '') {
        if (!this.currentUser?.isPrimaryAdmin) {
            throw new Error('Solo la cuenta administradora principal puede agregar correos autorizados.');
        }
        const clean = String(email || '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
            throw new Error('Ingresa un correo electrónico válido.');
        }
        if (this.isPrimaryAdmin(clean)) {
            throw new Error('Ese correo ya es la cuenta administradora principal.');
        }

        const record = {
            email: clean,
            note: note.trim() || 'Cuenta secundaria autorizada',
            addedBy: PRIMARY_ADMIN_EMAIL,
            addedAt: new Date().toISOString()
        };

        if (this.mode === 'firebase' && this.db) {
            const docRef = this.fbStore.doc(this.db, 'authorized_emails', clean);
            await this.fbStore.setDoc(docRef, record);
            return record;
        }

        const current = (await this.listAuthorizedEmails()).filter(e => e.role !== 'admin');
        const next = [...current.filter(e => e.email !== clean), record];
        localStorage.setItem(LOCAL_KEYS.AUTH_EMAILS, JSON.stringify(next));
        return record;
    }

    async removeAuthorizedEmail(email) {
        if (!this.currentUser?.isPrimaryAdmin) {
            throw new Error('Solo la cuenta administradora principal puede revocar accesos.');
        }
        const clean = String(email || '').trim().toLowerCase();
        if (this.isPrimaryAdmin(clean)) {
            throw new Error('No puedes eliminar la cuenta administradora principal.');
        }

        if (this.mode === 'firebase' && this.db) {
            await this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'authorized_emails', clean));
            return;
        }

        const current = (await this.listAuthorizedEmails()).filter(e => e.role !== 'admin' && e.email !== clean);
        localStorage.setItem(LOCAL_KEYS.AUTH_EMAILS, JSON.stringify(current));
    }

    // ==================== HISTORIAL DE POSTULACIONES ====================

    async listApplications() {
        if (this.mode === 'firebase' && this.db) {
            const q = this.fbStore.query(
                this.fbStore.collection(this.db, 'applications'),
                this.fbStore.orderBy('createdAt', 'desc')
            );
            const snap = await this.fbStore.getDocs(q);
            const items = [];
            snap.forEach(d => items.push({ id: d.id, ...d.data() }));
            return items;
        }

        const raw = localStorage.getItem(LOCAL_KEYS.APPLICATIONS);
        const items = raw ? JSON.parse(raw) : [];
        return items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    async saveApplication(appData) {
        const now = new Date().toISOString();
        const id = appData.id || `app_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const payload = {
            ...appData,
            id,
            createdAt: appData.createdAt || now,
            updatedAt: now
        };

        if (this.mode === 'firebase' && this.db) {
            await this.fbStore.setDoc(this.fbStore.doc(this.db, 'applications', id), payload, { merge: true });
            return payload;
        }

        const list = await this.listApplications();
        const idx = list.findIndex(item => item.id === id);
        if (idx >= 0) {
            list[idx] = payload;
        } else {
            list.unshift(payload);
        }
        localStorage.setItem(LOCAL_KEYS.APPLICATIONS, JSON.stringify(list));
        return payload;
    }

    async updateApplicationFields(id, partialFields) {
        const updatedAt = new Date().toISOString();
        if (this.mode === 'firebase' && this.db) {
            await this.fbStore.setDoc(
                this.fbStore.doc(this.db, 'applications', id),
                { ...partialFields, updatedAt },
                { merge: true }
            );
            return;
        }

        const list = await this.listApplications();
        const idx = list.findIndex(item => item.id === id);
        if (idx >= 0) {
            list[idx] = { ...list[idx], ...partialFields, updatedAt };
            localStorage.setItem(LOCAL_KEYS.APPLICATIONS, JSON.stringify(list));
        }
    }

    async deleteApplication(id) {
        if (this.mode === 'firebase' && this.db) {
            await this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'applications', id));
            return;
        }

        const list = (await this.listApplications()).filter(item => item.id !== id);
        localStorage.setItem(LOCAL_KEYS.APPLICATIONS, JSON.stringify(list));
    }

    // ==================== PERFIL MAESTRO & PORTFOLIO PÚBLICO ====================

    async loadProfile() {
        const defaults = structuredClone(DEFAULT_PROFILE_DATA);

        if (this.mode === 'firebase' && this.db) {
            const snap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'profile', 'master'));
            if (snap.exists()) {
                return { ...defaults, ...snap.data(), isTemplate: false };
            }
            return defaults;
        }

        const raw = localStorage.getItem(LOCAL_KEYS.PROFILE);
        if (raw) {
            try {
                return { ...defaults, ...JSON.parse(raw), isTemplate: false };
            } catch {
                return defaults;
            }
        }
        return defaults;
    }

    async saveProfile(profile, options = {}) {
        const { createBackup = true, backupReason = 'Antes de guardar cambios' } = options;
        if (createBackup) {
            try {
                const currentInDb = await this.loadProfile();
                const hasExistingData = Boolean(
                    currentInDb?.personal?.fullName ||
                    (currentInDb?.experiences || []).length ||
                    (currentInDb?.projects || []).length
                );
                if (hasExistingData) {
                    await this.saveProfileBackup(currentInDb, backupReason);
                }
            } catch (bkErr) {
                console.warn('No se pudo crear snapshot de rollback previo:', bkErr);
            }
        }

        const cleanProfile = {
            ...profile,
            isTemplate: false,
            profileVersion: PROFILE_SCHEMA_VERSION,
            updatedAt: new Date().toISOString()
        };
        if (this.mode === 'firebase' && this.db) {
            await this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile', 'master'), cleanProfile);
            return cleanProfile;
        }
        localStorage.setItem(LOCAL_KEYS.PROFILE, JSON.stringify(cleanProfile));
        return cleanProfile;
    }

    async listProfileBackups() {
        if (this.mode === 'firebase' && this.db) {
            const snap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'profile', 'backups'));
            if (snap.exists()) {
                return Array.isArray(snap.data().snapshots) ? snap.data().snapshots : [];
            }
            return [];
        }
        try {
            const raw = localStorage.getItem('tiare_intranet_profile_backups_v1');
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    }

    async saveProfileBackup(profileSnapshot, reason = 'Respaldo automático') {
        const currentList = await this.listProfileBackups();
        const entry = {
            id: `bk_${Date.now()}`,
            savedAt: new Date().toISOString(),
            reason,
            summaryLabel: `${profileSnapshot?.personal?.fullName || 'Perfil'} · ${(profileSnapshot?.experiences || []).length} exp · ${(profileSnapshot?.projects || []).length} proy`,
            profile: structuredClone(profileSnapshot)
        };

        // Mantener hasta 5 versiones, cuidando el límite de 1 MB por documento en Firestore
        let nextList = [entry, ...currentList].slice(0, 5);
        while (nextList.length > 1 && JSON.stringify({ snapshots: nextList }).length > 820000) {
            nextList.pop();
        }
        // Si aun con 1 snapshot pesa demasiado por archivos adjuntos muy pesados, aligerar dataUrls en el respaldo
        if (JSON.stringify({ snapshots: nextList }).length > 850000 && nextList[0]?.profile?.certifications) {
            nextList[0].profile.certifications = nextList[0].profile.certifications.map(c => ({
                ...c,
                fileDataUrl: undefined
            }));
        }

        if (this.mode === 'firebase' && this.db) {
            await this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile', 'backups'), {
                snapshots: nextList,
                updatedAt: new Date().toISOString()
            });
            return nextList;
        }
        localStorage.setItem('tiare_intranet_profile_backups_v1', JSON.stringify(nextList));
        return nextList;
    }

    async restoreProfileBackup(backupId) {
        const list = await this.listProfileBackups();
        const target = list.find(b => b.id === backupId);
        if (!target?.profile) {
            throw new Error('No se encontró la versión de respaldo seleccionada.');
        }
        const restored = await this.saveProfile(target.profile, {
            createBackup: true,
            backupReason: 'Antes de restaurar versión anterior'
        });
        await this.publishPublicPortfolio(restored);
        return restored;
    }

    async publishPublicPortfolio(profile) {
        const publicPayload = {
            personal: { ...(profile.personal || {}) },
            summaryBase: profile.summaryBase || '',
            portfolioHeroBio: profile.portfolioHeroBio || profile.summaryBase || '',
            portfolioStats: Array.isArray(profile.portfolioStats) ? profile.portfolioStats : [],
            skillCategories: Array.isArray(profile.skillCategories) ? profile.skillCategories : [],
            techStackCards: Array.isArray(profile.techStackCards) ? profile.techStackCards : [],
            experiences: Array.isArray(profile.experiences) ? profile.experiences : [],
            projects: Array.isArray(profile.projects) ? profile.projects : [],
            education: Array.isArray(profile.education) ? profile.education : [],
            certifications: Array.isArray(profile.certifications) ? profile.certifications : [],
            languages: Array.isArray(profile.languages) ? profile.languages : [],
            design: profile.design && typeof profile.design === 'object' ? { ...profile.design } : null,
            publishedAt: new Date().toISOString()
        };

        if (this.mode === 'firebase' && this.db) {
            await this.fbStore.setDoc(this.fbStore.doc(this.db, 'public_portfolio', 'main'), publicPayload);
        }
        try {
            localStorage.setItem('tiare_intranet_public_portfolio_v1', JSON.stringify(publicPayload));
        } catch {}
        return publicPayload;
    }

    async loadPublicMedia() {
        if (this.mode === 'firebase' && this.db) {
            try {
                const snap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'public_portfolio', 'media'));
                if (snap.exists()) return snap.data();
            } catch (err) {
                console.warn('No se pudo leer public_portfolio/media:', err.message);
            }
            return {};
        }
        try {
            const raw = localStorage.getItem(LOCAL_KEYS.PUBLIC_MEDIA);
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    }

    async savePublicMedia(mediaPayload = {}) {
        const clean = {
            photoDataUrl: mediaPayload.photoDataUrl || '',
            photoFileName: mediaPayload.photoFileName || '',
            cvPdfDataUrl: mediaPayload.cvPdfDataUrl || '',
            cvPdfFileName: mediaPayload.cvPdfFileName || '',
            updatedAt: new Date().toISOString()
        };
        if (JSON.stringify(clean).length > 960000) {
            throw new Error('La suma de Foto + CV PDF supera el límite de 950 KB de Cloud Firestore. Comprime el PDF o usa una URL externa.');
        }
        if (this.mode === 'firebase' && this.db) {
            await this.fbStore.setDoc(this.fbStore.doc(this.db, 'public_portfolio', 'media'), clean);
        }
        try {
            localStorage.setItem(LOCAL_KEYS.PUBLIC_MEDIA, JSON.stringify(clean));
        } catch {}
        return clean;
    }

    // ==================== CONFIGURACIÓN IA OPCIONAL ====================

    async loadAISettings() {
        const defaults = {
            provider: 'gemini',
            apiKey: '',
            model: 'gemini-3.5-flash-lite',
            language: 'es'
        };
        const normalizeModel = (cfg) => {
            const deprecated = ['gemini-1.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash'];
            if (cfg.provider === 'gemini' && (!cfg.model || deprecated.includes(cfg.model))) {
                return { ...cfg, model: 'gemini-3.5-flash-lite' };
            }
            return cfg;
        };

        if (this.mode === 'firebase' && this.db) {
            const snap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'settings', 'ai'));
            if (snap.exists()) {
                const merged = normalizeModel({ ...defaults, ...snap.data() });
                if (merged.model !== snap.data().model) {
                    await this.saveAISettings(merged);
                }
                return merged;
            }
            return defaults;
        }
        const raw = localStorage.getItem(LOCAL_KEYS.AI_SETTINGS);
        return raw ? normalizeModel({ ...defaults, ...JSON.parse(raw) }) : defaults;
    }

    async saveAISettings(settings) {
        const payload = { ...settings, updatedAt: new Date().toISOString() };
        if (this.mode === 'firebase' && this.db) {
            await this.fbStore.setDoc(this.fbStore.doc(this.db, 'settings', 'ai'), payload);
            return payload;
        }
        localStorage.setItem(LOCAL_KEYS.AI_SETTINGS, JSON.stringify(payload));
        return payload;
    }
}

export const storageService = new IntranetStorageService();
