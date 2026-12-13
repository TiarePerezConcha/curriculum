// ============================================================================
// EDITOR VISUAL COMPLETO DE DATOS DEL CURRÍCULUM Y PORTFOLIO WEB
// - Secciones colapsables (<details>) con colores diferenciados e IDs para menú lateral
// - Botón "+ Agregar" accesible directamente en la cabecera al lado del título
// - Subida de archivos de Certificaciones / Cursos (PDF / Imagen comprimida) o URL
// - Preserva el estado abierto/cerrado de cada sección al agregar o eliminar ítems
// ============================================================================

import { storageService } from './storage-service.js';

function esc(str = '') {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function splitComma(val = '') {
    return String(val)
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
}

function splitLines(val = '') {
    return String(val)
        .split(/\r?\n/)
        .map(s => s.trim())
        .filter(Boolean);
}

function openDataUrlInNewTab(dataUrl) {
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

async function processCertificateFile(file) {
    if (!file) return null;
    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (!isImage && !isPdf) {
        throw new Error('Formato no soportado. Sube un archivo PDF, JPG, PNG o WebP.');
    }

    if (isImage) {
        // Comprimir imagen con Canvas para que pese poco en Cloud Firestore
        const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('Imagen inválida.'));
                img.onload = () => {
                    const maxDim = 1280;
                    let { width, height } = img;
                    if (width > maxDim || height > maxDim) {
                        const ratio = Math.min(maxDim / width, maxDim / height);
                        width = Math.round(width * ratio);
                        height = Math.round(height * ratio);
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    resolve(canvas.toDataURL('image/jpeg', 0.78));
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
        const sizeKb = Math.round((dataUrl.length * 0.75) / 1024);
        return { fileDataUrl: dataUrl, fileName: file.name, fileSizeKb: sizeKb };
    }

    // PDF: validar límite seguro para documento Firestore (1 MB máx total del doc)
    if (file.size > 260 * 1024) {
        throw new Error(
            `El PDF pesa ${Math.round(file.size / 1024)} KB (límite recomendado para incrustar en BD: 250 KB). ` +
            'Comprime el PDF o súbelo como imagen / enlace de Drive o Credly en el campo URL.'
        );
    }
    const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('No se pudo leer el archivo PDF.'));
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
    });
    return { fileDataUrl: dataUrl, fileName: file.name, fileSizeKb: Math.max(1, Math.round(file.size / 1024)) };
}

function captureOpenStates(root) {
    const map = {};
    root.querySelectorAll('details[id]').forEach(d => {
        map[d.id] = d.open;
    });
    return map;
}

function updateSidebarCounters(profile) {
    const setCount = (id, n) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(n);
    };
    setCount('nav-count-stats', (profile.portfolioStats || []).length);
    setCount('nav-count-experiences', (profile.experiences || []).length);
    setCount('nav-count-projects', (profile.projects || []).length);
    setCount('nav-count-skills', (profile.skillCategories || []).length);
    setCount('nav-count-education', (profile.education || []).length);
    setCount('nav-count-certifications', (profile.certifications || []).length);
    setCount('nav-count-languages', (profile.languages || []).length);
}

/**
 * Renderiza el editor visual completo dentro de #visual-profile-editor
 * y mantiene sincronizado el objeto `profile` en memoria.
 */
