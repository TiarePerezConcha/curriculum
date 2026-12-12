// ============================================================================
// EDITOR VISUAL COMPLETO DE DATOS DEL CURRÍCULUM Y PORTFOLIO WEB
// Permite corregir, editar, agregar o eliminar sin tocar JSON:
//   - Datos personales, imagen, bio, resumen y etiquetas/stats
//   - Experiencias laborales (con sus viñetas y etiquetas)
//   - Proyectos técnicos (con stack y descripción)
//   - Habilidades técnicas (categorías) y Herramientas (carrusel)
//   - Educación, Certificaciones e Idiomas
// ============================================================================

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

/**
 * Renderiza el editor visual completo dentro de #visual-profile-editor
 * y mantiene sincronizado el objeto `profile` en memoria.
 */
export function renderVisualProfileEditor(profile, onMutate) {
    const root = document.getElementById('visual-profile-editor');
    if (!root) return;

    const stats = profile.portfolioStats || [];
    const experiences = profile.experiences || [];
    const projects = profile.projects || [];
    const skillCategories = profile.skillCategories || [];
    const education = profile.education || [];
    const certifications = profile.certifications || [];
    const languages = profile.languages || [];

    root.innerHTML = `
        <!-- 1. ESTADÍSTICAS / ETIQUETAS DEL HERO -->
        <details class="bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3" open>
            <summary class="cursor-pointer flex items-center justify-between gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                <span class="flex items-center gap-2"><i class="fa-solid fa-chart-simple text-cyan-500"></i> Etiquetas / Estadísticas del Portfolio (${stats.length})</span>
                <span class="text-xs font-normal text-slate-500">Deja vacío si no quieres mostrar métricas</span>
            </summary>
            <div class="space-y-2.5 pt-2">
                ${stats.map((st, idx) => `
                    <div class="grid sm:grid-cols-12 gap-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 items-center">
                        <input data-stat-idx="${idx}" data-field="value" value="${esc(st.value)}" placeholder="Ej: +3" class="sm:col-span-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold">
                        <input data-stat-idx="${idx}" data-field="label" value="${esc(st.label)}" placeholder="Ej: Años de experiencia" class="sm:col-span-6 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                        <select data-stat-idx="${idx}" data-field="color" class="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                            ${['blue', 'indigo', 'purple', 'cyan', 'emerald', 'amber'].map(c => `<option value="${c}" ${st.color === c ? 'selected' : ''}>${c}</option>`).join('')}
                        </select>
                        <button type="button" data-del-stat="${idx}" class="sm:col-span-2 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold">Eliminar</button>
                    </div>
                `).join('')}
                <button type="button" id="btn-add-stat" class="px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-800 dark:text-cyan-300 text-xs font-bold">
                    <i class="fa-solid fa-plus mr-1"></i> Agregar Etiqueta / Métrica
                </button>
            </div>
        </details>

        <!-- 2. EXPERIENCIAS LABORALES -->
        <details class="bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3" open>
            <summary class="cursor-pointer flex items-center justify-between gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                <span class="flex items-center gap-2"><i class="fa-solid fa-briefcase text-blue-500"></i> Experiencias Laborales (${experiences.length})</span>
                <span class="text-xs font-normal text-slate-500">Corrige empresas, cargos, fechas y logros</span>
            </summary>
            <div class="space-y-3 pt-2">
                ${experiences.map((exp, idx) => `
                    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border-2 border-blue-500/20 space-y-3">
                        <div class="flex items-center justify-between gap-2">
                            <span class="px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 text-xs font-bold">Experiencia #${idx + 1}</span>
                            <button type="button" data-del-exp="${idx}" class="px-3 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold">
                                <i class="fa-solid fa-trash mr-1"></i> Eliminar
                            </button>
                        </div>
                        <div class="grid md:grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-500">Cargo / Rol</label>
                                <input data-exp-idx="${idx}" data-field="role" value="${esc(exp.role)}" placeholder="[Ingresa cargo]" class="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-500">Empresa / Organización</label>
                                <input data-exp-idx="${idx}" data-field="company" value="${esc(exp.company)}" placeholder="[Ingresa empresa]" class="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-500">Periodo</label>
                                <input data-exp-idx="${idx}" data-field="period" value="${esc(exp.period)}" placeholder="Ej: Ene 2024 – Actualidad" class="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-500">Ubicación</label>
                                <input data-exp-idx="${idx}" data-field="location" value="${esc(exp.location)}" placeholder="Ej: Santiago, Chile" class="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                            </div>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-500">Etiquetas / Tecnologías (separadas por coma)</label>
                            <input data-exp-idx="${idx}" data-field="tags" value="${esc((exp.tags || exp.keywords?.slice(0, 5) || []).join(', '))}" placeholder="React, Node.js, PostgreSQL" class="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-500">Logros / Responsabilidades (una viñeta por línea)</label>
                            <textarea data-exp-idx="${idx}" data-field="bullets" rows="3" placeholder="Escribe cada logro en una línea separada..." class="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">${esc((exp.bullets || []).join('\n'))}</textarea>
                        </div>
                    </div>
                `).join('')}
                <button type="button" id="btn-add-exp" class="px-4 py-2 rounded-xl bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-700 dark:text-blue-300 text-xs font-bold">
                    <i class="fa-solid fa-plus mr-1"></i> Agregar Experiencia Laboral
                </button>
            </div>
        </details>

        <!-- 3. PROYECTOS TÉCNICOS -->
        <details class="bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3" open>
            <summary class="cursor-pointer flex items-center justify-between gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                <span class="flex items-center gap-2"><i class="fa-solid fa-diagram-project text-indigo-500"></i> Proyectos (${projects.length})</span>
                <span class="text-xs font-normal text-slate-500">Se muestran en el Portfolio y en el Generador ATS</span>
            </summary>
            <div class="space-y-3 pt-2">
                ${projects.map((pr, idx) => `
                    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border-2 border-indigo-500/20 space-y-3">
                        <div class="flex items-center justify-between gap-2">
                            <span class="px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-bold">Proyecto #${idx + 1}</span>
                            <button type="button" data-del-proj="${idx}" class="px-3 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold">
                                <i class="fa-solid fa-trash mr-1"></i> Eliminar
                            </button>
                        </div>
                        <div class="grid md:grid-cols-3 gap-3">
                            <div class="md:col-span-2">
                                <label class="text-xs font-bold text-slate-500">Nombre del proyecto</label>
                                <input data-proj-idx="${idx}" data-field="name" value="${esc(pr.name)}" placeholder="[Ingresa nombre del proyecto]" class="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-500">Estado / Tipo</label>
                                <input data-proj-idx="${idx}" data-field="type" value="${esc(pr.type || '')}" placeholder="Implementado / Académico" class="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                            </div>
                        </div>
                        <div class="grid md:grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-500">Etiqueta de área</label>
                                <input data-proj-idx="${idx}" data-field="categoryLabel" value="${esc(pr.categoryLabel || '')}" placeholder="Full-Stack Web / Cloud / QA" class="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-500">Tecnologías / Herramientas (separadas por coma)</label>
                                <input data-proj-idx="${idx}" data-field="tech" value="${esc((pr.tech || []).join(', '))}" placeholder="React, Node.js, PostgreSQL" class="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                            </div>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-500">Descripción</label>
                            <textarea data-proj-idx="${idx}" data-field="description" rows="2" placeholder="Describe qué construiste y qué problema resuelve..." class="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">${esc(pr.description || '')}</textarea>
                        </div>
                    </div>
                `).join('')}
                <button type="button" id="btn-add-proj" class="px-4 py-2 rounded-xl bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                    <i class="fa-solid fa-plus mr-1"></i> Agregar Proyecto
                </button>
            </div>
        </details>

        <!-- 4. HABILIDADES TÉCNICAS (CATEGORÍAS) -->
        <details class="bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3" open>
            <summary class="cursor-pointer flex items-center justify-between gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                <span class="flex items-center gap-2"><i class="fa-solid fa-microchip text-emerald-500"></i> Habilidades Técnicas y Herramientas (${skillCategories.length} bloques)</span>
                <span class="text-xs font-normal text-slate-500">Usadas para filtros ATS y Portfolio</span>
            </summary>
            <div class="space-y-3 pt-2">
                ${skillCategories.map((cat, idx) => `
                    <div class="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-500/25 space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <input data-skillcat-idx="${idx}" data-field="label" value="${esc(cat.label)}" placeholder="Nombre de categoría (ej: Frontend & UI)" class="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold">
                            <button type="button" data-del-skillcat="${idx}" class="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold">Eliminar</button>
                        </div>
                        <input data-skillcat-idx="${idx}" data-field="skills" value="${esc((cat.skills || []).join(', '))}" placeholder="Habilidades separadas por coma..." class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                    </div>
                `).join('')}
                <button type="button" id="btn-add-skillcat" class="px-4 py-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                    <i class="fa-solid fa-plus mr-1"></i> Agregar Bloque de Habilidades
                </button>
            </div>
        </details>

        <!-- 5. EDUCACIÓN, CERTIFICACIONES E IDIOMAS -->
        <details class="bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-4">
            <summary class="cursor-pointer flex items-center justify-between gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                <span class="flex items-center gap-2"><i class="fa-solid fa-graduation-cap text-purple-500"></i> Educación (${education.length}), Certificaciones (${certifications.length}) e Idiomas (${languages.length})</span>
            </summary>

            <!-- Educación -->
            <div class="space-y-2.5 pt-2">
                <p class="text-xs font-extrabold uppercase text-purple-600 dark:text-purple-400">Formación Académica</p>
                ${education.map((ed, idx) => `
                    <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
                        <div class="grid md:grid-cols-3 gap-2">
                            <input data-edu-idx="${idx}" data-field="degree" value="${esc(ed.degree)}" placeholder="Carrera / Título" class="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold">
                            <input data-edu-idx="${idx}" data-field="institution" value="${esc(ed.institution)}" placeholder="Institución" class="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                            <div class="flex gap-2">
                                <input data-edu-idx="${idx}" data-field="period" value="${esc(ed.period)}" placeholder="2024 – 2027" class="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                                <button type="button" data-del-edu="${idx}" class="px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 text-xs font-bold">✕</button>
                            </div>
                        </div>
                        <input data-edu-idx="${idx}" data-field="details" value="${esc(ed.details || '')}" placeholder="Descripción breve (opcional)" class="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    </div>
                `).join('')}
                <button type="button" id="btn-add-edu" class="px-3.5 py-1.5 rounded-xl bg-purple-500/15 text-purple-700 dark:text-purple-300 text-xs font-bold">+ Agregar Estudio</button>
            </div>

            <!-- Certificaciones -->
            <div class="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                <p class="text-xs font-extrabold uppercase text-amber-600 dark:text-amber-400">Certificaciones</p>
                ${certifications.map((c, idx) => `
                    <div class="grid sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        <input data-cert-idx="${idx}" data-field="name" value="${esc(c.name)}" placeholder="Nombre del certificado" class="sm:col-span-6 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold">
                        <input data-cert-idx="${idx}" data-field="issuer" value="${esc(c.issuer)}" placeholder="Entidad emisora" class="sm:col-span-4 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                        <button type="button" data-del-cert="${idx}" class="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 text-xs font-bold">Eliminar</button>
                    </div>
                `).join('')}
                <button type="button" id="btn-add-cert" class="px-3.5 py-1.5 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold">+ Agregar Certificación</button>
            </div>

            <!-- Idiomas -->
            <div class="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                <p class="text-xs font-extrabold uppercase text-teal-600 dark:text-teal-400">Idiomas</p>
                ${languages.map((l, idx) => `
                    <div class="grid sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        <input data-lang-idx="${idx}" data-field="language" value="${esc(l.language)}" placeholder="Idioma (ej: Español)" class="sm:col-span-4 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold">
                        <input data-lang-idx="${idx}" data-field="level" value="${esc(l.level)}" placeholder="Nivel (ej: Nativo / Intermedio)" class="sm:col-span-6 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm">
                        <button type="button" data-del-lang="${idx}" class="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 text-xs font-bold">Eliminar</button>
                    </div>
                `).join('')}
                <button type="button" id="btn-add-lang" class="px-3.5 py-1.5 rounded-xl bg-teal-500/15 text-teal-700 dark:text-teal-300 text-xs font-bold">+ Agregar Idioma</button>
            </div>
        </details>
    `;

    // Wire inputs & buttons
    const syncJson = () => { if (typeof onMutate === 'function') onMutate(); };

    // Stats
    root.querySelectorAll('[data-stat-idx]').forEach(el => {
        el.addEventListener('input', () => {
            const i = Number(el.dataset.statIdx);
            profile.portfolioStats[i][el.dataset.field] = el.value;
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
    root.querySelector('#btn-add-stat')?.addEventListener('click', () => {
        profile.portfolioStats = profile.portfolioStats || [];
        profile.portfolioStats.push({ value: '+1', label: 'Nueva métrica', icon: 'fa-solid fa-star', color: 'blue' });
        renderVisualProfileEditor(profile, onMutate);
        syncJson();
    });

    // Experiences
    root.querySelectorAll('[data-exp-idx]').forEach(el => {
        el.addEventListener('input', () => {
            const i = Number(el.dataset.expIdx);
            const f = el.dataset.field;
            if (f === 'bullets') {
                profile.experiences[i].bullets = splitLines(el.value);
            } else if (f === 'tags') {
                const arr = splitComma(el.value);
                profile.experiences[i].tags = arr;
                profile.experiences[i].keywords = arr.map(t => t.toLowerCase());
            } else {
                profile.experiences[i][f] = el.value;
            }
            syncJson();
        });
    });
    root.querySelectorAll('[data-del-exp]').forEach(btn => {
        btn.addEventListener('click', () => {
            profile.experiences.splice(Number(btn.dataset.delExp), 1);
            renderVisualProfileEditor(profile, onMutate);
            syncJson();
        });
    });
    root.querySelector('#btn-add-exp')?.addEventListener('click', () => {
        profile.experiences = profile.experiences || [];
        profile.experiences.unshift({
            id: `exp-${Date.now()}`,
            role: '',
            company: '',
            location: '',
            period: '',
            startYear: new Date().getFullYear(),
            priority: 8,
            category: ['fullstack'],
            keywords: [],
            tags: [],
            bullets: []
        });
        renderVisualProfileEditor(profile, onMutate);
        syncJson();
    });

    // Projects
    root.querySelectorAll('[data-proj-idx]').forEach(el => {
        el.addEventListener('input', () => {
            const i = Number(el.dataset.projIdx);
            const f = el.dataset.field;
            if (f === 'tech') {
                const arr = splitComma(el.value);
                profile.projects[i].tech = arr;
                profile.projects[i].keywords = arr.map(t => t.toLowerCase());
            } else {
                profile.projects[i][f] = el.value;
            }
            syncJson();
        });
    });
    root.querySelectorAll('[data-del-proj]').forEach(btn => {
        btn.addEventListener('click', () => {
            profile.projects.splice(Number(btn.dataset.delProj), 1);
            renderVisualProfileEditor(profile, onMutate);
            syncJson();
        });
    });
    root.querySelector('#btn-add-proj')?.addEventListener('click', () => {
        profile.projects = profile.projects || [];
        profile.projects.unshift({
            id: `proj-${Date.now()}`,
            name: '',
            type: 'Implementado',
            categoryLabel: 'Proyecto',
            color: 'blue',
            icon: 'fa-solid fa-code',
            category: ['fullstack'],
            tech: [],
            keywords: [],
            description: ''
        });
        renderVisualProfileEditor(profile, onMutate);
        syncJson();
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
    root.querySelector('#btn-add-skillcat')?.addEventListener('click', () => {
        profile.skillCategories = profile.skillCategories || [];
        profile.skillCategories.push({ id: `cat-${Date.now()}`, label: 'Nueva Categoría', skills: [] });
        renderVisualProfileEditor(profile, onMutate);
        syncJson();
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
    root.querySelector('#btn-add-edu')?.addEventListener('click', () => {
        profile.education = profile.education || [];
        profile.education.push({ id: `edu-${Date.now()}`, degree: '', institution: '', period: '', details: '' });
        renderVisualProfileEditor(profile, onMutate);
        syncJson();
    });

    // Certifications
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
    root.querySelector('#btn-add-cert')?.addEventListener('click', () => {
        profile.certifications = profile.certifications || [];
        profile.certifications.push({ name: '', issuer: '', icon: 'fa-solid fa-certificate', color: 'blue' });
        renderVisualProfileEditor(profile, onMutate);
        syncJson();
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
    root.querySelector('#btn-add-lang')?.addEventListener('click', () => {
        profile.languages = profile.languages || [];
        profile.languages.push({ language: '', level: '' });
        renderVisualProfileEditor(profile, onMutate);
        syncJson();
    });
}
