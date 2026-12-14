// ============================================================================
// CONTROLADOR PRINCIPAL DE LA INTRANET PRIVADA CV ATS — TIARE PÉREZ CONCHA
// ============================================================================

import { DEFAULT_PROFILE_DATA, isProfileEmpty } from './profile-data.js';
import {
    FIREBASE_CONFIG,
    HAS_CUSTOM_FIREBASE_OVERRIDE,
    isFirebaseConfigured,
    PRIMARY_ADMIN_EMAILS,
    saveCustomFirebaseOverride,
    clearCustomFirebaseOverride
} from './firebase-config.js';
import { storageService } from './storage-service.js';
import {
    analyzeOfferForRecommendations,
    buildAndEvaluateCVFromAnalysis,
    evaluateGeneratedCV,
    extractOfferHints,
    refineCVWithAI,
    testAIConnection,
    polishGrammarWithAI,
    buildProfileFromFreeTextWithAI,
    chatWithCareerCoachAI,
    generateInterviewStudyPackAI,
    runInterviewSimulatorTurnAI,
    researchCompanyForInterviewAI
} from './ats-engine.js';
import { reviewCVGrammar, applyGrammarIssue, applyAllGrammarIssues, addIgnoredGrammarWord } from './grammar-assistant.js';
import {
    renderATSCVHtml,
    renderATSCVPlainText,
    exportATSPdf,
    exportATSWordDoc,
    exportATSTxt,
    exportCoverLetterPdf,
    buildATSPdfPayload,
    downloadStoredPdf,
    openStoredPdfInNewTab
} from './cv-renderer.js';
import { renderVisualProfileEditor } from './profile-editor-ui.js';

const KEYWORD_TAG_COLORS = [
    'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
    'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
    'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
    'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
    'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30'
];

function getKeywordColor(index) {
    return KEYWORD_TAG_COLORS[index % KEYWORD_TAG_COLORS.length];
}

const STATUS_BADGE_MAP = {
    'Postulada': 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
    'Borrador': 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
    'En revisión': 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
    'Simular entrevista': 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/40',
    'Entrevista': 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
    'Prueba técnica': 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
    'Oferta': 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    'Descartada': 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
};

const INTERVIEW_ELIGIBLE_STATUSES = new Set(['Entrevista', 'Prueba técnica', 'Simular entrevista']);

const ANON_COMPANY_REGEX = /^(an[oó]nim[ao]?|empresa\s*an[oó]nim[ao]?|confidencial|empresa\s*confidencial|reservad[ao]|sin\s*nombre|no\s*indica|desconocid[ao]|privad[ao]|n\/a|s\/n|emp-\d+)$/i;

function getNextAnonymousFolio(applications = []) {
    let maxNum = 0;
    (applications || []).forEach(app => {
        const candidates = [app.companyFolio || '', app.company || ''];
        candidates.forEach(str => {
            const m = String(str).match(/\bEMP-(\d+)\b/i);
            if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10) || 0);
        });
    });
    return `EMP-${String(maxNum + 1).padStart(2, '0')}`;
}

function resolveCompanyAndFolio(rawCompany, existingRecord = null) {
    const clean = String(rawCompany || '').trim();
    const existingFolio = existingRecord?.companyFolio || (String(clean).match(/\b(EMP-\d+)\b/i)?.[1]?.toUpperCase() || '');

    // Si ya contiene EMP-XX, conservar ese folio
    if (existingFolio && (/an[oó]nim|confidencial|emp-\d+/i.test(clean) || !clean)) {
        const normalizedCompany = /\bEMP-\d+\b/i.test(clean)
            ? clean
            : `Empresa Anónima (${existingFolio})`;
        return { company: normalizedCompany, companyFolio: existingFolio, isAnonymousCompany: true };
    }

    if (!clean || ANON_COMPANY_REGEX.test(clean)) {
        const folio = existingFolio || getNextAnonymousFolio(state.applications);
        return {
            company: `Empresa Anónima (${folio})`,
            companyFolio: folio,
            isAnonymousCompany: true
        };
    }

    return { company: clean, companyFolio: existingRecord?.companyFolio || '', isAnonymousCompany: false };
}

const SAMPLE_OFFER = {
    company: 'TechNova Chile',
    title: 'Desarrolladora Full-Stack Junior (React / Node.js)',
    url: 'https://www.linkedin.com/jobs/view/ejemplo-fullstack-react-nodejs',
    text: `Buscamos Desarrolladora Full-Stack Junior para integrarse a nuestro equipo ágil de producto digital en Santiago (modalidad híbrida).

Responsabilidades:
- Desarrollar interfaces web responsivas con React, JavaScript (ES6+), HTML5, CSS3 y Tailwind CSS o Bootstrap.
- Construir y mantener APIs REST escalables con Node.js y Express.
- Diseñar consultas y modelado de datos en PostgreSQL o Supabase.
- Colaborar mediante Git y GitHub bajo metodologías ágiles (Scrum).
- Aplicar buenas prácticas de seguridad, autenticación JWT y control de acceso por roles (RBAC).

Deseable (plus):
- Conocimientos en Docker, AWS o Firebase.
- Experiencia en reportería, dashboards o integración con herramientas CRM.
- Titulado/a o estudiante avanzado de Analista Programador o Ingeniería en Informática.`
};

const state = {
    user: null,
    profile: structuredClone(DEFAULT_PROFILE_DATA),
    publicMedia: { photoDataUrl: '', photoFileName: '', cvPdfDataUrl: '', cvPdfFileName: '' },
    aiSettings: { provider: 'gemini', apiKey: '', model: 'gemini-3.5-flash-lite', language: 'es', customEndpoint: '' },
    applications: [],
    authorizedEmails: [],
    profileBackups: [],
    hasUnsavedDraft: false,
    aiAlertDismissed: false,
    coachChatHistory: [],
    activeInterviewAppId: null,
    interviewSimHistory: [],
    interviewStudyCache: {},
    currentAnalysis: null,
    currentCV: null,
    currentDiagnostics: null,
    extraConfirmedSkills: [],
    grammarIssues: [],
    grammarHighlightEnabled: false,
    activeGrammarIssueId: null,
    previewMode: 'formatted' // 'formatted' | 'plaintext'
};

// ==================== INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', async () => {
    initTheme();
    initIntranetGoogleTranslate();
    bindAuthUI();
    bindWorkspaceUI();
    await bootstrapAuth();
});

