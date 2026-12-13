// ============================================================================
// SERVICIO DE AUTENTICACIÓN GOOGLE + CLOUD FIRESTORE (CON FALLBACK LOCAL DEV)
// ============================================================================

import { FIREBASE_CONFIG, HAS_CUSTOM_FIREBASE_OVERRIDE, PRIMARY_ADMIN_EMAIL, PRIMARY_ADMIN_EMAILS, isFirebaseConfigured } from './firebase-config.js';
import { DEFAULT_PROFILE_DATA, PROFILE_SCHEMA_VERSION } from './profile-data.js';

const LOCAL_KEYS = {
    APPLICATIONS: 'tiare_intranet_applications_v1',
    APP_DOCUMENTS: 'tiare_intranet_app_documents_v1',
    APP_INTERVIEWS: 'tiare_intranet_app_interviews_v1',
    APP_STUDY_NOTES: 'tiare_intranet_app_study_notes_v1',
    PROFILE: 'tiare_intranet_profile_v1',
    AI_SETTINGS: 'tiare_intranet_ai_settings_v1',
    AUTH_EMAILS: 'tiare_intranet_authorized_emails_v1',
    PUBLIC_MEDIA: 'tiare_intranet_public_media_v1'
};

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

    // ==================== HISTORIAL DE POSTULACIONES (ESQUEMA NORMALIZADO) ====================

    _isPermissionDenied(err) {
        const code = String(err?.code || '').toLowerCase();
        const msg = String(err?.message || '').toLowerCase();
        return code.includes('permission-denied') || msg.includes('missing or insufficient permissions');
    }

    _extractHeaderFlags(appData = {}) {
        const notesObj = appData.interviewNotes && typeof appData.interviewNotes === 'object' ? appData.interviewNotes : null;
        const hasInterviewNotes = Boolean(notesObj && Object.values(notesObj).some(v => typeof v === 'string' && v.trim()));
        return {
            hasPdf: Boolean(appData.hasPdf || appData.pdfBase64),
            pdfFileName: appData.pdfFileName || '',
            pdfSizeKb: Number(appData.pdfSizeKb || 0),
            hasCoverLetter: Boolean(appData.hasCoverLetter || (appData.coverLetter && String(appData.coverLetter).trim())),
            hasOutreachMessages: Boolean(
                appData.hasOutreachMessages ||
                (appData.linkedinMessage && String(appData.linkedinMessage).trim()) ||
                (appData.emailMessage && String(appData.emailMessage).trim())
            ),
            hasInterviewDetails: Boolean(appData.hasInterviewDetails || hasInterviewNotes || appData.companyBriefing),
            interviewDateTime: notesObj ? (notesObj.datetime || '') : (appData.interviewDateTime || ''),
            interviewModality: notesObj ? (notesObj.modality || '') : (appData.interviewModality || ''),
            interviewLocationLink: notesObj ? (notesObj.locationLink || '') : (appData.interviewLocationLink || ''),
            interviewSalary: notesObj ? (notesObj.salary || '') : (appData.interviewSalary || ''),
            interviewSchedule: notesObj ? (notesObj.schedule || '') : (appData.interviewSchedule || ''),
            studyNotesCount: Array.isArray(appData.studyNotes)
                ? appData.studyNotes.length
                : Number(appData.studyNotesCount || 0)
        };
    }

    _splitApplicationPayload(appData = {}, id, now) {
        const flags = this._extractHeaderFlags(appData);
        const header = {
            id,
            parentApplicationId: appData.parentApplicationId || null,
            rootOfferId: appData.rootOfferId || id,
            versionNumber: Number(appData.versionNumber || 1),
            isEditedVariant: Boolean(appData.isEditedVariant),
            parentReferenceLabel: appData.parentReferenceLabel || '',
            company: appData.company || '',
            companyFolio: appData.companyFolio || '',
            isAnonymousCompany: Boolean(appData.isAnonymousCompany),
            jobTitle: appData.jobTitle || '',
            offerUrl: appData.offerUrl || appData.jobUrl || '',
            offerText: appData.offerText || appData.jobText || '',
            status: appData.status || 'Postulada',
            notes: appData.notes || '',
            atsScore: Number(appData.atsScore || 0),
            trackLabel: appData.trackLabel || appData.focusLabel || '',
            matchedKeywords: Array.isArray(appData.matchedKeywords) ? appData.matchedKeywords : [],
            missingKeywords: Array.isArray(appData.missingKeywords) ? appData.missingKeywords : [],
            refinedByAI: Boolean(appData.refinedByAI ?? appData.isAiRefined),
            ...flags,
            schemaVersion: 2,
            createdAt: appData.createdAt || now,
            updatedAt: now
        };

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

        return { header, docPart, interviewPart };
    }

    async listApplications() {
        if (this.mode === 'firebase' && this.db) {
            const q = this.fbStore.query(
                this.fbStore.collection(this.db, 'applications'),
                this.fbStore.orderBy('createdAt', 'desc')
            );
            const snap = await this.fbStore.getDocs(q);
            const items = [];
            snap.forEach(d => {
                const raw = { id: d.id, ...d.data() };
                const flags = this._extractHeaderFlags(raw);
                items.push({ ...raw, ...flags });
            });
            return items;
        }

        const raw = localStorage.getItem(LOCAL_KEYS.APPLICATIONS);
        const items = raw ? JSON.parse(raw) : [];
        return items
            .map(item => ({ ...item, ...this._extractHeaderFlags(item) }))
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    /**
     * Hidrata los datos externos normalizados (1:1 documentos, 1:1 entrevista, 1:N apuntes)
     * manteniendo 100% compatibilidad con registros antiguos que aún los tengan embebidos.
     */
    async loadApplicationDetails(appId, baseApp = null) {
        if (!appId) return baseApp || null;
        let docData = null;
        let interviewData = null;
        let notesList = null;

        if (this.mode === 'firebase' && this.db) {
            try {
                const [docSnap, intSnap] = await Promise.all([
                    this.fbStore.getDoc(this.fbStore.doc(this.db, 'application_documents', appId)),
                    this.fbStore.getDoc(this.fbStore.doc(this.db, 'application_interviews', appId))
                ]);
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
            const docsMap = readLocalMap(LOCAL_KEYS.APP_DOCUMENTS);
            const intsMap = readLocalMap(LOCAL_KEYS.APP_INTERVIEWS);
            docData = docsMap[appId] || null;
            interviewData = intsMap[appId] || null;
            notesList = await this.listStudyNotes(appId);
        }

        const merged = { ...(baseApp || { id: appId }) };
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
        return { ...merged, ...this._extractHeaderFlags(merged), _hydrated: true };
    }

    async saveApplication(appData) {
        const now = new Date().toISOString();
        const id = appData.id || `app_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const { header, docPart, interviewPart } = this._splitApplicationPayload(appData, id, now);

        if (this.mode === 'firebase' && this.db) {
            try {
                await this.fbStore.setDoc(this.fbStore.doc(this.db, 'application_documents', id), docPart, { merge: true });
                if (interviewPart) {
                    await this.fbStore.setDoc(this.fbStore.doc(this.db, 'application_interviews', id), interviewPart, { merge: true });
                }
                // Eliminar campos pesados heredados de la cabecera liviana si existían
                const cleanHeader = { ...header };
                if (typeof this.fbStore.deleteField === 'function') {
                    const df = this.fbStore.deleteField();
                    cleanHeader.cvSnapshot = df;
                    cleanHeader.pdfBase64 = df;
                    cleanHeader.selectionState = df;
                    cleanHeader.coverLetter = df;
                    cleanHeader.linkedinMessage = df;
                    cleanHeader.emailMessage = df;
                    cleanHeader.interviewNotes = df;
                    cleanHeader.companyBriefing = df;
                    cleanHeader.postInterviewChecklist = df;
                    cleanHeader.studyNotes = df;
                }
                await this.fbStore.setDoc(this.fbStore.doc(this.db, 'applications', id), cleanHeader, { merge: true });
                return { ...header, ...docPart, ...(interviewPart || {}), id, _hydrated: true };
            } catch (err) {
                if (this._isPermissionDenied(err)) {
                    this.needsRulesUpdate = true;
                    // Fallback seguro mientras el usuario actualiza firestore.rules
                    const fallbackPayload = {
                        ...header,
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

        const list = await this.listApplications();
        const idx = list.findIndex(item => item.id === id);
        if (idx >= 0) {
            list[idx] = header;
        } else {
            list.unshift(header);
        }
        localStorage.setItem(LOCAL_KEYS.APPLICATIONS, JSON.stringify(list));

        const docsMap = readLocalMap(LOCAL_KEYS.APP_DOCUMENTS);
        docsMap[id] = { ...(docsMap[id] || {}), ...docPart };
        writeLocalMap(LOCAL_KEYS.APP_DOCUMENTS, docsMap);

        if (interviewPart) {
            const intsMap = readLocalMap(LOCAL_KEYS.APP_INTERVIEWS);
            intsMap[id] = { ...(intsMap[id] || {}), ...interviewPart };
            writeLocalMap(LOCAL_KEYS.APP_INTERVIEWS, intsMap);
        }
        return { ...header, ...docPart, ...(interviewPart || {}), id, _hydrated: true };
    }

    async updateApplicationFields(id, partialFields = {}) {
        const updatedAt = new Date().toISOString();
        const docKeys = ['pdfBase64', 'pdfFileName', 'pdfSizeKb', 'cvSnapshot', 'selectionState', 'coverLetter', 'linkedinMessage', 'emailMessage'];
        const intKeys = ['interviewNotes', 'companyBriefing', 'postInterviewChecklist'];

        const docUpdates = {};
        const intUpdates = {};
        const headerUpdates = { updatedAt };

        Object.entries(partialFields).forEach(([k, v]) => {
            if (k === 'studyNotes') return; // Los apuntes 1:N se gestionan con saveStudyNote / deleteStudyNote
            if (docKeys.includes(k)) {
                docUpdates[k] = k === 'cvSnapshot' ? stripHeavyFieldsFromSnapshot(v) : v;
            } else if (intKeys.includes(k)) {
                intUpdates[k] = v;
            } else {
                headerUpdates[k] = v;
            }
        });

        // Actualizar índices rápidos en cabecera para que Historial, Agenda y Comparador no descarguen blobs
        if ('pdfBase64' in docUpdates) headerUpdates.hasPdf = Boolean(docUpdates.pdfBase64);
        if ('pdfFileName' in docUpdates) headerUpdates.pdfFileName = docUpdates.pdfFileName;
        if ('pdfSizeKb' in docUpdates) headerUpdates.pdfSizeKb = docUpdates.pdfSizeKb;
        if ('coverLetter' in docUpdates) headerUpdates.hasCoverLetter = Boolean(String(docUpdates.coverLetter || '').trim());
        if ('linkedinMessage' in docUpdates || 'emailMessage' in docUpdates) {
            headerUpdates.hasOutreachMessages = Boolean(
                String(docUpdates.linkedinMessage || '').trim() || String(docUpdates.emailMessage || '').trim()
            );
        }
        if ('interviewNotes' in intUpdates) {
            const n = intUpdates.interviewNotes;
            const hasAny = Boolean(n && typeof n === 'object' && Object.values(n).some(v => typeof v === 'string' && v.trim()));
            headerUpdates.hasInterviewDetails = hasAny;
            headerUpdates.interviewDateTime = n?.datetime || '';
            headerUpdates.interviewModality = n?.modality || '';
            headerUpdates.interviewLocationLink = n?.locationLink || '';
            headerUpdates.interviewSalary = n?.salary || '';
            headerUpdates.interviewSchedule = n?.schedule || '';
        }
        if ('companyBriefing' in intUpdates && intUpdates.companyBriefing) {
            headerUpdates.hasInterviewDetails = true;
        }

        if (this.mode === 'firebase' && this.db) {
            const df = typeof this.fbStore.deleteField === 'function' ? this.fbStore.deleteField() : null;
            try {
                if (Object.keys(docUpdates).length > 0) {
                    await this.fbStore.setDoc(
                        this.fbStore.doc(this.db, 'application_documents', id),
                        { applicationId: id, ...docUpdates, updatedAt },
                        { merge: true }
                    );
                    if (df) {
                        Object.keys(docUpdates).forEach(k => {
                            if (k !== 'pdfFileName' && k !== 'pdfSizeKb') headerUpdates[k] = df;
                        });
                    }
                }
                if (Object.keys(intUpdates).length > 0) {
                    await this.fbStore.setDoc(
                        this.fbStore.doc(this.db, 'application_interviews', id),
                        { applicationId: id, ...intUpdates, updatedAt },
                        { merge: true }
                    );
                    if (df) {
                        Object.keys(intUpdates).forEach(k => { headerUpdates[k] = df; });
                    }
                }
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
        const list = await this.listApplications();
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
            // Borrado en cascada de las colecciones relacionadas
            try {
                const notes = await this.listStudyNotes(id);
                await Promise.all([
                    this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'application_documents', id)).catch(() => {}),
                    this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'application_interviews', id)).catch(() => {}),
                    ...notes.map(n => this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'application_study_notes', n.id)).catch(() => {}))
                ]);
            } catch {}
            await this.fbStore.deleteDoc(this.fbStore.doc(this.db, 'applications', id));
            return;
        }

        const list = (await this.listApplications()).filter(item => item.id !== id);
        localStorage.setItem(LOCAL_KEYS.APPLICATIONS, JSON.stringify(list));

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
