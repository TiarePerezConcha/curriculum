# 🚀 Portfolio Dinámico & Intranet Privada Generadora de CV ATS (con IA)

Aplicación web **100% estática y gratuita ($0)** lista para **GitHub Pages**, compuesta por:

1. **Portfolio Web Público Dinámico (`/tiare/`)**: se construye automáticamente desde **Cloud Firestore** (o desde tu propia base de datos) y **omite cualquier sección que dejes vacía** (foto, métricas, proyectos, certificaciones, etc.) sin romper el diseño.
2. **Intranet Privada (`/intranet/` → `/tiare/intranet/`)**: protegida con **Google Auth + Firestore Security Rules** (`noindex, nofollow`), diseñada para gestionar tu perfil maestro y postular a ofertas laborales con CVs que superan filtros automáticos de IA / ATS.

> **Privacidad al clonar:** Este repositorio funciona como **plantilla limpia**. No contiene datos personales sensibles, semillas locales ni API Keys de IA. Si clonas este proyecto en otro PC o lo publicas en tu propio GitHub Pages, verás la plantilla vacía con campos `[Ingresa ...]` y el asistente IA listo para cargar tus propios datos.

---

## 🔐 Importante: La Intranet NO es visible para el público (Cómo entrar para configurar)

En el **Portfolio Público** no existe ningún botón ni enlace visible hacia la Intranet, y además está bloqueada para buscadores (`robots.txt` + `noindex, nofollow`) y protegida con **Google Auth + Firestore Security Rules**.

Para **entrar y configurar tu portfolio, diseño, historial de postulaciones, IA y correo de contacto**, debes escribir directamente la ruta `/intranet/` en tu navegador:

- **En tu GitHub Pages / sitio publicado:**
  - `https://TU-USUARIO.github.io/TU-REPOSITORIO/intranet/` *(o `/tiare/intranet/`)*
- **En tu computador local (ejemplo con servidor local en puerto 8088):**
  - `http://localhost:8088/tiare/intranet/`
- **Si abres el Portfolio vacío por primera vez** (sin haber cargado datos aún), verás un botón directo **"Abrir Intranet y Rellenar con IA"**; una vez que publiques tus datos, ese botón desaparece y el acceso queda únicamente escribiendo `/intranet/` manualmente.

> **🔓 Cómo funciona el primer acceso para nuevos usuarios que clonen el repositorio:**
> - **Antes de conectar tu propia Base de Datos:** la Intranet detecta que es una copia limpia sin Firebase propio y abre automáticamente en **Modo Primera Configuración (Acceso Abierto)** para que puedas entrar sin bloqueos y completar los **Primeros Pasos (1–5)** (tu perfil, diseño, correo de contacto, IA y tu propia BD).
> - **Después de conectar tu Firebase y publicar:** apenas reemplazas `tiare/intranet/js/firebase-config.js` con tus claves, pegas `firestore.rules` con tu correo Gmail y publicas tu sitio, la Intranet se bloquea **automáticamente en Área Restringida**, pidiendo inicio de sesión con Google exclusivamente a tu cuenta autorizada.
>
> **Al entrar por primera vez:** verás un **Checklist interactivo de Primeros Pasos (1-2-3-4-5)** (con aviso de seguridad al llegar a 5/5), guías explicativas de colores en cada pestaña y una **Oferta de Ejemplo local (eliminable y no guardada en BD)** para que puedas probar de inmediato cómo funcionan el *Historial* y *Entrevista y Entrenamiento*.

---

## ✨ Funcionalidades Principales

### 0. Personalización Visual sin Código (Pestaña `Diseño`)
- **10 paletas de color principal** (*Azul Clásico por defecto, Esmeralda, Violeta, Coral/Rosa, Ámbar, Turquesa, Índigo, Petróleo, Carmesí, Grafito*) + modo animado **🌈 Arcoíris Dinámico** (efecto de arrastre continuo por todos los colores en Portfolio e Intranet).
- **Tamaños de Textos estandarizados** (bloque independiente con previsualizador en vivo para Saludo Hero, Titular, Títulos de Sección, Tarjetas de Estadísticas, Tarjetas de Tecnologías y Detalle abierto).
- Selector de **tipografía**, **bordes de tarjetas**, **tema inicial (Claro/Oscuro/Sistema)**, **estilo de sección Contacto**, **espaciado** y **Selector Multi-idioma opcional (Google Traductor)** con botón para restaurar el diseño original en 1 clic.