export function renderVisualProfileEditor(profile, onMutate, forcedOpenMap = null) {
    const root = document.getElementById('visual-profile-editor');
    if (!root) return;

    const prevOpen = forcedOpenMap || captureOpenStates(root);
    const hasPrev = Object.keys(prevOpen).length > 0;
    const isOpen = (id, defaultOpen = false) => (hasPrev && id in prevOpen ? prevOpen[id] : defaultOpen);

    const stats = profile.portfolioStats || [];
    const experiences = profile.experiences || [];
    const projects = profile.projects || [];
    const skillCategories = profile.skillCategories || [];
    const education = profile.education || [];
    const certifications = profile.certifications || [];
    const languages = profile.languages || [];

    updateSidebarCounters(profile);

    root.innerHTML = `
        <!-- 1. ESTADÍSTICAS / ETIQUETAS DEL PORTFOLIO (CYAN) -->
        <details id="sec-stats" class="profile-collapsible bg-white dark:bg-slate-900 border-2 border-cyan-500/35 border-l-8 border-l-cyan-500 rounded-3xl shadow-sm overflow-hidden" ${isOpen('sec-stats', false) ? 'open' : ''}>
            <summary class="cursor-pointer p-4 sm:p-5 bg-cyan-500/[0.07] dark:bg-cyan-500/[0.09] flex flex-wrap items-center justify-between gap-3">
                <div class="space-y-0.5">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="w-8 h-8 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center text-sm"><i class="fa-solid fa-chart-simple"></i></span>
                        <h3 class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">Etiquetas / Estadísticas del Portfolio</h3>
                        <span class="px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-800 dark:text-cyan-300 text-xs font-mono font-extrabold">${stats.length}</span>
                    </div>
                    <p class="text-xs text-slate-500 dark:text-slate-400 pl-10">Métricas destacadas del Hero (deja vacío si no quieres mostrarlas)</p>
                </div>
                <button type="button" id="btn-add-stat" class="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 whitespace-nowrap">
                    <i class="fa-solid fa-plus"></i> Agregar Etiqueta
                </button>
            </summary>
            <div class="p-4 sm:p-5 space-y-2.5">
                ${stats.length === 0 ? '<p class="text-xs text-slate-500 italic">Sin métricas todavía. Usa "+ Agregar Etiqueta" para crear una.</p>' : ''}
                ${stats.map((st, idx) => `
                    <div class="grid sm:grid-cols-12 gap-2 p-3 rounded-2xl bg-cyan-50/40 dark:bg-slate-800/50 border border-cyan-200/70 dark:border-slate-700 items-center">
                        <input data-stat-idx="${idx}" data-field="value" value="${esc(st.value)}" placeholder="Ej: +3 o ¡Siempre!" class="sm:col-span-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold">
                        <input data-stat-idx="${idx}" data-field="label" value="${esc(st.label)}" placeholder="Ej: Años de experiencia" class="sm:col-span-4 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm">
                        <select data-stat-idx="${idx}" data-field="icon" class="sm:col-span-3 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                            ${[
                                ['fa-solid fa-thumbs-up', '👍 Pulgar arriba'],
                                ['fa-regular fa-face-smile-beam', '😊 Cara sonriente'],
                                ['fa-solid fa-briefcase', '💼 Maletín'],
                                ['fa-solid fa-code-branch', '🔀 Proyectos'],
                                ['fa-solid fa-shield-halved', '🛡️ Escudo'],
                                ['fa-solid fa-rocket', '🚀 Cohete'],
                                ['fa-solid fa-award', '🏆 Logro'],
                                ['fa-solid fa-star', '⭐ Estrella']
                            ].map(([val, lbl]) => `<option value="${val}" ${st.icon === val ? 'selected' : ''}>${lbl}</option>`).join('')}
                        </select>
                        <select data-stat-idx="${idx}" data-field="color" class="sm:col-span-2 px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                            ${['blue', 'indigo', 'purple', 'cyan', 'emerald', 'amber'].map(c => `<option value="${c}" ${st.color === c ? 'selected' : ''}>${c}</option>`).join('')}
                        </select>
                        <button type="button" data-del-stat="${idx}" class="sm:col-span-1 px-2 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold">✕</button>
                    </div>
                `).join('')}
            </div>
        </details>

        <!-- 2. EXPERIENCIAS LABORALES (BLUE) -->
        <details id="sec-experiences" class="profile-collapsible bg-white dark:bg-slate-900 border-2 border-blue-500/35 border-l-8 border-l-blue-600 rounded-3xl shadow-sm overflow-hidden" ${isOpen('sec-experiences', false) ? 'open' : ''}>
            <summary class="cursor-pointer p-4 sm:p-5 bg-blue-500/[0.07] dark:bg-blue-500/[0.09] flex flex-wrap items-center justify-between gap-3">
                <div class="space-y-0.5">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center text-sm"><i class="fa-solid fa-briefcase"></i></span>
                        <h3 class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">Experiencias Laborales</h3>
                        <span class="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-800 dark:text-blue-300 text-xs font-mono font-extrabold">${experiences.length}</span>
                    </div>
                    <p class="text-xs text-slate-500 dark:text-slate-400 pl-10">Corrige empresas, cargos, fechas y logros (se usan en Portfolio y CV ATS)</p>
                </div>
                <button type="button" id="btn-add-exp" class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 whitespace-nowrap">
                    <i class="fa-solid fa-plus"></i> Agregar Experiencia
                </button>
            </summary>
            <div class="p-4 sm:p-5 space-y-3.5">
                ${experiences.length === 0 ? '<p class="text-xs text-slate-500 italic">Sin experiencias cargadas todavía. Usa "+ Agregar Experiencia".</p>' : ''}
                ${experiences.map((exp, idx) => `
                    <div class="p-4 rounded-2xl bg-blue-50/35 dark:bg-slate-800/40 border-2 border-blue-500/20 space-y-3">
                        <div class="flex items-center justify-between gap-2">
                            <span class="px-2.5 py-0.5 rounded-full bg-blue-600/15 text-blue-700 dark:text-blue-300 text-xs font-extrabold">Experiencia #${idx + 1}</span>
                            <button type="button" data-del-exp="${idx}" class="px-3 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold">
                                <i class="fa-solid fa-trash mr-1"></i> Eliminar
                            </button>
                        </div>
                        <div class="grid md:grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 dark:text-slate-400">Cargo / Rol</label>
                                <input data-exp-idx="${idx}" data-field="role" value="${esc(exp.role)}" placeholder="[Ingresa cargo]" class="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 dark:text-slate-400">Empresa / Organización</label>
                                <input data-exp-idx="${idx}" data-field="company" value="${esc(exp.company)}" placeholder="[Ingresa empresa]" class="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 dark:text-slate-400">Periodo</label>
                                <input data-exp-idx="${idx}" data-field="period" value="${esc(exp.period)}" placeholder="Ej: Ene 2024 – Actualidad" class="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 dark:text-slate-400">Ubicación</label>
                                <input data-exp-idx="${idx}" data-field="location" value="${esc(exp.location)}" placeholder="Ej: Santiago, Chile" class="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm">
                            </div>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 dark:text-slate-400">Logros / Funciones (1 viñeta por línea)</label>
                            <textarea data-exp-idx="${idx}" data-field="bullets" rows="3" placeholder="Describe tus logros principales, 1 por línea..." class="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm">${esc((exp.bullets || []).join('\n'))}</textarea>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 dark:text-slate-400">Etiquetas / Tecnologías (separadas por coma)</label>
                            <input data-exp-idx="${idx}" data-field="tags" value="${esc((exp.tags || []).join(', '))}" placeholder="Ej: React, Node.js, SQL, Scrum" class="w-full mt-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                        </div>
                    </div>
                `).join('')}
            </div>
        </details>

        <!-- 3. PROYECTOS TÉCNICOS (INDIGO) -->
        <details id="sec-projects" class="profile-collapsible bg-white dark:bg-slate-900 border-2 border-indigo-500/35 border-l-8 border-l-indigo-600 rounded-3xl shadow-sm overflow-hidden" ${isOpen('sec-projects', false) ? 'open' : ''}>
            <summary class="cursor-pointer p-4 sm:p-5 bg-indigo-500/[0.07] dark:bg-indigo-500/[0.09] flex flex-wrap items-center justify-between gap-3">
                <div class="space-y-0.5">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-sm"><i class="fa-solid fa-diagram-project"></i></span>
                        <h3 class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">Proyectos Técnicos</h3>
                        <span class="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 text-xs font-mono font-extrabold">${projects.length}</span>
                    </div>
                    <p class="text-xs text-slate-500 dark:text-slate-400 pl-10">Se muestran en el carrusel del Portfolio y se recomiendan en el Generador ATS</p>
                </div>
                <button type="button" id="btn-add-proj" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 whitespace-nowrap">
                    <i class="fa-solid fa-plus"></i> Agregar Proyecto
                </button>
            </summary>
            <div class="p-4 sm:p-5 space-y-3.5">
                ${projects.length === 0 ? '<p class="text-xs text-slate-500 italic">Sin proyectos todavía. Usa "+ Agregar Proyecto".</p>' : ''}
                ${projects.map((pr, idx) => `
                    <div class="p-4 rounded-2xl bg-indigo-50/35 dark:bg-slate-800/40 border-2 border-indigo-500/20 space-y-3">
                        <div class="flex items-center justify-between gap-2">
                            <span class="px-2.5 py-0.5 rounded-full bg-indigo-600/15 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">Proyecto #${idx + 1}</span>
                            <button type="button" data-del-proj="${idx}" class="px-3 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold">
                                <i class="fa-solid fa-trash mr-1"></i> Eliminar
                            </button>
                        </div>
                        <div class="grid md:grid-cols-3 gap-3">
                            <div class="md:col-span-2">
                                <label class="text-xs font-bold text-slate-600 dark:text-slate-400">Nombre del Proyecto</label>
                                <input data-proj-idx="${idx}" data-field="name" value="${esc(pr.name)}" placeholder="[Nombre del proyecto]" class="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 dark:text-slate-400">Tipo / Año</label>
                                <input data-proj-idx="${idx}" data-field="type" value="${esc(pr.type)}" placeholder="Ej: Proyecto 2026" class="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm">
                            </div>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 dark:text-slate-400">Descripción</label>
                            <textarea data-proj-idx="${idx}" data-field="description" rows="2" placeholder="Describe qué construiste y su impacto..." class="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm">${esc(pr.description)}</textarea>
                        </div>
                        <div class="grid md:grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 dark:text-slate-400">Tecnologías (separadas por coma)</label>
                                <input data-proj-idx="${idx}" data-field="tech" value="${esc((pr.tech || []).join(', '))}" placeholder="Ej: React, Node.js, PostgreSQL" class="w-full mt-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 dark:text-slate-400">Categoría visible</label>
                                <input data-proj-idx="${idx}" data-field="categoryLabel" value="${esc(pr.categoryLabel)}" placeholder="Ej: Full-Stack Web / Cloud / QA" class="w-full mt-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </details>

        <!-- 4. HABILIDADES TÉCNICAS (EMERALD) -->
        <details id="sec-skills" class="profile-collapsible bg-white dark:bg-slate-900 border-2 border-emerald-500/35 border-l-8 border-l-emerald-500 rounded-3xl shadow-sm overflow-hidden" ${isOpen('sec-skills', false) ? 'open' : ''}>
            <summary class="cursor-pointer p-4 sm:p-5 bg-emerald-500/[0.07] dark:bg-emerald-500/[0.09] flex flex-wrap items-center justify-between gap-3">
                <div class="space-y-0.5">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-sm"><i class="fa-solid fa-layer-group"></i></span>
                        <h3 class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">Habilidades Técnicas y Herramientas</h3>
                        <span class="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-mono font-extrabold">${skillCategories.length} bloques</span>
                    </div>
                    <p class="text-xs text-slate-500 dark:text-slate-400 pl-10">Categorías usadas para filtros ATS y habilidades técnicas/blandas</p>
                </div>
                <button type="button" id="btn-add-skillcat" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 whitespace-nowrap">
                    <i class="fa-solid fa-plus"></i> Agregar Categoría
                </button>
            </summary>
            <div class="p-4 sm:p-5 space-y-3">
                ${skillCategories.length === 0 ? '<p class="text-xs text-slate-500 italic">Sin bloques de habilidades todavía. Usa "+ Agregar Categoría".</p>' : ''}
                ${skillCategories.map((cat, idx) => `
                    <div class="p-3.5 rounded-2xl bg-emerald-50/35 dark:bg-slate-800/40 border border-emerald-500/25 space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <input data-skillcat-idx="${idx}" data-field="label" value="${esc(cat.label)}" placeholder="Ej: Backend & APIs" class="flex-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold">
                            <button type="button" data-del-skillcat="${idx}" class="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold">Eliminar</button>
                        </div>
                        <textarea data-skillcat-idx="${idx}" data-field="skills" rows="2" placeholder="Habilidades separadas por coma..." class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">${esc((cat.skills || []).join(', '))}</textarea>
                    </div>
                `).join('')}
            </div>
        </details>

        <!-- 5. EDUCACIÓN (AMBER) -->
        <details id="sec-education" class="profile-collapsible bg-white dark:bg-slate-900 border-2 border-amber-500/35 border-l-8 border-l-amber-500 rounded-3xl shadow-sm overflow-hidden" ${isOpen('sec-education', false) ? 'open' : ''}>
            <summary class="cursor-pointer p-4 sm:p-5 bg-amber-500/[0.07] dark:bg-amber-500/[0.09] flex flex-wrap items-center justify-between gap-3">
                <div class="space-y-0.5">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center text-sm"><i class="fa-solid fa-graduation-cap"></i></span>
                        <h3 class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">Educación</h3>
                        <span class="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 text-xs font-mono font-extrabold">${education.length}</span>
                    </div>
                    <p class="text-xs text-slate-500 dark:text-slate-400 pl-10">Carreras técnicas, universitarias, diplomados o formación académica</p>
                </div>
                <button type="button" id="btn-add-edu" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-sm flex items-center gap-1.5 whitespace-nowrap">
                    <i class="fa-solid fa-plus"></i> Agregar Estudio
                </button>
            </summary>
            <div class="p-4 sm:p-5 space-y-3">
                ${education.length === 0 ? '<p class="text-xs text-slate-500 italic">Sin estudios registrados todavía. Usa "+ Agregar Estudio".</p>' : ''}
                ${education.map((ed, idx) => `
                    <div class="p-3.5 rounded-2xl bg-amber-50/40 dark:bg-slate-800/40 border border-amber-500/25 space-y-2.5">
                        <div class="grid sm:grid-cols-12 gap-2 items-center">
                            <input data-edu-idx="${idx}" data-field="degree" value="${esc(ed.degree)}" placeholder="Título / Carrera" class="sm:col-span-4 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold">
                            <input data-edu-idx="${idx}" data-field="institution" value="${esc(ed.institution)}" placeholder="Institución" class="sm:col-span-3 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm">
                            <input data-edu-idx="${idx}" data-field="period" value="${esc(ed.period)}" placeholder="Periodo" class="sm:col-span-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                            <input data-edu-idx="${idx}" data-field="url" value="${esc(ed.url || '')}" placeholder="URL credencial (opcional)" class="sm:col-span-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                            <button type="button" data-del-edu="${idx}" class="sm:col-span-1 px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 text-xs font-bold">✕</button>
                        </div>
                        <input data-edu-idx="${idx}" data-field="details" value="${esc(ed.details)}" placeholder="Detalle opcional (mención, ramos clave, estado...)" class="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                        <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-amber-200/60 dark:border-slate-700/60">
                            <div class="flex flex-wrap items-center gap-2">
                                <label class="cursor-pointer px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5">
                                    <i class="fa-solid fa-paperclip"></i> ${(ed.fileDataUrl || ed.attachmentId) ? 'Cambiar archivo' : 'Subir archivo (PDF / JPG / PNG)'}
                                    <input type="file" data-edu-file="${idx}" accept=".pdf,image/*" class="hidden">
                                </label>
                                ${(ed.fileDataUrl || ed.attachmentId) ? `
                                    <span class="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1">
                                        <i class="fa-solid fa-file-circle-check"></i> ${esc(ed.fileName || 'Título adjunto')}${ed.fileSizeKb ? ` (${ed.fileSizeKb} KB)` : ''}
                                    </span>
                                    <button type="button" data-view-edu-file="${idx}" class="px-2.5 py-1 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-700 dark:text-blue-300 text-[11px] font-bold">
                                        <i class="fa-solid fa-eye mr-1"></i>Ver
                                    </button>
                                    <button type="button" data-remove-edu-file="${idx}" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-bold">
                                        Quitar archivo
                                    </button>
                                ` : '<span class="text-[11px] text-slate-400">Sin archivo adjunto (opcional)</span>'}
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </details>

        <!-- 6. CERTIFICACIONES Y CURSOS CON SUBIDA DE ARCHIVOS (ROSE) -->
        <details id="sec-certifications" class="profile-collapsible bg-white dark:bg-slate-900 border-2 border-rose-500/35 border-l-8 border-l-rose-500 rounded-3xl shadow-sm overflow-hidden" ${isOpen('sec-certifications', false) ? 'open' : ''}>
            <summary class="cursor-pointer p-4 sm:p-5 bg-rose-500/[0.07] dark:bg-rose-500/[0.09] flex flex-wrap items-center justify-between gap-3">
                <div class="space-y-0.5">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center text-sm"><i class="fa-solid fa-certificate"></i></span>
                        <h3 class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">Certificaciones y Cursos</h3>
                        <span class="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-800 dark:text-rose-300 text-xs font-mono font-extrabold">${certifications.length}</span>
                    </div>
                    <p class="text-xs text-slate-500 dark:text-slate-400 pl-10">Puedes adjuntar el archivo del diploma (PDF/Imagen) o pegar un enlace verificable</p>
                </div>
                <button type="button" id="btn-add-cert" class="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 whitespace-nowrap">
                    <i class="fa-solid fa-plus"></i> Agregar Certificación
                </button>
            </summary>
            <div class="p-4 sm:p-5 space-y-3">
                ${certifications.length === 0 ? '<p class="text-xs text-slate-500 italic">Sin certificaciones todavía. Usa "+ Agregar Certificación".</p>' : ''}
                ${certifications.map((c, idx) => `
                    <div class="p-3.5 rounded-2xl bg-rose-50/35 dark:bg-slate-800/40 border border-rose-500/25 space-y-2.5">
                        <div class="grid sm:grid-cols-12 gap-2 items-center">
                            <input data-cert-idx="${idx}" data-field="name" value="${esc(c.name)}" placeholder="Nombre del curso o certificación" class="sm:col-span-5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold">
                            <input data-cert-idx="${idx}" data-field="issuer" value="${esc(c.issuer)}" placeholder="Institución / Emisor y año" class="sm:col-span-4 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm">
                            <input data-cert-idx="${idx}" data-field="url" value="${esc(c.url || '')}" placeholder="URL credencial (opcional)" class="sm:col-span-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                            <button type="button" data-del-cert="${idx}" class="sm:col-span-1 px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 text-xs font-bold">✕</button>
                        </div>
                        <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-rose-200/50 dark:border-slate-700/60">
                            <div class="flex flex-wrap items-center gap-2">
                                <label class="cursor-pointer px-3 py-1.5 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5">
                                    <i class="fa-solid fa-paperclip"></i> ${(c.fileDataUrl || c.attachmentId) ? 'Cambiar archivo' : 'Subir archivo (PDF / JPG / PNG)'}
                                    <input type="file" data-cert-file="${idx}" accept=".pdf,image/*" class="hidden">
                                </label>
                                ${(c.fileDataUrl || c.attachmentId) ? `
                                    <span class="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1">
                                        <i class="fa-solid fa-file-circle-check"></i> ${esc(c.fileName || 'Certificado adjunto')}${c.fileSizeKb ? ` (${c.fileSizeKb} KB)` : ''}
                                    </span>
                                    <button type="button" data-view-cert-file="${idx}" class="px-2.5 py-1 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-700 dark:text-blue-300 text-[11px] font-bold">
                                        <i class="fa-solid fa-eye mr-1"></i>Ver
                                    </button>
                                    <button type="button" data-remove-cert-file="${idx}" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-bold">
                                        Quitar archivo
                                    </button>
                                ` : '<span class="text-[11px] text-slate-400">Sin archivo adjunto (opcional)</span>'}
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </details>

        <!-- 7. IDIOMAS (TEAL) -->
        <details id="sec-languages" class="profile-collapsible bg-white dark:bg-slate-900 border-2 border-teal-500/35 border-l-8 border-l-teal-500 rounded-3xl shadow-sm overflow-hidden" ${isOpen('sec-languages', false) ? 'open' : ''}>
            <summary class="cursor-pointer p-4 sm:p-5 bg-teal-500/[0.07] dark:bg-teal-500/[0.09] flex flex-wrap items-center justify-between gap-3">
                <div class="space-y-0.5">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="w-8 h-8 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center text-sm"><i class="fa-solid fa-language"></i></span>
                        <h3 class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">Idiomas</h3>
                        <span class="px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-800 dark:text-teal-300 text-xs font-mono font-extrabold">${languages.length}</span>
                    </div>
                    <p class="text-xs text-slate-500 dark:text-slate-400 pl-10">Idiomas y nivel manejado (ej: Nativo, Intermedio B1/B2, Técnico)</p>
                </div>
                <button type="button" id="btn-add-lang" class="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 whitespace-nowrap">
                    <i class="fa-solid fa-plus"></i> Agregar Idioma
                </button>
            </summary>
            <div class="p-4 sm:p-5 space-y-2.5">
                ${languages.length === 0 ? '<p class="text-xs text-slate-500 italic">Sin idiomas registrados todavía. Usa "+ Agregar Idioma".</p>' : ''}
                ${languages.map((ln, idx) => `
                    <div class="grid sm:grid-cols-12 gap-2 p-3 rounded-2xl bg-teal-50/40 dark:bg-slate-800/40 border border-teal-500/25 items-center">
                        <input data-lang-idx="${idx}" data-field="language" value="${esc(ln.language)}" placeholder="Idioma (ej: Inglés)" class="sm:col-span-5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold">
                        <input data-lang-idx="${idx}" data-field="level" value="${esc(ln.level)}" placeholder="Nivel (ej: Intermedio técnico)" class="sm:col-span-6 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm">
                        <button type="button" data-del-lang="${idx}" class="sm:col-span-1 px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 text-xs font-bold">✕</button>
                    </div>
                `).join('')}
            </div>
        </details>
    `;

    const syncJson = () => {
        updateSidebarCounters(profile);
        if (typeof onMutate === 'function') onMutate();
    };

    const rerenderOpening = (sectionId) => {
        const states = captureOpenStates(root);
        states[sectionId] = true;
        renderVisualProfileEditor(profile, onMutate, states);
        syncJson();
    };

    // Helper para evitar que hacer clic en "+ Agregar" dentro de <summary> colapse el <details>
    const bindAddBtn = (btnId, sectionId, addFn) => {
        const btn = root.querySelector(`#${btnId}`);
        if (!btn) return;
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            addFn();
            rerenderOpening(sectionId);
        });
    };

    // Stats
    root.querySelectorAll('[data-stat-idx]').forEach(el => {
        el.addEventListener('input', () => {
            profile.portfolioStats[Number(el.dataset.statIdx)][el.dataset.field] = el.value;
            syncJson();
        });
    });
    root.querySelectorAll('[data-del-stat]').forEach(btn => {
        btn.addEventListener('click', () => {
            profile.portfolioStats.splice(Number(btn.dataset.delStat), 1);
            renderVisualProfileEditor(profile, onMutate);
            syncJson();
        });
    });
    bindAddBtn('btn-add-stat', 'sec-stats', () => {
        profile.portfolioStats = profile.portfolioStats || [];
        profile.portfolioStats.push({ value: '', label: '', icon: 'fa-solid fa-star', color: 'blue' });
    });

    // Experiences
    root.querySelectorAll('[data-exp-idx]').forEach(el => {
        el.addEventListener('input', () => {
            const i = Number(el.dataset.expIdx);
            const f = el.dataset.field;
            if (f === 'bullets') profile.experiences[i].bullets = splitLines(el.value);
            else if (f === 'tags') {
                profile.experiences[i].tags = splitComma(el.value);
                profile.experiences[i].keywords = splitComma(el.value);
            } else {
                profile.experiences[i][f] = el.value;
            }
            syncJson();
        });
    });
    root.querySelectorAll('[data-del-exp]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (!confirm('¿Eliminar esta experiencia?')) return;
            profile.experiences.splice(Number(btn.dataset.delExp), 1);
            renderVisualProfileEditor(profile, onMutate);
            syncJson();
        });
    });
    bindAddBtn('btn-add-exp', 'sec-experiences', () => {
        profile.experiences = profile.experiences || [];
        profile.experiences.unshift({
            id: `exp-${Date.now()}`,
            role: '',
            company: '',
            period: '',
            location: profile.personal?.location || '',
            bullets: [],
            tags: [],
            keywords: [],
            tracks: ['fullstack']
        });
    });

    // Projects
    root.querySelectorAll('[data-proj-idx]').forEach(el => {
        el.addEventListener('input', () => {
            const i = Number(el.dataset.projIdx);
            const f = el.dataset.field;
            if (f === 'tech') {
                profile.projects[i].tech = splitComma(el.value);
                profile.projects[i].keywords = splitComma(el.value);
            } else {
                profile.projects[i][f] = el.value;
            }
            syncJson();
        });
    });
    root.querySelectorAll('[data-del-proj]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (!confirm('¿Eliminar este proyecto?')) return;
            profile.projects.splice(Number(btn.dataset.delProj), 1);
            renderVisualProfileEditor(profile, onMutate);
            syncJson();
        });
    });
    bindAddBtn('btn-add-proj', 'sec-projects', () => {
        profile.projects = profile.projects || [];
        profile.projects.unshift({
            id: `proj-${Date.now()}`,
            name: '',
            type: 'Proyecto',
            categoryLabel: 'Proyecto Técnico',
            description: '',
            tech: [],
            keywords: [],
            tracks: ['fullstack'],
            color: 'indigo',
            icon: 'fa-solid fa-code'
        });
    });

    // Skill Categories
    root.querySelectorAll('[data-skillcat-idx]').forEach(el => {
        el.addEventListener('input', () => {
            const i = Number(el.dataset.skillcatIdx);
            if (el.dataset.field === 'skills') {
                profile.skillCategories[i].skills = splitComma(el.value);
            } else {
                profile.skillCategories[i].label = el.value;
            }
            syncJson();
        });
    });
    root.querySelectorAll('[data-del-skillcat]').forEach(btn => {
        btn.addEventListener('click', () => {
            profile.skillCategories.splice(Number(btn.dataset.delSkillcat), 1);
            renderVisualProfileEditor(profile, onMutate);
            syncJson();
        });
    });
    bindAddBtn('btn-add-skillcat', 'sec-skills', () => {
        profile.skillCategories = profile.skillCategories || [];
        profile.skillCategories.push({ id: `cat-${Date.now()}`, label: 'Nueva Categoría', skills: [] });
    });

    // Education
    root.querySelectorAll('[data-edu-idx]').forEach(el => {
        el.addEventListener('input', () => {
            profile.education[Number(el.dataset.eduIdx)][el.dataset.field] = el.value;
            syncJson();
        });
    });
    root.querySelectorAll('[data-del-edu]').forEach(btn => {
        btn.addEventListener('click', () => {
            profile.education.splice(Number(btn.dataset.delEdu), 1);
            renderVisualProfileEditor(profile, onMutate);
            syncJson();
        });
    });
    root.querySelectorAll('[data-edu-file]').forEach(input => {
        input.addEventListener('change', async () => {
            const idx = Number(input.dataset.eduFile);
            const file = input.files?.[0];
            if (!file) return;
            try {
                const processed = await processCertificateFile(file);
                if (processed) {
                    profile.education[idx].fileDataUrl = processed.fileDataUrl;
                    profile.education[idx].fileName = processed.fileName;
                    profile.education[idx].fileSizeKb = processed.fileSizeKb;
                    rerenderOpening('sec-education');
                }
            } catch (err) {
                alert(err.message);
            } finally {
                input.value = '';
            }
        });
    });
    root.querySelectorAll('[data-view-edu-file]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const ed = profile.education[Number(btn.dataset.viewEduFile)];
            if (ed?.fileDataUrl) {
                openDataUrlInNewTab(ed.fileDataUrl);
            } else if (ed?.attachmentId) {
                const att = await storageService.loadPublicAttachment(ed.attachmentId);
                if (att?.fileDataUrl) openDataUrlInNewTab(att.fileDataUrl);
            }
        });
    });
    root.querySelectorAll('[data-remove-edu-file]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.removeEduFile);
            delete profile.education[idx].fileDataUrl;
            delete profile.education[idx].attachmentId;
            delete profile.education[idx].fileName;
            delete profile.education[idx].fileSizeKb;
            rerenderOpening('sec-education');
        });
    });
    bindAddBtn('btn-add-edu', 'sec-education', () => {
        profile.education = profile.education || [];
        profile.education.unshift({ id: `edu-${Date.now()}`, degree: '', institution: '', period: '', url: '', details: '' });
    });

    // Certifications + File Upload
    root.querySelectorAll('[data-cert-idx]').forEach(el => {
        el.addEventListener('input', () => {
            profile.certifications[Number(el.dataset.certIdx)][el.dataset.field] = el.value;
            syncJson();
        });
    });
    root.querySelectorAll('[data-del-cert]').forEach(btn => {
        btn.addEventListener('click', () => {
            profile.certifications.splice(Number(btn.dataset.delCert), 1);
            renderVisualProfileEditor(profile, onMutate);
            syncJson();
        });
    });
    root.querySelectorAll('[data-cert-file]').forEach(input => {
        input.addEventListener('change', async () => {
            const idx = Number(input.dataset.certFile);
            const file = input.files?.[0];
            if (!file) return;
            try {
                const processed = await processCertificateFile(file);
                if (processed) {
                    profile.certifications[idx].fileDataUrl = processed.fileDataUrl;
                    profile.certifications[idx].fileName = processed.fileName;
                    profile.certifications[idx].fileSizeKb = processed.fileSizeKb;
                    if (!profile.certifications[idx].name) {
                        profile.certifications[idx].name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
                    }
                    rerenderOpening('sec-certifications');
                }
            } catch (err) {
                alert(err.message);
            } finally {
                input.value = '';
            }
        });
    });
    root.querySelectorAll('[data-view-cert-file]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const cert = profile.certifications[Number(btn.dataset.viewCertFile)];
            if (cert?.fileDataUrl) {
                openDataUrlInNewTab(cert.fileDataUrl);
            } else if (cert?.attachmentId) {
                const att = await storageService.loadPublicAttachment(cert.attachmentId);
                if (att?.fileDataUrl) openDataUrlInNewTab(att.fileDataUrl);
            }
        });
    });
    root.querySelectorAll('[data-remove-cert-file]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.removeCertFile);
            delete profile.certifications[idx].fileDataUrl;
            delete profile.certifications[idx].attachmentId;
            delete profile.certifications[idx].fileName;
            delete profile.certifications[idx].fileSizeKb;
            rerenderOpening('sec-certifications');
        });
    });
    bindAddBtn('btn-add-cert', 'sec-certifications', () => {
        profile.certifications = profile.certifications || [];
        profile.certifications.unshift({ name: '', issuer: '', url: '', icon: 'fa-solid fa-certificate', color: 'rose' });
    });

    // Languages
    root.querySelectorAll('[data-lang-idx]').forEach(el => {
        el.addEventListener('input', () => {
            profile.languages[Number(el.dataset.langIdx)][el.dataset.field] = el.value;
            syncJson();
        });
    });
    root.querySelectorAll('[data-del-lang]').forEach(btn => {
        btn.addEventListener('click', () => {
            profile.languages.splice(Number(btn.dataset.delLang), 1);
            renderVisualProfileEditor(profile, onMutate);
            syncJson();
        });
    });
    bindAddBtn('btn-add-lang', 'sec-languages', () => {
        profile.languages = profile.languages || [];
        profile.languages.push({ language: '', level: '' });
    });
}