let intranetTranslateBound = false;
function initIntranetGoogleTranslate() {
    if (intranetTranslateBound) return;
    intranetTranslateBound = true;

    const headerSel = document.getElementById('intranet-lang-select');
    const authSel = document.getElementById('intranet-lang-select-auth');

    const getActiveCookieLang = () => {
        const m = document.cookie.match(/googtrans=\/es\/([^;]+)/);
        return m ? m[1] : 'es';
    };
    const current = getActiveCookieLang();
    if (headerSel) headerSel.value = current;
    if (authSel) authSel.value = current;

    const loadScript = (cb) => {
        if (window.google?.translate?.TranslateElement) {
            cb();
            return;
        }
        window.googleTranslateElementInit = () => {
            try {
                new window.google.translate.TranslateElement({
                    pageLanguage: 'es',
                    autoDisplay: false
                }, 'google_translate_element');
            } catch {}
            setTimeout(cb, 350);
        };
        if (!document.getElementById('google-translate-script')) {
            const s = document.createElement('script');
            s.id = 'google-translate-script';
            s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
            s.async = true;
            document.head.appendChild(s);
        }
    };

    const setLang = (lang) => {
        if (headerSel) headerSel.value = lang;
        if (authSel) authSel.value = lang;
        const domain = window.location.hostname;
        if (lang === 'es') {
            document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
            if (domain && domain !== 'localhost' && domain !== '127.0.0.1') {
                document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${domain};`;
            }
            window.location.reload();
            return;
        }
        document.cookie = `googtrans=/es/${lang}; path=/;`;
        if (domain && domain !== 'localhost' && domain !== '127.0.0.1') {
            document.cookie = `googtrans=/es/${lang}; path=/; domain=.${domain};`;
        }
        loadScript(() => {
            const combo = document.querySelector('.goog-te-combo');
            if (combo) {
                combo.value = lang;
                combo.dispatchEvent(new Event('change'));
            } else {
                window.location.reload();
            }
        });
    };

    if (current !== 'es') {
        loadScript(() => {});
    }

    headerSel?.addEventListener('change', (e) => setLang(e.target.value));
    authSel?.addEventListener('change', (e) => setLang(e.target.value));
}

function initTheme() {
    const html = document.documentElement;
    const saved = localStorage.getItem('theme');
    if (saved === 'light') {
        html.classList.remove('dark');
    } else {
        html.classList.add('dark');
    }

    const syncIcons = () => {
        const isDark = html.classList.contains('dark');
        document.querySelectorAll('.theme-toggle-btn i').forEach(icon => {
            icon.className = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon text-indigo-600';
        });
    };
    syncIcons();

    document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            html.classList.toggle('dark');
            localStorage.setItem('theme', html.classList.contains('dark') ? 'dark' : 'light');
            syncIcons();
        });
    });
}

async function bootstrapAuth() {
    const firebaseActions = document.getElementById('auth-firebase-actions');
    const setupNeeded = document.getElementById('auth-setup-needed');
    const localPreviewBtn = document.getElementById('btn-local-preview');
    const prodLockMsg = document.getElementById('prod-lock-msg');
    const gateBadge = document.getElementById('auth-gate-badge');
    const gateSubtitle = document.getElementById('auth-gate-subtitle');

    const activateFirstSetupAccess = (isCloned = false) => {
        firebaseActions?.classList.add('hidden');
        setupNeeded?.classList.remove('hidden');
        localPreviewBtn?.classList.remove('hidden');
        prodLockMsg?.classList.add('hidden');
        if (gateBadge) {
            gateBadge.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Primera Configuración — Acceso Abierto';
            gateBadge.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/35 text-xs font-mono font-bold uppercase tracking-wider';
        }
        if (gateSubtitle) {
            gateSubtitle.textContent = isCloned
                ? 'Copia nueva detectada sin Base de Datos propia. Entra libremente para completar los Primeros Pasos (1–5); al conectar tu Firebase y publicar, esta intranet pasará automáticamente a Área Restringida.'
                : 'Firebase aún no está conectado. Entra para configurar tu perfil y conectar tu propia Base de Datos.';
        }
    };

    if (!isFirebaseConfigured()) {
        activateFirstSetupAccess(false);
        return;
    }

    try {
        const initRes = await storageService.initFirebase();
        if (!initRes.configured) {
            activateFirstSetupAccess(Boolean(initRes.clonedTemplate));
            return;
        }
        storageService.subscribeAuth(
            async (user) => {
                await onAuthenticated(user);
            },
            () => {
                showAuthGate();
            },
            (deniedEmail, detail) => {
                showAuthGate(
                    `Acceso denegado para <strong>${escapeHtml(deniedEmail || 'esta cuenta')}</strong>. Solo cuentas autorizadas en Firebase pueden entrar.` +
                    (detail ? `<br><span class="opacity-80">Detalle: ${escapeHtml(detail)}</span>` : '')
                );
            }
        );
    } catch (err) {
        showAuthGate(`No se pudo inicializar Firebase: ${escapeHtml(err.message)}`);
    }
}

let _rulesUpdateToastShown = false;
async function ensureAppHydrated(app) {
    if (!app || app.isLocalDemo || app._hydrated) return app;
    try {
        const full = await storageService.loadApplicationDetails(app.id, app);
        const idx = (state.applications || []).findIndex(a => a.id === app.id);
        if (idx >= 0) {
            state.applications[idx] = full;
        }
        if (storageService.needsRulesUpdate && !_rulesUpdateToastShown) {
            _rulesUpdateToastShown = true;
            showToast('ℹ️ Aviso BD: Copia las nuevas reglas en "Acceso e IA → Copiar Reglas (firestore.rules)" y publícalas en Firebase Console para activar las colecciones separadas.', 'warning');
        }
        return full;
    } catch (err) {
        console.warn('Error hidratando detalles de la postulación:', err);
        return app;
    }
}

function bindAuthUI() {
    document.getElementById('btn-google-login')?.addEventListener('click', async () => {
        hideAuthError();
        try {
            await storageService.signInWithGoogle();
        } catch (err) {
            if (err.code !== 'auth/popup-closed-by-user') {
                showAuthError(`Error al iniciar sesión con Google: ${escapeHtml(err.message)}`);
            }
        }
    });

    document.getElementById('btn-local-preview')?.addEventListener('click', async () => {
        try {
            const user = storageService.enterLocalPreviewMode();
            await onAuthenticated(user);
        } catch (err) {
            showAuthError(escapeHtml(err.message));
        }
    });

    document.getElementById('btn-logout')?.addEventListener('click', async () => {
        await storageService.signOut();
        state.user = null;
        showAuthGate();
        showToast('Sesión cerrada correctamente.', 'info');
    });
}

function showAuthGate(errorHtml = '') {
    document.getElementById('auth-gate').classList.remove('hidden');
    document.getElementById('intranet-app-root').classList.add('hidden');
    if (errorHtml) {
        showAuthError(errorHtml);
    } else {
        hideAuthError();
    }
}

function showAuthError(html) {
    const box = document.getElementById('auth-error-box');
    box.innerHTML = html;
    box.classList.remove('hidden');
}

function hideAuthError() {
    document.getElementById('auth-error-box').classList.add('hidden');
}

async function onAuthenticated(user) {
    state.user = user;
    document.getElementById('auth-gate').classList.add('hidden');
    document.getElementById('intranet-app-root').classList.remove('hidden');

    document.getElementById('header-user-email').textContent = user.email;
    const modeBadge = document.getElementById('storage-mode-badge');
    const fbStatus = document.getElementById('settings-firebase-status');

    if (user.mode === 'firebase') {
        modeBadge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Firebase Conectado';
        modeBadge.className = 'hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30';
        fbStatus.textContent = 'Conectado a Cloud Firestore (curriculum-efcdf)';
        fbStatus.className = 'text-xs font-mono font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
    } else {
        modeBadge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Modo Local (Dev)';
        modeBadge.className = 'hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30';
        fbStatus.textContent = 'Modo prueba local (pendiente pegar claves en firebase-config.js)';
        fbStatus.className = 'text-xs font-mono font-bold px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400';
    }

    await loadAllData();
    resetGeneratorUIState();
}

async function loadAllData() {
    try {
        if (state.user?.mode === 'firebase') {
            const mig = await storageService.migrateLegacySchemaToNormalized().catch(() => ({ migrated: 0, details: [] }));
            if (mig.migrated > 0) {
                showToast(`✅ Base de Datos normalizada automáticamente (${mig.details.join(' · ')}).`, 'success');
            }
        }
        const [profile, aiSettings, applications, authorizedEmails, profileBackups, publicMedia] = await Promise.all([
            storageService.loadProfile(),
            storageService.loadAISettings(),
            storageService.listApplications(),
            storageService.listAuthorizedEmails(),
            storageService.listProfileBackups(5).catch(() => []),
            storageService.loadPublicMedia().catch(() => ({}))
        ]);
        state.profile = profile;
        state.publicMedia = {
            photoDataUrl: publicMedia?.photoDataUrl || '',
            photoFileName: publicMedia?.photoFileName || '',
            cvPdfDataUrl: publicMedia?.cvPdfDataUrl || '',
            cvPdfFileName: publicMedia?.cvPdfFileName || ''
        };
        state.aiSettings = aiSettings;
        state.applications = withLocalDemoApplicationIfEmpty(applications);
        state.authorizedEmails = authorizedEmails;
        state.profileBackups = profileBackups;
        setProfileUnsavedDraft(false);

        hydrateProfileForm();
        hydrateAISettingsForm();
        hydrateDbConfigForm();
        updateGlobalConnectionAlerts();
        renderProfileBackups();
        renderAuthorizedEmails();
        renderHistory();
        renderInterviewTab();
        await checkLocalSeedAvailability();

        if (isProfileEmpty(state.profile)) {
            switchTab('profile');
            showToast('Perfil vacío detectado: abre cualquier bloque o usa el Asistente IA / JSON para generar tu portfolio.', 'info');
        }
        updateProfileDbStatus();
    } catch (err) {
        console.error(err);
        showToast(`Error cargando datos: ${err.message}`, 'error');
    }
}

// ==================== WORKSPACE UI BINDINGS ====================

function bindWorkspaceUI() {
    // Tabs
    document.querySelectorAll('.intra-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    // Generator actions (Paso 1: Analizar oferta -> Paso 2: Elegir sin check -> Paso 3: Generar CV y evaluar %)
    document.getElementById('btn-load-sample')?.addEventListener('click', () => {
        document.getElementById('editing-app-id').value = '';
        document.getElementById('offer-company').value = SAMPLE_OFFER.company;
        document.getElementById('offer-title').value = SAMPLE_OFFER.title;
        document.getElementById('offer-url').value = SAMPLE_OFFER.url;
        document.getElementById('offer-text').value = SAMPLE_OFFER.text;
        state.extraConfirmedSkills = [];
        handleAnalyzeOffer();
    });

    document.getElementById('btn-autodetect')?.addEventListener('click', () => {
        const text = document.getElementById('offer-text').value;
        if (!text.trim()) {
            showToast('Pega primero el texto de la oferta.', 'warning');
            return;
        }
        const hints = extractOfferHints(text);
        if (hints.suggestedTitle && !document.getElementById('offer-title').value.trim()) {
            document.getElementById('offer-title').value = hints.suggestedTitle;
        }
        if (hints.suggestedCompany && !document.getElementById('offer-company').value.trim()) {
            document.getElementById('offer-company').value = hints.suggestedCompany;
        }
        showToast('Detección automática aplicada.', 'info');
    });

    document.getElementById('btn-analyze-offer')?.addEventListener('click', handleAnalyzeOffer);
    document.getElementById('btn-generate-ats')?.addEventListener('click', () => handleBuildAndEvaluateCV(true));
    document.getElementById('btn-set-anon-company')?.addEventListener('click', () => {
        const nextFolio = getNextAnonymousFolio(state.applications);
        const inp = document.getElementById('offer-company');
        if (inp) inp.value = `Empresa Anónima (${nextFolio})`;
        showToast(`Folio asignado: ${nextFolio}. Al guardar podrás buscarla fácilmente por "${nextFolio}".`, 'info');
    });

    // Entrevista y Entrenamiento con IA
    document.getElementById('btn-interview-go-ai')?.addEventListener('click', () => switchTab('settings'));
    document.getElementById('btn-generate-study-pack')?.addEventListener('click', handleGenerateStudyPack);
    document.getElementById('btn-start-interview-sim')?.addEventListener('click', handleStartInterviewSim);
    document.getElementById('btn-interview-sim-send')?.addEventListener('click', () => {
        const inp = document.getElementById('interview-sim-input');
        const txt = inp?.value.trim();
        if (txt) {
            inp.value = '';
            handleSendInterviewSimReply(txt);
        }
    });
    document.getElementById('interview-sim-input')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            document.getElementById('btn-interview-sim-send')?.click();
        }
    });
    document.getElementById('btn-sim-ask-tech-exercise')?.addEventListener('click', () => {
        handleSendInterviewSimReply('Por favor dame ahora mismo un ejercicio práctico o pregunta de prueba técnica realista para este cargo, y evalúa mi respuesta cuando te conteste.');
    });
    document.getElementById('btn-sim-reset')?.addEventListener('click', () => {
        state.interviewSimHistory = [];
        renderInterviewSimMessages();
        showToast('Simulación reiniciada.', 'info');
    });
    document.getElementById('btn-interview-view-offer')?.addEventListener('click', () => {
        const app = state.applications.find(a => a.id === state.activeInterviewAppId);
        if (app) openOfferModal(app);
    });

    // AI Hybrid Refinement
    document.getElementById('btn-refine-ai')?.addEventListener('click', handleRefineWithAI);

    // Preview toggles
    document.getElementById('btn-view-formatted')?.addEventListener('click', () => setPreviewMode('formatted'));
    document.getElementById('btn-view-plaintext')?.addEventListener('click', () => setPreviewMode('plaintext'));

    // Botones de selección rápida en recomendaciones
    document.getElementById('btn-apply-recommended')?.addEventListener('click', () => {
        if (!state.currentAnalysis) return;
        state.currentAnalysis.skillCategories.forEach(c => { c.included = Boolean(c.recommendedByEngine); });
        state.currentAnalysis.experiences.forEach(e => { e.included = Boolean(e.recommendedByEngine); });
        state.currentAnalysis.projects.forEach(p => { p.included = Boolean(p.recommendedByEngine); });
        renderRecommendationPanels();
        if (state.currentCV) {
            syncSelectionsIntoActiveCV();
            showToast('CV y probabilidad actualizados con los elementos recomendados.', 'info');
        } else {
            showToast('Elementos recomendados marcados. Ahora presiona "2. Generar Currículum y Calcular %".', 'info');
        }
    });

    document.getElementById('btn-clear-selections')?.addEventListener('click', () => {
        if (!state.currentAnalysis) return;
        state.currentAnalysis.skillCategories.forEach(c => { c.included = false; });
        state.currentAnalysis.experiences.forEach(e => { e.included = false; });
        state.currentAnalysis.projects.forEach(p => { p.included = false; });
        renderRecommendationPanels();
        if (state.currentCV) {
            syncSelectionsIntoActiveCV();
        }
        showToast('Todas las casillas desmarcadas.', 'info');
    });

    document.getElementById('btn-exit-edit-mode')?.addEventListener('click', () => {
        resetGeneratorForm();
        showToast('Listo para crear una nueva postulación.', 'info');
    });

    // Asistente de Ortografía y Gramática (Inline sobre el documento CV)
    document.getElementById('btn-check-grammar')?.addEventListener('click', () => handleRunGrammarCheck(true));
    document.getElementById('btn-recheck-grammar')?.addEventListener('click', () => handleRunGrammarCheck(true));
    document.getElementById('btn-close-grammar')?.addEventListener('click', () => {
        state.grammarHighlightEnabled = false;
        state.activeGrammarIssueId = null;
        document.getElementById('grammar-assistant-panel').classList.add('hidden');
        hideGrammarPopover();
        renderCurrentCV();
    });
    document.getElementById('btn-fix-all-grammar')?.addEventListener('click', handleFixAllGrammar);
    document.getElementById('btn-polish-grammar-ai')?.addEventListener('click', handlePolishGrammarAI);
    document.getElementById('btn-grammar-prev')?.addEventListener('click', () => navigateGrammarIssue(-1));
    document.getElementById('btn-grammar-next')?.addEventListener('click', () => navigateGrammarIssue(1));
    document.getElementById('pop-btn-close')?.addEventListener('click', () => {
        state.activeGrammarIssueId = null;
        hideGrammarPopover();
        renderCurrentCV();
    });
    document.getElementById('pop-btn-apply')?.addEventListener('click', handleApplyActivePopoverIssue);
    document.getElementById('pop-btn-ignore')?.addEventListener('click', handleIgnoreActivePopoverIssue);

    // Live quick edits on current CV headline/summary (recalculates real interview score)
    document.getElementById('edit-cv-headline')?.addEventListener('input', (e) => {
        if (!state.currentCV) return;
        state.currentCV.headline = e.target.value;
        renderCurrentCV();
        reEvaluateActiveCV();
    });
    document.getElementById('edit-cv-summary')?.addEventListener('input', (e) => {
        if (!state.currentCV) return;
        state.currentCV.summary = e.target.value;
        renderCurrentCV();
        reEvaluateActiveCV();
    });

    // Export & Save
    document.getElementById('btn-save-application')?.addEventListener('click', () => handleSaveApplication(false));
    document.getElementById('btn-save-as-new-version')?.addEventListener('click', () => handleSaveApplication(true));
    document.getElementById('btn-export-pdf')?.addEventListener('click', () => {
        if (!state.currentCV) return;
        exportATSPdf(state.currentCV);
        showToast('PDF ATS descargado limpio (CV_Tiare_Perez_Concha.pdf).', 'success');
    });
    document.getElementById('btn-export-word')?.addEventListener('click', () => {
        if (!state.currentCV) return;
        exportATSWordDoc(state.currentCV);
        showToast('Archivo Word (.doc) ATS descargado.', 'success');
    });
    document.getElementById('btn-copy-txt')?.addEventListener('click', async () => {
        if (!state.currentCV) return;
        const txt = renderATSCVPlainText(state.currentCV);
        await navigator.clipboard.writeText(txt);
        showToast('Texto plano ATS copiado al portapapeles.', 'success');
    });
    document.getElementById('btn-download-txt')?.addEventListener('click', () => {
        if (!state.currentCV) return;
        exportATSTxt(state.currentCV);
        showToast('Archivo .TXT ATS descargado.', 'success');
    });

    // History filters & actions (búsqueda tolerante a errores + estado + fecha/mes/orden)
    document.getElementById('history-search')?.addEventListener('input', renderHistory);
    document.getElementById('history-status-filter')?.addEventListener('change', renderHistory);
    document.getElementById('history-sort-order')?.addEventListener('change', renderHistory);
    document.getElementById('history-month-filter')?.addEventListener('change', () => {
        const df = document.getElementById('history-date-filter');
        if (df) df.value = '';
        renderHistory();
    });
    document.getElementById('history-date-filter')?.addEventListener('change', () => {
        const mf = document.getElementById('history-month-filter');
        if (mf) mf.value = '';
        renderHistory();
    });
    document.getElementById('btn-clear-history-filters')?.addEventListener('click', () => {
        const s = document.getElementById('history-search');
        const st = document.getElementById('history-status-filter');
        const so = document.getElementById('history-sort-order');
        const mf = document.getElementById('history-month-filter');
        const df = document.getElementById('history-date-filter');
        if (s) s.value = '';
        if (st) st.value = 'ALL';
        if (so) so.value = 'newest';
        if (mf) mf.value = '';
        if (df) df.value = '';
        renderHistory();
    });
    document.getElementById('btn-export-csv')?.addEventListener('click', exportHistoryCSV);
    document.getElementById('btn-new-application')?.addEventListener('click', () => {
        resetGeneratorForm();
        switchTab('generator');
    });

    // Alertas globales BD / IA
    document.getElementById('btn-alert-connect-db')?.addEventListener('click', () => switchTab('settings'));
    document.getElementById('btn-alert-connect-ai')?.addEventListener('click', () => switchTab('settings'));
    document.getElementById('btn-dismiss-ai-alert')?.addEventListener('click', () => {
        state.aiAlertDismissed = true;
        updateGlobalConnectionAlerts();
    });

    // Subida de Foto de Perfil y CV PDF descargable a BD + JSON IA Externa
    document.getElementById('input-upload-photo-file')?.addEventListener('change', handleUploadProfilePhotoFile);
    document.getElementById('btn-remove-photo')?.addEventListener('click', () => {
        state.publicMedia.photoDataUrl = '';
        state.publicMedia.photoFileName = '';
        const inp = document.getElementById('prof-photo');
        if (inp) inp.value = '';
        renderPublicMediaStatus();
        setProfileUnsavedDraft(true);
    });
    document.getElementById('input-upload-cv-pdf-file')?.addEventListener('change', handleUploadPublicCvPdfFile);
    document.getElementById('btn-view-public-cv-pdf')?.addEventListener('click', () => {
        if (state.publicMedia.cvPdfDataUrl) openDataUrlInNewTabApp(state.publicMedia.cvPdfDataUrl);
    });
    document.getElementById('btn-remove-public-cv-pdf')?.addEventListener('click', () => {
        state.publicMedia.cvPdfDataUrl = '';
        state.publicMedia.cvPdfFileName = '';
        const inp = document.getElementById('prof-cv-pdf');
        if (inp) inp.value = '';
        renderPublicMediaStatus();
        setProfileUnsavedDraft(true);
    });
    document.getElementById('btn-copy-external-ai-prompt')?.addEventListener('click', handleCopyExternalAIPrompt);
    document.getElementById('input-import-json-file')?.addEventListener('change', handleImportJsonFile);
    document.getElementById('btn-apply-json-to-editor')?.addEventListener('click', handleApplyJsonToEditor);

    // Profile Editor + Asistente IA de Onboarding + Sidebar + Subida CV + Test de Perfil
    document.getElementById('btn-save-profile')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleSaveProfile(true);
    });
    document.getElementById('btn-save-profile-sidebar')?.addEventListener('click', () => handleSaveProfile(true));
    document.getElementById('btn-save-profile-bottom')?.addEventListener('click', () => handleSaveProfile(true));
    document.getElementById('btn-publish-no-backup-sidebar')?.addEventListener('click', () => handleSaveProfile(false));
    document.getElementById('btn-publish-no-backup-bottom')?.addEventListener('click', () => handleSaveProfile(false));
    document.getElementById('btn-preview-portfolio-sidebar')?.addEventListener('click', handlePreviewPortfolioDraft);
    document.getElementById('btn-preview-portfolio-bottom')?.addEventListener('click', handlePreviewPortfolioDraft);
    document.getElementById('btn-add-extra-social')?.addEventListener('click', () => {
        state.profile.personal = state.profile.personal || {};
        state.profile.personal.extraSocials = state.profile.personal.extraSocials || [];
        state.profile.personal.extraSocials.push({ label: '', url: '' });
        renderExtraSocialsEditor();
        setProfileUnsavedDraft(true);
    });
    document.getElementById('btn-ai-fill-profile')?.addEventListener('click', handleAIFillProfile);
    document.getElementById('input-upload-cv-file')?.addEventListener('change', handleUploadCVFile);
    document.getElementById('btn-run-personality-test')?.addEventListener('click', handleRunPersonalityTest);
    document.getElementById('btn-apply-softskills-local')?.addEventListener('click', handleApplySoftSkillsLocal);
    document.getElementById('btn-send-discovery-to-ai')?.addEventListener('click', handleSendDiscoveryToAI);

    document.getElementById('btn-expand-all-sections')?.addEventListener('click', () => {
        document.querySelectorAll('#tab-profile details.profile-collapsible').forEach(d => { d.open = true; });
    });
    document.getElementById('btn-collapse-all-sections')?.addEventListener('click', () => {
        document.querySelectorAll('#tab-profile details.profile-collapsible').forEach(d => { d.open = false; });
    });
    document.querySelectorAll('[data-jump-section]').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-jump-section');
            const target = document.getElementById(targetId);
            if (!target) return;
            if (target.tagName === 'DETAILS') target.open = true;
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    });

    document.getElementById('prof-json-editor')?.addEventListener('input', () => {
        jsonManuallyEdited = true;
        setProfileUnsavedDraft(true);
    });
    document.getElementById('prof-hero-bio')?.addEventListener('input', (e) => {
        state.profile.portfolioHeroBio = e.target.value;
        jsonManuallyEdited = false;
        syncJsonEditorFromState();
        setProfileUnsavedDraft(true);
    });
    ['prof-name', 'prof-headline', 'prof-email', 'prof-phone', 'prof-location', 'prof-linkedin', 'prof-photo', 'prof-cv-pdf', 'prof-summary'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', () => setProfileUnsavedDraft(true));
    });

    // Vaciar Plantilla: SOLO limpia el borrador en pantalla (NO borra Firestore ni Portfolio hasta Guardar y Publicar)
    document.getElementById('btn-reset-profile')?.addEventListener('click', () => {
        if (!confirm('¿Vaciar el borrador en pantalla?\n\nTranquila: esto NO modificará tu base de datos ni tu Portfolio Público hasta que presiones "Guardar y Publicar". También podrás descartar el borrador o usar Respaldos BD (Rollback).')) return;
        state.profile = structuredClone(DEFAULT_PROFILE_DATA);
        hydrateProfileForm();
        setProfileUnsavedDraft(true, 'Plantilla vaciada solo en borrador. Tus datos reales siguen intactos en Firestore hasta que presiones "Guardar y Publicar".');
        showToast('Borrador vaciado en pantalla (Firestore y Portfolio siguen intactos).', 'info');
    });

    document.getElementById('btn-discard-draft')?.addEventListener('click', async () => {
        try {
            state.profile = await storageService.loadProfile();
            hydrateProfileForm();
            setProfileUnsavedDraft(false);
            showToast('Borrador descartado. Se recargaron tus datos guardados desde Firestore.', 'success');
        } catch (err) {
            showToast(`Error recargando datos: ${err.message}`, 'error');
        }
    });

    // Coach de Carrera Conversacional con IA (solo con API Key)
    document.querySelectorAll('[data-coach-prompt]').forEach(btn => {
        btn.addEventListener('click', () => {
            const prompt = btn.getAttribute('data-coach-prompt');
            if (prompt) handleSendCoachMessage(prompt);
        });
    });
    document.getElementById('btn-coach-send')?.addEventListener('click', () => {
        const input = document.getElementById('coach-chat-input');
        const msg = input?.value.trim();
        if (msg) {
            input.value = '';
            handleSendCoachMessage(msg);
        }
    });
    document.getElementById('coach-chat-input')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            document.getElementById('btn-coach-send')?.click();
        }
    });
    document.getElementById('btn-clear-coach-chat')?.addEventListener('click', () => {
        state.coachChatHistory = [];
        renderCoachChat();
        showToast('Conversación reiniciada.', 'info');
    });
    document.getElementById('btn-apply-coach-to-profile')?.addEventListener('click', handleApplyCoachChatToProfile);

    // Configurador de Base de Datos (Firebase / Supabase / Local) + Formulario de Contacto No-Code
    document.getElementById('btn-download-fb-config')?.addEventListener('click', handleDownloadFirebaseConfigFile);
    document.getElementById('btn-copy-firestore-rules')?.addEventListener('click', handleCopyFirestoreRules);
    document.getElementById('btn-apply-fb-override')?.addEventListener('click', handleApplyFirebaseOverride);
    document.getElementById('btn-reset-fb-override')?.addEventListener('click', () => {
        clearCustomFirebaseOverride();
        showToast('Restaurando configuración Firebase del proyecto...', 'info');
        setTimeout(() => window.location.reload(), 600);
    });
    document.getElementById('btn-save-contact-form-settings')?.addEventListener('click', handleSaveContactFormSettings);

    // Settings: Authorized emails
    document.getElementById('form-add-email')?.addEventListener('submit', handleAddAuthorizedEmail);

    // Settings: AI config
    document.getElementById('ai-provider')?.addEventListener('change', (e) => {
        const modelInput = document.getElementById('ai-model');
        const customWrap = document.getElementById('ai-custom-endpoint-wrap');
        if (e.target.value === 'gemini') modelInput.value = 'gemini-3.5-flash-lite';
        if (e.target.value === 'openai') modelInput.value = 'gpt-4o-mini';
        if (e.target.value === 'deepseek') modelInput.value = 'deepseek-chat';
        if (e.target.value === 'custom') modelInput.value = 'llama-3.3-70b-versatile';
        customWrap?.classList.toggle('hidden', e.target.value !== 'custom');
    });
    document.getElementById('btn-toggle-apikey')?.addEventListener('click', () => {
        const input = document.getElementById('ai-apikey');
        input.type = input.type === 'password' ? 'text' : 'password';
    });
    document.getElementById('form-ai-settings')?.addEventListener('submit', handleSaveAISettings);
    document.getElementById('btn-test-ai')?.addEventListener('click', handleTestAIConnection);

    // Prueba de correo de contacto, respaldo completo JSON y ayuda con IA externa
    document.getElementById('btn-test-contact-form')?.addEventListener('click', handleTestContactForm);
    document.getElementById('btn-export-full-backup')?.addEventListener('click', handleExportFullBackup);
    document.getElementById('btn-import-full-backup')?.addEventListener('click', () => {
        document.getElementById('import-full-backup-file')?.click();
    });
    document.getElementById('import-full-backup-file')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (file) handleImportFullBackup(file);
        e.target.value = '';
    });
    document.getElementById('btn-copy-db-ai-help-prompt')?.addEventListener('click', () => handleCopyExternalAiHelpPrompt('database'));

    // Checklist interactivo de Primeros Pasos (1-5) y Modal Guía de Publicación
    document.getElementById('chk-step-1')?.addEventListener('click', () => {
        switchTab('settings');
        document.getElementById('db-config-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.getElementById('chk-step-2')?.addEventListener('click', () => {
        switchTab('settings');
        document.getElementById('settings-web3forms-key')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    document.getElementById('chk-step-3')?.addEventListener('click', () => {
        switchTab('settings');
        document.getElementById('ai-apikey')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    document.getElementById('chk-step-4')?.addEventListener('click', () => switchTab('profile'));
    document.getElementById('chk-step-5')?.addEventListener('click', openPublishGuideModal);
    document.getElementById('btn-open-publish-guide')?.addEventListener('click', openPublishGuideModal);
    document.getElementById('btn-toggle-checklist-collapse')?.addEventListener('click', () => {
        state.checklistManualOpen = false;
        localStorage.setItem('tiare_intranet_checklist_hidden', '1');
        refreshOnboardingChecklist();
    });
    document.getElementById('btn-show-checklist-pill')?.addEventListener('click', () => {
        state.checklistManualOpen = true;
        localStorage.removeItem('tiare_intranet_checklist_hidden');
        refreshOnboardingChecklist();
    });
    document.getElementById('btn-close-publish-modal')?.addEventListener('click', closePublishGuideModal);
    document.getElementById('btn-close-publish-modal-footer')?.addEventListener('click', closePublishGuideModal);
    document.getElementById('publish-guide-modal')?.addEventListener('click', (e) => {
        if (e.target.id === 'publish-guide-modal') closePublishGuideModal();
    });
    document.getElementById('btn-copy-publish-ai-prompt')?.addEventListener('click', () => handleCopyExternalAiHelpPrompt('publish'));
    document.getElementById('chk-publish-done-checkbox')?.addEventListener('change', (e) => {
        if (e.target.checked) localStorage.setItem('tiare_intranet_step5_published', '1');
        else localStorage.removeItem('tiare_intranet_step5_published');
        refreshOnboardingChecklist();
        showToast(e.target.checked ? '✅ Paso 5 marcado como completado.' : 'Paso 5 marcado como pendiente.', 'info');
    });

    // Pestaña Diseño y Previsualizador en vivo
    document.querySelectorAll('.design-accent-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            state.designDraft = { ...(state.designDraft || getDefaultDesign()), accent: btn.dataset.designAccent || 'blue' };
            renderDesignControlsSelection();
            renderDesignLivePreview();
        });
    });
    ['design-font', 'design-radius', 'design-default-theme', 'design-contact-style', 'design-density'].forEach(id => {
        document.getElementById(id)?.addEventListener('change', () => {
            state.designDraft = collectDesignFromControls();
            renderDesignLivePreview();
        });
    });
    document.getElementById('design-preview-light-btn')?.addEventListener('click', () => {
        state.designPreviewMode = 'light';
        renderDesignLivePreview();
    });
    document.getElementById('design-preview-dark-btn')?.addEventListener('click', () => {
        state.designPreviewMode = 'dark';
        renderDesignLivePreview();
    });
    document.getElementById('btn-save-design')?.addEventListener('click', handleSaveDesign);
    document.getElementById('btn-preview-design-full')?.addEventListener('click', handlePreviewDesignFull);
    document.getElementById('btn-reset-design')?.addEventListener('click', handleResetDesign);
    document.getElementById('design-enable-multilang')?.addEventListener('change', () => {
        state.designDraft = collectDesignFromControls();
    });

    // Bloque independiente Tamaños de Textos del Portfolio
    document.querySelectorAll('.fs-control').forEach(sel => {
        sel.addEventListener('change', () => {
            state.fontSizesDraft = collectFontSizesFromControls();
            renderFontSizesPreview();
        });
    });
    document.getElementById('btn-save-font-sizes')?.addEventListener('click', handleSaveFontSizes);
    document.getElementById('btn-reset-font-sizes')?.addEventListener('click', handleResetFontSizes);

    // Complementos opcionales en Generador CV ATS (Carta de Presentación + Mensaje LinkedIn/Correo)
    document.getElementById('opt-enable-cover-letter')?.addEventListener('change', toggleOptionalPostulationTools);
    document.getElementById('opt-enable-outreach-msg')?.addEventListener('change', toggleOptionalPostulationTools);
    document.getElementById('btn-generate-cover-letter')?.addEventListener('click', handleGenerateCoverLetter);
    document.getElementById('btn-copy-cover-letter')?.addEventListener('click', () => copyTextareaValue('cover-letter-output', 'Carta de presentación copiada.'));
    document.getElementById('btn-download-cover-letter')?.addEventListener('click', handleDownloadCoverLetterTxt);
    document.getElementById('btn-download-cover-letter-pdf')?.addEventListener('click', () => {
        const text = (document.getElementById('cover-letter-output')?.value || '').trim();
        if (!text) { showToast('Primero genera la carta de presentación.', 'warning'); return; }
        try {
            exportCoverLetterPdf(text, state.profile, {
                company: document.getElementById('offer-company')?.value.trim() || '',
                jobTitle: document.getElementById('offer-title')?.value.trim() || ''
            });
            showToast('✅ Carta de Presentación descargada en PDF elegante.', 'success');
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
    document.getElementById('btn-generate-outreach')?.addEventListener('click', handleGenerateOutreachMessages);
    document.getElementById('btn-copy-linkedin-msg')?.addEventListener('click', () => copyTextareaValue('outreach-linkedin-output', 'Mensaje de LinkedIn copiado.'));
    document.getElementById('btn-copy-email-msg')?.addEventListener('click', () => copyTextareaValue('outreach-email-output', 'Correo de postulación copiado.'));

    // Diagnóstico Rápido en Acceso e IA + Prompt de Error para IA Externa + Normalizar BD
    document.getElementById('btn-run-diagnostics')?.addEventListener('click', handleRunSystemDiagnostics);
    document.getElementById('btn-copy-error-ai-prompt')?.addEventListener('click', handleCopyErrorAiPrompt);
    document.getElementById('btn-sync-normalize-db')?.addEventListener('click', async () => {
        if (state.user?.mode !== 'firebase') {
            showToast('Primero conecta tu proyecto Firebase para normalizar tablas en la nube.', 'warning');
            return;
        }
        const btn = document.getElementById('btn-sync-normalize-db');
        const orig = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verificando y normalizando...'; }
        try {
            const res = await storageService.migrateLegacySchemaToNormalized();
            await loadAllData();
            if (res.migrated > 0) {
                showToast(`✅ Tablas normalizadas en Firebase: ${res.details.join(' · ')}`, 'success');
            } else {
                showToast('✅ Tu Base de Datos Firebase ya está 100% normalizada en las colecciones separadas.', 'success');
            }
        } catch (err) {
            showToast(`Error normalizando BD: ${err.message}`, 'error');
        } finally {
            if (btn) { btn.disabled = false; btn.innerHTML = orig; }
        }
    });

    // Ficha de Entrevista, Datos Revelados de Empresa, Apuntes en BD, Post-Entrevista e Investigación IA
    document.getElementById('int-company-name-input')?.addEventListener('input', updateCompanyResearchBtnState);
    document.getElementById('btn-research-company-ai')?.addEventListener('click', handleResearchCompanyAI);
    document.getElementById('btn-save-interview-details')?.addEventListener('click', handleSaveInterviewDetails);
    document.getElementById('btn-edit-interview-notes-summary')?.addEventListener('click', () => {
        const card = document.getElementById('interview-details-card');
        if (card) {
            card.open = true;
            card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
    document.getElementById('btn-delete-interview-notes-summary')?.addEventListener('click', handleDeleteInterviewNotes);
    document.getElementById('btn-open-int-location')?.addEventListener('click', handleOpenInterviewLocation);
    document.getElementById('btn-save-study-pack-as-note')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleSaveStudyPackAsNote();
    });
    document.getElementById('btn-save-sim-as-note')?.addEventListener('click', handleSaveSimConversationAsNote);
    document.getElementById('btn-add-custom-study-note')?.addEventListener('click', handleAddCustomStudyNote);
    document.getElementById('btn-save-post-checklist')?.addEventListener('click', handleSavePostInterviewChecklist);
    ['post-chk-1', 'post-chk-2', 'post-chk-3', 'post-chk-4'].forEach(id => {
        document.getElementById(id)?.addEventListener('change', updatePostChecklistBadgeOnly);
    });

    // Comparador de 2 Ofertas Laborales
    document.getElementById('btn-open-compare-modal')?.addEventListener('click', openCompareOffersModal);
    document.getElementById('btn-close-compare-modal')?.addEventListener('click', closeCompareOffersModal);
    document.getElementById('compare-offers-modal')?.addEventListener('click', (e) => {
        if (e.target.id === 'compare-offers-modal') closeCompareOffersModal();
    });
    document.getElementById('compare-select-a')?.addEventListener('change', renderOffersComparisonTable);
    document.getElementById('compare-select-b')?.addEventListener('change', renderOffersComparisonTable);

    // Mostrar/ocultar panel de mensaje flotante de WhatsApp / Telegram en vivo
    ['prof-whatsapp', 'prof-telegram', 'prof-whatsapp-float', 'prof-telegram-float'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', updateChatWidgetConfigVisibility);
        document.getElementById(id)?.addEventListener('change', updateChatWidgetConfigVisibility);
    });

    // Modal close
    document.getElementById('btn-close-modal')?.addEventListener('click', closeOfferModal);
    document.getElementById('offer-detail-modal')?.addEventListener('click', (e) => {
        if (e.target.id === 'offer-detail-modal') closeOfferModal();
    });

    // Experiencia móvil nativa (exclusiva < 768px — no altera escritorio)
    initMobileNativeUX();
}

const MOBILE_TAB_TITLES = {
    generator: 'CV ATS',
    history: 'Historial',
    interviews: 'Entrevista',
    profile: 'Mis Datos',
    design: 'Diseño',
    settings: 'Acceso e IA'
};

function switchMobileGenPane(pane) {
    const colInput = document.getElementById('gen-col-input');
    const colPreview = document.getElementById('gen-col-preview');
    const isPreview = pane === 'preview';
    if (colInput) colInput.classList.toggle('mobile-gen-hidden', isPreview);
    if (colPreview) colPreview.classList.toggle('mobile-gen-hidden', !isPreview);
    document.querySelectorAll('#mobile-gen-segment .mobile-gen-seg-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-gen-pane') === pane);
    });
}

function initMobileNativeUX() {
    // 1. Selector segmentado móvil del Generador (1. Oferta | 2. Selección y CV)
    document.querySelectorAll('#mobile-gen-segment .mobile-gen-seg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            switchMobileGenPane(btn.getAttribute('data-gen-pane') || 'input');
            if (window.innerWidth < 768) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    });
    switchMobileGenPane('input');

    // 2. Guías superiores colapsables en 1 línea solo en móvil (< 768px vía CSS)
    document.querySelectorAll('.tab-panel > div:first-child').forEach(banner => {
        if (banner.dataset.mobileGuideInit) return;
        banner.dataset.mobileGuideInit = '1';
        banner.classList.add('mobile-guide-banner');
        banner.addEventListener('click', (e) => {
            if (window.innerWidth >= 768) return;
            if (e.target.closest('button, a, input, select')) return;
            banner.classList.toggle('mobile-guide-expanded');
        });
    });
}

function switchTab(tabName) {
    document.querySelectorAll('.intra-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
        panel.classList.toggle('hidden', panel.id !== `tab-${tabName}`);
    });
    const mobileTitle = document.getElementById('mobile-appbar-title');
    if (mobileTitle) {
        mobileTitle.textContent = MOBILE_TAB_TITLES[tabName] || 'Intranet';
    }
    if (window.innerWidth < 1024) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

function setPreviewMode(mode) {
    state.previewMode = mode;
    const formattedBtn = document.getElementById('btn-view-formatted');
    const plainBtn = document.getElementById('btn-view-plaintext');
    const formattedWrap = document.getElementById('cv-formatted-wrap');
    const plainWrap = document.getElementById('cv-plaintext-wrap');

    if (mode === 'formatted') {
        formattedBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 text-white transition-colors';
        plainBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors';
        formattedWrap.classList.remove('hidden');
        plainWrap.classList.add('hidden');
    } else {
        plainBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white transition-colors';
        formattedBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors';
        formattedWrap.classList.add('hidden');
        plainWrap.classList.remove('hidden');
    }
}

// ==================== FLUJO DE 3 PASOS: ANALIZAR -> DECIDIR -> GENERAR Y EVALUAR ====================

/**
 * Estado limpio inicial (sin oferta -> sin CV por defecto y sin porcentaje inventado).
 */
function updateEditingModeBanner(app = null) {
    const banner = document.getElementById('editing-mode-banner');
    const label = document.getElementById('editing-mode-label');
    const saveBtn = document.getElementById('btn-save-application');
    const saveNewBtn = document.getElementById('btn-save-as-new-version');
    if (app) {
        banner?.classList.remove('hidden');
        if (label) {
            const verTag = app.versionNumber ? ` (CV v${app.versionNumber})` : ' (CV v1)';
            label.textContent = `Editando postulación guardada: ${app.jobTitle || 'Sin cargo'} — ${app.company || 'Sin empresa'}${verTag}`;
        }
        if (saveBtn) {
            saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Actualizar en Historial';
        }
        saveNewBtn?.classList.remove('hidden');
    } else {
        banner?.classList.add('hidden');
        if (saveBtn) {
            saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Guardar en Historial';
        }
        saveNewBtn?.classList.add('hidden');
    }
}

/**
 * Sincroniza en vivo los checks de Habilidades Técnicas, Experiencias y Proyectos
 * con el CV ya generado (preservando titular, resumen y ediciones manuales/IA)
 * y recalcula la probabilidad de entrevista (0-100%).
 */
function syncSelectionsIntoActiveCV() {
    if (!state.currentCV || !state.currentAnalysis) return;

    const existingExpMap = new Map((state.currentCV.experiences || []).map(e => [e.id, e]));
    const existingProjMap = new Map((state.currentCV.projects || []).map(p => [p.id, p]));
    const extraCat = (state.currentCV.skillCategories || []).find(c => c.id === 'extra_confirmed');

    const syncedSkills = state.currentAnalysis.skillCategories.map(c => ({ ...c }));
    if (extraCat && extraCat.skills?.length) {
        syncedSkills.unshift(extraCat);
    }

    state.currentCV.skillCategories = syncedSkills;
    state.currentCV.experiences = state.currentAnalysis.experiences.map(e => {
        const prev = existingExpMap.get(e.id);
        return prev ? { ...prev, included: e.included } : { ...e, bullets: [...e.bullets] };
    });
    state.currentCV.projects = state.currentAnalysis.projects.map(p => {
        const prev = existingProjMap.get(p.id);
        return prev ? { ...prev, included: p.included } : { ...p };
    });

    state.currentCV.meta = {
        ...(state.currentCV.meta || {}),
        company: document.getElementById('offer-company').value.trim() || state.currentCV.meta?.company || '',
        jobTitle: document.getElementById('offer-title').value.trim() || state.currentCV.meta?.jobTitle || '',
        offerUrl: document.getElementById('offer-url').value.trim()
    };

    hideGrammarPopover();
    renderCurrentCV();
    reEvaluateActiveCV();
}

function resetGeneratorUIState() {
    state.currentAnalysis = null;
    state.currentCV = null;
    state.currentDiagnostics = null;
    state.grammarIssues = [];
    state.grammarHighlightEnabled = false;
    state.activeGrammarIssueId = null;

    updateEditingModeBanner(null);
    document.getElementById('empty-generator-state')?.classList.remove('hidden');
    document.getElementById('quick-edit-drawer')?.classList.add('hidden');
    document.getElementById('generated-cv-stage')?.classList.add('hidden');
    document.getElementById('grammar-assistant-panel')?.classList.add('hidden');

    renderDiagnosticsPending('Pendiente: analiza una oferta y genera tu CV.');
}

function renderDiagnosticsPending(subtitle) {
    document.getElementById('score-ring').style.background = 'conic-gradient(#64748b 0% 0%, #33415533 0% 100%)';
    const scoreVal = document.getElementById('score-value');
    scoreVal.textContent = '—';
    scoreVal.className = 'text-xl font-extrabold font-heading text-slate-400';
    document.getElementById('diag-track-badge').textContent = subtitle;
    document.getElementById('diag-pending-notice')?.classList.remove('hidden');
    document.getElementById('diag-results-body')?.classList.add('hidden');
}

/**
 * PASO 1: Analiza la oferta laboral y muestra las 3 secciones de recomendaciones
 * (Habilidades Técnicas, Experiencias y Proyectos) SIN CHECK por defecto.
 */
function handleAnalyzeOffer() {
    const offerInput = {
        company: document.getElementById('offer-company').value.trim(),
        jobTitle: document.getElementById('offer-title').value.trim(),
        offerUrl: document.getElementById('offer-url').value.trim(),
        offerText: document.getElementById('offer-text').value.trim()
    };

    if (!offerInput.offerText && !offerInput.jobTitle) {
        showToast('Pega primero el texto de la oferta laboral (o el cargo) para analizarla.', 'warning');
        return;
    }

    try {
        const compactMode = document.getElementById('opt-compact').checked;
        state.currentAnalysis = analyzeOfferForRecommendations(state.profile, offerInput, { compactMode });
        state.currentCV = null;
        state.currentDiagnostics = null;
        state.extraConfirmedSkills = [];
        state.grammarIssues = [];

        // Mostrar Paso 2 (Recomendaciones SIN check) y mantener oculto el CV hasta que presione "2. Generar Currículum"
        document.getElementById('empty-generator-state')?.classList.add('hidden');
        document.getElementById('quick-edit-drawer')?.classList.remove('hidden');
        document.getElementById('generated-cv-stage')?.classList.add('hidden');
        document.getElementById('grammar-assistant-panel')?.classList.add('hidden');

        const subtitleEl = document.getElementById('rec-offer-subtitle');
        if (subtitleEl) {
            const kwCount = state.currentAnalysis.detectedInOffer.length;
            subtitleEl.textContent = `Enfoque detectado: ${state.currentAnalysis.trackLabel} (${kwCount} requisito/s detectado/s). Marca libremente qué Habilidades, Experiencias y Proyectos incluir antes de generar.`;
        }

        renderDiagnosticsPending(`Oferta analizada (${state.currentAnalysis.trackLabel}). Marca tus opciones y presiona "2. Generar Currículum".`);
        renderRecommendationPanels();

        if (window.innerWidth < 768) {
            switchMobileGenPane('preview');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        showToast('Oferta analizada. Revisa las recomendaciones (sin check), decide qué incluir y presiona "2. Generar Currículum".', 'info');
    } catch (err) {
        showToast(err.message, 'warning');
    }
}

/**
 * PASO 2: Construye el CV con las casillas que Tiare eligió y calcula
 * la probabilidad REAL (0-100%) de llamado a entrevista sobre ese CV generado.
 */
function handleBuildAndEvaluateCV(notify = true) {
    if (!state.currentAnalysis) {
        showToast('Primero analiza una oferta laboral en el Paso 1.', 'warning');
        return;
    }

    const totalChecked =
        state.currentAnalysis.skillCategories.filter(c => c.included).length +
        state.currentAnalysis.experiences.filter(e => e.included).length +
        state.currentAnalysis.projects.filter(p => p.included).length;

    if (totalChecked === 0) {
        showToast('Marca al menos una Habilidad Técnica, Experiencia o Proyecto antes de generar el currículum.', 'warning');
        return;
    }

    const { cvModel, diagnostics } = buildAndEvaluateCVFromAnalysis(
        state.profile,
        state.currentAnalysis,
        state.extraConfirmedSkills
    );

    state.currentCV = cvModel;
    state.currentDiagnostics = diagnostics;

    document.getElementById('generated-cv-stage')?.classList.remove('hidden');
    if (window.innerWidth < 768) {
        switchMobileGenPane('preview');
        setTimeout(() => {
            document.getElementById('generated-cv-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
    }
    document.getElementById('edit-cv-headline').value = cvModel.headline;
    document.getElementById('edit-cv-summary').value = cvModel.summary;

    renderCurrentCV();
    renderDiagnostics();

    if (notify) {
        showToast(`Currículum generado — Probabilidad estimada de entrevista: ${diagnostics.overallScore}%`, 'success');
        handleRunGrammarCheck(false);
        document.getElementById('generated-cv-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

/**
 * Recalcula la probabilidad de entrevista (0-100%) sobre el CV actualmente generado
 * cuando se edita el texto, se pule ortografía o se refina con IA.
 */
function reEvaluateActiveCV() {
    if (!state.currentCV || !state.currentAnalysis) return;
    state.currentDiagnostics = evaluateGeneratedCV(state.currentCV, state.currentAnalysis);
    renderDiagnostics();
}

// ==================== ASISTENTE DE ORTOGRAFÍA Y GRAMÁTICA (INLINE SOBRE CV) ====================

async function handleRunGrammarCheck(openPanel = true) {
    if (!state.currentCV) return;

    const panel = document.getElementById('grammar-assistant-panel');
    const statusText = document.getElementById('grammar-status-text');
    const counterPill = document.getElementById('grammar-counter-pill');
    const badge = document.getElementById('grammar-issue-badge');
    const fixAllBtn = document.getElementById('btn-fix-all-grammar');
    const navControls = document.getElementById('grammar-nav-controls');

    if (openPanel) {
        state.grammarHighlightEnabled = true;
        setPreviewMode('formatted');
        panel.classList.remove('hidden');
        statusText.textContent = 'Analizando tildes, puntuación y gramática sobre el documento...';
    }

    try {
        const result = await reviewCVGrammar(state.currentCV);
        state.grammarIssues = result.issues;

        const count = result.issues.length;
        if (count > 0) {
            badge.textContent = String(count);
            badge.classList.remove('hidden');
            fixAllBtn.classList.remove('hidden');
            navControls.classList.remove('hidden');
            counterPill.textContent = `${count} observación${count === 1 ? '' : 'es'}`;
            counterPill.parentElement.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-extrabold';
            statusText.textContent = 'Haz clic en cualquier palabra resaltada en tu CV para Cambiar u Omitir.';
        } else {
            badge.classList.add('hidden');
            fixAllBtn.classList.add('hidden');
            navControls.classList.add('hidden');
            state.activeGrammarIssueId = null;
            hideGrammarPopover();
            counterPill.textContent = '0 errores · Impecable';
            counterPill.parentElement.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold';
            statusText.textContent = `Sin faltas de tildes ni puntuación (${result.usedLanguageTool ? 'LanguageTool ES + Reglas' : 'Reglas ES'}).`;
        }

        if (state.grammarHighlightEnabled) {
            renderCurrentCV();
            if (count > 0 && openPanel) {
                focusGrammarIssueByIndex(0);
            }
        }
    } catch (err) {
        console.error(err);
        if (openPanel) {
            statusText.textContent = 'No se pudo completar la revisión ortográfica.';
            showToast(`Error en revisión ortográfica: ${err.message}`, 'error');
        }
    }
}

function hideGrammarPopover() {
    document.getElementById('grammar-inline-popover')?.classList.add('hidden');
}

function focusGrammarIssueByIndex(index) {
    const issues = state.grammarIssues || [];
    if (!issues.length) {
        hideGrammarPopover();
        return;
    }
    const safeIdx = ((index % issues.length) + issues.length) % issues.length;
    const issue = issues[safeIdx];
    state.activeGrammarIssueId = issue.id;

    const posEl = document.getElementById('grammar-nav-pos');
    if (posEl) posEl.textContent = `${safeIdx + 1} / ${issues.length}`;

    renderCurrentCV();

    const markEl = document.querySelector(`#cv-preview-container mark[data-issue-id="${CSS.escape(issue.id)}"]`);
    if (markEl) {
        markEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        showGrammarPopoverForMark(issue, markEl);
    }
}

function navigateGrammarIssue(delta) {
    const issues = state.grammarIssues || [];
    if (!issues.length) return;
    const currentIdx = issues.findIndex(i => i.id === state.activeGrammarIssueId);
    const nextIdx = currentIdx < 0 ? 0 : currentIdx + delta;
    focusGrammarIssueByIndex(nextIdx);
}

function showGrammarPopoverForMark(issue, markEl) {
    const popover = document.getElementById('grammar-inline-popover');
    const wrapper = document.getElementById('cv-formatted-wrap');
    if (!popover || !wrapper || !markEl) return;

    document.getElementById('pop-section').textContent = issue.sectionLabel || 'CV';
    document.getElementById('pop-category').textContent = issue.category || 'Ortografía';
    document.getElementById('pop-original').textContent = issue.original;
    document.getElementById('pop-suggestion').textContent = issue.suggestion;
    document.getElementById('pop-message').textContent = issue.message || 'Sugerencia ortográfica o de puntuación.';

    popover.classList.remove('hidden');

    // Posicionar limpiamente debajo de la palabra resaltada dentro del contenedor del CV
    const wrapRect = wrapper.getBoundingClientRect();
    const markRect = markEl.getBoundingClientRect();
    const popWidth = popover.offsetWidth || 320;

    let left = markRect.left - wrapRect.left + wrapper.scrollLeft;
    const maxLeft = Math.max(12, wrapper.clientWidth - popWidth - 16);
    left = Math.max(12, Math.min(left, maxLeft));

    let top = markRect.bottom - wrapRect.top + 8;
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
}

function handleApplyActivePopoverIssue() {
    const issue = state.grammarIssues.find(i => i.id === state.activeGrammarIssueId);
    if (!issue || !state.currentCV) return;
    state.currentCV = applyGrammarIssue(state.currentCV, issue);
    document.getElementById('edit-cv-headline').value = state.currentCV.headline;
    document.getElementById('edit-cv-summary').value = state.currentCV.summary;
    state.activeGrammarIssueId = null;
    hideGrammarPopover();
    renderCurrentCV();
    reEvaluateActiveCV();
    showToast(`Cambiado: "${issue.original}" → "${issue.suggestion}".`, 'success');
    handleRunGrammarCheck(true);
}

function handleIgnoreActivePopoverIssue() {
    const issue = state.grammarIssues.find(i => i.id === state.activeGrammarIssueId);
    if (!issue) return;
    addIgnoredGrammarWord(issue.original);
    const ignoredLower = String(issue.original || '').trim().toLowerCase();
    state.grammarIssues = state.grammarIssues.filter(
        i => String(i.original || '').trim().toLowerCase() !== ignoredLower
    );
    state.activeGrammarIssueId = null;
    hideGrammarPopover();

    const count = state.grammarIssues.length;
    const badge = document.getElementById('grammar-issue-badge');
    const counterPill = document.getElementById('grammar-counter-pill');
    const fixAllBtn = document.getElementById('btn-fix-all-grammar');
    const navControls = document.getElementById('grammar-nav-controls');

    if (count > 0) {
        badge.textContent = String(count);
        counterPill.textContent = `${count} observación${count === 1 ? '' : 'es'}`;
        renderCurrentCV();
        focusGrammarIssueByIndex(0);
    } else {
        badge.classList.add('hidden');
        fixAllBtn.classList.add('hidden');
        navControls.classList.add('hidden');
        counterPill.textContent = '0 errores · Impecable';
        counterPill.parentElement.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold';
        renderCurrentCV();
    }
    showToast(`"${issue.original}" omitida y guardada en tu diccionario personal.`, 'info');
}

function handleFixAllGrammar() {
    if (!state.currentCV || !state.grammarIssues.length) return;
    const total = state.grammarIssues.length;
    state.currentCV = applyAllGrammarIssues(state.currentCV, state.grammarIssues);
    document.getElementById('edit-cv-headline').value = state.currentCV.headline;
    document.getElementById('edit-cv-summary').value = state.currentCV.summary;
    state.activeGrammarIssueId = null;
    hideGrammarPopover();
    renderCurrentCV();
    reEvaluateActiveCV();
    showToast(`Se aplicaron ${total} corrección(es) de ortografía y puntuación.`, 'success');
    handleRunGrammarCheck(true);
}

async function handlePolishGrammarAI() {
    if (!state.currentCV) return;
    if (!state.aiSettings.apiKey) {
        showToast('Configura tu API Key en "Acceso e IA" para pulir estilo con IA (el corrector resaltado ya funciona gratis).', 'warning');
        return;
    }

    const btn = document.getElementById('btn-polish-grammar-ai');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Puliendo...';

    try {
        const res = await polishGrammarWithAI(state.currentCV, state.aiSettings);
        state.currentCV = res.cvModel;
        if (res.resolvedModel && res.resolvedModel !== state.aiSettings.model) {
            state.aiSettings.model = res.resolvedModel;
            document.getElementById('ai-model').value = res.resolvedModel;
            storageService.saveAISettings(state.aiSettings).catch(() => {});
        }
        document.getElementById('edit-cv-headline').value = state.currentCV.headline;
        document.getElementById('edit-cv-summary').value = state.currentCV.summary;
        hideGrammarPopover();
        renderCurrentCV();
        reEvaluateActiveCV();
        const summaryNote = res.correctionsSummary?.length
            ? ` (${res.correctionsSummary.slice(0, 2).join('; ')})`
            : '';
        showToast(`Ortografía y estilo pulidos con IA (${res.resolvedModel})${summaryNote}.`, 'success');
        await handleRunGrammarCheck(true);
    } catch (err) {
        console.error(err);
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
    }
}

function renderCurrentCV() {
    if (!state.currentCV) return;
    const issuesToMark = state.grammarHighlightEnabled ? state.grammarIssues : [];
    const previewEl = document.getElementById('cv-preview-container');
    previewEl.innerHTML = renderATSCVHtml(state.currentCV, issuesToMark, state.activeGrammarIssueId);
    document.getElementById('cv-plaintext-preview').textContent = renderATSCVPlainText(state.currentCV);

    // Conectar clics en palabras resaltadas directamente en el documento CV
    if (state.grammarHighlightEnabled && issuesToMark.length > 0) {
        previewEl.querySelectorAll('mark.ats-grammar-mark[data-issue-id]').forEach(markEl => {
            markEl.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = markEl.getAttribute('data-issue-id');
                const idx = state.grammarIssues.findIndex(i => i.id === id);
                if (idx >= 0) {
                    focusGrammarIssueByIndex(idx);
                }
            });
        });
    }

    const aiBadge = document.getElementById('ai-refined-badge');
    aiBadge.classList.toggle('hidden', !state.currentCV.meta?.refinedByAI);
}

function renderDiagnostics() {
    const d = state.currentDiagnostics;
    if (!d) {
        renderDiagnosticsPending('Pendiente: analiza una oferta y genera tu CV.');
        return;
    }

    document.getElementById('diag-pending-notice')?.classList.add('hidden');
    document.getElementById('diag-results-body')?.classList.remove('hidden');

    const scoreColor = d.overallScore >= 80 ? '#10b981' : d.overallScore >= 55 ? '#f59e0b' : '#ef4444';
    const textClass = d.overallScore >= 80 ? 'text-emerald-500' : d.overallScore >= 55 ? 'text-amber-500' : 'text-rose-500';
    const verdictStyle = d.verdictLevel === 'high'
        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
        : d.verdictLevel === 'medium'
            ? 'bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-amber-300'
            : 'bg-rose-500/15 border-rose-500/35 text-rose-700 dark:text-rose-300';

    document.getElementById('score-ring').style.background = `conic-gradient(${scoreColor} 0% ${d.overallScore}%, #33415544 ${d.overallScore}% 100%)`;
    const scoreVal = document.getElementById('score-value');
    scoreVal.textContent = `${d.overallScore}%`;
    scoreVal.className = `text-xl font-extrabold font-heading ${textClass}`;

    document.getElementById('diag-track-badge').textContent = `Evaluado sobre el CV generado · ${d.trackLabel}`;

    const verdictBox = document.getElementById('diag-verdict-box');
    verdictBox.className = `p-3.5 rounded-2xl border text-xs sm:text-sm font-bold leading-snug ${verdictStyle}`;
    verdictBox.innerHTML = `<i class="fa-solid ${d.verdictLevel === 'high' ? 'fa-circle-check' : d.verdictLevel === 'medium' ? 'fa-circle-exclamation' : 'fa-triangle-exclamation'} mr-1.5"></i>${escapeHtml(d.interviewVerdict)}`;

    document.getElementById('diag-formula-text').textContent = d.formulaExplanation || '';

    document.getElementById('sub-kw').textContent = `${d.keywordCoverage}%`;
    document.getElementById('sub-parse').textContent = `${d.parseabilityScore}%`;
    document.getElementById('sub-align').textContent = `${d.alignmentScore}%`;

    document.getElementById('matched-kw-count').textContent = d.matchedKeywords.length;
    document.getElementById('missing-kw-count').textContent = d.missingKeywords.length;

    const matchedContainer = document.getElementById('matched-kw-list');
    matchedContainer.innerHTML = d.matchedKeywords.length
        ? d.matchedKeywords
            .map(k => `<span class="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold">${escapeHtml(k.name)}</span>`)
            .join('')
        : '<span class="text-slate-400">Ningún requisito de la oferta aparece aún en este CV generado.</span>';

    const missingContainer = document.getElementById('missing-kw-list');
    missingContainer.innerHTML = d.missingKeywords.length
        ? d.missingKeywords
            .map(k => `
                <button type="button" data-add-skill="${escapeHtml(k.name)}" class="px-2.5 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-semibold transition-colors">
                    + ${escapeHtml(k.name)}
                </button>
            `)
            .join('')
        : '<span class="text-emerald-500 font-semibold">¡Excelente! Este CV generado cubre todos los requisitos detectados en la oferta.</span>';

    missingContainer.querySelectorAll('[data-add-skill]').forEach(btn => {
        btn.addEventListener('click', () => {
            const skill = btn.getAttribute('data-add-skill');
            if (!state.extraConfirmedSkills.includes(skill)) {
                state.extraConfirmedSkills.push(skill);
                handleBuildAndEvaluateCV(false);
                showToast(`"${skill}" sumada al CV y probabilidad recalculada (${state.currentDiagnostics?.overallScore}%).`, 'info');
            }
        });
    });

    const checklistEl = document.getElementById('ats-checklist');
    checklistEl.innerHTML = d.checks
        .map(ch => `
            <li class="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <i class="fa-solid ${ch.passed ? 'fa-circle-check text-emerald-500' : 'fa-circle-exclamation text-amber-500'} mt-0.5"></i>
                <div>
                    <p class="font-bold text-slate-800 dark:text-slate-200">${escapeHtml(ch.label)}</p>
                    <p class="text-xs text-slate-500 dark:text-slate-400">${escapeHtml(ch.detail)}</p>
                </div>
            </li>
        `)
        .join('');
}

function getRecommendationBadgeStyle(level) {
    if (level === 'high') {
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    }
    if (level === 'medium') {
        return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30';
    }
    return 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30';
}

function renderRecommendationPanels() {
    const analysis = state.currentAnalysis;
    if (!analysis) return;

    const activeSkillCount = analysis.skillCategories.filter(c => c.included).length;
    const activeExpCount = analysis.experiences.filter(e => e.included).length;
    const activeProjCount = analysis.projects.filter(p => p.included).length;

    const skillSumEl = document.getElementById('rec-skills-summary');
    const expSumEl = document.getElementById('rec-exp-summary');
    const projSumEl = document.getElementById('rec-proj-summary');
    if (skillSumEl) skillSumEl.textContent = `${activeSkillCount}/${analysis.skillCategories.length} bloques`;
    if (expSumEl) expSumEl.textContent = `${activeExpCount}/${analysis.experiences.length} incluidas`;
    if (projSumEl) projSumEl.textContent = `${activeProjCount}/${analysis.projects.length} incluidos`;

    // 1. HABILIDADES TÉCNICAS
    const skillsList = document.getElementById('toggle-skills-list');
    skillsList.innerHTML = analysis.skillCategories
        .map(cat => {
            const badgeStyle = getRecommendationBadgeStyle(cat.recommendationLevel);
            const cardBorder = cat.included
                ? 'border-emerald-500/50 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30';
            return `
                <label class="block p-3.5 rounded-2xl border-2 ${cardBorder} cursor-pointer transition-all hover:border-emerald-500/60 space-y-2">
                    <div class="flex items-start gap-2.5">
                        <input type="checkbox" data-skill-toggle="${escapeHtml(cat.id)}" ${cat.included ? 'checked' : ''} class="mt-1 rounded text-emerald-600 flex-shrink-0 w-4 h-4">
                        <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap items-center justify-between gap-1.5">
                                <span class="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">${escapeHtml(cat.label)}</span>
                                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeStyle} whitespace-nowrap">${escapeHtml(cat.recommendationBadge)}</span>
                            </div>
                            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">${escapeHtml(cat.skills.join(', '))}</p>
                        </div>
                    </div>
                    <p class="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
                        <strong class="text-slate-800 dark:text-slate-100">Por qué:</strong> ${escapeHtml(cat.recommendationReason)}
                    </p>
                </label>
            `;
        })
        .join('');

    skillsList.querySelectorAll('[data-skill-toggle]').forEach(cb => {
        cb.addEventListener('change', () => {
            const id = cb.getAttribute('data-skill-toggle');
            const target = analysis.skillCategories.find(c => c.id === id);
            if (target) {
                target.included = cb.checked;
                renderRecommendationPanels();
                if (state.currentCV) syncSelectionsIntoActiveCV();
            }
        });
    });

    // 2. EXPERIENCIAS
    const expList = document.getElementById('toggle-experiences-list');
    expList.innerHTML = analysis.experiences
        .map(exp => {
            const badgeStyle = getRecommendationBadgeStyle(exp.recommendationLevel);
            const cardBorder = exp.included
                ? 'border-blue-500/50 bg-blue-500/[0.06] dark:bg-blue-500/[0.08]'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30';
            return `
                <label class="block p-3.5 rounded-2xl border-2 ${cardBorder} cursor-pointer transition-all hover:border-blue-500/60 space-y-2">
                    <div class="flex items-start gap-2.5">
                        <input type="checkbox" data-exp-toggle="${escapeHtml(exp.id)}" ${exp.included ? 'checked' : ''} class="mt-1 rounded text-blue-600 flex-shrink-0 w-4 h-4">
                        <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap items-center justify-between gap-1.5">
                                <span class="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">${escapeHtml(exp.company)}</span>
                                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeStyle} whitespace-nowrap">${escapeHtml(exp.recommendationBadge)}</span>
                            </div>
                            <p class="text-xs text-blue-600 dark:text-blue-400 font-semibold mt-0.5">${escapeHtml(exp.role)} • ${escapeHtml(exp.period)}</p>
                        </div>
                    </div>
                    <p class="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
                        <strong class="text-slate-800 dark:text-slate-100">Por qué:</strong> ${escapeHtml(exp.recommendationReason)}
                    </p>
                </label>
            `;
        })
        .join('');

    expList.querySelectorAll('[data-exp-toggle]').forEach(cb => {
        cb.addEventListener('change', () => {
            const id = cb.getAttribute('data-exp-toggle');
            const target = analysis.experiences.find(e => e.id === id);
            if (target) {
                target.included = cb.checked;
                renderRecommendationPanels();
                if (state.currentCV) syncSelectionsIntoActiveCV();
            }
        });
    });

    // 3. PROYECTOS
    const projList = document.getElementById('toggle-projects-list');
    projList.innerHTML = analysis.projects
        .map(proj => {
            const badgeStyle = getRecommendationBadgeStyle(proj.recommendationLevel);
            const cardBorder = proj.included
                ? 'border-indigo-500/50 bg-indigo-500/[0.06] dark:bg-indigo-500/[0.08]'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30';
            return `
                <label class="block p-3.5 rounded-2xl border-2 ${cardBorder} cursor-pointer transition-all hover:border-indigo-500/60 space-y-2">
                    <div class="flex items-start gap-2.5">
                        <input type="checkbox" data-proj-toggle="${escapeHtml(proj.id)}" ${proj.included ? 'checked' : ''} class="mt-1 rounded text-indigo-600 flex-shrink-0 w-4 h-4">
                        <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap items-center justify-between gap-1.5">
                                <span class="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">${escapeHtml(proj.name)}</span>
                                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeStyle} whitespace-nowrap">${escapeHtml(proj.recommendationBadge)}</span>
                            </div>
                            ${proj.matchedTerms?.length ? `<p class="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">Coincide: ${escapeHtml(proj.matchedTerms.slice(0, 4).join(', '))}</p>` : ''}
                        </div>
                    </div>
                    <p class="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
                        <strong class="text-slate-800 dark:text-slate-100">Por qué:</strong> ${escapeHtml(proj.recommendationReason)}
                    </p>
                </label>
            `;
        })
        .join('');

    projList.querySelectorAll('[data-proj-toggle]').forEach(cb => {
        cb.addEventListener('change', () => {
            const id = cb.getAttribute('data-proj-toggle');
            const target = analysis.projects.find(p => p.id === id);
            if (target) {
                target.included = cb.checked;
                renderRecommendationPanels();
                if (state.currentCV) syncSelectionsIntoActiveCV();
            }
        });
    });
}

async function handleRefineWithAI() {
    const offerText = document.getElementById('offer-text').value.trim();
    if (!offerText) {
        showToast('Pega primero el texto de la oferta laboral para refinar con IA.', 'warning');
        return;
    }
    if (!state.currentCV) {
        showToast('Primero selecciona tus opciones y presiona "2. Generar Currículum y Calcular %".', 'warning');
        return;
    }
    if (!state.aiSettings.apiKey) {
        showToast('Configura tu API Key de Gemini/OpenAI/DeepSeek en la pestaña "Acceso e IA".', 'warning');
        switchTab('settings');
        return;
    }

    const btn = document.getElementById('btn-refine-ai');
    const originalHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Refinando con IA...';

    try {
        state.currentCV = await refineCVWithAI(state.currentCV, offerText, state.aiSettings);
        const usedModel = state.currentCV.meta?.aiModel;
        if (usedModel && usedModel !== state.aiSettings.model) {
            state.aiSettings.model = usedModel;
            document.getElementById('ai-model').value = usedModel;
            storageService.saveAISettings(state.aiSettings).catch(() => {});
        }
        document.getElementById('edit-cv-headline').value = state.currentCV.headline;
        document.getElementById('edit-cv-summary').value = state.currentCV.summary;
        renderCurrentCV();
        reEvaluateActiveCV();
        showToast(`¡CV refinado con IA (${usedModel || state.aiSettings.provider})! Nueva probabilidad: ${state.currentDiagnostics?.overallScore}%`, 'success');
        handleRunGrammarCheck(false);
    } catch (err) {
        console.error(err);
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalHtml;
    }
}

// ==================== APPLICATION HISTORY CRUD ====================

async function handleSaveApplication(saveAsNewVersion = false) {
    if (!state.currentCV) {
        showToast('Primero genera tu currículum en el Paso 2 antes de guardar en el historial.', 'warning');
        return;
    }

    const rawCompany = document.getElementById('offer-company').value.trim();
    const jobTitle = document.getElementById('offer-title').value.trim();
    const offerUrl = document.getElementById('offer-url').value.trim();
    const offerText = document.getElementById('offer-text').value.trim();
    const status = document.getElementById('offer-status').value;
    const notes = document.getElementById('offer-notes').value.trim();
    const existingId = document.getElementById('editing-app-id').value.trim();
    const existingRaw = existingId ? state.applications.find(a => a.id === existingId) : null;
    const existingRecord = existingRaw ? await ensureAppHydrated(existingRaw) : null;

    if (!jobTitle) {
        showToast('Completa al menos el Cargo / Vacante antes de guardar (si la empresa es anónima se asignará un folio EMP-01 automáticamente).', 'warning');
        return;
    }

    const { company, companyFolio, isAnonymousCompany } = resolveCompanyAndFolio(rawCompany, existingRecord);
    document.getElementById('offer-company').value = company;

    // Generar y adjuntar el PDF vectorial exacto del CV para guardarlo en Firestore
    let pdfPayload = null;
    try {
        pdfPayload = buildATSPdfPayload(state.currentCV);
    } catch (pdfErr) {
        console.warn('No se pudo serializar el PDF para Firestore:', pdfErr);
    }

    // Metadatos de versión cuando se elige "Guardar como Nuevo CV" (misma oferta, distinto CV)
    let versionFields = {};
    if (saveAsNewVersion && existingRecord) {
        const rootOfferId = existingRecord.rootOfferId || existingRecord.id;
        const related = state.applications.filter(a => a.id === rootOfferId || a.rootOfferId === rootOfferId);
        const maxVer = related.reduce((mx, item) => Math.max(mx, Number(item.versionNumber) || 1), 1);
        const nextVer = maxVer + 1;
        const prevVer = Number(existingRecord.versionNumber) || 1;

        versionFields = {
            parentApplicationId: existingRecord.id,
            rootOfferId,
            versionNumber: nextVer,
            isEditedVariant: true,
            parentReferenceLabel: `Editado de CV v${prevVer} (${existingRecord.jobTitle} · ${formatDate(existingRecord.createdAt)})`
        };
    } else if (existingRecord) {
        versionFields = {
            parentApplicationId: existingRecord.parentApplicationId || null,
            rootOfferId: existingRecord.rootOfferId || existingRecord.id,
            versionNumber: Number(existingRecord.versionNumber) || 1,
            isEditedVariant: Boolean(existingRecord.isEditedVariant),
            parentReferenceLabel: existingRecord.parentReferenceLabel || ''
        };
    } else {
        versionFields = {
            versionNumber: 1,
            isEditedVariant: false
        };
    }

    const coverLetterText = (document.getElementById('cover-letter-output')?.value || '').trim();
    const linkedinMsgText = (document.getElementById('outreach-linkedin-output')?.value || '').trim();
    const emailMsgText = (document.getElementById('outreach-email-output')?.value || '').trim();

    const payload = {
        id: saveAsNewVersion ? undefined : (existingId || undefined),
        company,
        companyFolio,
        isAnonymousCompany,
        jobTitle,
        offerUrl,
        offerText,
        status,
        notes,
        coverLetter: coverLetterText || (existingRecord?.coverLetter || ''),
        linkedinMessage: linkedinMsgText || (existingRecord?.linkedinMessage || ''),
        emailMessage: emailMsgText || (existingRecord?.emailMessage || ''),
        atsScore: state.currentDiagnostics?.overallScore || 0,
        trackLabel: state.currentDiagnostics?.trackLabel || '',
        matchedKeywords: (state.currentDiagnostics?.matchedKeywords || []).map(k => k.name),
        missingKeywords: (state.currentDiagnostics?.missingKeywords || []).map(k => k.name),
        refinedByAI: Boolean(state.currentCV.meta?.refinedByAI),
        cvSnapshot: structuredClone(state.currentCV),
        ...versionFields,
        ...(pdfPayload || {})
    };

    try {
        const saved = await storageService.saveApplication(payload);
        document.getElementById('editing-app-id').value = saved.id;
        state.applications = await storageService.listApplications();
        updateEditingModeBanner(saved);
        renderHistory();
        renderInterviewTab();
        const pdfInfo = pdfPayload ? ` + PDF ATS (${pdfPayload.pdfSizeKb} KB)` : '';
        const folioInfo = companyFolio ? ` [Folio ${companyFolio}]` : '';
        if (saveAsNewVersion && existingRecord) {
            showToast(`Nuevo CV v${saved.versionNumber}${folioInfo}${pdfInfo} guardado vinculado a la misma oferta.`, 'success');
        } else {
            showToast(
                existingId
                    ? `Postulación${folioInfo}${pdfInfo} actualizada en Firestore.`
                    : `Postulación${folioInfo}${pdfInfo} guardada en tu historial.`,
                'success'
            );
        }
    } catch (err) {
        console.error(err);
        showToast(`Error al guardar: ${err.message}`, 'error');
    }
}

function resetGeneratorForm() {
    document.getElementById('editing-app-id').value = '';
    document.getElementById('offer-company').value = '';
    document.getElementById('offer-title').value = '';
    document.getElementById('offer-url').value = '';
    document.getElementById('offer-text').value = '';
    document.getElementById('offer-notes').value = '';
    document.getElementById('offer-status').value = 'Postulada';
    state.extraConfirmedSkills = [];
    resetGeneratorUIState();
}

function normalizeSearchText(str = '') {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s\-_#+.]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function levenshteinDistance(a = '', b = '') {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    if (Math.abs(a.length - b.length) > 2) return 3;
    const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    const curr = new Array(b.length + 1);
    for (let i = 1; i <= a.length; i++) {
        curr[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        }
        for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
    }
    return prev[b.length];
}

function fuzzyMatchesHistoryQuery(rawHaystack, rawQuery) {
    const q = normalizeSearchText(rawQuery);
    if (!q) return true;
    const hay = normalizeSearchText(rawHaystack);
    if (hay.includes(q)) return true;

    const hayTokens = hay.split(' ').filter(Boolean);
    const queryTokens = q.split(' ').filter(Boolean);

    return queryTokens.every(qt => {
        if (hay.includes(qt)) return true;
        const maxDist = qt.length >= 7 ? 2 : (qt.length >= 4 ? 1 : 0);
        if (maxDist === 0) return false;
        return hayTokens.some(ht => {
            if (ht.startsWith(qt) || qt.startsWith(ht)) return true;
            return levenshteinDistance(qt, ht) <= maxDist;
        });
    });
}

function toLocalYMD(isoStr) {
    if (!isoStr) return '';
    try {
        const d = new Date(isoStr);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    } catch {
        return '';
    }
}

function renderHistory() {
    const list = state.applications || [];
    const total = list.length;
    const activeCount = list.filter(a => ['Postulada', 'En revisión', 'Entrevista', 'Prueba técnica', 'Simular entrevista'].includes(a.status)).length;
    const offersCount = list.filter(a => a.status === 'Oferta').length;
    const avgScore = total
        ? Math.round(list.reduce((acc, item) => acc + (Number(item.atsScore) || 0), 0) / total)
        : 0;

    document.getElementById('nav-history-count').textContent = total;
    document.querySelectorAll('.mobile-history-count').forEach(el => (el.textContent = total));
    document.getElementById('kpi-total').textContent = total;
    document.getElementById('kpi-active').textContent = activeCount;
    document.getElementById('kpi-avg-score').textContent = `${avgScore}%`;
    document.getElementById('kpi-offers').textContent = offersCount;

    renderHistoryFunnelAndReminders(list);

    const search = (document.getElementById('history-search')?.value || '').trim();
    const statusFilter = document.getElementById('history-status-filter')?.value || 'ALL';
    const sortOrder = document.getElementById('history-sort-order')?.value || 'newest';
    const monthFilter = (document.getElementById('history-month-filter')?.value || '').trim(); // YYYY-MM
    const dateFilter = (document.getElementById('history-date-filter')?.value || '').trim();   // YYYY-MM-DD

    const filtered = list
        .filter(app => {
            if (statusFilter !== 'ALL' && app.status !== statusFilter) return false;
            const ymd = toLocalYMD(app.createdAt);
            if (dateFilter && ymd !== dateFilter) return false;
            if (monthFilter && !ymd.startsWith(monthFilter)) return false;
            if (!search) return true;
            const hay = `${app.company} ${app.companyFolio || ''} ${app.jobTitle} ${app.trackLabel || ''} ${app.notes || ''} ${app.offerText || ''} ${(app.matchedKeywords || []).join(' ')}`;
            return fuzzyMatchesHistoryQuery(hay, search);
        })
        .sort((a, b) => {
            if (sortOrder === 'oldest') return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
            if (sortOrder === 'score_desc') return (Number(b.atsScore) || 0) - (Number(a.atsScore) || 0);
            return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });

    const container = document.getElementById('history-list');
    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-3xl p-10 text-center space-y-2">
                <i class="fa-solid fa-folder-open text-3xl text-slate-400"></i>
                <p class="font-bold text-slate-700 dark:text-slate-300">No hay postulaciones registradas todavía</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">Genera tu primer CV ATS adaptado a una oferta y haz clic en "Guardar en Historial".</p>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered
        .map(app => {
            const badgeClass = STATUS_BADGE_MAP[app.status] || STATUS_BADGE_MAP['Postulada'];
            const dateStr = formatDate(app.createdAt);
            const scoreColor = (app.atsScore || 0) >= 80
                ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
                : (app.atsScore || 0) >= 60
                    ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30'
                    : 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/30';

            const hasStoredPdf = Boolean(app.hasPdf || app.pdfBase64);
            const hasAnyPdf = hasStoredPdf || Boolean(app.cvSnapshot) || app.schemaVersion === 2;
            const hasCover = Boolean(app.hasCoverLetter || (app.coverLetter && String(app.coverLetter).trim()));
            const hasMessages = Boolean(
                app.hasOutreachMessages ||
                (app.linkedinMessage && String(app.linkedinMessage).trim()) ||
                (app.emailMessage && String(app.emailMessage).trim())
            );
            const versionNum = Number(app.versionNumber) || 1;
            const rootId = app.rootOfferId || app.id;
            const siblingsCount = list.filter(item => (item.rootOfferId || item.id) === rootId).length;
            const showVersionTag = app.isEditedVariant || siblingsCount > 1;
            const parentApp = app.parentApplicationId ? list.find(item => item.id === app.parentApplicationId) : null;

            return `
                <article class="bg-white dark:bg-slate-900 border-2 ${app.isEditedVariant ? 'border-cyan-500/40 dark:border-cyan-700/60' : 'border-slate-200 dark:border-slate-800'} rounded-3xl p-5 sm:p-6 shadow-sm hover:border-blue-500/50 transition-all space-y-4">
                    ${app.isEditedVariant ? `
                        <div class="px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/35 text-xs sm:text-sm font-bold text-cyan-900 dark:text-cyan-200 flex flex-wrap items-center justify-between gap-2">
                            <span class="flex items-center gap-2">
                                <i class="fa-solid fa-code-branch text-cyan-600 dark:text-cyan-400"></i>
                                Misma oferta (CV v${versionNum} · Editado) — ${escapeHtml(app.parentReferenceLabel || 'Versión derivada de historial anterior')}
                            </span>
                            ${parentApp ? `
                                <button type="button" data-action="view-offer" data-id="${escapeHtml(parentApp.id)}" class="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-slate-800 border border-cyan-500/30 text-cyan-800 dark:text-cyan-300 text-xs font-bold hover:bg-cyan-50 dark:hover:bg-slate-700">
                                    Ver CV v${Number(parentApp.versionNumber) || 1} anterior
                                </button>
                            ` : ''}
                        </div>
                    ` : ''}
                    <div class="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
                        <div class="space-y-2.5 min-w-0 flex-1">
                            <!-- Título y Etiquetas principales de colores -->
                            <div class="flex flex-wrap items-center gap-2">
                                <h3 class="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white font-heading">${escapeHtml(app.jobTitle)}</h3>
                                ${showVersionTag ? `
                                    <span class="px-3 py-1 rounded-full text-xs font-mono font-extrabold bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-500/35">
                                        <i class="fa-solid fa-code-branch mr-1"></i>CV v${versionNum}${app.isEditedVariant ? ' · Editado' : ' · Original'}
                                    </span>
                                ` : ''}
                                <span class="px-3 py-1 rounded-full text-xs font-mono font-extrabold border ${scoreColor}">
                                    <i class="fa-solid fa-gauge-high mr-1"></i>ATS ${app.atsScore || 0}%
                                </span>
                                ${app.isLocalDemo
                                    ? '<span class="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/40"><i class="fa-solid fa-flask mr-1"></i>Ejemplo local (no en BD · eliminable)</span>'
                                    : ''
                                }
                                ${hasStoredPdf
                                    ? `<span class="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"><i class="fa-solid fa-database mr-1"></i>PDF en BD (${app.pdfSizeKb || '?'} KB)</span>`
                                    : (hasAnyPdf ? '<span class="px-3 py-1 rounded-full text-xs font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30"><i class="fa-solid fa-file-lines mr-1"></i>CV guardado</span>' : '')
                                }
                                ${app.refinedByAI ? '<span class="px-3 py-1 rounded-full text-xs font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">✨ Refinado con IA</span>' : ''}
                                ${hasCover ? '<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30"><i class="fa-solid fa-file-signature mr-1"></i>Carta guardada</span>' : ''}
                                ${hasMessages ? '<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30"><i class="fa-solid fa-envelope mr-1"></i>Mensajes guardados</span>' : ''}
                            </div>

                            <!-- Etiquetas de Empresa, Folio Anónimo, Fecha, Enfoque y Link -->
                            <div class="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                                ${app.companyFolio ? `
                                    <span class="px-3 py-1 rounded-xl bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-500/40 font-mono font-extrabold" title="Folio correlativo para identificar empresa anónima">
                                        <i class="fa-solid fa-hashtag mr-1"></i>${escapeHtml(app.companyFolio)}
                                    </span>
                                ` : ''}
                                <span class="px-3 py-1 rounded-xl bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 font-bold">
                                    <i class="fa-solid fa-building mr-1.5"></i>${escapeHtml(app.company)}
                                </span>
                                <span class="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-semibold">
                                    <i class="fa-regular fa-calendar mr-1.5 text-sky-500"></i>${dateStr}
                                </span>
                                ${app.trackLabel ? `
                                    <span class="px-3 py-1 rounded-xl bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 font-semibold">
                                        <i class="fa-solid fa-compass mr-1.5"></i>${escapeHtml(app.trackLabel)}
                                    </span>
                                ` : ''}
                                ${app.offerUrl ? `
                                    <a href="${escapeHtml(app.offerUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-800 dark:text-cyan-300 border border-cyan-500/30 font-bold transition-colors">
                                        <i class="fa-solid fa-link mr-1"></i>Ver oferta original ↗
                                    </a>
                                ` : ''}
                            </div>
                        </div>

                        <!-- Controles y Acciones -->
                        <div class="flex flex-wrap items-center gap-2 flex-shrink-0">
                            <select data-status-id="${escapeHtml(app.id)}" class="px-3.5 py-2 rounded-xl border-2 text-xs sm:text-sm font-bold ${badgeClass} bg-transparent cursor-pointer">
                                ${Object.keys(STATUS_BADGE_MAP).map(st => `<option value="${st}" ${app.status === st ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">${st === 'Simular entrevista' ? '⭐ Simular entrevista' : st}</option>`).join('')}
                            </select>

                            ${INTERVIEW_ELIGIBLE_STATUSES.has(app.status) ? `
                                <button type="button" data-action="train-interview" data-id="${escapeHtml(app.id)}" class="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white text-xs sm:text-sm font-bold shadow-sm" title="Abrir en Entrevista y Entrenamiento con IA">
                                    <i class="fa-solid fa-microphone-lines mr-1.5"></i>Entrenar IA
                                </button>
                            ` : ''}

                            <button type="button" data-action="view-offer" data-id="${escapeHtml(app.id)}" class="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold">
                                <i class="fa-solid fa-eye text-blue-500 mr-1.5"></i>Oferta
                            </button>
                            <button type="button" data-action="load-cv" data-id="${escapeHtml(app.id)}" class="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-xs sm:text-sm font-bold" title="Volver al Generador CV ATS para editar oferta y opciones de Decide qué incluir">
                                <i class="fa-solid fa-pen-to-square mr-1.5"></i>Editar
                            </button>
                            ${hasCover ? `
                                <button type="button" data-action="copy-cover" data-id="${escapeHtml(app.id)}" class="px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/35 text-indigo-700 dark:text-indigo-300 text-xs sm:text-sm font-bold" title="Copiar Carta de Presentación guardada al portapapeles">
                                    <i class="fa-solid fa-copy mr-1"></i>Carta
                                </button>
                                <button type="button" data-action="pdf-cover" data-id="${escapeHtml(app.id)}" class="px-3 py-2 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold" title="Descargar Carta de Presentación en PDF elegante">
                                    <i class="fa-solid fa-file-signature mr-1"></i>Carta PDF
                                </button>
                            ` : ''}
                            ${hasMessages ? `
                                <button type="button" data-action="view-messages" data-id="${escapeHtml(app.id)}" class="px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-700 dark:text-sky-300 text-xs sm:text-sm font-bold" title="Ver y copiar Mensajes de LinkedIn y Correo guardados">
                                    <i class="fa-brands fa-linkedin mr-1"></i>Mensajes
                                </button>
                            ` : ''}
                            ${(!hasCover && !hasMessages) ? `
                                <button type="button" data-action="create-extras" data-id="${escapeHtml(app.id)}" class="px-3 py-2 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-xs sm:text-sm font-bold" title="Abrir en el Generador para crear Carta de Presentación y Mensajes de LinkedIn / Correo">
                                    <i class="fa-solid fa-envelope-open-text mr-1"></i>Carta / Msjs
                                </button>
                            ` : ''}
                            ${hasAnyPdf ? `
                                <button type="button" data-action="view-pdf" data-id="${escapeHtml(app.id)}" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold shadow-sm" title="Abrir PDF guardado en nueva pestaña">
                                    <i class="fa-solid fa-file-pdf mr-1.5"></i>Ver PDF
                                </button>
                                <button type="button" data-action="pdf-cv" data-id="${escapeHtml(app.id)}" class="px-3 py-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-bold" title="Descargar PDF guardado">
                                    <i class="fa-solid fa-download"></i>
                                </button>
                            ` : ''}
                            <button type="button" data-action="delete" data-id="${escapeHtml(app.id)}" class="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs sm:text-sm font-bold" title="Eliminar">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </div>

                    ${app.notes ? `
                        <div class="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/50 dark:border-amber-500/40 text-sm font-semibold text-amber-950 dark:text-amber-100 flex items-center gap-2.5">
                            <i class="fa-solid fa-note-sticky text-amber-500 text-base flex-shrink-0"></i>
                            <span>${escapeHtml(app.notes)}</span>
                        </div>
                    ` : ''}

                    ${app.matchedKeywords?.length ? `
                        <div class="flex flex-wrap gap-2 pt-1">
                            ${app.matchedKeywords.slice(0, 14).map((kw, idx) => `<span class="px-2.5 py-1 rounded-lg border text-xs font-bold ${getKeywordColor(idx)}">${escapeHtml(kw)}</span>`).join('')}
                        </div>
                    ` : ''}
                </article>
            `;
        })
        .join('');

    // Wire events on history cards
    container.querySelectorAll('[data-status-id]').forEach(sel => {
        sel.addEventListener('change', async () => {
            const id = sel.getAttribute('data-status-id');
            const item = state.applications.find(a => a.id === id);
            try {
                if (!item?.isLocalDemo) {
                    await storageService.updateApplicationFields(id, { status: sel.value });
                }
                if (item) item.status = sel.value;
                renderHistory();
                renderInterviewTab();
                if (INTERVIEW_ELIGIBLE_STATUSES.has(sel.value)) {
                    showToast(`Estado actualizado a "${sel.value}". ¡Oferta añadida a Entrevista y Entrenamiento con IA!`, 'success');
                } else {
                    showToast(`Estado actualizado a "${sel.value}".`, 'success');
                }
            } catch (err) {
                showToast(`Error actualizando estado: ${err.message}`, 'error');
            }
        });
    });

    container.querySelectorAll('[data-action]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const action = btn.getAttribute('data-action');
            const id = btn.getAttribute('data-id');
            const app = state.applications.find(a => a.id === id);
            if (!app) return;

            if (action === 'view-offer') {
                await openOfferModal(app, false);
            } else if (action === 'view-messages') {
                await openOfferModal(app, true);
            } else if (action === 'copy-cover') {
                const full = await ensureAppHydrated(app);
                if (!full?.coverLetter) {
                    showToast('Esta oferta aún no tiene una Carta de Presentación guardada.', 'warning');
                    return;
                }
                try {
                    await navigator.clipboard.writeText(full.coverLetter);
                    showToast('✅ Carta de Presentación copiada al portapapeles.', 'success');
                } catch {
                    await openOfferModal(full, true);
                }
            } else if (action === 'pdf-cover') {
                const full = await ensureAppHydrated(app);
                if (!full?.coverLetter) {
                    showToast('Esta oferta aún no tiene una Carta de Presentación guardada.', 'warning');
                    return;
                }
                try {
                    exportCoverLetterPdf(full.coverLetter, state.profile, { company: full.company, jobTitle: full.jobTitle });
                    showToast('✅ Carta de Presentación descargada en PDF elegante.', 'success');
                } catch (err) {
                    showToast(err.message, 'error');
                }
            } else if (action === 'create-extras') {
                await loadApplicationIntoGenerator(app, true);
            } else if (action === 'train-interview') {
                await selectInterviewOffer(app.id);
                switchTab('interviews');
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (action === 'load-cv') {
                await loadApplicationIntoGenerator(app, false);
            } else if (action === 'view-pdf') {
                await handleViewStoredPdf(app);
            } else if (action === 'pdf-cv') {
                await handleDownloadStoredPdf(app);
            } else if (action === 'delete') {
                if (!confirm(`¿Eliminar la postulación a "${app.jobTitle}" en ${app.company}?`)) return;
                if (app.isLocalDemo) {
                    localStorage.setItem('tiare_intranet_demo_offer_dismissed', '1');
                    state.applications = state.applications.filter(a => !a.isLocalDemo);
                    renderHistory();
                    renderInterviewTab();
                    showToast('Oferta de ejemplo local eliminada.', 'info');
                    return;
                }
                await storageService.deleteApplication(id);
                state.applications = await storageService.listApplications();
                renderHistory();
                renderInterviewTab();
                showToast('Postulación eliminada.', 'info');
            }
        });
    });
}

// ==================== ENTREVISTA Y ENTRENAMIENTO CON IA ====================

function renderInterviewTab() {
    const eligible = (state.applications || []).filter(a => INTERVIEW_ELIGIBLE_STATUSES.has(a.status));
    const count = eligible.length;

    const navBadge = document.getElementById('nav-interview-count');
    if (navBadge) navBadge.textContent = String(count);
    document.querySelectorAll('.mobile-interview-count').forEach(el => (el.textContent = String(count)));
    const panelCount = document.getElementById('interview-eligible-count');
    if (panelCount) panelCount.textContent = String(count);

    // Mostrar alerta si no hay API Key configurada (este módulo es 100% IA)
    document.getElementById('interview-ai-warning')?.classList.toggle('hidden', Boolean(state.aiSettings?.apiKey));

    const listEl = document.getElementById('interview-offers-list');
    if (!listEl) return;

    if (!eligible.length) {
        state.activeInterviewAppId = null;
        listEl.innerHTML = `
            <div class="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
                <i class="fa-solid fa-microphone-slash text-2xl text-slate-400"></i>
                <p class="text-xs font-bold text-slate-700 dark:text-slate-300">No tienes ofertas en entrevista todavía</p>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">En <strong>Historial</strong>, cambia una oferta a <strong>Entrevista</strong>, <strong>Prueba técnica</strong> o <strong>⭐ Simular entrevista</strong>.</p>
            </div>
        `;
        document.getElementById('interview-empty-stage')?.classList.remove('hidden');
        document.getElementById('interview-active-stage')?.classList.add('hidden');
        return;
    }

    // Si la oferta activa ya no es elegible, limpiar selección
    if (state.activeInterviewAppId && !eligible.some(a => a.id === state.activeInterviewAppId)) {
        state.activeInterviewAppId = null;
        state.interviewSimHistory = [];
    }
    if (!state.activeInterviewAppId) {
        state.activeInterviewAppId = eligible[0].id;
    }
    const activeAuto = eligible.find(a => a.id === state.activeInterviewAppId);
    if (activeAuto && !activeAuto._hydrated && !activeAuto.isLocalDemo) {
        ensureAppHydrated(activeAuto).then(() => {
            if (state.activeInterviewAppId === activeAuto.id) {
                renderActiveInterviewStage();
                renderUpcomingInterviewAgenda();
            }
        });
    }

    listEl.innerHTML = eligible.map(app => {
        const isActive = app.id === state.activeInterviewAppId;
        const badgeStyle = STATUS_BADGE_MAP[app.status] || STATUS_BADGE_MAP['Entrevista'];
        return `
            <button type="button" data-interview-select="${escapeHtml(app.id)}" class="w-full text-left p-3.5 rounded-2xl border-2 transition-all space-y-1.5 ${
                isActive
                    ? 'border-purple-500 bg-purple-500/10 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-purple-400/60'
            }">
                <div class="flex flex-wrap items-center justify-between gap-1.5">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${badgeStyle}">${app.status === 'Simular entrevista' ? '⭐ Simular entrevista' : escapeHtml(app.status)}</span>
                    <div class="flex items-center gap-1">
                        ${app.companyFolio ? `<span class="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 font-mono text-[10px] font-extrabold">${escapeHtml(app.companyFolio)}</span>` : ''}
                        <span class="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-bold">ATS ${app.atsScore || 0}%</span>
                    </div>
                </div>
                <p class="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">${escapeHtml(app.jobTitle)}</p>
                <p class="text-xs font-semibold text-blue-600 dark:text-blue-400 truncate">${escapeHtml(app.company)}</p>
                ${app.notes ? `<p class="text-[11px] text-amber-700 dark:text-amber-300 truncate"><i class="fa-solid fa-note-sticky mr-1"></i>${escapeHtml(app.notes)}</p>` : ''}
            </button>
        `;
    }).join('');

    listEl.querySelectorAll('[data-interview-select]').forEach(btn => {
        btn.addEventListener('click', () => selectInterviewOffer(btn.getAttribute('data-interview-select')));
    });

    renderUpcomingInterviewAgenda();
    renderActiveInterviewStage();
}

function renderUpcomingInterviewAgenda() {
    const wrap = document.getElementById('interview-upcoming-agenda');
    const listEl = document.getElementById('interview-agenda-list');
    if (!wrap || !listEl) return;

    const scheduled = (state.applications || [])
        .map(a => {
            const dtVal = a.interviewNotes?.datetime || a.interviewDateTime || '';
            return { ...a, _dtVal: dtVal, dtMs: dtVal ? new Date(dtVal).getTime() : NaN };
        })
        .filter(a => Number.isFinite(a.dtMs))
        .sort((a, b) => a.dtMs - b.dtMs);

    if (!scheduled.length) {
        wrap.classList.add('hidden');
        return;
    }
    wrap.classList.remove('hidden');

    const nowMs = Date.now();
    listEl.innerHTML = scheduled.map(app => {
        const n = app.interviewNotes || {};
        const modality = n.modality || app.interviewModality || 'Online';
        const locationLink = n.locationLink || app.interviewLocationLink || '';
        const salary = n.salary || app.interviewSalary || '';
        const dt = new Date(app.dtMs);
        const diffDays = Math.ceil((app.dtMs - nowMs) / (1000 * 60 * 60 * 24));
        let tagText = '';
        let tagCls = '';
        if (app.dtMs < nowMs - 3600000) {
            tagText = 'Pasada';
            tagCls = 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300';
        } else if (diffDays <= 0) {
            tagText = '🔥 ¡HOY!';
            tagCls = 'bg-rose-500 text-white';
        } else if (diffDays === 1) {
            tagText = '⏰ Mañana';
            tagCls = 'bg-amber-500 text-slate-950';
        } else {
            tagText = `En ${diffDays} días`;
            tagCls = 'bg-blue-500/15 text-blue-700 dark:text-blue-300';
        }

        // Google Calendar 1-click link
        const pad = (x) => String(x).padStart(2, '0');
        const toGcal = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
        const endDt = new Date(app.dtMs + 60 * 60 * 1000);
        const gcalDetails = [
            `Cargo: ${app.jobTitle}`,
            `Empresa: ${app.company}`,
            modality ? `Modalidad: ${modality}` : '',
            n.interviewer ? `Preguntar por: ${n.interviewer}` : '',
            n.contact ? `Contacto: ${n.contact}` : '',
            salary ? `Renta: ${salary}` : '',
            n.dresscode && n.dresscode !== 'No indicado' ? `Tenida: ${n.dresscode}` : '',
            n.freeNotes ? `Notas: ${n.freeNotes}` : ''
        ].filter(Boolean).join('\n');
        const gcalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`Entrevista: ${app.jobTitle} — ${app.company}`)}&dates=${toGcal(dt)}/${toGcal(endDt)}&location=${encodeURIComponent(locationLink || modality || '')}&details=${encodeURIComponent(gcalDetails)}`;

        const prettyDate = dt.toLocaleString('es-CL', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
        return `
            <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 flex flex-col justify-between">
                <div class="space-y-1">
                    <div class="flex items-center justify-between gap-2">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${tagCls}">${tagText}</span>
                        <span class="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">${escapeHtml(prettyDate)}</span>
                    </div>
                    <p class="font-extrabold text-slate-900 dark:text-white truncate">${escapeHtml(app.jobTitle)}</p>
                    <p class="text-[11px] font-bold text-blue-600 dark:text-blue-400 truncate">${escapeHtml(app.company)} · ${escapeHtml(modality)}</p>
                    ${n.interviewer ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 truncate"><i class="fa-solid fa-user-tie mr-1"></i>${escapeHtml(n.interviewer)}</p>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-1.5 pt-1">
                    <button type="button" data-agenda-open="${escapeHtml(app.id)}" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold">Abrir ficha</button>
                    <a href="${gcalUrl}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 hover:border-blue-500 text-slate-700 dark:text-slate-200 text-[11px] font-bold">
                        <i class="fa-regular fa-calendar-plus mr-1 text-blue-500"></i>Google Calendar
                    </a>
                </div>
            </div>
        `;
    }).join('');

    listEl.querySelectorAll('[data-agenda-open]').forEach(btn => {
        btn.addEventListener('click', () => selectInterviewOffer(btn.getAttribute('data-agenda-open')));
    });
}

async function selectInterviewOffer(appId) {
    if (state.activeInterviewAppId !== appId) {
        state.activeInterviewAppId = appId;
        state.interviewSimHistory = [];
    }
    const app = (state.applications || []).find(a => a.id === appId);
    if (app && !app._hydrated && !app.isLocalDemo) {
        await ensureAppHydrated(app);
    }
    renderInterviewTab();
}

function renderInterviewSavedSummary(app) {
    const card = document.getElementById('interview-saved-summary-card');
    const body = document.getElementById('interview-saved-summary-body');
    if (!card || !body) return;

    const n = app?.interviewNotes || {};
    const items = [];
    if (n.datetime) {
        const dtStr = (() => {
            try { return new Date(n.datetime).toLocaleString('es-CL', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
            catch { return n.datetime; }
        })();
        items.push({ icon: 'fa-calendar-day', color: 'text-rose-500', label: 'Fecha y Hora', val: dtStr });
    }
    if (n.modality && (n.datetime || n.locationLink || n.interviewer || n.contact || n.salary || n.schedule || n.freeNotes)) {
        items.push({ icon: 'fa-laptop', color: 'text-blue-500', label: 'Modalidad', val: n.modality });
    }
    if (n.dresscode && n.dresscode !== 'No indicado') {
        items.push({ icon: 'fa-user-tie', color: 'text-indigo-500', label: 'Tenida', val: n.dresscode });
    }
    if (n.locationLink) {
        const isUrl = /^https?:\/\//i.test(n.locationLink);
        const href = isUrl ? n.locationLink : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(n.locationLink)}`;
        items.push({
            icon: isUrl ? 'fa-video' : 'fa-location-dot',
            color: 'text-emerald-500',
            label: isUrl ? 'Link Reunión' : 'Dirección',
            val: n.locationLink,
            href
        });
    }
    if (n.interviewer) items.push({ icon: 'fa-user-check', color: 'text-purple-500', label: 'Preguntar por / Entrevistador', val: n.interviewer });
    if (n.contact) items.push({ icon: 'fa-phone', color: 'text-sky-500', label: 'Contacto', val: n.contact });
    if (n.salary) items.push({ icon: 'fa-money-bill-wave', color: 'text-emerald-600', label: 'Sueldo / Renta', val: n.salary });
    if (n.schedule) items.push({ icon: 'fa-clock', color: 'text-amber-500', label: 'Horario laboral', val: n.schedule });

    const hasFree = Boolean((n.freeNotes || '').trim());
    if (!items.length && !hasFree) {
        card.classList.add('hidden');
        body.innerHTML = '';
        return;
    }

    card.classList.remove('hidden');
    body.innerHTML = `
        ${items.length ? `
            <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                ${items.map(it => `
                    <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                        <p class="text-[10px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <i class="fa-solid ${it.icon} ${it.color}"></i> ${escapeHtml(it.label)}
                        </p>
                        ${it.href
                            ? `<a href="${escapeHtml(it.href)}" target="_blank" rel="noopener noreferrer" class="text-xs font-extrabold text-blue-600 dark:text-blue-400 hover:underline break-all mt-0.5 inline-block">${escapeHtml(it.val)} ↗</a>`
                            : `<p class="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5 break-words">${escapeHtml(it.val)}</p>`
                        }
                    </div>
                `).join('')}
            </div>
        ` : ''}
        ${hasFree ? `
            <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs sm:text-sm text-amber-950 dark:text-amber-100 whitespace-pre-wrap">
                <strong class="block text-[10px] font-mono uppercase text-amber-700 dark:text-amber-300 mb-1"><i class="fa-solid fa-note-sticky mr-1"></i>Notas libres de entrevista</strong>
                ${escapeHtml(n.freeNotes)}
            </div>
        ` : ''}
    `;
}

async function handleDeleteInterviewNotes() {
    const app = (state.applications || []).find(a => a.id === state.activeInterviewAppId);
    if (!app) return;
    if (!confirm('¿Eliminar las notas y datos de entrevista guardados para esta oferta?')) return;
    try {
        app.interviewNotes = null;
        app.hasInterviewDetails = Boolean(app.companyBriefing);
        app.interviewDateTime = '';
        app.interviewModality = '';
        app.interviewLocationLink = '';
        app.interviewSalary = '';
        app.interviewSchedule = '';
        if (!app.isLocalDemo) {
            await storageService.updateApplicationFields(app.id, { interviewNotes: null });
        }
        renderInterviewTab();
        showToast('Notas de entrevista eliminadas correctamente.', 'info');
    } catch (err) {
        showToast(`Error eliminando notas: ${err.message}`, 'error');
    }
}

function renderActiveInterviewStage() {
    const app = (state.applications || []).find(a => a.id === state.activeInterviewAppId);
    const emptyEl = document.getElementById('interview-empty-stage');
    const activeEl = document.getElementById('interview-active-stage');
    if (!app) {
        emptyEl?.classList.remove('hidden');
        activeEl?.classList.add('hidden');
        return;
    }

    emptyEl?.classList.add('hidden');
    activeEl?.classList.remove('hidden');

    const badgeStyle = STATUS_BADGE_MAP[app.status] || STATUS_BADGE_MAP['Entrevista'];
    const badges = [
        `<span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${badgeStyle}">${app.status === 'Simular entrevista' ? '⭐ Simular entrevista' : escapeHtml(app.status)}</span>`,
        `<span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">ATS ${app.atsScore || 0}%</span>`
    ];
    if (app.companyFolio) {
        badges.push(`<span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-extrabold bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40"><i class="fa-solid fa-hashtag mr-0.5"></i>${escapeHtml(app.companyFolio)}</span>`);
    }
    document.getElementById('interview-active-badges').innerHTML = badges.join('');
    document.getElementById('interview-active-title').textContent = app.jobTitle || 'Oferta';
    document.getElementById('interview-active-company').textContent = `${app.company || ''}${app.notes ? ` · 📝 ${app.notes}` : ''}`;

    // Preseleccionar modo según el estado si recién entra
    const modeSel = document.getElementById('interview-mode-select');
    if (modeSel && app.status === 'Prueba técnica' && !state.interviewSimHistory.length) {
        modeSel.value = 'prueba_tecnica';
    }

    // Mostrar guía en caché si ya se generó para esta oferta (siempre visible como panel colapsable)
    const cached = state.interviewStudyCache[app.id];
    const packBox = document.getElementById('interview-study-pack-box');
    const packContent = document.getElementById('interview-study-pack-content');
    const savePackBtn = document.getElementById('btn-save-study-pack-as-note');
    if (packBox && packContent) {
        packBox.classList.remove('hidden');
        if (cached) {
            packContent.innerHTML = formatCoachMessageHtml(cached);
            savePackBtn?.classList.remove('hidden');
        } else {
            packContent.innerHTML = '<p class="text-xs text-slate-500 dark:text-slate-400 italic">Presiona <strong>"Generar Guía de Estudio + Preguntas + Mini Prueba (IA)"</strong> arriba para generar el temario técnico, preguntas probables y ejercicio práctico completo para esta oferta.</p>';
            savePackBtn?.classList.add('hidden');
        }
    }

    renderInterviewSavedSummary(app);
    hydrateInterviewDetailsCard(app);
    renderInterviewSavedNotes(app);
    hydratePostInterviewChecklist(app);
    renderInterviewSimMessages();
}

function isAnonymousCompanyName(raw = '') {
    const clean = String(raw || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (!clean || clean.length < 2) return true;
    return /^(anonim|confidencial|empresa\s+anonim|empresa\s+confidencial|sin\s+especificar|no\s+especificad|reservad|privad|n\/a|emp-\d+|empresa\s+ejemplo)/i.test(clean);
}

function updateCompanyResearchBtnState() {
    const val = (document.getElementById('int-company-name-input')?.value || '').trim();
    const isAnon = isAnonymousCompanyName(val);
    const btn = document.getElementById('btn-research-company-ai');
    const badge = document.getElementById('int-company-anon-badge');
    if (btn) btn.disabled = isAnon;
    if (badge) badge.classList.toggle('hidden', !isAnon);
}

function hydrateInterviewDetailsCard(app) {
    const compInput = document.getElementById('int-company-name-input');
    if (compInput) compInput.value = app.company || '';
    updateCompanyResearchBtnState();

    const briefBox = document.getElementById('int-company-briefing-box');
    if (briefBox) {
        if (app.companyBriefing) {
            briefBox.innerHTML = formatCoachMessageHtml(app.companyBriefing);
            briefBox.classList.remove('hidden');
        } else {
            briefBox.innerHTML = '';
            briefBox.classList.add('hidden');
        }
    }

    const n = app.interviewNotes || {};
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    set('int-note-modality', n.modality || 'Online (Videollamada)');
    set('int-note-datetime', n.datetime || '');
    set('int-note-dresscode', n.dresscode || 'No indicado');
    set('int-note-location-link', n.locationLink || '');
    set('int-note-interviewer', n.interviewer || '');
    set('int-note-contact', n.contact || '');
    set('int-note-salary', n.salary || '');
    set('int-note-schedule', n.schedule || '');
    set('int-note-free', n.freeNotes || '');
}

async function handleResearchCompanyAI() {
    const app = (state.applications || []).find(a => a.id === state.activeInterviewAppId);
    if (!app) return;

    const companyName = (document.getElementById('int-company-name-input')?.value || '').trim();
    if (isAnonymousCompanyName(companyName)) {
        showToast('Ingresa el nombre real de la empresa primero (no puede ser anónima) para investigarla con IA.', 'warning');
        return;
    }
    if (!state.aiSettings?.apiKey) {
        showToast('Configura tu API Key en "Acceso e IA" para investigar la empresa con IA.', 'warning');
        switchTab('settings');
        return;
    }

    const btn = document.getElementById('btn-research-company-ai');
    const box = document.getElementById('int-company-briefing-box');
    const orig = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Investigando empresa...';
    }
    try {
        const tempApp = { ...app, company: companyName };
        const res = await researchCompanyForInterviewAI(tempApp, state.profile, state.aiSettings);
        app.company = companyName;
        app.companyBriefing = res.content;
        if (!app.isLocalDemo) {
            await storageService.updateApplicationFields(app.id, {
                company: companyName,
                companyBriefing: res.content
            });
        }
        if (box) {
            box.innerHTML = formatCoachMessageHtml(res.content);
            box.classList.remove('hidden');
        }
        document.getElementById('interview-active-company').textContent = `${app.company || ''}${app.notes ? ` · 📝 ${app.notes}` : ''}`;
        renderHistory();
        showToast(`✅ Briefing de "${companyName}" generado y guardado en tu ficha de entrevista.`, 'success');
    } catch (err) {
        showToast(`Error investigando empresa: ${err.message}`, 'error');
    } finally {
        if (btn) {
            btn.innerHTML = orig;
            updateCompanyResearchBtnState();
        }
    }
}

async function handleSaveInterviewDetails() {
    const app = (state.applications || []).find(a => a.id === state.activeInterviewAppId);
    if (!app) return;

    const get = (id) => (document.getElementById(id)?.value || '').trim();
    const newCompany = get('int-company-name-input') || app.company || '';
    const interviewNotes = {
        modality: get('int-note-modality') || 'Online (Videollamada)',
        datetime: get('int-note-datetime'),
        dresscode: get('int-note-dresscode') || 'No indicado',
        locationLink: get('int-note-location-link'),
        interviewer: get('int-note-interviewer'),
        contact: get('int-note-contact'),
        salary: get('int-note-salary'),
        schedule: get('int-note-schedule'),
        freeNotes: get('int-note-free'),
        updatedAt: new Date().toISOString()
    };

    try {
        app.company = newCompany;
        app.interviewNotes = interviewNotes;
        app.hasInterviewDetails = true;
        app.interviewDateTime = interviewNotes.datetime || '';
        app.interviewModality = interviewNotes.modality || '';
        app.interviewLocationLink = interviewNotes.locationLink || '';
        app.interviewSalary = interviewNotes.salary || '';
        app.interviewSchedule = interviewNotes.schedule || '';
        if (!app.isLocalDemo) {
            await storageService.updateApplicationFields(app.id, {
                company: newCompany,
                interviewNotes
            });
        }
        // Sincronizar también el selector de modalidad del simulador
        const modSel = document.getElementById('interview-modality-select');
        if (modSel) {
            modSel.value = /presencial/i.test(interviewNotes.modality) ? 'presencial' : 'online';
        }
        renderHistory();
        renderInterviewTab();
        const detailsCard = document.getElementById('interview-details-card');
        if (detailsCard) detailsCard.open = false;
        const summaryCard = document.getElementById('interview-saved-summary-card');
        if (summaryCard && !summaryCard.classList.contains('hidden')) {
            summaryCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        showToast('✅ Ficha y Notas de Entrevista guardadas en BD (ya visibles en el resumen superior).', 'success');
    } catch (err) {
        showToast(`Error guardando ficha de entrevista: ${err.message}`, 'error');
    }
}

function handleOpenInterviewLocation() {
    const val = (document.getElementById('int-note-location-link')?.value || '').trim();
    if (!val) {
        showToast('Ingresa primero un link de reunión o una dirección presencial.', 'warning');
        return;
    }
    if (/^https?:\/\//i.test(val)) {
        window.open(val, '_blank', 'noopener,noreferrer');
    } else {
        window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(val)}`, '_blank', 'noopener,noreferrer');
    }
}

function getInterviewOptions() {
    return {
        mode: document.getElementById('interview-mode-select')?.value || 'simulador_rrhh',
        modality: document.getElementById('interview-modality-select')?.value || 'online',
        verbosity: document.getElementById('interview-verbosity-select')?.value || 'equilibrada',
        customObs: (document.getElementById('interview-custom-obs')?.value || '').trim()
    };
}

// ==================== APUNTES PERMANENTES EN BD & CHECKLIST POST-ENTREVISTA ====================

function renderInterviewSavedNotes(app) {
    const listEl = document.getElementById('interview-saved-notes-list');
    const countEl = document.getElementById('interview-notes-count');
    if (!listEl) return;
    const notes = Array.isArray(app?.studyNotes) ? app.studyNotes : [];
    if (countEl) countEl.textContent = String(notes.length);

    if (!notes.length) {
        listEl.innerHTML = '<p class="text-xs text-slate-500 dark:text-slate-400 italic">Aún no tienes apuntes guardados para esta oferta. Guarda tu Guía de Estudio, cualquier respuesta del Simulador IA o agrega un apunte manual arriba para consultarlos siempre sin gastar tokens.</p>';
        return;
    }

    listEl.innerHTML = notes.map((note, idx) => `
        <div data-study-note-card="${idx}" class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-amber-400/30 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-mono font-bold">${escapeHtml(note.source || 'Apunte')}</span>
                    <strong class="text-xs sm:text-sm text-slate-900 dark:text-white truncate">${escapeHtml(note.title || 'Apunte de estudio')}</strong>
                </div>
                <div class="flex items-center gap-1.5">
                    <span class="text-[10px] font-mono text-slate-400">${formatDate(note.updatedAt || note.savedAt)}</span>
                    <button type="button" data-edit-study-note="${idx}" class="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-[11px] font-bold" title="Editar este apunte">
                        <i class="fa-solid fa-pen"></i> Editar
                    </button>
                    <button type="button" data-copy-study-note="${idx}" class="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:border-blue-500" title="Copiar apunte">
                        <i class="fa-solid fa-copy"></i>
                    </button>
                    <button type="button" data-del-study-note="${idx}" class="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 text-[11px] font-bold" title="Eliminar apunte">✕</button>
                </div>
            </div>
            <div data-study-note-view="${idx}" class="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed max-h-64 overflow-y-auto">${formatCoachMessageHtml(note.content || '')}</div>
            <div data-study-note-editor="${idx}" class="hidden space-y-2 pt-1">
                <input type="text" data-edit-note-title="${idx}" value="${escapeHtml(note.title || '')}" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-400/50 text-xs sm:text-sm font-bold">
                <textarea rows="5" data-edit-note-body="${idx}" class="w-full p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-400/50 text-xs sm:text-sm leading-relaxed">${escapeHtml(note.content || '')}</textarea>
                <div class="flex items-center justify-end gap-2">
                    <button type="button" data-cancel-edit-note="${idx}" class="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-bold">Cancelar</button>
                    <button type="button" data-save-edit-note="${idx}" class="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold">
                        <i class="fa-solid fa-floppy-disk mr-1"></i>Guardar cambios
                    </button>
                </div>
            </div>
        </div>
    `).join('');

    listEl.querySelectorAll('[data-edit-study-note]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = btn.getAttribute('data-edit-study-note');
            listEl.querySelector(`[data-study-note-view="${idx}"]`)?.classList.add('hidden');
            listEl.querySelector(`[data-study-note-editor="${idx}"]`)?.classList.remove('hidden');
        });
    });

    listEl.querySelectorAll('[data-cancel-edit-note]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = btn.getAttribute('data-cancel-edit-note');
            listEl.querySelector(`[data-study-note-editor="${idx}"]`)?.classList.add('hidden');
            listEl.querySelector(`[data-study-note-view="${idx}"]`)?.classList.remove('hidden');
        });
    });

    listEl.querySelectorAll('[data-save-edit-note]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const idx = Number(btn.getAttribute('data-save-edit-note'));
            const n = notes[idx];
            if (!n) return;
            const newTitle = (listEl.querySelector(`[data-edit-note-title="${idx}"]`)?.value || '').trim() || 'Apunte de estudio';
            const newContent = (listEl.querySelector(`[data-edit-note-body="${idx}"]`)?.value || '').trim();
            if (!newContent) {
                showToast('El contenido del apunte no puede quedar vacío.', 'warning');
                return;
            }
            const updatedNote = { ...n, title: newTitle, content: newContent, updatedAt: new Date().toISOString() };
            try {
                if (!app.isLocalDemo) {
                    const res = await storageService.saveStudyNote(app.id, updatedNote);
                    app.studyNotes = res.notes;
                    app.studyNotesCount = res.notes.length;
                } else {
                    app.studyNotes[idx] = updatedNote;
                }
                renderInterviewSavedNotes(app);
                showToast('✅ Apunte actualizado en tu Base de Datos.', 'success');
            } catch (err) {
                showToast(`Error actualizando apunte: ${err.message}`, 'error');
            }
        });
    });

    listEl.querySelectorAll('[data-copy-study-note]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const n = notes[Number(btn.getAttribute('data-copy-study-note'))];
            if (!n) return;
            try {
                await navigator.clipboard.writeText(`${n.title}\n\n${n.content}`);
                showToast('✅ Apunte copiado al portapapeles.', 'success');
            } catch {}
        });
    });

    listEl.querySelectorAll('[data-del-study-note]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const idx = Number(btn.getAttribute('data-del-study-note'));
            const target = notes[idx];
            if (!target || !confirm('¿Eliminar este apunte guardado?')) return;
            try {
                if (!app.isLocalDemo && target.id) {
                    const remaining = await storageService.deleteStudyNote(app.id, target.id);
                    app.studyNotes = remaining;
                    app.studyNotesCount = remaining.length;
                } else {
                    app.studyNotes = (app.studyNotes || []).filter((_, i) => i !== idx);
                }
                renderInterviewSavedNotes(app);
                showToast('Apunte eliminado.', 'info');
            } catch (err) {
                showToast(`Error eliminando apunte: ${err.message}`, 'error');
            }
        });
    });
}

async function addStudyNoteToActiveOffer(title, content, source = 'Apunte IA') {
    const app = (state.applications || []).find(a => a.id === state.activeInterviewAppId);
    if (!app) return;
    const cleanContent = String(content || '').trim();
    if (!cleanContent) {
        showToast('No hay contenido para guardar como apunte.', 'warning');
        return;
    }
    const newNote = {
        id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(title || 'Apunte de estudio').trim(),
        content: cleanContent,
        source,
        savedAt: new Date().toISOString()
    };
    try {
        if (!app.isLocalDemo) {
            const res = await storageService.saveStudyNote(app.id, newNote);
            app.studyNotes = res.notes;
            app.studyNotesCount = res.notes.length;
        } else {
            app.studyNotes = Array.isArray(app.studyNotes) ? app.studyNotes : [];
            app.studyNotes.unshift(newNote);
        }
        renderInterviewSavedNotes(app);
        const box = document.getElementById('interview-saved-notes-box');
        if (box) {
            box.open = true;
            box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        showToast('✅ Apunte guardado en tu Base de Datos (tabla application_study_notes). Ya puedes consultarlo, editarlo o eliminarlo sin gastar tokens.', 'success');
    } catch (err) {
        showToast(`Error guardando apunte: ${err.message}`, 'error');
    }
}

async function handleSaveStudyPackAsNote() {
    const app = (state.applications || []).find(a => a.id === state.activeInterviewAppId);
    if (!app) return;
    const content = state.interviewStudyCache[app.id];
    if (!content) {
        showToast('Primero genera la Guía de Estudio con IA.', 'warning');
        return;
    }
    const opts = getInterviewOptions();
    await addStudyNoteToActiveOffer(`Guía de Estudio (${opts.mode}) — ${app.jobTitle}`, content, 'Guía IA');
}

async function handleSaveSimConversationAsNote() {
    const visible = (state.interviewSimHistory || []).filter(m => !m.isSystemStart);
    if (!visible.length) {
        showToast('Aún no hay mensajes en el simulador para guardar.', 'warning');
        return;
    }
    const transcript = visible.map(m => `${m.role === 'user' ? '**Tú:**' : '**Entrevistador IA:**'}\n${m.content}`).join('\n\n---\n\n');
    await addStudyNoteToActiveOffer(`Sesión de Simulación (${new Date().toLocaleDateString('es-CL')})`, transcript, 'Simulador IA');
}

async function handleAddCustomStudyNote() {
    const titleEl = document.getElementById('int-custom-note-title');
    const bodyEl = document.getElementById('int-custom-note-body');
    const title = (titleEl?.value || '').trim() || 'Apunte manual';
    const body = (bodyEl?.value || '').trim();
    if (!body) {
        showToast('Escribe el contenido del apunte antes de guardarlo.', 'warning');
        return;
    }
    await addStudyNoteToActiveOffer(title, body, 'Manual');
    if (titleEl) titleEl.value = '';
    if (bodyEl) bodyEl.value = '';
}

function updatePostChecklistBadgeOnly() {
    const count = ['post-chk-1', 'post-chk-2', 'post-chk-3', 'post-chk-4']
        .filter(id => Boolean(document.getElementById(id)?.checked)).length;
    const badge = document.getElementById('post-checklist-badge');
    if (badge) badge.textContent = `${count}/4`;
}

function hydratePostInterviewChecklist(app) {
    const p = app?.postInterviewChecklist || {};
    const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = Boolean(val); };
    setChk('post-chk-1', p.chk1);
    setChk('post-chk-2', p.chk2);
    setChk('post-chk-3', p.chk3);
    setChk('post-chk-4', p.chk4);
    const notesEl = document.getElementById('post-chk-notes');
    if (notesEl) notesEl.value = p.notes || '';
    updatePostChecklistBadgeOnly();
}

async function handleSavePostInterviewChecklist() {
    const app = (state.applications || []).find(a => a.id === state.activeInterviewAppId);
    if (!app) return;
    const postInterviewChecklist = {
        chk1: Boolean(document.getElementById('post-chk-1')?.checked),
        chk2: Boolean(document.getElementById('post-chk-2')?.checked),
        chk3: Boolean(document.getElementById('post-chk-3')?.checked),
        chk4: Boolean(document.getElementById('post-chk-4')?.checked),
        notes: (document.getElementById('post-chk-notes')?.value || '').trim(),
        updatedAt: new Date().toISOString()
    };
    try {
        app.postInterviewChecklist = postInterviewChecklist;
        if (!app.isLocalDemo) {
            await storageService.updateApplicationFields(app.id, { postInterviewChecklist });
        }
        updatePostChecklistBadgeOnly();
        showToast('✅ Checklist Post-Entrevista guardado en tu ficha.', 'success');
    } catch (err) {
        showToast(`Error guardando checklist: ${err.message}`, 'error');
    }
}

async function handleGenerateStudyPack() {
    const app = state.applications.find(a => a.id === state.activeInterviewAppId);
    if (!app) return;
    if (!state.aiSettings?.apiKey) {
        showToast('Configura tu API Key en "Acceso e IA" para generar tu guía de estudio con IA.', 'warning');
        switchTab('settings');
        return;
    }

    const packBox = document.getElementById('interview-study-pack-box');
    const packContent = document.getElementById('interview-study-pack-content');
    const savePackBtn = document.getElementById('btn-save-study-pack-as-note');
    if (packBox) {
        packBox.classList.remove('hidden');
        packBox.open = true;
        packBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (packContent) {
        packContent.innerHTML = '<div class="flex items-center gap-3 py-6 text-indigo-600 dark:text-indigo-400 font-bold"><i class="fa-solid fa-spinner fa-spin text-lg"></i><span>Generando tu Guía de Estudio, Preguntas Probables y Mini Prueba Técnica completa con IA...</span></div>';
    }

    const btn = document.getElementById('btn-generate-study-pack');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Preparando guía y prueba técnica con IA...';

    try {
        const res = await generateInterviewStudyPackAI(app, state.profile, getInterviewOptions(), state.aiSettings);
        if (res.resolvedModel && res.resolvedModel !== state.aiSettings.model) {
            state.aiSettings.model = res.resolvedModel;
            document.getElementById('ai-model').value = res.resolvedModel;
            storageService.saveAISettings(state.aiSettings).catch(() => {});
        }
        state.interviewStudyCache[app.id] = res.content;
        packContent.innerHTML = formatCoachMessageHtml(res.content);
        packBox.classList.remove('hidden');
        packBox.open = true;
        savePackBtn?.classList.remove('hidden');
        showToast('¡Guía de estudio, preguntas probables y mini prueba técnica completas!', 'success');
    } catch (err) {
        console.error(err);
        if (packContent) {
            packContent.innerHTML = `<p class="text-xs font-bold text-rose-600 dark:text-rose-400">No se pudo generar la guía: ${escapeHtml(err.message)}</p>`;
        }
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
    }
}

async function handleStartInterviewSim() {
    const app = state.applications.find(a => a.id === state.activeInterviewAppId);
    if (!app) return;
    if (!state.aiSettings?.apiKey) {
        showToast('Configura tu API Key en "Acceso e IA" para iniciar el simulador de entrevistas con IA.', 'warning');
        switchTab('settings');
        return;
    }

    const simDetails = document.getElementById('interview-sim-details');
    if (simDetails) {
        simDetails.open = true;
        simDetails.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    const opts = getInterviewOptions();
    state.interviewSimHistory = [];
    const opener = opts.mode === 'prueba_tecnica'
        ? `Hola, estoy lista para iniciar la práctica de prueba técnica (${opts.modality}) para el cargo de ${app.jobTitle}. Hazme la primera pregunta o ejercicio.`
        : `Hola, estoy lista para comenzar la simulación de entrevista (${opts.modality}) para el cargo de ${app.jobTitle}. Salúdame brevemente como entrevistador/a y hazme la primera pregunta.`;

    await handleSendInterviewSimReply(opener, true);
}

async function handleSendInterviewSimReply(rawText, isAutoStart = false) {
    const app = state.applications.find(a => a.id === state.activeInterviewAppId);
    if (!app) return;
    if (!state.aiSettings?.apiKey) {
        showToast('Configura tu API Key en "Acceso e IA" para usar el simulador IA.', 'warning');
        switchTab('settings');
        return;
    }

    const msg = String(rawText || '').trim();
    if (!msg) return;

    state.interviewSimHistory.push({ role: 'user', content: msg, isSystemStart: isAutoStart });
    renderInterviewSimMessages();

    const btn = document.getElementById('btn-interview-sim-send');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Evaluando...';

    try {
        const res = await runInterviewSimulatorTurnAI(state.interviewSimHistory, app, state.profile, getInterviewOptions(), state.aiSettings);
        if (res.resolvedModel && res.resolvedModel !== state.aiSettings.model) {
            state.aiSettings.model = res.resolvedModel;
            document.getElementById('ai-model').value = res.resolvedModel;
            storageService.saveAISettings(state.aiSettings).catch(() => {});
        }
        state.interviewSimHistory.push({ role: 'assistant', content: res.reply });
        renderInterviewSimMessages();
    } catch (err) {
        console.error(err);
        state.interviewSimHistory.pop();
        renderInterviewSimMessages();
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
    }
}

function renderInterviewSimMessages() {
    const box = document.getElementById('interview-sim-messages');
    if (!box) return;
    const visible = state.interviewSimHistory.filter(m => !m.isSystemStart);
    if (!visible.length) {
        box.innerHTML = `
            <p class="text-xs text-slate-500 dark:text-slate-400 italic">
                Presiona <strong>"Iniciar Simulación 1 a 1"</strong> arriba para que el entrevistador IA te dé la bienvenida y te haga la primera pregunta adaptada a esta oferta.
            </p>
        `;
        return;
    }
    box.innerHTML = visible.map((m, idx) => {
        const isUser = m.role === 'user';
        return `
            <div class="flex ${isUser ? 'justify-end' : 'justify-start'}">
                <div class="max-w-[90%] px-4 py-3 rounded-2xl leading-relaxed ${
                    isUser
                        ? 'bg-indigo-600 text-white rounded-br-sm'
                        : 'bg-white dark:bg-slate-900 border border-purple-500/25 text-slate-800 dark:text-slate-200 rounded-bl-sm shadow-sm'
                }">
                    <div class="flex items-center justify-between gap-3 mb-1">
                        <p class="text-[10px] font-mono font-bold uppercase ${isUser ? 'text-indigo-200' : 'text-purple-600 dark:text-purple-400'}">
                            ${isUser ? 'Tu respuesta' : '🎙️ Entrevistador / Evaluador IA'}
                        </p>
                        ${!isUser ? `<button type="button" data-pin-sim-msg="${idx}" class="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300" title="Guardar solo este fragmento en Mis Apuntes en BD">📌 Guardar en Apuntes</button>` : ''}
                    </div>
                    <div>${formatCoachMessageHtml(m.content)}</div>
                </div>
            </div>
        `;
    }).join('');
    box.querySelectorAll('[data-pin-sim-msg]').forEach(btn => {
        btn.addEventListener('click', () => {
            const m = visible[Number(btn.getAttribute('data-pin-sim-msg'))];
            if (m?.content) {
                addStudyNoteToActiveOffer(`Fragmento Simulador IA (${new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })})`, m.content, 'Fragmento IA');
            }
        });
    });
    box.scrollTop = box.scrollHeight;
}

async function loadApplicationIntoGenerator(rawApp, enableExtras = false) {
    const app = await ensureAppHydrated(rawApp);
    if (!app) return;
    document.getElementById('editing-app-id').value = app.id;
    document.getElementById('offer-company').value = app.company || '';
    document.getElementById('offer-title').value = app.jobTitle || '';
    document.getElementById('offer-url').value = app.offerUrl || '';
    document.getElementById('offer-text').value = app.offerText || '';
    document.getElementById('offer-notes').value = app.notes || '';
    document.getElementById('offer-status').value = app.status || 'Postulada';

    // Restaurar Carta de Presentación y Mensajes guardados si existen (o activarlos si pidió crearlos)
    const covEl = document.getElementById('cover-letter-output');
    const lnEl = document.getElementById('outreach-linkedin-output');
    const emEl = document.getElementById('outreach-email-output');
    const covChk = document.getElementById('opt-enable-cover-letter');
    const msgChk = document.getElementById('opt-enable-outreach-msg');
    if (covEl) covEl.value = app.coverLetter || '';
    if (lnEl) lnEl.value = app.linkedinMessage || '';
    if (emEl) emEl.value = app.emailMessage || '';
    if (covChk) covChk.checked = Boolean(enableExtras || app.coverLetter);
    if (msgChk) msgChk.checked = Boolean(enableExtras || app.linkedinMessage || app.emailMessage);
    toggleOptionalPostulationTools();

    const compactMode = document.getElementById('opt-compact').checked;
    state.currentAnalysis = analyzeOfferForRecommendations(
        state.profile,
        {
            company: app.company || '',
            jobTitle: app.jobTitle || '',
            offerUrl: app.offerUrl || '',
            offerText: app.offerText || app.jobTitle || 'Postulación'
        },
        { compactMode }
    );

    if (app.cvSnapshot) {
        const snap = structuredClone(app.cvSnapshot);
        // Sincronizar checks del panel de recomendaciones con lo guardado en el snapshot
        const savedSkillIds = new Set((snap.skillCategories || []).filter(c => c.included !== false).map(c => c.id));
        const savedExpIds = new Set((snap.experiences || []).filter(e => e.included !== false).map(e => e.id));
        const savedProjIds = new Set((snap.projects || []).filter(p => p.included !== false).map(p => p.id));

        const extraCat = (snap.skillCategories || []).find(c => c.id === 'extra_confirmed');
        state.extraConfirmedSkills = extraCat?.skills ? [...extraCat.skills] : [];

        state.currentAnalysis.skillCategories.forEach(c => { c.included = savedSkillIds.has(c.id); });
        state.currentAnalysis.experiences.forEach(e => { e.included = savedExpIds.has(e.id); });
        state.currentAnalysis.projects.forEach(p => { p.included = savedProjIds.has(p.id); });

        state.currentCV = snap;
        state.currentDiagnostics = evaluateGeneratedCV(state.currentCV, state.currentAnalysis);
        state.grammarHighlightEnabled = false;
        state.activeGrammarIssueId = null;

        updateEditingModeBanner(app);
        document.getElementById('empty-generator-state')?.classList.add('hidden');
        document.getElementById('quick-edit-drawer')?.classList.remove('hidden');
        document.getElementById('generated-cv-stage')?.classList.remove('hidden');
    if (window.innerWidth < 768) {
        switchMobileGenPane('preview');
        setTimeout(() => {
            document.getElementById('generated-cv-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
    }
        document.getElementById('grammar-assistant-panel')?.classList.add('hidden');
        document.getElementById('edit-cv-headline').value = state.currentCV.headline || '';
        document.getElementById('edit-cv-summary').value = state.currentCV.summary || '';

        const subtitleEl = document.getElementById('rec-offer-subtitle');
        if (subtitleEl) {
            subtitleEl.textContent = `Editando "${app.jobTitle}" en ${app.company}. Tus selecciones previas están cargadas: cambia cualquier casilla y el CV y su % se actualizan en vivo.`;
        }

        renderRecommendationPanels();
        renderCurrentCV();
        renderDiagnostics();
    } else {
        updateEditingModeBanner(app);
        document.getElementById('empty-generator-state')?.classList.add('hidden');
        document.getElementById('quick-edit-drawer')?.classList.remove('hidden');
        document.getElementById('generated-cv-stage')?.classList.add('hidden');
        renderRecommendationPanels();
        renderDiagnosticsPending('Oferta cargada. Marca tus opciones y presiona "2. Generar Currículum".');
    }

    switchTab('generator');
    if (enableExtras) {
        const extrasTarget = document.getElementById('opt-enable-cover-letter') || document.getElementById('cover-letter-panel');
        if (extrasTarget) {
            setTimeout(() => extrasTarget.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
        }
        showToast(`Oferta "${app.jobTitle}" lista para redactar Carta de Presentación y Mensajes (LinkedIn/Correo). Luego presiona "Actualizar en Historial".`, 'info');
    } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        showToast(`Editando "${app.jobTitle}" (${app.company}). Puedes modificar las opciones de "Decide qué incluir" en vivo.`, 'info');
    }
}

function exportHistoryCSV() {
    if (!state.applications.length) {
        showToast('No hay postulaciones para exportar.', 'warning');
        return;
    }
    const headers = ['Fecha', 'Empresa', 'Cargo', 'Estado', 'ATS_Score', 'URL', 'Notas'];
    const esc = (v = '') => `"${String(v).replace(/"/g, '""')}"`;
    const rows = state.applications.map(a => [
        formatDate(a.createdAt),
        a.company,
        a.jobTitle,
        a.status,
        `${a.atsScore || 0}%`,
        a.offerUrl || '',
        a.notes || ''
    ].map(esc).join(','));

    const csv = '\ufeff' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Historial_Postulaciones_Tiare_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Historial exportado a CSV.', 'success');
}

