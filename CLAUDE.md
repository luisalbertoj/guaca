# CLAUDE.md

Guía para agentes que trabajan en Guaca. Lee esto completo antes de tocar código.

## Interacción

- **Responde siempre en español** (chat, resúmenes, descripciones de PR). Código, identificadores y mensajes de commit pueden ir en inglés.
- Actúa con autonomía: ante una ambigüedad, elige el default razonable, anótalo en la respuesta y sigue. Pregunta solo lo irreversible o lo que cuesta plata (crear recursos pagos, cambiar el plan de una plataforma).
- No inventes resultados. Si algo no se pudo comprobar, dilo.

## Qué es

App de finanzas personales offline-first. **Expo** (iOS, Android y web) + **Laravel Rust** (el framework en Rust del equipo de Laravel, crate `laravel-rust`; **no es Laravel PHP**: aquí no hay PHP).

Documentación (leer antes de diseñar o implementar):

| Documento | Para qué |
|---|---|
| [docs/arquitectura.md](docs/arquitectura.md) | Decisiones técnicas, modelo de datos, sincronización, seguridad |
| [docs/plan.md](docs/plan.md) | Hitos y criterios de aceptación: **el orden de trabajo** |
| [docs/despliegue.md](docs/despliegue.md) | Laravel Cloud (API) y Cloudflare (web), con lo que falta verificar |
| [docs/linea-de-diseno.md](docs/linea-de-diseno.md) | Línea de diseño «Guaca»: color, tipografía, voz, movimiento |
| [docs/pantallas.md](docs/pantallas.md) | Contenido de cada pantalla del MVP |
| [docs/decisiones.md](docs/decisiones.md) | Registro de decisiones |
| [design/tokens.json](design/tokens.json) | Tokens de diseño, fuente de verdad |

## Estructura

```text
apps/mobile/          Expo + Expo Router + TypeScript (también se exporta a web)
apps/api/             Laravel Rust; binario `guaca`
packages/contracts/   tipos TypeScript generados desde los structs de Rust
design/tokens.json
docs/
```

## Reglas duras

1. **Dinero**: enteros en la unidad menor de la moneda + código ISO 4217. `BIGINT` en Postgres, `i64` (tipo `Money`) en Rust, `string` en el JSON, tipo `Money` en TypeScript. **Nunca** `float`, `f64`, `double` ni `number` con decimales para montos.
2. **El saldo no se guarda**: saldo inicial + suma de movimientos. Lo gastado de un presupuesto tampoco.
3. **Offline-first**: la app escribe siempre en SQLite local y en la misma transacción anota la operación en `outbox`. Ninguna pantalla espera a la red para mostrar o guardar.
4. **IDs** UUID v7 generados en el cliente. Toda tabla sincronizable lleva `id`, `updated_at`, `deleted_at` (borrado lógico) y `version`.
5. **Multiusuario seguro**: toda consulta del backend se filtra por el usuario del token. Un `user_id` que venga en el cuerpo se ignora.
6. **Tokens**: el servidor guarda solo el hash SHA-256 del token. Nada de secretos en el repo: van en el panel de Laravel Cloud, en los secretos de GitHub o en `.env` local (ignorado).
7. **Laravel Rust está en beta**: versión exacta fijada en `Cargo.toml` (`=0.x.y`). La lógica de dominio (cálculos, parsers de extractos, reglas de sincronización) va en módulos de Rust puro sin tipos del framework, con pruebas propias.
8. **Handlers delgados**: validan con `#[derive(Validate)]` y delegan al módulo de dominio.
9. **Diseño**: ningún color, tamaño, radio ni sombra a mano: todo sale de `design/tokens.json` vía el tema generado. Gastos en `tinta`, ingresos con `limon`, excesos con `guayaba`; nunca solo color para distinguir estados.
10. **Textos de la app** en español neutro latinoamericano, de tú, sin signos de exclamación en errores (ver «Voz y contenido» en la línea de diseño).
11. **Cola de Laravel Cloud**: estándar, nunca FIFO (los workflows necesitan trabajos diferidos).

## Entorno de agentes (según la guía `development.md` de Laravel Rust)

- `apps/api/AGENTS.md` es la guía del backend; `apps/api/CLAUDE.md` la importa (`@AGENTS.md`). Léela antes de tocar `apps/api`.
- Las skills del framework viven en `apps/api/.agents/skills/` y se exponen a Claude Code con enlaces en `.claude/skills/`. Cárgalas según el área (modelos, validación, auth, colas, pruebas, actualización). La skill `inertia-frontend` cubre las páginas web de prueba renderizadas con Inertia + React (`apps/api/resources/`).
- Ruta de la shell: `rustc`, `cargo` y `laravel` deben estar en el `PATH` (en esta Mac, `rustup` de Homebrew deja los binarios en `/opt/homebrew/opt/rustup/bin` y el CLI de Laravel en `~/.laravel/bin`).
- `apps/api/.cargo/config.toml` usa la caché de build compartida de Laravel (`~/.cargo/build/laravel-rust`): los worktrees no recompilan las dependencias. Para limpiar, `cargo clean --workspace`, nunca `cargo clean` a secas.

- **Expo** (guía `docs.expo.dev/agents/claude`): `apps/mobile/AGENTS.md` es la guía de la app y `apps/mobile/CLAUDE.md` la importa. `.claude/settings.json` (raíz y `apps/mobile`) activa el plugin oficial `expo@claude-plugins-official` (skills de Expo y servidor MCP de Expo). Cada máquina lo instala una vez con `claude plugin install expo@claude-plugins-official` y entra a su cuenta de Expo con `/mcp`.
- Docs de Expo del SDK instalado en local: `cd apps/mobile && npx @expo/agent-cli docs:sync` (imprime las carpetas para buscar). Para cualquier API de Expo, lee la versión del SDK en `package.json` y esas docs; no confíes en lo que recuerdes.

## Documentación de las herramientas

- Laravel Rust: **primero las guías de la versión instalada**, que vienen dentro del crate: `node apps/api/.agents/skills/writing-laravel-rust-apps/scripts/docs-path.mjs` imprime la carpeta (requiere `rustc` en el `PATH`). Las de `https://github.com/laravel/rust-framework/tree/HEAD/docs` pueden ir por delante de la versión fijada. Ante la duda, la guía manda sobre lo que recuerdes de Laravel PHP: las APIs son distintas.
- Expo: documentación del SDK instalado (`npx expo --version`), sobre todo `expo-sqlite` en web.
- No adivines flags de CLI: usa `--help`.

## Flujo de trabajo

- Trabaja por hitos de [docs/plan.md](docs/plan.md), en orden. Al cerrar un hito, márcalo con la fecha.
- Un cambio en un **[verificar]** de `docs/despliegue.md` se resuelve en el mismo cambio: queda como hecho comprobado o con su alternativa.
- Una decisión que cambia la arquitectura se anota en `docs/decisiones.md` y se actualiza `docs/arquitectura.md`.
- Pruebas: `cargo test` en `apps/api` (con Postgres local); en `apps/mobile`, chequeo de tipos, lint y pruebas.
- Archivos temporales (capturas, logs, scripts de un uso) en `.agent-tmp/`, que está ignorada.
