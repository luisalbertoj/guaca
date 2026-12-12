use laravel::prelude::*;
use serde_json::{Value, json};

/// The deployed build, resolved by `build.rs` (commit SHA, or `dev` without one).
pub const VERSION: &str = env!("GUACA_VERSION");

pub async fn show() -> Json<Value> {
    Json(json!({ "status": "ok", "version": VERSION }))
}
