// ============================================================================
// ASISTENTE DE ORTOGRAFÍA, ACENTOS, PUNTUACIÓN Y GRAMÁTICA PARA CV (ESPAÑOL)
// Doble capa:
//   1) Motor local instantáneo (tildes críticas, puntuación, mayúsculas y prosa)
//   2) LanguageTool API pública gratuita (gramática y ortografía avanzada ES)
//   3) Pulido editorial opcional con tu IA (Gemini / OpenAI / DeepSeek)
// ============================================================================

/**
 * Términos técnicos, marcas y nombres propios válidos que nunca deben marcarse
 * como faltas ortográficas en español.
 */
const TECH_WHITELIST = new Set([
    'tiare', 'perez', 'pérez', 'concha', 'duoc', 'uc', 'sence', 'puente',
    'react', 'typescript', 'javascript', 'html5', 'css3', 'tailwind', 'bootstrap',
    'vite', 'pwa', 'capacitor', 'a11y', 'node', 'nodejs', 'express', 'hono', 'bff',
    'zod', 'spring', 'boot', 'java', 'python', 'flask', 'fastapi', 'django', 'php',
    'rest', 'api', 'apis', 'restful', 'openapi', 'swagger', 'rabbitmq', 'kafka',
    'apache', 'jwt', 'oauth', 'oidc', 'rbac', 'zero-trust', 'totp', '2fa', 'qr',
    'postgresql', 'postgres', 'mysql', 'mariadb', 'sql', 'nosql', '3fn', 'rds', 'supabase',
    'rls', 'firebase', 'firestore', 'aws', 'ec2', 'vpc', 'azure', 'entra', 'msal',
    'gateway', 'authorizer', 'v1', 'v2', 'eureka', 'microservices', 'http', 'https',
    'ssl', 'tls', 'ssh', 'cli', 'ide', 'mvp', 'saas', 'baas', 'cors', 'csrf', 'xss',
    'orm', 'ddl', 'dml', 'seed', 'seeds', 'js', 'ts', 'ui', 'ux', 'ci', 'cd',
    'docker', 'compose', 'git', 'github', 'gitlab', 'bitbucket', 'linux', 'ubuntu', 'powershell', 'bash',
    'qa', 'postman', 'locust', 'owasp', 'zap', 'dast', 'sqli', 'soc', 'siem', 'nids', 'suricata', 'iocs',
    'kali', 'metasploit', 'openvas', 'nmap', 'pentest', 'pentesting', 'cvss',
    'kotlin', 'jetpack', 'android', 'sdk', 'stateflow', 'gradle', 'maps', 'scrum',
    'kanban', 'moscow', 'uml', 'foda', 'pestel', 'seo', 'siebel', 'oracle',
    'genesys', 'inconcert', 'neotel', 'geovictoria', 'bscs', 'ericsson', 'kpi',
    'kpis', 'sla', 'crm', 'cheerio', 'chart', 'jspdf', 'vscode', 'photoshop',
    'gemini', 'claude', 'copilot', 'chatgpt', 'deepseek', 'llm', 'llms', 'ats',
    'full-stack', 'fullstack', 'front-end', 'frontend', 'back-end', 'backend',
    'devops', 'cloud', 'native', 'scraping', 'adapter', 'pattern', 'dashboards',
    'dashboard', 'back', 'office', 'offline', 'playbooks', 'playbook', 'ransomware',
    'malware', 'appsec', 'hardening', 'wom', 'transbank', 'teleperformance',
    'sodimac', 'falabella', 'advance', 'spa', 'conpi', 'capp', 'lsc', 'studio',
    'mesatech', 'cuidarte', 'atlas', 'minibank', 'kenshinkan', 'dojos', 'vektor',
    'servel', 'bcn', 'construmart', 'easy', 'imperial', 'pmo', 'bpm', 'bpmn',
    'jira', 'miro', 'planner', 'sap', 'erp', 'bi', 'power', 'excel', 'project',
    'linkedin', 'portfolio', 'google', 'calendar', 'search', 'console', 'rr.hh.',
    'security', 'data', 'analytics', 'canva', 'figma', 'trello', 'notion', 'slack',
    'registration', 'contenedorizados', 'contenedorizado', 'responsiva', 'responsivo', 'escalamientos'
]);

