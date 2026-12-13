# 🗄️ Diagrama y Esquema de Base de Datos (Normalizado v2 — 11 Colecciones) — Portfolio Dinámico & Intranet CV ATS

Este documento describe todas las colecciones/documentos normalizados en **Cloud Firestore** (arquitectura oficial en producción, costo \$0 sin pausas por inactividad) y su equivalencia en tablas relacionales **SQL / Supabase / PostgreSQL** con claves foráneas (`FOREIGN KEY ... ON DELETE CASCADE`).

> **Diseño Normalizado Completo (v2):** Ningún documento concentra listas masivas ni adjuntos binarios duplicados:
> - El perfil maestro separa sus 5 bloques pesados en **`profile_sections/{sectionId}`** y sus archivos de diplomas/títulos en **`public_attachments/{attId}`**.
> - Cada respaldo Rollback crea un **documento nuevo independiente** en **`profile_backups/{backupId}`** (jamás sobrescribe anteriores; la Intranet muestra máximo los últimos 5).
> - Las postulaciones se dividen en **4 colecciones relacionadas** por `applicationId` (`applications`, `application_documents`, `application_interviews`, `application_study_notes`).

---

## 1. Arquitectura de Datos y Flujo de Seguridad

```mermaid
flowchart TD
    Public["🌐 Portfolio Público (tiare/index.html)"] -->|Lectura pública| PF_Main[("public_portfolio/main")]
    Public -->|Lectura pública| PF_Media[("public_portfolio/media")]
    Public -->|Descarga on-demand| PF_Att[("public_attachments/{attId}")]

    Intranet["🔐 Intranet Privada (tiare/intranet/)"] --> Auth{"Google Auth + Firestore Rules"}
    Auth -->|Email autorizado| Storage["Adaptador único: storage-service.js"]

    Storage --> ProfMaster[("profile/master")]
    Storage --> ProfSec[("profile_sections/{sectionId}")]
    Storage --> ProfBackups[("profile_backups/{backupId}")]
    Storage --> PF_Main
    Storage --> PF_Media
    Storage --> PF_Att
    Storage --> Apps[("applications/{appId}")]
    Storage --> AppDocs[("application_documents/{appId}")]
    Storage --> AppInts[("application_interviews/{appId}")]
    Storage --> AppNotes[("application_study_notes/{noteId}")]
    Storage --> AuthEmails[("authorized_emails/{email}")]
    Storage --> SettingsAI[("settings/ai")]

    ProfMaster -. "1:5 secciones" .-> ProfSec
    ProfMaster -. "1:N sin sobrescribir" .-> ProfBackups
    Apps -. "1:1 (FK appId)" .-> AppDocs
    Apps -. "1:1 (FK appId)" .-> AppInts
    Apps -. "1:N (FK applicationId)" .-> AppNotes
```

---

## 2. Diagrama Entidad-Relación (11 Colecciones / Tablas Normalizadas)

