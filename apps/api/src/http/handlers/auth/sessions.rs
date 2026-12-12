use laravel::hash::{self, Password};
use laravel::http::NoContent;
use laravel::prelude::*;

use super::{AuthResponse, ErrorMessage, WRONG_CREDENTIALS};
use crate::http::guards::current_device;
use crate::models::{DeviceToken, Platform, User};

#[laravel::input]
#[validate(anyone)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct Credentials {
    #[transform(lowercase)]
    #[validate(required.message("Escribe tu correo"), email.message("Escribe un correo válido"))]
    pub email: String,
    #[validate(required.message("Escribe tu contraseña"))]
    #[cfg_attr(test, ts(type = "string"))]
    pub password: Password,
    #[validate(required.message("Falta el nombre del dispositivo"), max_length(255))]
    pub device_name: String,
    pub platform: Platform,
}

/// Logs a device in. Wrong email and wrong password get the same answer.
pub async fn store(Valid(credentials): Valid<Credentials>) -> laravel::Result<Response> {
    let user = User::first_where(User::email.eq(&credentials.email)).await?;

    let Some(user) = verified(user, &credentials.password).await? else {
        let body = ErrorMessage {
            message: WRONG_CREDENTIALS.to_owned(),
        };
        return Ok((StatusCode::UNAUTHORIZED, Json(body)).into_response());
    };

    let (device, token) = DeviceToken::issue(&user, &credentials.device_name, credentials.platform).await?;

    Ok(Json(AuthResponse::new(token, &user, &device)).into_response())
}

/// Revokes the token that signed the request.
pub async fn destroy(request: Request) -> laravel::Result<NoContent> {
    if let Some(device) = current_device(&request).await? {
        device.delete().await?;
    }

    Ok(NoContent)
}

/// The user when the password matches. A missing account still pays for a hash, so a failed login
/// takes as long whether or not the email exists.
async fn verified(user: Option<User>, password: &Password) -> laravel::Result<Option<User>> {
    let Some(user) = user else {
        hash::make(password).await?;
        return Ok(None);
    };

    Ok(hash::check(password, &user.password).await.then_some(user))
}
