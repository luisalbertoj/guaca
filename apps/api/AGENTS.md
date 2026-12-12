# Guaca API (Laravel for Rust)

Stateless JSON API for Guaca, an offline-first personal finance app. The clients are the Expo app in `../mobile` (iOS, Android and web). This application has **no Inertia/React frontend and no npm build**: handlers return JSON. Ignore the Inertia parts of the skills below.

Read the repository's root `CLAUDE.md` and `docs/` (architecture, plan, deployment) before designing anything.

## Project Layout

- `src/app.rs` — Application configuration (`Application::configure()`), migrations, auth, routing (API prefix `/api/v1`), health route `/up`.
- `src/routes/` — Route definitions. `api.rs` holds every public endpoint; `web.rs` only has a 404 fallback.
- `src/http/handlers/` — Request handlers organized by resource (`auth/`, `sync/`). Keep them thin: validate and delegate.
- `src/http/guards.rs` — `ApiTokens`, the bearer-token `RequestGuard` (SHA-256 lookup, expiry, `last_used_at` written at most once a minute).
- `src/http/middleware/` — `throttle_credentials` (5 register/login attempts per minute per email + IP).
- `src/domain/` — Pure Rust (no framework types): `money` and `sync` (conflict rule, payload validation, cursors).
- `src/actions/sync.rs` — Push and pull against the database, one per-user advisory lock per push.
- `src/contracts.rs` — Test that keeps `packages/contracts/src/index.ts` (ts-rs) in step with the structs.
- `src/models/` — Database models, with their factories and policies in the same file.
- `src/config/` — Configuration sections. `cors.rs` reads `CORS_ALLOWED_ORIGINS`.
- `src/console/` — Console commands and the schedule.
- `database/migrations/` — Forward-only migrations.
- `tests/` — Feature tests (`#[laravel::test]`) against PostgreSQL.
- `build.rs` — Resolves the build version (`GUACA_VERSION`, `SOURCE_COMMIT`, `COMMIT_SHA`, `GITHUB_SHA`, then `git rev-parse HEAD`, else `dev`) that `GET /api/v1/health` reports.

## Commands

The binary is `guaca`. With the `laravel` CLI installed, `laravel <command>` works from any directory inside the app; otherwise use `cargo run -- <command>`.

- Run the server: `cargo run` (or `laravel dev` is **not** available: it depends on the removed npm scripts)
- Run a queue worker: `cargo run -- queue:work`
- Run tests: `cargo test` (filter by name, e.g. `cargo test health`)
- Lint Rust: `cargo clippy --all-targets -- -D warnings`
- Format Rust: `cargo fmt`
- Migrate: `cargo run -- migrate`
- Regenerate the TypeScript contracts after changing a request/response struct: `CONTRACTS_WRITE=1 cargo test --lib contracts`

Local database: PostgreSQL. If your local role is not `postgres`, export `DATABASE_URL` (it overrides `.env`), e.g. `DATABASE_URL=postgres://$USER@127.0.0.1/guaca`.

## Environment variables specific to Guaca

| Variable | Meaning |
|---|---|
| `CORS_ALLOWED_ORIGINS` | Comma-separated origins that may call `/api/*` (e.g. `http://localhost:8081`). Unset or empty means no cross-origin access. |
| `GUACA_VERSION` | Optional, at build time: overrides the version reported by `/api/v1/health`. |

## Guaca rules (non-negotiable)

- Money is an integer in the currency's minor unit plus an ISO 4217 code: `i64` wrapped in a `Money` type, `BIGINT` in Postgres, `string` in JSON. Never `f32`/`f64`.
- Balances and budget usage are never stored: they are computed from transactions.
- Syncable tables use client-generated UUID v7 `id`, plus `updated_at`, `deleted_at` (soft delete) and `version`.
- Every query is scoped to the token's user. A `user_id` in the request body is ignored.
- Only the SHA-256 hash of an API token is stored.
- Domain logic (money math, statement parsers, sync rules) lives in pure Rust modules without framework types, with their own unit tests.
- `laravel-rust` is pinned with `=` in `Cargo.toml`. Upgrade only with the `upgrading-laravel-rust` skill.
- Laravel Cloud queues must be standard SQS, never FIFO (workflows need delayed jobs).
- `TrimStrings` and `ConvertEmptyStringsToNull` live in the `api` group, not globally, so `POST /sync/push` can skip them and store synced strings verbatim.

## Conventions

- Check the installed framework docs first. Never guess Laravel for Rust APIs from Laravel PHP or other Rust frameworks—use the `writing-laravel-rust-apps` skill to locate and read the exact Markdown docs for the installed `laravel-rust` version (`node .agents/skills/writing-laravel-rust-apps/scripts/docs-path.mjs`; it needs `rustc` on `PATH`).
- Check sibling files before adding new code and match the application's existing patterns. Organize by domain, keep a model's factory and policy in the same file as the model.
- Keep handlers lean and resource-oriented, using standard CRUD actions (`index`, `show`, `store`, `update`, `destroy`). When an operation doesn't fit those verbs, create a focused sub-resource handler module.
- Write expressive, direct, idiomatic Rust. Comment only a non-obvious *why*.
- Write HTTP feature tests (`app.get`, `app.post`, etc.) with subsystem fakes, and test jobs, listeners and scheduled logic directly. Do not test framework behavior itself.

## Skills

Load the relevant skill under `.agents/skills/` when working on these areas:

- `writing-laravel-rust-apps` — Version-matched framework docs, application structure, resource handlers, action functions, and Rust style.
- `database-and-models` — Models, typed queries, relationships, forward-only migrations, schema builder, and factories.
- `validation-and-input` — Typed request bodies (`Valid<T>`), query structs (`Query<T>`), authorization hooks, and custom rules.
- `auth-and-authorization` — Request authentication, `#[policy]` structs, and permission checks.
- `queues-and-workflows` — Queued jobs, durable workflows, events, listeners, and scheduled tasks.
- `testing-laravel-rust-apps` — Feature tests, database/factory/seeder setup, faking subsystems, and testing jobs and scheduled code directly.
- `upgrading-laravel-rust` — Upgrading `laravel-rust` and applying the bundled `docs/upgrade.md`.
