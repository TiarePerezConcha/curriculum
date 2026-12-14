// ============================================================================
// SERVICIO DE AUTENTICACIÓN GOOGLE + CLOUD FIRESTORE (CON FALLBACK LOCAL DEV)
// ============================================================================

import { FIREBASE_CONFIG, HAS_CUSTOM_FIREBASE_OVERRIDE, PRIMARY_ADMIN_EMAIL, PRIMARY_ADMIN_EMAILS, isFirebaseConfigured } from './firebase-config.js';
import { DEFAULT_PROFILE_DATA, PROFILE_SCHEMA_VERSION } from './profile-data.js';

const LOCAL_KEYS = {
    APPLICATIONS: 'tiare_intranet_applications_v1',
    APP_STATUSES: 'tiare_intranet_app_statuses_v1',
    APP_OFFERS: 'tiare_intranet_app_offers_v1',
    APP_DOCUMENTS: 'tiare_intranet_app_documents_v1',
    APP_INTERVIEWS: 'tiare_intranet_app_interviews_v1',
    APP_STUDY_NOTES: 'tiare_intranet_app_study_notes_v1',
    PROFILE: 'tiare_intranet_profile_v1',
    PROFILE_SECTIONS: 'tiare_intranet_profile_sections_v1',
    PROFILE_BACKUPS: 'tiare_intranet_profile_backups_v2',
    PUBLIC_ATTACHMENTS: 'tiare_intranet_public_attachments_v1',
    AI_SETTINGS: 'tiare_intranet_ai_settings_v1',
    AUTH_EMAILS: 'tiare_intranet_authorized_emails_v1',
    PUBLIC_MEDIA: 'tiare_intranet_public_media_v1'
};

export const APPLICATION_STATUS_CATALOG = [
    { id: 'postulada',          label: 'Postulada',          color: 'blue',    isInterviewEligible: false, sortOrder: 1 },
    { id: 'borrador',           label: 'Borrador',           color: 'slate',   isInterviewEligible: false, sortOrder: 2 },
    { id: 'en_revision',        label: 'En revisión',        color: 'amber',   isInterviewEligible: false, sortOrder: 3 },
    { id: 'simular_entrevista', label: 'Simular entrevista', color: 'fuchsia', isInterviewEligible: true,  sortOrder: 4 },
    { id: 'entrevista',         label: 'Entrevista',         color: 'purple',  isInterviewEligible: true,  sortOrder: 5 },
    { id: 'prueba_tecnica',     label: 'Prueba técnica',     color: 'indigo',  isInterviewEligible: true,  sortOrder: 6 },
    { id: 'oferta',             label: 'Oferta',             color: 'emerald', isInterviewEligible: false, sortOrder: 7 },
    { id: 'descartada',         label: 'Descartada',         color: 'rose',    isInterviewEligible: false, sortOrder: 8 }
];