// ==================== MASTER PROFILE EDITOR & PUBLIC PORTFOLIO PUBLISH ====================

let localTiareSeedModule = null;
let jsonManuallyEdited = false;

function syncJsonEditorFromState() {
    const structuredPart = {
        portfolioHeroBio: state.profile.portfolioHeroBio || '',
        portfolioStats: state.profile.portfolioStats || [],
        skillCategories: state.profile.skillCategories || [],
        techStackCards: state.profile.techStackCards || [],
        experiences: state.profile.experiences || [],
        projects: state.profile.projects || [],
        education: state.profile.education || [],
        certifications: state.profile.certifications || [],
        languages: state.profile.languages || []
    };
    const jsonEl = document.getElementById('prof-json-editor');
    if (jsonEl) jsonEl.value = JSON.stringify(structuredPart, null, 2);
}

function updateGlobalConnectionAlerts() {
    const isConnectedDb = state.user?.mode === 'firebase';
    document.getElementById('global-no-db-alert')?.classList.toggle('hidden', isConnectedDb);
    document.getElementById('local-no-db-backup-alert')?.classList.toggle('hidden', isConnectedDb);
    const hasAI = Boolean(state.aiSettings?.apiKey && state.aiSettings.apiKey.trim());
    document.getElementById('global-no-ai-alert')?.classList.toggle('hidden', hasAI || state.aiAlertDismissed);
    refreshOnboardingChecklist();
}

