use laravel::config::cors::{Allowed, Cors};
use laravel::config::{self, Env};
use laravel::time::ToSpan;

/// Origins come from `CORS_ALLOWED_ORIGINS`, a comma-separated list. When it is unset or empty,
/// no other origin may call the API.
#[config::section]
fn cors(env: &Env) -> Cors {
    let origins: String = env.get("CORS_ALLOWED_ORIGINS").unwrap_or_default();

    Cors {
        paths: vec!["api/*".to_owned()],
        methods: Allowed::Any,
        origins: Allowed::only(allowed_origins(&origins)),
        origin_patterns: Vec::new(),
        headers: Allowed::Any,
        exposed_headers: Vec::new(),
        max_age: Some(600.seconds().into()),
        credentials: false,
    }
}

fn allowed_origins(list: &str) -> Vec<String> {
    list.split(',')
        .map(|origin| origin.trim().trim_end_matches('/'))
        .filter(|origin| !origin.is_empty())
        .map(str::to_owned)
        .collect()
}
