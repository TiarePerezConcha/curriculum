// ============================================================================
// MOTOR DINÁMICO DE PORTFOLIO WEB (CARGA DESDE CLOUD FIRESTORE)
// - En producción muestra el portfolio completo guardado en public_portfolio/main
// - Omite automáticamente cualquier sección que esté vacía (sin huecos ni links muertos)
// - Si alguien clona el repo en su propio proyecto vacío (o abre ?plantilla=1),
//   muestra la guía visual con placeholders [Ingresa ...] lista para rellenar con IA
// ============================================================================

import { FIREBASE_CONFIG, isFirebaseConfigured } from '../intranet/js/firebase-config.js';

const FIREBASE_SDK_VERSION = '10.14.1';
let _publicDb = null;
let _publicStoreMod = null;

async function fetchPublicAttachmentDataUrl(attId) {
    if (!attId) return null;
    if (_publicDb && _publicStoreMod) {
        try {
            const snap = await _publicStoreMod.getDoc(_publicStoreMod.doc(_publicDb, 'public_attachments', attId));
            if (snap.exists() && snap.data()?.fileDataUrl) {
                return snap.data().fileDataUrl;
            }
        } catch {}
    }
    try {
        const raw = localStorage.getItem('tiare_intranet_public_attachments_v1');
        const map = raw ? JSON.parse(raw) : {};
        return map[attId]?.fileDataUrl || null;
    } catch {
        return null;
    }
}