> **⚠️ Aviso sobre Traducción Automática (Multi-idioma en Portfolio e Intranet):** El contenido original de esta plantilla, del Portfolio y de la Intranet está redactado en **Español**. Tanto el Portfolio público como la Intranet (incluida la pantalla de acceso inicial) incorporan un selector de idiomas enlazado con **Google Traductor** (Inglés, Portugués, Francés, Alemán, Italiano, Japonés, Chino, etc.) para que cualquier usuario pueda utilizarlo en su idioma, pero **no se asegura que la traducción automática sea 100% exacta** en términos técnicos o matices profesionales.

### 1. Generador de CV ATS en 3 Pasos Honestos
- **Paso 1 — Análisis de Oferta**: pega texto + URL + empresa + cargo + notas. Detecta palabras clave técnicas/gestión y recomienda con justificación (**"Por qué"**) qué **Habilidades Técnicas**, **Experiencias** y **Proyectos** incluir — **todas sin marcar por defecto** para que tú decidas.
- **Paso 2 — Generación y Exportación Limpia**:
  - **PDF ATS Vectorial (`jsPDF`)**: texto 100% seleccionable por filtros IA, 1 columna estilo Harvard, sin fechas ni URLs del navegador en los márgenes.
  - Exportación adicional a **Word (`.doc`)**, **Texto Plano (`.txt`)** y simulador *"Qué lee la IA"*.
- **Paso 3 — Evaluación Real (0–100%)**: calcula la probabilidad de llamado a entrevista **exclusivamente sobre el CV generado** (cobertura de palabras clave, evidencia real y formato ATS).
- **Corrector Ortográfico Inline**: detecta tildes y puntuación directo sobre el documento (LanguageTool ES + reglas técnicas) con popover flotante **Cambiar / Omitir** sin ensuciar el PDF exportado.

### 2. Historial de Postulaciones con PDF en BD, Folio Anónimo y Versiones
- Guarda cada postulación con empresa, cargo, URL, texto de oferta, notas privadas, estado (*Postulada, Borrador, En revisión, ⭐ Simular entrevista, Entrevista, Prueba técnica, Oferta, Descartada*) y el **PDF ATS exacto en Base64 dentro de Firestore**.
- **Folio automático para empresas anónimas**: al escribir `Anónima` o `Confidencial` (o usar el botón rápido), asigna automáticamente un folio correlativo **`EMP-01`**, **`EMP-02`**, etc., buscable en el historial para nunca confundir ofertas.
- Botón **Editar** que recarga la oferta y tus casillas marcadas en vivo, más **Guardar como Nuevo CV (`v2`, `v3`...)** vinculado a la misma oferta para comparar variantes.

### 2.5. Panel `Entrevista y Entrenamiento` (100% Dinámico con IA)
- Las ofertas en estado **Entrevista**, **Prueba técnica** o **⭐ Simular entrevista** aparecen automáticamente en este estudio interactivo.
- Genera **Guía de Estudio + Preguntas Probables + Mini Prueba Técnica** adaptada al cargo y a tu CV enviado, más un **Simulador 1 a 1 en vivo** (modalidad **Online** o **Presencial**) donde la IA evalúa cada respuesta (1–10) y entrega feedback concreto.

### 3. Panel `Mis Datos y Portfolio` (Editor Visual + IA + Rollback)
- **Menú lateral con colores y secciones colapsables**: edita datos personales, estadísticas, experiencias, proyectos, habilidades, educación, certificaciones (con **subida de diplomas PDF/Imagen o URL**) e idiomas sin tocar JSON.
- **Subir CV actual (PDF / Word `.docx` / TXT / JSON)**: lee tu currículum en el navegador y la IA rellena todos los campos corrigiendo ortografía.
- **Preguntas guiadas + Mini Test de Perfil Profesional**:
  - **Modo gratis sin IA**: calcula tu estilo de trabajo y competencias blandas.
  - **Coach de Carrera Conversacional (con API Key)**: conversa libremente sobre tus hobbies, cargo ideal, expectativa salarial y recibe recomendaciones concretas para mejorar tu CV **sin estudios adicionales** o **con cursos/certificaciones de alto retorno**.
