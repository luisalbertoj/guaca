This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Guaca rules

Read the repository root `CLAUDE.md` and `docs/` (plan, architecture, design line, screens) first.

- Offline-first: screens read and write local SQLite (`expo-sqlite` + Drizzle); every write also appends to `outbox` in the same transaction. No screen waits for the network.
- Money is an integer in the minor unit plus an ISO 4217 code (`Money` type). Never a `number` with decimals for amounts; JSON carries amounts as strings.
- No hand-written colors, sizes, radii or shadows: use `src/ui/theme.ts`, generated from `design/tokens.json` by `npm run theme`. Never edit `theme.ts` by hand; CI runs `npm run theme:check`.
- UI copy is neutral Latin American Spanish, using «tú», with no exclamation marks in errors.
- Routes: `src/app/(tabs)/` holds Inicio (`index`), Movs. (`movimientos`), Plan (`presupuestos`) and Cuentas (`cuentas`).
- The API base URL comes from `EXPO_PUBLIC_API_URL` (baked in at build time); see `src/features/system/api.ts`.
- Session and sync (milestone 2): `src/features/session/` (login, token storage: `expo-secure-store` on iOS/Android, `localStorage` on web via `storage.web.ts`) and `src/features/sync/` (pure engine and conflict rule, `MotorSincronizacion` mounted once in `_layout.tsx`). Rows written by a pull never get outbox entries. `contract.ts` mirrors the API contract until it is reconciled with `packages/contracts`.
- Default categories have fixed ids (`categorias-iniciales.ts`); never change them.
- The mockup sample data (`src/db/seed.ts`) loads only in development with `EXPO_PUBLIC_SEED=1` (for example `EXPO_PUBLIC_SEED=1 npx expo start --web`). Without it a development build starts empty, so signing in never pushes sample data to a real account.

## Local database gotchas

- Open the database only through `<BaseLocal>` and `useDb()` (`src/db/BaseLocal.tsx`): one async open per app run, then Drizzle migrations. Never call `openDatabaseSync` at module load: on web the SQLite worker is not ready yet.
- The Drizzle expo driver is synchronous: `db.transaction(...)`, `.all()`, `.run()`. Every write goes through `src/db/repository.ts`, which records the `outbox` row in the same transaction.
- Schema change: edit `src/db/schema.ts`, then `npx drizzle-kit generate --name <change>`; commit the generated SQL and `migrations.js`.
- Tests that need real SQL use `openMemoryDatabase()` (`src/db/testing/memory-db.ts`): the same Drizzle expo driver over Node's `node:sqlite`, with the real migrations. Test-only; never import it from app code. The jest mock of `expo-crypto` returns zeros, so tests that generate several ids mock `getRandomValues` with `node:crypto`.
- Dev server on web: `/` is served by the Expo CLI without the COOP/COEP headers, so the database fails to open on a full load of `/`. Load another route (`/movimientos`) and navigate from there.
- Web ships as one bundle (`asyncRoutes: { web: false }` in `app.config.ts`). Per-route chunks, the SDK 58 default, made each tab blank on its first visit while its chunk downloaded.
- Import Phosphor icons one file each: `import { House } from 'phosphor-react-native/src/icons/House';` (types from `'phosphor-react-native'`). The package entry pulls every icon into the web bundle: about 1 MB of the 1.4 MB gzip before this rule. With it the whole web bundle is about 420 KB gzip, and per-route chunks would save only about 13 KB, so routes stay in one bundle.
- `patches/expo-sqlite+*.patch` (applied by `patch-package` on `postinstall`) reserves 8 MB of room on every OPFS handle when the database opens. WebKit (Safari, iPhone) asks the main thread for room the first time a sync access handle grows a file; the sync API spins the main thread, so without the patch the first write after a reload deadlocked for 15 s and failed («Sync operation timeout»). When upgrading expo-sqlite, check whether upstream fixed it before regenerating the patch.
- If Metro serves stale code after edits, restart with `npx expo start --web --clear`. Do not run it with `CI=1`: that disables file watching.

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run theme:check
npm run export:web   # web build; served with COOP/COEP from public/_headers
```

The web build needs cross-origin isolation for `expo-sqlite` (WebAssembly + SharedArrayBuffer): `metro.config.js` adds the headers in development and `public/_headers` in production (Cloudflare Workers static assets).
