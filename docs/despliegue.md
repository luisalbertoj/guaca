# Despliegue: Laravel Cloud (API) + Cloudflare (web)

| Pieza | Plataforma | Dominio propuesto |
|---|---|---|
| API Laravel Rust, colas, planificador, Postgres, archivos | [Laravel Cloud](https://cloud.laravel.com) | `api.<dominio>` |
| Web (export de Expo) | Cloudflare Workers con assets estáticos | `app.<dominio>` |
| DNS | Cloudflare | `<dominio>` |
| App móvil | EAS Build / EAS Update | tiendas |

`<dominio>` está por definir. Hasta tenerlo se usan los subdominios que dan las plataformas (`*.laravel.cloud` y `*.workers.dev`).

Marcas en este documento:

- **[guía]**: está en las guías versionadas de Laravel Rust (`laravel/rust-framework`, carpeta `docs/`, revisadas el 2026-12-12).
- **[verificar]**: no se pudo comprobar al escribir esto. Se confirma contra la documentación o el panel de la plataforma antes de dar el paso por hecho, y se actualiza este archivo.

## 1. Backend en Laravel Cloud

### Crear la aplicación

1. En Laravel Cloud, crear una aplicación conectada al repositorio de GitHub `guaca`, rama `main`.
2. El backend vive en `apps/api`, no en la raíz. **[verificar]** si Cloud permite fijar una carpeta raíz para la aplicación. Si no la permite, los comandos de build y deploy hacen `cd apps/api` y la ruta del binario se ajusta a lo que Cloud espere; si eso tampoco funciona, la alternativa es mover el backend a un repositorio propio (`guaca-api`) y dejarlo anotado en `docs/decisiones.md`.
3. Comandos **[guía]** (`docs/deployment.md`, sección «Deploying to Laravel Cloud»):

   ```shell
   # Build
   cargo build --release
   # Deploy (Cloud lo corre una vez por despliegue, con cualquier número de instancias)
   guaca migrate --force
   ```

   La guía también pone `npm ci && npm run build` en el build. Ese paso es del frontend Inertia que trae el esqueleto; Guaca no lo usa. Si se quita el frontend del esqueleto, se quita esa línea.
4. Cloud le da a la app la dirección y el puerto donde escuchar y genera un `APP_KEY` por ambiente: no se configuran `SERVER_HOST`, `SERVER_PORT` ni `APP_KEY` **[guía]**.

### Recursos

| Recurso | Configuración |
|---|---|
| Postgres | Base Postgres administrada, conectada al ambiente. **[verificar]** qué variables inyecta Cloud y que coincidan con lo que lee el framework (`DATABASE_URL` o `DB_*`). |
| Colas | Colas administradas. En `Cargo.toml` se activa el feature `sqs` de `laravel-rust` y se define `QUEUE_CONNECTION=cloud` **[guía]**. Cola estándar, **no FIFO**: los workflows necesitan trabajos diferidos y FIFO no los admite **[guía]**. |
| Planificador | Activar el interruptor **Scheduler** del clúster de la app: Cloud corre `schedule:run` cada minuto y despierta la app aunque esté apagada por inactividad **[guía]**. |
| Archivos | Un bucket **privado** de Object Storage para los extractos, conectado al ambiente con nombre de disco `extractos`. El framework lo registra solo con ese nombre de disco **[guía]**. |
| Escala a cero | Activarla en el ambiente de producción. La primera petición después de un rato quieto tarda más: la app debe tolerarlo (la sincronización ya es en segundo plano). |

### Variables de ambiente

| Variable | Valor | Nota |
|---|---|---|
| `APP_ENV` | `production` | |
| `QUEUE_CONNECTION` | `cloud` | [guía] |
| `CACHE_STORE` | `database` | Compartida entre instancias; la necesita `on_one_runner` [guía] |
| `WORKFLOW_STORE` | `database` | Tablas creadas con `workflow::tables!` [guía] |
| `CORS_ALLOWED_ORIGINS` | `https://app.<dominio>,https://guaca-web.<cuenta>.workers.dev` | Variable propia: la lee la configuración de CORS de la app |
| `EXPO_ACCESS_TOKEN` | secreto | Para la API de notificaciones push de Expo (fase 3) |

Ningún secreto se commitea. Los secretos se cargan en el panel de Laravel Cloud.

### Dominio

Agregar `api.<dominio>` como dominio personalizado en Laravel Cloud y crear en Cloudflare el registro DNS que Cloud indique. **[verificar]** si ese registro va con proxy de Cloudflare (nube naranja) o solo DNS: si Cloud emite su propio certificado, lo normal es dejarlo solo DNS.

### Comprobación

- `GET https://api.<dominio>/api/v1/health` responde `200` con la versión desplegada (endpoint que se crea en el hito 0).
- En el panel de Cloud: el despliegue corrió `migrate --force`, la cola procesa un trabajo de prueba y el planificador registra ejecuciones.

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
  Cross-Origin-Embedder-Policy: credentialless
```

**[verificar]** en la documentación de `expo-sqlite` del SDK instalado: los encabezados exactos, la configuración de Metro para servir `.wasm` y los mismos encabezados en el servidor de desarrollo. Con `credentialless`, las imágenes y fuentes de otros orígenes cargan sin cookies; las fuentes de Guaca van empaquetadas, así que no afecta. Las llamadas `fetch` a la API funcionan porque usan CORS.

Plan B descartado en el hito 1: `expo-sqlite` en web funcionó y la web conserva la base local (ver `docs/decisiones.md`, «Base local del hito 1»). En el servidor de desarrollo, `/` lo sirve el `ManifestMiddleware` del CLI de Expo antes del middleware de Metro, así que llega sin COOP/COEP y la base no abre al cargar esa ruta; cualquier otra ruta (`/movimientos`) sí los trae. En producción `/` sí los lleva (`_headers` cubre `/*`).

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

**[verificar]** que los assets estáticos de Workers respeten el archivo `_headers`. Si no lo hacen, la alternativa es Cloudflare Pages, que sí usa `_headers`, con el mismo `dist/`.

Dominio: en el panel del Worker, agregar `app.<dominio>` como dominio personalizado.

### Despliegue automático

`.github/workflows/web.yml`: en push a `main` que toque `apps/mobile/**` o `design/**`, corre el export y `wrangler deploy`.

| Secreto o variable de GitHub | Uso |
|---|---|
| `CLOUDFLARE_API_TOKEN` (secreto) | Token con permiso *Workers Scripts: Edit* en la cuenta |
| `CLOUDFLARE_ACCOUNT_ID` (variable) | Cuenta de Cloudflare |
| `EXPO_PUBLIC_API_URL` (variable) | `https://api.<dominio>` |

## 3. App móvil

Fuera del alcance del primer despliegue. Cuando toque: `eas build` por plataforma y `eas update` para cambios de JavaScript sin pasar por la tienda. `EXPO_PUBLIC_API_URL` se define por perfil en `eas.json`.

## Checklist del primer despliegue (hito 0)

- [ ] `apps/api` creado con `laravel new` (Rust), versión del crate fijada exacta en `Cargo.toml`.
- [ ] Endpoint `GET /api/v1/health` y CORS configurado.
- [ ] Aplicación en Laravel Cloud con Postgres, colas, Scheduler y bucket; primer despliegue verde.
- [ ] `apps/mobile` creado con Expo Router; pantalla que llama a `/health` y muestra la versión.
- [ ] Web publicada en Cloudflare con `_headers`; desde el navegador, la web llama a la API sin error de CORS.
- [ ] Este documento actualizado: cada **[verificar]** resuelto queda como hecho comprobado o con su alternativa.
