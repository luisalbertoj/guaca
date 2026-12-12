use laravel::hash::Password;
use laravel::http::Created;
use laravel::prelude::*;
use laravel::validation::invalid;

use super::AuthResponse;
use crate::actions::users::{self, EMAIL_TAKEN};
use crate::models::{DeviceToken, Platform, User};

#[laravel::input]
#[validate(anyone)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct Registration {
    #[validate(required.message("Escribe tu nombre"), max_length(255))]
    pub name: String,
    #[transform(lowercase)]
    #[validate(
        bail,
        required.message("Escribe tu correo"),
        email.message("Escribe un correo válido"),
        max_length(255),
        unique(User::email).message("Ya existe una cuenta con ese correo"),
    )]
    pub email: String,
    #[validate(
        required.message("Escribe una contraseña"),
        min_length(8).message("La contraseña necesita al menos 8 caracteres"),
    )]
    #[cfg_attr(test, ts(type = "string"))]
    pub password: Password,
    #[validate(required.message("Falta el nombre del dispositivo"), max_length(255))]
    pub device_name: String,
    pub platform: Platform,
}

pub async fn store(Valid(input): Valid<Registration>) -> laravel::Result<Created<AuthResponse>> {
    let Some(user) = users::register(&input.name, &input.email, &input.password).await? else {
        invalid!(email => EMAIL_TAKEN);
    };

    let (device, token) = DeviceToken::issue(&user, &input.device_name, input.platform).await?;

    Ok(Created(AuthResponse::new(token, &user, &device)))
}