const IGNORED_WORDS_STORAGE_KEY = 'tiare_intranet_grammar_ignored_v1';

export function getIgnoredGrammarWords() {
    try {
        const raw = localStorage.getItem(IGNORED_WORDS_STORAGE_KEY);
        return new Set(raw ? JSON.parse(raw) : []);
    } catch {
        return new Set();
    }
}

export function addIgnoredGrammarWord(word = '') {
    const clean = String(word || '').trim().toLowerCase();
    if (!clean) return;
    const set = getIgnoredGrammarWords();
    set.add(clean);
    try {
        localStorage.setItem(IGNORED_WORDS_STORAGE_KEY, JSON.stringify([...set]));
    } catch {}
}

/**
 * Diccionario de tildes más frecuentes que se omiten en CVs técnicos y ofertas.
 */
const ACCENT_FIX_MAP = {
    administracion: 'administración',
    agil: 'ágil',
    agiles: 'ágiles',
    algoritmica: 'algorítmica',
    analisis: 'análisis',
    analitica: 'analítica',
    analitico: 'analítico',
    analiticos: 'analíticos',
    aplicacion: 'aplicación',
    area: 'área',
    areas: 'áreas',
    asincrona: 'asíncrona',
    asincrono: 'asíncrono',
    atencion: 'atención',
    auditoria: 'auditoría',
    autenticacion: 'autenticación',
    automatizacion: 'automatización',
    basica: 'básica',
    basicas: 'básicas',
    basico: 'básico',
    basicos: 'básicos',
    capacitacion: 'capacitación',
    certificacion: 'certificación',
    civica: 'cívica',
    codigo: 'código',
    comunicacion: 'comunicación',
    configuracion: 'configuración',
    constitucion: 'constitución',
    construccion: 'construcción',
    coordinacion: 'coordinación',
    creacion: 'creación',
    critica: 'crítica',
    critico: 'crítico',
    dinamica: 'dinámica',
    dinamicas: 'dinámicas',
    dinamico: 'dinámico',
    direccion: 'dirección',
    diseno: 'diseño',
    documentacion: 'documentación',
    educacion: 'educación',
    elaboracion: 'elaboración',
    emision: 'emisión',
    espanol: 'español',
    estandar: 'estándar',
    estandares: 'estándares',
    estrategica: 'estratégica',
    estrategico: 'estratégico',
    evaluacion: 'evaluación',
    evolucion: 'evolución',
    extraccion: 'extracción',
    federacion: 'federación',
    formacion: 'formación',
    geolocalizacion: 'geolocalización',
    gestion: 'gestión',
    implementacion: 'implementación',
    informacion: 'información',
    informatica: 'informática',
    informatico: 'informático',
    ingenieria: 'ingeniería',
    ingles: 'inglés',
    integracion: 'integración',
    interaccion: 'interacción',
    investigacion: 'investigación',
    lider: 'líder',
    logica: 'lógica',
    maquetacion: 'maquetación',
    medica: 'médica',
    metrica: 'métrica',
    metricas: 'métricas',
    metodologia: 'metodología',
    metodologias: 'metodologías',
    migracion: 'migración',
    movil: 'móvil',
    moviles: 'móviles',
    normalizacion: 'normalización',
    numero: 'número',
    operacion: 'operación',
    optima: 'óptima',
    optimizacion: 'optimización',
    optimo: 'óptimo',
    organica: 'orgánica',
    organizacion: 'organización',
    pagina: 'página',
    paginas: 'páginas',
    penetracion: 'penetración',
    planificacion: 'planificación',
    politica: 'política',
    politicas: 'políticas',
    practica: 'práctica',
    practicas: 'prácticas',
    practico: 'práctico',
    precision: 'precisión',
    presentacion: 'presentación',
    priorizacion: 'priorización',
    produccion: 'producción',
    programacion: 'programación',
    publica: 'pública',
    publicas: 'públicas',
    publico: 'público',
    publicos: 'públicos',
    rapida: 'rápida',
    rapido: 'rápido',
    region: 'región',
    remediacion: 'remediación',
    reporteria: 'reportería',
    resolucion: 'resolución',
    revision: 'revisión',
    sincronizacion: 'sincronización',
    solucion: 'solución',
    tambien: 'también',
    tecnica: 'técnica',
    tecnicas: 'técnicas',
    tecnico: 'técnico',
    tecnicos: 'técnicos',
    tecnologia: 'tecnología',
    tecnologias: 'tecnologías',
    tecnologica: 'tecnológica',
    tecnologicas: 'tecnológicas',
    tecnologico: 'tecnológico',
    telefono: 'teléfono',
    titulacion: 'titulación',
    ubicacion: 'ubicación',
    unica: 'única',
    unico: 'único',
    validacion: 'validación',
    verificacion: 'verificación',
    version: 'versión'
};

