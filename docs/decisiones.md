# Decisiones

Registro corto de decisiones. Una entrada nueva va arriba; una decisión que cambia no se borra: se marca como reemplazada y se enlaza la nueva.

## 2026-12-12 · Base local del hito 1

- **Drizzle ORM** (`drizzle-orm` 0.45.4, `drizzle-kit` 0.31.11) sobre `expo-sqlite`: esquema tipado en `src/db/schema.ts` y migraciones SQL generadas por `drizzle-kit` y aplicadas al abrir la app.
- **Web sin plan B**: `expo-sqlite` en web funcionó (migraciones, escrituras con `outbox` en la misma transacción, consultas en vivo y datos que sobreviven a la recarga). La web conserva la base local; el plan B (leer la API en línea) se descarta.
- **Apertura asíncrona**: en web la base se abre con `openDatabaseAsync` una sola vez por ejecución y después se envuelve con Drizzle. `openDatabaseSync` al cargar el módulo falla porque el worker de SQLite aún no termina de cargar.
- **Saldos calculados en el cliente**: saldo inicial + suma de movimientos, sobre una consulta en vivo de todas las filas. Alcanza para el MVP; si crece el volumen se pasa a un `SUM` agrupado en SQL.
- **Seed solo en desarrollo** (`__DEV__`) y solo si no hay cuentas.

## 2026-12-12 · Web en Cloudflare y backend en Laravel Cloud

Reemplaza al VPS con Docker Compose y Caddy de la primera versión de la arquitectura.

- **Backend**: Laravel Cloud con Postgres, colas administradas (`QUEUE_CONNECTION=cloud`), Scheduler y Object Storage. Es el despliegue que recomiendan las guías de Laravel Rust; quita mantener servidor, TLS y respaldos.
- **Web**: export estático de Expo publicado en Cloudflare. Gratis, y Cloudflare maneja el DNS.
- **Costo aceptado**: arranque en frío tras escalar a cero.
- **Abierto**: si Cloud permite la app en `apps/api` dentro del monorepo (ver [despliegue](despliegue.md)).

## 2026-12-12 · Paleta esmeralda

El morado de la primera propuesta se parecía demasiado a Nequi. Identidad oscura `esmeralda` `#0b3d35`; la categoría `uva` pasó a `mandarina` `#ff8a47`; se agregó el token `foco`. El rosa `guayaba` se mantiene por ahora.

## 2026-12-12 · Laravel Rust para el backend

Framework en Rust del equipo de Laravel (`laravel-rust`, beta pública desde el 2026-12-01). Riesgo: cambios incompatibles antes de la 1.0. Mitigación: versión exacta fijada en `Cargo.toml` y lógica de dominio en módulos de Rust puro.

## 2026-12-12 · Dinero como entero en unidad menor

Montos como enteros (`BIGINT` en Postgres, `i64` en Rust, `string` en el JSON) en la unidad menor de la moneda, con su código ISO 4217. Nunca `float`.

## 2026-12-12 · Offline-first con SQLite y outbox

La app escribe siempre en SQLite local y sincroniza en segundo plano con push/pull; IDs UUID v7 generados en el cliente; gana la última escritura por `version`.
