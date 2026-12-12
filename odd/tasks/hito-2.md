# Hito 2 · Cuentas de usuario y sincronización

Objective: login per device and offline-first sync between devices (docs/plan.md, hito 2). Branch `feat/hito-2` from `origin/main` 513789b.
Delivery: one PR per hito against main, work-unit commits. Runners: `cargo test` in `apps/api` (local Postgres), `npm run typecheck && npm run lint && npm test` in `apps/mobile`.

## Specs

S1. Login design (L1: "Haz el diseño del login"). Screen spec lives in `docs/pantallas.md` §7 «Sesión». Login is optional: the app works without an account; signing in turns on sync. All copy in neutral Latin American Spanish, using «tú», no exclamation marks.

S2. Account creation: self-serve registration (`name`, `email`, `password` ≥ 8 chars) and login with email + password. Both rate limited (5 attempts per minute per IP + email). Wrong credentials answer one generic message: «El correo o la contraseña no coinciden».

S3. Device tokens (plan: "login que emite un token por dispositivo; `RequestGuard` `ApiTokens` que guarda solo el hash SHA-256"). Table `device_tokens`: `id`, `user_id`, `name`, `platform` (`ios|android|web`), `token_hash` (SHA-256 hex, unique), `last_used_at`, `expires_at` (web: now + 30 days, native: null), timestamps. The plain token is returned once and never stored. A revoked (deleted) or expired token answers 401.

S4. Revocation (plan criterion: "Revocar el token de un dispositivo corta su sincronización"). `POST /auth/logout` revokes the calling token. `GET /auth/devices` lists the user's devices (`current: true` on the caller). `DELETE /auth/devices/{id}` revokes another device of the same user (404 for someone else's).

S5. Server data tables `accounts`, `categories`, `transactions`, `transfers` with the same columns as `apps/mobile/src/db/schema.ts`, plus `user_id BIGINT NOT NULL` and `seq BIGINT NOT NULL` (from one Postgres sequence, set on every write). Primary key `(user_id, id)`. Money columns `BIGINT`. Indexes `(user_id, seq)`.

S6. `POST /sync/push` idempotent by `op_id` (plan: "idempotente por `op_id`"). Each op is applied and its `(user_id, op_id)` recorded in `sync_operations` in the same DB transaction; a repeated `op_id` is answered `duplicate` and not applied again.

S7. `GET /sync/pull?since=<cursor>` returns the user's rows with `seq > since` ordered by `seq`, including tombstones, at most 500 per page, with the next cursor and `has_more`.

S8. Conflicts (plan: "última escritura gana por `version` y un borrado gana a una edición"). Pure rule, same on server and client:
- no stored row → apply an upsert; a delete for a row the server never saw answers `applied` and stores nothing (its payload lacks the required columns; the outbox order upsert → delete keeps it from reviving);
- stored row deleted → ignore any upsert (delete wins); a delete on a deleted row is a no-op;
- incoming delete → apply (keep row as tombstone, `version = max(stored, incoming)`);
- incoming upsert with higher `version` → apply; same `version` and later `updated_at` → apply; otherwise `stale`.

S9. Isolation (plan criterion: "un usuario no puede leer ni escribir datos de otro"). Every query filters by the token's user; `user_id` in a body is ignored. Pushing a record `id` another user owns creates or updates a row in the caller's own space only (composite key), never the other user's row.

S10. App sync engine: push the `outbox` in `created_at` order in batches, delete only the `op_id`s the server answered, then pull and apply with S8 without writing `outbox` rows; save the cursor. Runs after login, on app start, every 60 s while signed in and visible, and from «Sincronizar ahora». A 401 stops sync, keeps local data and asks to sign in again.

S11. Default categories have fixed ids (same on every device) so two devices do not end with two «Mercado». On open, a local category that matches a default by `name` + `kind` but has another id is rewritten to the fixed id, together with `transactions.category_id` and its pending `outbox` rows, when no row with the fixed id exists.

S12. Token storage: `expo-secure-store` on iOS/Android, `localStorage` on web (server expires web tokens after 30 days). Logout revokes on the server, deletes the token, and wipes local data only after the outbox is empty (otherwise asks to sync first).

S13. Shared types in `packages/contracts` generated from the Rust structs with `ts-rs` (plan: "Tipos compartidos generados en `packages/contracts`"). If `ts-rs` cannot coexist with the framework macros within a short timebox, hand-written types plus a Rust test comparing them, recorded in decisiones.

S14. Plan criteria (verbatim): "Pruebas `#[laravel::test]`: un `op_id` repetido no se aplica dos veces; un usuario no puede leer ni escribir datos de otro." · "Dos dispositivos (por ejemplo, teléfono y web) terminan con los mismos datos después de sincronizar." · "Revocar el token de un dispositivo corta su sincronización."

