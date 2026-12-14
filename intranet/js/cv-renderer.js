// ============================================================================
// RENDERIZADOR DE CV FORMATO HARVARD / ATS (100% PARSEABLE POR FILTROS IA)
// Genera HTML limpio de 1 columna, texto plano ATS, Word (.doc) y PDF vectorial
// ============================================================================

function escapeHtml(str = '') {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getSectionLabels(lang = 'es') {
    if (lang === 'en') {
        return {
            summary: 'PROFESSIONAL SUMMARY',
            skills: 'TECHNICAL SKILLS',
            experience: 'PROFESSIONAL EXPERIENCE',
            projects: 'KEY TECHNICAL PROJECTS',
            education: 'EDUCATION',
            certifications: 'CERTIFICATIONS & LANGUAGES',
            languages: 'Languages'
        };
    }
    return {
        summary: 'PERFIL PROFESIONAL',
        skills: 'HABILIDADES TÉCNICAS',
        experience: 'EXPERIENCIA PROFESIONAL',
        projects: 'PROYECTOS TÉCNICOS DESTACADOS',
        education: 'EDUCACIÓN',
        certifications: 'CERTIFICACIONES E IDIOMAS',
        languages: 'Idiomas'
    };
}

/**
 * Escapa texto y, si hay observaciones ortográficas activas para ese segmento,
 * resalta directamente cada fragmento en el documento CV (solo en vista previa).
 */
function renderMarkedText(text = '', segmentKey = '', issuesBySegment = null, activeIssueId = null) {
    const str = String(text || '');
    if (!issuesBySegment || !issuesBySegment.has(segmentKey)) {
        return escapeHtml(str);
    }
    const segIssues = [...issuesBySegment.get(segmentKey)].sort((a, b) => a.offset - b.offset);
    let html = '';
    let cursor = 0;

    for (const issue of segIssues) {
        const start = Math.max(cursor, issue.offset);
        const end = Math.min(str.length, issue.offset + issue.length);
        if (start >= end || start < cursor) continue;

        html += escapeHtml(str.slice(cursor, start));
        const chunk = str.slice(start, end);
        const isActive = activeIssueId && activeIssueId === issue.id;
        html += `<mark class="ats-grammar-mark${isActive ? ' active' : ''}" data-issue-id="${escapeHtml(issue.id)}" title="${escapeHtml(issue.message)}">${escapeHtml(chunk)}</mark>`;
        cursor = end;
    }

    html += escapeHtml(str.slice(cursor));
    return html;
}

/**
 * Renderiza el HTML semántico 100% ATS-friendly del CV (1 columna, sin tablas,
 * sin íconos de fuente ni barras gráficas que rompan parsers automáticos).
 * Si recibe grammarIssues (solo para vista en pantalla), resalta errores inline.
 */
export function renderATSCVHtml(cvModel, grammarIssues = [], activeIssueId = null) {
    const labels = getSectionLabels(cvModel.meta?.language || 'es');
    const p = cvModel.personal;
    const activeExperiences = (cvModel.experiences || []).filter(e => e.included !== false);
    const activeProjects = (cvModel.projects || []).filter(pr => pr.included !== false);

    let issuesBySegment = null;
    if (Array.isArray(grammarIssues) && grammarIssues.length > 0) {
        issuesBySegment = new Map();
        for (const issue of grammarIssues) {
            if (!issuesBySegment.has(issue.segmentKey)) issuesBySegment.set(issue.segmentKey, []);
            issuesBySegment.get(issue.segmentKey).push(issue);
        }
    }

    const contactItems = [
        p.location,
        p.phone,
        p.email,
        p.linkedin ? `LinkedIn: ${p.linkedin.replace(/^https?:\/\/(www\.)?/, '')}` : '',
        p.portfolio ? `Portfolio: ${p.portfolio.replace(/^https?:\/\//, '')}` : ''
    ].filter(Boolean);

    const skillsHtml = (cvModel.skillCategories || [])
        .filter(cat => cat.included !== false && cat.skills && cat.skills.length > 0)
        .map(cat => `
            <p class="ats-skill-line">
                <strong>${escapeHtml(cat.label)}:</strong> ${escapeHtml(cat.skills.join(', '))}
            </p>
        `)
        .join('');

    const experiencesHtml = activeExperiences
        .map(exp => `
            <article class="ats-entry">
                <div class="ats-entry-header">
                    <h3 class="ats-entry-title">${escapeHtml(exp.role)} — <span class="ats-entry-org">${escapeHtml(exp.company)}</span></h3>
                    <span class="ats-entry-date">${escapeHtml(exp.period)}</span>
                </div>
                ${exp.location ? `<p class="ats-entry-sub">${escapeHtml(exp.location)}</p>` : ''}
                <ul class="ats-bullet-list">
                    ${(exp.bullets || []).map((b, bIdx) => `<li>${renderMarkedText(b, `exp:${exp.id}:${bIdx}`, issuesBySegment, activeIssueId)}</li>`).join('')}
                </ul>
            </article>
        `)
        .join('');

    const projectsHtml = activeProjects
        .map(proj => `
            <article class="ats-entry ats-project-entry">
                <div class="ats-entry-header">
                    <h3 class="ats-entry-title">${escapeHtml(proj.name)}</h3>
                    <span class="ats-entry-date">${escapeHtml((proj.tech || []).join(' · '))}</span>
                </div>
                <p class="ats-body-text">${renderMarkedText(proj.description, `proj:${proj.id}`, issuesBySegment, activeIssueId)}</p>
            </article>
        `)
        .join('');

    const educationHtml = (cvModel.education || [])
        .map(ed => `
            <article class="ats-entry ats-edu-entry">
                <div class="ats-entry-header">
                    <h3 class="ats-entry-title">${escapeHtml(ed.degree)} — <span class="ats-entry-org">${escapeHtml(ed.institution)}</span></h3>
                    <span class="ats-entry-date">${escapeHtml(ed.period)}</span>
                </div>
                ${ed.details ? `<p class="ats-body-text">${renderMarkedText(ed.details, `edu:${ed.id}`, issuesBySegment, activeIssueId)}</p>` : ''}
            </article>
        `)
        .join('');

    const certsText = (cvModel.certifications || [])
        .map(c => `${c.name} (${c.issuer})`)
        .join(' • ');

    const langsText = (cvModel.languages || [])
        .map(l => `${l.language}: ${l.level}`)
        .join(' | ');

    return `
        <div class="ats-cv-sheet" lang="${escapeHtml(cvModel.meta?.language || 'es')}">
            <header class="ats-header">
                <h1 class="ats-name">${escapeHtml(p.fullName.toUpperCase())}</h1>
                <p class="ats-headline">${renderMarkedText(cvModel.headline, 'headline', issuesBySegment, activeIssueId)}</p>
                <p class="ats-contact">${escapeHtml(contactItems.join(' | '))}</p>
            </header>

            <section class="ats-section">
                <h2 class="ats-section-title">${labels.summary}</h2>
                <p class="ats-body-text">${renderMarkedText(cvModel.summary, 'summary', issuesBySegment, activeIssueId)}</p>
            </section>

            ${skillsHtml ? `
            <section class="ats-section">
                <h2 class="ats-section-title">${labels.skills}</h2>
                <div class="ats-skills-block">${skillsHtml}</div>
            </section>
            ` : ''}

            ${experiencesHtml ? `
            <section class="ats-section">
                <h2 class="ats-section-title">${labels.experience}</h2>
                ${experiencesHtml}
            </section>
            ` : ''}

            ${activeProjects.length > 0 ? `
            <section class="ats-section">
                <h2 class="ats-section-title">${labels.projects}</h2>
                ${projectsHtml}
            </section>
            ` : ''}

            <section class="ats-section">
                <h2 class="ats-section-title">${labels.education}</h2>
                ${educationHtml}
            </section>

            <section class="ats-section">
                <h2 class="ats-section-title">${labels.certifications}</h2>
                ${certsText ? `<p class="ats-body-text"><strong>Certificaciones:</strong> ${escapeHtml(certsText)}</p>` : ''}
                ${langsText ? `<p class="ats-body-text"><strong>${labels.languages}:</strong> ${escapeHtml(langsText)}</p>` : ''}
            </section>
        </div>
    `;
}

/**
 * Genera versión de texto plano 100% ATS-parseable (ideal para verificar cómo
 * un bot/IA lee el CV o para pegar en portales tipo Workday/GetOnBrd).
 */
export function renderATSCVPlainText(cvModel) {
    const labels = getSectionLabels(cvModel.meta?.language || 'es');
    const p = cvModel.personal;
    const lines = [];

    lines.push(p.fullName.toUpperCase());
    lines.push(cvModel.headline);
    lines.push([p.location, p.phone, p.email, p.linkedin, p.portfolio].filter(Boolean).join(' | '));
    lines.push('');

    lines.push(labels.summary);
    lines.push('------------------------------------------------------------');
    lines.push(cvModel.summary);
    lines.push('');

    const activeSkillsTxt = (cvModel.skillCategories || []).filter(cat => cat.included !== false && cat.skills?.length);
    if (activeSkillsTxt.length > 0) {
        lines.push(labels.skills);
        lines.push('------------------------------------------------------------');
        for (const cat of activeSkillsTxt) {
            lines.push(`${cat.label}: ${cat.skills.join(', ')}`);
        }
        lines.push('');
    }

    lines.push(labels.experience);
    lines.push('------------------------------------------------------------');
    for (const exp of (cvModel.experiences || []).filter(e => e.included !== false)) {
        lines.push(`${exp.role} | ${exp.company} (${exp.period})`);
        for (const b of exp.bullets || []) {
            lines.push(`- ${b}`);
        }
        lines.push('');
    }

    const activeProjects = (cvModel.projects || []).filter(pr => pr.included !== false);
    if (activeProjects.length > 0) {
        lines.push(labels.projects);
        lines.push('------------------------------------------------------------');
        for (const proj of activeProjects) {
            lines.push(`${proj.name} [${(proj.tech || []).join(', ')}]`);
            lines.push(`- ${proj.description}`);
        }
        lines.push('');
    }

    lines.push(labels.education);
    lines.push('------------------------------------------------------------');
    for (const ed of cvModel.education || []) {
        lines.push(`${ed.degree} — ${ed.institution} (${ed.period})`);
        if (ed.details) lines.push(`  ${ed.details}`);
    }
    lines.push('');

    lines.push(labels.certifications);
    lines.push('------------------------------------------------------------');
    for (const c of cvModel.certifications || []) {
        lines.push(`- ${c.name} (${c.issuer})`);
    }
    if (cvModel.languages?.length) {
        lines.push(`${labels.languages}: ${cvModel.languages.map(l => `${l.language} (${l.level})`).join(', ')}`);
    }

    return lines.join('\n');
}

function buildSafeFileName(cvModel, ext) {
    const rawName = (cvModel?.personal?.fullName || 'Curriculum_Vitae')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 40) || 'Curriculum_Vitae';
    return `CV_${rawName}.${ext}`;
}

