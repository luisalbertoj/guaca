use laravel::prelude::*;
use serde::Serialize;

use crate::actions::sync::{self, PushOp, PushResult};
use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct Push {
    #[serde(default)]
    #[validate(max_items(500))]
    pub ops: Vec<PushOp>,
}

#[derive(Debug, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct PushResponse {
    pub results: Vec<PushResult>,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(push): Valid<Push>,
) -> laravel::Result<Json<PushResponse>> {
    let results = sync::push(user.id, &push.ops).await?;

    Ok(Json(PushResponse { results }))
}
