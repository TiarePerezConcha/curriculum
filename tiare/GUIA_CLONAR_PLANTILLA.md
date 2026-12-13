# Guía Rápida para Usar Esta Plantilla de Portfolio & Intranet CV ATS

Si clonaste este repositorio para crear tu propio **Portfolio Web + Intranet privada generadora de CVs ATS**, sigue estos pasos:

> **🔓 Primer acceso abierto → Área Restringida automática:** En una copia nueva sin Firebase propio, al abrir `/tiare/intranet/` podrás entrar sin login en **Modo Primera Configuración** para completar los **5 Primeros Pasos**. Apenas conectes tu propio Firebase (`firebase-config.js` + `firestore.rules`) y publiques, la Intranet se bloqueará automáticamente pidiendo tu cuenta de Google autorizada.

## 1. Conecta tu propia Base de Datos (Firebase Recomendado — $0 sin pausas)
1. Crea un proyecto gratuito (Plan Spark) en https://console.firebase.google.com/
2. Activa **Authentication → Sign-in method → Google** y agrega tu dominio de GitHub Pages (y `localhost`) en **Authorized domains**.
3. Crea **Cloud Firestore** en modo producción y pega las reglas de `tiare/intranet/firestore.rules` (puedes copiarlas ya personalizadas con tu correo desde **Acceso e IA → Copiar Reglas**).
4. Descarga tu `firebase-config.js` desde el configurador de **Acceso e IA** y reemplaza `tiare/intranet/js/firebase-config.js`.
5. *(Alternativa)* Si prefieres **Supabase / PostgreSQL** o **Modo Local + Respaldo JSON**, revisa el diagrama normalizado en [`docs/DIAGRAMA_BD.md`](docs/DIAGRAMA_BD.md).

## 2. Configura tu correo de contacto e IA (Opcional)
1. En **Acceso e IA**, agrega tu clave gratuita de **Web3Forms** (o URL de **Formspree**) para recibir mensajes directos desde el formulario del Portfolio y pruébalo con **"Enviar correo de prueba"**.
2. *(Opcional)* Agrega tu API Key de **Google Gemini**, **OpenAI**, **DeepSeek** o proveedor compatible (se guarda solo en tu BD privada `settings/ai`, nunca en GitHub).

## 3. Rellena tus datos, foto, CV y diseño
1. En **Mis Datos y Portfolio**, sube tu CV actual (**PDF / Word / TXT / JSON**), usa el asistente IA, o completa tus secciones manualmente (incluye foto de perfil, CV PDF descargable, redes sociales, chat flotante WhatsApp/Telegram y diplomas adjuntos).
2. En **Diseño**, elige tu paleta (10 colores + Arcoíris), tipografía, tamaños de texto y traductor multi-idioma opcional.
3. Presiona **"Guardar y Publicar en Portfolio"** (crea un respaldo independiente en `profile_backups` automáticamente).

> **Omisión automática de secciones vacías:** cualquier sección que dejes vacía (foto, proyectos, experiencia, certificaciones, redes sociales o formulario) se oculta automáticamente en el Portfolio público.
>
> **⚠️ Multi-idioma (Google Traductor):** tanto el Portfolio como la Intranet están originalmente en **Español** e incluyen traductor con **Google Traductor**, por lo que no se garantiza precisión del 100% en otros idiomas.
