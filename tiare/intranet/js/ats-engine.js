// ============================================================================
// MOTOR HÍBRIDO ATS & FILTROS IA — TIARE PÉREZ CONCHA
// 1) Analizador NLP/ATS local 100% gratuito y determinista
// 2) Auditoría de legibilidad para sistemas ATS / filtros de IA
// 3) Capa opcional de refinamiento generativo (Gemini / OpenAI / DeepSeek)
// ============================================================================

/**
 * Catálogo maestro de términos técnicos y de negocio con sinónimos y categoría.
 * Permite detectar qué pide una oferta (en español o inglés) y cruzarlo con el perfil real.
 */
const SKILL_LEXICON = [
    // Frontend
    { canonical: 'React', category: 'frontend', aliases: ['react', 'reactjs', 'react.js', 'react 18', 'react 19', 'hooks'] },
    { canonical: 'JavaScript', category: 'frontend', aliases: ['javascript', 'js', 'es6', 'es6+', 'ecmascript'] },
    { canonical: 'TypeScript', category: 'frontend', aliases: ['typescript', 'ts'] },
    { canonical: 'HTML5', category: 'frontend', aliases: ['html', 'html5', 'maquetacion', 'maquetación'] },
    { canonical: 'CSS3', category: 'frontend', aliases: ['css', 'css3', 'flexbox', 'css grid', 'estilos'] },
    { canonical: 'Tailwind CSS', category: 'frontend', aliases: ['tailwind', 'tailwindcss', 'tailwind css'] },
    { canonical: 'Bootstrap', category: 'frontend', aliases: ['bootstrap', 'bootstrap 5'] },
    { canonical: 'Next.js', category: 'frontend', aliases: ['nextjs', 'next.js'] },
    { canonical: 'Angular', category: 'frontend', aliases: ['angular'] },
    { canonical: 'Vue.js', category: 'frontend', aliases: ['vue', 'vuejs', 'vue.js'] },
    { canonical: 'Vite', category: 'frontend', aliases: ['vite'] },
    { canonical: 'UI/UX', category: 'frontend', aliases: ['ui/ux', 'ux/ui', 'responsive', 'responsivo', 'accesibilidad', 'a11y', 'figma'] },

    // Backend
    { canonical: 'Node.js', category: 'backend', aliases: ['node', 'nodejs', 'node.js'] },
    { canonical: 'Express.js', category: 'backend', aliases: ['express', 'expressjs', 'express.js'] },
    { canonical: 'Hono / BFF', category: 'backend', aliases: ['hono', 'bff', 'backend for frontend', 'zod', 'zero-trust'] },
    { canonical: 'Spring Boot', category: 'backend', aliases: ['spring boot', 'springboot', 'spring', 'spring data', 'spring security', 'hibernate', 'jpa'] },
    { canonical: 'Java', category: 'backend', aliases: ['java'] },
    { canonical: 'Python', category: 'backend', aliases: ['python', 'django', 'flask', 'fastapi'] },
    { canonical: 'C# / .NET', category: 'backend', aliases: ['c#', '.net', 'dotnet', 'asp.net'] },
    { canonical: 'PHP', category: 'backend', aliases: ['php', 'laravel'] },
    { canonical: 'REST API', category: 'backend', aliases: ['rest', 'rest api', 'api rest', 'restful', 'apis', 'endpoints', 'json', 'openapi', 'swagger'] },
    { canonical: 'GraphQL', category: 'backend', aliases: ['graphql'] },
    { canonical: 'Microservicios / Mensajería', category: 'backend', aliases: ['microservicios', 'microservices', 'eureka', 'rabbitmq', 'kafka', 'apache kafka', 'arquitectura distribuida', 'event-driven'] },
    { canonical: 'JWT / Autenticación', category: 'backend', aliases: ['jwt', 'oauth', 'oauth 2.0', 'oidc', 'autenticacion', 'autenticación', 'rbac', 'roles y permisos', 'control de acceso', '2fa', 'totp'] },

    // Databases
    { canonical: 'PostgreSQL', category: 'databases', aliases: ['postgresql', 'postgres', 'psql'] },
    { canonical: 'SQL', category: 'databases', aliases: ['sql', 'base de datos', 'bases de datos', 'relacional', 'rdbms', 'modelado de datos', '3fn', 'rds', 'amazon rds'] },
    { canonical: 'MySQL / MariaDB', category: 'databases', aliases: ['mysql', 'mariadb'] },
    { canonical: 'MongoDB', category: 'databases', aliases: ['mongodb', 'mongo', 'nosql'] },
    { canonical: 'Supabase', category: 'databases', aliases: ['supabase', 'rls', 'row level security'] },
    { canonical: 'Firebase', category: 'databases', aliases: ['firebase', 'firestore', 'cloud firestore', 'realtime database'] },
    { canonical: 'Oracle DB', category: 'databases', aliases: ['oracle', 'pl/sql'] },

    // Mobile
    { canonical: 'Kotlin', category: 'mobile', aliases: ['kotlin', 'corrutinas', 'coroutines', 'stateflow'] },
    { canonical: 'Jetpack Compose', category: 'mobile', aliases: ['jetpack compose', 'compose'] },
    { canonical: 'Android', category: 'mobile', aliases: ['android', 'android studio', 'android sdk', 'gradle', 'mobile', 'movil', 'móvil', 'aplicaciones moviles', 'aplicaciones móviles', 'pwa', 'capacitor'] },
    { canonical: 'React Native', category: 'mobile', aliases: ['react native'] },
    { canonical: 'Flutter', category: 'mobile', aliases: ['flutter', 'dart'] },

    // Cloud & DevOps
    { canonical: 'AWS', category: 'cloud_devops', aliases: ['aws', 'amazon web services', 'ec2', 'vpc', 'api gateway', 'rds', 's3', 'lambda', 'cloud'] },
    { canonical: 'Docker', category: 'cloud_devops', aliases: ['docker', 'docker-compose', 'docker compose', 'contenedores', 'containers'] },
    { canonical: 'Kubernetes', category: 'cloud_devops', aliases: ['kubernetes', 'k8s'] },
    { canonical: 'Microsoft Azure', category: 'cloud_devops', aliases: ['azure', 'microsoft azure', 'entra id', 'azure ad', 'msal', 'app registration'] },
    { canonical: 'GCP', category: 'cloud_devops', aliases: ['gcp', 'google cloud'] },
    { canonical: 'Git / GitHub', category: 'cloud_devops', aliases: ['git', 'github', 'gitlab', 'bitbucket', 'control de versiones', 'pull request'] },
    { canonical: 'CI/CD', category: 'cloud_devops', aliases: ['ci/cd', 'github actions', 'jenkins', 'devops', 'despliegue', 'deploy'] },
    { canonical: 'Linux', category: 'cloud_devops', aliases: ['linux', 'ubuntu', 'bash', 'ssh'] },

    // QA & Cybersecurity
    { canonical: 'QA / Testing / Calidad', category: 'qa_cyber', aliases: ['testing', 'qa', 'calidad de software', 'pruebas funcionales', 'pruebas no funcionales', 'pruebas de carga', 'casos de prueba', 'postman', 'locust', 'pruebas unitarias', 'jest', 'cypress', 'selenium'] },
    { canonical: 'Ciberseguridad / AppSec', category: 'qa_cyber', aliases: ['ciberseguridad', 'cybersecurity', 'seguridad informatica', 'seguridad informática', 'seguridad de la informacion', 'owasp', 'owasp zap', 'dast', 'sqli', 'hardening', 'appsec'] },
    { canonical: 'SOC / SIEM / Suricata', category: 'qa_cyber', aliases: ['soc', 'siem', 'suricata', 'nids', 'malware', 'iocs', 'analisis de logs', 'análisis de logs', 'forense', 'respuesta a incidentes', 'playbook'] },
    { canonical: 'Pentesting', category: 'qa_cyber', aliases: ['pentest', 'pentesting', 'hacking etico', 'hacking ético', 'pruebas de penetracion', 'pruebas de penetración'] },
    { canonical: 'Kali Linux', category: 'qa_cyber', aliases: ['kali', 'kali linux', 'nmap'] },
    { canonical: 'OpenVAS / Vulnerabilidades', category: 'qa_cyber', aliases: ['openvas', 'vulnerabilidades', 'cvss', 'cve', 'escaneo de vulnerabilidades'] },
    { canonical: 'Metasploit', category: 'qa_cyber', aliases: ['metasploit'] },

    // Procesos, Proyectos & Análisis
    { canonical: 'Gestión de Proyectos', category: 'procesos_proyectos', aliases: ['gestion de proyectos', 'gestión de proyectos', 'proyectos', 'pmo', 'acta de constitucion', 'acta de constitución', 'gestion de cambios', 'gestión de cambios', 'microsoft project', 'cronograma', 'planificacion', 'planificación'] },
    { canonical: 'Análisis de Procesos', category: 'procesos_proyectos', aliases: ['procesos', 'analisis de procesos', 'análisis de procesos', 'mejora continua', 'optimizacion de procesos', 'optimización de procesos', 'levantamiento de requerimientos', 'requerimientos', 'uml', 'moscow', 'foda', 'pestel', 'bpm'] },
    { canonical: 'Microsoft Excel', category: 'procesos_proyectos', aliases: ['excel', 'microsoft excel', 'planillas', 'tablas dinamicas', 'tablas dinámicas'] },
    { canonical: 'Power BI / BI', category: 'procesos_proyectos', aliases: ['power bi', 'powerbi', 'business intelligence', 'tableau'] },

    // CRM / Ops / Analytics
    { canonical: 'CRM', category: 'crm_ops', aliases: ['crm', 'siebel', 'genesys', 'inconcert', 'neotel', 'salesforce', 'hubspot'] },
    { canonical: 'Soporte TI / Back Office', category: 'crm_ops', aliases: ['soporte', 'back office', 'backoffice', 'mesa de ayuda', 'helpdesk', 'continuidad operativa', 'escalamiento', 'nivel 1', 'nivel 2', 'tickets'] },
    { canonical: 'KPI / Reportería', category: 'crm_ops', aliases: ['kpi', 'kpis', 'sla', 'reporteria', 'reportería', 'reportes', 'auditoria de datos', 'auditoría', 'dashboard', 'chart.js'] },
    { canonical: 'Telecomunicaciones', category: 'crm_ops', aliases: ['telecom', 'telecomunicaciones', 'bscs', 'voip', 'contact center', 'geovictoria'] },

    // Methodologies & AI Tools
    { canonical: 'Metodologías Ágiles / Scrum', category: 'tools_soft', aliases: ['scrum', 'agile', 'agil', 'ágil', 'metodologias agiles', 'metodologías ágiles', 'kanban', 'jira', 'trello'] },
    { canonical: 'Inteligencia Artificial / LLMs', category: 'tools_soft', aliases: ['inteligencia artificial', 'ia', 'ai', 'llm', 'chatgpt', 'claude', 'copilot', 'gemini', 'deepseek', 'prompt'] },
    { canonical: 'Web Scraping', category: 'tools_soft', aliases: ['scraping', 'web scraping', 'cheerio', 'extraccion de datos', 'extracción de datos'] },
    { canonical: 'SEO / Analítica Web', category: 'tools_soft', aliases: ['seo', 'google search console', 'google analytics'] },
    { canonical: 'Inglés Técnico', category: 'tools_soft', aliases: ['ingles', 'inglés', 'english'] },
    { canonical: 'Trabajo en Equipo', category: 'tools_soft', aliases: ['trabajo en equipo', 'teamwork', 'colaboracion', 'colaboración', 'comunicacion', 'comunicación', 'resolucion de problemas', 'resolución de problemas'] }
];