```mermaid
erDiagram
    PROFILE_MASTER {
        string docId PK "master (Cabecera liviana)"
        json personal "fullName, shortName, brandIcon, brandSuffix, headline, email, phone, location, redes sociales, whatsapp/telegram float, extraSocials, web3formsKey, contactFormEndpoint"
        json design "accent (10 paletas + rainbow), font, radius, defaultTheme, contactStyle, density, enableMultiLang, fontSizes"
        string summaryBase
        string portfolioHeroBio
        json portfolioStats
        json languages
        number schemaVersion "2"
        string updatedAt
    }

    PROFILE_SECTIONS {
        string sectionId PK "experiences | projects | skills | education | certifications"
        string section
        json items "Experiencias, proyectos, educación o certificaciones (con attachmentId FK)"
        json skillCategories "Solo en sectionId = skills"
        json techStackCards "Solo en sectionId = skills"
        string updatedAt
    }

    PROFILE_BACKUPS {
        string backupId PK "bk_timestamp_rand (1 doc nuevo por guardado)"
        string savedAt "Ordenado desc; Intranet muestra máx. últimos 5"
        string reason
        string summaryLabel
        json profile "Snapshot limpio sin binarios fileDataUrl"
    }

    PUBLIC_PORTFOLIO_MAIN {
        string docId PK "main"
        json personal
        json design
        string summaryBase
        string portfolioHeroBio
        json portfolioStats
        json skillCategories
        json techStackCards
        json experiences
        json projects
        json education "Referencia attachmentId si tiene archivo"
        json certifications "Referencia attachmentId si tiene archivo"
        json languages
        string publishedAt
    }

    PUBLIC_PORTFOLIO_MEDIA {
        string docId PK "media"
        string photoDataUrl "Base64 JPEG comprimido"
        string photoFileName
        string cvPdfDataUrl "Base64 PDF descargable"
        string cvPdfFileName
        string updatedAt
    }

    PUBLIC_ATTACHMENTS {
        string id PK "att_section_timestamp_rand"
        string ownerSection "education | certifications"
        string fileName
        number fileSizeKb
        string fileDataUrl "Base64 PDF o imagen del diploma/certificado"
        string updatedAt
    }

    APPLICATIONS {
        string id PK "app_timestamp_rand (Cabecera liviana)"
        string company
        string companyFolio "EMP-01, EMP-02... si es anónima"
        boolean isAnonymousCompany
        string jobTitle
        string offerUrl
        string offerText
        string status "Postulada | Borrador | En revisión | Simular entrevista | Entrevista | Prueba técnica | Oferta | Descartada"
        string notes
        number atsScore
        string trackLabel
        json matchedKeywords
        json missingKeywords
        boolean refinedByAI
        boolean hasPdf "Índice rápido sin descargar blob"
        string pdfFileName
        number pdfSizeKb
        boolean hasCoverLetter
        boolean hasOutreachMessages
        boolean hasInterviewDetails
        string interviewDateTime "Índice rápido para Agenda"
        string interviewModality
        string interviewLocationLink
        string interviewSalary "Índice rápido para Comparador"
        string interviewSchedule
        number studyNotesCount
        string parentApplicationId FK "Opcional si es CV v2+"
        string rootOfferId
        number versionNumber
        boolean isEditedVariant
        number schemaVersion "2"
        string createdAt
        string updatedAt
    }

    APPLICATION_DOCUMENTS {
        string applicationId PK, FK "1:1 con applications.id"
        string pdfBase64 "PDF vectorial ATS guardado separado"
        string pdfFileName
        number pdfSizeKb
        json cvSnapshot "Snapshot limpio sin binarios ni iconos"
        json selectionState "Selección de experiencias/proyectos/skills"
        string coverLetter "Carta de presentación generada"
        string linkedinMessage "Mensaje corto LinkedIn"
        string emailMessage "Asunto y correo de postulación"
        string updatedAt
    }

    APPLICATION_INTERVIEWS {
        string applicationId PK, FK "1:1 con applications.id"
        string companyBriefing "Investigación de empresa generada con IA"
        json interviewNotes "modality, datetime, dresscode, locationLink, interviewer, contact, salary, schedule, freeNotes"
        json postInterviewChecklist "chk1..chk4, notes, updatedAt"
        string updatedAt
    }

    APPLICATION_STUDY_NOTES {
        string id PK "note_timestamp_rand"
        string applicationId FK "1:N con applications.id"
        string title
        string content "Guía IA, fragmento simulador o apunte manual"
        string source "Guía IA | Simulador IA | Fragmento IA | Manual"
        string savedAt
        string updatedAt
    }

    AUTHORIZED_EMAILS {
        string email PK "correo@gmail.com"
        string note
        string addedBy
        string addedAt
    }

    SETTINGS_AI {
        string docId PK "ai"
        string provider "gemini | openai | deepseek | custom"
        string model
        string apiKey "Privada solo lectura/escritura Admin"
        string customEndpoint "Opcional para Groq/OpenRouter/Local"
        string language "es | en"
        string updatedAt
    }

    PROFILE_MASTER ||--|{ PROFILE_SECTIONS : "1:5 externaliza bloques grandes"
    PROFILE_MASTER ||--o{ PROFILE_BACKUPS : "1:N crea doc nuevo sin sobrescribir"
    PROFILE_SECTIONS }o--o{ PUBLIC_ATTACHMENTS : "referencia diplomas por attachmentId"
    PROFILE_MASTER ||--|| PUBLIC_PORTFOLIO_MAIN : "publica versión web"
    PUBLIC_PORTFOLIO_MAIN ||--|| PUBLIC_PORTFOLIO_MEDIA : "foto y CV PDF separados"
    PUBLIC_PORTFOLIO_MAIN }o--o{ PUBLIC_ATTACHMENTS : "descarga diplomas on-demand"
    PROFILE_MASTER ||--o{ APPLICATIONS : "origina postulaciones"
    APPLICATIONS |o--o{ APPLICATIONS : "versiona CV v2, v3 (parentApplicationId)"
    APPLICATIONS ||--|| APPLICATION_DOCUMENTS : "1:1 PDF, snapshot, carta y mensajes"
    APPLICATIONS ||--o| APPLICATION_INTERVIEWS : "1:1 ficha entrevista e investigación IA"
    APPLICATIONS ||--o{ APPLICATION_STUDY_NOTES : "1:N apuntes de estudio editables"
```

---

## 3. Reglas de Acceso (Cloud Firestore — 11 Colecciones)