function openDataUrlInNewTabApp(dataUrl) {
    if (!dataUrl) return;
    try {
        const [meta, b64] = dataUrl.split(',');
        const mime = (meta.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
        const bytes = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
        window.open(dataUrl, '_blank', 'noopener');
    }
}

async function fetchLocalAssetAsDataUrl(relativePath) {
    try {
        const res = await fetch(relativePath, { cache: 'no-store' });
        if (!res.ok) return '';
        const blob = await res.blob();
        return await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('No se pudo leer archivo local'));
            reader.readAsDataURL(blob);
        });
    } catch {
        return '';
    }
}

function renderPublicMediaStatus() {
    const previewImg = document.getElementById('prof-photo-preview');
    const photoStatus = document.getElementById('prof-photo-status');
    const rmPhotoBtn = document.getElementById('btn-remove-photo');
    const photoSrc = state.publicMedia.photoDataUrl || (document.getElementById('prof-photo')?.value || '').trim();

    if (photoSrc) {
        if (previewImg) {
            previewImg.src = photoSrc.startsWith('assets/') ? `../${photoSrc}` : photoSrc;
            previewImg.classList.remove('hidden');
        }
        if (photoStatus) {
            photoStatus.innerHTML = state.publicMedia.photoDataUrl
                ? `<span class="text-emerald-600 dark:text-emerald-400 font-bold">✓ Foto guardada en BD (${escapeHtml(state.publicMedia.photoFileName || 'imagen')})</span>`
                : 'Usando URL/ruta externa indicada abajo.';
        }
        rmPhotoBtn?.classList.remove('hidden');
    } else {
        previewImg?.classList.add('hidden');
        if (photoStatus) photoStatus.textContent = 'Sin foto cargada (la columna de foto se omitirá en tu página pública).';
        rmPhotoBtn?.classList.add('hidden');
    }

    const cvStatus = document.getElementById('prof-cv-pdf-status');
    const viewCvBtn = document.getElementById('btn-view-public-cv-pdf');
    const rmCvBtn = document.getElementById('btn-remove-public-cv-pdf');
    const hasDbCv = Boolean(state.publicMedia.cvPdfDataUrl);
    if (hasDbCv) {
        if (cvStatus) cvStatus.innerHTML = `<span class="text-emerald-600 dark:text-emerald-400 font-bold">✓ PDF guardado en BD (${escapeHtml(state.publicMedia.cvPdfFileName || 'CV.pdf')})</span>`;
        viewCvBtn?.classList.remove('hidden');
        rmCvBtn?.classList.remove('hidden');
    } else {
        if (cvStatus) cvStatus.textContent = 'O pega una URL externa abajo (vacío = se omite el botón Descargar CV).';
        viewCvBtn?.classList.add('hidden');
        rmCvBtn?.classList.add('hidden');
    }
}

async function handleUploadProfilePhotoFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
        const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('Imagen no válida.'));
                img.onload = () => {
                    const maxDim = 900;
                    let { width, height } = img;
                    if (width > maxDim || height > maxDim) {
                        const r = Math.min(maxDim / width, maxDim / height);
                        width = Math.round(width * r);
                        height = Math.round(height * r);
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                    resolve(canvas.toDataURL('image/jpeg', 0.82));
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
        state.publicMedia.photoDataUrl = dataUrl;
        state.publicMedia.photoFileName = file.name;
        renderPublicMediaStatus();
        setProfileUnsavedDraft(true);
        showToast('Foto cargada en borrador. Presiona "Guardar y Publicar" para guardarla en tu BD.', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        e.target.value = '';
    }
}

async function handleUploadPublicCvPdfFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
        if (file.size > 600 * 1024) {
            throw new Error(`El PDF pesa ${Math.round(file.size / 1024)} KB (máx 600 KB para incrustar directo en Firestore). Comprímelo o usa una URL externa.`);
        }
        const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('No se pudo leer el PDF.'));
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
        });
        state.publicMedia.cvPdfDataUrl = dataUrl;
        state.publicMedia.cvPdfFileName = file.name;
        renderPublicMediaStatus();
        setProfileUnsavedDraft(true);
        showToast('CV PDF cargado en borrador. Presiona "Guardar y Publicar" para subirlo a tu BD.', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        e.target.value = '';
    }
}

async function handleCopyExternalAIPrompt() {
    const externalPrompt = `Convierte mi currículum/información profesional en un ÚNICO bloque JSON válido (sin comentarios ni texto extra, con excelente ortografía en español) usando EXACTAMENTE este esquema compatible con la Intranet CV ATS y Portfolio Dinámico. Deja vacío "" o [] cualquier sección que no aplique (se omitirá automáticamente):

{
  "personal": {
    "fullName": "Nombre Completo",
    "shortName": "Nombre Apellido",
    "brandSuffix": ".dev",
    "initials": "XX",
    "headline": "Titular profesional ATS",
    "roleSubtitle": "Cargo o especialidad",
    "availabilityBadge": "Disponible para oportunidades",
    "heroHandwriting": "",
    "contactHandwriting": "",
    "footerTagline": "Especialidad | País",
    "location": "Ciudad, País",
    "phone": "",
    "email": "",
    "linkedin": "",
    "github": "",
    "otherSocialLabel": "",
    "otherSocialUrl": "",
    "web3formsKey": ""
  },
  "summaryBase": "Resumen profesional de 3 a 4 líneas.",
  "portfolioHeroBio": "Bio cercana para portada del portfolio.",
  "portfolioStats": [
    { "value": "+2", "label": "Años de experiencia", "icon": "fa-solid fa-briefcase", "color": "blue" }
  ],
  "skillCategories": [
    { "id": "cat-1", "label": "Categoría", "skills": ["Habilidad 1", "Habilidad 2"] }
  ],
  "experiences": [
    {
      "id": "exp-1",
      "role": "Cargo",
      "company": "Empresa",
      "location": "Ciudad",
      "period": "2023 – Actualidad",
      "tags": ["Tag1", "Tag2"],
      "keywords": ["tag1", "tag2"],
      "bullets": ["Logro medible 1.", "Logro medible 2."]
    }
  ],
  "projects": [
    {
      "id": "proj-1",
      "name": "Nombre del Proyecto",
      "type": "Implementado",
      "categoryLabel": "Web / Datos / Gestión",
      "color": "indigo",
      "icon": "fa-solid fa-code",
      "tech": ["Tech 1", "Tech 2"],
      "keywords": ["tech1", "tech2"],
      "description": "Descripción concisa del proyecto e impacto."
    }
  ],
  "education": [
    { "id": "edu-1", "degree": "Título / Carrera", "institution": "Institución", "period": "2020 – 2024", "details": "" }
  ],
  "certifications": [
    { "name": "Certificación / Curso", "issuer": "Entidad", "url": "", "icon": "fa-solid fa-certificate", "color": "rose" }
  ],
  "languages": [
    { "language": "Español", "level": "Nativo" }
  ]
}

A continuación pego mis datos / currículum:
[PEGA AQUÍ TU CV O EXPERIENCIA]`;

    try {
        await navigator.clipboard.writeText(externalPrompt);
        showToast('¡Prompt + Formato JSON copiado! Pégalo en ChatGPT, Claude, Gemini o DeepSeek junto a tu CV.', 'success');
    } catch {
        const ta = document.getElementById('prof-json-editor');
        if (ta) ta.value = externalPrompt;
        showToast('Formato copiado al editor JSON.', 'info');
    }
}

async function handleImportJsonFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
        const text = await file.text();
        document.getElementById('prof-json-editor').value = text;
        handleApplyJsonToEditor();
    } catch (err) {
        showToast(`Error leyendo archivo JSON: ${err.message}`, 'error');
    } finally {
        e.target.value = '';
    }
}

function handleApplyJsonToEditor() {
    try {
        const raw = (document.getElementById('prof-json-editor')?.value || '').trim();
        const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        state.profile = {
            ...state.profile,
            ...parsed,
            personal: {
                ...(state.profile.personal || {}),
                ...(parsed.personal || {})
            }
        };
        hydrateProfileForm();
        setProfileUnsavedDraft(true);
        if (state.user?.mode !== 'firebase') {
            showToast('JSON aplicado al editor visual. ⚠️ Recuerda conectar tu Base de Datos en "Acceso e IA" para que se guarde en la nube.', 'warning');
        } else {
            showToast('¡JSON aplicado a todas las secciones visuales! Revisa y presiona "Guardar y Publicar".', 'success');
        }
    } catch (err) {
        showToast(`El JSON tiene un error de formato: ${err.message}`, 'error');
    }
}

async function checkLocalSeedAvailability() {
    const banner = document.getElementById('local-seed-banner');
    const syncBtn = document.getElementById('btn-sync-tiare-seed');
    if (!banner || !syncBtn) return;

    try {
        localTiareSeedModule = await import('./tiare-seed.local.js');
        if (localTiareSeedModule?.TIARE_MASTER_PROFILE) {
            banner.classList.remove('hidden');
            syncBtn.onclick = async () => {
                const orig = syncBtn.innerHTML;
                syncBtn.disabled = true;
                syncBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Subiendo datos + Foto + CV a Firestore...';
                try {
                    const seedData = structuredClone(localTiareSeedModule.TIARE_MASTER_PROFILE);
                    // También subir tu foto y CV PDF locales a public_portfolio/media en Firestore para no depender de Git
                    const [photoDataUrl, cvPdfDataUrl] = await Promise.all([
                        fetchLocalAssetAsDataUrl('../assets/profile.jpg'),
                        fetchLocalAssetAsDataUrl('../assets/curriculum_vitae_CV_Tiare_Perez.pdf')
                    ]);
                    if (photoDataUrl || cvPdfDataUrl) {
                        state.publicMedia = await storageService.savePublicMedia({
                            photoDataUrl: photoDataUrl || state.publicMedia.photoDataUrl,
                            photoFileName: 'profile.jpg',
                            cvPdfDataUrl: cvPdfDataUrl || state.publicMedia.cvPdfDataUrl,
                            cvPdfFileName: 'CV_Tiare_Perez_Concha.pdf'
                        });
                    }
                    state.profile = await storageService.saveProfile(seedData, { backupReason: 'Antes de migrar semilla Tiare' });
                    await storageService.publishPublicPortfolio(state.profile);
                    state.profileBackups = await storageService.listProfileBackups().catch(() => state.profileBackups);
                    setProfileUnsavedDraft(false);
                    hydrateProfileForm();
                    renderProfileBackups();
                    updateProfileDbStatus();
                    showToast('¡Listo! Perfil, Portfolio, Foto y CV PDF de Tiare guardados en Cloud Firestore (sin depender de Git).', 'success');
                } catch (err) {
                    console.error(err);
                    showToast(`Error subiendo datos: ${err.message}`, 'error');
                } finally {
                    syncBtn.disabled = false;
                    syncBtn.innerHTML = orig;
                }
            };
        }
    } catch {
        // En GitHub Pages o cuando un amigo clona el repo, este archivo no existe (ignorado por .gitignore)
        banner.classList.add('hidden');
    }
}

function hydrateProfileForm() {
    const p = state.profile.personal || {};
    const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.value = v || '';
    };
    setVal('prof-name', p.fullName);
    setVal('prof-headline', p.headline);
    setVal('prof-email', p.email);
    setVal('prof-phone', p.phone);
    setVal('prof-location', p.location);
    setVal('prof-linkedin', p.linkedin);
    setVal('prof-github', p.github);
    setVal('prof-instagram', p.instagram);
    setVal('prof-facebook', p.facebook);
    setVal('prof-tiktok', p.tiktok);
    setVal('prof-x', p.x);
    setVal('prof-youtube', p.youtube);
    setVal('prof-pinterest', p.pinterest);
    setVal('prof-whatsapp', p.whatsapp);
    setVal('prof-telegram', p.telegram);
    const waFloat = document.getElementById('prof-whatsapp-float');
    const tgFloat = document.getElementById('prof-telegram-float');
    if (waFloat) waFloat.checked = p.whatsappFloat !== false;
    if (tgFloat) tgFloat.checked = p.telegramFloat !== false;
    setVal('prof-chat-bubble-text', p.chatBubbleText || '¿Conversamos sobre una oportunidad?');
    setVal('prof-chat-greeting', p.chatGreeting || '¡Hola! Gracias por visitar mi perfil profesional. Escríbeme directo si tienes una oferta laboral, proyecto o consulta.');
    setVal('prof-chat-prefill', p.chatPrefill || 'Hola, vi tu portfolio profesional y me gustaría conversar contigo sobre una oportunidad laboral o proyecto.');
    setVal('prof-other-social-label', p.otherSocialLabel);
    setVal('prof-other-social-url', p.otherSocialUrl);
    setVal('prof-photo', p.photoUrl);
    setVal('prof-cv-pdf', p.cvPdfUrl);
    setVal('prof-availability-badge', p.availabilityBadge);
    setVal('prof-hero-handwriting', p.heroHandwriting);
    setVal('prof-contact-handwriting', p.contactHandwriting);
    setVal('prof-short-name', p.shortName);
    setVal('prof-brand-icon', p.brandIcon || p.initials);
    setVal('prof-brand-suffix', p.brandSuffix);
    setVal('prof-footer-tagline', p.footerTagline);
    setVal('prof-web3forms-key', p.web3formsKey);
    setVal('prof-summary', state.profile.summaryBase);
    setVal('prof-hero-bio', state.profile.portfolioHeroBio);

    updateChatWidgetConfigVisibility();
    renderExtraSocialsEditor();
    renderPublicMediaStatus();
    hydrateContactFormSettings();
    hydrateDesignControls();
    renderIntranetFooter();
    refreshOnboardingChecklist();

    jsonManuallyEdited = false;
    syncJsonEditorFromState();
    renderVisualProfileEditor(state.profile, () => {
        jsonManuallyEdited = false;
        syncJsonEditorFromState();
        setProfileUnsavedDraft(true);
    });
}

function updateChatWidgetConfigVisibility() {
    const wa = (document.getElementById('prof-whatsapp')?.value || '').trim();
    const tg = (document.getElementById('prof-telegram')?.value || '').trim();
    const cfg = document.getElementById('prof-chat-widget-config');
    if (cfg) cfg.classList.toggle('hidden', !wa && !tg);
}

function setProfileUnsavedDraft(isDirty, customMessage = '') {
    state.hasUnsavedDraft = Boolean(isDirty);
    const banner = document.getElementById('profile-unsaved-banner');
    const txt = document.getElementById('profile-unsaved-text');
    if (!banner) return;
    banner.classList.toggle('hidden', !state.hasUnsavedDraft);
    if (customMessage && txt) {
        txt.textContent = customMessage;
    } else if (txt) {
        txt.textContent = 'Tienes cambios sin publicar en borrador. Tus datos en Firestore y tu Portfolio Público NO cambiarán hasta que presiones "Guardar y Publicar".';
    }
}

const CUSTOM_SOCIAL_ICONS = [
    { value: '', label: '🔍 Automático' },
    { value: 'fa-solid fa-palette', label: '🎨 Diseños / Arte' },
    { value: 'fa-solid fa-compass-drafting', label: '📐 Planos / Arquitectura' },
    { value: 'fa-solid fa-folder-open', label: '📁 Portfolio / Carpeta' },
    { value: 'fa-solid fa-camera', label: '📷 Fotografía / Galería' },
    { value: 'fa-solid fa-bag-shopping', label: '🛒 Tienda / Catálogo' },
    { value: 'fa-solid fa-newspaper', label: '📄 Blog / Artículos' },
    { value: 'fa-solid fa-globe', label: '🌐 Sitio Web' },
    { value: 'fa-solid fa-link', label: '🔗 Enlace' }
];

function renderExtraSocialsEditor() {
    const container = document.getElementById('prof-extra-socials-list');
    if (!container) return;
    const list = state.profile.personal?.extraSocials || [];
    if (!list.length) {
        container.innerHTML = '<p class="text-[11px] text-slate-400 italic">Sin enlaces personalizados todavía. Usa "+ Agregar Red / Enlace Personalizado" para crear botones como "Mis Diseños", "Planos", "Blog" con ícono propio.</p>';
        return;
    }
    container.innerHTML = list.map((item, idx) => `
        <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
            <div class="grid sm:grid-cols-12 gap-2 items-center">
                <input data-extrasocial-idx="${idx}" data-field="label" value="${escapeHtml(item.label || '')}" placeholder="Ej: Mis Diseños, Planos CAD, Blog..." class="sm:col-span-3 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                <input data-extrasocial-idx="${idx}" data-field="url" value="${escapeHtml(item.url || '')}" placeholder="https://..." class="sm:col-span-5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                <select data-extrasocial-idx="${idx}" data-field="icon" class="sm:col-span-3 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                    ${CUSTOM_SOCIAL_ICONS.map(ic => `<option value="${ic.value}" ${(item.icon || '') === ic.value ? 'selected' : ''}>${ic.label}</option>`).join('')}
                </select>
                <button type="button" data-del-extrasocial="${idx}" class="sm:col-span-1 px-2 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 text-xs font-bold">✕</button>
            </div>
            <div class="flex flex-wrap items-center gap-2 text-[11px]">
                <label class="cursor-pointer px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 font-bold inline-flex items-center gap-1.5">
                    <i class="fa-solid fa-upload"></i> ${item.customIconDataUrl ? 'Cambiar ícono propio' : 'Subir ícono propio (PNG / SVG)'}
                    <input type="file" data-extrasocial-icon-file="${idx}" accept="image/png,image/svg+xml,image/webp,image/jpeg" class="hidden">
                </label>
                ${item.customIconDataUrl ? `
                    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold">
                        <img src="${escapeHtml(item.customIconDataUrl)}" alt="" class="w-3.5 h-3.5 object-contain brightness-0 invert"> Vista en botón
                    </span>
                    <button type="button" data-clear-extrasocial-icon="${idx}" class="text-rose-600 font-bold hover:underline">Quitar ícono</button>
                ` : '<span class="text-slate-400">Opcional: el ícono subido se adapta automáticamente al estilo monocromo blanco del botón.</span>'}
            </div>
        </div>
    `).join('');

    container.querySelectorAll('[data-extrasocial-idx]').forEach(el => {
        const handler = () => {
            const i = Number(el.dataset.extrasocialIdx);
            state.profile.personal.extraSocials[i][el.dataset.field] = el.value;
            setProfileUnsavedDraft(true);
            syncJsonEditorFromState();
        };
        el.addEventListener('input', handler);
        el.addEventListener('change', handler);
    });
    container.querySelectorAll('[data-extrasocial-icon-file]').forEach(input => {
        input.addEventListener('change', async () => {
            const i = Number(input.dataset.extrasocialIconFile);
            const file = input.files?.[0];
            if (!file) return;
            if (file.size > 150 * 1024) {
                showToast('El ícono debe pesar menos de 150 KB (usa un PNG o SVG pequeño).', 'warning');
                input.value = '';
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                state.profile.personal.extraSocials[i].customIconDataUrl = reader.result;
                renderExtraSocialsEditor();
                setProfileUnsavedDraft(true);
                syncJsonEditorFromState();
                showToast('✅ Ícono personalizado cargado.', 'success');
            };
            reader.readAsDataURL(file);
            input.value = '';
        });
    });
    container.querySelectorAll('[data-clear-extrasocial-icon]').forEach(btn => {
        btn.addEventListener('click', () => {
            const i = Number(btn.dataset.clearExtrasocialIcon);
            delete state.profile.personal.extraSocials[i].customIconDataUrl;
            renderExtraSocialsEditor();
            setProfileUnsavedDraft(true);
            syncJsonEditorFromState();
        });
    });
    container.querySelectorAll('[data-del-extrasocial]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.profile.personal.extraSocials.splice(Number(btn.dataset.delExtrasocial), 1);
            renderExtraSocialsEditor();
            setProfileUnsavedDraft(true);
            syncJsonEditorFromState();
        });
    });
}

function renderProfileBackups() {
    const listEl = document.getElementById('profile-backups-list');
    const countEl = document.getElementById('nav-count-backups');
    const backups = state.profileBackups || [];
    if (countEl) countEl.textContent = String(backups.length);
    if (!listEl) return;

    if (!backups.length) {
        listEl.innerHTML = '<p class="text-[10px] text-slate-500 italic">Aún no hay respaldos previos. Se creará uno cada vez que presiones "Guardar y Publicar".</p>';
        return;
    }

    listEl.innerHTML = backups.map((bk, idx) => {
        const dt = bk.savedAt
            ? new Date(bk.savedAt).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
            : '';
        return `
            <div class="p-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-400/30 hover:border-amber-500 transition-colors space-y-1">
                <div class="flex items-center justify-between gap-1">
                    <span class="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300">#${idx + 1} · ${escapeHtml(dt)}</span>
                    <button type="button" data-load-backup="${escapeHtml(bk.id)}" class="px-2 py-0.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-extrabold" title="Carga este respaldo en el editor para revisarlo o publicarlo sin crear otro respaldo">
                        Cargar en editor
                    </button>
                </div>
                <p class="text-[10px] text-slate-600 dark:text-slate-400 truncate" title="${escapeHtml(bk.summaryLabel || '')}">${escapeHtml(bk.summaryLabel || bk.reason || 'Versión guardada')}</p>
            </div>
        `;
    }).join('');

    // Al hacer clic en un respaldo, carga esos datos en "Mis Datos y Portfolio" como borrador
    // sin sobrescribir la BD todavía ni crear un rollback innecesario.
    listEl.querySelectorAll('[data-load-backup]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-load-backup');
            const idx = backups.findIndex(b => b.id === id);
            const target = backups[idx];
            if (!target?.profile) return;
            state.profile = structuredClone(target.profile);
            hydrateProfileForm();
            setProfileUnsavedDraft(
                true,
                `📂 Respaldo #${idx + 1} cargado en pantalla (sin modificar BD todavía). Puedes usar "Previsualizar Portfolio" o presionar "Publicar sin nuevo respaldo".`
            );
            showToast(`Respaldo #${idx + 1} cargado en el editor. Presiona "Previsualizar Portfolio" o "Publicar sin nuevo respaldo".`, 'info');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });
}

async function handleAIFillProfile() {
    const rawText = document.getElementById('ai-onboarding-text')?.value.trim() || '';
    if (!rawText) {
        showToast('Pega primero tu currículum o escribe tu experiencia y habilidades.', 'warning');
        return;
    }
    if (!state.aiSettings.apiKey) {
        showToast('Configura primero tu API Key (Gemini gratis / OpenAI / DeepSeek) en "Acceso e IA".', 'warning');
        switchTab('settings');
        return;
    }

    const btn = document.getElementById('btn-ai-fill-profile');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Extrayendo datos con IA...';

    try {
        const res = await buildProfileFromFreeTextWithAI(rawText, state.aiSettings);
        if (res.resolvedModel && res.resolvedModel !== state.aiSettings.model) {
            state.aiSettings.model = res.resolvedModel;
            document.getElementById('ai-model').value = res.resolvedModel;
            storageService.saveAISettings(state.aiSettings).catch(() => {});
        }
        const merged = {
            ...structuredClone(DEFAULT_PROFILE_DATA),
            ...res.profile,
            personal: {
                ...structuredClone(DEFAULT_PROFILE_DATA.personal),
                ...(res.profile.personal || {})
            }
        };
        state.profile = await storageService.saveProfile(merged, { backupReason: 'Antes de rellenar con IA' });
        await storageService.publishPublicPortfolio(state.profile);
        state.profileBackups = await storageService.listProfileBackups().catch(() => state.profileBackups);
        setProfileUnsavedDraft(false);
        hydrateProfileForm();
        renderProfileBackups();
        updateProfileDbStatus();
        showToast('¡Perfil y Portfolio actualizados con IA (con ortografía corregida) y respaldo guardado!', 'success');
    } catch (err) {
        console.error(err);
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
    }
}