const TRACK_LABELS = {
    fullstack: 'Desarrollo Full-Stack',
    frontend: 'Desarrollo Front-End',
    backend: 'Desarrollo Back-End',
    mobile: 'Desarrollo Mobile Android',
    cloud_cyber: 'Cloud (AWS/Azure), QA & Ciberseguridad',
    crm_ops: 'Operaciones TI, CRM & Back Office',
    procesos_proyectos: 'Análisis de Procesos, Gestión de Proyectos & TI'
};

export function normalizeText(str = '') {
    return String(str)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textContainsAlias(normalizedText, alias) {
    const normAlias = normalizeText(alias);
    if (!normAlias) return false;
    // Use safe word boundary handling for tokens with symbols like c#, .net, node.js
    const hasSpecial = /[^a-z0-9\s]/.test(normAlias);
    if (hasSpecial) {
        const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(normAlias)}($|[^a-z0-9])`, 'i');
        return pattern.test(normalizedText);
    }
    const pattern = new RegExp(`\\b${escapeRegex(normAlias)}\\b`, 'i');
    return pattern.test(normalizedText);
}

/**
 * Construye un texto consolidado con todo lo que Tiare realmente sabe y ha hecho.
 */
function buildProfileCorpus(profile) {
    const parts = [
        profile.personal.headline,
        profile.summaryBase,
        ...profile.skillCategories.flatMap(c => [c.label, ...c.skills]),
        ...profile.experiences.flatMap(e => [e.role, e.company, ...(e.keywords || []), ...e.bullets]),
        ...profile.projects.flatMap(p => [p.name, p.description, ...(p.tech || []), ...(p.keywords || [])]),
        ...profile.education.flatMap(ed => [ed.degree, ed.institution, ed.details]),
        ...profile.certifications.map(c => `${c.name} ${c.issuer}`),
        ...profile.languages.map(l => `${l.language} ${l.level}`)
    ];
    return normalizeText(parts.join(' '));
}

/**
 * Detecta la orientación principal de la oferta laboral.
 */
function detectJobTrack(offerText, jobTitle, matchedCategories) {
    const combined = normalizeText(`${jobTitle} ${offerText}`);
    const titleNorm = normalizeText(jobTitle);
    const scores = {
        fullstack: 0,
        frontend: 0,
        backend: 0,
        mobile: 0,
        cloud_cyber: 0,
        crm_ops: 0,
        procesos_proyectos: 0
    };

    if (/full[\s-]?stack|fullstack/.test(combined)) scores.fullstack += 8;
    if (/front[\s-]?end|frontend|ui developer|react developer/.test(combined)) scores.frontend += 7;
    if (/back[\s-]?end|backend|microservicios|spring boot|api/.test(combined)) scores.backend += 7;
    if (/android|kotlin|mobile|movil|jetpack compose|ios/.test(combined)) scores.mobile += 9;
    if (/ciberseguridad|pentest|soc|siem|seguridad|devops|cloud|aws|azure|docker|infraestructura|qa|calidad de software/.test(combined)) scores.cloud_cyber += 6;
    if (/crm|back office|soporte|helpdesk|mesa de ayuda|contact center|siebel|genesys|operaciones/.test(combined)) scores.crm_ops += 7;
    if (/procesos|proyectos|pmo|analista funcional|requerimientos|mejora continua/.test(titleNorm)) scores.procesos_proyectos += 12;
    else if (/gestion de proyectos|analisis de procesos|pmo|mejora continua|levantamiento/.test(combined)) scores.procesos_proyectos += 7;

    // Weight by matched keyword categories
    scores.frontend += (matchedCategories.frontend || 0) * 1.6;
    scores.backend += (matchedCategories.backend || 0) * 1.6 + (matchedCategories.databases || 0) * 0.9;
    scores.mobile += (matchedCategories.mobile || 0) * 2.5;
    scores.cloud_cyber += (matchedCategories.cloud_devops || 0) * 1.4 + (matchedCategories.qa_cyber || 0) * 2.0;
    scores.crm_ops += (matchedCategories.crm_ops || 0) * 2.0;
    scores.procesos_proyectos += (matchedCategories.procesos_proyectos || 0) * 2.4;

    if ((matchedCategories.frontend || 0) >= 2 && (matchedCategories.backend || 0) >= 2) {
        scores.fullstack += 5;
    }

    let bestTrack = 'fullstack';
    let bestScore = -1;
    for (const [track, val] of Object.entries(scores)) {
        if (val > bestScore) {
            bestScore = val;
            bestTrack = track;
        }
    }
    return bestTrack;
}

/**
 * Extrae metadatos sugeridos desde el texto si el usuario no llenó empresa/cargo.
 */
export function extractOfferHints(offerText = '') {
    const lines = offerText
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean);

    let suggestedTitle = '';
    let suggestedCompany = '';

    for (const line of lines.slice(0, 8)) {
        const clean = line.replace(/^[-•*#:\s]+/, '').trim();
        if (!suggestedTitle && clean.length >= 5 && clean.length <= 85 && !/^https?:\/\//i.test(clean)) {
            if (/(desarrollador|developer|analista|programador|ingenier|frontend|backend|fullstack|full-stack|mobile|android|soporte|qa|cloud|devops|seguridad|practicante|trainee|junior)/i.test(clean)) {
                suggestedTitle = clean;
                continue;
            }
        }
        const compMatch = line.match(/(?:empresa|compa[ñn][ií]a|organizacion|organización|cliente)\s*[:\-]\s*(.+)/i);
        if (compMatch && !suggestedCompany) {
            suggestedCompany = compMatch[1].trim().slice(0, 60);
        }
    }

    if (!suggestedTitle && lines[0] && lines[0].length <= 80) {
        suggestedTitle = lines[0];
    }

    return { suggestedTitle, suggestedCompany };
}

function formatSpanishList(items = []) {
    const clean = items.map(s => String(s || '').trim()).filter(Boolean);
    if (clean.length === 0) return '';
    if (clean.length === 1) return clean[0];
    const last = clean[clean.length - 1];
    const rest = clean.slice(0, -1).join(', ');
    const conj = /^(i|í|hi)/i.test(last) && !/^hie/i.test(last) ? ' e ' : ' y ';
    return `${rest}${conj}${last}`;
}

function humanizeSkillForProse(name = '') {
    const map = {
        'KPI / Reportería': 'control de KPI y reportería',
        'Metodologías Ágiles / Scrum': 'metodologías ágiles (Scrum)',
        'Inteligencia Artificial / LLMs': 'herramientas de inteligencia artificial',
        'Trabajo en Equipo': 'trabajo en equipo',
        'QA / Testing / Calidad': 'aseguramiento de calidad (QA y testing)',
        'Ciberseguridad / AppSec': 'ciberseguridad y AppSec',
        'SOC / SIEM / Suricata': 'operaciones SOC, SIEM y Suricata',
        'OpenVAS / Vulnerabilidades': 'análisis de vulnerabilidades con OpenVAS',
        'Git / GitHub': 'control de versiones con Git y GitHub',
        'Microservicios / Mensajería': 'arquitectura de microservicios y mensajería asíncrona',
        'JWT / Autenticación': 'autenticación segura (JWT y RBAC)',
        'Soporte TI / Back Office': 'soporte TI y Back Office',
        'Hono / BFF': 'arquitectura BFF con Hono y Zod',
        'MySQL / MariaDB': 'MySQL/MariaDB',
        'Gestión de Proyectos': 'gestión de proyectos',
        'Análisis de Procesos': 'análisis y mejora de procesos',
        'SEO / Analítica Web': 'SEO y analítica web',
        'Inglés Técnico': 'inglés técnico'
    };
    return map[name] || name;
}

/**
 * Construye el corpus de texto REAL del CV generado (solo lo que el usuario decidió incluir).
 */
function buildGeneratedCVCorpus(cvModel) {
    const activeSkills = (cvModel.skillCategories || []).filter(c => c.included !== false);
    const activeExps = (cvModel.experiences || []).filter(e => e.included !== false);
    const activeProjs = (cvModel.projects || []).filter(p => p.included !== false);

    const parts = [
        cvModel.headline || '',
        cvModel.summary || '',
        ...activeSkills.flatMap(c => [c.label, ...(c.skills || [])]),
        ...activeExps.flatMap(e => [e.role, e.company, ...(e.bullets || [])]),
        ...activeProjs.flatMap(p => [p.name, p.description, ...(p.tech || [])]),
        ...(cvModel.education || []).flatMap(ed => [ed.degree, ed.institution, ed.details || '']),
        ...(cvModel.certifications || []).map(c => `${c.name} ${c.issuer}`),
        ...(cvModel.languages || []).map(l => `${l.language} ${l.level}`)
    ];
    return normalizeText(parts.join(' '));
}

/**
 * PASO 1: Analiza ÚNICAMENTE la oferta laboral contra el perfil maestro de Tiare
 * y entrega recomendaciones con el PORQUÉ para Habilidades Técnicas, Experiencias
 * y Proyectos — TODOS sin check (included: false) por defecto para que Tiare decida.
 */
export function analyzeOfferForRecommendations(profile, offerInput, options = {}) {
    const {
        jobTitle = '',
        company = '',
        offerUrl = '',
        offerText = ''
    } = offerInput || {};

    const { compactMode = true } = options;
    const rawOffer = `${jobTitle} ${offerText}`.trim();
    if (!rawOffer) {
        throw new Error('Pega el texto de la oferta laboral (o al menos el cargo y requisitos) antes de analizar.');
    }

    const normOffer = normalizeText(`${jobTitle} ${company} ${offerText}`);
    const profileCorpus = buildProfileCorpus(profile);

    // 1. Detectar requisitos/keywords pedidos por la oferta
    const detectedInOffer = [];
    const profileMatchedKeywords = [];
    const profileMissingKeywords = [];
    const categoryCounts = {};

    for (const entry of SKILL_LEXICON) {
        const foundInOffer = entry.aliases.some(alias => textContainsAlias(normOffer, alias));
        if (foundInOffer) {
            detectedInOffer.push(entry);
            categoryCounts[entry.category] = (categoryCounts[entry.category] || 0) + 1;

            const hasInProfile =
                entry.aliases.some(alias => textContainsAlias(profileCorpus, alias)) ||
                textContainsAlias(profileCorpus, entry.canonical);

            if (hasInProfile) {
                profileMatchedKeywords.push(entry);
            } else {
                profileMissingKeywords.push(entry);
            }
        }
    }

    // 2. Detectar enfoque principal de la oferta
    const track = detectJobTrack(offerText, jobTitle, categoryCounts);
    const offerRelevantCategories = new Set(detectedInOffer.map(d => d.category));
    const matchedCanonicalSet = new Set(profileMatchedKeywords.map(k => normalizeText(k.canonical)));

    // 3. Evaluar y recomendar HABILIDADES TÉCNICAS (por categoría) con su PORQUÉ — SIN CHECK por defecto
    const skillRecommendations = profile.skillCategories.map((cat, idx) => {
        const skillsWithScore = cat.skills.map(skill => {
            const normSkill = normalizeText(skill);
            const matchedEntry = profileMatchedKeywords.find(mk =>
                mk.aliases.some(a => textContainsAlias(normSkill, a)) ||
                textContainsAlias(normSkill, mk.canonical)
            );
            const isMatch = Boolean(matchedEntry) || matchedCanonicalSet.has(normSkill);
            return { skill, isMatch, canonical: matchedEntry?.canonical || null };
        });

        skillsWithScore.sort((a, b) => Number(b.isMatch) - Number(a.isMatch));
        const matchedSkills = skillsWithScore.filter(s => s.isMatch).map(s => s.skill);
        const matchedTerms = [...new Set(skillsWithScore.filter(s => s.canonical).map(s => s.canonical))];
        const matchCount = matchedSkills.length;
        const catBonus = offerRelevantCategories.has(cat.id) ? 3 : 0;
        const trackMatch =
            (track === 'frontend' && cat.id === 'frontend') ||
            (track === 'backend' && (cat.id === 'backend' || cat.id === 'databases')) ||
            (track === 'mobile' && cat.id === 'mobile') ||
            (track === 'cloud_cyber' && (cat.id === 'cloud_devops' || cat.id === 'qa_cyber')) ||
            (track === 'procesos_proyectos' && (cat.id === 'procesos_proyectos' || cat.id === 'crm_ops')) ||
            (track === 'crm_ops' && cat.id === 'crm_ops');

        const score = matchCount * 4 + catBonus + (trackMatch ? 5 : 0) - idx * 0.1;
        const recommended = matchCount > 0 || trackMatch;

        let recommendationLevel = 'low';
        let recommendationBadge = 'Opcional';
        let recommendationReason = '';

        if (matchCount >= 2 || (matchCount >= 1 && trackMatch)) {
            recommendationLevel = 'high';
            recommendationBadge = 'Muy recomendada';
            const preview = (matchedTerms.length ? matchedTerms : matchedSkills).slice(0, 4).join(', ');
            recommendationReason = `Contiene palabras clave solicitadas directamente por la oferta (${preview}) y encaja con el enfoque ${TRACK_LABELS[track]}.`;
        } else if (matchCount >= 1 || trackMatch) {
            recommendationLevel = 'medium';
            recommendationBadge = 'Recomendada';
            const preview = (matchedTerms.length ? matchedTerms : matchedSkills).slice(0, 3).join(', ');
            recommendationReason = preview
                ? `Aporta coincidencia directa en ${preview}, sumando puntaje al filtro ATS.`
                : `Bloque complementario del enfoque ${TRACK_LABELS[track]} que refuerza tu perfil técnico.`;
        } else {
            recommendationLevel = 'low';
            recommendationBadge = 'Opcional (baja afinidad)';
            recommendationReason = `No se detectaron requisitos directos de este bloque en la oferta; omitirlo evita saturar el CV y concentra la lectura ATS en lo prioritario.`;
        }

        return {
            id: cat.id,
            label: cat.label,
            skills: skillsWithScore.map(s => s.skill),
            matchedSkills,
            matchedTerms,
            score,
            recommendationLevel,
            recommendationBadge,
            recommendationReason,
            recommendedByEngine: recommended,
            included: false // SIEMPRE sin check por defecto
        };
    });

    skillRecommendations.sort((a, b) => b.score - a.score);

    // 4. Evaluar y recomendar EXPERIENCIAS con su PORQUÉ — SIN CHECK por defecto
    const experienceRecommendations = profile.experiences.map(exp => {
        const expCorpus = normalizeText(`${exp.role} ${exp.company} ${(exp.keywords || []).join(' ')} ${exp.bullets.join(' ')}`);
        const matchedTerms = profileMatchedKeywords
            .filter(mk => mk.aliases.some(a => textContainsAlias(expCorpus, a)))
            .map(mk => mk.canonical);
        const kwHits = matchedTerms.length;
        const trackMatch = (exp.category || []).includes(track);
        const isRetailNonTech = exp.id === 'exp-sodimac';
        const recommended = !isRetailNonTech || track === 'crm_ops' || !compactMode;

        const orderedBullets = [...exp.bullets].sort((a, b) => {
            const normA = normalizeText(a);
            const normB = normalizeText(b);
            const hitsA = profileMatchedKeywords.filter(mk => mk.aliases.some(al => textContainsAlias(normA, al))).length;
            const hitsB = profileMatchedKeywords.filter(mk => mk.aliases.some(al => textContainsAlias(normB, al))).length;
            return hitsB - hitsA;
        });

        let recommendationLevel = 'medium';
        let recommendationBadge = 'Recomendada';
        let recommendationReason = '';

        if (isRetailNonTech && !recommended) {
            recommendationLevel = 'low';
            recommendationBadge = 'Sugerida omitir';
            recommendationReason =
                'Experiencia previa en retail/caja con baja relación directa con esta vacante. Omitirla mantiene el foco en TI/procesos (márcala solo si la oferta valora retail o caja).';
        } else if (kwHits >= 2 || (kwHits >= 1 && trackMatch)) {
            recommendationLevel = 'high';
            recommendationBadge = 'Muy recomendada';
            const termsPreview = matchedTerms.slice(0, 5).join(', ');
            recommendationReason = termsPreview
                ? `Respalda con experiencia real requisitos pedidos en la oferta (${termsPreview}) y se alinea con ${TRACK_LABELS[track]}.`
                : `Alineada directamente con el enfoque ${TRACK_LABELS[track]}.`;
        } else if (exp.startYear >= 2023) {
            recommendationLevel = 'high';
            recommendationBadge = 'Recomendada (Reciente)';
            recommendationReason =
                'Es parte de tu experiencia práctica más reciente en software; aporta continuidad cronológica valorada por ATS y reclutadores.';
        } else {
            recommendationLevel = 'medium';
            recommendationBadge = 'Recomendada';
            recommendationReason =
                'Respalda más de 3 años de trayectoria laboral formal, trabajo en equipo y continuidad operativa.';
        }

        return {
            ...exp,
            bullets: orderedBullets,
            matchedTerms,
            relevanceScore: kwHits * 3 + (trackMatch ? 3 : 0) + (exp.priority || 0) * 0.3,
            recommendationLevel,
            recommendationBadge,
            recommendationReason,
            recommendedByEngine: recommended,
            included: false // SIEMPRE sin check por defecto
        };
    });

    experienceRecommendations.sort((a, b) => (b.startYear || 0) - (a.startYear || 0));

    // 5. Evaluar y recomendar PROYECTOS con su PORQUÉ — SIN CHECK por defecto
    const scoredProjects = profile.projects.map(proj => {
        const projCorpus = normalizeText(`${proj.name} ${proj.description} ${(proj.tech || []).join(' ')} ${(proj.keywords || []).join(' ')}`);
        const matchedTerms = profileMatchedKeywords
            .filter(mk => mk.aliases.some(a => textContainsAlias(projCorpus, a)))
            .map(mk => mk.canonical);
        const kwHits = matchedTerms.length;
        const trackMatch = (proj.category || []).includes(track);
        return {
            ...proj,
            matchedTerms,
            trackMatch,
            relevanceScore: kwHits * 4 + (trackMatch ? 4 : 0),
            matchedCount: kwHits
        };
    });

    scoredProjects.sort((a, b) => b.relevanceScore - a.relevanceScore);
    const maxRecommendedProjects = compactMode ? 4 : 6;
    const projectRecommendations = scoredProjects.map((p, index) => {
        const recommended = index < maxRecommendedProjects && (p.matchedCount > 0 || p.trackMatch || index < 2);
        const termsPreview = p.matchedTerms.slice(0, 4).join(', ');
        let recommendationLevel = 'low';
        let recommendationBadge = 'Opcional';
        let recommendationReason = '';

        if (recommended) {
            recommendationLevel = index < 2 || p.matchedCount >= 2 ? 'high' : 'medium';
            recommendationBadge = index < 2 ? 'Top recomendado' : 'Recomendado';
            if (termsPreview && p.trackMatch) {
                recommendationReason = `Demuestra evidencia práctica en ${termsPreview} y encaja directamente con ${TRACK_LABELS[track]}.`;
            } else if (termsPreview) {
                recommendationReason = `Aporta keywords exactas de la oferta (${termsPreview}) que elevan la compatibilidad ATS.`;
            } else {
                recommendationReason = `Proyecto representativo del enfoque ${TRACK_LABELS[track]} que respalda tu dominio práctico.`;
            }
        } else {
            recommendationLevel = 'low';
            recommendationBadge = 'Opcional (en reserva)';
            if (termsPreview) {
                recommendationReason = `Tiene afinidad parcial (${termsPreview}), pero hay proyectos con mayor coincidencia. Dejarlo fuera mantiene el CV enfocado en 1-2 páginas.`;
            } else {
                recommendationReason = `Enfocado en ${(p.tech || []).slice(0, 3).join(', ')}, con menor relación directa a esta oferta.`;
            }
        }

        return {
            ...p,
            recommendationLevel,
            recommendationBadge,
            recommendationReason,
            recommendedByEngine: recommended,
            included: false // SIEMPRE sin check por defecto
        };
    });

    return {
        offerInput: {
            jobTitle: jobTitle.trim(),
            company: company.trim(),
            offerUrl: offerUrl.trim(),
            offerText: offerText.trim()
        },
        track,
        trackLabel: TRACK_LABELS[track],
        detectedInOffer,
        profileMatchedKeywords: profileMatchedKeywords.map(k => ({ name: k.canonical, category: k.category })),
        profileMissingKeywords: profileMissingKeywords.map(k => ({ name: k.canonical, category: k.category })),
        skillCategories: skillRecommendations,
        experiences: experienceRecommendations,
        projects: projectRecommendations
    };
}

/**
 * PASO 2: Construye el CV ATS únicamente con las Habilidades Técnicas, Experiencias
 * y Proyectos que Tiare decidió marcar, y calcula la probabilidad REAL (0-100%)
 * de ser llamada a entrevista evaluando ese CV generado contra la oferta.
 */
export function buildAndEvaluateCVFromAnalysis(profile, analysis, extraConfirmedSkills = []) {
    const cleanJobTitle = analysis.offerInput.jobTitle || '';
    const company = analysis.offerInput.company || 'Postulación';
    const track = analysis.track;

    const baseTrackHeadline = profile.roleHeadlines[track] || profile.personal.headline;
    const tailoredHeadline = cleanJobTitle
        ? `${cleanJobTitle} | Analista Programadora & Estudiante de Ing. en Informática`
        : baseTrackHeadline;

    // Clonar las selecciones actuales hechas por Tiare
    const skillCategories = analysis.skillCategories.map(c => ({ ...c }));
    if (extraConfirmedSkills.length > 0) {
        skillCategories.unshift({
            id: 'extra_confirmed',
            label: 'Competencias Adicionales Confirmadas',
            skills: [...extraConfirmedSkills],
            matchedSkills: [...extraConfirmedSkills],
            matchedTerms: [...extraConfirmedSkills],
            included: true,
            recommendedByEngine: true
        });
    }

    const experiences = analysis.experiences.map(e => ({ ...e, bullets: [...e.bullets] }));
    const projects = analysis.projects.map(p => ({ ...p }));

    // Construir resumen natural solo con habilidades/temas que SÍ están respaldados por lo que marcó
    const activeSkillsList = skillCategories.filter(c => c.included);
    const activeExpList = experiences.filter(e => e.included);
    const activeProjList = projects.filter(p => p.included);

    const selectedCorpus = normalizeText([
        ...activeSkillsList.flatMap(c => c.skills || []),
        ...activeExpList.flatMap(e => [e.role, ...(e.bullets || [])]),
        ...activeProjList.flatMap(p => [p.name, p.description, ...(p.tech || [])])
    ].join(' '));

    const matchedInSelected = analysis.detectedInOffer.filter(entry =>
        entry.aliases.some(a => textContainsAlias(selectedCorpus, a)) ||
        textContainsAlias(selectedCorpus, entry.canonical)
    );

    const matchedTechNames = matchedInSelected
        .filter(k => ['frontend', 'backend', 'databases', 'mobile', 'cloud_devops', 'qa_cyber', 'procesos_proyectos', 'crm_ops'].includes(k.category))
        .map(k => humanizeSkillForProse(k.canonical));
    const matchedSoftNames = matchedInSelected
        .filter(k => k.category === 'tools_soft')
        .map(k => humanizeSkillForProse(k.canonical));

    let tailoredSummary = '';
    if (matchedTechNames.length > 0) {
        const targetRolePhrase = cleanJobTitle
            ? `orientada al rol de ${cleanJobTitle}`
            : `enfocada en ${TRACK_LABELS[track]}`;
        const techList = formatSpanishList(matchedTechNames.slice(0, 6));
        const softPhrase = matchedSoftNames.length
            ? `, aplicando ${formatSpanishList(matchedSoftNames.slice(0, 3))}`
            : ', aplicando metodologías ágiles y buenas prácticas de ingeniería de software';

        tailoredSummary = `Analista Programadora titulada y estudiante de Ingeniería en Informática (Duoc UC), ${targetRolePhrase}. Cuento con experiencia práctica comprobada en ${techList}, desarrollando soluciones digitales confiables y escalables${softPhrase}. Combino una sólida base técnica con orientación a resultados medibles y mejora continua.`;
    } else {
        const targetRolePhrase = cleanJobTitle
            ? `orientada al rol de ${cleanJobTitle}`
            : `enfocada en ${TRACK_LABELS[track]}`;
        tailoredSummary = `Analista Programadora titulada y estudiante de Ingeniería en Informática (Duoc UC), ${targetRolePhrase}. Enfocada en aportar soluciones tecnológicas eficientes, trabajo colaborativo y mejora continua.`;
    }

    const cvModel = {
        meta: {
            jobTitle: cleanJobTitle || TRACK_LABELS[track],
            company,
            offerUrl: analysis.offerInput.offerUrl || '',
            track,
            trackLabel: TRACK_LABELS[track],
            language: 'es',
            generatedAt: new Date().toISOString(),
            refinedByAI: false
        },
        personal: { ...profile.personal },
        headline: tailoredHeadline,
        summary: tailoredSummary,
        skillCategories,
        experiences,
        projects,
        education: profile.education.map(e => ({ ...e })),
        certifications: profile.certifications.map(c => ({ ...c })),
        languages: profile.languages.map(l => ({ ...l }))
    };

    const diagnostics = evaluateGeneratedCV(cvModel, analysis);
    return { cvModel, diagnostics };
}

/**
 * PASO 3: Calcula la probabilidad REAL (0-100%) de llamado a entrevista / compatibilidad
 * evaluando EXCLUSIVAMENTE lo que está contenido en el CV generado actual contra la oferta.
 *
 * Fórmula transparente:
 *  - 55% Cobertura real de requisitos/keywords de la oferta presentes EN ESTE CV generado
 *  - 25% Solidez de evidencia (Experiencias y Proyectos incluidos que respaldan la oferta)
 *  - 20% Estructura y legibilidad para filtros ATS / IA
 */
export function evaluateGeneratedCV(cvModel, analysis) {
    const detected = analysis?.detectedInOffer || [];
    const totalDetected = detected.length;
    const cvCorpus = buildGeneratedCVCorpus(cvModel);

    const matchedKeywords = [];
    const missingKeywords = [];

    for (const entry of detected) {
        const presentInGeneratedCV =
            entry.aliases.some(alias => textContainsAlias(cvCorpus, alias)) ||
            textContainsAlias(cvCorpus, entry.canonical);
        if (presentInGeneratedCV) {
            matchedKeywords.push({ name: entry.canonical, category: entry.category });
        } else {
            missingKeywords.push({ name: entry.canonical, category: entry.category });
        }
    }

    const activeSkills = (cvModel.skillCategories || []).filter(c => c.included !== false && c.skills?.length);
    const activeExperiences = (cvModel.experiences || []).filter(e => e.included !== false);
    const activeProjects = (cvModel.projects || []).filter(p => p.included !== false);

    // 1. Cobertura de requisitos de la oferta EN EL CV GENERADO (0 - 100)
    const keywordCoverage = totalDetected > 0
        ? Math.round((matchedKeywords.length / totalDetected) * 100)
        : (activeSkills.length > 0 ? 50 : 0);

    // 2. Evidencia concreta en Experiencias y Proyectos incluidos (0 - 100)
    let evidenceScore = 0;
    if (activeExperiences.length > 0) {
        evidenceScore += Math.min(45, activeExperiences.length * 18);
    }
    if (activeProjects.length > 0) {
        evidenceScore += Math.min(35, activeProjects.length * 10);
    }
    if (activeSkills.length > 0) {
        evidenceScore += Math.min(20, activeSkills.length * 6);
    }
    evidenceScore = Math.min(100, evidenceScore);

    // 3. Checklist ATS real sobre el CV generado (0 - 100)
    const parseabilityChecks = [
        {
            id: 'single-column',
            label: 'Diseño Harvard de 1 columna (sin tablas ni gráficos)',
            passed: true,
            detail: 'Legible de arriba hacia abajo por Workday, Buk, Lever, Greenhouse y Computrabajo.'
        },
        {
            id: 'selectable-text',
            label: 'PDF vectorial con texto 100% seleccionable (sin imagen ni fecha)',
            passed: true,
            detail: 'Descarga directa limpia CV_Tiare_Perez_Concha.pdf.'
        },
        {
            id: 'has-skills',
            label: `Sección Habilidades Técnicas incluida (${activeSkills.length} bloque/s)`,
            passed: activeSkills.length > 0,
            detail: activeSkills.length > 0
                ? 'Las habilidades clave están visibles para el escaneo de filtros IA.'
                : 'No marcaste ningún bloque de Habilidades Técnicas. Incluye al menos 1 o 2 afines a la oferta.'
        },
        {
            id: 'has-experience',
            label: `Experiencia Profesional incluida (${activeExperiences.length} experiencia/s)`,
            passed: activeExperiences.length > 0,
            detail: activeExperiences.length > 0
                ? 'Aporta respaldo laboral cronológico verificable.'
                : 'No incluiste ninguna experiencia laboral; esto reduce fuertemente la probabilidad de entrevista.'
        },
        {
            id: 'has-projects',
            label: `Proyectos Técnicos incluidos (${activeProjects.length} proyecto/s)`,
            passed: activeProjects.length > 0,
            detail: activeProjects.length > 0
                ? 'Los proyectos seleccionados demuestran aplicación práctica.'
                : 'Agrega 2 a 4 proyectos alineados con la vacante para respaldar tus habilidades.'
        },
        {
            id: 'keyword-match',
            label: totalDetected > 0
                ? `Requisitos de la oferta presentes en este CV (${matchedKeywords.length}/${totalDetected})`
                : 'Oferta con pocos requisitos técnicos explícitos',
            passed: totalDetected > 0 ? keywordCoverage >= 60 : activeSkills.length > 0,
            detail: totalDetected > 0
                ? `Este CV generado cubre el ${keywordCoverage}% de las palabras clave detectadas en la vacante.`
                : 'Pega la descripción completa con requisitos para una evaluación más precisa.'
        }
    ];

    const passedChecksCount = parseabilityChecks.filter(c => c.passed).length;
    const parseabilityScore = Math.round((passedChecksCount / parseabilityChecks.length) * 100);

    // Cálculo final transparente (0 a 100%)
    // Si no incluyó NINGUNA experiencia, proyecto ni habilidad, el puntaje cae drásticamente (máx 15%)
    let overallScore = Math.round(keywordCoverage * 0.55 + evidenceScore * 0.25 + parseabilityScore * 0.20);
    if (activeExperiences.length === 0 && activeProjects.length === 0 && activeSkills.length === 0) {
        overallScore = Math.min(overallScore, 12);
    } else if (activeExperiences.length === 0 && activeProjects.length === 0) {
        overallScore = Math.min(overallScore, 35);
    }
    overallScore = Math.max(0, Math.min(100, overallScore));

    let interviewVerdict = 'Baja probabilidad de llamado a entrevista';
    let verdictLevel = 'low';
    if (overallScore >= 80) {
        interviewVerdict = 'Alta probabilidad de pasar filtro IA y pasar a entrevista';
        verdictLevel = 'high';
    } else if (overallScore >= 55) {
        interviewVerdict = 'Probabilidad media — agrega más requisitos o proyectos afines para subirla';
        verdictLevel = 'medium';
    }

    return {
        overallScore,
        keywordCoverage,
        parseabilityScore,
        alignmentScore: evidenceScore,
        interviewVerdict,
        verdictLevel,
        formulaExplanation: `Cálculo real sobre este CV: 55% requisitos cubiertos (${keywordCoverage}%) + 25% evidencia en exp./proyectos/habilidades (${evidenceScore}%) + 20% formato ATS (${parseabilityScore}%).`,
        track: analysis?.track || 'fullstack',
        trackLabel: analysis?.trackLabel || 'Desarrollo Full-Stack',
        totalDetectedKeywords: totalDetected,
        matchedKeywords,
        missingKeywords,
        checks: parseabilityChecks
    };
}

/**
 * Wrapper de compatibilidad (usado solo en tests rápidos si se requiere generación en 1 paso).
 */
export function generateTailoredCV(profile, offerInput, options = {}) {
    const analysis = analyzeOfferForRecommendations(profile, offerInput, options);
    analysis.skillCategories.forEach(c => { c.included = c.recommendedByEngine; });
    analysis.experiences.forEach(e => { e.included = e.recommendedByEngine; });
    analysis.projects.forEach(p => { p.included = p.recommendedByEngine; });
    return buildAndEvaluateCVFromAnalysis(profile, analysis, options.extraConfirmedSkills || []);
}

/**
 * Descubre dinámicamente el mejor modelo Gemini disponible para generateContent
 * excluyendo siempre el modelo que acaba de fallar (evita bucles 404).
 */
async function resolveAvailableGeminiModel(apiKey, failedModel = '') {
    const cleanFailed = String(failedModel || '').replace(/^models\//, '').trim();
    const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey.trim())}`;
    const res = await fetch(listUrl);
    if (!res.ok) return cleanFailed === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash' : 'gemini-3.5-flash-lite';
    const data = await res.json().catch(() => ({}));
    const models = (data.models || [])
        .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map(m => String(m.name || '').replace(/^models\//, ''))
        .filter(m => m && m !== cleanFailed);

    if (!models.length) return 'gemini-3.5-flash-lite';

    // Prioridad: modelos flash 3.x / más recientes, descartando versiones retiradas (1.5 / 2.0 / 2.5)
    const flashCandidates = models
        .filter(m => /gemini.*flash/i.test(m) && !/(audio|image|tts|embedding|robotics|computer-use|thinking|1\.5|2\.0|2\.5)/i.test(m))
        .sort((a, b) => b.localeCompare(a));

    const stableFlash = flashCandidates.find(m => !/(preview|exp)/i.test(m));
    if (stableFlash) return stableFlash;
    if (flashCandidates.length) return flashCandidates[0];

    const anyFlash = models
        .filter(m => /gemini.*flash/i.test(m) && !/(audio|image|tts|embedding|robotics|computer-use)/i.test(m))
        .sort((a, b) => b.localeCompare(a));
    if (anyFlash.length) return anyFlash[0];

    return models.find(m => /^gemini-/i.test(m) && !/(embedding|tts|imagen)/i.test(m)) || models[0];
}

async function callGeminiGenerate(apiKey, modelName, prompt, expectJson = true, options = {}) {
    const cleanModel = String(modelName || 'gemini-3.5-flash-lite').replace(/^models\//, '').trim();
    const generationConfig = expectJson
        ? { temperature: options.temperature ?? 0.35, responseMimeType: 'application/json', maxOutputTokens: options.maxOutputTokens || 4096 }
        : { temperature: options.temperature ?? 0.45, maxOutputTokens: options.maxOutputTokens || 4096 };

    const tryOnce = async (targetModel) => {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig
            })
        });
        if (response.ok) {
            const data = await response.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
            return { ok: true, text, resolvedModel: targetModel };
        }
        const errData = await response.json().catch(() => ({}));
        return {
            ok: false,
            status: response.status,
            message: errData.error?.message || response.statusText
        };
    };

    const first = await tryOnce(cleanModel);
    if (first.ok) return { text: first.text, resolvedModel: first.resolvedModel };

    // Si es 404 (modelo retirado/no disponible), primero extraer el reemplazo sugerido en el mensaje de Google
    if (first.status === 404 || /no longer available|not found/i.test(first.message)) {
        const candidates = [];
        const suggestedMatch = first.message.match(/use\s+models\/([a-zA-Z0-9._-]+)/i);
        if (suggestedMatch && suggestedMatch[1] && suggestedMatch[1] !== cleanModel) {
            candidates.push(suggestedMatch[1]);
        }
        const discovered = await resolveAvailableGeminiModel(apiKey, cleanModel);
        if (discovered && discovered !== cleanModel && !candidates.includes(discovered)) {
            candidates.push(discovered);
        }
        if (!candidates.includes('gemini-3.5-flash-lite') && cleanModel !== 'gemini-3.5-flash-lite') {
            candidates.push('gemini-3.5-flash-lite');
        }

        for (const candidate of candidates) {
            const retry = await tryOnce(candidate);
            if (retry.ok) {
                return { text: retry.text, resolvedModel: retry.resolvedModel };
            }
        }
    }

    throw new Error(`Error Gemini (${first.status}): ${first.message}`);
}