function matchCase(sourceWord, targetWord) {
    if (!sourceWord) return targetWord;
    if (sourceWord === sourceWord.toUpperCase()) return targetWord.toUpperCase();
    if (sourceWord[0] === sourceWord[0].toUpperCase()) {
        return targetWord[0].toUpperCase() + targetWord.slice(1);
    }
    return targetWord;
}

/**
 * Extrae todos los segmentos de texto editables del CV con su ubicación exacta.
 */
function extractCVSegments(cvModel) {
    const segments = [];

    segments.push({
        key: 'headline',
        sectionLabel: 'Titular del CV',
        text: cvModel.headline || '',
        requiresPeriod: false,
        apply: (m, newText) => { m.headline = newText; }
    });

    segments.push({
        key: 'summary',
        sectionLabel: 'Perfil Profesional',
        text: cvModel.summary || '',
        requiresPeriod: true,
        apply: (m, newText) => { m.summary = newText; }
    });

    (cvModel.experiences || []).forEach((exp, expIdx) => {
        if (exp.included === false) return;
        (exp.bullets || []).forEach((bullet, bIdx) => {
            segments.push({
                key: `exp:${exp.id}:${bIdx}`,
                sectionLabel: `Experiencia · ${exp.company} (viñeta ${bIdx + 1})`,
                text: bullet || '',
                requiresPeriod: true,
                apply: (m, newText) => {
                    const target = m.experiences.find(e => e.id === exp.id);
                    if (target && target.bullets[bIdx] !== undefined) {
                        target.bullets[bIdx] = newText;
                    }
                }
            });
        });
    });

    (cvModel.projects || []).forEach((proj) => {
        if (proj.included === false) return;
        segments.push({
            key: `proj:${proj.id}`,
            sectionLabel: `Proyecto · ${proj.name}`,
            text: proj.description || '',
            requiresPeriod: true,
            apply: (m, newText) => {
                const target = m.projects.find(p => p.id === proj.id);
                if (target) target.description = newText;
            }
        });
    });

    (cvModel.education || []).forEach((ed) => {
        if (!ed.details) return;
        segments.push({
            key: `edu:${ed.id}`,
            sectionLabel: `Educación · ${ed.degree}`,
            text: ed.details || '',
            requiresPeriod: true,
            apply: (m, newText) => {
                const target = m.education.find(e => e.id === ed.id);
                if (target) target.details = newText;
            }
        });
    });

    return segments;
}

/**
 * Normalización rápida de puntuación segura (sin cambiar significado).
 */
