# Chess del Turia — app de entrenamientos

App para el equipo de fútbol 11 Chess del Turia:

- Plan semanal de entrenamientos.
- 41 ejercicios con diagramas.
- Pizarra de formaciones.
- Plantilla con dorsales.
- Inscripciones ("Voy / No voy").
- Botón para armar el entrenamiento según cuántos van.
- Asistencia del equipo.
- Avisos de novedades.

**Cómo la consiguen los jugadores**

- **Android:** descargan `ChessDelTuria.apk` desde *Releases* del repositorio.
- **iPhone:** abren la web en Safari y tocan *Compartir → Añadir a pantalla de inicio*.

**Cómo entran:** los jugadores con el **código del equipo**, el entrenador con el **código de entrenador** y el administrador con el **código de administrador**.

- **Administrador:** todo lo del entrenador, además de la plantilla (añadir, editar y quitar jugadores). Puede apuntarse como jugador.
- **Entrenador:** semanas, armar entrenamientos, partidos, convocatorias, alineaciones y asistencia.
- **Jugador:** ve el plan y se apunta (Voy / No voy).

## Cómo está hecha

| Carpeta | Qué es |
|---|---|
| `web/` | La app (HTML + JS, sin compilación). Se publica sola en GitHub Pages. |
| `web/ejercicios.js` | La biblioteca de ejercicios. Para añadir uno, se copia un bloque y se cambia. |
| `web/firebase-config.js` | Datos del proyecto Firebase (públicos, no son secretos). |
| `firestore.rules` | Reglas de seguridad de la base de datos. |
| `android-app/` | Envoltorio Android (Capacitor). Abre la web publicada. |
| `.github/workflows/` | Publica la web y compila el APK automáticamente. |

- **Cambios en la web:** les llegan solos a todos. Cuando hay una versión nueva sale el botón **Actualizar**.
- **El APK:** solo hay que volver a compilarlo si cambia `android-app/`.

## Puesta en marcha (una sola vez)

### 1. Firebase (gratis)

1. Entra en https://console.firebase.google.com y crea un proyecto, por ejemplo `chess-del-turia`. Analytics no hace falta.
2. **Authentication → Comenzar → Método de acceso → Anónimo → Habilitar.**
3. **Firestore Database → Crear base de datos.** Elige el modo producción y la ubicación `europe-southwest1` (Madrid).
4. En Firestore, pestaña **Reglas**: borra lo que hay, pega el contenido de `firestore.rules` y pulsa **Publicar**.
5. En Firestore, pestaña **Datos**, crea los códigos de acceso:
   - Colección: `config`
   - Documento: `codes`
   - Campo `team` (texto): el código del equipo en MAYÚSCULAS, por ejemplo `TURIA26`
   - Campo `coach` (texto): el código del entrenador en MAYÚSCULAS, distinto y secreto
   - Campo `admin` (texto): tu código de administrador en MAYÚSCULAS, distinto y secreto
6. **Configuración del proyecto (rueda) → Tus apps → Web (`</>`)**. Registra la app y copia los valores `apiKey`, `authDomain`, `projectId` y `appId` en `web/firebase-config.js`.
7. **Authentication → Configuración → Dominios autorizados → Agregar dominio:** `TU-USUARIO.github.io`.

### 2. GitHub

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. Haz cualquier cambio en `main`, o lanza a mano los workflows *Publicar web* y *Compilar APK* desde la pestaña **Actions**.
3. Comprueba que todo está publicado:
   - La web queda en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.
   - El APK queda en `https://github.com/TU-USUARIO/NOMBRE-DEL-REPO/releases/latest/download/ChessDelTuria.apk`.

El repositorio tiene que ser **público** para usar GitHub Pages gratis. En el repositorio no hay nada secreto: los códigos de acceso viven solo en Firebase.

### 3. Primer uso

1. Abre la app y entra con tu código de administrador.
2. En **Semana** pulsa *Cargar plan de ejemplo*, o crea tu primera semana.
3. En **Plantilla** añade a los jugadores con su dorsal.
4. Pulsa **Invitar** para mandar el enlace al grupo del equipo. Pasa el código del equipo aparte.

## Cambiar los códigos

Edita `config/codes` en Firestore. Los que ya entraron siguen dentro. Los nuevos necesitan el código nuevo.

## Notas

- El APK es una compilación "debug" firmada automáticamente. Android pedirá permitir la instalación desde esa fuente. Para subirlo a Google Play hace falta firmarlo con una clave propia y una cuenta de desarrollador.
- Para las tiendas oficiales (Google Play y App Store) se necesitan cuentas de desarrollador de pago.

## Reglas de Firebase automáticas

Cada cambio en `firestore.rules` subido a `main` se publica solo en Firebase con el flujo **Publicar reglas de Firebase**. Usa el secreto `FIREBASE_SERVICE_ACCOUNT` (la clave de la cuenta `firebase-adminsdk-…`, que tiene el rol *Administrador de reglas de Firebase*).
