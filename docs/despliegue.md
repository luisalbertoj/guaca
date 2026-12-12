# Despliegue: Laravel Cloud (API) + Cloudflare (web)

| Pieza | Plataforma | Dominio propuesto |
|---|---|---|
| API Laravel Rust, colas, planificador, Postgres, archivos | [Laravel Cloud](https://cloud.laravel.com) | `api.<dominio>` |
| Web (export de Expo) | Cloudflare Workers con assets estáticos | `app.<dominio>` |
| DNS | Cloudflare | `<dominio>` |
| App móvil | EAS Build / EAS Update | tiendas |

`<dominio>` está por definir. Hasta tenerlo se usan los subdominios que dan las plataformas:

| Pieza | URL de producción (2026-12-12) |
|---|---|
| API | `https://guaca-production-kghjrh.laravel.cloud` |
| Web | `https://guaca-web.luisalbertoj-tober.workers.dev` |
| Prueba web con Inertia (la sirve la API) | `https://guaca-production-kghjrh.laravel.cloud/entrar` |

Marcas en este documento:

- **[guía]**: está en las guías versionadas de Laravel Rust (`laravel/rust-framework`, carpeta `docs/`, revisadas el 2026-12-12).
- **[verificar]**: no se pudo comprobar al escribir esto. Se confirma contra la documentación o el panel de la plataforma antes de dar el paso por hecho, y se actualiza este archivo.

## 1. Backend en Laravel Cloud

### Crear la aplicación

1. En Laravel Cloud, crear una aplicación conectada al repositorio de GitHub `guaca`, rama `main`.
2. El backend vive en `apps/api`, no en la raíz. **Comprobado (2026-12-12)**: al crear la aplicación, Cloud deja elegir la carpeta (`/apps/api`) y detecta el proyecto como Laravel Rust. Ojo: el selector de carpeta lee solo la rama por defecto del repositorio, así que `apps/api` tiene que existir en `main` antes de crear la aplicación. La rama de despliegue se cambia después en *Settings → General → Git branch*.
3. Comandos **[guía]** (`docs/deployment.md`, sección «Deploying to Laravel Cloud»):

   ```shell
   # Build
   npm ci --audit false
   npm run build:ssr
   cargo build --release
   # Deploy (Cloud lo corre una vez por despliegue, con cualquier número de instancias)
   /var/www/bin/guaca migrate --force
   ```

   El esqueleto traía un frontend Inertia; se quitó en el hito 0 y volvió con la prueba web (`docs/decisiones.md`, 12 dic). **Comprobado (2026-12-12)** al publicarla:
   - En *Settings → Deployments*, el build se cambió a mano por el de arriba. Cloud solo propone `npm ci` / `npm run build` al crear el ambiente, y este se creó sin frontend.
   - El render en el servidor se activa en el clúster de la app: *App cluster → Advanced → Use Inertia SSR*. Cloud corre el servidor de SSR junto al binario y pone `INERTIA_SSR=true`. El detalle del despliegue lo muestra como «Inertia SSR enabled» y «`node bootstrap/ssr/app.js` added», la misma ruta que indica la guía del crate, así que no hubo que configurarla. El log del build muestra un solo `build:ssr`: Cloud no compila aparte. El panel siguió marcando «hasta $6/mes» para el clúster (Flex 512 MiB, 1 vCPU), igual que antes de activarlo.
   - Despliegue `9e22fa7`: `/` redirige a `/entrar`, cuyo primer HTML ya trae el formulario con `data-server-rendered="true"`, el título «Entrar · Guaca» y los assets de `/build/assets/` (`200`). En el navegador hidrata sin errores en la consola. `/api/v1/health` y `/api/v1/auth/me` (`401` sin token) siguen igual.
   - Si el servidor de SSR falla, la página se dibuja en el navegador. Sin `public/build`, el binario arranca igual, pero las páginas salen sin estilos.

   El inicio queda en `/var/www/bin/guaca` y el deploy en `/var/www/bin/guaca migrate --force`.
4. Cloud le da a la app la dirección y el puerto donde escuchar y genera un `APP_KEY` por ambiente: no se configuran `SERVER_HOST`, `SERVER_PORT` ni `APP_KEY` **[guía]**.

### Recursos

| Recurso | Configuración |
|---|---|
| Postgres | Serverless Postgres 18 («Dev»: ¼ vCPU, duerme a los 300 s). **Comprobado**: Cloud inyecta `DATABASE_URL`, que es lo que lee `Database::from_env`; se agrega `DB_CONNECTION=postgres` como variable propia. |
| Colas | Colas administradas. En `Cargo.toml` se activa el feature `sqs` de `laravel-rust` y se define `QUEUE_CONNECTION=cloud` **[guía]**. Cola estándar, **no FIFO**: los workflows necesitan trabajos diferidos y FIFO no los admite **[guía]**. |
| Planificador | Activar el interruptor **Scheduler** del clúster de la app: Cloud corre `schedule:run` cada minuto y despierta la app aunque esté apagada por inactividad **[guía]**. |
| Archivos | Bucket **privado** `guaca-extractos`, conectado con nombre de disco `extractos` y marcado como disco por defecto. Cloud inyecta `FILESYSTEM_DISK` y `LARAVEL_CLOUD_DISK_CONFIG`; el framework registra el disco con ese nombre sin features extra **[guía]**. |
| Escala a cero | Activarla en el ambiente de producción. La primera petición después de un rato quieto tarda más: la app debe tolerarlo (la sincronización ya es en segundo plano). |

### Variables de ambiente

| Variable | Valor | Nota |
|---|---|---|
| `APP_ENV`, `APP_DEBUG`, `APP_URL` | los inyecta Cloud | **Comprobado** en el panel: `production`, `false` y la URL `*.laravel.cloud` del ambiente. `APP_URL` importa: en producción el framework solo atiende ese host |
| `APP_KEY` | lo genera Cloud | Aparece entre las variables propias del ambiente, no entre las inyectadas |
| `DB_CONNECTION` | `postgres` | `DATABASE_URL` lo inyecta Cloud |
| `QUEUE_CONNECTION` | `cloud` | [guía]; Cloud también la inyecta y el panel avisa que se sobrescribe |
| `CACHE_STORE` | `database` | Compartida entre instancias; la necesita `on_one_runner` [guía] |
| `WORKFLOW_STORE` | `database` | Pendiente: se agrega cuando existan las tablas de `workflow::tables!` [guía] |
| `CORS_ALLOWED_ORIGINS` | `https://app.<dominio>,https://guaca-web.<cuenta>.workers.dev` | Variable propia: la lee la configuración de CORS de la app |
| `SESSION_DRIVER` | `database` | Sesiones de la prueba web en la tabla `sessions` (ya la crea la primera migración), como recomienda la guía de sesiones. Sin la variable, el framework usa `cookie`. **Comprobado (2026-12-12)**: la cookie `guaca_session` pasó de 680 a 342 caracteres, porque ahora lleva solo el id cifrado |
| `EXPO_ACCESS_TOKEN` | secreto | Para la API de notificaciones push de Expo (fase 3) |

Ningún secreto se commitea. Los secretos se cargan en el panel de Laravel Cloud.

### Dominio

Agregar `api.<dominio>` como dominio personalizado en Laravel Cloud y crear en Cloudflare el registro DNS que Cloud indique. **[verificar]** si ese registro va con proxy de Cloudflare (nube naranja) o solo DNS: si Cloud emite su propio certificado, lo normal es dejarlo solo DNS.

### Comprobación

- `GET https://api.<dominio>/api/v1/health` responde `200` con la versión desplegada. **Comprobado** en `*.laravel.cloud`: `{"status":"ok","version":"0d4d0d3cbab9"}` (el SHA del merge desplegado, que `build.rs` toma del entorno de build o de git). Primera petición tras el despliegue: unos 2 s; las siguientes, 0,3 s (el arranque en frío tras escalar a cero no se midió aparte).
- En el panel de Cloud: el despliegue corrió `migrate --force` (**comprobado**: «3 migrations ran» en el log de *Running deploy commands*). Queda pendiente ver la cola procesar un trabajo y el planificador registrar ejecuciones: la API aún no tiene trabajos propios; se comprueba con el primer trabajo real (importación de extractos).

## 2. Web en Cloudflare

### Build

La web es el mismo código de `apps/mobile` exportado como sitio estático:

```shell
cd apps/mobile
EXPO_PUBLIC_API_URL=https://api.<dominio> npx expo export -p web   # escribe dist/
```

En `app.json`, `expo.web.output` va en `"single"` (SPA): todas las rutas las resuelve Expo Router en el navegador.

### Encabezados que exige `expo-sqlite` en web

`expo-sqlite` en web es experimental, corre sobre WebAssembly y necesita `SharedArrayBuffer`, que el navegador solo habilita con aislamiento de origen. Archivo `apps/mobile/public/_headers` (Expo copia `public/` a `dist/`):

```text
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
```

**Comprobado** en la documentación de `expo-sqlite` del SDK 58 (`npx @expo/agent-cli docs:sync`, `sdk/sqlite.md`): son esos dos encabezados, Metro necesita `wasm` en `resolver.assetExts` y el servidor de desarrollo los mismos encabezados vía `enhanceMiddleware` (está en `apps/mobile/metro.config.js`). La documentación propone `credentialless`, pero Safari (y con él todo navegador en iOS) no lo soporta: sin aislamiento no hay `SharedArrayBuffer` y la base no abre. Por eso va `require-corp`: todo recurso de otro origen tiene que venir con CORS o `Cross-Origin-Resource-Policy`. Hoy no hay ninguno: fuentes, JS y wasm se sirven desde el mismo origen, y las llamadas `fetch` a la API usan CORS.

Plan B descartado en el hito 1 (y comprobado en producción con el build del hito 1): `expo-sqlite` en web funcionó y la web conserva la base local (ver `docs/decisiones.md`, «Base local del hito 1»). En el servidor de desarrollo, `/` lo sirve el `ManifestMiddleware` del CLI de Expo antes del middleware de Metro, así que llega sin COOP/COEP y la base no abre al cargar esa ruta; cualquier otra ruta (`/movimientos`) sí los trae. En producción `/` sí los lleva (`_headers` cubre `/*`).

Límite conocido de la web: la base vive en OPFS y solo una página a la vez puede tenerla abierta. Si otra pestaña (o una página que el navegador no soltó) la tiene, la app muestra «No pudimos abrir tus datos» con el detalle `Access Handles cannot be created...`. Pasó en el navegador de pruebas tras varias recargas; en Brave limpio, el mismo build abrió bien. Pendiente: detectar la otra pestaña y decirlo con un texto claro.

### Publicación con Wrangler

`apps/mobile/wrangler.jsonc`:

```jsonc
{
  "name": "guaca-web",
  "compatibility_date": "2026-12-01",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  }
}
```

```shell
npx wrangler deploy
```

**Comprobado (2026-12-12)**: los assets estáticos de Workers respetan `_headers`. `curl -I` a `/` y a `/movimientos` (ruta resuelta por el modo SPA) devuelve `cross-origin-opener-policy: same-origin` y `cross-origin-embedder-policy` (hoy `require-corp`), primero con `wrangler dev` y luego en producción. No hace falta Cloudflare Pages.

Dominio: en el panel del Worker, agregar `app.<dominio>` como dominio personalizado.

### Despliegue automático

`.github/workflows/web.yml`: en push a `main` que toque `apps/mobile/**` o `design/**`, corre el export y `wrangler deploy`.

| Secreto o variable de GitHub | Uso |
|---|---|
| `CLOUDFLARE_API_TOKEN` (secreto) | Token «guaca-web GitHub Actions» (plantilla *Editar Cloudflare Workers*, solo esta cuenta, sin permisos de zona, sin vencimiento). Cargado el 2026-12-12; verificado: `web.yml` publicó el commit del hito 1 |
| `CLOUDFLARE_ACCOUNT_ID` (variable) | Cuenta de Cloudflare |
| `EXPO_PUBLIC_API_URL` (variable) | `https://api.<dominio>`; hoy `https://guaca-production-kghjrh.laravel.cloud` |

## 3. App móvil

Fuera del alcance del primer despliegue. Cuando toque: `eas build` por plataforma y `eas update` para cambios de JavaScript sin pasar por la tienda. `EXPO_PUBLIC_API_URL` se define por perfil en `eas.json`.

## Checklist del primer despliegue (hito 0)

- [x] `apps/api` creado con `laravel new` (Rust), versión del crate fijada exacta en `Cargo.toml`.
- [x] Endpoint `GET /api/v1/health` y CORS configurado.
- [x] Aplicación en Laravel Cloud con Postgres, colas, Scheduler y bucket; primer despliegue verde.
- [x] `apps/mobile` creado con Expo Router; pantalla que llama a `/health` y muestra la versión.
- [x] Web publicada en Cloudflare con `_headers`; desde el navegador, la web llama a la API sin error de CORS (`crossOriginIsolated` en `true`, versión de la API visible, SQLite 3.53.3 abierto, sin errores en consola).
- [x] Este documento actualizado: cada **[verificar]** que tocó el hito 0 quedó como hecho comprobado. Sigue abierto el del dominio propio, que se resuelve cuando haya `<dominio>`.
