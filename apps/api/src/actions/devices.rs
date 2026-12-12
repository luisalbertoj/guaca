//! The user's signed-in devices, for the app's session screen and the web's session page.

use crate::models::DeviceToken;

/// The user's devices that can still sync, newest first.
pub async fn active(user_id: u64) -> laravel::Result<Vec<DeviceToken>> {
    Ok(DeviceToken::query()
        .filter(DeviceToken::user_id.eq(user_id))
        .order_by(DeviceToken::id.desc())
        .get()
        .await?
        .into_iter()
        .filter(|device| !device.is_expired())
        .collect())
}

/// Signs one of the user's devices out by deleting its token. Returns `false` when the user has no
/// device with that id, which callers answer as if it didn't exist.
pub async fn revoke(user_id: u64, device_id: u64) -> laravel::Result<bool> {
    let Some(device) = DeviceToken::query()
        .filter(DeviceToken::id.eq(device_id) & DeviceToken::user_id.eq(user_id))
        .first()
        .await?
    else {
        return Ok(false);
    };

    device.delete().await?;

    Ok(true)
}