## API contract (all under `/api/v1`, JSON, snake_case, money as strings)

```text
POST /auth/register   {name, email, password, device_name, platform}      201 {token, user:{id,name,email}, device:{id,name,platform}}
POST /auth/login      {email, password, device_name, platform}            200 same shape · 401 {message:"El correo o la contraseña no coinciden"}
POST /auth/logout     Bearer                                              204
GET  /auth/me         Bearer                                              200 {user, device}
GET  /auth/devices    Bearer                                              200 {devices:[{id,name,platform,last_used_at,created_at,current}]}
DELETE /auth/devices/{id} Bearer                                          204 · 404
POST /sync/push       Bearer {ops:[{op_id, entity, entity_id, operation:"upsert"|"delete", payload}]}  (≤ 500 ops)
                      200 {results:[{op_id, status:"applied"|"duplicate"|"stale"|"rejected", error?}]}
GET  /sync/pull?since=<cursor>&limit=<1..500>   Bearer
                      200 {changes:[{entity, record}], cursor:"<string>", has_more:bool}
Validation errors: 422 {message, errors:{field:[msg]}} as the framework renders them. Missing/invalid/expired token: 401.
```

- `entity` ∈ `accounts|categories|transactions|transfers`. `payload` and `record` use exactly the outbox payload shapes in `apps/mobile/src/db/repository.ts` and `src/features/transactions/ledger.ts` (`id`, fields, `updated_at`, `version`), plus `deleted_at` (null or ISO string) in `record`.
- Delete op payload: `{id, deleted_at, version}`.
- `rejected` (bad entity, invalid payload) is acknowledged so the outbox does not get stuck; the client counts it and keeps its local row.
- Empty `since` = from the beginning. Cursor is opaque to the client.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S1 | inline (parent) | done | 02a74d9 |
| T2 | S2–S9, S13, S14 (server tests) | delegated writer A (`apps/api`, `packages/contracts`) — parallel unit | done (54 cargo tests) | 611d695 |
| T3 | S10–S12 + S1 UI | delegated writer B (`apps/mobile`) — parallel unit | done (137 jest tests) | f6387e5, 3dd6c7f |
| T4 | S14 two devices, revocation | inline (parent): web on two origins against local API | done in Chromium; WebKit sync hangs | — |
| T5 | docs (decisiones, arquitectura, plan, despliegue) + PR | inline (parent) | pending | |

Route evidence: T2 and T3 are independent units with disjoint edit surfaces, each several files and well over 100 lines, launched together (Writer trigger a). Risk: item 1 (new migrations), item 2 (auth, tokens), item 4 (sync ordering) → independent verifier after T4.

## Log

L1 (2026-12-12, user): "Haz el diseño del login y lo faltante para que quede todo listo"
L2 (2026-12-12): Read as: hito 2 complete (login design + auth + sync + app). Decisions: optional login, self-serve registration, composite key `(user_id, id)` on the server, fixed ids for default categories, server-assigned `seq` cursor. Production account creation is left to the user (no password typed by the agent).
L3 (2026-12-12, user): "Sigue en blanco. Por ahora termina la implementación. Gasta el tema del login, deja todo listo y luego miramos por qué no me carga."
L4 (2026-12-12): T4 in Chromium against the local API: device A created Nequi before signing in, then signed in; device B saw it, with 8 categories on the server (no duplicates). B recorded −$45.000 and A pulled it. B revoked A, and A showed «Tu sesión se cerró…» and kept its data. In WebKit (Playwright, iPhone 15 emulation) the pull transaction fails with `Sync operation timeout` from expo-sqlite's web worker channel. Pending together with the iPhone Safari blank screen. Dev sample data is now opt-in (`EXPO_PUBLIC_SEED=1`) so Expo Go never pushes it to a real account.
L5 (2026-12-12): Independent verifier (risk items 1, 2, 4). Blocker: the pull read four tables in separate statements, so a push by the same user committing between them moved the cursor past an undelivered row. Reproduced with `scratchpad/verifier/pull_snapshot_race.sh`, which holds a LOCK on `transactions`. Fix: the pull holds `pg_advisory_xact_lock_shared(user)` in a transaction; the push holds the exclusive side. Rerun: pull1 is empty with cursor 0, pull2 returns both rows. Also fixed: logout now wipes right after the outbox count, with no await in between. S8 text aligned with the server for deletes of unseen rows. Follow-ups, not blocking: transient DB errors become `rejected`; a skipped pull record still advances the cursor; a shared device after a 401 mixes accounts; verify the rate-limit IP behind the Laravel Cloud proxy; `sync_operations` retention; an automated regression test for the pull race.
