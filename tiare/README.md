# 🚀 Portfolio Dinámico & Intranet Privada Generadora de CV ATS (con IA)

Aplicación web **100% estática y gratuita ($0)** lista para **GitHub Pages**, compuesta por:

1. **Portfolio Web Público Dinámico (`tiare/index.html`)**: se construye automáticamente desde **Cloud Firestore** (o desde tu propia base de datos) y **omite cualquier sección que dejes vacía** (foto, métricas, proyectos, certificaciones, redes sociales, etc.) sin romper el diseño.
2. **Intranet Privada (`tiare/intranet/`)**: protegida con **Google Auth + Firestore Security Rules** (`noindex, nofollow`), diseñada para gestionar tu perfil maestro, personalizar el diseño sin código y postular a ofertas laborales con CVs que superan filtros automáticos de IA / ATS.

> **Privacidad al clonar:** Este repositorio funciona como **plantilla limpia**. No contiene datos personales sensibles, fotos, archivos PDF, semillas locales ni API Keys de IA. Si clonas este proyecto en otro PC o lo publicas en tu propio GitHub Pages, verás la plantilla vacía lista para cargar tus propios datos.

---

## 🔐 Importante: La Intranet NO es visible para el público (Cómo entrar para configurar)

En el **Portfolio Público** no existe ningún botón ni enlace visible hacia la Intranet, y además está bloqueada para buscadores (`robots.txt` + `noindex, nofollow`) y protegida con **Google Auth + Firestore Security Rules**.

Para **entrar y configurar tu portfolio, diseño, historial de postulaciones, IA y correo de contacto**, debes escribir directamente la ruta `/intranet/` o `/tiare/intranet/` en tu navegador:

- **En tu GitHub Pages / sitio publicado:**
  - `https://TU-USUARIO.github.io/TU-REPOSITORIO/tiare/intranet/` *(o `/intranet/`)*
- **En tu computador local (ejemplo con servidor local en puerto 8088):**
  - `http://localhost:8088/tiare/intranet/`
- **Si abres el Portfolio vacío por primera vez** (sin haber cargado datos aún), verás un botón directo **"Abrir Intranet y Rellenar con IA"**; una vez que publiques tus datos, ese botón desaparece y el acceso queda únicamente escribiendo la ruta manualmente.

> **🔓 Cómo funciona el primer acceso para nuevos usuarios que clonen el repositorio:**
> - **Antes de conectar tu propia Base de Datos:** la Intranet detecta que es una copia limpia sin Firebase propio y abre automáticamente en **Modo Primera Configuración (Acceso Abierto)** para que puedas entrar sin bloqueos y completar los **Primeros Pasos (1–5)** (tu perfil, diseño, correo de contacto, IA y tu propia BD).
> - **Después de conectar tu Firebase y publicar:** apenas reemplazas `tiare/intranet/js/firebase-config.js` con tus claves, pegas `firestore.rules` con tu correo Gmail y publicas tu sitio, la Intranet se bloquea **automáticamente en Área Restringida**, pidiendo inicio de sesión con Google exclusivamente a tu cuenta autorizada.
>
> **Al entrar por primera vez:** verás un **Checklist interactivo de Primeros Pasos (1-2-3-4-5)** (con aviso de seguridad al llegar a 5/5), guías explicativas de colores en cada pestaña y una **Oferta de Ejemplo local (eliminable y no guardada en BD)** para probar de inmediato *Historial* y *Entrevista y Entrenamiento*.

---

## ⚠️ Aviso sobre Traducción Automática (Multi-idioma en Portfolio e Intranet)

El contenido original de esta plantilla, del Portfolio y de la Intranet está redactado en **Español**. Tanto el Portfolio público como la Intranet (incluida la pantalla de acceso inicial) incorporan un selector de idiomas enlazado con **Google Traductor** (Inglés, Portugués, Francés, Alemán, Italiano, Japonés, Chino, etc.) para que cualquier usuario pueda utilizarlo en su idioma, pero **no se asegura que la traducción automática sea 100% exacta** en términos técnicos o matices profesionales.

---

## ✨ Funcionalidades Principales

