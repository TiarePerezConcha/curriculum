# Guía de Conexión Firebase — Intranet Privada (`curriculum-efcdf`)

Esta guía conecta tu intranet privada (`tiare/intranet/`) con **Firebase Authentication (Google)** y **Cloud Firestore (sin pausas en Plan Spark)** en menos de 5 minutos.

---

## Opción A — Automática por terminal (recomendada)

1. Abre PowerShell en tu PC y ejecuta:
   ```powershell
   npx firebase-tools login
   ```
   Se abrirá Google en tu navegador para iniciar sesión con tu cuenta de Firebase (`tiare.carrera.2014@gmail.com`).

2. Una vez iniciada la sesión, avísame en el chat y yo ejecutaré por ti:
   - Crear/obtener la Web App de `curriculum-efcdf` y completar `tiare/intranet/js/firebase-config.js`.
   - Desplegar automáticamente `tiare/intranet/firestore.rules` a tu proyecto `curriculum-efcdf`.

3. Solo te faltarán 2 clics en la Consola de Firebase (Paso 1 y Paso 2 abajo) para activar Google Sign-In y autorizar el dominio de GitHub Pages.

---

## Opción B — Manual desde la Consola de Firebase

Abre tu proyecto: https://console.firebase.google.com/project/curriculum-efcdf/overview

### Paso 1: Activar Google Sign-In
1. En el menú izquierdo ve a **Compilación (Build) → Authentication → Comenzar**.
2. En la pestaña **Sign-in method**, haz clic en **Google**, actívalo (**Habilitar**), selecciona `tiare.perezconcha@gmail.com` como correo de soporte y guarda.

### Paso 2: Autorizar tu dominio de GitHub Pages
1. Dentro de **Authentication → Settings → Authorized domains** (Dominios autorizados).
2. Haz clic en **Add domain** y agrega:
   ```text
   tiareperezconcha.github.io
   ```
   *(Nota: `localhost` ya viene autorizado por defecto para pruebas locales).*

### Paso 3: Crear Cloud Firestore y pegar Reglas de Seguridad
1. Ve a **Compilación → Firestore Database → Crear base de datos**.
2. Elige la ubicación más cercana (ej. `southamerica-east1` o `us-central1`) y selecciona **Modo producción**.
3. En la pestaña **Reglas (Rules)**, pega el contenido exacto del archivo `tiare/intranet/firestore.rules` y haz clic en **Publicar**.

> **¿Cómo funciona la seguridad?**
> - `tiare.perezconcha@gmail.com` es la **administradora principal permanente**.
> - Desde la pestaña **Acceso e IA** de la intranet puedes agregar o revocar un segundo correo de Google autorizado; las reglas de Firestore verifican esa colección en los servidores de Google en tiempo real.

### Paso 4: Copiar `firebaseConfig`
1. Ve a **Configuración del proyecto (ícono engranaje) → Tus apps → Web (`</>`)**.
2. Registra una app (ej. `intranet-cv`) y copia el objeto `firebaseConfig`.
3. Pega los valores en `tiare/intranet/js/firebase-config.js`.