/**
 * Normaliza caracteres especiales a Latin-1 limpio para máxima compatibilidad
 * con fuentes PDF vectoriales estándar y parsers ATS.
 */
function sanitizePdfText(str = '') {
    return String(str)
        .replace(/[\u2013\u2014]/g, '-')
        .replace(/\u00b7/g, ',')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/\u2022/g, '-')
        .replace(/\u00a0/g, ' ')
        .replace(/[^\x20-\x7E\xA1-\xFF]/g, '');
}

/**
 * Construye la instancia de jsPDF vectorial 100% parseable por ATS / IA
 * (sin fechas, sin URLs ni encabezados del navegador).
 */
function createATSPdfDocument(cvModel) {
    const jsPDFCtor = window.jspdf?.jsPDF;
    if (!jsPDFCtor) return null;

    const doc = new jsPDFCtor({
        orientation: 'portrait',
        unit: 'mm',
        format: 'letter',
        compress: true
    });

    // Metadatos limpios del PDF (sin empresa ni fecha de navegador)
    doc.setProperties({
        title: `${cvModel.personal.fullName} - Curriculum Vitae`,
        author: cvModel.personal.fullName,
        subject: 'Curriculum Vitae',
        creator: 'Curriculum Vitae ATS'
    });

    const pageWidth = doc.internal.pageSize.getWidth();   // 215.9 mm
    const pageHeight = doc.internal.pageSize.getHeight(); // 279.4 mm
    const marginX = 16;
    const marginTop = 15;
    const marginBottom = 14;
    const contentWidth = pageWidth - marginX * 2;
    let y = marginTop;

    const labels = getSectionLabels(cvModel.meta?.language || 'es');
    const p = cvModel.personal;

    const ensureSpace = (neededMm) => {
        if (y + neededMm > pageHeight - marginBottom) {
            doc.addPage();
            y = marginTop;
        }
    };

    const drawSectionHeader = (titleText) => {
        ensureSpace(12);
        y += 2.5;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(17, 24, 39);
        doc.text(sanitizePdfText(titleText.toUpperCase()), marginX, y);
        y += 1.6;
        doc.setDrawColor(120, 128, 140);
        doc.setLineWidth(0.35);
        doc.line(marginX, y, pageWidth - marginX, y);
        y += 4.2;
    };

    const drawWrappedParagraph = (text, fontSize = 9.5, style = 'normal', indent = 0, extraGap = 1.6) => {
        const clean = sanitizePdfText(text);
        if (!clean) return;
        doc.setFont('helvetica', style);
        doc.setFontSize(fontSize);
        doc.setTextColor(31, 41, 55);
        const lines = doc.splitTextToSize(clean, contentWidth - indent);
        const lineHeight = fontSize * 0.43;
        ensureSpace(lines.length * lineHeight + extraGap);
        for (const line of lines) {
            ensureSpace(lineHeight + 1);
            doc.text(line, marginX + indent, y);
            y += lineHeight;
        }
        y += extraGap;
    };

    // --- ENCABEZADO DEL CV ---
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16.5);
    doc.setTextColor(0, 0, 0);
    doc.text(sanitizePdfText(p.fullName.toUpperCase()), pageWidth / 2, y, { align: 'center' });
    y += 5.5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(31, 41, 55);
    const headlineLines = doc.splitTextToSize(sanitizePdfText(cvModel.headline), contentWidth);
    for (const hl of headlineLines) {
        doc.text(hl, pageWidth / 2, y, { align: 'center' });
        y += 4.4;
    }

    const contactItems = [
        p.location,
        p.phone,
        p.email,
        p.linkedin ? `LinkedIn: ${p.linkedin.replace(/^https?:\/\/(www\.)?/, '')}` : '',
        p.portfolio ? `Portfolio: ${p.portfolio.replace(/^https?:\/\//, '')}` : ''
    ].filter(Boolean);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(55, 65, 81);
    const contactLines = doc.splitTextToSize(sanitizePdfText(contactItems.join(' | ')), contentWidth);
    for (const cl of contactLines) {
        doc.text(cl, pageWidth / 2, y, { align: 'center' });
        y += 3.8;
    }

    y += 0.8;
    doc.setDrawColor(17, 24, 39);
    doc.setLineWidth(0.55);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 3.5;

    // --- PERFIL PROFESIONAL ---
    drawSectionHeader(labels.summary);
    drawWrappedParagraph(cvModel.summary, 9.4, 'normal', 0, 1.8);

    // --- HABILIDADES TÉCNICAS ---
    const validSkills = (cvModel.skillCategories || []).filter(c => c.included !== false && c.skills?.length);
    if (validSkills.length > 0) {
        drawSectionHeader(labels.skills);
        for (const cat of validSkills) {
            const labelPrefix = sanitizePdfText(`${cat.label}: `);
            const skillsBody = sanitizePdfText(cat.skills.join(', '));
            const fullLine = `${labelPrefix}${skillsBody}`;
            doc.setFontSize(9.2);
            const lines = doc.splitTextToSize(fullLine, contentWidth);
            const lh = 4.0;
            ensureSpace(lines.length * lh + 1.2);
            for (let i = 0; i < lines.length; i++) {
                if (i === 0) {
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(0, 0, 0);
                    const prefixWidth = doc.getTextWidth(labelPrefix);
                    doc.text(labelPrefix, marginX, y);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(31, 41, 55);
                    const remainderFirstLine = lines[0].slice(labelPrefix.length);
                    doc.text(remainderFirstLine, marginX + prefixWidth, y);
                } else {
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(31, 41, 55);
                    doc.text(lines[i], marginX, y);
                }
                y += lh;
            }
            y += 1.0;
        }
    }

    // --- EXPERIENCIA PROFESIONAL ---
    const activeExperiences = (cvModel.experiences || []).filter(e => e.included !== false);
    if (activeExperiences.length > 0) {
        drawSectionHeader(labels.experience);
        for (const exp of activeExperiences) {
            ensureSpace(16);
            const dateText = sanitizePdfText(exp.period || '');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9.6);
            doc.setTextColor(0, 0, 0);
            const dateWidth = doc.getTextWidth(dateText) + 4;
            const titleText = sanitizePdfText(`${exp.role} - ${exp.company}`);
            const titleLines = doc.splitTextToSize(titleText, contentWidth - dateWidth);

            doc.text(titleLines[0], marginX, y);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.8);
            doc.setTextColor(55, 65, 81);
            doc.text(dateText, pageWidth - marginX, y, { align: 'right' });
            y += 4.2;

            for (let i = 1; i < titleLines.length; i++) {
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(9.6);
                doc.setTextColor(0, 0, 0);
                doc.text(titleLines[i], marginX, y);
                y += 4.0;
            }

            if (exp.location) {
                doc.setFont('helvetica', 'italic');
                doc.setFontSize(8.5);
                doc.setTextColor(75, 85, 99);
                doc.text(sanitizePdfText(exp.location), marginX, y);
                y += 3.8;
            }

            for (const b of exp.bullets || []) {
                const bulletClean = sanitizePdfText(b);
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(9.2);
                doc.setTextColor(31, 41, 55);
                const bLines = doc.splitTextToSize(bulletClean, contentWidth - 5);
                const lh = 4.0;
                ensureSpace(bLines.length * lh + 1);
                for (let idx = 0; idx < bLines.length; idx++) {
                    if (idx === 0) {
                        doc.text('-', marginX + 1.5, y);
                    }
                    doc.text(bLines[idx], marginX + 5, y);
                    y += lh;
                }
                y += 0.6;
            }
            y += 2.0;
        }
    }

    // --- PROYECTOS TÉCNICOS DESTACADOS ---
    const activeProjects = (cvModel.projects || []).filter(pr => pr.included !== false);
    if (activeProjects.length > 0) {
        drawSectionHeader(labels.projects);
        for (const proj of activeProjects) {
            ensureSpace(14);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9.5);
            doc.setTextColor(0, 0, 0);
            const projTitle = sanitizePdfText(proj.name);
            const titleLines = doc.splitTextToSize(projTitle, contentWidth);
            for (const tl of titleLines) {
                doc.text(tl, marginX, y);
                y += 4.0;
            }

            if (proj.tech?.length) {
                doc.setFont('helvetica', 'italic');
                doc.setFontSize(8.5);
                doc.setTextColor(55, 65, 81);
                const techLines = doc.splitTextToSize(sanitizePdfText(`Stack: ${proj.tech.join(', ')}`), contentWidth);
                for (const tkl of techLines) {
                    doc.text(tkl, marginX, y);
                    y += 3.6;
                }
            }

            drawWrappedParagraph(proj.description, 9.1, 'normal', 0, 2.0);
        }
    }

    // --- EDUCACIÓN ---
    if (cvModel.education?.length > 0) {
        drawSectionHeader(labels.education);
        for (const ed of cvModel.education) {
            ensureSpace(11);
            const dateText = sanitizePdfText(ed.period || '');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9.5);
            doc.setTextColor(0, 0, 0);
            const dateWidth = doc.getTextWidth(dateText) + 4;
            const eduTitle = sanitizePdfText(`${ed.degree} - ${ed.institution}`);
            const eduLines = doc.splitTextToSize(eduTitle, contentWidth - dateWidth);

            doc.text(eduLines[0], marginX, y);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.8);
            doc.setTextColor(55, 65, 81);
            doc.text(dateText, pageWidth - marginX, y, { align: 'right' });
            y += 4.0;
            for (let i = 1; i < eduLines.length; i++) {
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(9.5);
                doc.setTextColor(0, 0, 0);
                doc.text(eduLines[i], marginX, y);
                y += 4.0;
            }
            if (ed.details) {
                drawWrappedParagraph(ed.details, 8.9, 'normal', 0, 1.5);
            }
        }
    }

    // --- CERTIFICACIONES E IDIOMAS ---
    const certsText = (cvModel.certifications || []).map(c => `${c.name} (${c.issuer})`).join(' | ');
    const langsText = (cvModel.languages || []).map(l => `${l.language}: ${l.level}`).join(' | ');
    if (certsText || langsText) {
        drawSectionHeader(labels.certifications);
        if (certsText) drawWrappedParagraph(`Certificaciones: ${certsText}`, 9.1, 'normal', 0, 1.4);
        if (langsText) drawWrappedParagraph(`${labels.languages}: ${langsText}`, 9.1, 'normal', 0, 1.0);
    }

    return doc;
}

