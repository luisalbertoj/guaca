use laravel::auth::RequestGuard;
use laravel::container::singleton;
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{DeviceToken, User};

/// Authenticates API requests by their `Authorization: Bearer` device token.
#[singleton]
pub struct ApiTokens;

impl RequestGuard for ApiTokens {
    type User = User;

    async fn user(&self, request: &Request) -> laravel::Result<Option<User>> {
        let Some(mut device) = current_device(request).await? else {
            return Ok(None);
        };

        let now = laravel::now();
        if device.needs_last_used_update(now.timestamp()) {
            update!(device { last_used_at: now }).await?;
        }

        User::find(device.user_id).await
    }
}

/// The live device whose token signed this request.
pub async fn current_device(request: &Request) -> laravel::Result<Option<DeviceToken>> {
    match request.bearer_token() {
        Some(token) => DeviceToken::find_by_token(token).await,
        None => Ok(None),
    }
}
