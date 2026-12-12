# Hito 0 · Esqueleto desplegado

Objective: milestone 0 of docs/plan.md built, deployed and verified; then milestone 1. Branch `feat/hito-0`, one PR per milestone against `main`.
Test runners: `cargo test` (apps/api, local Postgres), `tsc` + ESLint + Jest (apps/mobile).

## Specs

- S1 «Crea apps/api con `laravel new` eligiendo Rust. Fija la versión exacta de laravel-rust en Cargo.toml, activa el feature `sqs` y nombra el binario `guaca`. Quita el frontend Inertia/React del esqueleto si no rompe nada; si lo quitas, quita npm del build. Agrega GET /api/v1/health y CORS leído de CORS_ALLOWED_ORIGINS, con su prueba #[laravel::test].»
- S2 «Crea apps/mobile con Expo Router y TypeScript, el script que genera el tema desde design/tokens.json, las tres fuentes, la barra de pestañas (Inicio, Movs., Plan, Cuentas) y una pantalla que muestra la versión que devuelve /health usando EXPO_PUBLIC_API_URL. Configura web.output "single" y public/_headers con COOP/COEP.»
- S3 «Agrega los workflows de GitHub Actions: CI por carpeta y web.yml para publicar la web en Cloudflare.»
- S4 «Despliega siguiendo docs/despliegue.md» (Laravel Cloud: app, Postgres, colas estándar, Scheduler, bucket privado `extractos`, previa aprobación de costos; Cloudflare: Worker `guaca-web`). «Comprueba de verdad: curl a /health en producción, y la web publicada llamando a la API sin error de CORS y abriendo expo-sqlite.»
- S5 «Resuelve cada [verificar] de docs/despliegue.md que toques» y anota en docs/decisiones.md las decisiones de arquitectura.
- S6 «Marca el hito 0 como cerrado en docs/plan.md con la fecha y sigue con el hito 1.»
- S7 «sigue la documentacion de laravel rust para configurar las reglas del agente y el entorno de trabajo como recomienda para trabajar con agentes»

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1, S7 | inline | in progress | |
| T2 | S2 | inline | pending | |
| T3 | S3 | inline | pending | |
| T4 | S4, S5 | inline + browser | pending | |
| T5 | S6 | inline | pending | |

## Log

- L1 (2026-12-12) User request: implement and deploy milestone 0, then milestone 1 (full prompt in docs/arranque-sesion-local.md).
- L2 (2026-12-12) User: Cloudflare and Laravel Cloud sessions are open in Brave for publishing.
- L3 (2026-12-12) User: S7.
- L4 (2026-12-12) Tools: rustc 1.100 (Homebrew rustup, keg-only), Laravel CLI 0.5.5 installed, Node 24.16, Expo CLI 58.1.25, wrangler 4.173 logged in, Postgres 17 local. GitHub repo already existed and is public.