### 0. Personalización Visual sin Código (Pestaña `Diseño`)
- **10 paletas de color principal** (*Azul Clásico por defecto, Esmeralda, Violeta, Coral/Rosa, Ámbar, Turquesa, Índigo, Petróleo, Carmesí, Grafito*) + modo animado **🌈 Arcoíris Dinámico** (barrido sincronizado con tonos suaves en Portfolio e Intranet).
- **Tamaños de Textos estandarizados** (bloque independiente con previsualizador en vivo para Saludo Hero, Titular, Títulos de Sección, Tarjetas de Estadísticas, Tarjetas de Tecnologías y Detalle abierto).
- Selector de **tipografía**, **bordes de tarjetas**, **tema inicial (Claro/Oscuro/Sistema)**, **estilo de sección Contacto**, **espaciado** y **Selector Multi-idioma (Google Traductor)** con botón para restaurar el diseño original en 1 clic.

### 1. Generador de CV ATS en 3 Pasos Honestos + Carta PDF y Mensajes
- **Paso 1 — Análisis de Oferta**: pega texto + URL + empresa + cargo + notas. Detecta palabras clave y recomienda con justificación (**"Por qué"**) qué **Habilidades Técnicas**, **Experiencias** y **Proyectos** incluir — **todas sin marcar por defecto**.
- **Paso 2 — Generación y Exportación Limpia**:
  - **PDF ATS Vectorial (`jsPDF`)**: texto 100% seleccionable por filtros IA, 1 columna estilo Harvard, sin fechas ni URLs del navegador en los márgenes.
  - Exportación adicional a **Word (`.doc`)**, **Texto Plano (`.txt`)**, simulador *"Qué lee la IA"*, más **Carta de Presentación (copiar / PDF elegante)** y **Mensajes cortos para LinkedIn y Correo** (opcionales y guardados en Historial).
- **Paso 3 — Evaluación Real (0–100%)**: calcula probabilidad de entrevista **exclusivamente sobre el CV generado** + **Corrector Ortográfico Inline** (LanguageTool ES + reglas técnicas) con popover **Cambiar / Omitir**.

### 2. Historial de Postulaciones con PDF en BD, Folio Anónimo, Comparador y Versiones
- Guarda cada postulación con empresa, cargo, URL, oferta, notas, estado (*Postulada, Borrador, En revisión, ⭐ Simular entrevista, Entrevista, Prueba técnica, Oferta, Descartada*), **PDF ATS**, **Carta PDF** y **Mensajes** con botones directos en cada tarjeta.
- **Folio automático para empresas anónimas (`EMP-01`, `EMP-02`...)**, búsqueda tolerante a errores/tildes, filtros por fecha/mes, **Comparador de 2 Ofertas lado a lado**, edición en vivo y **Guardar como Nuevo CV (`v2`, `v3`...)**.

### 3. Panel `Entrevista y Entrenamiento` (100% Dinámico con IA)
- Las ofertas en **Entrevista**, **Prueba técnica** o **⭐ Simular entrevista** aparecen con **Agenda de Entrevistas + botón Google Calendar**, **Ficha de Entrevista** (con resumen visible, edición y borrado), **Investigación de Empresa con IA**, **Guía de Estudio + Preguntas Probables + Mini Prueba Técnica**, **Simulador 1 a 1 en vivo** (Online/Presencial), **Mis Apuntes Guardados en BD** (editables y eliminables) y **Checklist Post-Entrevista** — todos en paneles colapsables.

### 4. Panel `Mis Datos y Portfolio` (Editor Visual + RRSS + IA + Rollback)
- **Menú lateral con colores y secciones colapsables**: datos personales, **Redes Sociales independientes** (LinkedIn, GitHub, Instagram, Facebook, TikTok, X, YouTube, Pinterest, enlaces personalizados con ícono propio y **chat flotante de WhatsApp / Telegram**), experiencias, proyectos, habilidades, educación y certificaciones (con **subida de diplomas PDF/Imagen externalizados en BD** o URL).
- **Subir CV actual (PDF / Word `.docx` / TXT / JSON)**, **Preguntas guiadas + Mini Test de Perfil Profesional** (gratis sin IA), **Coach de Carrera conversacional con IA** y **Modo Avanzado JSON** compatible con cualquier IA externa.
- **Respaldos BD (Rollback) en `profile_backups`**: cada vez que presionas **Guardar y Publicar**, crea un documento nuevo sin sobrescribir los anteriores y muestra máximo los últimos 5 en la barra lateral (más botón **Publicar sin nuevo respaldo** y **Previsualizar Portfolio**).