export function normalizeSpanishPunctuation(text = '', requireFinalPeriod = false) {
    let out = String(text || '').trim();
    if (!out) return out;
    out = out.replace(/\s+([.,;:])/g, '$1');
    out = out.replace(/([,;:])([A-Za-zÁÉÍÓÚáéíóúÑñ])/g, '$1 $2');
    out = out.replace(/,{2,}/g, ',');
    out = out.replace(/\.{2,}/g, '.');
    out = out.replace(/\s{2,}/g, ' ');
    if (requireFinalPeriod && !/[.!?]$/.test(out)) {
        out += '.';
    }
    return out;
}

/**
 * Capa 1A: Reglas locales de ortografía (tildes), mayúsculas y puntuación.
 */
function runLocalChecksOnSegment(seg) {
    const issues = [];
    const text = seg.text;
    if (!text.trim()) return issues;

    // 1. Detectar tildes faltantes del diccionario técnico/profesional
    const wordRegex = /\b([A-Za-zÁÉÍÓÚáéíóúÑñ]+)\b/g;
    let m;
    while ((m = wordRegex.exec(text)) !== null) {
        const word = m[1];
        const lower = word.toLowerCase();
        if (ACCENT_FIX_MAP[lower] && ACCENT_FIX_MAP[lower] !== lower) {
            const replacement = matchCase(word, ACCENT_FIX_MAP[lower]);
            issues.push({
                id: `local-acc-${seg.key}-${m.index}`,
                source: 'Reglas ES',
                category: 'Acentuación',
                segmentKey: seg.key,
                sectionLabel: seg.sectionLabel,
                offset: m.index,
                length: word.length,
                original: word,
                suggestion: replacement,
                message: `Falta tilde en "${word}" → "${replacement}".`
            });
        }
    }

    // 2. Espacio antes de signos de puntuación (" ,", " .", " ;", " :")
    const spaceBeforePunct = /\s+([.,;:])/g;
    while ((m = spaceBeforePunct.exec(text)) !== null) {
        issues.push({
            id: `local-sp-${seg.key}-${m.index}`,
            source: 'Reglas ES',
            category: 'Puntuación',
            segmentKey: seg.key,
            sectionLabel: seg.sectionLabel,
            offset: m.index,
            length: m[0].length,
            original: m[0],
            suggestion: m[1],
            message: `Espacio innecesario antes de "${m[1]}".`
        });
    }

    // 3. Falta espacio después de coma o punto y coma (",palabra")
    const missingSpaceAfter = /([,;])([A-Za-zÁÉÍÓÚáéíóúÑñ])/g;
    while ((m = missingSpaceAfter.exec(text)) !== null) {
        issues.push({
            id: `local-nsp-${seg.key}-${m.index}`,
            source: 'Reglas ES',
            category: 'Puntuación',
            segmentKey: seg.key,
            sectionLabel: seg.sectionLabel,
            offset: m.index,
            length: m[0].length,
            original: m[0],
            suggestion: `${m[1]} ${m[2]}`,
            message: `Falta un espacio después de "${m[1]}".`
        });
    }

    // 4. Espacios dobles
    const doubleSpace = / {2,}/g;
    while ((m = doubleSpace.exec(text)) !== null) {
        issues.push({
            id: `local-dbl-${seg.key}-${m.index}`,
            source: 'Reglas ES',
            category: 'Espaciado',
            segmentKey: seg.key,
            sectionLabel: seg.sectionLabel,
            offset: m.index,
            length: m[0].length,
            original: '␣␣',
            suggestion: ' ',
            rawOriginal: m[0],
            message: 'Se detectaron espacios múltiples consecutivos.'
        });
    }

    // 5. Signos duplicados (,, o ..)
    const dupPunct = /(,,|\.\.)/g;
    while ((m = dupPunct.exec(text)) !== null) {
        issues.push({
            id: `local-dup-${seg.key}-${m.index}`,
            source: 'Reglas ES',
            category: 'Puntuación',
            segmentKey: seg.key,
            sectionLabel: seg.sectionLabel,
            offset: m.index,
            length: m[0].length,
            original: m[0],
            suggestion: m[0][0],
            message: `Signo de puntuación duplicado ("${m[0]}").`
        });
    }

    // 6. Mayúscula inicial en párrafos/viñetas
    if (seg.requiresPeriod && /^[a-záéíóúñ]/.test(text.trim())) {
        const firstIdx = text.search(/\S/);
        const ch = text[firstIdx];
        issues.push({
            id: `local-cap-${seg.key}`,
            source: 'Reglas ES',
            category: 'Mayúsculas',
            segmentKey: seg.key,
            sectionLabel: seg.sectionLabel,
            offset: firstIdx,
            length: 1,
            original: ch,
            suggestion: ch.toUpperCase(),
            message: 'El párrafo o viñeta debería iniciar con mayúscula.'
        });
    }

    // 7. Punto final faltante en viñetas/descripciones
    if (seg.requiresPeriod && !/[.!?]$/.test(text.trim())) {
        const trimmed = text.trimEnd();
        const tailStart = Math.max(0, trimmed.length - 12);
        const tail = trimmed.slice(tailStart);
        issues.push({
            id: `local-end-${seg.key}`,
            source: 'Reglas ES',
            category: 'Puntuación',
            segmentKey: seg.key,
            sectionLabel: seg.sectionLabel,
            offset: tailStart,
            length: trimmed.length - tailStart,
            original: tail,
            suggestion: `${tail}.`,
            message: 'Falta el punto final al cierre del párrafo o viñeta.'
        });
    }

    return issues;
}

