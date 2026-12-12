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
| T1 | S1, S8, S9 | inline + browser | done | Async open + Drizzle migrations + transactional outbox write + live query work on web; plan B dropped |
| T2 | S2, S7 | inline | done | `money.test.ts` RED (missing module) then GREEN; 2^53+1, 1,10+2,20, 0,10+0,20, 1000×0,01 |
| T3 | S1, S4, S6, S8 | inline | done | Schema, repository, ledger, seed; seed balances 4.850.000 / 1.320.000 / 180.000 / −1.240.000 |
| T4 | S3, S5, S6 | inline + browser | done | Cuentas, Movimientos (`lista.ts`, RED then GREEN) and Nuevo movimiento (`formulario.ts`); browser run below |
| T5 | all | inline | done | decisiones, despliegue, plan (closed), AGENTS gotchas; PR against main |

## Log

- L1 (2026-12-12) User request: after milestone 0, continue with milestone 1 (full prompt in docs/arranque-sesion-local.md).
- L2 (2026-12-12) Milestone 0 closed in PR #2 (open, waiting for the user). This branch starts from `origin/main` (0d4d0d3).
- L3 (2026-12-12) Browser check (dev server, 375×812): from the form, gasto $20.000 Transporte/Efectivo, ingreso $300.000 Salario/Billetera digital, traslado $1.000.000 Ahorros→Efectivo. Balances went from 4.850.000 / 1.320.000 / 180.000 to 3.850.000 / 1.620.000 / 1.160.000; net worth 5.110.000 → 5.390.000 (the transfer moves nothing). Day total +$248.000 = 300.000 − 20.000 − 32.000, transfer left out (S6). Outbox 31 = 26 seed + 1 + 1 + 3. Data survives a full reload. The local API was down during the run ("Failed to fetch"), so the saves did not depend on the network; airplane mode on a real phone was not tested.
- L4 (2026-12-12) Dev-only gotcha: the Expo CLI serves `/` without COOP/COEP (ManifestMiddleware runs before Metro's enhanceMiddleware), so a full load of `/` fails with "SharedArrayBuffer is not defined"; other routes work and production `/` has the headers. Documented in AGENTS.md and despliegue.md. Also fixed: a single shared open promise (strict mode ran the effect twice).
- L5 (2026-12-12) Deferred: «Se repite cada mes» switch and a native date picker (the form uses a YYYY-MM-DD text field).