---

## 🧱 Arquitectura de Base de Datos Normalizada 3NF (13 Colecciones)

Toda la persistencia vive encapsulada en un único adaptador: [`intranet/js/storage-service.js`](intranet/js/storage-service.js).
Consulta el **diagrama ER completo (Mermaid) y scripts SQL para Supabase/PostgreSQL** en [`docs/DIAGRAMA_BD.md`](docs/DIAGRAMA_BD.md).

| Colección / Tabla | Permisos | Contenido |
|---|---|---|
| `public_portfolio/main` | Lectura pública · Escritura solo Admin | Datos públicos mostrados en tu Portfolio Web (liviano, sin blobs) |
| `public_portfolio/media` | Lectura pública · Escritura solo Admin | Foto de perfil y CV PDF descargable del Portfolio |
| `public_attachments/{attId}` | Lectura pública · Escritura solo Admin | Diplomas y certificados PDF/imagen externalizados por ID |
| `profile/master` | Solo usuarios autorizados | Cabecera liviana del perfil (datos personales, diseño, stats, idiomas) |
| `profile_sections/{sectionId}` | Solo usuarios autorizados | 5 bloques externalizados (`experiences`, `projects`, `skills`, `education`, `certifications`) |
| `profile_backups/{backupId}` | Solo usuarios autorizados | 1 documento nuevo por cada Rollback (nunca sobrescribe; UI muestra máx. últimos 5) |
| `application_statuses/{statusId}` | Solo usuarios autorizados | Catálogo maestro de 8 estados (`postulada`, `entrevista`, etc. — FK `statusId`) |
| `applications/{appId}` | Solo usuarios autorizados | Cabecera 3NF mínima: empresa, folio `EMP-XX`, cargo, `statusId`, score ATS |
| `application_offers/{appId}` | Solo usuarios autorizados | (1:1) URL, texto largo de la oferta, enfoque y keywords ATS |
| `application_documents/{appId}` | Solo usuarios autorizados | (1:1) PDF ATS Base64, snapshot limpio, carta de presentación y mensajes |
| `application_interviews/{appId}` | Solo usuarios autorizados | (1:1) Ficha de entrevista, investigación de empresa IA y post-entrevista |
| `application_study_notes/{noteId}` | Solo usuarios autorizados | (1:N `applicationId`) Apuntes de estudio y fragmentos del simulador IA |
| `authorized_emails/{email}` | Lectura propia/Admin · Escritura Admin | Correos Google adicionales autorizados |
| `settings/ai` | Solo usuarios autorizados | Proveedor IA, modelo, endpoint personalizado y API Key privada |

---

## 🛠️ Guía Rápida para Clonar y Usar con Tus Propios Datos

Consulta también [`GUIA_CLONAR_PLANTILLA.md`](GUIA_CLONAR_PLANTILLA.md) y [`intranet/FIREBASE_SETUP.md`](intranet/FIREBASE_SETUP.md).

1. **Crear tu copia**: usa **`Use this template` → `Create a new repository`** en GitHub (sin terminal) o `git clone https://github.com/TiarePerezConcha/curriculum.git`.
2. **Primer acceso abierto**: abre `/tiare/intranet/` para seguir los **5 Primeros Pasos** (incluye configurador visual de Firebase, descarga de `firebase-config.js`, botón 1-clic para copiar `firestore.rules`, configuración de Web3Forms/Formspree para recibir correos y Respaldo Completo `.json` si prefieres Modo Local).
3. **Conectar tu API Key de IA (Opcional)**: en **Acceso e IA** puedes conectar Gemini (gratis), OpenAI, DeepSeek o cualquier proveedor compatible (se guarda solo en tu documento privado `settings/ai`, jamás en GitHub).
4. **Publicar**: carga tus datos en **Mis Datos y Portfolio**, presiona **Guardar y Publicar en Portfolio** y activa **GitHub Pages** en *Settings → Pages* (rama `main`, carpeta `/`).
