// ============================================================================
// PLANTILLA BASE DE PERFIL MAESTRO (SIN DATOS PERSONALES EN EL REPOSITORIO)
// Quien clone este repositorio inicia con esta plantilla limpia y puede
// rellenar sus datos manualmente o usando el Asistente IA (LLM) de la Intranet.
// Los datos reales de la propietaria viven exclusivamente en Cloud Firestore.
// ============================================================================

export const PROFILE_SCHEMA_VERSION = 3;

export const DEFAULT_PROFILE_DATA = {
    profileVersion: PROFILE_SCHEMA_VERSION,
    isTemplate: true,
    personal: {
        fullName: '',
        shortName: '',
        brandSuffix: '.dev',
        initials: 'CV',
        headline: '',
        roleSubtitle: '',
        availabilityBadge: 'Disponible para oportunidades',
        location: '',
        phone: '',
        email: '',
        linkedin: '',
        portfolio: '',
        github: '',
        photoUrl: '',
        cvPdfUrl: '',
        web3formsKey: '',
        availability: '',
        heroHandwriting: '',
        contactHandwriting: '¡Gracias por visitar mi perfil! ♡',
        footerTagline: ''
    },

    summaryBase: '',
    portfolioHeroBio: '',
    portfolioStats: [],

    roleHeadlines: {
        fullstack: '',
        frontend: '',
        backend: '',
        mobile: '',
        cloud_cyber: '',
        crm_ops: '',
        procesos_proyectos: ''
    },

    skillCategories: [],
    techStackCards: [],
    experiences: [],
    projects: [],
    education: [],
    certifications: [],
    languages: []
};

export function isProfileEmpty(profile) {
    if (!profile) return true;
    const hasName = Boolean(profile.personal?.fullName && profile.personal.fullName.trim());
    const hasContent =
        (profile.experiences?.length || 0) > 0 ||
        (profile.projects?.length || 0) > 0 ||
        (profile.skillCategories?.length || 0) > 0;
    return !hasName || !hasContent;
}