function resolveOpenAIEndpoint(provider, customEndpoint = '') {
    if (provider === 'custom') {
        const clean = String(customEndpoint || '').trim();
        if (!clean) throw new Error('Ingresa la URL del endpoint compatible con OpenAI en "Acceso e IA".');
        return clean;
    }
    return provider === 'deepseek'
        ? 'https://api.deepseek.com/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';
}

/**
 * Prueba rápida de conexión de API Key (Gemini / OpenAI / DeepSeek / Custom).
 */
export async function testAIConnection(aiSettings) {
    const { provider = 'gemini', apiKey = '', model = '', customEndpoint = '' } = aiSettings || {};
    if (!apiKey || !apiKey.trim()) {
        throw new Error('Ingresa una API Key para probar la conexión.');
    }

    if (provider === 'gemini') {
        const initialModel = model.trim() || 'gemini-3.5-flash-lite';
        const { resolvedModel } = await callGeminiGenerate(apiKey, initialModel, 'Responde solo con: OK', false, { maxOutputTokens: 40, temperature: 0.2 });
        return { ok: true, resolvedModel };
    }

    const isDeepSeek = provider === 'deepseek';
    const endpoint = resolveOpenAIEndpoint(provider, customEndpoint);
    const chosenModel = model.trim() || (isDeepSeek ? 'deepseek-chat' : 'gpt-4o-mini');

    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey.trim()}`
        },
        body: JSON.stringify({
            model: chosenModel,
            max_tokens: 10,
            messages: [{ role: 'user', content: 'Responde solo: OK' }]
        })
    });
    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(`Error ${provider.toUpperCase()} (${response.status}): ${errData.error?.message || response.statusText}`);
    }
    return { ok: true, resolvedModel: chosenModel };
}

/**
 * Capa Híbrida Opcional: Refina la redacción del resumen y viñetas usando
 * Google Gemini, OpenAI o DeepSeek con estricta fidelidad a los hechos reales.
 */
export async function refineCVWithAI(cvModel, offerText, aiSettings) {
    const { provider = 'gemini', apiKey = '', model = '', language = 'es' } = aiSettings || {};
    if (!apiKey || !apiKey.trim()) {
        throw new Error('Configura primero tu API Key en la pestaña "Acceso e IA".');
    }

    const langInstruction = language === 'en'
        ? 'Write ALL output fields strictly in professional English tailored for ATS systems.'
        : 'Escribe TODOS los campos de salida estrictamente en español profesional neutral (Chile/LATAM) optimizado para sistemas ATS.';

    const activeExperiences = cvModel.experiences.filter(e => e.included).map(e => ({
        id: e.id,
        role: e.role,
        company: e.company,
        period: e.period,
        bullets: e.bullets
    }));

    const activeProjects = cvModel.projects.filter(p => p.included).map(p => ({
        id: p.id,
        name: p.name,
        tech: p.tech,
        description: p.description
    }));

    const prompt = `Eres un experto senior en reclutamiento tecnológico y optimización de CVs para sistemas ATS / filtros de IA.

