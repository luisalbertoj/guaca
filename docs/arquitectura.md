# Arquitectura de Guaca (Expo + Laravel Rust)

Versión del 2026-12-12. Original en [Claude Docs](https://claude.ai/artifact/XMJa37AK5GsfCqe54zQrfT); desde ahora la fuente de verdad es este archivo.

## Resumen y decisiones clave

La app es offline-first: Expo guarda todo en SQLite en el dispositivo y sincroniza con un backend en Laravel Rust, el framework en Rust del equipo de Laravel. Un solo binario sirve la API, corre las colas y el planificador; no hay PHP en el sistema.

| Decisión | Elección | Motivo |
|---|---|---|
| Cliente | Expo (React Native + TypeScript) con Expo Router | Una sola base de código para iOS, Android y web |
| Datos en el teléfono | SQLite (`expo-sqlite`) con Drizzle | Registrar un gasto sin conexión, en menos de 5 segundos |
| Backend | Laravel Rust (`laravel-rust` 0.3, sobre Axum, Tokio y SQLx) con PostgreSQL | Rutas, validación, modelos, migraciones y colas en un solo framework |
| Trabajo en segundo plano | Colas y workflows durables del framework, sobre las colas administradas de Laravel Cloud (`QUEUE_CONNECTION=cloud`) | Importar un extracto no bloquea la API y no hay servidores de colas que mantener |
| Sesión móvil | Token Bearer por dispositivo, con un `RequestGuard` propio | El framework trae guard de sesión; para APIs documenta el guard sin estado |
| Dinero | Entero en unidades menores + código ISO de moneda | Un `float` pierde centavos al sumar |
| Hosting del backend | Laravel Cloud: app, Postgres, colas, planificador y Object Storage administrados | Push a Git y despliega; escala a cero cuando no hay uso |
| Hosting de la web | Cloudflare (Workers con assets estáticos) sirviendo `expo export -p web` | Gratis, CDN global, y Cloudflare ya maneja el DNS |

Riesgo principal: Laravel Rust está en beta pública desde el 1 de diciembre de 2026 (versión 0.3.0 del 8 de diciembre) y sus guías avisan que antes de la 1.0 puede haber cambios incompatibles. Se mitiga fijando la versión exacta en `Cargo.toml` y dejando la lógica de dominio en módulos de Rust puro, sin depender del framework.

Supuestos de este diseño:

- La app es de uso personal: un usuario, con la puerta abierta a compartir con el hogar más adelante.
- La moneda base es el peso colombiano (COP), con soporte para otras monedas por cuenta.

Fuentes: [guías de Laravel Rust en su repositorio](https://github.com/laravel/rust-framework), [crate `laravel-rust`](https://crates.io/crates/laravel-rust), [esqueleto de aplicación](https://github.com/laravel/rust). El sitio laravel.com no se pudo abrir desde esta sesión; lo citado sale de las guías versionadas en el repositorio.

## Alcance del MVP y fases

El MVP cubre el ciclo diario completo sin colas ni importaciones: registrar, ver, presupuestar. Las seis pantallas están dibujadas en los [mockups](https://claude.ai/artifact/SANUcSPBFpEGsYSCpCG72x).

| Fase | Qué entrega | Piezas |
|---|---|---|
| 1 · MVP | Cuentas, movimientos (gasto, ingreso, transferencia), categorías, presupuestos mensuales, resumen | Expo + SQLite local + API en Laravel Rust |
| 2 · Importación | Subir extractos CSV, OFX y PDF; categorización por reglas; detección de duplicados | Workflow de importación + cola |
| 3 · Análisis | Reportes por categoría y por mes, movimientos recurrentes, proyección de saldo, alertas | Jobs programados + notificaciones push |
| 4 · Extras | Varias monedas con tasa de cambio, metas de ahorro, compartir con el hogar | Backend + Expo |

La versión web sale del mismo código de Expo (`expo export -p web`) desde la fase 1; ver [despliegue](despliegue.md).

Fuera de alcance por ahora: conexión directa con bancos (open banking) e inversiones con precios en vivo.

## Vista general de la arquitectura

```mermaid
flowchart LR
  subgraph Cliente["Cliente Expo"]
    M["iOS / Android<br/>SQLite + outbox"]
    W["Web en Cloudflare<br/>expo export -p web"]
  end
  subgraph LC["Laravel Cloud"]
    API["guaca · API HTTP"]
    Q["Colas administradas<br/>workers + workflows"]
    S["Planificador<br/>schedule:run"]
    PG[("Postgres")]
    OS[("Object Storage<br/>extractos")]
  end
  PUSH["Expo Push API"]
  M -- "HTTPS + Bearer<br/>/api/v1/sync" --> API
  W -- "HTTPS + Bearer" --> API
  API --> PG
  API --> OS
  API -- "encola" --> Q
  Q --> PG
  Q --> OS
  S --> Q
  Q -- "alertas" --> PUSH
  PUSH -.-> M
```

La app (teléfono o web) solo habla con la API. En Laravel Cloud, la API, los workers de cola y el planificador son el mismo binario arrancado con comandos distintos, y comparten Postgres.

## App móvil con Expo

La app lee y escribe siempre contra SQLite local; la red solo interviene en la sincronización. Así una pantalla nunca espera al servidor.

| Necesidad | Elección |
|---|---|
| Navegación | Expo Router: pestañas (Inicio, Movimientos, Presupuestos, Cuentas) y un modal para «Nuevo movimiento» |
| Base local | `expo-sqlite` + Drizzle ORM, con migraciones versionadas |
| Estado de servidor | TanStack Query solo para login, sincronización e importaciones |
| Estado de interfaz | Zustand (filtros, mes activo, borrador del formulario) |
| Formularios | React Hook Form + Zod; los mismos esquemas Zod validan lo que llega de la API |
| Secretos | Token en `expo-secure-store` (iOS/Android). En web no existe: el token va en el almacenamiento del navegador, con vida más corta. Bloqueo con biometría vía `expo-local-authentication` (solo móvil) |
| Gráficas | `victory-native` (Skia) |
| Builds y entregas | EAS Build y EAS Update para parches sin pasar por la tienda |

Estructura de carpetas, por funcionalidad:

```text
app/                    rutas de Expo Router
  (tabs)/index.tsx      Resumen
  (tabs)/movimientos.tsx
  (tabs)/presupuestos.tsx
  (tabs)/cuentas.tsx
  movimiento/nuevo.tsx  modal
  reportes.tsx
src/
  features/<dominio>/   componentes, hooks y consultas de cada dominio
  db/                   esquema Drizzle, migraciones, repositorios
  sync/                 cola de cambios, push/pull, resolución de conflictos
  money/                tipo Money, formato por moneda
  ui/                   componentes base y tema
```

## Backend en Laravel Rust

Laravel Rust es la fuente de verdad: valida, guarda en PostgreSQL y ejecuta el trabajo en segundo plano. El código se agrupa por funcionalidad, que es una de las dos formas que propone la guía de estructura del framework.

```text
src/
  app.rs             registra migraciones, guard, rutas y middleware
  routes/api.rs      rutas sin estado; el framework les antepone /api
  http/guards.rs     ApiTokens: el RequestGuard que lee el token Bearer
  http/handlers/     un módulo por recurso
  models/            structs con #[model]
  ledger/            cuentas, movimientos, transferencias, categorías
  budgets/           presupuestos y cálculo de lo usado
  sync/              push, pull e idempotencia
  imports/           parsers y workflow de importación
  insights/          recurrentes, proyección, alertas
  console/           comandos y planificador
database/migrations/
tests/               pruebas con #[laravel::test] contra PostgreSQL
```

Endpoints principales, todos bajo `/api/v1` y con token Bearer:

| Método y ruta | Uso |
|---|---|
| `POST /auth/register` · `POST /auth/login` · `POST /auth/logout` | Crea la cuenta, emite o revoca el token del dispositivo |
| `GET /auth/me` · `GET /auth/devices` · `DELETE /auth/devices/{id}` | Sesión actual, dispositivos y revocación de otro dispositivo |
| `POST /sync/push` | Recibe un lote de cambios locales, cada uno con su `id` (UUID) y su `op_id` |
| `GET /sync/pull?since=<cursor>` | Devuelve lo que cambió en el servidor desde el cursor |
| `POST /imports` · `GET /imports/{id}` | Sube un extracto y consulta su avance |
| `POST /imports/{id}/confirm` | Reanuda el workflow y guarda los movimientos revisados |
| `GET /insights/summary?month=2026-12` | Totales, tasa de ahorro, proyección |

Reglas del backend:

- Los handlers son delgados: validan la entrada con `#[derive(Validate)]` y delegan en funciones del módulo de dominio.
- El núcleo del framework no trae un equivalente de Sanctum. Su guía de autenticación sin estado indica implementar `RequestGuard` y guardar solo el hash SHA-256 del token; aquí va en una tabla `device_tokens`, un token por dispositivo y revocable. Existe un port comunitario, `laravel-sanctum` 0.3.0, que no es del equipo de Laravel.
- Toda consulta se filtra por el usuario del token y cada recurso tiene su policy; un `user_id` en el cuerpo se ignora.
- Las guías no documentan generación de OpenAPI. Los tipos de TypeScript para Expo se generan desde los structs de entrada y salida con `ts-rs`; hay que validar que conviva con las macros del framework.
- El esqueleto trae Inertia, React y Vite para un frontend web. Guaca no lo usa: la web es el export de Expo. Se quitó en el hito 0, así que el build de Laravel Cloud es solo `cargo build --release`.
- CORS: la API acepta los orígenes de `CORS_ALLOWED_ORIGINS` (separados por coma; hoy el `*.workers.dev` de la web, luego `https://app.<dominio>`); sin la variable no acepta ninguno. Como el login es Bearer y no hay cookies, no hace falta `credentials`.

## Trabajo en segundo plano: colas, workflows y planificador

Todo el trabajo pesado corre en el mismo binario, que en Laravel Cloud corre como workers de las colas administradas; no hay un servicio aparte ni un segundo lenguaje.

| Trabajo | Mecanismo | Salida |
|---|---|---|
| Importar un extracto | Workflow durable `ImportStatement` | Filas en `import_rows`, luego movimientos |
| Categorizar y detectar duplicados | Pasos del mismo workflow | Categoría sugerida y `duplicate_of` por fila |
| Detectar recurrentes | Job programado cada noche | Series en `recurring_series` |
| Proyectar saldo | Job tras cada sincronización, con resultado en caché | Saldo estimado por día a 90 días |
| Alertas de presupuesto | Job programado | Notificación push por la API de Expo |

Importación de un extracto, paso a paso:

1. `POST /imports` guarda el archivo en Object Storage de Laravel Cloud e inicia el workflow.
2. El paso «parsear» lee el archivo y escribe filas normalizadas en `import_rows`. Como es trabajo de CPU, corre en un hilo de bloqueo de Tokio para no frenar el runtime asíncrono.
3. El paso «categorizar» aplica las reglas del usuario y marca los duplicados.
4. El workflow queda en espera de la revisión; la app recibe una notificación push.
5. `POST /imports/{id}/confirm` lo reanuda: crea los movimientos en una transacción y borra el archivo original.

Según la guía de workflows, cada paso se ejecuta una vez, su resultado se persiste y la ejecución sobrevive a esperas, despliegues y reinicios del worker; mientras espera no ocupa ningún worker.

En producción la cola es la administrada de Laravel Cloud (`QUEUE_CONNECTION=cloud`, feature `sqs` del crate). Es SQS estándar: soporta trabajos diferidos, que los workflows necesitan para sus esperas. **No usar una cola FIFO**: no admite retrasos. El estado de los workflows va en el store `database` (tablas creadas con `workflow::tables!`). En local la cola usa el driver `database`. El planificador lo corre Cloud cada minuto con el interruptor *Scheduler*; las tareas que deben correr una sola vez llevan `on_one_runner` y `CACHE_STORE=database`.

Los parsers de CSV, OFX y PDF son módulos de Rust puro en `src/imports/parsers/`, sin tipos del framework. Así se prueban con extractos de ejemplo y un cambio incompatible de la beta no los toca.

## Modelo de datos y manejo del dinero

El saldo de una cuenta no se guarda: es el saldo inicial más la suma de sus movimientos. Así un movimiento editado o borrado nunca deja un saldo desfasado.

| Tabla | Campos clave | Notas |
|---|---|---|
| `users` | `id`, `email`, `base_currency` | Moneda base para totales |
| `accounts` | `id`, `user_id`, `name`, `type`, `currency`, `opening_balance_minor` | `type`: ahorros, billetera, efectivo, crédito |
| `categories` | `id`, `user_id`, `name`, `kind`, `parent_id`, `icon` | `kind`: gasto o ingreso |
| `transactions` | `id`, `account_id`, `category_id`, `amount_minor`, `currency`, `occurred_on`, `note`, `transfer_id`, `import_row_id` | `amount_minor` con signo: negativo es salida |
| `transfers` | `id`, `from_transaction_id`, `to_transaction_id` | Una transferencia son dos movimientos enlazados; no cuenta como gasto ni ingreso |
| `budgets` | `id`, `category_id`, `month`, `limit_minor` | Uno por categoría y mes |
| `recurring_series` | `id`, `category_id`, `amount_minor`, `period`, `next_due_on` | Los llena un job programado; el usuario confirma |
| `imports` · `import_rows` | estado, archivo, fila cruda, categoría sugerida, `duplicate_of` | Zona de revisión antes de volverse movimientos |
| `category_rules` | `pattern`, `category_id`, `priority` | Reglas de categorización del usuario |

Columnas comunes a toda tabla sincronizable: `id` UUID v7 generado en el teléfono, `updated_at`, `deleted_at` (borrado lógico) y `version` entera.

Reglas para el dinero:

- Los montos son enteros `BIGINT` en la unidad menor de la moneda (centavos), con el código ISO 4217 al lado. Nunca `float` ni `double`.
- En el backend son `i64` envueltos en un tipo `Money` propio; para tasas de cambio se usa `laravel::numeric::Decimal`, el decimal exacto del framework. En TypeScript viajan como `string` en el JSON y se operan con un tipo `Money` equivalente.
- La cantidad de decimales sale de la moneda (COP se muestra sin decimales, USD con dos), no de la pantalla.
- Con varias monedas, cada movimiento guarda su monto original y la tasa usada ese día; los totales se convierten a la moneda base al consultar.

## Sincronización offline-first

Cada cambio local se guarda en SQLite y, en la misma transacción, se anota en una cola `outbox`; la sincronización vacía esa cola y luego trae lo nuevo del servidor.

1. La app escribe el movimiento y una fila en `outbox` con un `op_id` único.
2. Al haber red, envía el lote a `POST /sync/push`. El servidor aplica cada operación una sola vez: un `op_id` repetido se responde igual sin volver a aplicarse.
3. La app borra de `outbox` solo los `op_id` que el servidor respondió.
4. Pide `GET /sync/pull?since=<cursor>` y aplica los cambios del servidor (incluidos los que dejó una importación) sin escribir en `outbox`, y guarda el nuevo cursor. El cursor es una secuencia del servidor (`seq`), no la hora del teléfono.

En el servidor, cada tabla sincronizable tiene la clave `(user_id, id)`: un `id` generado en otro teléfono nunca toca filas de otro usuario. La sesión es opcional: sin cuenta la app funciona igual y no sincroniza (ver [decisiones](decisiones.md)).

Conflictos: gana la última escritura por registro, comparando `version`. Con un solo usuario y uno o dos dispositivos, el caso real es editar el mismo movimiento en dos teléfonos sin conexión, y perder una de las dos ediciones es aceptable. Un borrado siempre gana a una edición.

Los identificadores nacen en el teléfono (UUID v7), así un movimiento creado sin conexión no cambia de `id` al subir. Los presupuestos y saldos no se sincronizan como totales: cada lado los recalcula desde los movimientos.

## Seguridad y privacidad

Los datos financieros viven en el Postgres administrado de Laravel Cloud y en el dispositivo; el teléfono los guarda cifrados.

- **Sesión**: un token Bearer por dispositivo; el servidor guarda solo su hash SHA-256. En el teléfono va en `expo-secure-store`; en web, en el almacenamiento del navegador con vida corta. Se revoca desde la app o desde otro dispositivo.
- **Bloqueo de la app**: biometría o PIN al abrir y al volver de segundo plano (móvil).
- **Base local**: SQLite cifrada con SQLCipher en móvil; la llave vive en el almacén seguro del sistema. En web la base local no se cifra: por eso la sesión web dura menos y se puede cerrar desde otro dispositivo.
- **Transporte**: solo HTTPS. Laravel Cloud termina TLS para `api.<dominio>`; Cloudflare sirve la web en `app.<dominio>`.
- **Extractos**: el archivo original se borra al confirmar la importación; solo quedan las filas normalizadas.
- **Respaldos**: los de la base administrada de Laravel Cloud, más un volcado mensual guardado fuera de Cloud, con una restauración de prueba.
- **Abuso**: rate limiting del framework en login y sincronización; validación de tipo y tamaño de archivo antes de parsear un extracto.


## Infraestructura, repositorio y CI

Todo vive en este monorepo. El backend compila a un solo binario con las migraciones incluidas y se despliega en Laravel Cloud; la web se exporta de Expo y se publica en Cloudflare. El paso a paso está en [despliegue](despliegue.md).

```text
guaca/
  apps/mobile/          Expo (iOS, Android y web)
  apps/api/             aplicación Laravel Rust (Cargo); binario `guaca`
  packages/contracts/   tipos de TypeScript generados desde el backend
  design/tokens.json    tokens de la línea de diseño
  docs/                 arquitectura, diseño, despliegue, plan
```

| Pieza | Dónde corre | Dominio |
|---|---|---|
| API (`guaca`) | Laravel Cloud, clúster de app | `api.<dominio>` |
| Workers y workflows | Laravel Cloud, colas administradas | — |
| Planificador | Laravel Cloud, interruptor *Scheduler* | — |
| Base de datos | Laravel Cloud Postgres | — |
| Archivos (extractos) | Laravel Cloud Object Storage, bucket privado | — |
| Web | Cloudflare Workers con assets estáticos | `app.<dominio>` |
| App móvil | EAS Build / EAS Update | tiendas |

CI en GitHub Actions, un flujo por carpeta y solo cuando esa carpeta cambia:

| Carpeta | Verificaciones |
|---|---|
| `apps/mobile` | `tsc`, ESLint, pruebas; `expo export -p web` para comprobar que la web compila |
| `apps/api` | `cargo fmt --check`, `cargo clippy`, `cargo test` con un PostgreSQL de servicio; requiere Rust 1.99 o superior |
| `packages/contracts` | Falla si los tipos generados difieren de los versionados |

Despliegue: un push a `main` lo toma Laravel Cloud (build `cargo build --release`, deploy `guaca migrate --force`, una vez por despliegue) y un workflow de GitHub publica la web en Cloudflare con `wrangler deploy`. Los workers se reinician en cada despliegue porque ejecutan el código con el que fueron compilados.

## Primeros pasos y preguntas abiertas

Orden de construcción sugerido; cada paso deja algo usable:

1. `laravel new guaca` eligiendo Rust dentro de `apps/api`, versión del framework fijada en `Cargo.toml` y PostgreSQL local (Docker o nativo).
2. Migraciones, modelos y el guard `ApiTokens`, con pruebas `#[laravel::test]`.
3. App Expo con SQLite local y tres pantallas: Cuentas, Nuevo movimiento y Movimientos; comprobar desde ya que el export web arranca con los encabezados COOP/COEP.
4. Sincronización push y pull de punta a punta.
5. Presupuestos y pantalla de Resumen.
6. Parser de CSV y workflow de importación; luego OFX y PDF.
7. Reportes, recurrentes y proyección.

Preguntas abiertas que cambian el diseño:

- [ ] ¿La usa una sola persona o también el hogar? Compartir cambia la regla de conflictos y el modelo de permisos.
- [ ] ¿De qué bancos salen los extractos y en qué formato? De eso depende cuánto pesa el parser de PDF.
- [ ] ¿iOS, Android o ambos desde el primer día?
- [ ] ¿Se empieza ya sobre la beta 0.3 o se espera a la versión estable para la fase 2?
