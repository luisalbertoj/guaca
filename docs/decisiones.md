# Decisiones

Registro corto de decisiones. Una entrada nueva va arriba; una decisión que cambia no se borra: se marca como reemplazada y se enlaza la nueva.

## 2026-12-12 · Prueba de una web renderizada por Laravel Rust (Inertia + React)

Experimento para conocer cómo renderiza Laravel Rust, al lado de la web offline-first de Expo (que sigue siendo la web del producto).

- **Dónde**: dentro del mismo binario `guaca` (`apps/api`), con el cableado del esqueleto de `laravel new --rust` 0.3.0 (Vite Plus, React 19, Inertia v3, Tailwind v4). Rutas web: `/entrar`, `/registro`, `/`, `/movimientos`, `/movimientos/nuevo`, `/presupuestos`, `/cuentas`, `/cuentas/nueva`, `/sesion`, `/salir`. La API sigue bajo `/api/v1` sin cambios.
- **En línea, no offline-first**: estas páginas leen y escriben Postgres en cada petición; no hay SQLite ni `outbox`. Por eso no reemplazan la app: sirven para comparar el modelo de renderizado.
- **Misma cuenta y mismos datos**: sesión con cookie (guard de sesión del framework) usando el mismo correo y contraseña de la app (la cuenta se puede crear en cualquiera de las dos); cada consulta se filtra por el usuario de la sesión, y la llave de las filas sigue siendo `(user_id, id)`. Saldos calculados (saldo inicial + movimientos).
- **Web al nivel de la app (2026-12-12)**: la web hace lo que la app hace hoy: traslados entre cuentas propias en una misma moneda (dos movimientos ligados por `transfer_id` más la fila del traslado, guardados todo o nada con `ledger::push_all`), nota en cada movimiento, la página `/sesion` con los dispositivos y la opción de cerrar sesión en ellos, y la pestaña Plan, vacía como en la app. Editar y borrar movimientos quedan para el hito 3, igual que en la app. Las pestañas precargan sus páginas al montarse y cualquier escritura vacía esa caché: en el celular no hay hover, y cada toque esperaba una ida y vuelta al servidor.
- **Registro en la web (2026-12-12)**: `/registro` crea la cuenta con las mismas reglas que el registro de la app, sin dispositivo. En el mismo paso le da las 8 categorías iniciales de la app, con sus ids fijos y por la sincronización: si después la persona entra en la app, el teléfono ve las mismas categorías y no crea duplicados. Después la lleva a `/cuentas/nueva`, porque anotar un movimiento pide una cuenta de dinero; esa página sigue las reglas de la app (`armarCuenta`): nombre único, cuatro tipos, pesos, la tarjeta de crédito guardada como deuda y día de corte de 1 a 31. Así la web ya no depende de la app para empezar.
- **Escrituras por la sincronización**: «Nuevo movimiento» guarda con la misma acción de `POST /sync/push` (bloqueo por usuario, `seq`, `version`, regla de conflictos), con id UUID v7 generado en el servidor. Así los teléfonos lo reciben en su siguiente pull.
- **Fecha local fija en UTC−5** (Colombia no cambia de hora) para el resumen del mes y la fecha por defecto del formulario.
- **Tema desde los tokens**: `npm run theme` en `apps/api` genera `resources/css/theme.css` (tema de Tailwind) y `resources/js/colors.ts` desde `design/tokens.json`; CI revisa que estén al día.
- **SSR opcional**: con `INERTIA_SSR=true` y el servidor `node bootstrap/ssr/app.js` corriendo, la primera carga llega renderizada desde el servidor; si el servidor de SSR no está, el framework cae a renderizado en el navegador. Activarlo en Laravel Cloud (build de npm y proceso de SSR) queda pendiente de decisión porque puede costar.

## 2026-12-12 · Sesión y sincronización (hito 2)

- **Sesión opcional.** Guaca funciona sin cuenta; entrar solo activa la sincronización. Así la primera apertura sin señal no bloquea nada. Lo anotado antes de entrar se sube a la cuenta con la que se entra.
- **Registro abierto** con correo y contraseña (mínimo 8 caracteres), con límite de 5 intentos por minuto en registro y login. Todavía no hay verificación de correo ni recuperación de contraseña: requieren un proveedor de correo (costo y configuración), y quedan para después.
- **Clave compuesta `(user_id, id)`** en las tablas sincronizables del servidor. Como el `id` lo genera el cliente, un `id` que ya use otro usuario solo crea o toca una fila del usuario que lo envía.
- **Cursor de pull = secuencia del servidor** (`seq`, de una secuencia de Postgres que se asigna en cada escritura), no el `updated_at` del cliente, porque los relojes de los dispositivos no coinciden.
- **Conflictos**: gana la `version` mayor y, si empatan, el `updated_at` más reciente; un borrado gana siempre. La regla vive en Rust puro en el servidor y en un módulo puro en la app, con las mismas pruebas.
- **Operaciones rechazadas** (entidad desconocida, payload inválido) se confirman como `rejected` para que la `outbox` no se atasque; la fila local se conserva.
- **Categorías iniciales con id fijo**, el mismo en todos los dispositivos, para que dos dispositivos no terminen con dos «Mercado». Las que ya existían con otro id se reescriben al abrir la base.
- **Token**: en iOS y Android va en `expo-secure-store`; en web, en `localStorage`, y el servidor lo vence a los 30 días. Cerrar sesión borra los datos del dispositivo, y solo se puede si la `outbox` está vacía.

## 2026-12-12 · COEP `require-corp` en lugar de `credentialless`