/**
 * Genera el PDF vectorial como Base64 liviano (~5-15 KB) para guardarlo
 * directamente dentro del registro de la postulación en Cloud Firestore.
 */
export function buildATSPdfPayload(cvModel) {
    const doc = createATSPdfDocument(cvModel);
    if (!doc) return null;
    const dataUri = doc.output('datauristring');
    const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
    const sizeKb = Math.max(1, Math.round((base64.length * 3) / 4 / 1024));
    return {
        pdfBase64: base64,
        pdfFileName: buildSafeFileName(cvModel, 'pdf'),
        pdfSizeKb: sizeKb,
        pdfGeneratedAt: new Date().toISOString()
    };
}

function base64ToPdfBlob(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: 'application/pdf' });
}

/**
 * Descarga un PDF previamente guardado en Firestore (Base64).
 */
export function downloadStoredPdf(pdfBase64, fileName = 'CV_Tiare_Perez_Concha.pdf') {
    const blob = base64ToPdfBlob(pdfBase64);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Abre en una pestaña nueva el PDF exacto guardado en Firestore para revisarlo antes de entrevista.
 */
export function openStoredPdfInNewTab(pdfBase64) {
    const blob = base64ToPdfBlob(pdfBase64);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/**
 * Exporta PDF vectorial 100% parseable por ATS / IA (descarga directa).
 */
export function exportATSPdf(cvModel) {
    const doc = createATSPdfDocument(cvModel);
    if (!doc) {
        const printContainer = document.getElementById('ats-print-root');
        if (!printContainer) return;
        printContainer.innerHTML = renderATSCVHtml(cvModel);
        const originalTitle = document.title;
        document.title = ' ';
        setTimeout(() => {
            window.print();
            setTimeout(() => {
                document.title = originalTitle;
            }, 400);
        }, 60);
        return;
    }
    doc.save(buildSafeFileName(cvModel, 'pdf'));
}

/**
 * Exporta documento Word (.doc) con formato limpio ATS-friendly compatible con
 * Microsoft Word, LibreOffice y Google Docs.
 */
export function exportATSWordDoc(cvModel) {
    const bodyHtml = renderATSCVHtml(cvModel);
    const wordHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40" lang="${cvModel.meta?.language || 'es'}">
<head>
<meta charset="utf-8">
<title>${escapeHtml(cvModel.personal.fullName)} - CV ATS</title>
<style>
    @page { size: letter; margin: 1.4cm 1.6cm; }
    body { font-family: Calibri, Arial, Helvetica, sans-serif; color: #111827; font-size: 10.5pt; line-height: 1.35; }
    .ats-header { text-align: center; border-bottom: 1.5pt solid #111827; padding-bottom: 6pt; margin-bottom: 10pt; }
    .ats-name { font-size: 17pt; font-weight: bold; margin: 0 0 2pt 0; letter-spacing: 0.5pt; }
    .ats-headline { font-size: 10.5pt; font-weight: bold; color: #1f2937; margin: 0 0 4pt 0; }
    .ats-contact { font-size: 9pt; color: #374151; margin: 0; }
    .ats-section { margin-bottom: 9pt; }
    .ats-section-title { font-size: 10.5pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.6pt; border-bottom: 1pt solid #9ca3af; padding-bottom: 2pt; margin: 0 0 5pt 0; color: #111827; }
    .ats-body-text, .ats-skill-line { margin: 0 0 3pt 0; font-size: 10pt; }
    .ats-entry { margin-bottom: 6pt; }
    .ats-entry-title { font-size: 10.5pt; font-weight: bold; margin: 0; display: inline; }
    .ats-entry-org { font-weight: normal; }
    .ats-entry-date { font-size: 9.5pt; color: #374151; float: right; }
    .ats-entry-sub { font-size: 9pt; color: #4b5563; margin: 1pt 0 2pt 0; font-style: italic; }
    .ats-bullet-list { margin: 2pt 0 0 14pt; padding: 0; }
    .ats-bullet-list li { margin-bottom: 2pt; font-size: 9.8pt; }
</style>
</head>
<body>${bodyHtml}</body>
</html>`;

    const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildSafeFileName(cvModel, 'doc');
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

/**
 * Descarga archivo .txt limpio ATS.
 */
export function exportATSTxt(cvModel) {
    const txt = renderATSCVPlainText(cvModel);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildSafeFileName(cvModel, 'txt');
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

/**
 * Genera y descarga un PDF elegante y profesional para la Carta de Presentación.
 */
export function exportCoverLetterPdf(letterText, profile = {}, meta = {}) {
    const jsPDFCtor = window.jspdf?.jsPDF;
    if (!jsPDFCtor) {
        throw new Error('No se cargó la librería PDF (jsPDF). Recarga la página e inténtalo de nuevo.');
    }

    const doc = new jsPDFCtor({
        orientation: 'portrait',
        unit: 'mm',
        format: 'letter',
        compress: true
    });

    const p = profile?.personal || {};
    const fullName = sanitizePdfText(p.fullName || 'Postulante');
    const headline = sanitizePdfText(p.headline || '');
    const contactLine = sanitizePdfText([p.location, p.phone, p.email, p.linkedin].filter(Boolean).join('  |  '));
    const company = sanitizePdfText(meta.company || '');
    const jobTitle = sanitizePdfText(meta.jobTitle || '');
    const dateStr = sanitizePdfText(new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }));

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 20;
    const contentWidth = pageWidth - marginX * 2;

    // Franja superior ejecutiva sutil
    doc.setFillColor(37, 99, 235);
    doc.rect(0, 0, pageWidth, 6, 'F');

    // Cabecera de identidad del postulante
    let y = 20;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text(fullName, marginX, y);
    y += 6.5;

    if (headline) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(37, 99, 235);
        const hLines = doc.splitTextToSize(headline, contentWidth);
        doc.text(hLines, marginX, y);
        y += hLines.length * 4.8 + 1;
    }

    if (contactLine) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(100, 116, 139);
        const cLines = doc.splitTextToSize(contactLine, contentWidth);
        doc.text(cLines, marginX, y);
        y += cLines.length * 4.2 + 2;
    }

    // Línea divisoria elegante
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.5);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 9;

    // Fecha y referencia de postulación
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(dateStr, pageWidth - marginX, y, { align: 'right' });

    if (jobTitle || company) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        const refText = `Ref.: Postulación ${jobTitle}${company ? ` — ${company}` : ''}`;
        doc.text(sanitizePdfText(refText), marginX, y);
    }
    y += 10;

    // Cuerpo de la carta en párrafos limpios
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59);
    const paragraphs = String(letterText || '').split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
    for (const para of paragraphs) {
        const subLines = para.split('\n');
        for (const sl of subLines) {
            const wrapped = doc.splitTextToSize(sanitizePdfText(sl), contentWidth);
            if (y + wrapped.length * 5.2 > pageHeight - 20) {
                doc.addPage();
                doc.setFillColor(37, 99, 235);
                doc.rect(0, 0, pageWidth, 4, 'F');
                y = 20;
            }
            doc.text(wrapped, marginX, y);
            y += wrapped.length * 5.2;
        }
        y += 3.8;
    }

    // Pie de página discreto
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageHeight - 14, pageWidth - marginX, pageHeight - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(sanitizePdfText(`${fullName}  —  Carta de Presentación`), marginX, pageHeight - 9.5);

    const safeBase = fullName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'Postulante';
    doc.save(`Carta_Presentacion_${safeBase}.pdf`);
}
