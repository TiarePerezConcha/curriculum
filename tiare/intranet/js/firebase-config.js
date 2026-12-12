// ============================================================================
// CONFIGURACIÓN DE FIREBASE — INTRANET PRIVADA DE TIARE PÉREZ CONCHA
// Proyecto conectado: curriculum-efcdf (Intranet CV Tiare)
// ============================================================================
// Nota: En Firebase Web Apps, firebaseConfig es un identificador público del
// proyecto. La seguridad real vive en Authentication (Google Sign-In) +
// Firestore Security Rules (tiare/intranet/firestore.rules).
// ============================================================================

export const PRIMARY_ADMIN_EMAILS = [
    'tiare.perezconcha@gmail.com',
    'tiare.carrera.2014@gmail.com'
];

export const PRIMARY_ADMIN_EMAIL = PRIMARY_ADMIN_EMAILS[0];

export const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCf1ZfZ0IcQni53Wv5Zo3OOGaODe3oiyck',
    authDomain: 'curriculum-efcdf.firebaseapp.com',
    projectId: 'curriculum-efcdf',
    storageBucket: 'curriculum-efcdf.firebasestorage.app',
    messagingSenderId: '354853422136',
    appId: '1:354853422136:web:f3637daf89aa149824d2cd',
    measurementId: 'G-G1DWW0G8FF'
};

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