- **Borrador seguro + Rollback automático en BD**: vaciar plantilla solo limpia el borrador en pantalla (no toca Firestore hasta presionar **Guardar y Publicar**). Además, cada guardado respalda automáticamente los últimos 5 snapshots en `profile/backups` para volver atrás en 1 clic.

---

## 🧱 Arquitectura de Base de Datos (Firebase Recomendado / Supabase / Local)

Toda la persistencia vive encapsulada en un único adaptador: [`tiare/intranet/js/storage-service.js`](tiare/intranet/js/storage-service.js).

```text
  🌐 Portfolio Público (tiare/index.html)      🔐 Intranet Privada (tiare/intranet/)
                    \                                      /
                     └──────────> storage-service.js <────┘
                                         │
          ┌──────────────────────────────┼──────────────────────────────┐
          ▼                              ▼                              ▼
  🔥 Cloud Firestore              ⚡ Supabase (Alternativa)      💻 Modo Local
  (Recomendado - $0 sin pausas)   (PostgreSQL + Auth + RLS)      (localStorage + JSON)
```

### Esquema de Colecciones / Tablas
Consulta el **diagrama ER completo (Mermaid) y scripts SQL para Supabase/PostgreSQL** en [`docs/DIAGRAMA_BD.md`](docs/DIAGRAMA_BD.md).

| Colección / Tabla | Permisos | Contenido |
|---|---|---|
| `public_portfolio/main` | Lectura pública · Escritura solo Admin | Datos públicos mostrados en tu Portfolio Web (liviano, sin blobs) |
| `public_portfolio/media` | Lectura pública · Escritura solo Admin | Foto de perfil y CV PDF descargable del Portfolio |
| `public_attachments/{attId}` | Lectura pública · Escritura solo Admin | Diplomas y certificados PDF/imagen externalizados por ID |
| `profile/master` | Solo usuarios autorizados | Cabecera liviana del perfil (datos personales, diseño, stats, idiomas) |
| `profile_sections/{sectionId}` | Solo usuarios autorizados | 5 bloques externalizados (`experiences`, `projects`, `skills`, `education`, `certifications`) |
| `profile_backups/{backupId}` | Solo usuarios autorizados | 1 documento nuevo por cada Rollback (nunca sobrescribe; UI muestra máx. últimos 5) |
| `applications/{appId}` | Solo usuarios autorizados | Cabecera liviana de postulaciones, folios `EMP-XX`, estado y score ATS |
| `application_documents/{appId}` | Solo usuarios autorizados | (1:1) PDF ATS Base64, snapshot limpio, carta de presentación y mensajes |
| `application_interviews/{appId}` | Solo usuarios autorizados | (1:1) Ficha de entrevista, investigación de empresa IA y post-entrevista |
| `application_study_notes/{noteId}` | Solo usuarios autorizados | (1:N `applicationId`) Apuntes de estudio y fragmentos del simulador IA |
| `authorized_emails/{email}` | Lectura propia/Admin · Escritura Admin | Correos Google adicionales autorizados |
| `settings/ai` | Solo usuarios autorizados | Proveedor IA, modelo, endpoint personalizado y API Key privada |

---

## 🛠️ Guía Rápida para Clonar y Usar con Tus Propios Datos

### Paso 1: Crear tu propia copia (Sin terminal con "Use this template" o con `git clone`)
- **Opción A — En 1 clic sin saber programar (Recomendada):** haz clic en el botón verde **`Use this template` → `Create a new repository`** en la parte superior de este repositorio en GitHub *(si administras tu propia copia, puedes activar esta casilla en GitHub → **Settings → General → Template repository** para que otros creen copias limpias en 1 clic sin terminal)*.
- **Opción B — Con Git en terminal:**
```bash
git clone https://github.com/TiarePerezConcha/curriculum.git
cd curriculum
```