REGLAS INQUEBRANTABLES:
1. USA ÚNICAMENTE hechos, empresas, tecnologías, títulos y logros presentes en el perfil real proporcionado. PROHIBIDO inventar experiencia, años adicionales, empresas o herramientas que la candidata no tenga.
2. Integra de forma natural las palabras clave exactas de la oferta laboral que sí correspondan con la experiencia real de la candidata.
3. Usa verbos de acción fuertes al inicio de cada bullet, lenguaje conciso y orientado a resultados.
4. ${langInstruction}
5. Devuelve ÚNICAMENTE un objeto JSON válido sin bloques markdown ni texto adicional, con esta estructura exacta:
{
  "headline": "Titular profesional ATS de máximo 110 caracteres",
  "summary": "Resumen profesional de 3 a 4 líneas máximo optimizado para la vacante",
  "experiences": [
    { "id": "exp-id", "bullets": ["bullet 1", "bullet 2", "bullet 3"] }
  ],
  "projects": [
    { "id": "proj-id", "description": "Descripción concisa orientada a impacto y stack de 1-2 líneas" }
  ]
}

OFERTA LABORAL OBJETIVO:
Cargo: ${cvModel.meta.jobTitle}
Empresa: ${cvModel.meta.company}
Descripción:
${offerText.slice(0, 6000)}

