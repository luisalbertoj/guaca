use laravel::prelude::*;

use super::ProfileResponse;
use crate::http::guards::current_device;
use crate::models::User;

pub async fn show(
    Authenticated(user): Authenticated<User>,
    request: Request,
) -> laravel::Result<Json<ProfileResponse>> {
    let device = current_device(&request).await?.or_abort(401)?;

    Ok(Json(ProfileResponse {
        user: (&user).into(),
        device: (&device).into(),
    }))
}