const COLOR_MAP = {
    blue:    { box: 'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400', badge: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300', grad: 'from-blue-950/40 via-slate-900 to-indigo-950', accent: 'text-blue-600 dark:text-blue-400', border: 'border-blue-500/30', cardBg: 'bg-blue-50/50 dark:bg-slate-800/40 border-blue-200/70 dark:border-slate-700/60' },
    indigo:  { box: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400', badge: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300', grad: 'from-indigo-950/40 via-slate-900 to-blue-950', accent: 'text-indigo-600 dark:text-indigo-400', border: 'border-indigo-500/30', cardBg: 'bg-indigo-50/50 dark:bg-slate-800/40 border-indigo-200/70 dark:border-slate-700/60' },
    cyan:    { box: 'bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400', badge: 'bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300', grad: 'from-cyan-950/40 via-slate-900 to-indigo-950', accent: 'text-cyan-600 dark:text-cyan-400', border: 'border-cyan-500/30', cardBg: 'bg-cyan-50/50 dark:bg-slate-800/40 border-cyan-200/70 dark:border-slate-700/60' },
    emerald: { box: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400', badge: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300', grad: 'from-emerald-950/40 via-slate-900 to-teal-950', accent: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-500/30', cardBg: 'bg-emerald-50/50 dark:bg-slate-800/40 border-emerald-200/70 dark:border-slate-700/60' },
    green:   { box: 'bg-green-100 dark:bg-green-950/60 text-green-600 dark:text-green-400', badge: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300', grad: 'from-green-950/40 via-slate-900 to-slate-900', accent: 'text-green-600 dark:text-green-400', border: 'border-green-500/30', cardBg: 'bg-green-50/50 dark:bg-slate-800/40 border-green-200/70 dark:border-slate-700/60' },
    teal:    { box: 'bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400', badge: 'bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300', grad: 'from-teal-950/40 via-slate-900 to-slate-900', accent: 'text-teal-600 dark:text-teal-400', border: 'border-teal-500/30', cardBg: 'bg-teal-50/50 dark:bg-slate-800/40 border-teal-200/70 dark:border-slate-700/60' },
    amber:   { box: 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400', badge: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300', grad: 'from-amber-950/40 via-slate-900 to-indigo-950', accent: 'text-amber-600 dark:text-amber-400', border: 'border-amber-500/30', cardBg: 'bg-amber-50/50 dark:bg-slate-800/40 border-amber-200/70 dark:border-slate-700/60' },
    purple:  { box: 'bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400', badge: 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300', grad: 'from-purple-950/40 via-slate-900 to-indigo-950', accent: 'text-purple-600 dark:text-purple-400', border: 'border-purple-500/30', cardBg: 'bg-purple-50/50 dark:bg-slate-800/40 border-purple-200/70 dark:border-slate-700/60' },
    violet:  { box: 'bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400', badge: 'bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300', grad: 'from-violet-950/40 via-slate-900 to-indigo-950', accent: 'text-violet-600 dark:text-violet-400', border: 'border-violet-500/30', cardBg: 'bg-violet-50/50 dark:bg-slate-800/40 border-violet-200/70 dark:border-slate-700/60' },
    pink:    { box: 'bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-400', badge: 'bg-pink-100 dark:bg-pink-900/40 text-pink-700 dark:text-pink-300', grad: 'from-pink-950/40 via-slate-900 to-purple-950', accent: 'text-pink-600 dark:text-pink-400', border: 'border-pink-500/30', cardBg: 'bg-pink-50/50 dark:bg-slate-800/40 border-pink-200/70 dark:border-slate-700/60' },
    rose:    { box: 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400', badge: 'bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300', grad: 'from-rose-950/40 via-slate-900 to-slate-900', accent: 'text-rose-600 dark:text-rose-400', border: 'border-rose-500/30', cardBg: 'bg-rose-50/50 dark:bg-slate-800/40 border-rose-200/70 dark:border-slate-700/60' },
    red:     { box: 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400', badge: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300', grad: 'from-red-950/40 via-slate-900 to-indigo-950', accent: 'text-red-600 dark:text-red-400', border: 'border-red-500/30', cardBg: 'bg-red-50/50 dark:bg-slate-800/40 border-red-200/70 dark:border-slate-700/60' },
    sky:     { box: 'bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400', badge: 'bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300', grad: 'from-sky-950/40 via-slate-900 to-indigo-950', accent: 'text-sky-600 dark:text-sky-400', border: 'border-sky-500/30', cardBg: 'bg-sky-50/50 dark:bg-slate-800/40 border-sky-200/70 dark:border-slate-700/60' },
    slate:   { box: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200', badge: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300', grad: 'from-slate-900 via-slate-800 to-slate-950', accent: 'text-slate-600 dark:text-slate-300', border: 'border-slate-600/40', cardBg: 'bg-slate-100/70 dark:bg-slate-800/40 border-slate-300 dark:border-slate-700' }
};

function getColor(key) {
    return COLOR_MAP[key] || COLOR_MAP.blue;
}

function escapeHtml(str = '') {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function setSectionVisibility(sectionId, navHref, visible) {
    const sec = document.getElementById(sectionId);
    if (sec) sec.classList.toggle('hidden', !visible);
    document.querySelectorAll(`a[href="${navHref}"]`).forEach(link => {
        link.classList.toggle('hidden', !visible);
    });
}

const OWNER_PROJECT_ID = 'curriculum-efcdf';
const OWNER_PROD_HOST = 'tiareperezconcha.github.io';

async function isOwnerLocalDevMachine() {
    // Solo el PC local de Tiare tiene tiare-seed.local.js (excluido por .gitignore).
    // Si alguien clona el repo en OTRO PC y corre localhost, este archivo NO existe (404),
    // por lo que verá la plantilla vacía en vez de los datos de Tiare.
    try {
        const res = await fetch('intranet/js/tiare-seed.local.js', { method: 'HEAD', cache: 'no-store' });
        return res.ok;
    } catch {
        return false;
    }
}

async function fetchPublicPortfolioData() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('plantilla') === '1' || params.get('template') === '1') {
        return null;
    }

    // Modo Previsualización desde la Intranet (lee borrador temporal sin tocar Firestore ni crear rollback)
    if (params.get('preview') === '1') {
        const draftRaw = localStorage.getItem('tiare_intranet_draft_preview_v1');
        if (draftRaw) {
            try {
                const draft = JSON.parse(draftRaw);
                const mediaRaw = localStorage.getItem('tiare_intranet_draft_preview_media_v1');
                if (mediaRaw) {
                    try { draft._media = JSON.parse(mediaRaw); } catch {}
                }
                draft._isDraftPreview = true;
                return draft;
            } catch {}
        }
    }

    const host = (window.location.hostname || '').toLowerCase();
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';

    // Protección al clonar (tanto en otro dominio como en localhost de otro PC):
    // si sigue configurado curriculum-efcdf fuera del sitio oficial de Tiare, solo
    // permite leer desde Firestore en el PC local de la dueña (que posee tiare-seed.local.js).
    if (FIREBASE_CONFIG.projectId === OWNER_PROJECT_ID && host !== OWNER_PROD_HOST) {
        if (!isLocalHost) {
            return null;
        }
        const isOwnerPc = await isOwnerLocalDevMachine();
        if (!isOwnerPc) {
            // En otro PC clonado, solo muestra datos locales si el propio usuario guardó algo en su navegador
            const localRaw = localStorage.getItem('tiare_intranet_public_portfolio_v1');
            if (localRaw) {
                try { return JSON.parse(localRaw); } catch {}
            }
            return null;
        }
    }

    if (!isFirebaseConfigured()) {
        // Fallback local si alguien está probando su propio portfolio sin Firebase
        const localRaw = localStorage.getItem('tiare_intranet_public_portfolio_v1');
        if (localRaw) {
            try { return JSON.parse(localRaw); } catch {}
        }
        return null;
    }

    try {
        const [appMod, storeMod] = await Promise.all([
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`)
        ]);
        const app = appMod.getApps().length ? appMod.getApps()[0] : appMod.initializeApp(FIREBASE_CONFIG);
        const db = storeMod.getFirestore(app);
        _publicDb = db;
        _publicStoreMod = storeMod;
        const [mainSnap, mediaSnap] = await Promise.all([
            storeMod.getDoc(storeMod.doc(db, 'public_portfolio', 'main')),
            storeMod.getDoc(storeMod.doc(db, 'public_portfolio', 'media')).catch(() => null)
        ]);
        if (mainSnap.exists()) {
            const data = mainSnap.data();
            if (mediaSnap && mediaSnap.exists()) {
                data._media = mediaSnap.data();
            }
            return data;
        }
    } catch (err) {
        console.warn('No se pudo cargar public_portfolio/main desde Firestore:', err.message);
    }

    const localRaw = localStorage.getItem('tiare_intranet_public_portfolio_v1');
    if (localRaw) {
        try {
            const parsed = JSON.parse(localRaw);
            const mediaRaw = localStorage.getItem('tiare_intranet_public_media_v1');
            if (mediaRaw) {
                try { parsed._media = JSON.parse(mediaRaw); } catch {}
            }
            return parsed;
        } catch {}
    }
    return null;
}

function deriveTechCardsFromSkills(data) {
    if (Array.isArray(data.techStackCards) && data.techStackCards.length > 0) {
        return data.techStackCards;
    }
    const palette = ['blue', 'indigo', 'cyan', 'emerald', 'amber', 'purple', 'teal', 'rose'];
    const cards = [];
    (data.skillCategories || []).forEach((cat, cIdx) => {
        const color = palette[cIdx % palette.length];
        (cat.skills || []).forEach((skill, sIdx) => {
            cards.push({
                id: `auto-${cIdx}-${sIdx}`,
                name: skill,
                subtitle: cat.label,
                icon: 'fa-solid fa-microchip',
                color,
                purpose: `Competencia perteneciente a ${cat.label}.`,
                usage: `Aplicada en proyectos y experiencia profesional registrada en este perfil.`
            });
        });
    });
    return cards;
}

function detectSocialBrand(label = '', url = '') {
    const hay = `${label} ${url}`.toLowerCase();
    if (/linkedin/.test(hay)) return { icon: 'fa-brands fa-linkedin', defaultLabel: 'LinkedIn' };
    if (/github/.test(hay)) return { icon: 'fa-brands fa-github', defaultLabel: 'GitHub' };
    if (/instagram|instagr\.am/.test(hay)) return { icon: 'fa-brands fa-instagram', defaultLabel: 'Instagram' };
    if (/pinterest|pin\.it/.test(hay)) return { icon: 'fa-brands fa-pinterest', defaultLabel: 'Pinterest' };
    if (/facebook|fb\.com/.test(hay)) return { icon: 'fa-brands fa-facebook', defaultLabel: 'Facebook' };
    if (/tiktok/.test(hay)) return { icon: 'fa-brands fa-tiktok', defaultLabel: 'TikTok' };
    if (/twitter|x\.com/.test(hay)) return { icon: 'fa-brands fa-x-twitter', defaultLabel: 'X' };
    if (/youtube|youtu\.be/.test(hay)) return { icon: 'fa-brands fa-youtube', defaultLabel: 'YouTube' };
    if (/behance/.test(hay)) return { icon: 'fa-brands fa-behance', defaultLabel: 'Behance' };
    if (/dribbble/.test(hay)) return { icon: 'fa-brands fa-dribbble', defaultLabel: 'Dribbble' };
    if (/whatsapp|wa\.me/.test(hay)) return { icon: 'fa-brands fa-whatsapp', defaultLabel: 'WhatsApp' };
    if (/telegram|t\.me/.test(hay)) return { icon: 'fa-brands fa-telegram', defaultLabel: 'Telegram' };
    if (/twitch/.test(hay)) return { icon: 'fa-brands fa-twitch', defaultLabel: 'Twitch' };
    if (/medium/.test(hay)) return { icon: 'fa-brands fa-medium', defaultLabel: 'Medium' };
    if (/gitlab/.test(hay)) return { icon: 'fa-brands fa-gitlab', defaultLabel: 'GitLab' };
    return { icon: 'fa-solid fa-globe', defaultLabel: label || 'Web' };
}

function buildWhatsappUrl(raw, prefill = '') {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    if (/^https?:\/\//i.test(clean)) return clean;
    const digits = clean.replace(/\D/g, '');
    if (!digits) return '';
    return `https://wa.me/${digits}${prefill ? `?text=${encodeURIComponent(prefill)}` : ''}`;
}

function buildTelegramUrl(raw, prefill = '') {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    let base = clean;
    if (!/^https?:\/\//i.test(clean)) {
        const user = clean.replace(/^@/, '').replace(/^t\.me\//i, '').trim();
        if (!user) return '';
        base = `https://t.me/${user}`;
    }
    if (!prefill) return base;
    return `${base}${base.includes('?') ? '&' : '?'}text=${encodeURIComponent(prefill)}`;
}

function collectSocialLinks(p = {}) {
    const list = [];
    const pushIf = (label, url, icon) => {
        if (url && String(url).trim()) list.push({ label, url: String(url).trim(), icon });
    };
    pushIf('LinkedIn', p.linkedin, 'fa-brands fa-linkedin');
    pushIf('GitHub', p.github, 'fa-brands fa-github');
    pushIf('Instagram', p.instagram, 'fa-brands fa-instagram');
    pushIf('Facebook', p.facebook, 'fa-brands fa-facebook');
    pushIf('TikTok', p.tiktok, 'fa-brands fa-tiktok');
    pushIf('X', p.x, 'fa-brands fa-x-twitter');
    pushIf('YouTube', p.youtube, 'fa-brands fa-youtube');
    pushIf('Pinterest', p.pinterest, 'fa-brands fa-pinterest');

    const defaultPrefill = (p.chatPrefill || 'Hola, vi tu portfolio profesional y me gustaría conversar contigo sobre una oportunidad laboral o proyecto.').trim();
    const waUrl = buildWhatsappUrl(p.whatsapp, defaultPrefill);
    if (waUrl) list.push({ label: 'WhatsApp', url: waUrl, icon: 'fa-brands fa-whatsapp' });
    const tgUrl = buildTelegramUrl(p.telegram, defaultPrefill);
    if (tgUrl) list.push({ label: 'Telegram', url: tgUrl, icon: 'fa-brands fa-telegram' });

    if (p.otherSocialUrl && p.otherSocialUrl.trim()) {
        const detected = detectSocialBrand(p.otherSocialLabel, p.otherSocialUrl);
        list.push({
            label: (p.otherSocialLabel || '').trim() || detected.defaultLabel,
            url: p.otherSocialUrl.trim(),
            icon: detected.icon
        });
    }
    if (Array.isArray(p.extraSocials)) {
        p.extraSocials.forEach(item => {
            const url = (item?.url || '').trim();
            if (!url) return;
            const detected = detectSocialBrand(item?.label, url);
            list.push({
                label: (item?.label || '').trim() || detected.defaultLabel,
                url,
                icon: (item?.icon || '').trim() || detected.icon,
                customIconDataUrl: item?.customIconDataUrl || ''
            });
        });
    }
    return list;
}

function renderPortfolio(data) {
    const p = data.personal || {};
    const fullName = (p.fullName || '').trim();
    const shortName = (p.shortName || fullName.split(/\s+/).slice(0, 2).join(' ') || fullName || 'Tu Nombre').trim();
    const autoInitials = shortName.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'CV';
    const customBrandIcon = (p.brandIcon || p.initials || '').trim();

    // Banner flotante si está en modo Previsualización de borrador
    if (data._isDraftPreview && !document.getElementById('draft-preview-pill')) {
        const pill = document.createElement('div');
        pill.id = 'draft-preview-pill';
        pill.className = 'fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-2xl bg-amber-500 text-slate-950 font-extrabold text-xs shadow-2xl border-2 border-amber-300 flex items-center gap-2';
        pill.innerHTML = '<i class="fa-solid fa-eye"></i> Vista previa de borrador (aún no publicado en BD)';
        document.body.appendChild(pill);
    }

    // Ocultar pantalla de plantilla vacía y mostrar portfolio
    document.getElementById('template-onboarding-banner')?.classList.add('hidden');
    document.getElementById('portfolio-main-content')?.classList.remove('hidden');

    // Título SEO & Marca (ícono automático con iniciales o ícono FontAwesome/texto personalizado)
    document.title = p.roleSubtitle ? `${shortName} | ${p.roleSubtitle}` : `${shortName} | Portfolio & CV`;
    document.querySelectorAll('[data-bind="initials"]').forEach(el => {
        if (/^fa-(solid|regular|brands)\s+fa-/.test(customBrandIcon)) {
            el.innerHTML = `<i class="${escapeHtml(customBrandIcon)}"></i>`;
        } else {
            el.textContent = customBrandIcon || autoInitials;
        }
    });
    document.querySelectorAll('[data-bind="brand-name"]').forEach(el => {
        el.textContent = 'Mi Portafolio';
    });

    // Botones Descargar CV (soporta PDF guardado en Firestore public_portfolio/media O URL externa; se omite si está vacío)
    const media = data._media || {};
    const cvDataUrl = media.cvPdfDataUrl || '';
    const cvExternalUrl = (p.cvPdfUrl || '').trim();
    const hasCvPdf = Boolean(cvDataUrl || cvExternalUrl);
    document.querySelectorAll('[data-bind="cv-download"]').forEach(a => {
        if (hasCvPdf) {
            if (cvDataUrl) {
                a.setAttribute('href', '#');
                a.removeAttribute('download');
                a.onclick = (ev) => {
                    ev.preventDefault();
                    try {
                        const [meta, b64] = cvDataUrl.split(',');
                        const mime = (meta.match(/data:([^;]+)/) || [])[1] || 'application/pdf';
                        const bytes = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0));
                        const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
                        const tmp = document.createElement('a');
                        tmp.href = url;
                        tmp.download = media.cvPdfFileName || `CV_${shortName.replace(/\s+/g, '_')}.pdf`;
                        document.body.appendChild(tmp);
                        tmp.click();
                        tmp.remove();
                        setTimeout(() => URL.revokeObjectURL(url), 60000);
                    } catch {
                        window.open(cvDataUrl, '_blank', 'noopener');
                    }
                };
            } else {
                a.onclick = null;
                a.setAttribute('href', cvExternalUrl);
                a.setAttribute('download', cvExternalUrl.split('/').pop() || 'CV.pdf');
            }
            a.classList.remove('hidden');
        } else {
            a.classList.add('hidden');
        }
    });

    // HERO / SOBRE MÍ
    const badgeEl = document.getElementById('hero-availability-badge');
    if (p.availabilityBadge) {
        badgeEl.classList.remove('hidden');
        document.getElementById('hero-availability-text').textContent = p.availabilityBadge;
    } else {
        badgeEl.classList.add('hidden');
    }

    document.getElementById('hero-name').textContent = shortName;
    const roleEl = document.getElementById('hero-role');
    roleEl.textContent = p.roleSubtitle || p.headline || '';
    roleEl.classList.toggle('hidden', !roleEl.textContent);

    const bioText = data.portfolioHeroBio || data.summaryBase || '';
    const bioEl = document.getElementById('hero-bio');
    bioEl.textContent = bioText;
    bioEl.classList.toggle('hidden', !bioText);

    // Estadísticas / Etiquetas Hero (se omiten si están vacías; si trae ∞ lo reemplaza por texto/ícono positivo)
    const statsGrid = document.getElementById('hero-stats-grid');
    const stats = Array.isArray(data.portfolioStats) ? data.portfolioStats.filter(s => s.value || s.label) : [];
    if (stats.length > 0) {
        statsGrid.classList.remove('hidden');
        statsGrid.innerHTML = stats.map(st => {
            const c = getColor(st.color);
            const isInfinity = String(st.value || '').trim() === '∞' || /fa-infinity/i.test(st.icon || '');
            const displayIcon = isInfinity ? 'fa-solid fa-thumbs-up' : (st.icon || 'fa-solid fa-star');
            const displayValue = String(st.value || '').trim() === '∞' ? '¡Siempre!' : st.value;
            return `
                <div class="stat-hero-card portfolio-card p-4 rounded-2xl flex items-center gap-3">
                    <span class="stat-icon-wrap ${c.box}">
                        <i class="${escapeHtml(displayIcon)} text-sm"></i>
                    </span>
                    <div>
                        <p class="text-xl sm:text-2xl font-extrabold text-blue-600 dark:text-blue-400 font-heading leading-none">${escapeHtml(displayValue)}</p>
                        <p class="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-tight mt-1">${escapeHtml(st.label)}</p>
                    </div>
                </div>
            `;
        }).join('');
    } else {
        statsGrid.classList.add('hidden');
    }

    // Etiquetas y títulos automáticos según el área profesional del contenido cargado
    applyDynamicAreaLabels(data);

    // Columna de Foto (soporta foto en Firestore public_portfolio/media O URL; si no hay foto, oculta la columna y expande+centra el Hero al 100%)
    const bioCol = document.getElementById('hero-bio-col');
    const photoCol = document.getElementById('hero-photo-col');
    const ctaRow = document.getElementById('hero-cta-row');
    const heroBioEl = document.getElementById('hero-bio');
    const resolvedPhoto = media.photoDataUrl || (p.photoUrl && p.photoUrl.trim()) || '';
    const hideHeroPhotoAndCenter = () => {
        photoCol.classList.add('hidden');
        bioCol.className = 'lg:col-span-12 w-full flex flex-col items-center text-center space-y-6';
        if (ctaRow) ctaRow.className = 'flex flex-wrap justify-center gap-4 pt-2';
        if (heroBioEl) heroBioEl.className = 'text-slate-600 dark:text-slate-400 text-base sm:text-lg leading-relaxed max-w-4xl mx-auto';
        if (statsGrid) statsGrid.classList.add('w-full');
    };

    if (resolvedPhoto) {
        photoCol.classList.remove('hidden');
        bioCol.className = 'lg:col-span-7 space-y-6';
        if (ctaRow) ctaRow.className = 'flex flex-wrap gap-4 pt-2';
        if (heroBioEl) heroBioEl.className = 'text-slate-600 dark:text-slate-400 text-base sm:text-lg leading-relaxed';
        const img = document.getElementById('hero-photo-img');
        img.onerror = () => {
            // Si la URL falla (ej. 404), evita mostrar un recuadro roto y centra el Hero limpiamente
            hideHeroPhotoAndCenter();
        };
        img.src = resolvedPhoto;
        img.alt = fullName || shortName;
        const hwWrap = document.getElementById('hero-handwriting-wrap');
        if (p.heroHandwriting) {
            hwWrap.classList.remove('hidden');
            document.getElementById('hero-handwriting-note').textContent = p.heroHandwriting;
        } else {
            hwWrap.classList.add('hidden');
        }
    } else {
        hideHeroPhotoAndCenter();
    }

    // SECCIÓN TECNOLOGÍAS & HERRAMIENTAS (se omite si no hay datos)
    const techCards = deriveTechCardsFromSkills(data);
    setSectionVisibility('habilidades', '#habilidades', techCards.length > 0);
    if (techCards.length > 0) {
        const track = document.getElementById('tech-carousel-track');
        track.innerHTML = techCards.map(t => {
            const c = getColor(t.color);
            return `
                <div class="tech-carousel-card cursor-pointer" data-tech-id="${escapeHtml(t.id)}">
                    <div class="tech-icon-box ${c.box}">
                        <i class="${escapeHtml(t.icon || 'fa-solid fa-code')} text-xl"></i>
                    </div>
                    <div class="min-w-0">
                        <p class="text-sm font-bold text-slate-900 dark:text-white truncate">${escapeHtml(t.name)}</p>
                        <p class="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">${escapeHtml(t.subtitle || '')}</p>
                    </div>
                </div>
            `;
        }).join('');
        initDynamicTechDetail(techCards);
        initHorizontalGridCarousel('tech-carousel-track', 'tech-prev-btn', 'tech-next-btn', 'tech-counter', '.tech-carousel-card');
    }

    // SECCIÓN PROYECTOS (se omite si no hay proyectos)
    const projects = Array.isArray(data.projects) ? data.projects.filter(pr => pr.name) : [];
    setSectionVisibility('proyectos', '#proyectos', projects.length > 0);
    document.getElementById('hero-btn-projects')?.classList.toggle('hidden', projects.length === 0);
    if (projects.length > 0) {
        const projTrack = document.getElementById('projects-carousel-track');
        projTrack.innerHTML = projects.map(pr => {
            const c = getColor(pr.color || 'indigo');
            const techPills = (pr.tech || []).map(tk => `<span class="px-2.5 py-1 rounded-md ${c.badge}">${escapeHtml(tk)}</span>`).join('');
            return `
                <div class="project-card-item portfolio-card rounded-3xl overflow-hidden flex flex-col justify-between group flex-shrink-0 snap-start">
                    <div class="p-5 bg-gradient-to-tr ${c.grad} border-b border-slate-200 dark:border-slate-800 relative h-44 flex items-center justify-center overflow-hidden">
                        <div class="w-full h-full bg-slate-950/85 rounded-2xl border ${c.border} p-4 flex flex-col justify-between shadow-lg group-hover:scale-[1.02] transition-transform font-mono text-xs">
                            <div class="flex items-center justify-between border-b border-slate-800 pb-2 text-slate-400">
                                <span class="text-white font-bold truncate flex items-center gap-2">
                                    <i class="${escapeHtml(pr.icon || 'fa-solid fa-folder-open')} text-sky-400"></i>
                                    ${escapeHtml(pr.categoryLabel || 'Proyecto')}
                                </span>
                                <span class="text-[10px] text-emerald-400 font-semibold whitespace-nowrap">${escapeHtml(pr.type || 'Proyecto')}</span>
                            </div>
                            <div class="my-auto text-[11px] text-slate-300 leading-relaxed line-clamp-3">
                                ${escapeHtml((pr.tech || []).join(' • ') || pr.name)}
                            </div>
                            <div class="flex items-center justify-between pt-1.5 border-t border-slate-800/80 text-[10px] text-slate-400">
                                <span class="text-emerald-400 font-semibold">● Verificado</span>
                                <span>Portfolio</span>
                            </div>
                        </div>
                    </div>
                    <div class="p-6 space-y-4 flex-1 flex flex-col justify-between">
                        <div class="space-y-2">
                            <div class="flex items-center justify-between gap-2">
                                <span class="text-xs font-mono font-bold tracking-wider uppercase ${c.accent} flex items-center gap-1.5">
                                    <i class="${escapeHtml(pr.icon || 'fa-solid fa-code')}"></i> ${escapeHtml(pr.categoryLabel || 'Proyecto')}
                                </span>
                                ${pr.type ? `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">${escapeHtml(pr.type)}</span>` : ''}
                            </div>
                            <h4 class="text-lg font-bold text-slate-900 dark:text-white font-heading group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                ${escapeHtml(pr.name)}
                            </h4>
                            <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                ${escapeHtml(pr.description || '')}
                            </p>
                        </div>
                        ${techPills ? `<div class="pt-2"><div class="flex flex-wrap gap-1.5 text-[11px] font-mono font-semibold">${techPills}</div></div>` : ''}
                    </div>
                </div>
            `;
        }).join('');
        initProjectsSlider();
    }

    // SECCIÓN EXPERIENCIA LABORAL (se omite si no hay experiencias)
    const experiences = Array.isArray(data.experiences) ? data.experiences.filter(e => e.role || e.company) : [];
    setSectionVisibility('experiencia', '#experiencia', experiences.length > 0);
    if (experiences.length > 0) {
        const lnk = document.getElementById('exp-linkedin-link');
        if (p.linkedin) {
            lnk.href = p.linkedin;
            lnk.classList.remove('hidden');
        } else {
            lnk.classList.add('hidden');
        }

        const expTrack = document.getElementById('exp-carousel-track');
        expTrack.innerHTML = experiences.map(exp => {
            const tags = (exp.tags || exp.keywords?.slice(0, 4) || []).map(tg =>
                `<span class="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">${escapeHtml(tg)}</span>`
            ).join('');
            const bulletsHtml = (exp.bullets || []).length
                ? `<ul class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed space-y-1.5 list-disc list-inside">${exp.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
                : '';
            return `
                <div class="exp-carousel-card portfolio-card p-6 rounded-3xl space-y-4">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                        <div>
                            <h4 class="text-xl font-bold text-slate-900 dark:text-white font-heading">${escapeHtml(exp.role)}</h4>
                            <p class="text-xs font-semibold text-blue-600 dark:text-blue-400">${escapeHtml(exp.company)}</p>
                        </div>
                        ${exp.period ? `<span class="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-mono font-bold w-fit">${escapeHtml(exp.period)}</span>` : ''}
                    </div>
                    ${bulletsHtml}
                    ${tags ? `<div class="flex flex-wrap gap-2 text-[11px] font-mono font-semibold pt-1">${tags}</div>` : ''}
                </div>
            `;
        }).join('');
        initHorizontalGridCarousel('exp-carousel-track', 'exp-prev-btn', 'exp-next-btn', 'exp-counter', '.exp-carousel-card');
    }

    // SECCIÓN EDUCACIÓN Y CERTIFICACIONES (omite cada tarjeta vacía o toda la sección si ambas faltan)
    const education = Array.isArray(data.education) ? data.education.filter(ed => ed.degree) : [];
    const certifications = Array.isArray(data.certifications) ? data.certifications.filter(c => c.name) : [];
    const hasEduOrCerts = education.length > 0 || certifications.length > 0;
    setSectionVisibility('educacion', '#educacion', hasEduOrCerts);

    if (hasEduOrCerts) {
        const eduCard = document.getElementById('education-card-wrap');
        const certCard = document.getElementById('certifications-card-wrap');
        const eduGrid = document.getElementById('education-grid-wrap');

        eduCard.classList.toggle('hidden', education.length === 0);
        certCard.classList.toggle('hidden', certifications.length === 0);
        eduGrid.className = (education.length > 0 && certifications.length > 0)
            ? 'grid lg:grid-cols-2 gap-8 w-full'
            : 'grid grid-cols-1 gap-8 max-w-4xl mx-auto';

        if (education.length > 0) {
            const dotColors = ['bg-blue-600', 'bg-indigo-600', 'bg-purple-600', 'bg-teal-600'];
            document.getElementById('education-timeline').innerHTML = education.map((ed, idx) => {
                const badgeText = ed.institution && ed.period
                    ? `${ed.institution} · ${ed.period}`
                    : (ed.period || ed.institution || '');
                const hasFile = Boolean(ed.fileDataUrl || ed.attachmentId);
                const hasUrl = Boolean(!hasFile && ed.url && ed.url.trim());
                const clickableAttrs = hasFile
                    ? `data-edu-download="${idx}" role="button" tabindex="0" title="Descargar certificado / título"`
                    : (hasUrl ? `data-edu-url="${escapeHtml(ed.url.trim())}" role="button" tabindex="0" title="Abrir credencial académica"` : '');
                const hoverClass = (hasFile || hasUrl)
                    ? 'cursor-pointer hover:bg-blue-500/[0.05] rounded-xl pr-2 py-1 -my-1 transition-colors'
                    : '';
                return `
                <div ${clickableAttrs} class="relative pl-6 border-l-2 border-blue-500/40 dark:border-blue-500/30 space-y-1.5 ${hoverClass}">
                    <span class="absolute -left-[9px] top-1 w-4 h-4 rounded-full ${dotColors[idx % dotColors.length]} border-2 border-white dark:border-[#0F172A]"></span>
                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                        <h5 class="text-base font-bold text-slate-900 dark:text-white font-heading">${escapeHtml(ed.degree)}</h5>
                        ${badgeText ? `<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-300 dark:border-blue-800">${escapeHtml(badgeText)}</span>` : ''}
                    </div>
                    ${ed.details ? `<p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">${escapeHtml(ed.details)}</p>` : ''}
                </div>
            `;
            }).join('');

            // Solo si subió archivo o URL en Educación: al pinchar descarga/abre directamente (si no subió nada, no hace nada)
            document.querySelectorAll('[data-edu-download]').forEach(item => {
                const triggerDownload = async () => {
                    const ed = education[Number(item.getAttribute('data-edu-download'))];
                    const dataUrl = ed?.fileDataUrl || (ed?.attachmentId ? await fetchPublicAttachmentDataUrl(ed.attachmentId) : null);
                    if (!dataUrl) return;
                    try {
                        const [meta, b64] = dataUrl.split(',');
                        const mime = (meta.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
                        const bytes = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0));
                        const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
                        const link = document.createElement('a');
                        link.href = url;
                        link.download = ed.fileName || `${(ed.degree || 'titulo').replace(/\s+/g, '_')}.pdf`;
                        document.body.appendChild(link);
                        link.click();
                        link.remove();
                        setTimeout(() => URL.revokeObjectURL(url), 60000);
                    } catch {
                        window.open(dataUrl, '_blank', 'noopener');
                    }
                };
                item.addEventListener('click', triggerDownload);
                item.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerDownload(); } });
            });

            document.querySelectorAll('[data-edu-url]').forEach(item => {
                item.addEventListener('click', () => {
                    const url = item.getAttribute('data-edu-url');
                    if (url) window.open(url, '_blank', 'noopener,noreferrer');
                });
            });
        }

        if (certifications.length > 0) {
            const palette = ['blue', 'emerald', 'purple', 'rose', 'amber', 'cyan'];
            document.getElementById('certifications-list').innerHTML = certifications.map((c, idx) => {
                const col = getColor(c.color || palette[idx % palette.length]);
                const hasFile = Boolean(c.fileDataUrl || c.attachmentId);
                const hasUrl = Boolean(!hasFile && c.url && c.url.trim());
                const clickableAttrs = hasFile
                    ? `data-cert-download="${idx}" role="button" tabindex="0" title="Descargar certificado"`
                    : (hasUrl ? `data-cert-url="${escapeHtml(c.url.trim())}" role="button" tabindex="0" title="Abrir credencial"` : '');
                const hoverClass = (hasFile || hasUrl)
                    ? 'cursor-pointer hover:shadow-md hover:-translate-y-0.5'
                    : '';
                return `
                    <div ${clickableAttrs} class="p-4 rounded-2xl ${col.cardBg} border flex items-start gap-3.5 transition-all ${hoverClass}">
                        <div class="w-10 h-10 rounded-xl ${col.box} flex items-center justify-center text-base flex-shrink-0 mt-0.5 shadow-sm">
                            <i class="${escapeHtml(c.icon || 'fa-solid fa-certificate')}"></i>
                        </div>
                        <div class="min-w-0">
                            <h5 class="text-sm font-bold text-slate-900 dark:text-white">${escapeHtml(c.name)}</h5>
                            <p class="text-xs ${col.accent} font-medium">${escapeHtml(c.issuer || '')}</p>
                        </div>
                    </div>
                `;
            }).join('');

            // Solo si subió archivo: al pinchar la tarjeta descarga el certificado directamente (si no subió nada, no hace nada)
            document.querySelectorAll('[data-cert-download]').forEach(card => {
                const triggerDownload = async () => {
                    const cert = certifications[Number(card.getAttribute('data-cert-download'))];
                    const dataUrl = cert?.fileDataUrl || (cert?.attachmentId ? await fetchPublicAttachmentDataUrl(cert.attachmentId) : null);
                    if (!dataUrl) return;
                    try {
                        const [meta, b64] = dataUrl.split(',');
                        const mime = (meta.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
                        const bytes = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0));
                        const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
                        const link = document.createElement('a');
                        link.href = url;
                        link.download = cert.fileName || `${(cert.name || 'certificado').replace(/\s+/g, '_')}.pdf`;
                        document.body.appendChild(link);
                        link.click();
                        link.remove();
                        setTimeout(() => URL.revokeObjectURL(url), 60000);
                    } catch {
                        window.open(dataUrl, '_blank', 'noopener');
                    }
                };
                card.addEventListener('click', triggerDownload);
                card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerDownload(); } });
            });

            document.querySelectorAll('[data-cert-url]').forEach(card => {
                card.addEventListener('click', () => {
                    const url = card.getAttribute('data-cert-url');
                    if (url) window.open(url, '_blank', 'noopener,noreferrer');
                });
            });
        }
    }

    // SECCIÓN CONTACTO (omite campos vacíos, redes sociales opcionales con logo automático, y flecha original)
    const socialLinks = collectSocialLinks(p);
    const hasContactInfo = Boolean(p.email || p.phone || p.location || socialLinks.length || p.web3formsKey || hasCvPdf);
    setSectionVisibility('contacto', '#contacto', hasContactInfo);
    if (hasContactInfo) {
        const badges = [];
        if (p.email) badges.push(`<div class="flex items-center gap-3"><i class="fa-solid fa-envelope text-blue-200"></i><span>${escapeHtml(p.email)}</span></div>`);
        if (p.phone) badges.push(`<div class="flex items-center gap-3"><i class="fa-solid fa-phone text-blue-200"></i><span>${escapeHtml(p.phone)}</span></div>`);
        if (p.location) badges.push(`<div class="flex items-center gap-3"><i class="fa-solid fa-location-dot text-blue-200"></i><span>${escapeHtml(p.location)}</span></div>`);
        document.getElementById('contact-direct-badges').innerHTML = badges.join('');

        // Redes sociales dinámicas (LinkedIn, GitHub, Instagram, Pinterest, Facebook, TikTok, personalizadas con ícono propio, etc.)
        const socialWrap = document.getElementById('contact-social-links');
        if (socialWrap) {
            socialWrap.innerHTML = socialLinks.map(s => `
                <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-md border border-white/20 transition-all flex items-center gap-2">
                    ${s.customIconDataUrl
                        ? `<img src="${escapeHtml(s.customIconDataUrl)}" alt="" class="w-4 h-4 object-contain brightness-0 invert flex-shrink-0">`
                        : `<i class="${escapeHtml(s.icon)} text-sm"></i>`
                    }
                    ${escapeHtml(s.label)} ↗
                </a>
            `).join('');
        }

        // Nota manuscrita original + flecha curva hacia Descargar CV
        const contactHwWrap = document.getElementById('contact-handwriting-wrap');
        const contactHwNote = document.getElementById('contact-handwriting-note');
        if (contactHwWrap && contactHwNote) {
            if (p.contactHandwriting && p.contactHandwriting.trim()) {
                const rawNote = p.contactHandwriting.trim();
                // Mantener quiebres elegantes en 2-3 líneas como el diseño original si el texto es corto
                const formatted = rawNote.includes('\n')
                    ? escapeHtml(rawNote).replace(/\n/g, '<br>')
                    : escapeHtml(rawNote)
                        .replace(/^(¡?Gracias)\s+(por\s+visitar)\s+(.+)$/i, '$1<br>$2<br>$3')
                        .replace(/♡/g, '<span class="contact-handwriting-heart">♡</span>');
                contactHwNote.innerHTML = formatted;
                contactHwWrap.classList.remove('hidden');
            } else {
                contactHwWrap.classList.add('hidden');
            }
        }

        const formCol = document.getElementById('contact-form-col');
        const infoCol = document.getElementById('contact-info-col');
        const formEl = document.getElementById('contact-direct-form');
        const accessKeyInput = document.getElementById('web3forms-access-key');
        const hasWeb3 = Boolean(p.web3formsKey && p.web3formsKey.trim());
        const hasCustomEndpoint = Boolean(p.contactFormEndpoint && p.contactFormEndpoint.trim());

        if (hasWeb3 || hasCustomEndpoint) {
            formCol.classList.remove('hidden');
            infoCol.className = 'lg:col-span-5 space-y-6';
            if (hasCustomEndpoint && !hasWeb3) {
                if (formEl) formEl.setAttribute('action', p.contactFormEndpoint.trim());
                if (accessKeyInput) accessKeyInput.disabled = true;
            } else {
                if (formEl) formEl.setAttribute('action', 'https://api.web3forms.com/submit');
                if (accessKeyInput) {
                    accessKeyInput.disabled = false;
                    accessKeyInput.value = p.web3formsKey.trim();
                }
            }
            document.getElementById('web3forms-subject').value = `Nuevo Mensaje desde el Portfolio de ${shortName}`;
        } else {
            formCol.classList.add('hidden');
            infoCol.className = 'lg:col-span-12 max-w-2xl space-y-6';
        }
    }

    // FOOTER (marca automática + redes opcionales + crédito de autoría solo para otros/clones, no en la copia de Tiare)
    const footerSuffix = p.brandSuffix !== undefined ? p.brandSuffix : '.dev';
    document.getElementById('footer-brand-name').textContent = `${shortName}${footerSuffix}`;
    document.getElementById('footer-tagline').textContent = p.footerTagline ? `| ${p.footerTagline}` : '';
    document.getElementById('footer-copyright').textContent = `© ${new Date().getFullYear()} ${fullName || shortName}. Todos los derechos reservados.`;

    const footerSocials = document.getElementById('footer-social-links');
    if (footerSocials) {
        footerSocials.innerHTML = socialLinks.map(s => `
            <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5">
                <i class="${escapeHtml(s.icon)} text-sm"></i> ${escapeHtml(s.label)}
            </a>
        `).join('');
    }

    const hostNow = (window.location.hostname || '').toLowerCase();
    const isTiareOwnSite = hostNow === OWNER_PROD_HOST || /tiare\s+p[eé]rez/i.test(fullName);
    const creditEl = document.getElementById('footer-template-credit');
    if (creditEl) {
        creditEl.classList.toggle('hidden', isTiareOwnSite);
    }

    applyPortfolioDesign(data.design);
    renderFloatingChatWidgets(p, shortName);
}

function renderFloatingChatWidgets(p = {}, shortName = 'Mi Perfil') {
    const root = document.getElementById('floating-chat-widgets');
    if (!root) return;

    const bubbleText = (p.chatBubbleText || '¿Conversamos sobre una oportunidad?').trim();
    const greetingText = (p.chatGreeting || '¡Hola! Gracias por visitar mi perfil profesional. Escríbeme directo si tienes una oferta laboral, proyecto o consulta.').trim();
    const prefillText = (p.chatPrefill || 'Hola, vi tu portfolio profesional y me gustaría conversar contigo sobre una oportunidad laboral o proyecto.').trim();

    const waUrl = p.whatsappFloat !== false ? buildWhatsappUrl(p.whatsapp, prefillText) : '';
    const tgUrl = p.telegramFloat !== false ? buildTelegramUrl(p.telegram, prefillText) : '';

    if (!waUrl && !tgUrl) {
        root.innerHTML = '';
        return;
    }

    const widgets = [];
    if (tgUrl) {
        widgets.push({
            id: 'tg',
            name: 'Telegram',
            url: tgUrl,
            color: '#229ED9',
            darkColor: '#1a84b8',
            icon: 'fa-brands fa-telegram'
        });
    }
    if (waUrl) {
        widgets.push({
            id: 'wa',
            name: 'WhatsApp',
            url: waUrl,
            color: '#25D366',
            darkColor: '#1da851',
            icon: 'fa-brands fa-whatsapp'
        });
    }

    root.innerHTML = widgets.map((w, idx) => `
        <div class="relative flex flex-col items-end">
            <!-- Panel desplegable tipo chat -->
            <div id="chat-popover-${w.id}" class="hidden mb-2.5 w-72 sm:w-80 rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 transition-all">
                <div class="px-4 py-3.5 text-white flex items-center justify-between gap-2" style="background:${w.color}">
                    <div class="flex items-center gap-2">
                        <i class="${w.icon} text-xl"></i>
                        <div class="leading-tight">
                            <p class="text-sm font-extrabold">${w.name}</p>
                            <p class="text-[11px] opacity-90">${escapeHtml(shortName)}</p>
                        </div>
                    </div>
                    <button type="button" data-close-chat="${w.id}" class="w-7 h-7 rounded-full bg-black/15 hover:bg-black/25 text-white flex items-center justify-center text-xs font-bold">✕</button>
                </div>
                <div class="p-4 space-y-3 bg-slate-50 dark:bg-slate-950/70">
                    <div class="p-3 rounded-2xl rounded-tl-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 leading-relaxed shadow-sm">
                        ${escapeHtml(greetingText)}
                    </div>
                    <div class="flex justify-end">
                        <a href="${escapeHtml(w.url)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2.5 rounded-full text-white text-xs font-extrabold shadow-lg hover:brightness-105 transition-all inline-flex items-center gap-2" style="background:${w.color}">
                            Abrir chat <i class="${w.icon} text-sm"></i>
                        </a>
                    </div>
                </div>
            </div>

            <!-- Botón flotante + burbuja de invitación -->
            <div class="flex items-center gap-2.5">
                ${idx === widgets.length - 1 && bubbleText ? `
                    <button type="button" data-toggle-chat="${w.id}" class="hidden sm:inline-flex items-center px-3.5 py-2 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg text-xs font-bold text-slate-800 dark:text-slate-100 hover:scale-105 transition-transform">
                        ${escapeHtml(bubbleText)}
                    </button>
                ` : ''}
                <button type="button" data-toggle-chat="${w.id}" aria-label="Abrir chat de ${w.name}" class="w-13 h-13 sm:w-14 sm:h-14 rounded-full text-white shadow-2xl hover:scale-110 transition-transform flex items-center justify-center text-2xl" style="background:${w.color};width:54px;height:54px">
                    <i class="${w.icon}"></i>
                </button>
            </div>
        </div>
    `).join('');

    root.querySelectorAll('[data-toggle-chat]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-toggle-chat');
            widgets.forEach(w => {
                const pop = document.getElementById(`chat-popover-${w.id}`);
                if (!pop) return;
                if (w.id === id) pop.classList.toggle('hidden');
                else pop.classList.add('hidden');
            });
        });
    });

    root.querySelectorAll('[data-close-chat]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-close-chat');
            document.getElementById(`chat-popover-${id}`)?.classList.add('hidden');
        });
    });
}

function applyPortfolioDesign(design) {
    const body = document.body;
    if (!body) return;
    const d = design && typeof design === 'object' ? design : {};

    const accent = d.accent || 'blue';
    const font = d.font || 'jakarta';
    const radius = d.radius || 'rounded';
    const density = d.density || 'balanced';
    const contactStyle = d.contactStyle || 'gradient';

    if (accent && accent !== 'blue') body.dataset.accent = accent;
    else delete body.dataset.accent;

    syncPortfolioRainbowClock(accent === 'rainbow');

    if (font && font !== 'jakarta') body.dataset.font = font;
    else delete body.dataset.font;

    if (radius && radius !== 'rounded') body.dataset.radius = radius;
    else delete body.dataset.radius;

    if (density && density !== 'balanced') body.dataset.density = density;
    else delete body.dataset.density;

    if (contactStyle && contactStyle !== 'gradient') body.dataset.contactStyle = contactStyle;
    else delete body.dataset.contactStyle;

    // Tema inicial por defecto solo si el visitante no eligió tema manual todavía (o si es vista previa de borrador)
    const isDraftPreview = new URLSearchParams(window.location.search).get('preview') === '1';
    if (d.defaultTheme && (isDraftPreview || !localStorage.getItem('theme'))) {
        const html = document.documentElement;
        if (d.defaultTheme === 'light') {
            html.classList.remove('dark');
        } else if (d.defaultTheme === 'dark') {
            html.classList.add('dark');
        } else if (d.defaultTheme === 'system') {
            const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
            html.classList.toggle('dark', prefersDark);
        }
        const isDark = html.classList.contains('dark');
        document.querySelectorAll('.theme-toggle-btn i').forEach(i => {
            i.className = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon text-indigo-600';
        });
        document.querySelectorAll('.theme-toggle-btn .theme-label').forEach(l => {
            l.textContent = isDark ? 'Modo Claro' : 'Modo Oscuro';
        });
    }

    // Tamaños de textos estandarizados
    applyPortfolioFontSizes(d.fontSizes);

    // Selector Multi-idioma opcional (Google Traductor)
    const multiLangEnabled = d.enableMultiLang !== false;
    document.getElementById('lang-selector-wrap')?.classList.toggle('hidden', !multiLangEnabled);
    document.getElementById('mobile-lang-selector-wrap')?.classList.toggle('hidden', !multiLangEnabled);
    if (multiLangEnabled) {
        initPortfolioGoogleTranslate();
    }
}

let rainbowRafId = null;
function syncPortfolioRainbowClock(enable) {
    if (rainbowRafId) {
        cancelAnimationFrame(rainbowRafId);
        rainbowRafId = null;
    }
    if (!enable) return;
    const startMs = performance.now();
    const tick = (now) => {
        // 22 grados/segundo (~16.3s ciclo completo: azul -> cian -> esmeralda -> ámbar -> rojo -> rosa -> violeta -> azul)
        const hue = (220 + ((now - startMs) / 1000) * 22) % 360;
        document.documentElement.style.setProperty('--rb-hue', hue.toFixed(1));
        rainbowRafId = requestAnimationFrame(tick);
    };
    rainbowRafId = requestAnimationFrame(tick);
}

const PORTFOLIO_FONT_SIZE_MAP = {
    heroTitle:    { sm: 'clamp(2rem, 3.6vw, 2.75rem)', md: 'clamp(2.25rem, 4.5vw, 3.75rem)', lg: 'clamp(2.75rem, 5.2vw, 4.35rem)', xl: 'clamp(3.1rem, 6vw, 4.9rem)' },
    heroRole:     { sm: '1.05rem', md: '1.35rem', lg: '1.6rem', xl: '1.85rem' },
    sectionTitle: { sm: '1.65rem', md: '2.15rem', lg: '2.55rem', xl: '2.95rem' },
    statValue:    { sm: '1.15rem', md: '1.45rem', lg: '1.75rem', xl: '2.05rem' },
    statLabel:    { sm: '0.68rem', md: '0.75rem', lg: '0.84rem', xl: '0.92rem' },
    techTitle:    { sm: '0.82rem', md: '0.92rem', lg: '1.04rem', xl: '1.16rem' },
    techSub:      { sm: '0.62rem', md: '0.68rem', lg: '0.76rem', xl: '0.84rem' },
    detailTitle:  { sm: '1rem',    md: '1.2rem',  lg: '1.42rem', xl: '1.65rem' },
    detailBody:   { sm: '0.78rem', md: '0.9rem',  lg: '1rem',    xl: '1.1rem' }
};

function applyPortfolioFontSizes(fontSizes) {
    const body = document.body;
    if (!body) return;
    if (!fontSizes || typeof fontSizes !== 'object') {
        delete body.dataset.fsActive;
        return;
    }
    const fs = {
        heroTitle: fontSizes.heroTitle || 'md',
        heroRole: fontSizes.heroRole || 'md',
        sectionTitle: fontSizes.sectionTitle || 'md',
        statCard: fontSizes.statCard || 'md',
        techCard: fontSizes.techCard || 'md',
        techDetail: fontSizes.techDetail || 'md'
    };
    const isAllDefault = Object.values(fs).every(v => v === 'md');
    if (isAllDefault) {
        delete body.dataset.fsActive;
        return;
    }
    body.dataset.fsActive = '1';
    body.style.setProperty('--fs-hero-title', PORTFOLIO_FONT_SIZE_MAP.heroTitle[fs.heroTitle] || PORTFOLIO_FONT_SIZE_MAP.heroTitle.md);
    body.style.setProperty('--fs-hero-role', PORTFOLIO_FONT_SIZE_MAP.heroRole[fs.heroRole] || PORTFOLIO_FONT_SIZE_MAP.heroRole.md);
    body.style.setProperty('--fs-section-title', PORTFOLIO_FONT_SIZE_MAP.sectionTitle[fs.sectionTitle] || PORTFOLIO_FONT_SIZE_MAP.sectionTitle.md);
    body.style.setProperty('--fs-stat-value', PORTFOLIO_FONT_SIZE_MAP.statValue[fs.statCard] || PORTFOLIO_FONT_SIZE_MAP.statValue.md);
    body.style.setProperty('--fs-stat-label', PORTFOLIO_FONT_SIZE_MAP.statLabel[fs.statCard] || PORTFOLIO_FONT_SIZE_MAP.statLabel.md);
    body.style.setProperty('--fs-tech-title', PORTFOLIO_FONT_SIZE_MAP.techTitle[fs.techCard] || PORTFOLIO_FONT_SIZE_MAP.techTitle.md);
    body.style.setProperty('--fs-tech-sub', PORTFOLIO_FONT_SIZE_MAP.techSub[fs.techCard] || PORTFOLIO_FONT_SIZE_MAP.techSub.md);
    body.style.setProperty('--fs-tech-detail-title', PORTFOLIO_FONT_SIZE_MAP.detailTitle[fs.techDetail] || PORTFOLIO_FONT_SIZE_MAP.detailTitle.md);
    body.style.setProperty('--fs-tech-detail-body', PORTFOLIO_FONT_SIZE_MAP.detailBody[fs.techDetail] || PORTFOLIO_FONT_SIZE_MAP.detailBody.md);
}

let googleTranslateBound = false;
function initPortfolioGoogleTranslate() {
    if (googleTranslateBound) return;
    googleTranslateBound = true;

    const desktopSel = document.getElementById('portfolio-lang-select');
    const mobileSel = document.getElementById('portfolio-lang-select-mobile');

    const getActiveCookieLang = () => {
        const m = document.cookie.match(/googtrans=\/es\/([^;]+)/);
        return m ? m[1] : 'es';
    };
    const current = getActiveCookieLang();
    if (desktopSel) desktopSel.value = current;
    if (mobileSel) mobileSel.value = current;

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
        if (desktopSel) desktopSel.value = lang;
        if (mobileSel) mobileSel.value = lang;
        const domain = window.location.hostname;
        if (lang === 'es') {
            document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
            if (domain && domain !== 'localhost') {
                document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${domain};`;
            }
            window.location.reload();
            return;
        }
        document.cookie = `googtrans=/es/${lang}; path=/;`;
        if (domain && domain !== 'localhost') {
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

    desktopSel?.addEventListener('change', (e) => setLang(e.target.value));
    mobileSel?.addEventListener('change', (e) => setLang(e.target.value));
}

function applyDynamicAreaLabels(data) {
    const p = data.personal || {};
    const corpus = [
        p.headline,
        p.roleSubtitle,
        data.summaryBase,
        ...(data.skillCategories || []).map(c => `${c.label} ${(c.skills || []).join(' ')}`),
        ...(data.projects || []).map(pr => `${pr.name} ${pr.categoryLabel} ${(pr.tech || []).join(' ')}`),
        ...(data.experiences || []).map(e => `${e.role} ${e.company}`)
    ].join(' ').toLowerCase();

    const setText = (id, text) => {
        const el = document.getElementById(id);
        if (el && text) el.textContent = text;
    };

    let preset = {
        skillsBadge: 'Habilidades & Herramientas',
        skillsTitle: 'Competencias & Herramientas',
        skillsSub: 'Herramientas, metodologías y competencias aplicadas activamente en proyectos y trabajo diario.',
        projectsBadge: 'Proyectos & Logros',
        projectsTitle: 'Proyectos destacados',
        expBadge: 'Experiencia Laboral',
        expTitle: 'Mi experiencia',
        eduBadge: 'Educación & Certificaciones',
        eduTitle: 'Formación académica y certificaciones',
        contactBadge: 'Hablemos'
    };

    if (/\b(react|node|java|python|javascript|typescript|sql|docker|aws|azure|inform[aá]tica|programador|software|full-?stack|ciberseguridad|qa|devops|cloud)\b/i.test(corpus)) {
        preset = {
            skillsBadge: 'Stack Tecnológico',
            skillsTitle: 'Tecnologías & Herramientas',
            skillsSub: 'Herramientas y tecnologías utilizadas activamente para diseñar y construir soluciones digitales.',
            projectsBadge: 'Proyectos Destacados',
            projectsTitle: 'Mis proyectos',
            expBadge: 'Experiencia Laboral',
            expTitle: 'Mi experiencia',
            eduBadge: 'Educación & Certificaciones',
            eduTitle: 'Formación académica y certificaciones',
            contactBadge: 'Hablemos'
        };
    } else if (/\b(dise[ñn]o|ux|ui|figma|photoshop|illustrator|marketing|branding|social media|contenido|publicidad|arquitectura)\b/i.test(corpus)) {
        preset = {
            skillsBadge: 'Herramientas & Especialidades',
            skillsTitle: 'Especialidades & Herramientas',
            skillsSub: 'Programas, disciplinas creativas y metodologías aplicadas en proyectos reales.',
            projectsBadge: 'Portfolio Creativo',
            projectsTitle: 'Trabajos y proyectos',
            expBadge: 'Trayectoria Profesional',
            expTitle: 'Mi trayectoria',
            eduBadge: 'Formación & Cursos',
            eduTitle: 'Estudios y especializaciones',
            contactBadge: 'Trabajemos juntos'
        };
    } else if (/\b(enfermer|medic|salud|kinesiolog|psicolog|nutrici|cl[ií]nic|odontolog|hospital|paciente)\b/i.test(corpus)) {
        preset = {
            skillsBadge: 'Competencias Clínicas',
            skillsTitle: 'Competencias & Especialidades',
            skillsSub: 'Áreas de atención, protocolos y habilidades aplicadas al cuidado y bienestar.',
            projectsBadge: 'Programas & Casos',
            projectsTitle: 'Iniciativas y programas',
            expBadge: 'Experiencia Clínica',
            expTitle: 'Trayectoria asistencial',
            eduBadge: 'Formación & Especialidades',
            eduTitle: 'Formación académica y cursos',
            contactBadge: 'Contacto Profesional'
        };
    } else if (/\b(administraci[oó]n|finanzas|contab|contador|recursos humanos|rr\.?hh|comercial|ventas|log[ií]stica|derecho|abogad|auditor)\b/i.test(corpus)) {
        preset = {
            skillsBadge: 'Competencias & Gestión',
            skillsTitle: 'Competencias & Herramientas',
            skillsSub: 'Herramientas de gestión, análisis y liderazgo aplicadas a resultados.',
            projectsBadge: 'Logros & Proyectos',
            projectsTitle: 'Hitos y proyectos clave',
            expBadge: 'Trayectoria Laboral',
            expTitle: 'Experiencia profesional',
            eduBadge: 'Educación & Diplomados',
            eduTitle: 'Formación académica y certificaciones',
            contactBadge: 'Conectemos'
        };
    } else if (/\b(docente|profesor|pedagog|educaci[oó]n|ense[ñn]anza|aula|colegio|escuela)\b/i.test(corpus)) {
        preset = {
            skillsBadge: 'Metodologías & Competencias',
            skillsTitle: 'Competencias Pedagógicas',
            skillsSub: 'Estrategias de enseñanza, herramientas educativas y acompañamiento formativo.',
            projectsBadge: 'Iniciativas Educativas',
            projectsTitle: 'Proyectos y talleres',
            expBadge: 'Experiencia Docente',
            expTitle: 'Trayectoria educativa',
            eduBadge: 'Formación Académica',
            eduTitle: 'Títulos y perfeccionamientos',
            contactBadge: 'Contacto'
        };
    }

    setText('badge-skills', preset.skillsBadge);
    setText('title-skills', preset.skillsTitle);
    setText('subtitle-skills', preset.skillsSub);
    setText('badge-projects', preset.projectsBadge);
    setText('title-projects', preset.projectsTitle);
    setText('badge-experience', preset.expBadge);
    setText('title-experience', preset.expTitle);
    setText('badge-education', preset.eduBadge);
    setText('title-education', preset.eduTitle);
    setText('badge-contact', preset.contactBadge);
}

function showEmptyTemplateMode() {
    document.getElementById('portfolio-main-content')?.classList.add('hidden');
    document.getElementById('template-onboarding-banner')?.classList.remove('hidden');
}

// ==================== INTERACTIVE WIDGETS ====================

function initDynamicTechDetail(techCards) {
    const container = document.getElementById('tech-detail-card');
    const cards = document.querySelectorAll('.tech-carousel-card[data-tech-id]');
    if (!container || !cards.length) return;
    const byId = new Map(techCards.map(t => [t.id, t]));
    let activeId = null;

    const close = () => {
        activeId = null;
        cards.forEach(c => c.classList.remove('active'));
        container.innerHTML = '';
    };

    cards.forEach(card => {
        card.addEventListener('click', () => {
            const id = card.getAttribute('data-tech-id');
            if (activeId === id) { close(); return; }
            const data = byId.get(id);
            if (!data) return;
            activeId = id;
            cards.forEach(c => c.classList.toggle('active', c.getAttribute('data-tech-id') === id));
            const col = getColor(data.color);

            container.innerHTML = `
                <div class="animate-detail-card mt-5 max-w-4xl mx-auto rounded-2xl p-6 bg-white dark:bg-slate-900/90 border-2 border-indigo-200 dark:border-slate-800 shadow-xl space-y-4">
                    <div class="flex items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div class="flex items-center gap-3.5">
                            <div class="w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${col.box}">
                                <i class="${escapeHtml(data.icon || 'fa-solid fa-code')}"></i>
                            </div>
                            <div>
                                <h4 class="text-lg font-bold text-slate-900 dark:text-white font-heading">${escapeHtml(data.name)}</h4>
                                <p class="text-xs text-slate-500 dark:text-slate-400 font-mono">${escapeHtml(data.subtitle || '')}</p>
                            </div>
                        </div>
                        <button type="button" id="close-tech-detail-btn" class="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white text-xs font-bold">✕</button>
                    </div>
                    <div class="grid md:grid-cols-2 gap-4 text-xs sm:text-sm">
                        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                            <p class="font-bold text-blue-600 dark:text-blue-400">¿Para qué sirve?</p>
                            <p class="text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(data.purpose || '')}</p>
                        </div>
                        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                            <p class="font-bold text-emerald-600 dark:text-emerald-400">Cómo la he utilizado</p>
                            <p class="text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(data.usage || '')}</p>
                        </div>
                    </div>
                </div>
            `;
            document.getElementById('close-tech-detail-btn')?.addEventListener('click', close);
        });
    });
}

function initHorizontalGridCarousel(trackId, prevId, nextId, counterId, cardSelector) {
    const track = document.getElementById(trackId);
    const prevBtn = document.getElementById(prevId);
    const nextBtn = document.getElementById(nextId);
    const counter = document.getElementById(counterId);
    if (!track) return;

    const cards = track.querySelectorAll(cardSelector);
    const totalCols = Math.max(1, Math.ceil(cards.length / 2));

    const getStep = () => {
        const card = track.querySelector(cardSelector);
        if (!card) return 260;
        const gap = parseFloat(window.getComputedStyle(track).columnGap) || 16;
        return card.offsetWidth + gap;
    };

    const update = () => {
        const step = getStep();
        const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
        let col = Math.min(Math.round(track.scrollLeft / step) + 1, totalCols);
        if (track.scrollLeft >= maxScroll - 10) col = totalCols;
        if (counter) counter.textContent = `${col} / ${totalCols}`;
        if (prevBtn) prevBtn.disabled = track.scrollLeft <= 10;
        if (nextBtn) nextBtn.disabled = track.scrollLeft >= maxScroll - 10;
    };

    prevBtn?.addEventListener('click', () => track.scrollBy({ left: -getStep(), behavior: 'smooth' }));
    nextBtn?.addEventListener('click', () => track.scrollBy({ left: getStep(), behavior: 'smooth' }));
    track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    window.addEventListener('resize', update);
    update();
}

function initProjectsSlider() {
    const track = document.getElementById('projects-carousel-track');
    const prevBtn = document.getElementById('project-prev-btn');
    const nextBtn = document.getElementById('project-next-btn');
    const counter = document.getElementById('projects-counter');
    if (!track) return;

    const cards = track.querySelectorAll('.project-card-item');
    const total = cards.length;
    const getStep = () => {
        if (!cards.length) return track.clientWidth;
        const gap = parseFloat(window.getComputedStyle(track).gap) || 16;
        return cards[0].offsetWidth + gap;
    };
    const update = () => {
        if (!total) return;
        const step = getStep();
        const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
        let idx = Math.min(Math.round(track.scrollLeft / step) + 1, total);
        if (track.scrollLeft >= maxScroll - 10) idx = total;
        if (counter) counter.textContent = `${idx} / ${total}`;
        if (prevBtn) prevBtn.disabled = track.scrollLeft <= 10;
        if (nextBtn) nextBtn.disabled = track.scrollLeft >= maxScroll - 10;
    };
    prevBtn?.addEventListener('click', () => track.scrollBy({ left: -getStep(), behavior: 'smooth' }));
    nextBtn?.addEventListener('click', () => track.scrollBy({ left: getStep(), behavior: 'smooth' }));
    track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    window.addEventListener('resize', update);
    update();
}

function initThemeAndMobileMenu() {
    const html = document.documentElement;
    const saved = localStorage.getItem('theme');
    if (saved === 'light') html.classList.remove('dark');
    else html.classList.add('dark');

    const syncThemeUI = () => {
        const isDark = html.classList.contains('dark');
        document.querySelectorAll('.theme-toggle-btn i').forEach(i => {
            i.className = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon text-indigo-600';
        });
        document.querySelectorAll('.theme-toggle-btn .theme-label').forEach(l => {
            l.textContent = isDark ? 'Modo Claro' : 'Modo Oscuro';
        });
    };
    syncThemeUI();

    document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            html.classList.toggle('dark');
            localStorage.setItem('theme', html.classList.contains('dark') ? 'dark' : 'light');
            syncThemeUI();
        });
    });

    const menuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    if (menuBtn && mobileMenu) {
        menuBtn.addEventListener('click', () => mobileMenu.classList.toggle('hidden'));
        mobileMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => mobileMenu.classList.add('hidden')));
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    initThemeAndMobileMenu();
    const data = await fetchPublicPortfolioData();
    document.getElementById('portfolio-loading-overlay')?.classList.add('hidden');
    if (data && data.personal?.fullName) {
        renderPortfolio(data);
    } else {
        showEmptyTemplateMode();
    }
});
