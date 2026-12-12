# Web trial rendered by Laravel Rust (Inertia + React)

Objective: a web-only version of Guaca rendered by the `guaca` binary through Inertia + React, with server-side rendering, to try out Laravel Rust's rendering. Branch `feat/web-inertia`. Delivery: one PR (`single-pr`). Runners: `cargo test` (apps/api), `npm run types:check` and `npm run build:ssr` (apps/api).

## Specs

- S1. "Quiero probar también el renderizado del Laravel ROS. Lee la documentación cómo hace el renderizado con React y crea una versión web enfocada solamente en la web, pero con el renderizado del Laravel ROS para probarlo." ("Laravel ROS" = Laravel Rust.)
- S2. Pages rendered by `inertia::render` from `apps/api`: login, Inicio, Movimientos, Cuentas, and a form to record an expense. The first load comes rendered by the server (SSR) when `INERTIA_SSR=true` and the SSR server runs.
- S3. Same data as the app: session login with existing users; every query scoped by the session user; balances computed (opening balance plus movements); money travels as strings. Writes go through the existing sync push action, so phones receive them on their next pull.
- S4. Navigation between tabs preloads on hover (`<Link prefetch>`) and shows a progress bar (the earlier request about blank screens between routes).
- S5. Colors, type and spacing come from `design/tokens.json`; copy in neutral Latin American Spanish.
- S6. Merging must not break the production API: the binary still starts and `/api/v1/health` answers without built frontend assets. Turning the web on in Laravel Cloud (build command, SSR) waits for the user's OK. Assumption: experimental, online-only, beside the offline-first Expo web.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S1, S5, S6 | inline | done | feat(api): scaffold web pages themed from design tokens |
| T2 | S2, S3, S4 | inline | done | feat(api): parse typed amounts; feat(api): render ledger pages with inertia; feat(api): react pages |
| T3 | S2, S6 | inline | done | ci(api): check and build the web pages; feat(api): set web page titles on the server; docs(api): document the web trial |

T1: frontend scaffold (Vite Plus, React, Inertia, Tailwind theme from tokens), middleware, root view. T2: handlers, pages, tests. T3: SSR verification, CI, docs.

## Log

- L1 (2026-12-12): "Quiero probar también el renderizado del Laravel ROS. Lee la documentación cómo hace el renderizado con React y crea una versión web enfocada solamente en la web, pero con el renderizado del Laravel ROS para probarlo."
- L2: Wiring copied from `laravel new --rust` (laravel-rust 0.3.0, same version as the pin); `inertia-frontend` skill restored from that scaffold.
- L3: Handed to a side session (worktree loving-golick) while the original session ran the load test. WIP commit fdd4da3 replaced by work-unit commits.
- L4: Evidence: `cargo test` 27 unit + 5 api + 14 auth + 13 sync + 9 web pass (also with no built assets); `cargo clippy --all-targets -D warnings` clean; `npm run theme:check`, `types:check`, `check`, `build:ssr` pass.
- L5: SSR verified locally (debug binary, separate DB `guaca_web_trial`, port 8090): with `INERTIA_SSR=true` and `node bootstrap/ssr/app.js`, the first HTML of `/` holds «Patrimonio neto», «$105.000», «Gastado este mes»; with SSR off or the Node server down, only the shell (client rendering fallback). With `APP_DEBUG=false` and no `public/build`, the binary starts, `/api/v1/health` answers 200 and `/entrar` answers 200 without assets.
- L6: Titles moved to the server (`head::merge`, template «%s · Guaca», noindex, Spanish error titles) because Inertia's `<Head>` never reached the SSR/first HTML (it showed «Laravel»). New test `pages_get_spanish_titles_and_stay_out_of_search_engines`; web tests now 10; then 11 with `web_login_attempts_are_limited_per_email_and_ip` (fails without the throttle on `POST /entrar`).
- L7: Browser pane check with SSR on: login, summary, movements (prefetch request on hover, click reused it), new movement (validation error «Usa máximo 2 decimales» shown under the field, valid save redirects with «Movimiento guardado»), accounts.
