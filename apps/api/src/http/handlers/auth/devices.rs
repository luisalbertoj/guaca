use laravel::http::NoContent;
use laravel::prelude::*;

use super::{DeviceSummary, DevicesResponse};
use crate::actions::devices;
use crate::http::guards::current_device;
use crate::models::User;

pub async fn index(
    Authenticated(user): Authenticated<User>,
    request: Request,
) -> laravel::Result<Json<DevicesResponse>> {
    let current = current_device(&request).await?.map(|device| device.id);

    let devices = devices::active(user.id)
        .await?
        .into_iter()
        .map(|device| DeviceSummary::new(device, current))
        .collect();

    Ok(Json(DevicesResponse { devices }))
}

/// Revokes one of the user's devices. Another user's device is a `404`, as if it didn't exist.
pub async fn destroy(Authenticated(user): Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<NoContent> {
    devices::revoke(user.id, id).await?.then_some(()).or_abort(404)?;

    Ok(NoContent)
}