function collectProfileFromForm() {
    let structuredOverride = {};
    if (jsonManuallyEdited) {
        const jsonRaw = document.getElementById('prof-json-editor').value;
        structuredOverride = JSON.parse(jsonRaw);
    }
    const val = (id) => document.getElementById(id)?.value.trim() || '';
    const fullName = val('prof-name');
    const shortName = val('prof-short-name') || fullName.split(/\s+/).slice(0, 2).join(' ');
    const brandIcon = val('prof-brand-icon');
    const headline = val('prof-headline');
    const heroBioVal = document.getElementById('prof-hero-bio')?.value.trim() ?? (state.profile.portfolioHeroBio || '');
    const autoInitials = shortName.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'CV';

    return {
        ...state.profile,
        personal: {
            ...(state.profile.personal || {}),
            fullName,
            shortName,
            initials: brandIcon || autoInitials,
            brandIcon,
            headline,
            roleSubtitle: headline || state.profile.personal?.roleSubtitle || '',
            email: val('prof-email'),
            phone: val('prof-phone'),
            location: val('prof-location'),
            linkedin: val('prof-linkedin'),
            github: val('prof-github'),
            instagram: val('prof-instagram'),
            facebook: val('prof-facebook'),
            tiktok: val('prof-tiktok'),
            x: val('prof-x'),
            youtube: val('prof-youtube'),
            pinterest: val('prof-pinterest'),
            whatsapp: val('prof-whatsapp'),
            whatsappFloat: document.getElementById('prof-whatsapp-float') ? Boolean(document.getElementById('prof-whatsapp-float').checked) : true,
            telegram: val('prof-telegram'),
            telegramFloat: document.getElementById('prof-telegram-float') ? Boolean(document.getElementById('prof-telegram-float').checked) : true,
            chatBubbleText: val('prof-chat-bubble-text'),
            chatGreeting: val('prof-chat-greeting'),
            chatPrefill: val('prof-chat-prefill'),
            otherSocialLabel: val('prof-other-social-label'),
            otherSocialUrl: val('prof-other-social-url'),
            extraSocials: (state.profile.personal?.extraSocials || []).filter(s => (s.url || '').trim()),
            photoUrl: val('prof-photo'),
            cvPdfUrl: val('prof-cv-pdf'),
            availabilityBadge: val('prof-availability-badge'),
            heroHandwriting: val('prof-hero-handwriting'),
            contactHandwriting: val('prof-contact-handwriting'),
            brandSuffix: val('prof-brand-suffix'),
            footerTagline: val('prof-footer-tagline'),
            web3formsKey: val('prof-web3forms-key'),
            contactFormEndpoint: state.profile.personal?.contactFormEndpoint || ''
        },
        summaryBase: val('prof-summary'),
        portfolioHeroBio: heroBioVal,
        ...structuredOverride
    };
}

function handlePreviewPortfolioDraft() {
    try {
        const draftProfile = collectProfileFromForm();
        localStorage.setItem('tiare_intranet_draft_preview_v1', JSON.stringify(draftProfile));
        localStorage.setItem('tiare_intranet_draft_preview_media_v1', JSON.stringify(state.publicMedia || {}));
        window.open('../index.html?preview=1', '_blank', 'noopener');
        showToast('👁️ Abriendo vista previa de tu borrador (no se modificó la BD ni se creó respaldo).', 'info');
    } catch (err) {
        showToast(`Error generando vista previa: ${err.message}`, 'error');
    }
}

async function handleSaveProfile(createBackup = true) {
    try {
        state.profile = collectProfileFromForm();

        state.profile = await storageService.saveProfile(state.profile, {
            createBackup: Boolean(createBackup),
            backupReason: createBackup ? 'Respaldo automático antes de publicar' : ''
        });
        await storageService.publishPublicPortfolio(state.profile);
        await storageService.savePublicMedia(state.publicMedia);
        state.profileBackups = await storageService.listProfileBackups().catch(() => state.profileBackups);
        setProfileUnsavedDraft(false);
        hydrateProfileForm();
        renderProfileBackups();
        updateProfileDbStatus();
        if (state.currentAnalysis) handleAnalyzeOffer();
        if (state.user?.mode !== 'firebase') {
            showToast('⚠️ Guardado SOLO en este navegador (sin BD conectada). Conecta tu propia BD en "Acceso e IA" para guardarlo en la nube.', 'warning');
        } else if (createBackup) {
            showToast('✅ Datos guardados en Firestore, publicados en tu Portfolio y nuevo respaldo (Rollback) creado.', 'success');
        } else {
            showToast('✅ Datos publicados en Firestore y en tu Portfolio (sin generar un nuevo respaldo).', 'success');
        }
    } catch (err) {
        showToast(`Error guardando perfil (revisa el JSON si editaste Modo Avanzado): ${err.message}`, 'error');
    }
}

function updateProfileDbStatus() {
    const txt = document.getElementById('profile-db-status-text');
    if (!txt) return;
    const isFb = state.user?.mode === 'firebase';
    const updated = state.profile?.updatedAt ? formatDate(state.profile.updatedAt) : '';
    txt.textContent = isFb
        ? `Cloud Firestore (${FIREBASE_CONFIG.projectId})${updated ? ` · ${updated}` : ''}`
        : 'Modo Local (navegador)';
}

// ==================== CARGA DE ARCHIVO CV (PDF / DOCX / TXT / JSON) ====================

async function extractTextFromPdfFile(file) {
    if (!window.pdfjsLib) {
        throw new Error('La librería PDF.js aún está cargando. Espera 2 segundos y vuelve a intentar.');
    }
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const lineText = content.items.map(it => it.str).join(' ');
        pages.push(lineText);
    }
    return pages.join('\n\n').trim();
}

async function handleUploadCVFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const statusEl = document.getElementById('cv-upload-status');
    const textarea = document.getElementById('ai-onboarding-text');
    const nameLower = file.name.toLowerCase();

    if (statusEl) statusEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-purple-500 mr-1"></i> Leyendo <strong>${escapeHtml(file.name)}</strong>...`;

    try {
        let extracted = '';
        if (nameLower.endsWith('.pdf')) {
            extracted = await extractTextFromPdfFile(file);
        } else if (nameLower.endsWith('.docx')) {
            if (!window.mammoth) throw new Error('El lector de Word (.docx) aún está cargando. Intenta nuevamente.');
            const ab = await file.arrayBuffer();
            const res = await window.mammoth.extractRawText({ arrayBuffer: ab });
            extracted = (res.value || '').trim();
        } else if (nameLower.endsWith('.json')) {
            const text = await file.text();
            try {
                const parsed = JSON.parse(text);
                if (parsed.personal && (parsed.experiences || parsed.projects || parsed.skillCategories)) {
                    state.profile = { ...structuredClone(DEFAULT_PROFILE_DATA), ...parsed };
                    hydrateProfileForm();
                    if (statusEl) statusEl.innerHTML = `<span class="text-emerald-600 dark:text-emerald-400 font-bold">✓ Respaldo JSON cargado (${escapeHtml(file.name)}). Presiona "Guardar y Publicar" para subirlo a Firestore.</span>`;
                    showToast('Respaldo JSON importado en el editor visual.', 'success');
                    return;
                }
            } catch {}
            extracted = text.trim();
        } else {
            extracted = (await file.text()).trim();
        }

        if (!extracted || extracted.length < 25) {
            throw new Error('No se pudo extraer texto legible del archivo (si es un PDF escaneado como imagen, pega el texto manualmente).');
        }

        textarea.value = extracted;
        if (statusEl) {
            statusEl.innerHTML = `<span class="text-emerald-600 dark:text-emerald-400 font-bold">✓ Archivo "${escapeHtml(file.name)}" leído (${extracted.length} caracteres).</span> Ahora haz clic en <strong>Rellenar Perfil y Portfolio con IA</strong>.`;
        }
        showToast(`CV "${file.name}" leído con éxito. Ahora presiona "Rellenar Perfil y Portfolio con IA".`, 'success');
    } catch (err) {
        console.error(err);
        if (statusEl) statusEl.innerHTML = `<span class="text-rose-600 dark:text-rose-400 font-bold">✕ ${escapeHtml(err.message)}</span>`;
        showToast(err.message, 'error');
    } finally {
        e.target.value = '';
    }
}

// ==================== PREGUNTAS GUIADAS + MINI TEST DE PERFIL PROFESIONAL ====================

const PERSONALITY_ARCHETYPES = {
    analitico: {
        title: 'Perfil Analítico-Estratégico & Calidad',
        badge: 'Foco en Datos, Procesos y Calidad',
        summary: 'Destacas por estructurar problemas complejos, detectar causa raíz, ordenar procesos, cuidar la calidad/seguridad y tomar decisiones respaldadas en métricas (KPI/SLA).',
        softSkills: ['Pensamiento Analítico', 'Resolución de Problemas Complejos', 'Atención al Detalle', 'Documentación Técnica', 'Orientación a Calidad y Mejora Continua'],
        interviewTip: 'En entrevistas, respalda tus respuestas con el método STAR (Situación → Tarea → Acción → Resultado medible).'
    },
    constructor: {
        title: 'Perfil Constructor Resolutivo & Técnico',
        badge: 'Foco en Ejecución, Producto y Tecnología',
        summary: 'Te mueves con agilidad de la idea al código funcionando, aprendes nuevas herramientas rápido y aportas soluciones concretas frente a desafíos técnicos reales.',
        softSkills: ['Aprendizaje Autónomo Acelerado', 'Resolución Práctica de Incidencias', 'Adaptabilidad Tecnológica', 'Orientación a Resultados', 'Proactividad'],
        interviewTip: 'En entrevistas, lleva 2 proyectos concretos para explicar qué decisión técnica tomaste y por qué.'
    },
    coordinador: {
        title: 'Perfil Coordinador & Puente entre Negocio y Tecnología',
        badge: 'Foco en Equipos, Clientes y Gestión',
        summary: 'Traduce necesidades de usuarios/clientes en prioridades claras, mantienes al equipo alineado, comunicas con claridad y cuidas el cumplimiento de plazos y compromisos.',
        softSkills: ['Comunicación Efectiva', 'Trabajo Colaborativo Multidisciplinario', 'Gestión de Prioridades y Tiempos', 'Empatía con el Usuario/Cliente', 'Liderazgo Facilitador'],
        interviewTip: 'En entrevistas, destaca cómo coordinaste a distintas áreas o personas para sacar adelante un entregable a tiempo.'
    },
    creativo: {
        title: 'Perfil Innovador de Producto & Experiencia',
        badge: 'Foco en Mejora UX, Creatividad y Valor',
        summary: 'Encuentras formas frescas y prácticas de mejorar flujos, interfaces y soluciones, conectando tecnología con una experiencia simple y útil para las personas.',
        softSkills: ['Pensamiento Crítico e Innovación', 'Enfoque Centrado en el Usuario', 'Creatividad Aplicada', 'Mejora Continua de Procesos', 'Comunicación Visual'],
        interviewTip: 'En entrevistas, muestra ejemplos de cómo simplificaste un flujo o hiciste más fácil el trabajo de otros.'
    }
};

let lastTestResult = null;

function computePersonalityProfile() {
    const votes = { analitico: 0, constructor: 0, coordinador: 0, creativo: 0 };
    ['test-q1', 'test-q2', 'test-q3', 'test-q4'].forEach(id => {
        const val = document.getElementById(id)?.value;
        if (val && val in votes) votes[val] += 1;
    });
    const sorted = Object.entries(votes).sort((a, b) => b[1] - a[1]);
    const primaryKey = sorted[0][0];
    const secondaryKey = sorted[1][1] > 0 ? sorted[1][0] : null;
    const primary = PERSONALITY_ARCHETYPES[primaryKey];
    const secondary = secondaryKey ? PERSONALITY_ARCHETYPES[secondaryKey] : null;
    const mergedSkills = [...new Set([
        ...primary.softSkills,
        ...(secondary ? secondary.softSkills.slice(0, 2) : [])
    ])];
    return { primaryKey, primary, secondary, mergedSkills };
}

function handleRunPersonalityTest() {
    const res = computePersonalityProfile();
    lastTestResult = res;
    const box = document.getElementById('personality-test-result');
    const applyBtn = document.getElementById('btn-apply-softskills-local');
    if (!box) return;

    box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
                <span class="px-2.5 py-0.5 rounded-full bg-fuchsia-600 text-white text-[11px] font-bold">${escapeHtml(res.primary.badge)}</span>
                <h5 class="text-base font-extrabold text-slate-900 dark:text-white mt-1">${escapeHtml(res.primary.title)}${res.secondary ? ` + matiz ${escapeHtml(res.secondary.title.replace('Perfil ', ''))}` : ''}</h5>
            </div>
        </div>
        <p class="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">${escapeHtml(res.primary.summary)}</p>
        <div class="space-y-1">
            <p class="text-xs font-bold text-slate-800 dark:text-slate-100">Competencias blandas detectadas para tu CV:</p>
            <div class="flex flex-wrap gap-1.5">
                ${res.mergedSkills.map(s => `<span class="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-fuchsia-400/40 text-fuchsia-700 dark:text-fuchsia-300 text-xs font-bold">${escapeHtml(s)}</span>`).join('')}
            </div>
        </div>
        <p class="text-xs text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 rounded-xl px-3 py-2">
            <i class="fa-solid fa-star mr-1"></i><strong>Tip para entrevistas:</strong> ${escapeHtml(res.primary.interviewTip)}
        </p>
    `;
    box.classList.remove('hidden');
    applyBtn?.classList.remove('hidden');
    showToast('Resultado del test calculado. Puedes añadir tus fortalezas a Habilidades o combinarlas con la IA.', 'success');
}

function handleApplySoftSkillsLocal() {
    const res = lastTestResult || computePersonalityProfile();
    state.profile.skillCategories = state.profile.skillCategories || [];
    const existing = state.profile.skillCategories.find(c =>
        c.id === 'cat-soft-skills' || /blandas|transversales|estilo profesional/i.test(c.label || '')
    );
    if (existing) {
        existing.skills = [...new Set([...(existing.skills || []), ...res.mergedSkills])];
    } else {
        state.profile.skillCategories.push({
            id: 'cat-soft-skills',
            label: 'Competencias Blandas & Estilo Profesional',
            skills: res.mergedSkills
        });
    }
    hydrateProfileForm();
    setProfileUnsavedDraft(true);
    const skillsSec = document.getElementById('sec-skills');
    if (skillsSec) skillsSec.open = true;
    showToast('Fortalezas blandas añadidas al borrador de Habilidades. Presiona "Guardar y Publicar" para aplicar.', 'success');
}

function cleanFastSpanishInput(text = '') {
    const fixes = [
        [/\btambien\b/gi, 'también'],
        [/\bademas\b/gi, 'además'],
        [/\bmas\b/gi, 'más'],
        [/\bprogramacion\b/gi, 'programación'],
        [/\binformacion\b/gi, 'información'],
        [/\bautomatizacion\b/gi, 'automatización'],
        [/\badministracion\b/gi, 'administración'],
        [/\bgestion\b/gi, 'gestión'],
        [/\bcomunicacion\b/gi, 'comunicación'],
        [/\borganizacion\b/gi, 'organización'],
        [/\bresolucion\b/gi, 'resolución'],
        [/\banalisis\b/gi, 'análisis'],
        [/\btecnico\b/gi, 'técnico'],
        [/\btecnica\b/gi, 'técnica'],
        [/\btecnologias\b/gi, 'tecnologías'],
        [/\btecnologia\b/gi, 'tecnología'],
        [/\bcurriculum\b/gi, 'currículum'],
        [/\bingles\b/gi, 'inglés'],
        [/\bespanol\b/gi, 'español'],
        [/\blider\b/gi, 'líder'],
        [/\brapido\b/gi, 'rápido'],
        [/\bfacil\b/gi, 'fácil'],
        [/\bdificil\b/gi, 'difícil'],
        [/\blogre\b/gi, 'logré'],
        [/\bdesarrolle\b/gi, 'desarrollé'],
        [/\bimplemente\b/gi, 'implementé'],
        [/\bdisene\b/gi, 'diseñé'],
        [/\bmejore\b/gi, 'mejoré'],
        [/\bautomatice\b/gi, 'automaticé'],
        [/\bcoordine\b/gi, 'coordiné'],
        [/\bcapacite\b/gi, 'capacité']
    ];
    let out = String(text || '').replace(/\s+/g, ' ').trim();
    fixes.forEach(([rx, rep]) => { out = out.replace(rx, rep); });
    return out;
}

async function handleSendDiscoveryToAI() {
    if (!state.aiSettings.apiKey) {
        showToast('Configura primero tu API Key (Gemini gratis / OpenAI / DeepSeek) en "Acceso e IA".', 'warning');
        switchTab('settings');
        return;
    }
    const qProblem = cleanFastSpanishInput(document.getElementById('disc-q-problem')?.value || '');
    const qTools = cleanFastSpanishInput(document.getElementById('disc-q-tools')?.value || '');
    const qLead = cleanFastSpanishInput(document.getElementById('disc-q-leadership')?.value || '');
    const qGoal = cleanFastSpanishInput(document.getElementById('disc-q-goal')?.value || '');
    const testRes = lastTestResult || computePersonalityProfile();

    if (!qProblem && !qTools && !qLead && !qGoal) {
        showToast('Responde al menos una de las preguntas de arriba antes de enviar a la IA.', 'warning');
        return;
    }

    const combinedText = `
INSTRUCCIÓN IMPORTANTE: Corrige cualquier falta de ortografía, tildes o redacción rápida del usuario antes de incorporar estos hallazgos al perfil. Conserva TODOS los datos reales actuales del perfil y solo agrega/enriquece con lo nuevo.

PERFIL ACTUAL DEL CANDIDATO:
${JSON.stringify({
    personal: state.profile.personal,
    summaryBase: state.profile.summaryBase,
    experiences: state.profile.experiences,
    projects: state.profile.projects,
    skillCategories: state.profile.skillCategories,
    education: state.profile.education,
    certifications: state.profile.certifications,
    languages: state.profile.languages
})}

NUEVOS LOGROS Y DATOS RECORDADOS POR EL CANDIDATO (REVISAR Y CORREGIR ORTOGRAFÍA):
- Problemas resueltos / mejoras logradas: ${qProblem || 'No indicado'}
- Herramientas cotidianas que usa: ${qTools || 'No indicado'}
- Liderazgo, proyectos propios o voluntariados: ${qLead || 'No indicado'}
- Cargos o industrias objetivo: ${qGoal || 'No indicado'}
- Resultado Mini Test de Estilo Profesional: ${testRes.primary.title} (${testRes.mergedSkills.join(', ')})
`.trim();

    document.getElementById('ai-onboarding-text').value = combinedText;
    await handleAIFillProfile();
}

// ==================== COACH DE CARRERA CONVERSACIONAL (SOLO IA) ====================

function formatCoachMessageHtml(text = '') {
    return escapeHtml(text)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\n/g, '<br>');
}

function renderCoachChat() {
    const box = document.getElementById('coach-chat-messages');
    const applyBtn = document.getElementById('btn-apply-coach-to-profile');
    if (!box) return;

    if (!state.coachChatHistory.length) {
        box.innerHTML = `
            <p class="text-xs text-slate-500 dark:text-slate-400 italic">
                Elige una sugerencia arriba o cuéntale al Coach IA sobre tus intereses, el trabajo que esperas obtener, tu expectativa de sueldo o cosas que haces en tu día a día. La IA corrige automáticamente tu ortografía si decides llevar los hallazgos al CV.
            </p>
        `;
        applyBtn?.classList.add('hidden');
        return;
    }

    box.innerHTML = state.coachChatHistory.map(m => {
        const isUser = m.role === 'user';
        return `
            <div class="flex ${isUser ? 'justify-end' : 'justify-start'}">
                <div class="max-w-[88%] px-3.5 py-2.5 rounded-2xl leading-relaxed ${
                    isUser
                        ? 'bg-purple-600 text-white rounded-br-sm'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-bl-sm'
                }">
                    <p class="text-[10px] font-mono font-bold uppercase mb-1 ${isUser ? 'text-purple-200' : 'text-purple-600 dark:text-purple-400'}">
                        ${isUser ? 'Tú' : 'Coach IA'}
                    </p>
                    <div>${formatCoachMessageHtml(m.content)}</div>
                </div>
            </div>
        `;
    }).join('');
    box.scrollTop = box.scrollHeight;
    applyBtn?.classList.toggle('hidden', state.coachChatHistory.length < 2);
}

async function handleSendCoachMessage(rawMessage) {
    if (!state.aiSettings.apiKey) {
        showToast('El Coach conversacional requiere tu API Key en "Acceso e IA" (el Mini Test de arriba sí es 100% gratis sin IA).', 'warning');
        switchTab('settings');
        return;
    }

    const userMsg = String(rawMessage || '').trim();
    if (!userMsg) return;

    state.coachChatHistory.push({ role: 'user', content: userMsg });
    renderCoachChat();

    const btn = document.getElementById('btn-coach-send');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Pensando...';

    try {
        const res = await chatWithCareerCoachAI(state.coachChatHistory, state.profile, state.aiSettings);
        if (res.resolvedModel && res.resolvedModel !== state.aiSettings.model) {
            state.aiSettings.model = res.resolvedModel;
            document.getElementById('ai-model').value = res.resolvedModel;
            storageService.saveAISettings(state.aiSettings).catch(() => {});
        }
        state.coachChatHistory.push({ role: 'assistant', content: res.reply });
        renderCoachChat();
    } catch (err) {
        console.error(err);
        state.coachChatHistory.pop();
        renderCoachChat();
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
    }
}

async function handleApplyCoachChatToProfile() {
    if (!state.coachChatHistory.length) return;
    const chatTranscript = state.coachChatHistory
        .map(m => `${m.role === 'user' ? 'CANDIDATO' : 'COACH IA'}: ${cleanFastSpanishInput(m.content)}`)
        .join('\n\n');

    const combinedText = `
INSTRUCCIÓN IMPORTANTE: Extrae únicamente las habilidades, logros, herramientas o enfoques REALES confirmados por el candidato durante esta conversación. Corrige TODA la ortografía, tildes y puntuación. Conserva intactos todos los datos reales existentes del perfil y solo enriquece lo nuevo.

PERFIL ACTUAL:
${JSON.stringify({
    personal: state.profile.personal,
    summaryBase: state.profile.summaryBase,
    experiences: state.profile.experiences,
    projects: state.profile.projects,
    skillCategories: state.profile.skillCategories,
    education: state.profile.education,
    certifications: state.profile.certifications,
    languages: state.profile.languages
})}

CONVERSACIÓN CON EL COACH IA:
${chatTranscript}
`.trim();

    document.getElementById('ai-onboarding-text').value = combinedText;
    await handleAIFillProfile();
}

// ==================== CONFIGURADOR VISUAL DE BASE DE DATOS (FIREBASE / SUPABASE / LOCAL) ====================

function hydrateDbConfigForm() {
    const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.value = v || '';
    };
    // Si alguien clonó el repositorio sin configurar su propia BD, NO pre-rellenar con los datos de Tiare
    const showCurrentConfig = !storageService.isClonedInstance || HAS_CUSTOM_FIREBASE_OVERRIDE;
    setVal('db-fb-projectId', showCurrentConfig ? FIREBASE_CONFIG.projectId : '');
    setVal('db-fb-apiKey', showCurrentConfig ? FIREBASE_CONFIG.apiKey : '');
    setVal('db-fb-authDomain', showCurrentConfig ? FIREBASE_CONFIG.authDomain : '');
    setVal('db-fb-storageBucket', showCurrentConfig ? FIREBASE_CONFIG.storageBucket : '');
    setVal('db-fb-messagingSenderId', showCurrentConfig ? FIREBASE_CONFIG.messagingSenderId : '');
    setVal('db-fb-appId', showCurrentConfig ? FIREBASE_CONFIG.appId : '');
    setVal('db-fb-adminEmail', showCurrentConfig ? (PRIMARY_ADMIN_EMAILS[0] || '') : '');

    document.getElementById('btn-reset-fb-override')?.classList.toggle('hidden', !HAS_CUSTOM_FIREBASE_OVERRIDE);
}

function readDbFirebaseForm() {
    const cfg = {
        apiKey: document.getElementById('db-fb-apiKey')?.value.trim() || '',
        authDomain: document.getElementById('db-fb-authDomain')?.value.trim() || '',
        projectId: document.getElementById('db-fb-projectId')?.value.trim() || '',
        storageBucket: document.getElementById('db-fb-storageBucket')?.value.trim() || '',
        messagingSenderId: document.getElementById('db-fb-messagingSenderId')?.value.trim() || '',
        appId: document.getElementById('db-fb-appId')?.value.trim() || ''
    };
    const adminEmail = document.getElementById('db-fb-adminEmail')?.value.trim().toLowerCase() || '';
    if (!cfg.projectId || !cfg.apiKey || !cfg.authDomain || !adminEmail) {
        throw new Error('Completa Project ID, API Key, Auth Domain y tu correo Google Administrador.');
    }
    return { cfg, adminEmail };
}

function handleDownloadFirebaseConfigFile() {
    try {
        const { cfg, adminEmail } = readDbFirebaseForm();
        const fileContent = `// Generado desde la Intranet CV ATS — Reemplaza intranet/js/firebase-config.js
export const CUSTOM_FIREBASE_STORAGE_KEY = 'cv_intranet_custom_firebase_v1';

export const PRIMARY_ADMIN_EMAILS = [
    '${adminEmail}'
];

export const PRIMARY_ADMIN_EMAIL = PRIMARY_ADMIN_EMAILS[0];

export const HAS_CUSTOM_FIREBASE_OVERRIDE = false;

export const FIREBASE_CONFIG = ${JSON.stringify(cfg, null, 4)};

export function saveCustomFirebaseOverride(firebaseConfig, adminEmails = []) {
    localStorage.setItem(CUSTOM_FIREBASE_STORAGE_KEY, JSON.stringify({ firebaseConfig, adminEmails }));
}

export function clearCustomFirebaseOverride() {
    localStorage.removeItem(CUSTOM_FIREBASE_STORAGE_KEY);
}

export function isFirebaseConfigured() {
    return Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId && FIREBASE_CONFIG.authDomain);
}
`;
        const blob = new Blob([fileContent], { type: 'application/javascript;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'firebase-config.js';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('firebase-config.js descargado. Reemplázalo en intranet/js/firebase-config.js.', 'success');
    } catch (err) {
        showToast(err.message, 'warning');
    }
}

function handleApplyFirebaseOverride() {
    try {
        const { cfg, adminEmail } = readDbFirebaseForm();
        saveCustomFirebaseOverride(cfg, [adminEmail]);
        showToast(`Conectando con tu proyecto Firebase "${cfg.projectId}"...`, 'success');
        setTimeout(() => window.location.reload(), 700);
    } catch (err) {
        showToast(err.message, 'warning');
    }
}

async function handleCopyFirestoreRules() {
    const adminEmail = (document.getElementById('db-fb-adminEmail')?.value || '').trim().toLowerCase() || 'tu.correo@gmail.com';
    const rulesText = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isPrimaryAdmin() {
      return request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.email.lower() in ['${adminEmail}'];
    }
    function isAuthorizedUser() {
      return isPrimaryAdmin() || (
        request.auth != null
        && request.auth.token.email_verified == true
        && exists(/databases/$(database)/documents/authorized_emails/$(request.auth.token.email.lower()))
      );
    }
    match /authorized_emails/{emailDoc} {
      allow read: if request.auth != null && request.auth.token.email_verified == true && (isPrimaryAdmin() || request.auth.token.email.lower() == emailDoc);
      allow write: if isPrimaryAdmin();
    }
    match /application_statuses/{statusId} { allow read, write: if isAuthorizedUser(); }
    match /applications/{appId} { allow read, write: if isAuthorizedUser(); }
    match /application_offers/{appId} { allow read, write: if isAuthorizedUser(); }
    match /application_documents/{appId} { allow read, write: if isAuthorizedUser(); }
    match /application_interviews/{appId} { allow read, write: if isAuthorizedUser(); }
    match /application_study_notes/{noteId} { allow read, write: if isAuthorizedUser(); }
    match /profile/{docId} { allow read, write: if isAuthorizedUser(); }
    match /profile_sections/{sectionId} { allow read, write: if isAuthorizedUser(); }
    match /profile_backups/{backupId} { allow read, write: if isAuthorizedUser(); }
    match /settings/{docId} { allow read, write: if isAuthorizedUser(); }
    match /public_portfolio/{docId} { allow read: if true; allow write: if isAuthorizedUser(); }
    match /public_attachments/{attId} { allow read: if true; allow write: if isAuthorizedUser(); }
  }
}`;
    try {
        await navigator.clipboard.writeText(rulesText);
        showToast(`✅ Reglas de seguridad (firestore.rules) copiadas con "${adminEmail}". Pégalas en Firebase Console → Firestore → Reglas y haz clic en Publicar.`, 'success');
    } catch {
        showToast('No se pudo copiar automáticamente; abre intranet/firestore.rules.', 'warning');
    }
}

function hydrateContactFormSettings() {
    const p = state.profile.personal || {};
    const web3 = (p.web3formsKey || '').trim();
    const formspree = (p.contactFormEndpoint || '').trim();
    const wEl = document.getElementById('settings-web3forms-key');
    const fEl = document.getElementById('settings-formspree-url');
    if (wEl) wEl.value = web3;
    if (fEl) fEl.value = formspree;

    const isConfigured = Boolean(web3 || formspree);
    document.getElementById('contact-form-missing-alert')?.classList.toggle('hidden', isConfigured);

    const badge = document.getElementById('contact-form-status-badge');
    if (badge) {
        if (web3) {
            badge.textContent = '✓ Activo con Web3Forms';
            badge.className = 'text-xs font-mono font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
        } else if (formspree) {
            badge.textContent = '✓ Activo con Formspree / Custom';
            badge.className = 'text-xs font-mono font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
        } else {
            badge.textContent = '⚠️ Sin configurar (No recibe mensajes)';
            badge.className = 'text-xs font-mono font-bold px-3 py-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300';
        }
    }
}

async function handleSaveContactFormSettings() {
    const web3 = (document.getElementById('settings-web3forms-key')?.value || '').trim();
    const formspree = (document.getElementById('settings-formspree-url')?.value || '').trim();

    state.profile.personal = state.profile.personal || {};
    state.profile.personal.web3formsKey = web3;
    state.profile.personal.contactFormEndpoint = formspree;

    const profWeb3 = document.getElementById('prof-web3forms-key');
    if (profWeb3) profWeb3.value = web3;

    try {
        state.profile = await storageService.saveProfile(state.profile, { createBackup: false });
        await storageService.publishPublicPortfolio(state.profile);
        hydrateContactFormSettings();
        refreshOnboardingChecklist();
        if (web3 || formspree) {
            showToast('✅ Formulario "Enviar mensaje directo" guardado y activado en tu Portfolio Público.', 'success');
        } else {
            showToast('⚠️ Claves borradas: el formulario de mensaje directo permanecerá oculto hasta que configures Web3Forms o Formspree.', 'warning');
        }
    } catch (err) {
        showToast(`Error guardando configuración de contacto: ${err.message}`, 'error');
    }
}

async function handleTestContactForm() {
    const web3 = (document.getElementById('settings-web3forms-key')?.value || '').trim();
    const formspree = (document.getElementById('settings-formspree-url')?.value || '').trim();
    const resultBox = document.getElementById('contact-form-test-result');
    const btn = document.getElementById('btn-test-contact-form');

    if (!web3 && !formspree) {
        if (resultBox) {
            resultBox.className = 'p-3 rounded-xl text-xs font-bold bg-amber-500/15 border border-amber-500/40 text-amber-900 dark:text-amber-200';
            resultBox.textContent = '⚠️ Primero pega tu clave de Web3Forms o tu URL de Formspree arriba antes de enviar la prueba.';
            resultBox.classList.remove('hidden');
        }
        showToast('Ingresa tu clave de Web3Forms o URL de Formspree primero.', 'warning');
        return;
    }

    const originalHtml = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Enviando correo de prueba...';
    }
    if (resultBox) resultBox.classList.add('hidden');

    const senderEmail = state.profile?.personal?.email || state.user?.email || 'prueba@portfolio.local';
    const ownerName = state.profile?.personal?.fullName || 'Tu Portfolio';

    try {
        let res;
        if (web3) {
            const fd = new FormData();
            fd.append('access_key', web3);
            fd.append('subject', `Prueba exitosa — Formulario de Contacto (${ownerName})`);
            fd.append('name', 'Prueba desde Intranet CV');
            fd.append('email', senderEmail);
            fd.append('message', `¡Hola! Este es un correo de prueba automático enviado desde tu Intranet (${new Date().toLocaleString('es-CL')}). Tu formulario "Enviar mensaje directo" está funcionando correctamente.`);
            res = await fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd });
        } else {
            res = await fetch(formspree, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    name: 'Prueba desde Intranet CV',
                    email: senderEmail,
                    message: `¡Hola! Correo de prueba automático desde tu Intranet (${new Date().toLocaleString('es-CL')}).`
                })
            });
        }

        const data = await res.json().catch(() => ({}));
        const ok = res.ok && (web3 ? data.success !== false : true);
        if (!ok) {
            throw new Error(data.message || data.error || `HTTP ${res.status}`);
        }

        if (resultBox) {
            resultBox.className = 'p-3 rounded-xl text-xs font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-900 dark:text-emerald-200';
            resultBox.textContent = '✅ ¡Correo de prueba enviado! Revisa tu bandeja de entrada (o Spam) en unos 10 segundos para confirmar que llegó.';
            resultBox.classList.remove('hidden');
        }
        showToast('✅ Correo de prueba enviado. Revisa tu bandeja de entrada.', 'success');
    } catch (err) {
        if (resultBox) {
            resultBox.className = 'p-3 rounded-xl text-xs font-bold bg-rose-500/15 border border-rose-500/40 text-rose-900 dark:text-rose-200';
            resultBox.textContent = `❌ No se pudo enviar la prueba: ${err.message}. Verifica que tu clave o URL no tenga espacios ni errores.`;
            resultBox.classList.remove('hidden');
        }
        showToast(`Error al enviar correo de prueba: ${err.message}`, 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
        }
    }
}

function createLocalDemoApplication() {
    return {
        id: '__local_demo_offer__',
        isLocalDemo: true,
        jobTitle: 'Cargo Ejemplo — Oferta de Demostración',
        company: 'Empresa Ejemplo S.A.',
        companyFolio: 'EJEMPLO-01',
        offerUrl: 'https://ejemplo-oferta.local/postulacion-demo',
        status: 'Simular entrevista',
        atsScore: 86,
        trackLabel: 'Ejemplo interactivo',
        createdAt: new Date().toISOString(),
        notes: 'Nota ejemplo: Modalidad híbrida · Esta ficha vive solo en tu navegador (NO en la BD) para que veas cómo funcionan Historial y Entrevista y Entrenamiento. Puedes eliminarla cuando quieras.',
        matchedKeywords: ['Gestión de Proyectos', 'Comunicación', 'Análisis de Datos', 'Trabajo en Equipo'],
        offerText: `OFERTA LABORAL DE EJEMPLO (SOLO LOCAL — NO GUARDADA EN BASE DE DATOS)\n\nEmpresa: Empresa Ejemplo S.A.\nCargo: Cargo Ejemplo — Analista / Especialista\nModalidad: Híbrida / Flexible\n\nDescripción de ejemplo:\nBuscamos a un/a profesional con foco en resultados, comunicación clara, resolución de problemas y trabajo colaborativo para liderar proyectos y mejoras continuas.\n\nRequisitos de ejemplo:\n• Experiencia o proyectos demostrables en el área.\n• Capacidad de análisis, documentación y coordinación con equipos.\n• Proactividad y ganas de aprender nuevas herramientas.\n\nEsta oferta existe solo en local para nuevos usuarios que clonen el repositorio; puedes cambiarle el estado, probarla en "Entrevista y Entrenamiento" o eliminarla con el botón Eliminar.`
    };
}

