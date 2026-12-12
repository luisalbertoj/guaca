# Guaca · API

API de Guaca en [Laravel for Rust](https://github.com/laravel/rust-framework) (`laravel-rust`, versión fijada en `Cargo.toml`). Binario `guaca`.

```shell
export DATABASE_URL=postgres://$USER@127.0.0.1/guaca   # si tu rol local no es postgres
cargo run -- migrate
cargo run                     # http://127.0.0.1:8000
curl http://127.0.0.1:8000/api/v1/health
cargo test
```

Instrucciones para agentes: [AGENTS.md](AGENTS.md). Despliegue: [docs/despliegue.md](../../docs/despliegue.md).