PERFIL REAL DE TIARE PÉREZ CONCHA:
Titular base: ${cvModel.headline}
Resumen actual: ${cvModel.summary}
Habilidades reales: ${cvModel.skillCategories.map(c => `${c.label}: ${c.skills.join(', ')}`).join(' | ')}
Experiencias reales: ${JSON.stringify(activeExperiences)}
Proyectos reales: ${JSON.stringify(activeProjects)}
`;

    let rawText = '';
    let resolvedModel = model.trim();

    if (provider === 'gemini') {
        const geminiModel = model.trim() || 'gemini-3.5-flash-lite';
        const res = await callGeminiGenerate(apiKey, geminiModel, prompt, true);
        rawText = res.text;
        resolvedModel = res.resolvedModel;
    } else {
        const isDeepSeek = provider === 'deepseek';
        const endpoint = resolveOpenAIEndpoint(provider, aiSettings?.customEndpoint);
        const chosenModel = model.trim() || (isDeepSeek ? 'deepseek-chat' : 'gpt-4o-mini');
        resolvedModel = chosenModel;

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey.trim()}`
            },
            body: JSON.stringify({
                model: chosenModel,
                temperature: 0.35,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: 'Responde estrictamente con un objeto JSON válido sin texto extra.' },
                    { role: 'user', content: prompt }
                ]
            })
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(`Error ${provider.toUpperCase()} (${response.status}): ${errData.error?.message || response.statusText}`);
        }
        const data = await response.json();
        rawText = data.choices?.[0]?.message?.content || '';
    }

    // Limpiar posibles bloques ```json ... ```
    const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

    let parsed;
    try {
        parsed = JSON.parse(cleaned);
    } catch {
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (!match) {
            throw new Error('La IA no devolvió un JSON válido. Intenta nuevamente.');
        }
        parsed = JSON.parse(match[0]);
    }

    // Aplicar cambios respetando la estructura real de cvModel
    const updated = structuredClone(cvModel);
    if (parsed.headline && typeof parsed.headline === 'string') {
        updated.headline = parsed.headline.trim();
    }
    if (parsed.summary && typeof parsed.summary === 'string') {
        updated.summary = parsed.summary.trim();
    }
    if (Array.isArray(parsed.experiences)) {
        const byId = new Map(parsed.experiences.map(e => [e.id, e]));
        updated.experiences = updated.experiences.map(exp => {
            const aiExp = byId.get(exp.id);
            if (aiExp && Array.isArray(aiExp.bullets) && aiExp.bullets.length > 0) {
                return { ...exp, bullets: aiExp.bullets.map(b => String(b).trim()).filter(Boolean) };
            }
            return exp;
        });
    }
    if (Array.isArray(parsed.projects)) {
        const byId = new Map(parsed.projects.map(p => [p.id, p]));
        updated.projects = updated.projects.map(proj => {
            const aiProj = byId.get(proj.id);
            if (aiProj && typeof aiProj.description === 'string' && aiProj.description.trim()) {
                return { ...proj, description: aiProj.description.trim() };
            }
            return proj;
        });
    }

    updated.meta.language = language;
    updated.meta.refinedByAI = true;
    updated.meta.aiProvider = provider;
    updated.meta.aiModel = resolvedModel;
    updated.meta.generatedAt = new Date().toISOString();

    return updated;
}

