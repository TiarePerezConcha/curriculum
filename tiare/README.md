# 🚀 Portfolio Web Dinámico & Intranet Privada CV ATS

Este módulo combina un **Portfolio Web interactivo dinámico** con una **Intranet Privada para generar currículums optimizados para filtros IA / ATS**, gestionar tu historial de postulaciones con PDFs guardados en base de datos y editar tu perfil visualmente con respaldo/rollback automático.

> Si clonaste este repositorio para usarlo con tus propios datos, sigue también la guía rápida en [`GUIA_CLONAR_PLANTILLA.md`](GUIA_CLONAR_PLANTILLA.md) y el [`README.md`](../README.md) principal.

> **🔐 Aviso sobre la Intranet Privada (Primer acceso abierto → Área Restringida al publicar):** La Intranet **NO es visible para el público** ni aparece en enlaces del Portfolio ni en buscadores (`noindex`). Para entrar y configurar tu sitio, abre directamente `/intranet/` (o `/tiare/intranet/`) en tu navegador — por ejemplo `https://TU-USUARIO.github.io/TU-REPO/intranet/` o `http://localhost:8088/tiare/intranet/`. En una copia nueva sin Firebase propio podrás entrar en **Modo Configuración Inicial** para completar los **Primeros Pasos (1–5)**; apenas conectes tu propio Firebase (`firebase-config.js` + `firestore.rules`) y publiques, se bloqueará automáticamente en **Área Restringida** (solo tu cuenta Google autorizada). Incluye **Oferta de Ejemplo local eliminable**, **Respaldo Completo `.json`**, **Diagnóstico Rápido** y la pestaña **Diseño (10 paletas + Arcoíris + Tamaños de Texto)**.
>
> **⚠️ Aviso sobre Multi-idioma (Google Traductor en Portfolio e Intranet):** El contenido original está en **Español**. Tanto el Portfolio como la Intranet (incluida la pantalla de acceso inicial) incorporan un selector enlazado con **Google Traductor**, por lo que no se garantiza que la traducción a otros idiomas sea 100% precisa.

---

## 🌟 Características Principales

- **Portfolio Dinámico desde Cloud Firestore**: actualiza tu sitio en vivo desde la intranet sin tocar HTML. Cualquier sección que quede vacía (foto, métricas, proyectos, certificaciones, contacto) se omite automáticamente.
- **Intranet Privada con Google Auth + Firestore Rules**: protegida en servidor (no solo en frontend) y bloqueada para buscadores (`robots.txt` + `noindex`).
- **Generador de CV ATS en 3 pasos**:
  1. Analiza la oferta laboral y explica **por qué** recomienda cada habilidad, experiencia y proyecto (todos sin marcar por defecto).
  2. Genera CV limpio estilo Harvard en **PDF vectorial (`jsPDF`)**, **Word (`.doc`)** y **TXT**.
  3. Evalúa de **0 a 100%** tu probabilidad real de entrevista sobre el CV generado + corrector ortográfico interactivo sobre el documento.
- **Historial de Postulaciones con Versionado**: guarda empresa, cargo, URL, oferta completa, notas, estado y el **PDF exacto en Firestore**, con edición en vivo y guardado de nuevas versiones (`v2`, `v3`...).
- **Editor Visual `Mis Datos y Portfolio`**:
  - Menú lateral fijo con colores, contadores y secciones colapsables.
  - Subida de CV actual (**PDF / Word `.docx` / TXT / JSON**) para rellenar con IA corrigiendo ortografía.
  - **Preguntas guiadas + Mini Test de Perfil Profesional** (gratis sin IA) + **Coach de Carrera conversacional con IA** (intereses, cargo/sueldo esperado y plan de mejora con o sin estudios extra).
  - Subida de archivos de **Certificaciones / Cursos** (PDF o imagen comprimida).
  - **Borrador seguro y Rollback automático** (últimos 5 respaldos en `profile/backups`).
- **Panel `Acceso e IA`**: gestión de correos Google autorizados, API Key privada (Gemini / OpenAI / DeepSeek) y **configurador visual de Base de Datos** con diagrama para Firebase, Supabase o Modo Local.

---

## ⚙️ Cómo adaptarlo si clonaste este repositorio

1. **Base de datos (Firebase Recomendado)**:
   - Crea un proyecto en [Firebase Console](https://console.firebase.google.com/), habilita **Google Auth** y **Cloud Firestore**.
   - Reemplaza `tiare/intranet/js/firebase-config.js` con tu propia configuración (o genéralo directo desde **Acceso e IA → Conectar tu propia Base de Datos**).
   - Actualiza tu correo administrador en `tiare/intranet/firestore.rules` y despliega las reglas (`npx firebase-tools deploy --only firestore:rules --project TU_ID`).
   - Guía detallada: [`intranet/FIREBASE_SETUP.md`](intranet/FIREBASE_SETUP.md).
2. **Otra base de datos (Supabase / Local)**:
   - Adapta únicamente [`intranet/js/storage-service.js`](intranet/js/storage-service.js) y la lectura pública en [`js/portfolio-dynamic.js`](js/portfolio-dynamic.js) siguiendo el diagrama en la pestaña **Acceso e IA**.
3. **Tus datos y tu API Key**:
   - Entra a `/intranet/`, inicia sesión con tu cuenta de Google, ingresa tu API Key en **Acceso e IA** (nunca se sube a GitHub) y carga tu CV en **Mis Datos y Portfolio**.
   - Presiona **Guardar y Publicar en Portfolio** para ver tu sitio web actualizado al instante.
