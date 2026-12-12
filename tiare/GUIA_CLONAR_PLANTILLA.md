# Guía Rápida para Usar Esta Plantilla de Portfolio & Intranet CV ATS

Si clonaste este repositorio para crear tu propio **Portfolio Web + Intranet privada generadora de CVs ATS**, sigue estos pasos:

## 1. Conecta tu propio proyecto Firebase (gratis, sin pausas)
1. Crea un proyecto gratuito (Plan Spark) en https://console.firebase.google.com/
2. Activa **Authentication → Google** y agrega tu dominio de GitHub Pages en **Authorized domains**.
3. Crea **Cloud Firestore** y pega las reglas de `tiare/intranet/firestore.rules`, cambiando los correos en `isPrimaryAdmin()` por **tu propio correo de Google**.
4. Reemplaza tus claves de Web App y tu correo administrador en `tiare/intranet/js/firebase-config.js`.

## 2. Rellena tus datos con el Asistente IA (o manualmente)
1. Abre `/tiare/intranet/` e inicia sesión con tu cuenta de Google.
2. En **Acceso e IA**, pega tu API Key gratuita de Google Gemini (o OpenAI/DeepSeek).
3. En **Mi Perfil Maestro**, pega tu currículum antiguo o cuéntale a la IA tu nombre, experiencia, proyectos, herramientas, estudios y habilidades, y haz clic en **"Rellenar Perfil y Portfolio con IA"**.
4. Opcional: agrega tu foto en `assets/profile.jpg` y tu PDF en `assets/` (o déjalos vacíos).
5. Presiona **"Guardar y Publicar en Portfolio"**.

> **Omisión automática de secciones vacías:** si dejas vacía alguna sección (por ejemplo imagen, proyectos, experiencia laboral, certificaciones o formulario de contacto), el portfolio web la ocultará automáticamente junto con su enlace del menú.
