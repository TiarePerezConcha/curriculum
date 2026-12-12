// ============================================================================
// CONFIGURACIÓN DE FIREBASE — INTRANET PRIVADA CV ATS & PORTFOLIO DINÁMICO
// Proyecto conectado por defecto: curriculum-efcdf
// ============================================================================
// Nota: En Firebase Web Apps, firebaseConfig es un identificador público del
// proyecto. La seguridad real vive en Authentication (Google Sign-In) +
// Firestore Security Rules (tiare/intranet/firestore.rules).
//
// Si clonaste este repositorio, reemplaza PRIMARY_ADMIN_EMAILS y FIREBASE_CONFIG
// con los de TU propio proyecto Firebase (o usa el configurador visual en la
// pestaña "Acceso e IA" para generar este archivo listo para pegar).
// ============================================================================

export const CUSTOM_FIREBASE_STORAGE_KEY = 'cv_intranet_custom_firebase_v1';

const DEFAULT_ADMIN_EMAILS = [
    'tiare.perezconcha@gmail.com',
    'tiare.carrera.2014@gmail.com'
];

const DEFAULT_FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCf1ZfZ0IcQni53Wv5Zo3OOGaODe3oiyck',
    authDomain: 'curriculum-efcdf.firebaseapp.com',
    projectId: 'curriculum-efcdf',
    storageBucket: 'curriculum-efcdf.firebasestorage.app',
    messagingSenderId: '354853422136',
    appId: '1:354853422136:web:f3637daf89aa149824d2cd',
    measurementId: 'G-G1DWW0G8FF'
};

function loadBrowserOverride() {
    try {
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CUSTOM_FIREBASE_STORAGE_KEY) : null;
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed?.firebaseConfig?.projectId && parsed?.firebaseConfig?.apiKey) {
            return parsed;
        }
    } catch {}
    return null;
}

const override = loadBrowserOverride();

export const HAS_CUSTOM_FIREBASE_OVERRIDE = Boolean(override);

export const PRIMARY_ADMIN_EMAILS = override?.adminEmails?.length
    ? override.adminEmails
    : DEFAULT_ADMIN_EMAILS;

export const PRIMARY_ADMIN_EMAIL = PRIMARY_ADMIN_EMAILS[0];

export const FIREBASE_CONFIG = override?.firebaseConfig
    ? { ...override.firebaseConfig }
    : { ...DEFAULT_FIREBASE_CONFIG };

export function saveCustomFirebaseOverride(firebaseConfig, adminEmails = []) {
    const cleanEmails = (adminEmails || [])
        .map(e => String(e || '').trim().toLowerCase())
        .filter(Boolean);
    localStorage.setItem(
        CUSTOM_FIREBASE_STORAGE_KEY,
        JSON.stringify({ firebaseConfig, adminEmails: cleanEmails })
    );
}

export function clearCustomFirebaseOverride() {
    localStorage.removeItem(CUSTOM_FIREBASE_STORAGE_KEY);
}

export function isFirebaseConfigured() {
    return (
        Boolean(FIREBASE_CONFIG.apiKey) &&
        !FIREBASE_CONFIG.apiKey.startsWith('PEGA_AQUI') &&
        Boolean(FIREBASE_CONFIG.projectId) &&
        !FIREBASE_CONFIG.projectId.startsWith('PEGA_AQUI') &&
        Boolean(FIREBASE_CONFIG.authDomain) &&
        !FIREBASE_CONFIG.authDomain.startsWith('PEGA_AQUI')
    );
}