function withLocalDemoApplicationIfEmpty(apps) {
    const list = Array.isArray(apps) ? apps : [];
    if (list.length > 0) return list;
    if (localStorage.getItem('tiare_intranet_demo_offer_dismissed') === '1') return list;
    return [createLocalDemoApplication()];
}

async function handleExportFullBackup() {
    try {
        const rawApps = (state.applications || []).filter(a => !a.isLocalDemo);
        const realApplications = await Promise.all(rawApps.map(a => ensureAppHydrated(a)));
        const bundle = {
            schemaVersion: 'full-backup-v2',
            exportedAt: new Date().toISOString(),
            profile: state.profile,
            publicMedia: state.publicMedia || {},
            applications: realApplications,
            aiSettings: {
                provider: state.aiSettings?.provider || 'gemini',
                model: state.aiSettings?.model || 'gemini-3.5-flash-lite',
                customBaseUrl: state.aiSettings?.customBaseUrl || '',
                apiKey: state.aiSettings?.apiKey || ''
            }
        };
        const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `respaldo-completo-intranet-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        localStorage.setItem('tiare_intranet_last_json_backup', new Date().toISOString());
        refreshOnboardingChecklist();
        showToast('✅ Respaldo completo (.json) descargado (Perfil + Historial + Diseño + Configuración). Guárdalo en un lugar privado.', 'success');
    } catch (err) {
        showToast(`Error exportando respaldo: ${err.message}`, 'error');
    }
}

async function handleImportFullBackup(file) {
    try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!data || typeof data !== 'object' || (!data.profile && !Array.isArray(data.applications))) {
            throw new Error('El archivo no corresponde a un Respaldo Completo válido.');
        }

        const countApps = Array.isArray(data.applications) ? data.applications.length : 0;
        if (!confirm(`¿Restaurar este respaldo completo?\n\n• Perfil y Diseño: ${data.profile?.personal?.fullName || 'Sí'}\n• Postulaciones en Historial: ${countApps}\n• Configuración de IA y Contacto: ${data.aiSettings ? 'Sí' : 'No'}\n\nEsto actualizará los datos actuales.`)) {
            return;
        }

        if (data.profile) {
            state.profile = await storageService.saveProfile(data.profile, { createBackup: true, backupReason: 'Respaldo previo a importar JSON completo' });
            await storageService.publishPublicPortfolio(state.profile);
        }
        if (data.publicMedia && typeof data.publicMedia === 'object') {
            state.publicMedia = data.publicMedia;
            await storageService.savePublicMedia(state.publicMedia);
        }
        if (Array.isArray(data.applications) && data.applications.length) {
            for (const item of data.applications) {
                if (item?.isLocalDemo) continue;
                try {
                    await storageService.saveApplication(item);
                } catch {}
            }
            state.applications = await storageService.listApplications();
        }
        if (data.aiSettings && typeof data.aiSettings === 'object') {
            state.aiSettings = { ...(state.aiSettings || {}), ...data.aiSettings };
            await storageService.saveAISettings(state.aiSettings);
            hydrateAISettingsForm();
        }

        localStorage.setItem('tiare_intranet_last_json_backup', new Date().toISOString());
        hydrateProfileForm();
        renderHistory();
        renderInterviewTab();
        updateGlobalConnectionAlerts();
        showToast(`✅ Respaldo completo restaurado correctamente (${countApps} postulaciones + perfil + diseño + configuración).`, 'success');
    } catch (err) {
        showToast(`Error importando respaldo: ${err.message}`, 'error');
    }
}

async function handleCopyExternalAiHelpPrompt(context = 'publish') {
    const prompt = context === 'database'
        ? `Hola, estoy usando una plantilla web estática de Portfolio + Intranet Privada de CV ATS (HTML + JavaScript puro). No soy programador/a y necesito ayuda paso a paso con palabras simples.\n\nTengo 3 opciones de Base de Datos y quiero que me guíes paso a paso según la que yo elija:\n1. Firebase (Gratis Plan Spark): activar Google Authentication + Cloud Firestore + pegar firestore.rules + pegar las 6 claves en firebase-config.js.\n2. Supabase (Gratis SQL): crear las tablas y adaptar storage-service.js.\n3. Modo Local (Sin BD): usar solo el navegador + exportar respaldo completo (.json).\n\nPregúntame primero cuál opción prefiero o qué duda puntual tengo, y guíame clic por clic.`
        : `Hola, tengo una página web estática (HTML, CSS y JS) de mi Portfolio Profesional + Intranet privada de CV ATS en una carpeta de mi computador. No sé programar y quiero subirla a internet.\n\nPor favor guíame paso a paso con palabras súper simples según dónde prefiera publicarla:\n- Opción A: GitHub Pages gratis (sin usar terminal, solo desde el navegador con Fork o subiendo archivos, o con dominio propio).\n- Opción B: Netlify Drop / Vercel / Cloudflare Pages gratis (arrastrando mi carpeta).\n- Opción C: WordPress o mi propio Hosting / cPanel.\n\nPregúntame primero qué opción quiero usar (y si ya tengo dominio propio o quiero uno gratis) y explícame paso a paso sin tecnicismos.`;

    try {
        await navigator.clipboard.writeText(prompt);
        showToast('✅ Texto de ayuda copiado. Pégalo en ChatGPT, Gemini o Claude y te guiará paso a paso.', 'success');
    } catch {
        showToast('No se pudo copiar automáticamente al portapapeles.', 'warning');
    }
}

function openPublishGuideModal() {
    const modal = document.getElementById('publish-guide-modal');
    const cb = document.getElementById('chk-publish-done-checkbox');
    if (cb) cb.checked = localStorage.getItem('tiare_intranet_step5_published') === '1';
    modal?.classList.remove('hidden');
}

function closePublishGuideModal() {
    document.getElementById('publish-guide-modal')?.classList.add('hidden');
}

function refreshOnboardingChecklist() {
    const host = (window.location.hostname || '').toLowerCase();
    const isDeployed = Boolean(host && host !== 'localhost' && host !== '127.0.0.1');
    const hasFirebase = state.user?.mode === 'firebase';
    const hasJsonBackup = Boolean(localStorage.getItem('tiare_intranet_last_json_backup'));

    const steps = [
        {
            id: 'chk-step-1',
            num: '1',
            done: hasFirebase || hasJsonBackup,
            sub: hasFirebase ? 'Conectado a Firebase ✔' : (hasJsonBackup ? 'Modo local + Respaldo JSON ✔' : 'Conecta Firebase o exporta JSON')
        },
        {
            id: 'chk-step-2',
            num: '2',
            done: Boolean((state.profile?.personal?.web3formsKey || '').trim() || (state.profile?.personal?.contactFormEndpoint || '').trim()),
            sub: Boolean((state.profile?.personal?.web3formsKey || '').trim() || (state.profile?.personal?.contactFormEndpoint || '').trim()) ? 'Formulario conectado ✔' : 'Recibe mensajes del portfolio'
        },
        {
            id: 'chk-step-3',
            num: '3',
            done: Boolean((state.aiSettings?.apiKey || '').trim()),
            sub: Boolean((state.aiSettings?.apiKey || '').trim()) ? `IA activa (${state.aiSettings?.provider || 'IA'}) ✔` : 'Gemini, OpenAI o DeepSeek'
        },
        {
            id: 'chk-step-4',
            num: '4',
            done: Boolean((state.profile?.personal?.fullName || '').trim()),
            sub: Boolean((state.profile?.personal?.fullName || '').trim()) ? 'Datos cargados ✔' : 'Llena tu perfil y diseño'
        },
        {
            id: 'chk-step-5',
            num: '5',
            done: isDeployed || localStorage.getItem('tiare_intranet_step5_published') === '1',
            sub: isDeployed ? `Publicado en ${host} ✔` : (localStorage.getItem('tiare_intranet_step5_published') === '1' ? 'Paso completado ✔' : 'GitHub Pages, Netlify, WP o dominio')
        }
    ];

    let doneCount = 0;
    steps.forEach(s => {
        if (s.done) doneCount++;
        const el = document.getElementById(s.id);
        if (!el) return;
        const icon = el.querySelector('.chk-icon');
        const sub = el.querySelector('.chk-sub');
        if (sub) sub.textContent = s.sub;
        if (s.done) {
            el.className = 'text-left p-3 rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/[0.08] hover:border-emerald-500 transition-all flex items-start gap-2.5';
            if (icon) {
                icon.className = 'chk-icon w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[11px] font-bold flex-shrink-0 mt-0.5';
                icon.innerHTML = '<i class="fa-solid fa-check"></i>';
            }
        } else {
            el.className = 'text-left p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-blue-400 transition-all flex items-start gap-2.5';
            if (icon) {
                icon.className = 'chk-icon w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center text-[11px] font-bold flex-shrink-0 mt-0.5';
                icon.textContent = s.num;
            }
        }
    });

    const pct = Math.round((doneCount / steps.length) * 100);
    const badge = document.getElementById('checklist-progress-badge');
    const bar = document.getElementById('checklist-progress-bar');
    const hdrProg = document.getElementById('header-checklist-progress');
    const secBanner = document.getElementById('checklist-all-done-security-banner');
    if (badge) badge.textContent = `${doneCount}/${steps.length} completados`;
    if (bar) bar.style.width = `${pct}%`;
    if (hdrProg) hdrProg.textContent = `${doneCount}/${steps.length}`;
    if (secBanner) {
        const showSecNotice = doneCount >= steps.length;
        secBanner.classList.toggle('hidden', !showSecNotice);
    }

    // Si ya completó por primera vez los pasos 1 a 4 (hasta Datos y Diseño), queda oculto por defecto (escritorio y móvil)
    // salvo que el usuario presione manualmente la píldora superior para consultarlo en esta sesión.
    const coreStepsDone = steps.slice(0, 4).every(s => s.done);
    const hiddenByUser = localStorage.getItem('tiare_intranet_checklist_hidden') === '1';
    const shouldHide = hiddenByUser || (coreStepsDone && !state.checklistManualOpen);
    const wrap = document.getElementById('onboarding-checklist-bar');
    const pill = document.getElementById('btn-show-checklist-pill');
    if (wrap) wrap.classList.toggle('hidden', shouldHide);
    if (pill) {
        pill.classList.toggle('hidden', !shouldHide);
        pill.classList.toggle('inline-flex', shouldHide);
    }
}

function renderIntranetFooter() {
    const p = state.profile?.personal || {};
    const fullName = (p.fullName || '').trim();
    const shortName = (p.shortName || fullName.split(/\s+/).slice(0, 2).join(' ') || 'Tu Portfolio').trim();
    const initials = (p.brandIcon || p.initials || shortName.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'CV');
    const suffix = p.brandSuffix !== undefined ? p.brandSuffix : '.dev';

    const initEl = document.getElementById('intra-footer-initials');
    const hdrInitEl = document.getElementById('intra-header-initials');
    const brandEl = document.getElementById('intra-footer-brand');
    const tagEl = document.getElementById('intra-footer-tagline');
    const copyEl = document.getElementById('intra-footer-copyright');
    const creditEl = document.getElementById('intra-footer-credit');

    if (initEl) initEl.textContent = initials;
    if (hdrInitEl) hdrInitEl.textContent = initials;
    if (brandEl) brandEl.textContent = `${shortName}${suffix}`;
    if (tagEl) tagEl.textContent = p.footerTagline ? `| ${p.footerTagline}` : '| Intranet Privada CV ATS';
    if (copyEl) copyEl.textContent = `© ${new Date().getFullYear()} ${fullName || shortName}. Todos los derechos reservados.`;

    const hostNow = (window.location.hostname || '').toLowerCase();
    const isTiareOwnSite = hostNow === 'tiareperezconcha.github.io' || /tiare\s+p[eé]rez/i.test(fullName);
    if (creditEl) creditEl.classList.toggle('hidden', isTiareOwnSite);

    applyIntranetAccentBrand(state.profile?.design?.accent || 'blue');
}

let intranetRainbowRafId = null;
function syncIntranetRainbowClock(enable) {
    if (intranetRainbowRafId) {
        cancelAnimationFrame(intranetRainbowRafId);
        intranetRainbowRafId = null;
    }
    if (!enable) return;
    const startMs = performance.now();
    const tick = (now) => {
        const hue = (220 + ((now - startMs) / 1000) * 22) % 360;
        document.documentElement.style.setProperty('--rb-hue', hue.toFixed(1));
        intranetRainbowRafId = requestAnimationFrame(tick);
    };
    intranetRainbowRafId = requestAnimationFrame(tick);
}

function applyIntranetAccentBrand(accent = 'blue') {
    const pal = DESIGN_PALETTES[accent] || DESIGN_PALETTES.blue;
    const isRainbow = Boolean(pal.isRainbow);
    const hdr = document.getElementById('intra-header-initials');
    const ftr = document.getElementById('intra-footer-initials');
    [hdr, ftr].forEach(el => {
        if (!el) return;
        el.classList.toggle('rainbow-live-sweep', isRainbow);
        if (!isRainbow) {
            el.style.background = accent === 'blue' ? '' : pal.grad;
        } else {
            el.style.background = '';
        }
    });
    const needsClock = isRainbow || state.designDraft?.accent === 'rainbow' || state.profile?.design?.accent === 'rainbow';
    syncIntranetRainbowClock(needsClock);
}

// ==================== PESTAÑA DISEÑO & PREVISUALIZADOR EN VIVO ====================

const DESIGN_PALETTES = {
    blue:    { primary: '#2563EB', grad: 'linear-gradient(90deg,#1d4ed8,#4338ca)', border: '#C7D2FE', darkBorder: 'rgba(96,165,250,0.4)', pillBg: 'rgba(37,99,235,0.12)' },
    emerald: { primary: '#059669', grad: 'linear-gradient(90deg,#059669,#0d9488)', border: '#A7F3D0', darkBorder: 'rgba(52,211,153,0.4)', pillBg: 'rgba(5,150,105,0.12)' },
    violet:  { primary: '#7C3AED', grad: 'linear-gradient(90deg,#7c3aed,#9333ea)', border: '#DDD6FE', darkBorder: 'rgba(192,132,252,0.4)', pillBg: 'rgba(124,58,237,0.12)' },
    rose:    { primary: '#E11D48', grad: 'linear-gradient(90deg,#e11d48,#ec4899)', border: '#FECDD3', darkBorder: 'rgba(251,113,133,0.4)', pillBg: 'rgba(225,29,72,0.12)' },
    amber:   { primary: '#D97706', grad: 'linear-gradient(90deg,#d97706,#ea580c)', border: '#FDE68A', darkBorder: 'rgba(251,191,36,0.4)', pillBg: 'rgba(217,119,6,0.12)' },
    cyan:    { primary: '#0891B2', grad: 'linear-gradient(90deg,#0891b2,#0284c7)', border: '#A5F3FC', darkBorder: 'rgba(34,211,238,0.4)', pillBg: 'rgba(8,145,178,0.12)' },
    indigo:  { primary: '#4338CA', grad: 'linear-gradient(90deg,#4338ca,#6366f1)', border: '#C7D2FE', darkBorder: 'rgba(129,140,248,0.4)', pillBg: 'rgba(67,56,202,0.12)' },
    teal:    { primary: '#0F766E', grad: 'linear-gradient(90deg,#0f766e,#0d9488)', border: '#99F6E4', darkBorder: 'rgba(45,212,191,0.4)', pillBg: 'rgba(15,118,110,0.12)' },
    red:     { primary: '#DC2626', grad: 'linear-gradient(90deg,#dc2626,#e11d48)', border: '#FECACA', darkBorder: 'rgba(248,113,113,0.4)', pillBg: 'rgba(220,38,38,0.12)' },
    slate:   { primary: '#334155', grad: 'linear-gradient(90deg,#334155,#475569)', border: '#CBD5E1', darkBorder: 'rgba(148,163,184,0.4)', pillBg: 'rgba(51,65,85,0.12)' },
    rainbow: { primary: '#7C3AED', grad: 'linear-gradient(120deg,#2563EB,#0891B2,#059669,#D97706,#DC2626,#E11D48,#7C3AED,#2563EB)', border: '#C084FC', darkBorder: '#C084FC', pillBg: 'rgba(124,58,237,0.14)', isRainbow: true }
};

function getDefaultFontSizes() {
    return {
        heroTitle: 'md',
        heroRole: 'md',
        sectionTitle: 'md',
        statCard: 'md',
        techCard: 'md',
        techDetail: 'md'
    };
}

function getDefaultDesign() {
    return {
        accent: 'blue',
        font: 'jakarta',
        radius: 'rounded',
        defaultTheme: 'dark',
        contactStyle: 'gradient',
        density: 'balanced',
        enableMultiLang: true,
        fontSizes: getDefaultFontSizes()
    };
}

function hydrateDesignControls() {
    const saved = state.profile?.design || {};
    state.designDraft = {
        ...getDefaultDesign(),
        ...saved,
        fontSizes: { ...getDefaultFontSizes(), ...(saved.fontSizes || {}) }
    };
    state.fontSizesDraft = { ...state.designDraft.fontSizes };
    state.designPreviewMode = state.designPreviewMode || 'light';

    const setSel = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val;
    };
    setSel('design-font', state.designDraft.font);
    setSel('design-radius', state.designDraft.radius);
    setSel('design-default-theme', state.designDraft.defaultTheme);
    setSel('design-contact-style', state.designDraft.contactStyle);
    setSel('design-density', state.designDraft.density);
    const mlCb = document.getElementById('design-enable-multilang');
    if (mlCb) mlCb.checked = state.designDraft.enableMultiLang !== false;

    renderDesignControlsSelection();
    renderDesignLivePreview();
    hydrateFontSizesControls();
    applyIntranetAccentBrand(state.designDraft.accent);
}

function collectDesignFromControls() {
    const base = state.designDraft || getDefaultDesign();
    const mlCb = document.getElementById('design-enable-multilang');
    return {
        accent: base.accent || 'blue',
        font: document.getElementById('design-font')?.value || 'jakarta',
        radius: document.getElementById('design-radius')?.value || 'rounded',
        defaultTheme: document.getElementById('design-default-theme')?.value || 'dark',
        contactStyle: document.getElementById('design-contact-style')?.value || 'gradient',
        density: document.getElementById('design-density')?.value || 'balanced',
        enableMultiLang: mlCb ? Boolean(mlCb.checked) : true,
        fontSizes: { ...(state.fontSizesDraft || collectFontSizesFromControls()) }
    };
}

function renderDesignControlsSelection() {
    const active = state.designDraft?.accent || 'blue';
    document.querySelectorAll('.design-accent-btn').forEach(btn => {
        const isSelected = btn.dataset.designAccent === active;
        btn.classList.toggle('border-blue-600', isSelected);
        btn.classList.toggle('ring-2', isSelected);
        btn.classList.toggle('ring-blue-500/30', isSelected);
        btn.classList.toggle('bg-blue-50/70', isSelected);
        btn.classList.toggle('dark:bg-blue-950/30', isSelected);
        btn.classList.toggle('border-slate-200', !isSelected);
        btn.classList.toggle('dark:border-slate-700', !isSelected);
    });
}

function renderDesignLivePreview() {
    const d = state.designDraft || getDefaultDesign();
    const pal = DESIGN_PALETTES[d.accent] || DESIGN_PALETTES.blue;
    const isDark = state.designPreviewMode === 'dark';

    const wrap = document.getElementById('design-live-preview');
    const nav = document.getElementById('dp-nav');
    const navLinks = document.getElementById('dp-nav-links');
    const logo = document.getElementById('dp-logo');
    const brand = document.getElementById('dp-brand');
    const body = document.getElementById('dp-body');
    const nameEl = document.getElementById('dp-name');
    const roleEl = document.getElementById('dp-role');
    const btnPrimary = document.getElementById('dp-btn-primary');
    const btnSec = document.getElementById('dp-btn-secondary');
    const card = document.getElementById('dp-card');
    const pill = document.getElementById('dp-pill');
    const contact = document.getElementById('dp-contact');
    const footer = document.getElementById('dp-footer');
    const footerBrand = document.getElementById('dp-footer-brand');

    const lightBtn = document.getElementById('design-preview-light-btn');
    const darkBtn = document.getElementById('design-preview-dark-btn');
    if (lightBtn && darkBtn) {
        lightBtn.className = !isDark ? 'px-3 py-1 rounded-lg bg-white text-slate-900 shadow-sm' : 'px-3 py-1 rounded-lg text-slate-500 dark:text-slate-400';
        darkBtn.className = isDark ? 'px-3 py-1 rounded-lg bg-slate-900 text-white shadow-sm' : 'px-3 py-1 rounded-lg text-slate-500 dark:text-slate-400';
    }

    const fontMap = {
        jakarta: "'Plus Jakarta Sans', sans-serif",
        inter: "'Inter', sans-serif",
        poppins: "'Poppins', sans-serif",
        dmsans: "'DM Sans', sans-serif"
    };
    const radiusMap = { sharp: '0.6rem', rounded: '1.25rem', pill: '2rem' };
    const padMap = { compact: '1.1rem', balanced: '1.5rem', spacious: '2.1rem' };

    const p = state.profile?.personal || {};
    const shortName = (p.shortName || (p.fullName || '').split(/\s+/).slice(0, 2).join(' ') || 'Tu Nombre').trim();
    const initials = (p.brandIcon || p.initials || 'TP');
    const suffix = p.brandSuffix !== undefined ? p.brandSuffix : '.dev';

    if (wrap) {
        wrap.style.fontFamily = fontMap[d.font] || fontMap.jakarta;
        wrap.style.backgroundColor = isDark ? '#0B1120' : '#F8FAFD';
        wrap.style.color = isDark ? '#E2E8F0' : '#0F172A';
    }
    if (nav) {
        nav.style.backgroundColor = isDark ? 'rgba(11,17,32,0.92)' : 'rgba(255,255,255,0.92)';
        nav.style.borderColor = isDark ? '#1E293B' : '#E2E8F0';
    }
    if (navLinks) navLinks.style.color = isDark ? '#FFFFFF' : '#0F172A';
    const isRainbow = Boolean(pal.isRainbow);
    [logo, btnPrimary, contact].forEach(el => el?.classList.remove('rainbow-live-sweep'));
    card?.classList.remove('rainbow-live-border');
    nameEl?.classList.remove('rainbow-live-text');

    syncIntranetRainbowClock(isRainbow || state.profile?.design?.accent === 'rainbow');

    if (logo) {
        logo.style.background = isRainbow ? '' : pal.grad;
        logo.classList.toggle('rainbow-live-sweep', isRainbow);
        logo.textContent = initials;
    }
    if (brand) {
        brand.textContent = 'Mi Portafolio';
        brand.style.color = isDark ? '#FFFFFF' : '#0F172A';
    }
    if (body) body.style.padding = padMap[d.density] || padMap.balanced;
    if (nameEl) {
        nameEl.textContent = p.fullName || 'Tu Nombre Profesional';
        nameEl.style.background = '';
        nameEl.style.backgroundSize = '';
        nameEl.style.webkitBackgroundClip = '';
        nameEl.style.webkitTextFillColor = '';
        nameEl.style.animation = '';
        nameEl.classList.toggle('rainbow-live-text', isRainbow);
        if (!isRainbow) {
            nameEl.style.color = isDark ? '#FFFFFF' : '#0F172A';
        }
    }
    if (roleEl) roleEl.textContent = p.headline || 'Especialista / Profesional en tu área · Ciudad, País';
    if (btnPrimary) {
        btnPrimary.style.background = pal.grad;
        btnPrimary.classList.toggle('rainbow-live-sweep', isRainbow);
    }
    if (btnSec) {
        btnSec.style.borderColor = isDark ? '#334155' : '#CBD5E1';
        btnSec.style.color = isDark ? '#E2E8F0' : '#0F172A';
    }
    if (card) {
        card.style.borderRadius = radiusMap[d.radius] || radiusMap.rounded;
        card.style.backgroundColor = isDark ? '#1E293B' : '#FFFFFF';
        card.style.borderColor = isDark ? pal.darkBorder : pal.border;
        card.classList.toggle('rainbow-live-border', isRainbow);
    }
    if (pill) {
        pill.style.background = pal.pillBg;
        pill.style.color = isDark ? '#FFFFFF' : pal.primary;
    }
    if (contact) {
        if (d.contactStyle === 'dark') {
            contact.style.background = 'linear-gradient(135deg,#0F172A,#1E293B)';
        } else if (d.contactStyle === 'minimal') {
            contact.style.background = 'linear-gradient(135deg,#1E293B,#334155)';
        } else {
            contact.style.background = pal.grad;
            contact.classList.toggle('rainbow-live-sweep', isRainbow);
        }
    }
    if (footer) {
        footer.style.backgroundColor = isDark ? 'rgba(11,17,32,0.92)' : 'rgba(255,255,255,0.92)';
        footer.style.borderColor = isDark ? '#1E293B' : '#E2E8F0';
        footer.style.color = isDark ? '#94A3B8' : '#475569';
    }
    if (footerBrand) {
        footerBrand.textContent = `${shortName}${suffix}`;
        footerBrand.style.color = isDark ? '#FFFFFF' : '#0F172A';
    }
}

async function handleSaveDesign() {
    try {
        state.designDraft = collectDesignFromControls();
        state.profile.design = { ...state.designDraft };
        state.profile = await storageService.saveProfile(state.profile, { createBackup: false });
        await storageService.publishPublicPortfolio(state.profile);
        applyIntranetAccentBrand(state.designDraft.accent);
        refreshOnboardingChecklist();
        if (state.user?.mode !== 'firebase') {
            showToast('⚠️ Diseño guardado en modo local. Recuerda exportar tu Respaldo Completo (.json) o conectar Firebase.', 'warning');
        } else {
            showToast('✅ Diseño guardado y aplicado en tu Portfolio Público e Intranet.', 'success');
        }
    } catch (err) {
        showToast(`Error guardando diseño: ${err.message}`, 'error');
    }
}

function handlePreviewDesignFull() {
    try {
        const draftProfile = { ...collectProfileFromForm(), design: collectDesignFromControls() };
        localStorage.setItem('tiare_intranet_draft_preview_v1', JSON.stringify(draftProfile));
        localStorage.setItem('tiare_intranet_draft_preview_media_v1', JSON.stringify(state.publicMedia || {}));
        window.open('../index.html?preview=1', '_blank', 'noopener');
        showToast('👁️ Abriendo vista previa real de tu Portfolio con este diseño (sin modificar la BD aún).', 'info');
    } catch (err) {
        showToast(`Error abriendo previsualización: ${err.message}`, 'error');
    }
}

function handleResetDesign() {
    const keepFontSizes = state.profile?.design?.fontSizes || getDefaultFontSizes();
    state.designDraft = { ...getDefaultDesign(), fontSizes: keepFontSizes };
    state.profile.design = { ...state.designDraft };
    hydrateDesignControls();
    showToast('Diseño restaurado al original (Azul Clásico + Plus Jakarta Sans). Presiona "Guardar y Aplicar Diseño" para confirmar.', 'info');
}

// ==================== TAMAÑOS DE TEXTOS ESTANDARIZADOS ====================

const PREVIEW_FS_SCALE = {
    heroTitle:    { sm: '1.35rem', md: '1.7rem',  lg: '2.05rem', xl: '2.35rem' },
    heroRole:     { sm: '0.82rem', md: '0.98rem', lg: '1.15rem', xl: '1.3rem' },
    sectionTitle: { sm: '1.15rem', md: '1.45rem', lg: '1.75rem', xl: '2.05rem' },
    statVal:      { sm: '1.05rem', md: '1.3rem',  lg: '1.55rem', xl: '1.8rem' },
    statLbl:      { sm: '0.64rem', md: '0.72rem', lg: '0.82rem', xl: '0.9rem' },
    techTitle:    { sm: '0.78rem', md: '0.9rem',  lg: '1.02rem', xl: '1.14rem' },
    techSub:      { sm: '0.58rem', md: '0.65rem', lg: '0.74rem', xl: '0.82rem' },
    detailTitle:  { sm: '0.95rem', md: '1.12rem', lg: '1.32rem', xl: '1.52rem' },
    detailBody:   { sm: '0.72rem', md: '0.84rem', lg: '0.94rem', xl: '1.04rem' }
};

function hydrateFontSizesControls() {
    const fs = { ...getDefaultFontSizes(), ...(state.profile?.design?.fontSizes || {}) };
    state.fontSizesDraft = fs;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    set('fs-hero-title', fs.heroTitle);
    set('fs-hero-role', fs.heroRole);
    set('fs-section-title', fs.sectionTitle);
    set('fs-stat-card', fs.statCard);
    set('fs-tech-card', fs.techCard);
    set('fs-tech-detail', fs.techDetail);
    renderFontSizesPreview();
}

function collectFontSizesFromControls() {
    const get = (id) => document.getElementById(id)?.value || 'md';
    return {
        heroTitle: get('fs-hero-title'),
        heroRole: get('fs-hero-role'),
        sectionTitle: get('fs-section-title'),
        statCard: get('fs-stat-card'),
        techCard: get('fs-tech-card'),
        techDetail: get('fs-tech-detail')
    };
}

function renderFontSizesPreview() {
    const fs = state.fontSizesDraft || collectFontSizesFromControls();
    const setFs = (id, size) => { const el = document.getElementById(id); if (el) el.style.fontSize = size; };
    const p = state.profile?.personal || {};
    const heroName = p.shortName || (p.fullName || '').split(/\s+/).slice(0, 2).join(' ') || 'Tu Nombre';
    const ht = document.getElementById('fsp-hero-title');
    if (ht) ht.innerHTML = `Hola, soy <span class="text-blue-600 dark:text-blue-400">${escapeHtml(heroName)}</span>`;
    const hr = document.getElementById('fsp-hero-role');
    if (hr && p.headline) hr.textContent = p.headline;

    setFs('fsp-hero-title', PREVIEW_FS_SCALE.heroTitle[fs.heroTitle] || PREVIEW_FS_SCALE.heroTitle.md);
    setFs('fsp-hero-role', PREVIEW_FS_SCALE.heroRole[fs.heroRole] || PREVIEW_FS_SCALE.heroRole.md);
    setFs('fsp-section-title', PREVIEW_FS_SCALE.sectionTitle[fs.sectionTitle] || PREVIEW_FS_SCALE.sectionTitle.md);
    setFs('fsp-stat-val', PREVIEW_FS_SCALE.statVal[fs.statCard] || PREVIEW_FS_SCALE.statVal.md);
    setFs('fsp-stat-lbl', PREVIEW_FS_SCALE.statLbl[fs.statCard] || PREVIEW_FS_SCALE.statLbl.md);
    setFs('fsp-tech-title', PREVIEW_FS_SCALE.techTitle[fs.techCard] || PREVIEW_FS_SCALE.techTitle.md);
    setFs('fsp-tech-sub', PREVIEW_FS_SCALE.techSub[fs.techCard] || PREVIEW_FS_SCALE.techSub.md);
    setFs('fsp-detail-title', PREVIEW_FS_SCALE.detailTitle[fs.techDetail] || PREVIEW_FS_SCALE.detailTitle.md);
    setFs('fsp-detail-body', PREVIEW_FS_SCALE.detailBody[fs.techDetail] || PREVIEW_FS_SCALE.detailBody.md);
}

async function handleSaveFontSizes() {
    try {
        state.fontSizesDraft = collectFontSizesFromControls();
        state.designDraft = { ...collectDesignFromControls(), fontSizes: { ...state.fontSizesDraft } };
        state.profile.design = { ...state.designDraft };
        state.profile = await storageService.saveProfile(state.profile, { createBackup: false });
        await storageService.publishPublicPortfolio(state.profile);
        showToast('✅ Tamaños de textos guardados y aplicados en tu Portfolio Público.', 'success');
    } catch (err) {
        showToast(`Error guardando tamaños: ${err.message}`, 'error');
    }
}

function handleResetFontSizes() {
    state.fontSizesDraft = getDefaultFontSizes();
    if (state.profile?.design) state.profile.design.fontSizes = { ...state.fontSizesDraft };
    hydrateFontSizesControls();
    showToast('Tamaños restaurados a Normal (Por defecto). Presiona "Guardar y Aplicar Tamaños" para confirmar.', 'info');
}

// ==================== OPCIONALES: CARTA DE PRESENTACIÓN + LINKEDIN / CORREO ====================

function toggleOptionalPostulationTools() {
    const showCover = Boolean(document.getElementById('opt-enable-cover-letter')?.checked);
    const showOutreach = Boolean(document.getElementById('opt-enable-outreach-msg')?.checked);
    const grid = document.getElementById('optional-postulation-tools-grid');
    document.getElementById('cover-letter-panel')?.classList.toggle('hidden', !showCover);
    document.getElementById('outreach-msg-panel')?.classList.toggle('hidden', !showOutreach);
    grid?.classList.toggle('hidden', !showCover && !showOutreach);
}

function getOfferContextForExtras() {
    const title = (document.getElementById('offer-title')?.value || '').trim() || state.currentAnalysis?.jobTitle || 'el cargo publicado';
    const company = (document.getElementById('offer-company')?.value || '').trim() || state.currentAnalysis?.company || 'su organización';
    const p = state.profile?.personal || {};
    const name = p.fullName || 'Tu Nombre';
    const headline = p.headline || 'Profesional';
    const email = p.email || '';
    const phone = p.phone || '';
    const linkedin = p.linkedin || '';
    const matched = (state.currentCV?.matchedKeywords || state.currentAnalysis?.matchedKeywords || []).slice(0, 6);
    const topExp = (state.profile?.experiences || [])[0];
    const topProj = (state.profile?.projects || [])[0];
    return { title, company, name, headline, email, phone, linkedin, matched, topExp, topProj };
}

function handleGenerateCoverLetter() {
    const ctx = getOfferContextForExtras();
    const skillsSentence = ctx.matched.length
        ? `Entre mis competencias directamente alineadas con esta vacante destacan ${ctx.matched.join(', ')}.`
        : `Cuento con experiencia práctica orientada a resultados, mejora continua y trabajo colaborativo.`;
    const expSentence = ctx.topExp
        ? `Recientemente me he desempeñado como ${ctx.topExp.role} en ${ctx.topExp.company}, aportando soluciones concretas y orden operativo.`
        : (ctx.topProj ? `He desarrollado proyectos destacados como "${ctx.topProj.name}", aplicando buenas prácticas y foco en el usuario.` : '');

    const letter = `Estimado equipo de Selección de ${ctx.company},

Me dirijo a ustedes con gran interés para postular al cargo de ${ctx.title}. Como ${ctx.headline}, me motiva sumarme a un equipo donde pueda aportar valor real desde el primer día.

${skillsSentence} ${expSentence}

Me caracterizo por mi compromiso, capacidad analítica, comunicación clara y rápida adaptación a nuevos desafíos y herramientas. Adjunto mi currículum adaptado específicamente a los requerimientos de esta posición para su revisión.

Agradezco desde ya su tiempo y consideración. Quedo completamente disponible para coordinar una entrevista y conversar sobre cómo puedo contribuir a los objetivos de ${ctx.company}.

Saludos cordiales,
${ctx.name}${ctx.email ? `\n${ctx.email}` : ''}${ctx.phone ? ` | ${ctx.phone}` : ''}${ctx.linkedin ? `\n${ctx.linkedin}` : ''}`;

    const out = document.getElementById('cover-letter-output');
    if (out) out.value = letter;
    showToast('✅ Carta de presentación generada. Puedes editarla, copiarla o descargarla.', 'success');
}

function handleDownloadCoverLetterTxt() {
    const text = (document.getElementById('cover-letter-output')?.value || '').trim();
    if (!text) {
        showToast('Primero genera la carta de presentación.', 'warning');
        return;
    }
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Carta_Presentacion_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('✅ Carta descargada en formato .TXT.', 'success');
}

function handleGenerateOutreachMessages() {
    const ctx = getOfferContextForExtras();
    const kwText = ctx.matched.length ? ctx.matched.slice(0, 4).join(', ') : 'las competencias clave del cargo';

    const linkedinMsg = `Hola! Vi la vacante de ${ctx.title} en ${ctx.company} y acabo de postular. Soy ${ctx.headline} con experiencia práctica en ${kwText}. Me encantaría conectar y quedar a disposición por si requieren antecedentes adicionales o coordinar una breve conversación. ¡Mucho éxito en la búsqueda!`;

    const emailMsg = `Asunto: Postulación ${ctx.title} — ${ctx.name}

Estimado equipo de ${ctx.company},

Junto con saludar, les hago llegar mi currículum para postular al cargo de ${ctx.title}. Cuento con formación y experiencia enfocada en ${kwText}, y me entusiasma la posibilidad de aportar a su equipo.

Quedo atento/a a sus comentarios y disponible para una entrevista en el horario que estimen conveniente.

Saludos cordiales,
${ctx.name}${ctx.phone ? `\nTel: ${ctx.phone}` : ''}${ctx.linkedin ? `\nLinkedIn: ${ctx.linkedin}` : ''}`;

    const lnEl = document.getElementById('outreach-linkedin-output');
    const emEl = document.getElementById('outreach-email-output');
    if (lnEl) lnEl.value = linkedinMsg;
    if (emEl) emEl.value = emailMsg;
    showToast('✅ Mensajes cortos para LinkedIn y Correo generados.', 'success');
}

async function copyTextareaValue(id, successMsg) {
    const val = (document.getElementById(id)?.value || '').trim();
    if (!val) {
        showToast('Aún no hay texto generado para copiar.', 'warning');
        return;
    }
    try {
        await navigator.clipboard.writeText(val);
        showToast(`✅ ${successMsg}`, 'success');
    } catch {
        showToast('No se pudo copiar automáticamente.', 'warning');
    }
}

// ==================== EMBUDO DE MÉTRICAS & RECORDATORIOS EN HISTORIAL ====================

function renderHistoryFunnelAndReminders(allApps) {
    const barsEl = document.getElementById('history-funnel-bars');
    const rateEl = document.getElementById('funnel-conversion-rate');
    const remEl = document.getElementById('history-reminders-list');
    if (!barsEl || !remEl) return;

    const realApps = (allApps || []).filter(a => !a.isLocalDemo);
    const total = realApps.length;
    const reviewCount = realApps.filter(a => ['En revisión', 'Entrevista', 'Prueba técnica', 'Oferta'].includes(a.status)).length;
    const interviewCount = realApps.filter(a => ['Entrevista', 'Prueba técnica', 'Oferta'].includes(a.status)).length;
    const offerCount = realApps.filter(a => a.status === 'Oferta').length;
    const convPct = total ? Math.round((interviewCount / total) * 100) : 0;

    if (rateEl) rateEl.textContent = `${convPct}% llega a entrevista`;

    const stages = [
        { label: 'Postulaciones reales', count: total, pct: total ? 100 : 0, color: 'from-blue-600 to-indigo-600' },
        { label: 'En revisión / Avanzando', count: reviewCount, pct: total ? Math.round((reviewCount / total) * 100) : 0, color: 'from-cyan-500 to-sky-600' },
        { label: 'Entrevistas / Pruebas técnicas', count: interviewCount, pct: total ? Math.round((interviewCount / total) * 100) : 0, color: 'from-purple-600 to-fuchsia-600' },
        { label: 'Ofertas recibidas', count: offerCount, pct: total ? Math.round((offerCount / total) * 100) : 0, color: 'from-emerald-500 to-teal-600' }
    ];

    barsEl.innerHTML = total === 0
        ? '<p class="text-xs text-slate-500 dark:text-slate-400 italic">Cuando guardes tus primeras postulaciones reales aquí verás tu embudo automático de conversión.</p>'
        : stages.map(st => `
            <div class="space-y-1">
                <div class="flex items-center justify-between text-[11px] font-bold">
                    <span class="text-slate-700 dark:text-slate-300">${st.label}</span>
                    <span class="font-mono text-slate-900 dark:text-white">${st.count} <span class="text-slate-400">(${st.pct}%)</span></span>
                </div>
                <div class="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div class="h-full rounded-full bg-gradient-to-r ${st.color} transition-all duration-500" style="width: ${Math.max(st.pct, st.count > 0 ? 6 : 0)}%"></div>
                </div>
            </div>
        `).join('');

    const nowMs = Date.now();
    const staleApps = realApps
        .filter(a => ['Postulada', 'En revisión'].includes(a.status) && a.createdAt)
        .map(a => ({ ...a, daysAgo: Math.floor((nowMs - new Date(a.createdAt).getTime()) / (1000 * 60 * 60 * 24)) }))
        .filter(a => a.daysAgo >= 5)
        .sort((a, b) => b.daysAgo - a.daysAgo);

    if (staleApps.length === 0) {
        remEl.innerHTML = `
            <div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-800 dark:text-emerald-300 leading-relaxed">
                <i class="fa-solid fa-circle-check mr-1"></i>
                <strong>¡Todo al día!</strong> No tienes postulaciones antiguas sin actualizar. Recuerda revisar periódicamente tu correo personal (y la carpeta de <strong>Spam</strong>) por si te contactan para una entrevista.
            </div>
        `;
    } else {
        remEl.innerHTML = staleApps.slice(0, 4).map(a => `
            <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-950 dark:text-amber-100 space-y-1.5 leading-relaxed">
                <p>
                    <i class="fa-solid fa-clock text-amber-600 dark:text-amber-400 mr-1"></i>
                    Hace <strong>${a.daysAgo} días</strong> postulaste a <strong>${escapeHtml(a.jobTitle)}</strong> en <strong>${escapeHtml(a.company)}</strong> y sigue en <em>${escapeHtml(a.status)}</em>.
                </p>
                <p class="text-[11px] text-amber-900/90 dark:text-amber-200/90">
                    ¿Quieres cambiar el estado? Quizás ya te llamaron o convocaron a entrevista — no olvides revisar tu correo personal enlazado al portal de la oferta y también tu carpeta de <strong>Spam / Correo no deseado</strong>.
                </p>
            </div>
        `).join('');
    }
}

// ==================== DIAGNÓSTICO RÁPIDO & PROMPT DE ERROR IA EXTERNA ====================

async function handleRunSystemDiagnostics() {
    const box = document.getElementById('diagnostics-results-list');
    const btn = document.getElementById('btn-run-diagnostics');
    if (!box) return;

    const orig = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Diagnosticando...';
    }
    box.classList.remove('hidden');
    box.innerHTML = '<div class="sm:col-span-4 p-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-center font-bold text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Ejecutando pruebas de Base de Datos, Portfolio, Contacto e IA...</div>';

    const results = [];

    // 1. Base de Datos
    if (state.user?.mode === 'firebase') {
        results.push({ title: 'Base de Datos (Firebase)', level: 'ok', detail: `Conectado a "${FIREBASE_CONFIG.projectId}" como ${state.user.email}.` });
    } else {
        results.push({ title: 'Base de Datos', level: 'warn', detail: 'Modo Local (navegador). Conecta Firebase o usa Exportar Respaldo Completo (.json).' });
    }

    // 2. Portfolio Público
    const hasName = Boolean((state.profile?.personal?.fullName || '').trim());
    if (hasName) {
        results.push({ title: 'Portfolio Público', level: 'ok', detail: `Datos cargados para "${state.profile.personal.fullName}".` });
    } else {
        results.push({ title: 'Portfolio Público', level: 'warn', detail: 'Aún no hay nombre/datos cargados en Mis Datos y Portfolio.' });
    }

    // 3. Formulario de Contacto
    const web3 = (state.profile?.personal?.web3formsKey || '').trim();
    const formspree = (state.profile?.personal?.contactFormEndpoint || '').trim();
    if (web3 || formspree) {
        results.push({ title: 'Formulario de Contacto', level: 'ok', detail: web3 ? 'Activo con Web3Forms.' : 'Activo con Formspree / Custom.' });
    } else {
        results.push({ title: 'Formulario de Contacto', level: 'warn', detail: 'Sin configurar: los mensajes del portfolio no llegarán a tu correo.' });
    }

    // 4. API Key de IA (prueba real en vivo)
    const aiDraft = {
        provider: document.getElementById('ai-provider')?.value || state.aiSettings?.provider || 'gemini',
        model: (document.getElementById('ai-model')?.value || state.aiSettings?.model || '').trim(),
        apiKey: (document.getElementById('ai-apikey')?.value || state.aiSettings?.apiKey || '').trim(),
        customEndpoint: (document.getElementById('ai-custom-endpoint')?.value || state.aiSettings?.customEndpoint || '').trim()
    };
    if (!aiDraft.apiKey) {
        results.push({ title: 'Conexión IA (API Key)', level: 'warn', detail: 'Sin API Key ingresada. Las funciones gratis siguen activas, pero IA (Refinar/Coach/Entrevista) requiere clave.' });
    } else {
        try {
            const res = await testAIConnection(aiDraft);
            results.push({ title: `Conexión IA (${aiDraft.provider})`, level: 'ok', detail: `Respondió correctamente. Modelo activo: ${res.resolvedModel || aiDraft.model}.` });
        } catch (err) {
            results.push({ title: `Conexión IA (${aiDraft.provider})`, level: 'error', detail: `Error: ${err.message}` });
        }
    }

    state.lastDiagnosticsReport = results;

    const styles = {
        ok:    { cls: 'bg-emerald-500/10 border-emerald-500/35 text-emerald-900 dark:text-emerald-200', icon: 'fa-solid fa-circle-check text-emerald-500' },
        warn:  { cls: 'bg-amber-500/10 border-amber-500/35 text-amber-900 dark:text-amber-200', icon: 'fa-solid fa-triangle-exclamation text-amber-500' },
        error: { cls: 'bg-rose-500/12 border-rose-500/45 text-rose-900 dark:text-rose-200', icon: 'fa-solid fa-circle-xmark text-rose-500' }
    };

    box.innerHTML = results.map(r => {
        const st = styles[r.level] || styles.warn;
        return `
            <div class="p-3.5 rounded-2xl border-2 ${st.cls} space-y-1">
                <p class="font-extrabold flex items-center gap-1.5"><i class="${st.icon}"></i> ${escapeHtml(r.title)}</p>
                <p class="text-[11px] leading-relaxed opacity-90">${escapeHtml(r.detail)}</p>
            </div>
        `;
    }).join('');

    if (btn) {
        btn.disabled = false;
        btn.innerHTML = orig;
    }
    const hasError = results.some(r => r.level === 'error');
    showToast(hasError ? '⚠️ El diagnóstico detectó un error. Puedes copiar el prompt de abajo y pegar un pantallazo en ChatGPT o Gemini.' : '✅ Diagnóstico completado.', hasError ? 'warning' : 'success');
}

async function handleCopyErrorAiPrompt() {
    const provider = document.getElementById('ai-provider')?.value || state.aiSettings?.provider || 'gemini';
    const model = (document.getElementById('ai-model')?.value || state.aiSettings?.model || '').trim();
    const diagText = Array.isArray(state.lastDiagnosticsReport) && state.lastDiagnosticsReport.length
        ? state.lastDiagnosticsReport.map(r => `- [${r.level.toUpperCase()}] ${r.title}: ${r.detail}`).join('\n')
        : '- (Aún no ejecuté el Diagnóstico Rápido; te adjunto un pantallazo del error)';

    const prompt = `Hola, estoy configurando mi Portfolio Web + Intranet Privada CV ATS (HTML + JavaScript en el navegador) y me apareció un error al conectar mi API Key o mi Base de Datos. No soy experto/a en programación.\n\nDatos de mi configuración:\n- Proveedor de IA seleccionado: ${provider}\n- Modelo configurado: ${model || '(por defecto)'}\n- Modo de Base de Datos: ${state.user?.mode || 'local'}\n\nResultado del Diagnóstico Rápido:\n${diagText}\n\nTe adjunto un pantallazo (o el mensaje exacto del error). Por favor explícame en pasos simples y con palabras claras:\n1) Qué significa exactamente este error.\n2) Si falta algún permiso, cuota, dominio autorizado o ajuste en la API Key / Firebase / Web3Forms.\n3) Qué botón exacto debo presionar paso a paso para solucionarlo.`;

    try {
        await navigator.clipboard.writeText(prompt);
        showToast('✅ Prompt de error copiado. Pégalo en ChatGPT, Gemini o Claude junto con un pantallazo del error.', 'success');
    } catch {
        showToast('No se pudo copiar automáticamente al portapapeles.', 'warning');
    }
}

// ==================== AUTHORIZED EMAILS & AI SETTINGS ====================

function renderAuthorizedEmails() {
    const container = document.getElementById('authorized-emails-list');
    const isAdmin = Boolean(state.user?.isPrimaryAdmin);
    document.getElementById('form-add-email').classList.toggle('hidden', !isAdmin);

    container.innerHTML = state.authorizedEmails
        .map(item => {
            const isPrimary = PRIMARY_ADMIN_EMAILS.some(a => a.toLowerCase() === item.email.toLowerCase());
            return `
                <div class="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                    <div class="min-w-0">
                        <p class="text-xs sm:text-sm font-bold text-slate-900 dark:text-white font-mono truncate">${escapeHtml(item.email)}</p>
                        <p class="text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(item.note || item.label || 'Cuenta autorizada')}</p>
                    </div>
                    ${isPrimary
                        ? '<span class="px-2.5 py-1 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 text-[10px] font-bold whitespace-nowrap">Admin Principal</span>'
                        : isAdmin
                            ? `<button type="button" data-remove-email="${escapeHtml(item.email)}" class="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold">Revocar</button>`
                            : '<span class="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">Autorizada</span>'
                    }
                </div>
            `;
        })
        .join('');

    container.querySelectorAll('[data-remove-email]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const email = btn.getAttribute('data-remove-email');
            if (!confirm(`¿Revocar el acceso a ${email}?`)) return;
            try {
                await storageService.removeAuthorizedEmail(email);
                state.authorizedEmails = await storageService.listAuthorizedEmails();
                renderAuthorizedEmails();
                showToast(`Acceso revocado para ${email}.`, 'info');
            } catch (err) {
                showToast(err.message, 'error');
            }
        });
    });
}

async function handleAddAuthorizedEmail(e) {
    e.preventDefault();
    const emailInput = document.getElementById('new-auth-email');
    const noteInput = document.getElementById('new-auth-note');
    try {
        await storageService.addAuthorizedEmail(emailInput.value, noteInput.value);
        emailInput.value = '';
        noteInput.value = '';
        state.authorizedEmails = await storageService.listAuthorizedEmails();
        renderAuthorizedEmails();
        showToast('Nuevo correo de Google autorizado correctamente.', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function hydrateAISettingsForm() {
    const provider = state.aiSettings.provider || 'gemini';
    document.getElementById('ai-provider').value = provider;
    document.getElementById('ai-model').value = state.aiSettings.model || 'gemini-3.5-flash-lite';
    document.getElementById('ai-apikey').value = state.aiSettings.apiKey || '';
    document.getElementById('ai-language').value = state.aiSettings.language || 'es';
    const customInput = document.getElementById('ai-custom-endpoint');
    if (customInput) customInput.value = state.aiSettings.customEndpoint || '';
    document.getElementById('ai-custom-endpoint-wrap')?.classList.toggle('hidden', provider !== 'custom');
}

async function handleSaveAISettings(e) {
    e.preventDefault();
    state.aiSettings = {
        provider: document.getElementById('ai-provider').value,
        model: document.getElementById('ai-model').value.trim(),
        apiKey: document.getElementById('ai-apikey').value.trim(),
        language: document.getElementById('ai-language').value,
        customEndpoint: document.getElementById('ai-custom-endpoint')?.value.trim() || ''
    };
    try {
        await storageService.saveAISettings(state.aiSettings);
        updateGlobalConnectionAlerts();
        renderInterviewTab();
        if (state.user?.mode !== 'firebase') {
            showToast('Configuración IA guardada SOLO localmente (conecta tu BD para conservarla en la nube).', 'warning');
        } else {
            showToast('Configuración de IA guardada en tu cuenta privada.', 'success');
        }
    } catch (err) {
        showToast(`Error guardando configuración IA: ${err.message}`, 'error');
    }
}

async function handleTestAIConnection() {
    const draftSettings = {
        provider: document.getElementById('ai-provider').value,
        model: document.getElementById('ai-model').value.trim(),
        apiKey: document.getElementById('ai-apikey').value.trim(),
        language: document.getElementById('ai-language').value,
        customEndpoint: document.getElementById('ai-custom-endpoint')?.value.trim() || ''
    };
    const btn = document.getElementById('btn-test-ai');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Probando...';
    try {
        const res = await testAIConnection(draftSettings);
        if (res.resolvedModel && res.resolvedModel !== draftSettings.model) {
            draftSettings.model = res.resolvedModel;
            document.getElementById('ai-model').value = res.resolvedModel;
        }
        state.aiSettings = draftSettings;
        await storageService.saveAISettings(state.aiSettings);
        showToast(`¡Conexión exitosa! Modelo activo guardado: ${res.resolvedModel}`, 'success');
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
    }
}

// ==================== MODAL & HELPERS ====================

async function handleViewStoredPdf(rawApp) {
    const app = await ensureAppHydrated(rawApp);
    if (app?.pdfBase64) {
        openStoredPdfInNewTab(app.pdfBase64);
        return;
    }
    if (app?.cvSnapshot) {
        const generated = buildATSPdfPayload(app.cvSnapshot);
        if (generated?.pdfBase64) {
            openStoredPdfInNewTab(generated.pdfBase64);
            return;
        }
    }
    showToast('Esta postulación no tiene un PDF guardado todavía.', 'warning');
}

async function handleDownloadStoredPdf(rawApp) {
    const app = await ensureAppHydrated(rawApp);
    if (app?.pdfBase64) {
        downloadStoredPdf(app.pdfBase64, app.pdfFileName || 'CV_ATS.pdf');
        showToast('PDF guardado en BD descargado.', 'success');
        return;
    }
    if (app?.cvSnapshot) {
        exportATSPdf(app.cvSnapshot);
        showToast('PDF ATS regenerado y descargado desde el CV guardado.', 'success');
        return;
    }
    showToast('Esta postulación no tiene un CV guardado.', 'warning');
}

async function openOfferModal(rawApp, scrollToExtras = false) {
    const app = await ensureAppHydrated(rawApp);
    if (!app) return;
    document.getElementById('modal-offer-company').textContent = app.company || 'Sin empresa';
    document.getElementById('modal-offer-title').textContent = app.jobTitle || 'Oferta';

    // Etiquetas de colores en cabecera del modal
    const statusStyle = STATUS_BADGE_MAP[app.status] || STATUS_BADGE_MAP['Postulada'];
    const scoreColor = (app.atsScore || 0) >= 80
        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
        : (app.atsScore || 0) >= 60
            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';

    const badges = [
        `<span class="px-3 py-1 rounded-full text-xs font-extrabold border ${statusStyle}"><i class="fa-solid fa-flag mr-1"></i>${escapeHtml(app.status || 'Postulada')}</span>`,
        `<span class="px-3 py-1 rounded-full text-xs font-mono font-extrabold border ${scoreColor}"><i class="fa-solid fa-gauge-high mr-1"></i>ATS ${app.atsScore || 0}%</span>`,
        `<span class="px-3 py-1 rounded-full text-xs font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700"><i class="fa-regular fa-calendar mr-1"></i>${formatDate(app.createdAt)}</span>`
    ];
    if (app.trackLabel) {
        badges.push(`<span class="px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30"><i class="fa-solid fa-compass mr-1"></i>${escapeHtml(app.trackLabel)}</span>`);
    }
    if (app.pdfBase64 || app.hasPdf) {
        badges.push(`<span class="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"><i class="fa-solid fa-database mr-1"></i>PDF en BD (${app.pdfSizeKb || '?'} KB)</span>`);
    }
    if (app.isEditedVariant) {
        badges.push(`<span class="px-3 py-1 rounded-full text-xs font-mono font-extrabold bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-500/35"><i class="fa-solid fa-code-branch mr-1"></i>CV v${Number(app.versionNumber) || 2} · ${escapeHtml(app.parentReferenceLabel || 'Editado de versión anterior')}</span>`);
    }
    if (app.refinedByAI) {
        badges.push(`<span class="px-3 py-1 rounded-full text-xs font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">✨ Refinado con IA</span>`);
    }
    document.getElementById('modal-offer-badges').innerHTML = badges.join('');

    // Enlace a la oferta original (botón limpio + caja URL sin desbordar)
    const linkBtn = document.getElementById('modal-offer-link');
    const linkWrap = document.getElementById('modal-offer-link-wrap');
    const urlDisplay = document.getElementById('modal-offer-url-display');
    const copyUrlBtn = document.getElementById('modal-btn-copy-url');
    if (app.offerUrl) {
        linkBtn.href = app.offerUrl;
        linkBtn.classList.remove('hidden');
        urlDisplay.textContent = app.offerUrl;
        linkWrap.classList.remove('hidden');
        copyUrlBtn.onclick = async () => {
            await navigator.clipboard.writeText(app.offerUrl);
            showToast('URL de la oferta copiada.', 'success');
        };
    } else {
        linkBtn.classList.add('hidden');
        linkWrap.classList.add('hidden');
    }

    // Botón Editar directo desde el modal Oferta
    const editModalBtn = document.getElementById('modal-btn-edit-offer');
    if (editModalBtn) {
        editModalBtn.onclick = () => {
            closeOfferModal();
            loadApplicationIntoGenerator(app, false);
        };
    }

    // Botones de PDF guardado en el modal
    const viewPdfBtn = document.getElementById('modal-btn-view-pdf');
    const dlPdfBtn = document.getElementById('modal-btn-download-pdf');
    if (app.pdfBase64 || app.hasPdf || app.cvSnapshot) {
        viewPdfBtn.classList.remove('hidden');
        dlPdfBtn.classList.remove('hidden');
        viewPdfBtn.onclick = () => handleViewStoredPdf(app);
        dlPdfBtn.onclick = () => handleDownloadStoredPdf(app);
    } else {
        viewPdfBtn.classList.add('hidden');
        dlPdfBtn.classList.add('hidden');
    }

    // Bloque destacado de Notas Privadas
    const notesWrap = document.getElementById('modal-offer-notes-wrap');
    const notesText = document.getElementById('modal-offer-notes-text');
    if (app.notes) {
        notesText.textContent = app.notes;
        notesWrap.classList.remove('hidden');
    } else {
        notesWrap.classList.add('hidden');
    }

    // Etiquetas de Keywords cubiertas
    const kwWrap = document.getElementById('modal-offer-keywords-wrap');
    const kwBox = document.getElementById('modal-offer-keywords');
    if (app.matchedKeywords?.length) {
        kwBox.innerHTML = app.matchedKeywords
            .map((kw, idx) => `<span class="px-3 py-1 rounded-xl border text-xs font-bold ${getKeywordColor(idx)}">${escapeHtml(kw)}</span>`)
            .join('');
        kwWrap.classList.remove('hidden');
    } else {
        kwWrap.classList.add('hidden');
    }

    // Carta de Presentación + Mensajes LinkedIn / Correo guardados en Historial
    const extrasWrap = document.getElementById('modal-offer-extras-wrap');
    const coverWrap = document.getElementById('modal-offer-cover-wrap');
    const coverTextEl = document.getElementById('modal-offer-cover-text');
    const msgsGrid = document.getElementById('modal-offer-messages-grid');
    const lnWrap = document.getElementById('modal-offer-linkedin-wrap');
    const lnTextEl = document.getElementById('modal-offer-linkedin-text');
    const emWrap = document.getElementById('modal-offer-email-wrap');
    const emTextEl = document.getElementById('modal-offer-email-text');
    const genExtrasBtn = document.getElementById('modal-btn-generate-extras');

    const hasCover = Boolean((app.coverLetter || '').trim());
    const hasLn = Boolean((app.linkedinMessage || '').trim());
    const hasEm = Boolean((app.emailMessage || '').trim());

    if (genExtrasBtn) {
        genExtrasBtn.classList.toggle('hidden', hasCover && hasLn && hasEm);
        genExtrasBtn.onclick = () => {
            closeOfferModal();
            loadApplicationIntoGenerator(app, true);
        };
    }

    extrasWrap?.classList.toggle('hidden', !hasCover && !hasLn && !hasEm);
    coverWrap?.classList.toggle('hidden', !hasCover);
    msgsGrid?.classList.toggle('hidden', !hasLn && !hasEm);
    lnWrap?.classList.toggle('hidden', !hasLn);
    emWrap?.classList.toggle('hidden', !hasEm);

    if (hasCover && coverTextEl) {
        coverTextEl.textContent = app.coverLetter;
        const copyCoverBtn = document.getElementById('modal-btn-copy-cover');
        if (copyCoverBtn) {
            copyCoverBtn.onclick = async () => {
                try { await navigator.clipboard.writeText(app.coverLetter); showToast('✅ Carta de Presentación copiada.', 'success'); } catch {}
            };
        }
        const pdfCoverBtn = document.getElementById('modal-btn-pdf-cover');
        if (pdfCoverBtn) {
            pdfCoverBtn.onclick = () => {
                try {
                    exportCoverLetterPdf(app.coverLetter, state.profile, { company: app.company, jobTitle: app.jobTitle });
                    showToast('✅ Carta de Presentación descargada en PDF elegante.', 'success');
                } catch (err) {
                    showToast(err.message, 'error');
                }
            };
        }
    }
    if (hasLn && lnTextEl) {
        lnTextEl.textContent = app.linkedinMessage;
        const copyLnBtn = document.getElementById('modal-btn-copy-linkedin');
        if (copyLnBtn) {
            copyLnBtn.onclick = async () => {
                try { await navigator.clipboard.writeText(app.linkedinMessage); showToast('✅ Mensaje LinkedIn copiado.', 'success'); } catch {}
            };
        }
    }
    if (hasEm && emTextEl) {
        emTextEl.textContent = app.emailMessage;
        const copyEmBtn = document.getElementById('modal-btn-copy-email');
        if (copyEmBtn) {
            copyEmBtn.onclick = async () => {
                try { await navigator.clipboard.writeText(app.emailMessage); showToast('✅ Asunto y correo copiados.', 'success'); } catch {}
            };
        }
    }

    document.getElementById('modal-offer-text').textContent = app.offerText || 'Sin texto registrado.';
    document.getElementById('offer-detail-modal').classList.remove('hidden');
    if (scrollToExtras && extrasWrap && !extrasWrap.classList.contains('hidden')) {
        setTimeout(() => extrasWrap.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    }
}

function closeOfferModal() {
    document.getElementById('offer-detail-modal').classList.add('hidden');
}

// ==================== COMPARADOR DE 2 OFERTAS LABORALES (LADO A LADO) ====================

function openCompareOffersModal() {
    const apps = state.applications || [];
    if (apps.length < 2) {
        showToast('Necesitas al menos 2 postulaciones guardadas en el Historial para compararlas lado a lado.', 'warning');
        return;
    }
    const selA = document.getElementById('compare-select-a');
    const selB = document.getElementById('compare-select-b');
    const optionsHtml = apps.map(a => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.company)} — ${escapeHtml(a.jobTitle)} (${a.atsScore || 0}%)</option>`).join('');
    if (selA) selA.innerHTML = optionsHtml;
    if (selB) {
        selB.innerHTML = optionsHtml;
        if (apps.length >= 2) selB.value = apps[1].id;
    }
    renderOffersComparisonTable();
    document.getElementById('compare-offers-modal')?.classList.remove('hidden');
}

