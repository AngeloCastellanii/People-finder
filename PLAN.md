# App Círculo (Ionic + Angular)

App para conocer amigos: registro con foto, swipe de amistades, chat en vivo con WebSockets (Supabase Realtime), persistencia de chats/mensajes e imágenes.

Stack: Ionic 9, Angular 22, Capacitor 8, Supabase. Solo pnpm. `.npmrc` con `node-linker=hoisted`.

## Funciones

- Login y registro completo con imagen de perfil (CRUD de perfil).
- Descubrir personas y aceptar/rechazar deslizando derecha/izquierda.
- Solicitudes entrantes con el mismo gesto.
- Chat en vivo (Realtime/WebSocket), historial persistido e imágenes en mensajes.
- Tema claro/oscuro, borrado de cuenta en cascada, APK en `releases/circulo.apk`.

## Setup

1. Crea un proyecto Supabase nuevo.
2. Corre `supabase/schema.sql` en el SQL Editor.
3. Si el proyecto ya existía, corre también `supabase/migration-gender.sql`.
4. Authentication → Providers → Email → desactiva Confirm email.
5. Copia URL y anon key a `.env`.
6. `pnpm install` y `pnpm start`.
7. Opcional: `pnpm seed` crea 24 usuarios demo (`demo01@circulo.test` … `Prueba123`).
8. Tests: `pnpm test`.

Angular 22 exige Node `^22.22.3 || ^24.15.0 || >=26`. Usa el portable en `%LOCALAPPDATA%\node-v24.22.3-win-x64` al frente del PATH.

Gradle/Capacitor 8: JDK 21 en `%LOCALAPPDATA%\jdk-21`, SDK en `%LOCALAPPDATA%\Android\Sdk`. Por espacios en la ruta, compila con `subst`.
