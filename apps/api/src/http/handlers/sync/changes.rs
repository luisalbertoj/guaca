use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;

use crate::actions::sync;
use crate::domain::sync::{Change, parse_cursor};
use crate::models::User;

#[laravel::query]
pub struct PullQuery {
    pub since: Option<String>,
    #[default = 500]
    #[validate(min_value(1), max_value(500))]
    pub limit: u32,
}

#[derive(Debug, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct PullResponse {
    pub changes: Vec<Change>,
    /// Opaque: send it back as `since` to get the next page.
    pub cursor: String,
    pub has_more: bool,
}

pub async fn index(
    Authenticated(user): Authenticated<User>,
    Query(query): Query<PullQuery>,
) -> laravel::Result<Json<PullResponse>> {
    let Some(since) = parse_cursor(query.since.as_deref()) else {
        invalid!(since => "The cursor is not valid.");
    };

    let page = sync::pull(user.id, since, query.limit).await?;

    Ok(Json(PullResponse {
        changes: page.items,
        cursor: page.cursor,
        has_more: page.has_more,
    }))
}
