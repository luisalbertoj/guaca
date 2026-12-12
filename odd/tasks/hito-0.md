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
| T1 | S1, S7 | inline | done | 15ceae3, 2c991b6, f4a8c93, 96fb660 |
| T2 | S2 | inline | done | 64a6728, 6d6aa3d |
| T3 | S3 | inline | done | 2f83d70; PR #1 CI green, merged as 0d4d0d3 |
| T4 | S4, S5 | inline + browser | done | Cloud deploys 1 and 2 green; web on workers.dev; checks in L5 |
| T5 | S6 | inline | done | feat/hito-0-cierre: docs updated, milestone closed |

## Log

- L1 (2026-12-12) User request: implement and deploy milestone 0, then milestone 1 (full prompt in docs/arranque-sesion-local.md).
- L2 (2026-12-12) User: Cloudflare and Laravel Cloud sessions are open in Brave for publishing.
- L3 (2026-12-12) User: S7.
- L4 (2026-12-12) Tools: rustc 1.100 (Homebrew rustup, keg-only), Laravel CLI 0.5.5 installed, Node 24.16, Expo CLI 58.1.25, wrangler 4.173 logged in, Postgres 17 local. GitHub repo already existed and is public.
- L5 (2026-12-12) Production checks: `curl /api/v1/health` returned 200 with `{"status":"ok","version":"0d4d0d3cbab9"}`; the deploy log reports "3 migrations ran"; CORS sends allow-origin for the workers.dev origin only, and preflight succeeds. Workers serves COOP/COEP on `/` and `/movimientos`. In the browser: crossOriginIsolated=true, the API version is shown, SQLite 3.53.3 opens, and the console has no errors.
- L6 (2026-12-12) Pending, outside the agent: the CLOUDFLARE_API_TOKEN GitHub secret (the user creates it). Not yet observed: a queue job running and a scheduler execution (no jobs exist yet).