/**
 * Capa 2 del Asistente de Ortografía y Gramática:
 * Revisa y pule tildes, signos de puntuación, concordancia y estilo profesional
 * en todo el CV usando la IA configurada sin alterar ningún dato real.
 */
export async function polishGrammarWithAI(cvModel, aiSettings) {
    const { provider = 'gemini', apiKey = '', model = '', language = 'es' } = aiSettings || {};
    if (!apiKey || !apiKey.trim()) {
        throw new Error('Configura tu API Key en "Acceso e IA" para usar el pulido editorial con IA (el corrector LanguageTool + Reglas ES funciona gratis sin clave).');
    }

    const activeExperiences = (cvModel.experiences || []).filter(e => e.included !== false).map(e => ({
        id: e.id,
        bullets: e.bullets
    }));
    const activeProjects = (cvModel.projects || []).filter(p => p.included !== false).map(p => ({
        id: p.id,
        description: p.description
    }));
    const education = (cvModel.education || []).map(ed => ({
        id: ed.id,
        details: ed.details || ''
    }));

    const langName = language === 'en' ? 'inglés profesional' : 'español profesional (Chile/LATAM)';
    const prompt = `Eres un corrector ortográfico y de estilo editorial experto en currículums tecnológicos en ${langName}.

TAREA ESTRICTA:
1. Revisa y corrige ÚNICAMENTE ortografía, acentos/tildes, signos de puntuación, mayúsculas, concordancia gramatical y fluidez natural.
2. PROHIBIDO inventar, eliminar o cambiar empresas, fechas, títulos, tecnologías o métricas reales.
3. Asegúrate de que cada párrafo y viñeta inicie con mayúscula y termine con punto final limpio, sin espacios dobles ni barras innecesarias en prosa.
4. Devuelve ÚNICAMENTE un JSON válido sin texto extra ni markdown con esta estructura exacta:
{
  "headline": "Titular corregido",
  "summary": "Resumen corregido",
  "experiences": [{ "id": "exp-id", "bullets": ["viñeta 1 corregida", "..."] }],
  "projects": [{ "id": "proj-id", "description": "Descripción corregida." }],
  "education": [{ "id": "edu-id", "details": "Detalle corregido." }],
  "correctionsSummary": ["Resumen breve de correcciones aplicadas (máximo 5 ítems)"]
}

DATOS ACTUALES DEL CV:
${JSON.stringify({
    headline: cvModel.headline,
    summary: cvModel.summary,
    experiences: activeExperiences,
    projects: activeProjects,
    education
})}`;

    let rawText = '';
    let resolvedModel = model.trim();

    if (provider === 'gemini') {
        const res = await callGeminiGenerate(apiKey, model.trim() || 'gemini-3.5-flash-lite', prompt, true);
        rawText = res.text;
        resolvedModel = res.resolvedModel;
    } else {
        const isDeepSeek = provider === 'deepseek';
        const endpoint = resolveOpenAIEndpoint(provider, aiSettings?.customEndpoint);
        const chosenModel = model.trim() || (isDeepSeek ? 'deepseek-chat' : 'gpt-4o-mini');
        resolvedModel = chosenModel;

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey.trim()}`
            },
            body: JSON.stringify({
                model: chosenModel,
                temperature: 0.15,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: 'Responde estrictamente con un objeto JSON válido.' },
                    { role: 'user', content: prompt }
                ]
            })
        });
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(`Error ${provider.toUpperCase()} (${response.status}): ${errData.error?.message || response.statusText}`);
        }
        const data = await response.json();
        rawText = data.choices?.[0]?.message?.content || '';
    }

    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(match ? match[0] : cleaned);

    const updated = structuredClone(cvModel);
    if (typeof parsed.headline === 'string' && parsed.headline.trim()) updated.headline = parsed.headline.trim();
    if (typeof parsed.summary === 'string' && parsed.summary.trim()) updated.summary = parsed.summary.trim();

    if (Array.isArray(parsed.experiences)) {
        const mapExp = new Map(parsed.experiences.map(e => [e.id, e]));
        updated.experiences = updated.experiences.map(exp => {
            const c = mapExp.get(exp.id);
            if (c && Array.isArray(c.bullets) && c.bullets.length) {
                return { ...exp, bullets: c.bullets.map(b => String(b).trim()).filter(Boolean) };
            }
            return exp;
        });
    }
    if (Array.isArray(parsed.projects)) {
        const mapProj = new Map(parsed.projects.map(p => [p.id, p]));
        updated.projects = updated.projects.map(proj => {
            const c = mapProj.get(proj.id);
            if (c && typeof c.description === 'string' && c.description.trim()) {
                return { ...proj, description: c.description.trim() };
            }
            return proj;
        });
    }
    if (Array.isArray(parsed.education)) {
        const mapEdu = new Map(parsed.education.map(ed => [ed.id, ed]));
        updated.education = updated.education.map(ed => {
            const c = mapEdu.get(ed.id);
            if (c && typeof c.details === 'string' && c.details.trim()) {
                return { ...ed, details: c.details.trim() };
            }
            return ed;
        });
    }

    return {
        cvModel: updated,
        resolvedModel,
        correctionsSummary: Array.isArray(parsed.correctionsSummary) ? parsed.correctionsSummary : []
    };
}

/**
 * Asistente LLM de Onboarding (para quien clone el repositorio):
 * Convierte texto libre o un currículum pegado en la estructura completa
 * de Perfil Maestro + Portfolio Web. Cualquier sección no mencionada queda vacía []
 * para omitirse automáticamente en el portfolio.
 */
export async function buildProfileFromFreeTextWithAI(rawText, aiSettings) {
    const { provider = 'gemini', apiKey = '', model = '' } = aiSettings || {};
    if (!apiKey || !apiKey.trim()) {
        throw new Error('Configura tu API Key en "Acceso e IA" para usar el Asistente IA de llenado automático.');
    }
    if (!rawText || rawText.trim().length < 25) {
        throw new Error('Escribe o pega tu CV actual / información profesional (al menos 25 caracteres).');
    }

    const prompt = `Eres un asistente experto en currículums y portfolios web.
A partir del texto proporcionado por el usuario, extrae y estructura sus datos reales en un JSON válido.

REGLAS ESTRICTAS:
1. NO inventes empresas, fechas, títulos, proyectos ni tecnologías que no aparezcan en el texto.
2. Si el usuario no menciona alguna sección (por ejemplo certificaciones, proyectos, foto o estadísticas), deja ese campo como cadena vacía "" o arreglo vacío [] (el portfolio omitirá automáticamente las secciones vacías).
3. CORRECCIÓN ORTOGRÁFICA OBLIGATORIA: el usuario puede escribir rápido, sin tildes, con errores de tipeo, abreviaturas o mala puntuación. Corrige TODA la ortografía, acentuación (tildes), mayúsculas y puntuación antes de generar cada campo, redactando en español profesional impecable (respetando los nombres técnicos exactos como React, Node.js, PostgreSQL, Azure, AWS, Excel, etc.).
4. Devuelve ÚNICAMENTE un JSON válido sin texto extra ni markdown con esta estructura exacta:
{
  "personal": {
    "fullName": "Nombre Completo",
    "shortName": "Nombre y Apellido",
    "brandSuffix": ".dev",
    "initials": "XX",
    "headline": "Titular profesional ATS",
    "roleSubtitle": "Cargo o especialidad",
    "availabilityBadge": "Disponible para oportunidades",
    "location": "Ciudad, País",
    "phone": "",
    "email": "",
    "linkedin": "",
    "portfolio": "",
    "github": "",
    "photoUrl": "",
    "cvPdfUrl": ""
  },
  "summaryBase": "Resumen profesional completo de 3 a 4 líneas.",
  "portfolioHeroBio": "Bio breve y cercana para el Hero del portfolio.",
  "portfolioStats": [
    { "value": "+2", "label": "Años de experiencia", "icon": "fa-solid fa-briefcase", "color": "blue" }
  ],
  "skillCategories": [
    { "id": "cat-1", "label": "Nombre Categoría", "skills": ["Skill 1", "Skill 2"] }
  ],
  "experiences": [
    {
      "id": "exp-1",
      "role": "Cargo",
      "company": "Empresa",
      "location": "Ciudad",
      "period": "2023 – Actualidad",
      "startYear": 2023,
      "priority": 9,
      "category": ["fullstack"],
      "keywords": ["keyword1"],
      "tags": ["Tag 1"],
      "bullets": ["Logro o responsabilidad 1."]
    }
  ],
  "projects": [
    {
      "id": "proj-1",
      "name": "Nombre Proyecto",
      "type": "Implementado",
      "categoryLabel": "Web / Datos / etc.",
      "color": "blue",
      "icon": "fa-solid fa-code",
      "category": ["fullstack"],
      "tech": ["Tech 1"],
      "keywords": ["tech1"],
      "description": "Descripción clara del proyecto."
    }
  ],
  "education": [
    { "id": "edu-1", "degree": "Título o Carrera", "institution": "Institución", "period": "2020 – 2024", "details": "Detalle opcional." }
  ],
  "certifications": [
    { "name": "Certificado", "issuer": "Entidad", "icon": "fa-solid fa-certificate", "color": "blue" }
  ],
  "languages": [
    { "language": "Español", "level": "Nativo" }
  ]
}

TEXTO DEL USUARIO:
${rawText.slice(0, 10000)}`;

    let rawResponse = '';
    let resolvedModel = model.trim();

    if (provider === 'gemini') {
        const res = await callGeminiGenerate(apiKey, model.trim() || 'gemini-3.5-flash-lite', prompt, true);
        rawResponse = res.text;
        resolvedModel = res.resolvedModel;
    } else {
        const isDeepSeek = provider === 'deepseek';
        const endpoint = resolveOpenAIEndpoint(provider, aiSettings?.customEndpoint);
        const chosenModel = model.trim() || (isDeepSeek ? 'deepseek-chat' : 'gpt-4o-mini');
        resolvedModel = chosenModel;

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey.trim()}`
            },
            body: JSON.stringify({
                model: chosenModel,
                temperature: 0.2,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: 'Responde estrictamente con un objeto JSON válido.' },
                    { role: 'user', content: prompt }
                ]
            })
        });
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(`Error ${provider.toUpperCase()} (${response.status}): ${errData.error?.message || response.statusText}`);
        }
        const data = await response.json();
        rawResponse = data.choices?.[0]?.message?.content || '';
    }

    const cleaned = rawResponse.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(match ? match[0] : cleaned);

    return { profile: parsed, resolvedModel };
}

