use laravel::http::NoContent;
use laravel::prelude::*;

use super::{DeviceSummary, DevicesResponse};
use crate::http::guards::current_device;
use crate::models::{DeviceToken, User};

pub async fn index(
    Authenticated(user): Authenticated<User>,
    request: Request,
) -> laravel::Result<Json<DevicesResponse>> {
    let current = current_device(&request).await?.map(|device| device.id);

    let devices = DeviceToken::query()
        .filter(DeviceToken::user_id.eq(user.id))
        .order_by(DeviceToken::id.desc())
        .get()
        .await?
        .into_iter()
        .filter(|device| !device.is_expired())
        .map(|device| DeviceSummary {
            current: Some(device.id) == current,
            id: device.id,
            name: device.name,
            platform: device.platform,
            last_used_at: device.last_used_at,
            created_at: device.created_at,
        })
        .collect();

    Ok(Json(DevicesResponse { devices }))
}

/// Revokes one of the user's devices. Another user's device is a `404`, as if it didn't exist.
pub async fn destroy(Authenticated(user): Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<NoContent> {
    let device = DeviceToken::query()
        .filter(DeviceToken::id.eq(id) & DeviceToken::user_id.eq(user.id))
        .first()
        .await?
        .or_abort(404)?;

    device.delete().await?;

    Ok(NoContent)
}