function statusLabelToId(labelOrId = 'Postulada') {
    const raw = String(labelOrId || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const found = APPLICATION_STATUS_CATALOG.find(s =>
        s.id === raw ||
        s.label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') === raw
    );
    return found ? found.id : 'postulada';
}

function statusIdToLabel(statusId, fallbackLabel = 'Postulada') {
    const found = APPLICATION_STATUS_CATALOG.find(s => s.id === statusId);
    return found ? found.label : (fallbackLabel || 'Postulada');
}

/**
 * Limpia campos pesados/binarios innecesarios de un cvSnapshot antes de guardarlo
 * en la colección externa `application_documents/{appId}`.
 */
function stripHeavyFieldsFromSnapshot(snap) {
    if (!snap || typeof snap !== 'object') return null;
    const clone = structuredClone(snap);
    if (clone.personal) {
        delete clone.personal.photoDataUrl;
        delete clone.personal.cvPdfDataUrl;
        delete clone.personal.customSocials;
    }
    if (Array.isArray(clone.certifications)) {
        clone.certifications = clone.certifications.map(c => ({
            name: c.name || '',
            issuer: c.issuer || ''
        }));
    }
    if (Array.isArray(clone.education)) {
        clone.education = clone.education.map(e => ({
            degree: e.degree || '',
            institution: e.institution || '',
            period: e.period || '',
            status: e.status || ''
        }));
    }
    return clone;
}

function readLocalMap(key) {
    try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

function writeLocalMap(key, mapObj) {
    try {
        localStorage.setItem(key, JSON.stringify(mapObj));
    } catch (err) {
        console.warn(`No se pudo escribir ${key} en localStorage:`, err.message);
    }
}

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
        this.needsRulesUpdate = false;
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

    // ==================== HISTORIAL DE POSTULACIONES (ESQUEMA 3NF NORMALIZADO) ====================

    _isPermissionDenied(err) {
        const code = String(err?.code || '').toLowerCase();
        const msg = String(err?.message || '').toLowerCase();
        return code.includes('permission-denied') || msg.includes('missing or insufficient permissions');
    }

    async ensureApplicationStatusesSeeded() {
        if (this.mode === 'firebase' && this.db) {
            try {
                const snap = await this.fbStore.getDocs(this.fbStore.collection(this.db, 'application_statuses'));
                if (snap.size < APPLICATION_STATUS_CATALOG.length) {
                    const now = new Date().toISOString();
                    await Promise.all(
                        APPLICATION_STATUS_CATALOG.map(st =>
                            this.fbStore.setDoc(
                                this.fbStore.doc(this.db, 'application_statuses', st.id),
                                { ...st, updatedAt: now },
                                { merge: true }
                            )
                        )
                    );
                    return true;
                }
            } catch (err) {
                if (this._isPermissionDenied(err)) this.needsRulesUpdate = true;
            }
            return false;
        }
        const map = {};
        APPLICATION_STATUS_CATALOG.forEach(s => { map[s.id] = s; });
        writeLocalMap(LOCAL_KEYS.APP_STATUSES, map);
        return false;
    }

    _extractHeaderFlags(appData = {}) {
        return {
            hasPdf: Boolean(appData.hasPdf || appData.pdfBase64),
            pdfSizeKb: Number(appData.pdfSizeKb || 0),
            hasCoverLetter: Boolean(appData.hasCoverLetter || (appData.coverLetter && String(appData.coverLetter).trim())),
            hasOutreachMessages: Boolean(
                appData.hasOutreachMessages ||
                (appData.linkedinMessage && String(appData.linkedinMessage).trim()) ||
                (appData.emailMessage && String(appData.emailMessage).trim())
            ),
            studyNotesCount: Array.isArray(appData.studyNotes)
                ? appData.studyNotes.length
                : Number(appData.studyNotesCount || 0)
        };
    }

    _splitApplicationPayload(appData = {}, id, now) {
        const flags = this._extractHeaderFlags(appData);
        const statusId = statusLabelToId(appData.statusId || appData.status || 'Postulada');

        // Cabecera 3NF ultra-liviana (sin textos largos de oferta, sin blobs, sin duplicar entrevista)
        const header = {
            id,
            company: appData.company || '',
            companyFolio: appData.companyFolio || '',
            isAnonymousCompany: Boolean(appData.isAnonymousCompany),
            jobTitle: appData.jobTitle || '',
            statusId,
            notes: appData.notes || '',
            atsScore: Number(appData.atsScore || 0),
            parentApplicationId: appData.parentApplicationId || null,
            rootOfferId: appData.rootOfferId || id,
            versionNumber: Number(appData.versionNumber || 1),
            isEditedVariant: Boolean(appData.isEditedVariant),
            parentReferenceLabel: appData.parentReferenceLabel || '',
            ...flags,
            schemaVersion: 3,
            createdAt: appData.createdAt || now,
            updatedAt: now
        };

        // 1:1 Contenido de oferta laboral y análisis ATS (`application_offers/{appId}`)
        const offerPart = {
            applicationId: id,
            offerUrl: appData.offerUrl || appData.jobUrl || '',
            offerText: appData.offerText || appData.jobText || '',
            trackLabel: appData.trackLabel || appData.focusLabel || '',
            matchedKeywords: Array.isArray(appData.matchedKeywords) ? appData.matchedKeywords : [],
            missingKeywords: Array.isArray(appData.missingKeywords) ? appData.missingKeywords : [],
            refinedByAI: Boolean(appData.refinedByAI ?? appData.isAiRefined),
            updatedAt: now
        };

        // 1:1 Documentos pesados y textos generados (`application_documents/{appId}`)
        const docPart = {
            applicationId: id,
            pdfBase64: appData.pdfBase64 || null,
            pdfFileName: appData.pdfFileName || '',
            pdfSizeKb: Number(appData.pdfSizeKb || 0),
            cvSnapshot: stripHeavyFieldsFromSnapshot(appData.cvSnapshot),
            selectionState: appData.selectionState || null,
            coverLetter: appData.coverLetter || '',
            linkedinMessage: appData.linkedinMessage || '',
            emailMessage: appData.emailMessage || '',
            updatedAt: now
        };

        // 1:1 Ficha de entrevista, briefing IA y post-entrevista (`application_interviews/{appId}`)
        const hasInterviewPart =
            appData.interviewNotes !== undefined ||
            appData.companyBriefing !== undefined ||
            appData.postInterviewChecklist !== undefined;

        const interviewPart = hasInterviewPart
            ? {
                applicationId: id,
                companyBriefing: appData.companyBriefing || '',
                interviewNotes: appData.interviewNotes || null,
                postInterviewChecklist: appData.postInterviewChecklist || null,
                updatedAt: now
            }
            : null;

        return { header, offerPart, docPart, interviewPart };
    }

    _legacyFieldsToDelete() {
        if (!this.fbStore || typeof this.fbStore.deleteField !== 'function') return {};
        const df = this.fbStore.deleteField();
        return {
            status: df,
            offerUrl: df,
            offerText: df,
            trackLabel: df,
            matchedKeywords: df,
            missingKeywords: df,
            refinedByAI: df,
            cvSnapshot: df,
            pdfBase64: df,
            pdfFileName: df,
            selectionState: df,
            coverLetter: df,
            linkedinMessage: df,
            emailMessage: df,
            interviewNotes: df,
            companyBriefing: df,
            postInterviewChecklist: df,
            studyNotes: df,
            hasInterviewDetails: df,
            interviewDateTime: df,
            interviewModality: df,
            interviewLocationLink: df,
            interviewSalary: df,
            interviewSchedule: df
        };
    }

    async listApplications() {
        if (this.mode === 'firebase' && this.db) {
            const q = this.fbStore.query(
                this.fbStore.collection(this.db, 'applications'),
                this.fbStore.orderBy('createdAt', 'desc')
            );
            const [appsSnap, statusesSnap, offersSnap, intsSnap] = await Promise.all([
                this.fbStore.getDocs(q),
                this.fbStore.getDocs(this.fbStore.collection(this.db, 'application_statuses')).catch(() => null),
                this.fbStore.getDocs(this.fbStore.collection(this.db, 'application_offers')).catch(() => null),
                this.fbStore.getDocs(this.fbStore.collection(this.db, 'application_interviews')).catch(() => null)
            ]);

            const statusMap = {};
            APPLICATION_STATUS_CATALOG.forEach(s => { statusMap[s.id] = s; });
            if (statusesSnap) {
                statusesSnap.forEach(d => { statusMap[d.id] = { id: d.id, ...d.data() }; });
            }
            const offersMap = {};
            if (offersSnap) {
                offersSnap.forEach(d => { offersMap[d.id] = d.data(); });
            }
            const intsMap = {};
            if (intsSnap) {
                intsSnap.forEach(d => { intsMap[d.id] = d.data(); });
            }

            const items = [];
            appsSnap.forEach(d => {
                const raw = { id: d.id, ...d.data() };
                const offer = offersMap[d.id] || {};
                const intr = intsMap[d.id] || {};
                const stId = raw.statusId || statusLabelToId(raw.status);
                const statusLabel = statusMap[stId]?.label || statusIdToLabel(stId, raw.status);
                const merged = {
                    ...raw,
                    statusId: stId,
                    status: statusLabel,
                    offerUrl: offer.offerUrl !== undefined ? offer.offerUrl : (raw.offerUrl || ''),
                    offerText: offer.offerText !== undefined ? offer.offerText : (raw.offerText || ''),
                    trackLabel: offer.trackLabel !== undefined ? offer.trackLabel : (raw.trackLabel || ''),
                    matchedKeywords: Array.isArray(offer.matchedKeywords) ? offer.matchedKeywords : (raw.matchedKeywords || []),
                    missingKeywords: Array.isArray(offer.missingKeywords) ? offer.missingKeywords : (raw.missingKeywords || []),
                    refinedByAI: offer.refinedByAI !== undefined ? offer.refinedByAI : Boolean(raw.refinedByAI),
                    interviewNotes: intr.interviewNotes !== undefined ? intr.interviewNotes : (raw.interviewNotes || null),
                    companyBriefing: intr.companyBriefing !== undefined ? intr.companyBriefing : (raw.companyBriefing || ''),
                    postInterviewChecklist: intr.postInterviewChecklist !== undefined ? intr.postInterviewChecklist : (raw.postInterviewChecklist || null)
                };
                items.push({ ...merged, ...this._extractHeaderFlags(merged) });
            });
            return items;
        }

        const raw = localStorage.getItem(LOCAL_KEYS.APPLICATIONS);
        const items = raw ? JSON.parse(raw) : [];
        const offersMap = readLocalMap(LOCAL_KEYS.APP_OFFERS);
        const intsMap = readLocalMap(LOCAL_KEYS.APP_INTERVIEWS);
        return items
            .map(item => {
                const offer = offersMap[item.id] || {};
                const intr = intsMap[item.id] || {};
                const stId = item.statusId || statusLabelToId(item.status);
                const merged = {
                    ...item,
                    statusId: stId,
                    status: statusIdToLabel(stId, item.status),
                    offerUrl: offer.offerUrl !== undefined ? offer.offerUrl : (item.offerUrl || ''),
                    offerText: offer.offerText !== undefined ? offer.offerText : (item.offerText || ''),
                    trackLabel: offer.trackLabel !== undefined ? offer.trackLabel : (item.trackLabel || ''),
                    matchedKeywords: Array.isArray(offer.matchedKeywords) ? offer.matchedKeywords : (item.matchedKeywords || []),
                    missingKeywords: Array.isArray(offer.missingKeywords) ? offer.missingKeywords : (item.missingKeywords || []),
                    refinedByAI: offer.refinedByAI !== undefined ? offer.refinedByAI : Boolean(item.refinedByAI),
                    interviewNotes: intr.interviewNotes !== undefined ? intr.interviewNotes : (item.interviewNotes || null),
                    companyBriefing: intr.companyBriefing !== undefined ? intr.companyBriefing : (item.companyBriefing || ''),
                    postInterviewChecklist: intr.postInterviewChecklist !== undefined ? intr.postInterviewChecklist : (item.postInterviewChecklist || null)
                };
                return { ...merged, ...this._extractHeaderFlags(merged) };
            })
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    /**
     * Hidrata los datos externos normalizados (1:1 oferta, 1:1 documentos, 1:1 entrevista, 1:N apuntes)
     * manteniendo 100% compatibilidad con registros antiguos.
     */
    async loadApplicationDetails(appId, baseApp = null) {
        if (!appId) return baseApp || null;
        let offerData = null;
        let docData = null;
        let interviewData = null;
        let notesList = null;

        if (this.mode === 'firebase' && this.db) {
            try {
                const [offerSnap, docSnap, intSnap] = await Promise.all([
                    this.fbStore.getDoc(this.fbStore.doc(this.db, 'application_offers', appId)),
                    this.fbStore.getDoc(this.fbStore.doc(this.db, 'application_documents', appId)),
                    this.fbStore.getDoc(this.fbStore.doc(this.db, 'application_interviews', appId))
                ]);
                if (offerSnap.exists()) offerData = offerSnap.data();
                if (docSnap.exists()) docData = docSnap.data();
                if (intSnap.exists()) interviewData = intSnap.data();
                notesList = await this.listStudyNotes(appId);
            } catch (err) {
                if (this._isPermissionDenied(err)) {
                    this.needsRulesUpdate = true;
                    console.warn('Colecciones normalizadas requieren actualizar firestore.rules; usando datos embebidos.');
                } else {
                    console.warn('No se pudieron hidratar colecciones externas:', err.message);
                }
            }
        } else {
            const offersMap = readLocalMap(LOCAL_KEYS.APP_OFFERS);
            const docsMap = readLocalMap(LOCAL_KEYS.APP_DOCUMENTS);
            const intsMap = readLocalMap(LOCAL_KEYS.APP_INTERVIEWS);
            offerData = offersMap[appId] || null;
            docData = docsMap[appId] || null;
            interviewData = intsMap[appId] || null;
            notesList = await this.listStudyNotes(appId);
        }

        const merged = { ...(baseApp || { id: appId }) };
        if (offerData) {
            if (offerData.offerUrl !== undefined) merged.offerUrl = offerData.offerUrl;
            if (offerData.offerText !== undefined) merged.offerText = offerData.offerText;
            if (offerData.trackLabel !== undefined) merged.trackLabel = offerData.trackLabel;
            if (Array.isArray(offerData.matchedKeywords)) merged.matchedKeywords = offerData.matchedKeywords;
            if (Array.isArray(offerData.missingKeywords)) merged.missingKeywords = offerData.missingKeywords;
            if (offerData.refinedByAI !== undefined) merged.refinedByAI = offerData.refinedByAI;
        }
        if (docData) {
            if (docData.pdfBase64 !== undefined) merged.pdfBase64 = docData.pdfBase64;
            if (docData.pdfFileName) merged.pdfFileName = docData.pdfFileName;
            if (docData.pdfSizeKb) merged.pdfSizeKb = docData.pdfSizeKb;
            if (docData.cvSnapshot) merged.cvSnapshot = docData.cvSnapshot;
            if (docData.selectionState) merged.selectionState = docData.selectionState;
            if (docData.coverLetter !== undefined) merged.coverLetter = docData.coverLetter;
            if (docData.linkedinMessage !== undefined) merged.linkedinMessage = docData.linkedinMessage;
            if (docData.emailMessage !== undefined) merged.emailMessage = docData.emailMessage;
        }
        if (interviewData) {
            if (interviewData.companyBriefing !== undefined) merged.companyBriefing = interviewData.companyBriefing;
            if (interviewData.interviewNotes !== undefined) merged.interviewNotes = interviewData.interviewNotes;
            if (interviewData.postInterviewChecklist !== undefined) merged.postInterviewChecklist = interviewData.postInterviewChecklist;
        }
        if (Array.isArray(notesList) && notesList.length > 0) {
            merged.studyNotes = notesList;
        } else if (!Array.isArray(merged.studyNotes)) {
            merged.studyNotes = [];
        }
        const stId = merged.statusId || statusLabelToId(merged.status);
        merged.statusId = stId;
        merged.status = statusIdToLabel(stId, merged.status);
        return { ...merged, ...this._extractHeaderFlags(merged), _hydrated: true };
    }

    async saveApplication(appData) {
        const now = new Date().toISOString();
        const id = appData.id || `app_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const { header, offerPart, docPart, interviewPart } = this._splitApplicationPayload(appData, id, now);
        const statusLabel = statusIdToLabel(header.statusId, appData.status);

        if (this.mode === 'firebase' && this.db) {
            try {
                await Promise.all([
                    this.fbStore.setDoc(this.fbStore.doc(this.db, 'application_offers', id), offerPart, { merge: true }),
                    this.fbStore.setDoc(this.fbStore.doc(this.db, 'application_documents', id), docPart, { merge: true }),
                    interviewPart
                        ? this.fbStore.setDoc(this.fbStore.doc(this.db, 'application_interviews', id), interviewPart, { merge: true })
                        : Promise.resolve()
                ]);
                const cleanHeader = { ...this._legacyFieldsToDelete(), ...header };
                await this.fbStore.setDoc(this.fbStore.doc(this.db, 'applications', id), cleanHeader, { merge: true });
                return { ...header, status: statusLabel, ...offerPart, ...docPart, ...(interviewPart || {}), id, _hydrated: true };
            } catch (err) {
                if (this._isPermissionDenied(err)) {
                    this.needsRulesUpdate = true;
                    const fallbackPayload = {
                        ...header,
                        status: statusLabel,
                        ...offerPart,
                        pdfBase64: docPart.pdfBase64,
                        cvSnapshot: docPart.cvSnapshot,
                        selectionState: docPart.selectionState,
                        coverLetter: docPart.coverLetter,
                        linkedinMessage: docPart.linkedinMessage,
                        emailMessage: docPart.emailMessage
                    };
                    await this.fbStore.setDoc(this.fbStore.doc(this.db, 'applications', id), fallbackPayload, { merge: true });
                    return { ...fallbackPayload, _hydrated: true };
                }
                throw err;
            }
        }

        const list = (localStorage.getItem(LOCAL_KEYS.APPLICATIONS) ? JSON.parse(localStorage.getItem(LOCAL_KEYS.APPLICATIONS)) : []);
        const idx = list.findIndex(item => item.id === id);
        if (idx >= 0) list[idx] = header;
        else list.unshift(header);
        localStorage.setItem(LOCAL_KEYS.APPLICATIONS, JSON.stringify(list));

        const offersMap = readLocalMap(LOCAL_KEYS.APP_OFFERS);
        offersMap[id] = { ...(offersMap[id] || {}), ...offerPart };
        writeLocalMap(LOCAL_KEYS.APP_OFFERS, offersMap);

        const docsMap = readLocalMap(LOCAL_KEYS.APP_DOCUMENTS);
        docsMap[id] = { ...(docsMap[id] || {}), ...docPart };
        writeLocalMap(LOCAL_KEYS.APP_DOCUMENTS, docsMap);

        if (interviewPart) {
            const intsMap = readLocalMap(LOCAL_KEYS.APP_INTERVIEWS);
            intsMap[id] = { ...(intsMap[id] || {}), ...interviewPart };
            writeLocalMap(LOCAL_KEYS.APP_INTERVIEWS, intsMap);
        }
        return { ...header, status: statusLabel, ...offerPart, ...docPart, ...(interviewPart || {}), id, _hydrated: true };
    }

    async updateApplicationFields(id, partialFields = {}) {
        const updatedAt = new Date().toISOString();
        const offerKeys = ['offerUrl', 'offerText', 'trackLabel', 'matchedKeywords', 'missingKeywords', 'refinedByAI'];
        const docKeys = ['pdfBase64', 'pdfFileName', 'pdfSizeKb', 'cvSnapshot', 'selectionState', 'coverLetter', 'linkedinMessage', 'emailMessage'];
        const intKeys = ['interviewNotes', 'companyBriefing', 'postInterviewChecklist'];

        const offerUpdates = {};
        const docUpdates = {};
        const intUpdates = {};
        const headerUpdates = { updatedAt };

        Object.entries(partialFields).forEach(([k, v]) => {
            if (k === 'studyNotes') return;
            if (k === 'status' || k === 'statusId') {
                headerUpdates.statusId = statusLabelToId(v);
            } else if (offerKeys.includes(k)) {
                offerUpdates[k] = v;
            } else if (docKeys.includes(k)) {
                docUpdates[k] = k === 'cvSnapshot' ? stripHeavyFieldsFromSnapshot(v) : v;
            } else if (intKeys.includes(k)) {
                intUpdates[k] = v;
            } else {
                headerUpdates[k] = v;
            }
        });

        if ('pdfBase64' in docUpdates) headerUpdates.hasPdf = Boolean(docUpdates.pdfBase64);
        if ('pdfSizeKb' in docUpdates) headerUpdates.pdfSizeKb = docUpdates.pdfSizeKb;
        if ('coverLetter' in docUpdates) headerUpdates.hasCoverLetter = Boolean(String(docUpdates.coverLetter || '').trim());
        if ('linkedinMessage' in docUpdates || 'emailMessage' in docUpdates) {
            headerUpdates.hasOutreachMessages = Boolean(
                String(docUpdates.linkedinMessage || '').trim() || String(docUpdates.emailMessage || '').trim()
            );
        }

        if (this.mode === 'firebase' && this.db) {
            const df = typeof this.fbStore.deleteField === 'function' ? this.fbStore.deleteField() : null;
            try {
                if (Object.keys(offerUpdates).length > 0) {
                    await this.fbStore.setDoc(
                        this.fbStore.doc(this.db, 'application_offers', id),
                        { applicationId: id, ...offerUpdates, updatedAt },
                        { merge: true }
                    );
                    if (df) Object.keys(offerUpdates).forEach(k => { headerUpdates[k] = df; });
                }
                if (Object.keys(docUpdates).length > 0) {
                    await this.fbStore.setDoc(
                        this.fbStore.doc(this.db, 'application_documents', id),
                        { applicationId: id, ...docUpdates, updatedAt },
                        { merge: true }
                    );
                    if (df) {
                        Object.keys(docUpdates).forEach(k => {
                            if (k !== 'pdfSizeKb') headerUpdates[k] = df;
                        });
                    }
                }
                if (Object.keys(intUpdates).length > 0) {
                    await this.fbStore.setDoc(
                        this.fbStore.doc(this.db, 'application_interviews', id),
                        { applicationId: id, ...intUpdates, updatedAt },
                        { merge: true }
                    );
                    if (df) Object.keys(intUpdates).forEach(k => { headerUpdates[k] = df; });
                }
                if (df && 'statusId' in headerUpdates) headerUpdates.status = df;
                await this.fbStore.setDoc(
                    this.fbStore.doc(this.db, 'applications', id),
                    headerUpdates,
                    { merge: true }
                );
                return;
            } catch (err) {
                if (this._isPermissionDenied(err)) {
                    this.needsRulesUpdate = true;
                    await this.fbStore.setDoc(
                        this.fbStore.doc(this.db, 'applications', id),
                        { ...partialFields, updatedAt },
                        { merge: true }
                    );
                    return;
                }
                throw err;
            }
        }

        if (Object.keys(offerUpdates).length > 0) {
            const offersMap = readLocalMap(LOCAL_KEYS.APP_OFFERS);
            offersMap[id] = { ...(offersMap[id] || {}), applicationId: id, ...offerUpdates, updatedAt };
            writeLocalMap(LOCAL_KEYS.APP_OFFERS, offersMap);
        }
        if (Object.keys(docUpdates).length > 0) {
            const docsMap = readLocalMap(LOCAL_KEYS.APP_DOCUMENTS);
            docsMap[id] = { ...(docsMap[id] || {}), applicationId: id, ...docUpdates, updatedAt };
            writeLocalMap(LOCAL_KEYS.APP_DOCUMENTS, docsMap);
        }
        if (Object.keys(intUpdates).length > 0) {
            const intsMap = readLocalMap(LOCAL_KEYS.APP_INTERVIEWS);
            intsMap[id] = { ...(intsMap[id] || {}), applicationId: id, ...intUpdates, updatedAt };
            writeLocalMap(LOCAL_KEYS.APP_INTERVIEWS, intsMap);
        }
        const list = (localStorage.getItem(LOCAL_KEYS.APPLICATIONS) ? JSON.parse(localStorage.getItem(LOCAL_KEYS.APPLICATIONS)) : []);
        const idx = list.findIndex(item => item.id === id);
        if (idx >= 0) {
            list[idx] = { ...list[idx], ...headerUpdates };
            localStorage.setItem(LOCAL_KEYS.APPLICATIONS, JSON.stringify(list));
        }
    }

    // ==================== APUNTES DE ESTUDIO 1:N (`application_study_notes`) ====================

    async listStudyNotes(applicationId) {
        if (!applicationId) return [];
        if (this.mode === 'firebase' && this.db) {
            try {
                const q = this.fbStore.query(
                    this.fbStore.collection(this.db, 'application_study_notes'),
                    this.fbStore.where('applicationId', '==', applicationId)
                );
                const snap = await this.fbStore.getDocs(q);
                const notes = [];
                snap.forEach(d => notes.push({ id: d.id, ...d.data() }));
                return notes.sort((a, b) => new Date(b.savedAt || b.updatedAt || 0) - new Date(a.savedAt || a.updatedAt || 0));
            } catch (err) {
                if (this._isPermissionDenied(err)) {
                    this.needsRulesUpdate = true;
                }
                return [];
            }
        }
        const notesMap = readLocalMap(LOCAL_KEYS.APP_STUDY_NOTES);
        return Object.values(notesMap)
            .filter(n => n.applicationId === applicationId)
            .sort((a, b) => new Date(b.savedAt || b.updatedAt || 0) - new Date(a.savedAt || a.updatedAt || 0));
    }

    async saveStudyNote(applicationId, noteObj) {
        const now = new Date().toISOString();
        const noteId = noteObj.id || `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const record = {
            id: noteId,
            applicationId,
            title: String(noteObj.title || 'Apunte de estudio').trim(),
            content: String(noteObj.content || '').trim(),
            source: noteObj.source || 'Apunte manual',
            savedAt: noteObj.savedAt || now,
            updatedAt: now
        };

        if (this.mode === 'firebase' && this.db) {
            try {
                await this.fbStore.setDoc(this.fbStore.doc(this.db, 'application_study_notes', noteId), record, { merge: true });
                const all = await this.listStudyNotes(applicationId);
                await this.fbStore.setDoc(
                    this.fbStore.doc(this.db, 'applications', applicationId),
                    { studyNotesCount: all.length, updatedAt: now },
                    { merge: true }
                );
                return { note: record, notes: all };
            } catch (err) {
                if (this._isPermissionDenied(err)) {
                    this.needsRulesUpdate = true;
                    // Fallback temporal en aplicaciones/{id}.studyNotes si aún no pegaron las nuevas reglas
                    const snap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'applications', applicationId));
                    const prev = Array.isArray(snap.data()?.studyNotes) ? snap.data().studyNotes : [];
                    const next = [record, ...prev.filter(n => n.id !== noteId)];
                    await this.fbStore.setDoc(
                        this.fbStore.doc(this.db, 'applications', applicationId),
                        { studyNotes: next, studyNotesCount: next.length, updatedAt: now },
                        { merge: true }
                    );
                    return { note: record, notes: next };
                }
                throw err;
            }
        }

        const notesMap = readLocalMap(LOCAL_KEYS.APP_STUDY_NOTES);
        notesMap[noteId] = record;
        writeLocalMap(LOCAL_KEYS.APP_STUDY_NOTES, notesMap);
        const all = await this.listStudyNotes(applicationId);
        await this.updateApplicationFields(applicationId, { studyNotesCount: all.length });
        return { note: record, notes: all };
    }

    async deleteStudyNote(applicationId, noteId) {
        const now = new Date().toISOString();
        if (this.mode === 'firebase' && this.db) {
            try {
                await this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'application_study_notes', noteId));
                const all = await this.listStudyNotes(applicationId);
                await this.fbStore.setDoc(
                    this.fbStore.doc(this.db, 'applications', applicationId),
                    { studyNotesCount: all.length, updatedAt: now },
                    { merge: true }
                );
                return all;
            } catch (err) {
                if (this._isPermissionDenied(err)) {
                    this.needsRulesUpdate = true;
                    const snap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'applications', applicationId));
                    const prev = Array.isArray(snap.data()?.studyNotes) ? snap.data().studyNotes : [];
                    const next = prev.filter(n => n.id !== noteId);
                    await this.fbStore.setDoc(
                        this.fbStore.doc(this.db, 'applications', applicationId),
                        { studyNotes: next, studyNotesCount: next.length, updatedAt: now },
                        { merge: true }
                    );
                    return next;
                }
                throw err;
            }
        }

        const notesMap = readLocalMap(LOCAL_KEYS.APP_STUDY_NOTES);
        delete notesMap[noteId];
        writeLocalMap(LOCAL_KEYS.APP_STUDY_NOTES, notesMap);
        const all = await this.listStudyNotes(applicationId);
        await this.updateApplicationFields(applicationId, { studyNotesCount: all.length });
        return all;
    }

    async deleteApplication(id) {
        if (this.mode === 'firebase' && this.db) {
            // Borrado en cascada de todas las colecciones relacionadas (3NF)
            try {
                const notes = await this.listStudyNotes(id);
                await Promise.all([
                    this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'application_offers', id)).catch(() => {}),
                    this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'application_documents', id)).catch(() => {}),
                    this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'application_interviews', id)).catch(() => {}),
                    ...notes.map(n => this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'application_study_notes', n.id)).catch(() => {}))
                ]);
            } catch {}
            await this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'applications', id));
            return;
        }

        const raw = localStorage.getItem(LOCAL_KEYS.APPLICATIONS);
        const list = (raw ? JSON.parse(raw) : []).filter(item => item.id !== id);
        localStorage.setItem(LOCAL_KEYS.APPLICATIONS, JSON.stringify(list));

        const offersMap = readLocalMap(LOCAL_KEYS.APP_OFFERS);
        delete offersMap[id];
        writeLocalMap(LOCAL_KEYS.APP_OFFERS, offersMap);

        const docsMap = readLocalMap(LOCAL_KEYS.APP_DOCUMENTS);
        delete docsMap[id];
        writeLocalMap(LOCAL_KEYS.APP_DOCUMENTS, docsMap);

        const intsMap = readLocalMap(LOCAL_KEYS.APP_INTERVIEWS);
        delete intsMap[id];
        writeLocalMap(LOCAL_KEYS.APP_INTERVIEWS, intsMap);

        const notesMap = readLocalMap(LOCAL_KEYS.APP_STUDY_NOTES);
        Object.keys(notesMap).forEach(k => {
            if (notesMap[k]?.applicationId === id) delete notesMap[k];
        });
        writeLocalMap(LOCAL_KEYS.APP_STUDY_NOTES, notesMap);
    }

    // ==================== ADJUNTOS EXTERNALIZADOS (`public_attachments`) ====================

    async loadPublicAttachment(attId) {
        if (!attId) return null;
        if (this.mode === 'firebase' && this.db) {
            try {
                const snap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'public_attachments', attId));
                if (snap.exists()) return snap.data();
            } catch (err) {
                console.warn('No se pudo leer public_attachments/' + attId + ':', err.message);
            }
            return null;
        }
        const map = readLocalMap(LOCAL_KEYS.PUBLIC_ATTACHMENTS);
        return map[attId] || null;
    }

    async _externalizeAttachmentsInList(list = [], ownerSection = 'certifications') {
        if (!Array.isArray(list)) return [];
        const now = new Date().toISOString();
        const result = [];
        for (let i = 0; i < list.length; i++) {
            const item = { ...(list[i] || {}) };
            if (item.fileDataUrl && typeof item.fileDataUrl === 'string' && item.fileDataUrl.startsWith('data:')) {
                const attId = item.attachmentId || `att_${ownerSection}_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
                const attDoc = {
                    id: attId,
                    ownerSection,
                    fileName: item.fileName || `${ownerSection}_${i + 1}.pdf`,
                    fileSizeKb: Number(item.fileSizeKb || Math.round((item.fileDataUrl.length * 0.75) / 1024)),
                    fileDataUrl: item.fileDataUrl,
                    updatedAt: now
                };
                if (this.mode === 'firebase' && this.db) {
                    try {
                        await this.fbStore.setDoc(this.fbStore.doc(this.db, 'public_attachments', attId), attDoc);
                        item.attachmentId = attId;
                        delete item.fileDataUrl;
                    } catch (err) {
                        if (this._isPermissionDenied(err)) {
                            this.needsRulesUpdate = true;
                        }
                    }
                } else {
                    const map = readLocalMap(LOCAL_KEYS.PUBLIC_ATTACHMENTS);
                    map[attId] = attDoc;
                    writeLocalMap(LOCAL_KEYS.PUBLIC_ATTACHMENTS, map);
                    item.attachmentId = attId;
                    delete item.fileDataUrl;
                }
            }
            result.push(item);
        }
        return result;
    }

    _stripDataUrlsFromProfile(prof) {
        const clone = structuredClone(prof || {});
        if (Array.isArray(clone.education)) {
            clone.education = clone.education.map(e => {
                const c = { ...e };
                delete c.fileDataUrl;
                return c;
            });
        }
        if (Array.isArray(clone.certifications)) {
            clone.certifications = clone.certifications.map(cert => {
                const c = { ...cert };
                delete c.fileDataUrl;
                return c;
            });
        }
        return clone;
    }

    // ==================== PERFIL MAESTRO (NORMALIZADO EN `profile` + `profile_sections`) ====================

    async loadProfile() {
        const defaults = structuredClone(DEFAULT_PROFILE_DATA);

        if (this.mode === 'firebase' && this.db) {
            const masterSnap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'profile', 'master'));
            if (!masterSnap.exists()) {
                return defaults;
            }
            const merged = { ...defaults, ...masterSnap.data(), isTemplate: false };

            // Leer las 5 secciones externalizadas en paralelo (`profile_sections/*`)
            try {
                const [expSnap, projSnap, skillsSnap, eduSnap, certSnap] = await Promise.all([
                    this.fbStore.getDoc(this.fbStore.doc(this.db, 'profile_sections', 'experiences')),
                    this.fbStore.getDoc(this.fbStore.doc(this.db, 'profile_sections', 'projects')),
                    this.fbStore.getDoc(this.fbStore.doc(this.db, 'profile_sections', 'skills')),
                    this.fbStore.getDoc(this.fbStore.doc(this.db, 'profile_sections', 'education')),
                    this.fbStore.getDoc(this.fbStore.doc(this.db, 'profile_sections', 'certifications'))
                ]);
                if (expSnap.exists() && Array.isArray(expSnap.data().items)) merged.experiences = expSnap.data().items;
                if (projSnap.exists() && Array.isArray(projSnap.data().items)) merged.projects = projSnap.data().items;
                if (skillsSnap.exists()) {
                    const sd = skillsSnap.data();
                    if (Array.isArray(sd.skillCategories)) merged.skillCategories = sd.skillCategories;
                    if (Array.isArray(sd.techStackCards)) merged.techStackCards = sd.techStackCards;
                }
                if (eduSnap.exists() && Array.isArray(eduSnap.data().items)) merged.education = eduSnap.data().items;
                if (certSnap.exists() && Array.isArray(certSnap.data().items)) merged.certifications = certSnap.data().items;
            } catch (err) {
                if (this._isPermissionDenied(err)) {
                    this.needsRulesUpdate = true;
                }
            }
            return merged;
        }

        const raw = localStorage.getItem(LOCAL_KEYS.PROFILE);
        if (raw) {
            try {
                const base = { ...defaults, ...JSON.parse(raw), isTemplate: false };
                const sec = readLocalMap(LOCAL_KEYS.PROFILE_SECTIONS);
                if (Array.isArray(sec.experiences)) base.experiences = sec.experiences;
                if (Array.isArray(sec.projects)) base.projects = sec.projects;
                if (Array.isArray(sec.skillCategories)) base.skillCategories = sec.skillCategories;
                if (Array.isArray(sec.techStackCards)) base.techStackCards = sec.techStackCards;
                if (Array.isArray(sec.education)) base.education = sec.education;
                if (Array.isArray(sec.certifications)) base.certifications = sec.certifications;
                return base;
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

        const now = new Date().toISOString();
        const cleanEducation = await this._externalizeAttachmentsInList(profile.education || [], 'education');
        const cleanCertifications = await this._externalizeAttachmentsInList(profile.certifications || [], 'certifications');

        const fullProfile = {
            ...profile,
            education: cleanEducation,
            certifications: cleanCertifications,
            isTemplate: false,
            profileVersion: PROFILE_SCHEMA_VERSION,
            schemaVersion: 2,
            updatedAt: now
        };

        const masterCore = {
            personal: { ...(fullProfile.personal || {}) },
            summaryBase: fullProfile.summaryBase || '',
            portfolioHeroBio: fullProfile.portfolioHeroBio || '',
            portfolioStats: Array.isArray(fullProfile.portfolioStats) ? fullProfile.portfolioStats : [],
            languages: Array.isArray(fullProfile.languages) ? fullProfile.languages : [],
            design: fullProfile.design && typeof fullProfile.design === 'object' ? { ...fullProfile.design } : null,
            isTemplate: false,
            profileVersion: PROFILE_SCHEMA_VERSION,
            schemaVersion: 2,
            updatedAt: now
        };

        if (this.mode === 'firebase' && this.db) {
            try {
                await Promise.all([
                    this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_sections', 'experiences'), {
                        section: 'experiences',
                        items: Array.isArray(fullProfile.experiences) ? fullProfile.experiences : [],
                        updatedAt: now
                    }),
                    this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_sections', 'projects'), {
                        section: 'projects',
                        items: Array.isArray(fullProfile.projects) ? fullProfile.projects : [],
                        updatedAt: now
                    }),
                    this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_sections', 'skills'), {
                        section: 'skills',
                        skillCategories: Array.isArray(fullProfile.skillCategories) ? fullProfile.skillCategories : [],
                        techStackCards: Array.isArray(fullProfile.techStackCards) ? fullProfile.techStackCards : [],
                        updatedAt: now
                    }),
                    this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_sections', 'education'), {
                        section: 'education',
                        items: cleanEducation,
                        updatedAt: now
                    }),
                    this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_sections', 'certifications'), {
                        section: 'certifications',
                        items: cleanCertifications,
                        updatedAt: now
                    })
                ]);
                // Sobrescribir profile/master solo con la cabecera liviana (sin los 5 bloques grandes)
                await this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile', 'master'), masterCore);
                return fullProfile;
            } catch (err) {
                if (this._isPermissionDenied(err)) {
                    this.needsRulesUpdate = true;
                    await this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile', 'master'), fullProfile);
                    return fullProfile;
                }
                throw err;
            }
        }

        localStorage.setItem(LOCAL_KEYS.PROFILE, JSON.stringify(masterCore));
        writeLocalMap(LOCAL_KEYS.PROFILE_SECTIONS, {
            experiences: fullProfile.experiences || [],
            projects: fullProfile.projects || [],
            skillCategories: fullProfile.skillCategories || [],
            techStackCards: fullProfile.techStackCards || [],
            education: cleanEducation,
            certifications: cleanCertifications
        });
        return fullProfile;
    }

    // ==================== RESPALDOS ROLLBACK INDEPENDIENTES (`profile_backups/{backupId}`) ====================
    // Cada respaldo es un documento NUEVO (nunca sobrescribe anteriores).
    // La Intranet muestra solamente máximo los últimos 5 respaldos.

    async listProfileBackups(maxCount = 5) {
        if (this.mode === 'firebase' && this.db) {
            try {
                const q = this.fbStore.query(
                    this.fbStore.collection(this.db, 'profile_backups'),
                    this.fbStore.orderBy('savedAt', 'desc'),
                    this.fbStore.limit(maxCount)
                );
                const snap = await this.fbStore.getDocs(q);
                const list = [];
                snap.forEach(d => list.push({ id: d.id, ...d.data() }));
                if (list.length > 0) return list.slice(0, maxCount);
            } catch (err) {
                if (this._isPermissionDenied(err)) {
                    this.needsRulesUpdate = true;
                }
            }
            // Fallback lectura de respaldos antiguos en profile/backups si aún no migraron
            try {
                const legacySnap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'profile', 'backups'));
                if (legacySnap.exists() && Array.isArray(legacySnap.data().snapshots)) {
                    return legacySnap.data().snapshots.slice(0, maxCount);
                }
            } catch {}
            return [];
        }

        try {
            const raw = localStorage.getItem(LOCAL_KEYS.PROFILE_BACKUPS) || localStorage.getItem('tiare_intranet_profile_backups_v1');
            const arr = raw ? JSON.parse(raw) : [];
            return arr
                .sort((a, b) => new Date(b.savedAt || 0) - new Date(a.savedAt || 0))
                .slice(0, maxCount);
        } catch {
            return [];
        }
    }

    async saveProfileBackup(profileSnapshot, reason = 'Respaldo automático antes de publicar') {
        const now = new Date().toISOString();
        const backupId = `bk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const cleanSnapshot = this._stripDataUrlsFromProfile(profileSnapshot);
        const entry = {
            id: backupId,
            savedAt: now,
            reason,
            summaryLabel: `${cleanSnapshot?.personal?.fullName || 'Perfil'} · ${(cleanSnapshot?.experiences || []).length} exp · ${(cleanSnapshot?.projects || []).length} proy`,
            profile: cleanSnapshot
        };

        if (this.mode === 'firebase' && this.db) {
            try {
                // Crea un documento NUEVO independiente: jamás sobrescribe respaldos previos
                await this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_backups', backupId), entry);
                return await this.listProfileBackups(5);
            } catch (err) {
                if (this._isPermissionDenied(err)) {
                    this.needsRulesUpdate = true;
                    // Fallback temporal si faltan reglas
                    const current = await this.listProfileBackups(5);
                    const nextList = [entry, ...current].slice(0, 5);
                    await this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile', 'backups'), {
                        snapshots: nextList,
                        updatedAt: now
                    });
                    return nextList;
                }
                throw err;
            }
        }

        // En local guardamos el historial sin sobrescribir y retornamos máximo los últimos 5 para la UI
        let allLocal = [];
        try {
            const raw = localStorage.getItem(LOCAL_KEYS.PROFILE_BACKUPS) || localStorage.getItem('tiare_intranet_profile_backups_v1');
            allLocal = raw ? JSON.parse(raw) : [];
        } catch {}
        allLocal.unshift(entry);
        // Evitar llenar localStorage más allá de 20 snapshots
        localStorage.setItem(LOCAL_KEYS.PROFILE_BACKUPS, JSON.stringify(allLocal.slice(0, 20)));
        return allLocal.slice(0, 5);
    }

    async restoreProfileBackup(backupId) {
        const list = await this.listProfileBackups(5);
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
        const cleanEducation = await this._externalizeAttachmentsInList(profile.education || [], 'education');
        const cleanCertifications = await this._externalizeAttachmentsInList(profile.certifications || [], 'certifications');
        const publicPayload = {
            personal: { ...(profile.personal || {}) },
            summaryBase: profile.summaryBase || '',
            portfolioHeroBio: profile.portfolioHeroBio || profile.summaryBase || '',
            portfolioStats: Array.isArray(profile.portfolioStats) ? profile.portfolioStats : [],
            skillCategories: Array.isArray(profile.skillCategories) ? profile.skillCategories : [],
            techStackCards: Array.isArray(profile.techStackCards) ? profile.techStackCards : [],
            experiences: Array.isArray(profile.experiences) ? profile.experiences : [],
            projects: Array.isArray(profile.projects) ? profile.projects : [],
            education: cleanEducation,
            certifications: cleanCertifications,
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

    // ==================== MIGRACIÓN AUTOMÁTICA DE DATOS ANTIGUOS A ESQUEMA NORMALIZADO ====================

    async migrateLegacySchemaToNormalized() {
        if (this.mode !== 'firebase' || !this.db) {
            return { migrated: 0, details: [] };
        }
        const details = [];
        const now = new Date().toISOString();
        const df = typeof this.fbStore.deleteField === 'function' ? this.fbStore.deleteField() : null;

        try {
            // 1. Migrar `profile/master` si aún tiene arreglos grandes embebidos
            const masterSnap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'profile', 'master'));
            if (masterSnap.exists()) {
                const m = masterSnap.data();
                const hasLegacyArrays =
                    Array.isArray(m.experiences) ||
                    Array.isArray(m.projects) ||
                    Array.isArray(m.skillCategories) ||
                    Array.isArray(m.techStackCards) ||
                    Array.isArray(m.education) ||
                    Array.isArray(m.certifications);
                if (hasLegacyArrays) {
                    const cleanEdu = await this._externalizeAttachmentsInList(m.education || [], 'education');
                    const cleanCert = await this._externalizeAttachmentsInList(m.certifications || [], 'certifications');
                    await Promise.all([
                        this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_sections', 'experiences'), { section: 'experiences', items: m.experiences || [], updatedAt: now }),
                        this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_sections', 'projects'), { section: 'projects', items: m.projects || [], updatedAt: now }),
                        this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_sections', 'skills'), { section: 'skills', skillCategories: m.skillCategories || [], techStackCards: m.techStackCards || [], updatedAt: now }),
                        this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_sections', 'education'), { section: 'education', items: cleanEdu, updatedAt: now }),
                        this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_sections', 'certifications'), { section: 'certifications', items: cleanCert, updatedAt: now })
                    ]);
                    const masterCore = {
                        personal: m.personal || {},
                        summaryBase: m.summaryBase || '',
                        portfolioHeroBio: m.portfolioHeroBio || '',
                        portfolioStats: m.portfolioStats || [],
                        languages: m.languages || [],
                        design: m.design || null,
                        isTemplate: false,
                        profileVersion: m.profileVersion || PROFILE_SCHEMA_VERSION,
                        schemaVersion: 2,
                        updatedAt: now
                    };
                    await this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile', 'master'), masterCore);
                    details.push('profile/master → profile_sections/*');
                }
            }

            // 2. Migrar respaldos heredados `profile/backups` → colección independiente `profile_backups/{id}`
            const legacyBkSnap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'profile', 'backups'));
            if (legacyBkSnap.exists()) {
                const snaps = Array.isArray(legacyBkSnap.data().snapshots) ? legacyBkSnap.data().snapshots : [];
                for (let i = 0; i < snaps.length; i++) {
                    const s = snaps[i];
                    const bkId = s.id || `bk_migrated_${Date.now()}_${i}`;
                    await this.fbStore.setDoc(this.fbStore.doc(this.db, 'profile_backups', bkId), {
                        id: bkId,
                        savedAt: s.savedAt || now,
                        reason: s.reason || 'Respaldo migrado',
                        summaryLabel: s.summaryLabel || 'Perfil guardado',
                        profile: this._stripDataUrlsFromProfile(s.profile || {})
                    }, { merge: true });
                }
                await this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'profile', 'backups'));
                details.push(`profile/backups (${snaps.length}) → profile_backups/*`);
            }

            // 3. Migrar `public_portfolio/main` si tiene `fileDataUrl` inline
            const pubSnap = await this.fbStore.getDoc(this.fbStore.doc(this.db, 'public_portfolio', 'main'));
            if (pubSnap.exists()) {
                const pub = pubSnap.data();
                const hasInlineEdu = (pub.education || []).some(e => e?.fileDataUrl);
                const hasInlineCert = (pub.certifications || []).some(c => c?.fileDataUrl);
                if (hasInlineEdu || hasInlineCert) {
                    const cleanEdu = await this._externalizeAttachmentsInList(pub.education || [], 'education');
                    const cleanCert = await this._externalizeAttachmentsInList(pub.certifications || [], 'certifications');
                    await this.fbStore.setDoc(this.fbStore.doc(this.db, 'public_portfolio', 'main'), {
                        ...pub,
                        education: cleanEdu,
                        certifications: cleanCert,
                        publishedAt: now
                    });
                    details.push('public_portfolio/main adjuntos → public_attachments/*');
                }
            }

            // 4. Sembrar catálogo maestro `application_statuses/*` (8 estados estándar)
            const seededStatuses = await this.ensureApplicationStatusesSeeded();
            if (seededStatuses) {
                details.push('catálogo application_statuses/* (8 estados)');
            }

            // 5. Migrar todos los registros antiguos en `applications/*` → 3NF (`application_offers`, `application_documents`, `application_interviews`, `application_study_notes`)
            const appsSnap = await this.fbStore.getDocs(this.fbStore.collection(this.db, 'applications'));
            let migratedApps = 0;
            for (const d of appsSnap.docs) {
                const raw = { id: d.id, ...d.data() };
                const hasBloated =
                    raw.status !== undefined ||
                    raw.offerText !== undefined ||
                    raw.offerUrl !== undefined ||
                    raw.matchedKeywords !== undefined ||
                    raw.cvSnapshot !== undefined ||
                    raw.pdfBase64 !== undefined ||
                    raw.coverLetter !== undefined ||
                    raw.linkedinMessage !== undefined ||
                    raw.emailMessage !== undefined ||
                    raw.interviewNotes !== undefined ||
                    raw.interviewDateTime !== undefined ||
                    raw.companyBriefing !== undefined ||
                    raw.postInterviewChecklist !== undefined ||
                    Array.isArray(raw.studyNotes) ||
                    raw.schemaVersion !== 3;

                if (!hasBloated) continue;

                const { header, offerPart, docPart, interviewPart } = this._splitApplicationPayload(raw, d.id, raw.updatedAt || now);
                await Promise.all([
                    this.fbStore.setDoc(this.fbStore.doc(this.db, 'application_offers', d.id), offerPart, { merge: true }),
                    this.fbStore.setDoc(this.fbStore.doc(this.db, 'application_documents', d.id), docPart, { merge: true }),
                    interviewPart
                        ? this.fbStore.setDoc(this.fbStore.doc(this.db, 'application_interviews', d.id), interviewPart, { merge: true })
                        : Promise.resolve()
                ]);
                if (Array.isArray(raw.studyNotes) && raw.studyNotes.length) {
                    for (let i = 0; i < raw.studyNotes.length; i++) {
                        const n = raw.studyNotes[i];
                        const noteId = n.id || `note_${Date.now()}_${i}`;
                        await this.fbStore.setDoc(this.fbStore.doc(this.db, 'application_study_notes', noteId), {
                            id: noteId,
                            applicationId: d.id,
                            title: n.title || 'Apunte de estudio',
                            content: n.content || '',
                            source: n.source || 'Apunte migrado',
                            savedAt: n.savedAt || now,
                            updatedAt: n.updatedAt || n.savedAt || now
                        }, { merge: true });
                    }
                    header.studyNotesCount = raw.studyNotes.length;
                }
                const cleanHeader = { ...this._legacyFieldsToDelete(), ...header };
                await this.fbStore.setDoc(this.fbStore.doc(this.db, 'applications', d.id), cleanHeader, { merge: true });
                migratedApps++;
            }
            if (migratedApps > 0) {
                details.push(`${migratedApps} postulación(es) → 3NF (application_offers / documents / interviews / study_notes)`);
            }
        } catch (err) {
            if (this._isPermissionDenied(err)) {
                this.needsRulesUpdate = true;
            }
            console.warn('Error durante migración automática de esquema:', err.message);
        }

        return { migrated: details.length, details };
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
