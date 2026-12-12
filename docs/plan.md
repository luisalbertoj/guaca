# Plan de implementación

Cada hito deja algo desplegado y usable. Un hito se cierra cuando cumple **todos** sus criterios de aceptación y queda desplegado en producción (API en Laravel Cloud, web en Cloudflare).

Estado: ningún hito empezado (2026-12-12). Al cerrar uno, se marca aquí con la fecha.

## Hito 0 · Esqueleto desplegado (cerrado el 2026-12-12)

Objetivo: el camino de punta a punta funciona antes de escribir lógica.

- Monorepo: `apps/api` (Laravel Rust con `laravel new`, eligiendo Rust), `apps/mobile` (Expo con Expo Router y TypeScript), `packages/contracts`.
- API: `GET /api/v1/health` devuelve `{ "status": "ok", "version": "<sha>" }`; CORS desde las variables de ambiente.
- Mobile: tema generado desde `design/tokens.json`, fuentes cargadas, barra de pestañas con las cuatro pestañas vacías y una pantalla que muestra la versión de la API.
- CI en GitHub Actions por carpeta (ver [arquitectura](arquitectura.md#infraestructura-repositorio-y-ci)).
- Despliegue según [despliegue](despliegue.md).

Criterios:

- [x] `cargo test` y el chequeo de tipos de la app pasan en CI.
- [x] La API responde en Laravel Cloud y la web en Cloudflare la consume sin error de CORS.
- [x] La web carga con los encabezados COOP/COEP y `expo-sqlite` abre una base en el navegador (o queda registrado el plan B).

## Hito 1 · Registrar y ver movimientos (sin conexión) (cerrado el 2026-12-12)

- SQLite local con Drizzle: `accounts`, `categories`, `transactions`, `transfers`, `outbox`; columnas comunes `id` (UUID v7), `updated_at`, `deleted_at`, `version`.
- Tipo `Money` en TypeScript: enteros en unidad menor + código ISO; formato según la [línea de diseño](linea-de-diseno.md#cifras-y-formato).
- Pantallas: Cuentas, Nuevo movimiento y Movimientos, según [pantallas](pantallas.md).
- Seed de desarrollo con los datos de los mockups.

Criterios:

- [x] Con el modo avión puesto, se crea un gasto, un ingreso y un traslado, y el saldo de cada cuenta cambia bien.
- [x] Un traslado no cuenta como gasto ni como ingreso.
- [x] Ningún monto pasa por `number` con decimales: pruebas de `Money` con sumas que en coma flotante fallarían.

## Hito 2 · Cuentas de usuario y sincronización

- API: migraciones y modelos de las mismas tablas en Postgres; `users`, `device_tokens`.
- Auth: login que emite un token por dispositivo; `RequestGuard` `ApiTokens` que guarda solo el hash SHA-256.
- `POST /api/v1/sync/push` idempotente por `op_id`; `GET /api/v1/sync/pull?since=<cursor>`.
- App: login, envío de la `outbox` al tener red y aplicación de lo que trae el pull; última escritura gana por `version` y un borrado gana a una edición.
- Tipos compartidos generados en `packages/contracts`.

Criterios:

- [x] Pruebas `#[laravel::test]`: un `op_id` repetido no se aplica dos veces; un usuario no puede leer ni escribir datos de otro. (`tests/sync.rs`)
- [x] Dos dispositivos (por ejemplo, teléfono y web) terminan con los mismos datos después de sincronizar. Comprobado en local con dos orígenes web en Chromium (2026-12-12). En WebKit la sincronización se cuelga: pendiente con Safari en iPhone.
- [x] Revocar el token de un dispositivo corta su sincronización. Comprobado en local: el dispositivo revocado muestra «Tu sesión se cerró» y conserva sus datos.

## Hito 3 · Presupuestos e Inicio

- Presupuesto mensual por categoría; lo gastado se calcula desde los movimientos, nunca se guarda.
- Pantallas Presupuestos e Inicio.

Criterios:

- [ ] Al editar o borrar un movimiento, el presupuesto y el patrimonio se recalculan.
- [ ] A partir del 90%, la fila se marca con color y con el porcentaje escrito.

## Hito 4 · Importación de extractos (fase 2 de la arquitectura)

- Subida a Object Storage, workflow durable `ImportStatement` (parsear → categorizar → esperar revisión → confirmar), parser CSV primero y luego OFX y PDF.
- Parsers en Rust puro, probados con extractos de ejemplo anonimizados.

## Hito 5 · Reportes y alertas (fase 3)

- Pantalla Reportes, recurrentes, proyección de saldo y alertas de presupuesto por push.

## Fuera del plan por ahora

Varias monedas con tasa de cambio, metas de ahorro y compartir con el hogar (fase 4 de la arquitectura).
