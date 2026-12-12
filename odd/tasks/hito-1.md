# Milestone 1 · Record and view transactions offline

Objective: local-first accounts and transactions in `apps/mobile` (SQLite + Drizzle + outbox), with the Cuentas, Nuevo movimiento and Movimientos screens.
Branch: `feat/hito-1`. Delivery: one PR against `main` (`ask-on-risk` if it grows past ~400 lines per slice). Test runner: `npm test` (jest-expo) + `npm run typecheck` + `npm run lint` in `apps/mobile`; web checks in the browser.

## Specs

- S1 (docs/plan.md) "SQLite local con Drizzle: `accounts`, `categories`, `transactions`, `transfers`, `outbox`; columnas comunes `id` (UUID v7), `updated_at`, `deleted_at`, `version`."
- S2 (docs/plan.md) "Tipo `Money` en TypeScript: enteros en unidad menor + código ISO; formato según la [línea de diseño](linea-de-diseno.md#cifras-y-formato)." Format rules (docs/linea-de-diseno.md): "Pesos colombianos: `$` pegado al número, punto como separador de miles, sin decimales: `$1.320.000`." "Otras monedas llevan su código después: `120,50 USD`." "El signo de un gasto es «−» (U+2212) y el de un ingreso «+». Las transferencias no llevan signo."
- S3 (docs/plan.md) "Pantallas: Cuentas, Nuevo movimiento y Movimientos, según [pantallas](pantallas.md)."
- S4 (docs/plan.md) "Seed de desarrollo con los datos de los mockups."
- S5 Criterion: "Con el modo avión puesto, se crea un gasto, un ingreso y un traslado, y el saldo de cada cuenta cambia bien."
- S6 Criterion: "Un traslado no cuenta como gasto ni como ingreso."
- S7 Criterion: "Ningún monto pasa por `number` con decimales: pruebas de `Money` con sumas que en coma flotante fallarían."
- S8 (CLAUDE.md hard rules 2-4) Balance is never stored (opening balance + sum of transactions); every local write records its `outbox` row in the same transaction; IDs are UUID v7 generated on the client.
- S9 (docs/despliegue.md) If `expo-sqlite` on web is not stable, plan B (web reads the API, online only) is decided in this milestone and recorded in `docs/decisiones.md`.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1, S8, S9 | inline + browser | in progress | Spike: Drizzle + migrations + transaction with outbox on web export |
| T2 | S2, S7 | inline | pending | |
| T3 | S1, S4, S6, S8 | inline | pending | Schema, repositories, balances, seed |
| T4 | S3, S5 | inline + browser | pending | Screens |
| T5 | all | inline | pending | Docs, plan closed, PR |

## Log

- L1 (2026-12-12) User request: after milestone 0, continue with milestone 1 (full prompt in docs/arranque-sesion-local.md).
- L2 (2026-12-12) Milestone 0 closed in PR #2 (open, waiting for the user). This branch starts from `origin/main` (0d4d0d3).
