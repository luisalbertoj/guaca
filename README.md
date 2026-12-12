# Guaca

Tu plata, a la vista y sin regaños.

App de finanzas personales offline-first: registra gastos, ingresos y traslados sin conexión, lleva presupuestos mensuales y sincroniza entre teléfono y web.

| Pieza | Tecnología | Dónde corre |
|---|---|---|
| App (iOS, Android, web) | Expo + Expo Router + TypeScript, SQLite local | Tiendas (EAS) y Cloudflare |
| API, colas, planificador | [Laravel Rust](https://github.com/laravel/rust-framework) (`laravel-rust`) + PostgreSQL | Laravel Cloud |

## Estado

Documentación lista; el código todavía no existe. El primer paso es el [hito 0 del plan](docs/plan.md#hito-0--esqueleto-desplegado).

## Documentación

- [Arquitectura](docs/arquitectura.md)
- [Plan de implementación](docs/plan.md)
- [Despliegue](docs/despliegue.md)
- [Línea de diseño](docs/linea-de-diseno.md) y [tokens](design/tokens.json)
- [Pantallas del MVP](docs/pantallas.md)
- [Decisiones](docs/decisiones.md)

Material de diseño en Claude:

- [Mockups de las seis pantallas](https://claude.ai/artifact/SANUcSPBFpEGsYSCpCG72x)
- [Sistema de diseño Guaca](https://claude.ai/artifact/XWrsgy1oXudda81oKBdyoa)
- [Documento original de arquitectura](https://claude.ai/artifact/XMJa37AK5GsfCqe54zQrfT)

## Estructura

```text
apps/mobile/          Expo (iOS, Android y web)
apps/api/             Laravel Rust; binario `guaca`
packages/contracts/   tipos TypeScript generados desde el backend
design/tokens.json    tokens de diseño
docs/                 documentación
```

## Requisitos de desarrollo

- Rust 1.99 o superior y el instalador de Laravel (`laravel new`, eligiendo Rust).
- Node LTS y la CLI de Expo (`npx expo`).
- PostgreSQL local.
- Para desplegar: cuenta de Laravel Cloud, cuenta de Cloudflare con `wrangler`.