### Paso 2: Conectar tu propia Base de Datos (Firebase — Recomendado, $0)
1. Crea un proyecto gratuito en [Firebase Console](https://console.firebase.google.com/) (Plan Spark).
2. Activa **Authentication → Sign-in method → Google** y añade tu dominio (ej. `tu-usuario.github.io` y `localhost`) en **Settings → Authorized domains**.
3. Activa **Cloud Firestore** en modo producción.
4. En **Project Settings → Your apps → Web**, copia tu `firebaseConfig` y reemplázalo junto a tu correo Gmail en:
   - `tiare/intranet/js/firebase-config.js` *(también puedes generarlo y descargarlo desde el configurador visual dentro de **Acceso e IA**)*
   - `tiare/intranet/firestore.rules` (cambia los correos de `isPrimaryAdmin()` por tu correo) y despliega las reglas:
     ```bash
     npx firebase-tools login
     npx firebase-tools deploy --only firestore:rules --project TU_PROJECT_ID
     ```
5. *(Opcional)* Si prefieres **Supabase** o una BD propia, solo debes adaptar los métodos CRUD de `tiare/intranet/js/storage-service.js` y la lectura pública en `tiare/js/portfolio-dynamic.js` usando el esquema de arriba.

### Paso 3: Conectar tu propia API Key de IA (Opcional)
- El generador ATS, el corrector ortográfico y el Mini Test funcionan **100% gratis sin API Key**.
- Para activar el **Llenado automático desde CV**, **Refinamiento IA** y el **Coach de Carrera conversacional**, ingresa tu clave gratuita de **Google Gemini** (o OpenAI / DeepSeek) en la pestaña **Acceso e IA** de la intranet.
- La clave se guarda **únicamente en tu documento privado `settings/ai` en Firestore** — nunca se sube a GitHub.

### Paso 4: Cargar tus datos y publicar en GitHub Pages
1. Abre `tu-sitio/intranet/` e inicia sesión con tu cuenta de Google autorizada.
2. En **Mis Datos y Portfolio**, sube tu CV actual (**PDF / Word / TXT**) o completa tus tarjetas manualmente.
3. Haz clic en **Guardar y Publicar en Portfolio**.
4. Activa **GitHub Pages** en *Settings → Pages* apuntando a la rama `main` (`/`).

---

## 📁 Estructura del Repositorio

```text
curriculum/
├── index.html                           # Redirección a tiare/
├── intranet/index.html                  # Redirección a tiare/intranet/ (noindex)
├── robots.txt                           # Bloquea indexación de la intranet
├── README.md                            # Documentación general e instrucciones de clonado
└── tiare/
    ├── index.html                       # Portfolio público dinámico (plantilla limpia)
    ├── README.md                        # Guía del módulo Portfolio & Intranet
    ├── GUIA_CLONAR_PLANTILLA.md         # Checklist rápido para clones
    ├── css/custom.css                   # Estilos del portfolio público
    ├── js/portfolio-dynamic.js          # Motor Firestore + omisión de secciones vacías
    └── intranet/
        ├── index.html                   # SPA privada (Generador, Historial, Mis Datos, Acceso e IA)
        ├── firestore.rules              # Reglas de seguridad Firestore
        ├── FIREBASE_SETUP.md            # Guía detallada paso a paso de Firebase
        ├── css/intranet.css             # Estilos ATS, impresión limpia y corrector inline
        └── js/
            ├── app.js                   # Controlador principal, chat Coach IA y rollback
            ├── ats-engine.js            # Motor ATS 3 pasos + integración Gemini/OpenAI/DeepSeek
            ├── cv-renderer.js           # Vista Harvard ATS + exportación PDF vectorial/Word/TXT
            ├── grammar-assistant.js     # Corrector ortográfico inline (LanguageTool + reglas ES)
            ├── profile-data.js          # Plantilla vacía base
            ├── profile-editor-ui.js     # Editor visual por tarjetas + subida de certificados
            ├── storage-service.js       # Adaptador único de BD (Firestore / Local + backups)
            └── firebase-config.js       # Configuración Firebase del proyecto
```
