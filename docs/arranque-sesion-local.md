# Prompt de arranque para una sesión local

Para pegar en una sesión de Claude Code abierta en la carpeta del repositorio `guaca`, en una máquina con acceso a Cloudflare (`wrangler`) y a Laravel Cloud.

---

Vas a implementar y desplegar Guaca, una app de finanzas personales offline-first con Expo (iOS, Android y web) y Laravel Rust (el framework en Rust del equipo de Laravel, crate `laravel-rust`; no es Laravel PHP). El repositorio ya tiene toda la documentación y todavía nada de código.

**Antes de escribir código**, lee completos `CLAUDE.md`, `docs/plan.md`, `docs/arquitectura.md`, `docs/despliegue.md`, `docs/linea-de-diseno.md` y `docs/pantallas.md`. Las reglas duras de `CLAUDE.md` (dinero como entero, offline-first, versión exacta del framework, tokens de diseño) no se negocian.

**Tarea de esta sesión: el hito 0 de `docs/plan.md` completo y desplegado, y luego el hito 1.**

1. Comprueba las herramientas y dime en una línea qué tienes: `rustc --version` (hace falta 1.99 o más), `laravel --version`, `node --version`, `npx expo --version`, `wrangler whoami`, PostgreSQL local y cómo accedes a Laravel Cloud (panel web, CLI o API). Si falta algo, instálalo si es seguro; si requiere una cuenta o un pago, pídemelo.
2. Crea `apps/api` con `laravel new` eligiendo Rust. Fija la versión exacta de `laravel-rust` en `Cargo.toml`, activa el feature `sqs` y nombra el binario `guaca`. Quita el frontend Inertia/React del esqueleto si no rompe nada; si lo quitas, quita `npm` del build. Agrega `GET /api/v1/health` y CORS leído de `CORS_ALLOWED_ORIGINS`, con su prueba `#[laravel::test]`.
3. Crea `apps/mobile` con Expo Router y TypeScript, el script que genera el tema desde `design/tokens.json`, las tres fuentes, la barra de pestañas (Inicio, Movs., Plan, Cuentas) y una pantalla que muestra la versión que devuelve `/health` usando `EXPO_PUBLIC_API_URL`. Configura `web.output: "single"` y `public/_headers` con COOP/COEP.
4. Agrega los workflows de GitHub Actions: CI por carpeta y `web.yml` para publicar la web en Cloudflare.
5. Despliega siguiendo `docs/despliegue.md`:
   - Laravel Cloud: aplicación desde el repo, Postgres, colas administradas (estándar, no FIFO), Scheduler y bucket privado `extractos`. Antes de crear recursos que cobren, dime cuáles y cuánto cuestan, y espera mi visto bueno.
   - Cloudflare: Worker `guaca-web` con assets estáticos. Usa los subdominios `*.laravel.cloud` y `*.workers.dev` mientras no te dé un dominio.
   - Comprueba de verdad: `curl` a `/health` en producción, y la web publicada llamando a la API sin error de CORS y abriendo `expo-sqlite`.
6. Resuelve cada **[verificar]** de `docs/despliegue.md` que toques: déjalo como hecho comprobado o con su alternativa, y anota en `docs/decisiones.md` cualquier decisión que cambie la arquitectura (por ejemplo, si Laravel Cloud no acepta la app en `apps/api`).
7. Marca el hito 0 como cerrado en `docs/plan.md` con la fecha y sigue con el hito 1.

Forma de trabajo:

- Responde en español. Trabaja con autonomía y pregúntame solo lo irreversible, lo que cuesta plata o lo que necesita mis credenciales.
- Commits pequeños en ramas `feat/<tema>` y un PR por hito contra `main`. No hagas push directo a `main`.
- Nunca commitees secretos: van en el panel de Laravel Cloud, en los secretos de GitHub o en `.env` local.
- Si una guía de Laravel Rust contradice lo que recuerdas de Laravel PHP, manda la guía (`github.com/laravel/rust-framework`, carpeta `docs/`).
- Al terminar, dame: las URLs de producción, qué quedó verificado y cómo lo verificaste, qué quedó pendiente y cualquier costo mensual que hayas activado.
