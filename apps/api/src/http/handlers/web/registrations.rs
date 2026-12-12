use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page};
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::actions::ledger;
use crate::actions::users::{self, EMAIL_TAKEN};
use crate::models::User;

/// The same rules as the app's registration (`POST /api/v1/auth/register`), without the device.
#[laravel::input]
#[validate(anyone)]
pub struct SignUp {
    #[validate(required.message("Escribe tu nombre"), max_length(255))]
    name: String,
    #[transform(lowercase)]
    #[validate(
        bail,
        required.message("Escribe tu correo"),
        email.message("Escribe un correo válido"),
        max_length(255),
        unique(User::email).message("Ya existe una cuenta con ese correo"),
    )]
    email: String,
    #[validate(
        required.message("Escribe una contraseña"),
        min_length(8).message("La contraseña necesita al menos 8 caracteres"),
    )]
    password: Password,
}

pub async fn create() -> Page {
    head::merge(Head::new().title("Crear cuenta"));
    inertia::render("Registro", ())
}

/// Creates the user with the app's default categories, signs them in and asks for a first account,
/// since a movement needs one.
pub async fn store(auth: Auth<User>, Valid(form): Valid<SignUp>) -> laravel::Result<Redirect> {
    let Some(user) = users::register(form.name.trim(), &form.email, &form.password).await? else {
        invalid!(email => EMAIL_TAKEN);
    };

    ledger::seed_default_categories(user.id).await?;
    auth.login(&user).await?;
    inertia::flash("toast", "Tu cuenta está lista. Ahora crea la primera cuenta de dinero.")?;

    Ok(Redirect::to("/cuentas/nueva"))
}