function closeCompareOffersModal() {
    document.getElementById('compare-offers-modal')?.classList.add('hidden');
}

async function renderOffersComparisonTable() {
    const box = document.getElementById('compare-table-container');
    if (!box) return;
    const idA = document.getElementById('compare-select-a')?.value;
    const idB = document.getElementById('compare-select-b')?.value;
    const rawA = (state.applications || []).find(x => x.id === idA);
    const rawB = (state.applications || []).find(x => x.id === idB);
    if (!rawA || !rawB) return;

    const [a, b] = await Promise.all([ensureAppHydrated(rawA), ensureAppHydrated(rawB)]);
    const na = a.interviewNotes || {};
    const nb = b.interviewNotes || {};
    const scoreA = Number(a.atsScore) || 0;
    const scoreB = Number(b.atsScore) || 0;

    const rows = [
        { label: 'Empresa', valA: a.company || '—', valB: b.company || '—' },
        { label: 'Cargo / Vacante', valA: a.jobTitle || '—', valB: b.jobTitle || '—' },
        { label: 'Estado Actual', valA: a.status || '—', valB: b.status || '—' },
        {
            label: 'Compatibilidad ATS',
            valA: `${scoreA}%${scoreA > scoreB ? ' 🏆' : ''}`,
            valB: `${scoreB}%${scoreB > scoreA ? ' 🏆' : ''}`,
            highlightA: scoreA > scoreB,
            highlightB: scoreB > scoreA
        },
        { label: 'Sueldo / Renta', valA: na.salary || a.interviewSalary || 'No registrado', valB: nb.salary || b.interviewSalary || 'No registrado' },
        { label: 'Modalidad', valA: na.modality || a.interviewModality || 'No registrada', valB: nb.modality || b.interviewModality || 'No registrada' },
        { label: 'Horario laboral', valA: na.schedule || a.interviewSchedule || 'No registrado', valB: nb.schedule || b.interviewSchedule || 'No registrado' },
        { label: 'Fecha Entrevista', valA: (na.datetime || a.interviewDateTime) ? new Date(na.datetime || a.interviewDateTime).toLocaleString('es-CL') : 'Sin fecha', valB: (nb.datetime || b.interviewDateTime) ? new Date(nb.datetime || b.interviewDateTime).toLocaleString('es-CL') : 'Sin fecha' },
        { label: 'Dirección / Link', valA: na.locationLink || a.interviewLocationLink || '—', valB: nb.locationLink || b.interviewLocationLink || '—' },
        { label: 'Entrevistador', valA: na.interviewer || '—', valB: nb.interviewer || '—' },
        { label: 'Tenida', valA: na.dresscode || 'No indicada', valB: nb.dresscode || 'No indicada' },
        { label: 'Notas privadas', valA: a.notes || na.freeNotes || '—', valB: b.notes || nb.freeNotes || '—' },
        { label: 'Keywords cubiertas', valA: (a.matchedKeywords || []).join(', ') || '—', valB: (b.matchedKeywords || []).join(', ') || '—' }
    ];

    box.innerHTML = `
        <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
            <table class="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                    <tr class="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                        <th class="p-3 font-extrabold text-slate-600 dark:text-slate-300 w-1/5">Criterio</th>
                        <th class="p-3 font-extrabold text-blue-700 dark:text-blue-300 w-2/5">Oferta A · ${escapeHtml(a.company)}</th>
                        <th class="p-3 font-extrabold text-emerald-700 dark:text-emerald-300 w-2/5">Oferta B · ${escapeHtml(b.company)}</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
                    ${rows.map(r => `
                        <tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td class="p-3 font-bold text-slate-600 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-900/50">${r.label}</td>
                            <td class="p-3 ${r.highlightA ? 'font-extrabold text-blue-700 dark:text-blue-300 bg-blue-500/10' : 'text-slate-800 dark:text-slate-200'}">${escapeHtml(r.valA)}</td>
                            <td class="p-3 ${r.highlightB ? 'font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10' : 'text-slate-800 dark:text-slate-200'}">${escapeHtml(r.valB)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function formatDate(iso) {
    if (!iso) return '';
    try {
        return new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
        return iso;
    }
}

function escapeHtml(str = '') {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const colors = {
        success: 'bg-emerald-600 text-white',
        error: 'bg-rose-600 text-white',
        warning: 'bg-amber-500 text-slate-950',
        info: 'bg-slate-900 dark:bg-blue-600 text-white'
    };
    const toast = document.createElement('div');
    toast.className = `pointer-events-auto px-4 py-3 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2 max-w-sm ${colors[type] || colors.info}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3400);
}
