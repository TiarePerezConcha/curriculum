# 🗄️ Diagrama y Esquema de Base de Datos — Portfolio Dinámico & Intranet CV ATS

Este documento describe todas las colecciones/documentos en **Cloud Firestore** (arquitectura oficial en producción, costo \$0 sin pausas por inactividad) y su equivalencia en tablas relacionales **SQL / Supabase / PostgreSQL** para quien clone el repositorio y prefiera otro motor de base de datos.

---

## 1. Arquitectura de Datos y Flujo de Seguridad

```mermaid
flowchart TD
    Public["🌐 Portfolio Público (tiare/index.html)"] -->|Lectura pública| PF_Main[("public_portfolio/main")]
    Public -->|Lectura pública| PF_Media[("public_portfolio/media")]

    Intranet["🔐 Intranet Privada (tiare/intranet/)"] --> Auth{"Google Auth + Firestore Rules"}
    Auth -->|Email autorizado| Storage["Adaptador único: storage-service.js"]

    Storage --> ProfMaster[("profile/master")]
    Storage --> ProfBackups[("profile/backups")]
    Storage --> PF_Main
    Storage --> PF_Media
    Storage --> Apps[("applications/{appId}")]
    Storage --> AuthEmails[("authorized_emails/{email}")]
    Storage --> SettingsAI[("settings/ai")]
```

---

## 2. Diagrama Entidad-Relación (Colecciones / Tablas)

```mermaid
erDiagram
    PROFILE_MASTER {
        string docId PK "master"
        json personal "fullName, shortName, brandIcon, brandSuffix, headline, email, phone, location, linkedin, github, instagram, facebook, tiktok, x, youtube, pinterest, whatsapp, whatsappFloat, telegram, telegramFloat, chatBubbleText, chatGreeting, chatPrefill, extraSocials (con customIconDataUrl), availabilityBadge, heroHandwriting, contactHandwriting, footerTagline, web3formsKey, contactFormEndpoint"
        json design "accent (10 paletas + rainbow), font, radius, defaultTheme, contactStyle, density, enableMultiLang, fontSizes"
        string summaryBase
        string portfolioHeroBio
        json portfolioStats
        json skillCategories
        json techStackCards
        json experiences
        json projects
        json education "incluye url o fileDataUrl opcional"
        json certifications "incluye url o fileDataUrl opcional"
        json languages
        string updatedAt
    }

    PROFILE_BACKUPS {
        string docId PK "backups"
        json snapshots "Hasta 5 snapshots con id, savedAt, reason, summaryLabel, profile"
        string updatedAt
    }

    PUBLIC_PORTFOLIO_MAIN {
        string docId PK "main"
        json personal
        json design "accent, font, radius, defaultTheme, contactStyle, density, enableMultiLang, fontSizes"
        string summaryBase
        string portfolioHeroBio
        json portfolioStats
        json skillCategories
        json techStackCards
        json experiences
        json projects
        json education
        json certifications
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

    APPLICATIONS {
        string id PK "app_timestamp_rand"
        string company
        string companyFolio "EMP-01, EMP-02... si es anónima"
        boolean isAnonymousCompany
        string jobTitle
        string offerUrl
        string offerText
        string status "Postulada | Borrador | En revisión | Simular entrevista | Entrevista | Prueba técnica | Oferta | Descartada"
        string notes
        string coverLetter "Carta de presentación generada (opcional)"
        string linkedinMessage "Mensaje corto LinkedIn (opcional)"
        string emailMessage "Asunto y correo de postulación (opcional)"
        string companyBriefing "Investigación de empresa generada con IA (opcional)"
        json interviewNotes "modality, datetime, dresscode, locationLink, interviewer, contact, salary, schedule, freeNotes"
        json studyNotes "Array de apuntes guardados (id, title, content, source, savedAt)"
        json postInterviewChecklist "chk1..chk4, notes, updatedAt"
        number atsScore
        string trackLabel
        json matchedKeywords
        json missingKeywords
        boolean refinedByAI
        json cvSnapshot
        string pdfBase64 "PDF vectorial ATS guardado en BD"
        string pdfFileName
        number pdfSizeKb
        string parentApplicationId FK "Opcional si es CV v2+"
        string rootOfferId
        number versionNumber
        boolean isEditedVariant
        string createdAt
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

    PROFILE_MASTER ||--o{ PROFILE_BACKUPS : "genera snapshots rollback"
    PROFILE_MASTER ||--|| PUBLIC_PORTFOLIO_MAIN : "publica versión web"
    PUBLIC_PORTFOLIO_MAIN ||--|| PUBLIC_PORTFOLIO_MEDIA : "foto y CV PDF"
    PROFILE_MASTER ||--o{ APPLICATIONS : "genera CV ATS por oferta"
    APPLICATIONS |o--o{ APPLICATIONS : "versiona CV v2, v3 (parentApplicationId)"
```

---

## 3. Reglas de Acceso (Cloud Firestore)

| Colección / Documento | Lectura | Escritura | Descripción |
|---|---|---|---|
| `public_portfolio/main` | Pública (`true`) | Solo Admin/Autorizados | Contenido visible del Portfolio Web |
| `public_portfolio/media` | Pública (`true`) | Solo Admin/Autorizados | Foto de perfil y CV PDF descargable |
| `profile/master` | Solo Autorizados | Solo Autorizados | Perfil maestro editable para ATS + Portfolio |
| `profile/backups` | Solo Autorizados | Solo Autorizados | Últimos 5 snapshots automáticos (Rollback) |
| `applications/{id}` | Solo Autorizados | Solo Autorizados | Historial de postulaciones, folios `EMP-XX`, estados y PDF ATS |
| `authorized_emails/{email}` | Admin Principal o propio email | Solo Admin Principal | Lista de correos Google invitados |
| `settings/ai` | Solo Autorizados | Solo Autorizados | Proveedor, modelo y API Key privada |

---

## 4. Equivalente SQL (Si prefieres usar Supabase / PostgreSQL)

Si clonas este repositorio y deseas usar **Supabase** en lugar de Firebase, crea estas tablas con Row Level Security (RLS) y adapta únicamente los métodos de `tiare/intranet/js/storage-service.js` y `tiare/js/portfolio-dynamic.js`:

```sql
create table public_portfolio (
  doc_id text primary key, -- 'main' y 'media'
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table profile_store (
  doc_id text primary key, -- 'master' y 'backups'
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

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
  cover_letter text,
  linkedin_message text,
  email_message text,
  company_briefing text,
  interview_notes jsonb default '{}'::jsonb,
  study_notes jsonb default '[]'::jsonb,
  post_interview_checklist jsonb default '{}'::jsonb,
  ats_score integer default 0,
  track_label text,
  matched_keywords jsonb default '[]'::jsonb,
  missing_keywords jsonb default '[]'::jsonb,
  refined_by_ai boolean default false,
  cv_snapshot jsonb,
  pdf_base64 text,
  pdf_file_name text,
  pdf_size_kb integer,
  parent_application_id text references applications(id) on delete set null,
  root_offer_id text,
  version_number integer default 1,
  is_edited_variant boolean default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