/**
 * Capa 1B: Consulta la API pública y gratuita de LanguageTool (Español)
 * agrupando los segmentos en una sola petición eficiente.
 */
async function runLanguageToolCheck(segments, lang = 'es') {
    const separator = '\n\n';
    const segmentRanges = [];
    let combined = '';

    for (const seg of segments) {
        const start = combined.length;
        combined += seg.text;
        const end = combined.length;
        segmentRanges.push({ seg, start, end });
        combined += separator;
    }

    if (!combined.trim()) return { issues: [], engineAvailable: true };

    const body = new URLSearchParams();
    body.set('text', combined);
    body.set('language', lang === 'en' ? 'en-US' : 'es');
    body.set('enabledOnly', 'false');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9000);

    try {
        const response = await fetch('https://api.languagetool.org/v2/check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
            signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (!response.ok) {
            return { issues: [], engineAvailable: false };
        }
        const data = await response.json();
        const matches = data.matches || [];
        const issues = [];

        for (let i = 0; i < matches.length; i++) {
            const match = matches[i];
            const firstReplacement = match.replacements?.[0]?.value;
            if (typeof firstReplacement !== 'string') continue;

            // Ubicar a qué segmento pertenece este offset
            const range = segmentRanges.find(r => match.offset >= r.start && match.offset + match.length <= r.end);
            if (!range) continue;

            const localOffset = match.offset - range.start;
            const original = range.seg.text.slice(localOffset, localOffset + match.length);
            const cleanWord = original.trim().toLowerCase().replace(/[^a-z0-9áéíóúñ.\-]/g, '');

            // Ignorar tecnicismos/marcas válidas de nuestra lista blanca
            if (TECH_WHITELIST.has(cleanWord)) continue;
            // Ignorar si todas las palabras del fragmento son siglas/tecnicismos
            const tokens = cleanWord.split(/[\s\/\-]+/).filter(Boolean);
            if (tokens.length > 0 && tokens.every(t => TECH_WHITELIST.has(t) || /^[a-z]{1,4}\d+$/.test(t))) {
                continue;
            }
            // Ignorar reglas de estilo excesivamente quisquillosas en titulares con "|"
            if (range.seg.key === 'headline' && match.rule?.category?.id === 'TYPOGRAPHY') continue;

            issues.push({
                id: `lt-${range.seg.key}-${localOffset}-${i}`,
                source: 'LanguageTool',
                category: match.rule?.category?.name || 'Gramática / Ortografía',
                segmentKey: range.seg.key,
                sectionLabel: range.seg.sectionLabel,
                offset: localOffset,
                length: match.length,
                original,
                suggestion: firstReplacement,
                message: match.message || 'Sugerencia ortográfica o gramatical.'
            });
        }

        return { issues, engineAvailable: true };
    } catch {
        clearTimeout(timeoutId);
        return { issues: [], engineAvailable: false };
    }
}