| Colección / Documento | Relación | Lectura | Escritura | Descripción |
|---|---|---|---|---|
| `public_portfolio/main` | Web pública | Pública (`true`) | Solo Autorizados | Contenido visible del Portfolio Web (liviano, sin blobs) |
| `public_portfolio/media` | 1:1 con `main` | Pública (`true`) | Solo Autorizados | Foto de perfil y CV PDF descargable |
| `public_attachments/{attId}` | 1:N (`attachmentId`) | Pública (`true`) | Solo Autorizados | Diplomas/certificados PDF o imagen descargables bajo demanda |
| `profile/master` | Cabecera privada | Solo Autorizados | Solo Autorizados | Datos personales, resumen, stats, diseño e idiomas |
| `profile_sections/{sectionId}` | 1:5 con `master` | Solo Autorizados | Solo Autorizados | `experiences`, `projects`, `skills`, `education`, `certifications` |
| `profile_backups/{backupId}` | 1:N con `master` | Solo Autorizados | Solo Autorizados | Cada Rollback es un doc nuevo (sin sobrescribir; UI muestra últimos 5) |
| `applications/{appId}` | Cabecera liviana | Solo Autorizados | Solo Autorizados | Metadatos de oferta, folios `EMP-XX`, estado, ATS e índices rápidos |
| `application_documents/{appId}` | 1:1 (`appId`) | Solo Autorizados | Solo Autorizados | PDF Base64, snapshot limpio, carta de presentación y mensajes |
| `application_interviews/{appId}` | 1:1 (`appId`) | Solo Autorizados | Solo Autorizados | Ficha de entrevista, investigación IA y checklist post-entrevista |
| `application_study_notes/{noteId}` | 1:N (`applicationId`) | Solo Autorizados | Solo Autorizados | Apuntes de estudio y fragmentos del simulador (editables/eliminables) |
| `authorized_emails/{email}` | Seguridad | Admin o propio email | Solo Admin Principal | Lista de correos Google invitados |
| `settings/ai` | Privado | Solo Autorizados | Solo Autorizados | Proveedor, modelo y API Key privada |

---

## 4. Equivalente SQL Normalizado (Supabase / PostgreSQL)

Si clonas este repositorio y deseas usar **Supabase** en lugar de Firebase, crea estas tablas normalizadas con Row Level Security (RLS) y adapta únicamente `tiare/intranet/js/storage-service.js` y `tiare/js/portfolio-dynamic.js`:

```sql
create table public_portfolio (
  doc_id text primary key, -- 'main' y 'media'
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public_attachments (
  id text primary key,
  owner_section text not null, -- 'education' | 'certifications'
  file_name text not null,
  file_size_kb integer default 0,
  file_data_url text not null,
  updated_at timestamptz not null default now()
);

create table profile_master (
  doc_id text primary key default 'master',
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table profile_sections (
  section_id text primary key, -- 'experiences' | 'projects' | 'skills' | 'education' | 'certifications'
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 1 fila nueva por cada guardado (nunca sobrescribe anteriores; consultar ORDER BY saved_at DESC LIMIT 5)
create table profile_backups (
  id text primary key,
  saved_at timestamptz not null default now(),
  reason text,
  summary_label text,
  profile jsonb not null default '{}'::jsonb
);
create index idx_profile_backups_saved_at on profile_backups(saved_at desc);

-- Cabecera liviana de cada postulación (sin blobs ni duplicación)
create table applications (
  id text primary key,
  company text not null,
  company_folio text,
  is_anonymous_company boolean default false,
  job_title text not null,
  offer_url text,
  offer_text text,
  status text not null default 'Postulada',
  notes text,
  ats_score integer default 0,
  track_label text,
  matched_keywords jsonb default '[]'::jsonb,
  missing_keywords jsonb default '[]'::jsonb,
  refined_by_ai boolean default false,
  has_pdf boolean default false,
  pdf_file_name text,
  pdf_size_kb integer default 0,
  has_cover_letter boolean default false,
  has_outreach_messages boolean default false,
  has_interview_details boolean default false,
  interview_date_time text,
  interview_modality text,
  interview_location_link text,
  interview_salary text,
  interview_schedule text,
  study_notes_count integer default 0,
  parent_application_id text references applications(id) on delete set null,
  root_offer_id text,
  version_number integer default 1,
  is_edited_variant boolean default false,
  schema_version integer default 2,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Relación 1:1 — Documentos y textos pesados separados de la cabecera
create table application_documents (
  application_id text primary key references applications(id) on delete cascade,
  pdf_base64 text,
  pdf_file_name text,
  pdf_size_kb integer default 0,
  cv_snapshot jsonb,
  selection_state jsonb,
  cover_letter text,
  linkedin_message text,
  email_message text,
  updated_at timestamptz not null default now()
);

-- Relación 1:1 — Ficha de entrevista, investigación IA y checklist post-entrevista
create table application_interviews (
  application_id text primary key references applications(id) on delete cascade,
  company_briefing text,
  interview_notes jsonb default '{}'::jsonb,
  post_interview_checklist jsonb default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Relación 1:N — Apuntes de estudio y fragmentos del simulador IA por oferta
create table application_study_notes (
  id text primary key,
  application_id text not null references applications(id) on delete cascade,
  title text not null,
  content text not null,
  source text default 'Manual',
  saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_study_notes_app on application_study_notes(application_id);

create table authorized_emails (
  email text primary key,
  note text,
  added_by text,
  added_at timestamptz not null default now()
);

create table settings_ai (
  doc_id text primary key default 'ai',
  provider text default 'gemini',
  model text,
  api_key text,
  custom_endpoint text,
  language text default 'es',
  updated_at timestamptz not null default now()
);
```