/**
 * Coach de Carrera Conversacional con IA (solo cuando hay API Key configurada).
 * Permite conversar libremente sobre intereses, hobbies, cargo/sueldo deseado,
 * descubrir habilidades ocultas y recibir recomendaciones para mejorar el CV
 * tanto SIN estudios adicionales como CON formación/certificaciones opcionales.
 */
export async function chatWithCareerCoachAI(chatHistory, currentProfile, aiSettings) {
    const { provider = 'gemini', apiKey = '', model = '' } = aiSettings || {};
    if (!apiKey || !apiKey.trim()) {
        throw new Error('Configura primero tu API Key en "Acceso e IA" para conversar con el Coach IA.');
    }

    const compactProfile = {
        nombre: currentProfile?.personal?.fullName || 'Usuario',
        titular: currentProfile?.personal?.headline || '',
        resumen: currentProfile?.summaryBase || '',
        habilidades: (currentProfile?.skillCategories || []).map(c => `${c.label}: ${(c.skills || []).join(', ')}`),
        experiencias: (currentProfile?.experiences || []).map(e => `${e.role} en ${e.company} (${e.period})`),
        proyectos: (currentProfile?.projects || []).map(p => `${p.name} [${(p.tech || []).join(', ')}]`),
        educacion: (currentProfile?.education || []).map(ed => `${ed.degree} - ${ed.institution}`),
        certificaciones: (currentProfile?.certifications || []).map(c => `${c.name} (${c.issuer})`)
    };

    const systemContext = `Eres un Coach de Carrera, Orientador Profesional y Especialista ATS senior, cercano, claro y práctico (en español de Chile/LATAM).

PERFIL ACTUAL DEL USUARIO:
${JSON.stringify(compactProfile)}

TU MISIÓN EN ESTA CONVERSACIÓN:
1. Ayuda al usuario a descubrir habilidades ocultas, logros cotidianos, fortalezas transferibles e intereses que le puedan servir en su currículum o portfolio.
2. Si el usuario menciona un cargo objetivo o expectativa de sueldo/renta, da una orientación realista y concreta dividida en:
   - **Mejoras SIN estudios adicionales** (cómo reenfocar su experiencia actual, logros medibles, proyectos demostrativos, palabras clave ATS y habilidades que ya posee).
   - **Mejoras CON estudios/certificaciones opcionales** (solo si realmente suman valor: cursos cortos, certificaciones reconocidas o herramientas específicas de alto retorno).
3. El usuario puede escribir rápido con errores de tipeo o sin tildes: comprende siempre su intención y redacta tus propuestas de frases/habilidades para el CV con **ortografía, tildes y puntuación impecables**.
4. Haz 1 o 2 preguntas breves de seguimiento al final cuando ayude a seguir descubriendo habilidades nuevas.
5. Sé conciso, estructurado con viñetas claras, honesto y prohibido inventar experiencia falsa.`;

    const transcript = (chatHistory || [])
        .slice(-12)
        .map(m => `${m.role === 'user' ? 'USUARIO' : 'COACH IA'}: ${m.content}`)
        .join('\n\n');

    let replyText = '';
    let resolvedModel = model.trim();

    if (provider === 'gemini') {
        const prompt = `${systemContext}\n\nHISTORIAL DE CONVERSACIÓN:\n${transcript}\n\nCOACH IA:`;
        const res = await callGeminiGenerate(apiKey, model.trim() || 'gemini-3.5-flash-lite', prompt, false);
        replyText = res.text.trim();
        resolvedModel = res.resolvedModel;
    } else {
        const isDeepSeek = provider === 'deepseek';
        const endpoint = resolveOpenAIEndpoint(provider, aiSettings?.customEndpoint);
        const chosenModel = model.trim() || (isDeepSeek ? 'deepseek-chat' : 'gpt-4o-mini');
        resolvedModel = chosenModel;

        const messages = [
            { role: 'system', content: systemContext },
            ...(chatHistory || []).slice(-12).map(m => ({
                role: m.role === 'user' ? 'user' : 'assistant',
                content: m.content
            }))
        ];

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey.trim()}`
            },
            body: JSON.stringify({
                model: chosenModel,
                temperature: 0.55,
                messages
            })
        });
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(`Error ${provider.toUpperCase()} (${response.status}): ${errData.error?.message || response.statusText}`);
        }
        const data = await response.json();
        replyText = (data.choices?.[0]?.message?.content || '').trim();
    }

    return { reply: replyText, resolvedModel };
}

/**
 * Helper interno para enviar un prompt de texto libre al proveedor IA configurado
 * (Gemini con fallback automático de modelo, OpenAI o DeepSeek).
 */
async function callFreeformLLM(promptText, systemRole, aiSettings, temperature = 0.45) {
    const { provider = 'gemini', apiKey = '', model = '' } = aiSettings || {};
    if (!apiKey || !apiKey.trim()) {
        throw new Error('Configura primero tu API Key en la pestaña "Acceso e IA" para usar Entrevista y Entrenamiento con IA.');
    }

    if (provider === 'gemini') {
        const fullPrompt = `${systemRole}\n\n${promptText}`;
        const res = await callGeminiGenerate(apiKey, model.trim() || 'gemini-3.5-flash-lite', fullPrompt, false);
        return { text: res.text.trim(), resolvedModel: res.resolvedModel };
    }

    const isDeepSeek = provider === 'deepseek';
    const endpoint = resolveOpenAIEndpoint(provider, aiSettings?.customEndpoint);
    const chosenModel = model.trim() || (isDeepSeek ? 'deepseek-chat' : 'gpt-4o-mini');

    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey.trim()}`
        },
        body: JSON.stringify({
            model: chosenModel,
            temperature,
            messages: [
                { role: 'system', content: systemRole },
                { role: 'user', content: promptText }
            ]
        })
    });
    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(`Error ${provider.toUpperCase()} (${response.status}): ${errData.error?.message || response.statusText}`);
    }
    const data = await response.json();
    return { text: (data.choices?.[0]?.message?.content || '').trim(), resolvedModel: chosenModel };
}

function summarizeCandidateForInterview(application, profile) {
    const cv = application?.cvSnapshot;
    const src = cv || profile || {};
    return {
        nombre: src.personal?.fullName || profile?.personal?.fullName || 'Candidata',
        titular: cv?.headline || profile?.personal?.headline || '',
        resumen: cv?.summary || profile?.summaryBase || '',
        habilidades: (src.skillCategories || []).map(c => `${c.label}: ${(c.skills || []).join(', ')}`),
        experiencias: (src.experiences || []).filter(e => e.included !== false).map(e => `${e.role} en ${e.company} (${e.period}): ${(e.bullets || []).slice(0, 2).join(' | ')}`),
        proyectos: (src.projects || []).filter(p => p.included !== false).map(p => `${p.name} [${(p.tech || []).join(', ')}]: ${p.description || ''}`)
    };
}

/**
 * Genera una Guía de Estudio + Preguntas Probables + Desafío de Prueba Técnica
 * 100% adaptada a una oferta específica en estado Entrevista / Prueba técnica / Simular entrevista.
 */