/**
 * Ejecuta el análisis completo (Reglas locales ES + LanguageTool API)
 * y devuelve una lista deduplicada de hallazgos accionables.
 */
export async function reviewCVGrammar(cvModel) {
    const segments = extractCVSegments(cvModel);
    const ignoredSet = getIgnoredGrammarWords();
    const localIssues = segments.flatMap(seg => runLocalChecksOnSegment(seg));

    const lang = cvModel.meta?.language || 'es';
    const ltResult = await runLanguageToolCheck(segments, lang);

    // Deduplicar solapamientos entre Reglas ES y LanguageTool (priorizando local para tildes/puntuación)
    const merged = [...localIssues];
    for (const ltIssue of ltResult.issues) {
        const overlaps = merged.some(existing =>
            existing.segmentKey === ltIssue.segmentKey &&
            Math.max(existing.offset, ltIssue.offset) <
                Math.min(existing.offset + existing.length, ltIssue.offset + ltIssue.length)
        );
        if (!overlaps) {
            merged.push(ltIssue);
        }
    }

    const filtered = merged.filter(issue => {
        const key = String(issue.original || '').trim().toLowerCase();
        return !ignoredSet.has(key);
    });

    return {
        issues: filtered,
        usedLanguageTool: ltResult.engineAvailable,
        checkedSegments: segments.length
    };
}

/**
 * Aplica una corrección individual sobre una copia actualizada del CV.
 */
export function applyGrammarIssue(cvModel, issue) {
    const updated = structuredClone(cvModel);
    const segments = extractCVSegments(updated);
    const seg = segments.find(s => s.key === issue.segmentKey);
    if (!seg) return updated;

    const targetOriginal = issue.rawOriginal ?? issue.original;
    const currentSlice = seg.text.slice(issue.offset, issue.offset + issue.length);
    let newText = seg.text;

    if (currentSlice === targetOriginal) {
        newText = seg.text.slice(0, issue.offset) + issue.suggestion + seg.text.slice(issue.offset + issue.length);
    } else if (targetOriginal && seg.text.includes(targetOriginal)) {
        newText = seg.text.replace(targetOriginal, issue.suggestion);
    }

    seg.apply(updated, newText);
    return updated;
}

/**
 * Aplica TODAS las correcciones detectadas de una sola vez (de atrás hacia adelante
 * por segmento para mantener intactos todos los offsets).
 */
export function applyAllGrammarIssues(cvModel, issues) {
    const updated = structuredClone(cvModel);
    const segments = extractCVSegments(updated);

    const bySegment = new Map();
    for (const issue of issues) {
        if (!bySegment.has(issue.segmentKey)) bySegment.set(issue.segmentKey, []);
        bySegment.get(issue.segmentKey).push(issue);
    }

    for (const seg of segments) {
        const segIssues = bySegment.get(seg.key) || [];
        // Ordenar de mayor offset a menor para no desplazar índices
        segIssues.sort((a, b) => b.offset - a.offset);
        let text = seg.text;

        for (const issue of segIssues) {
            const targetOriginal = issue.rawOriginal ?? issue.original;
            const currentSlice = text.slice(issue.offset, issue.offset + issue.length);
            if (currentSlice === targetOriginal) {
                text = text.slice(0, issue.offset) + issue.suggestion + text.slice(issue.offset + issue.length);
            }
        }

        text = normalizeSpanishPunctuation(text, seg.requiresPeriod);
        seg.apply(updated, text);
    }

    return updated;
}