Safari en iOS no soporta `Cross-Origin-Embedder-Policy: credentialless` (lo que propone la guía de `expo-sqlite`), así que en el iPhone la web no quedaba aislada y la base local no abría. Se usa `require-corp` en `public/_headers` y en el servidor de desarrollo. Costo: cualquier recurso de otro origen (imágenes, fuentes) debe traer CORS o `Cross-Origin-Resource-Policy`; hoy todo es del mismo origen.

## 2026-12-12 · Crear cuentas y categorías iniciales

Producción arranca sin datos (el seed es solo de desarrollo), así que sin esto no se podía anotar nada.

- **Nueva cuenta** (`app/cuenta/nueva.tsx`, modal desde Cuentas y desde Nuevo movimiento cuando no hay cuentas): nombre, tipo, saldo de hoy y, para tarjeta de crédito, deuda de hoy y día de corte. La deuda se guarda como saldo negativo. Formulario mínimo con las piezas existentes; el diseño de la gestión de cuentas sigue pendiente en [pantallas](pantallas.md).
- **Solo COP por ahora**: el patrimonio y los totales solo suman COP; otras monedas llegan cuando haya conversión.
- **Categorías iniciales** en cada dispositivo sin categorías: las de los mockups más «Otros ingresos». Es la misma lista que usa el seed (`src/db/categorias-iniciales.ts`). Se guardan con su fila de `outbox` como cualquier escritura.
- Las hojas modales llevan un botón «Cerrar»: en web no hay gesto para bajarlas.

## 2026-12-12 · Base local del hito 1

- **Drizzle ORM** (`drizzle-orm` 0.45.4, `drizzle-kit` 0.31.11) sobre `expo-sqlite`: esquema tipado en `src/db/schema.ts` y migraciones SQL generadas por `drizzle-kit` y aplicadas al abrir la app.
- **Web sin plan B**: `expo-sqlite` en web funcionó (migraciones, escrituras con `outbox` en la misma transacción, consultas en vivo y datos que sobreviven a la recarga). La web conserva la base local; el plan B (leer la API en línea) se descarta.
- **Apertura asíncrona**: en web la base se abre con `openDatabaseAsync` una sola vez por ejecución y después se envuelve con Drizzle. `openDatabaseSync` al cargar el módulo falla porque el worker de SQLite aún no termina de cargar.
- **Saldos calculados en el cliente**: saldo inicial + suma de movimientos, sobre una consulta en vivo de todas las filas. Alcanza para el MVP; si crece el volumen se pasa a un `SUM` agrupado en SQL.
- **Seed solo en desarrollo** (`__DEV__`) y solo si no hay cuentas.

## 2026-12-12 · Esqueleto del hito 0

- **Monorepo se mantiene**: Laravel Cloud acepta la app en `apps/api` (se elige la carpeta al crear la aplicación, leída desde la rama por defecto). Cierra el punto abierto de la entrada «Web en Cloudflare y backend en Laravel Cloud».
- **Recursos de Cloud**: Serverless Postgres 18 en configuración «Dev» (¼ vCPU, duerme a los 300 s), cola administrada estándar con 0 a 1 workers, bucket privado `guaca-extractos` (disco `extractos`), Scheduler activo y tope de gasto de USD 15 al mes que detiene el cómputo al llegar.
- **API sin frontend**: se quitaron Inertia, React, Vite y npm del esqueleto de `laravel new --rust`; la web es solo el export de Expo.
- **Expo SDK 58** con Expo Router en `src/app` (la plantilla actual usa `src/`, no `app/` en la raíz).
- **`WORKFLOW_STORE=database` queda para cuando existan workflows**: sus tablas aún no están en las migraciones.

## 2026-12-12 · Web en Cloudflare y backend en Laravel Cloud

Reemplaza al VPS con Docker Compose y Caddy de la primera versión de la arquitectura.

- **Backend**: Laravel Cloud con Postgres, colas administradas (`QUEUE_CONNECTION=cloud`), Scheduler y Object Storage. Es el despliegue que recomiendan las guías de Laravel Rust; quita mantener servidor, TLS y respaldos.
- **Web**: export estático de Expo publicado en Cloudflare. Gratis, y Cloudflare maneja el DNS.
- **Costo aceptado**: arranque en frío tras escalar a cero.
- **Resuelto**: Cloud permite la app en `apps/api` dentro del monorepo (ver «Esqueleto del hito 0»).

## 2026-12-12 · Paleta esmeralda

El morado de la primera propuesta se parecía demasiado a Nequi. Identidad oscura `esmeralda` `#0b3d35`; la categoría `uva` pasó a `mandarina` `#ff8a47`; se agregó el token `foco`. El rosa `guayaba` se mantiene por ahora.

## 2026-12-12 · Laravel Rust para el backend

Framework en Rust del equipo de Laravel (`laravel-rust`, beta pública desde el 2026-12-01). Riesgo: cambios incompatibles antes de la 1.0. Mitigación: versión exacta fijada en `Cargo.toml` y lógica de dominio en módulos de Rust puro.

## 2026-12-12 · Dinero como entero en unidad menor

Montos como enteros (`BIGINT` en Postgres, `i64` en Rust, `string` en el JSON) en la unidad menor de la moneda, con su código ISO 4217. Nunca `float`.

## 2026-12-12 · Offline-first con SQLite y outbox

La app escribe siempre en SQLite local y sincroniza en segundo plano con push/pull; IDs UUID v7 generados en el cliente; gana la última escritura por `version`.