export async function generateInterviewStudyPackAI(application, profile, options, aiSettings) {
    const mode = options?.mode || 'simulador_rrhh';
    const modality = options?.modality || 'online';
    const verbosity = options?.verbosity || 'equilibrada';
    const customObs = (options?.customObs || '').trim();
    const modeLabels = {
        simulador_rrhh: 'Entrevista de RR.HH., Competencias y Fit Cultural',
        prueba_tecnica: 'Estudio Intensivo y Práctica para Prueba Técnica',
        entrevista_tecnica: 'Entrevista Técnica con Líder / Jefe de Área (Arquitectura, Procesos y Casos)'
    };
    const verbosityRules = {
        concisa: 'EXTENSIÓN: Sé CONCISO y directo al grano (ahorra tokens, usa viñetas breves de 1-2 líneas sin relleno).',
        equilibrada: 'EXTENSIÓN: Equilibrada, clara y práctica.',
        detallada: 'EXTENSIÓN: Detallada y profunda, con ejemplos concretos paso a paso.',
        fogueo: 'EXTENSIÓN: Ultra-directa tipo fogueo rápido (listas cortas y preguntas concretas sin introducciones largas).'
    };
    const modalityLabel = modality === 'presencial'
        ? 'Presencial (en oficina / sala con pizarra o entrevista cara a cara)'
        : 'Online (videollamada Teams/Meet/Zoom, compartir pantalla o live coding)';

    const candidate = summarizeCandidateForInterview(application, profile);
    const companyName = (application.company || 'Anónima').trim();
    const isAnon = !companyName || /^(anonim|confidencial|empresa\s+anonim|empresa\s+confidencial|empresa\s+ejemplo)/i.test(companyName.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));

    const systemRole = 'Eres un entrevistador técnico senior, reclutador TI y mentor de pruebas técnicas en Chile/LATAM. Hablas en español claro, directo, motivador y extremadamente práctico.';

    const prompt = `Prepara un KIT COMPLETO DE ENTRENAMIENTO personalizado para esta oferta laboral.
${verbosityRules[verbosity] || verbosityRules.equilibrada}

DATOS DE LA OFERTA:
- Empresa: ${companyName} ${application.companyFolio ? `(Folio ${application.companyFolio})` : ''}
- Cargo: ${application.jobTitle || 'Vacante'}
- Modalidad de la entrevista: ${modalityLabel}
- Enfoque elegido: ${modeLabels[mode] || modeLabels.simulador_rrhh}
- Notas privadas de la candidata: ${application.notes || 'Ninguna'}
${customObs ? `- OBSERVACIONES / PRUEBA ESPECÍFICA DE LA CANDIDATA (PRIORIDAD ALTA): ${customObs}` : ''}
- Texto de la oferta:
${(application.offerText || '').slice(0, 5000)}

PERFIL / CV REAL QUE ENVIÓ LA CANDIDATA:
${JSON.stringify(candidate)}

${!isAnon ? `REFERENCIAS DE LA EMPRESA: Si conoces formatos habituales de entrevistas, pruebas técnicas previas o comentarios públicos de procesos de selección en "${companyName}" (o empresas equivalentes de su rubro), utilízalos como referencia práctica para diseñar las preguntas y el ejercicio (indicando con honestidad si es referencia conocida del proceso o patrón del rubro).` : ''}

ENTREGA EXACTAMENTE ESTAS 4 SECCIONES BIEN FORMATEADAS (usando títulos claros y viñetas):
1. **🎯 Temas Prioritarios para Estudiar (Qué repasar sí o sí)**: lista de 4 a 6 temas concretos basados en los requisitos de la oferta${customObs ? ' y en las observaciones de la candidata' : ''}, indicando prioridad (Alta/Media) y qué concepto dominar.
2. **💬 6 Preguntas Muy Probables + Cómo Responder con TU Experiencia Real**: incluye preguntas reales que harían en esta vacante y sugiere cómo responder citando proyectos o experiencias reales del perfil de la candidata (sin inventar nada).
3. **🧪 Ejercicio / Mini Prueba Técnica Simulada**: diseña 1 ejercicio práctico realista (de código, SQL, arquitectura, QA o análisis de procesos según el cargo${customObs ? ' y la prueba específica mencionada' : ''}) con enunciado claro para practicar ahora mismo.
4. **✅ Consejos Tácticos para Modalidad ${modality === 'presencial' ? 'Presencial' : 'Online'}**: 4 recomendaciones concretas y 2 preguntas inteligentes que la candidata puede hacerle al entrevistador al final.`;

    const res = await callFreeformLLM(prompt, systemRole, aiSettings, 0.45);
    return { content: res.text, resolvedModel: res.resolvedModel };
}

/**
 * Simulador interactivo turno a turno con IA (entrevista online/presencial o práctica de prueba técnica).
 */
export async function runInterviewSimulatorTurnAI(chatHistory, application, profile, options, aiSettings) {
    const mode = options?.mode || 'simulador_rrhh';
    const modality = options?.modality || 'online';
    const verbosity = options?.verbosity || 'equilibrada';
    const customObs = (options?.customObs || '').trim();
    const modeInstructions = {
        simulador_rrhh: 'Actúas como Reclutador/a Senior de RR.HH. evalúando motivación, logros STAR, trabajo en equipo, expectativas y claridad comunicacional.',
        prueba_tecnica: 'Actúas como Evaluador/a de Prueba Técnica: propones preguntas técnicas concretas, ejercicios cortos de lógica/SQL/código/procesos o debugging, revisas la respuesta de la candidata, corriges errores con claridad y subes gradualmente la dificultad.',
        entrevista_tecnica: 'Actúas como Tech Lead / Jefe de Área: haces preguntas situacionales sobre decisiones técnicas, proyectos del CV, manejo de incidencias, arquitectura, seguridad, QA o gestión de proyectos.'
    };
    const verbosityRules = {
        concisa: 'PREFERENCIA DE EXTENSIÓN: Responde de forma MUY CONCISA (máximo 5-7 líneas por turno para ahorrar tokens).',
        equilibrada: 'PREFERENCIA DE EXTENSIÓN: Equilibrada y clara.',
        detallada: 'PREFERENCIA DE EXTENSIÓN: Detallada, con explicaciones técnicas completas y ejemplos.',
        fogueo: 'PREFERENCIA DE EXTENSIÓN: Modo FOGUEO RÁPIDO: da puntaje + 1 línea de mejora y lanza la siguiente pregunta inmediatamente.'
    };
    const modalityNote = modality === 'presencial'
        ? 'La entrevista es PRESENCIAL (en oficina). Incluye de vez en cuando breves tips de postura, pizarra o interacción cara a cara.'
        : 'La entrevista es ONLINE (videollamada). Incluye de vez en cuando breves tips de cámara, compartir pantalla o claridad verbal.';

    const candidate = summarizeCandidateForInterview(application, profile);
    const companyName = (application.company || 'Empresa Confidencial').trim();
    const isAnon = !companyName || /^(anonim|confidencial|empresa\s+anonim|empresa\s+confidencial|empresa\s+ejemplo)/i.test(companyName.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));

    const systemRole = `Eres un Simulador Interactivo de Entrevistas y Pruebas Técnicas personalizado para una oferta laboral real.
${modeInstructions[mode] || modeInstructions.simulador_rrhh}
${modalityNote}
${verbosityRules[verbosity] || verbosityRules.equilibrada}
${!isAnon ? `Si existen referencias públicas conocidas sobre pruebas técnicas o estilo de entrevista en "${companyName}", úsalas como inspiración realista para las preguntas/ejercicios.` : ''}
${customObs ? `INSTRUCCIÓN / PRUEBA ESPECÍFICA DE LA CANDIDATA (SEGUIR SIEMPRE): ${customObs}` : ''}

OFERTA OBJETIVO:
- Empresa: ${companyName} ${application.companyFolio ? `(${application.companyFolio})` : ''}
- Cargo: ${application.jobTitle || 'Vacante'}
- Descripción de la oferta: ${(application.offerText || '').slice(0, 3500)}

CV REAL DE LA CANDIDATA:
${JSON.stringify(candidate)}

REGLAS DE LA SIMULACIÓN:
1. Haz SIEMPRE **solo UNA pregunta o ejercicio por turno** para que sea una práctica real e interactiva.
2. Cuando la candidata responda:
   - Primero entrega feedback estructurado breve:
     • **✅ Qué estuvo bien**
     • **🛠️ Qué mejorar** (si hubo algún error técnico o de ortografía/claridad, corrígelo con amabilidad)
     • **📊 Evaluación del turno:** X/10
     • **💡 Ejemplo de frase potente** (opcional, 1-2 líneas)
   - Luego pasa inmediatamente a la **siguiente pregunta o ejercicio** adaptado al cargo.
3. Si la candidata pide ayuda, pista o solución de un ejercicio técnico, explícalo paso a paso de forma didáctica y luego propón un nuevo reto para afianzar lo aprendido.`;

    const transcript = (chatHistory || [])
        .slice(-14)
        .map(m => `${m.role === 'user' ? 'CANDIDATA' : 'ENTREVISTADOR IA'}: ${m.content}`)
        .join('\n\n');

    const prompt = `HISTORIAL DE LA SIMULACIÓN:\n${transcript}\n\nENTREVISTADOR IA:`;
    const res = await callFreeformLLM(prompt, systemRole, aiSettings, 0.5);
    return { reply: res.text, resolvedModel: res.resolvedModel };
}

/**
 * Investigación opcional de la empresa con IA antes de la entrevista (solo cuando no es anónima).
 */
export async function researchCompanyForInterviewAI(application, profile, aiSettings) {
    const company = (application?.company || '').trim();
    const jobTitle = (application?.jobTitle || '').trim() || 'Vacante';
    const location = (profile?.personal?.location || 'Chile / LATAM').trim();

    const systemRole = 'Eres un analista de mercado laboral y coach de entrevistas experto en investigación previa de empresas en Chile y Latinoamérica. Si no conoces datos recientes o exactos de una empresa pequeña/privada, dilo con honestidad y explica qué revisar en su web/LinkedIn sin inventar hechos falsos.';

    const prompt = `Necesito un BRIEFING PRÁCTICO DE INVESTIGACIÓN sobre la empresa "${company}" antes de ir a una entrevista para el cargo "${jobTitle}" (ubicación de referencia: ${location}).

CONTEXTO DE LA OFERTA:
${(application?.offerText || '').slice(0, 2500)}

NOTAS ADICIONALES DE LA ENTREVISTA:
${application?.notes || 'Ninguna'}

ENTREGA ESTAS 5 SECCIONES CLARAS Y DIRECTAS:
1. **🏢 Quién es ${company} y a qué se dedica**: rubro, modelo de negocio, productos/servicios principales y tipo de clientes (si es una empresa pequeña o poco documentada, indícalo con honestidad y deduce el perfil desde la oferta).
2. **🎯 Posibles desafíos del área para el cargo "${jobTitle}"**: qué dolores o prioridades suele tener una empresa de este rubro al contratar este perfil.
3. **💡 Puntos clave para destacar tu valor**: 3 ideas concretas de cómo conectar la entrevista con el negocio de esta empresa para demostrar que investigaste.
4. **❓ 4 Preguntas inteligentes que TÚ puedes hacerles al final**: preguntas estratégicas que causan excelente impresión.
5. **🔍 Checklist de 5 minutos antes de entrar**: qué verificar rápido en Google, LinkedIn o el sitio web oficial de ${company} (noticias recientes, cultura, entrevistadores, etc.).`;

    const res = await callFreeformLLM(prompt, systemRole, aiSettings, 0.4);
    return { content: res.text, resolvedModel: res.resolvedModel };
}
