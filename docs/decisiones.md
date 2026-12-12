# Decisiones

Registro corto de decisiones. Una entrada nueva va arriba; una decisión que cambia no se borra: se marca como reemplazada y se enlaza la nueva.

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
