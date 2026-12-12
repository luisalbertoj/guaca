//! Creating a user, shared by the app's registration and the web's sign-up.

use laravel::db;
use laravel::hash::Password;
use laravel::model::create;

use crate::models::User;

/// What both sign-up forms say when the email already has an account.
pub const EMAIL_TAKEN: &str = "Ya existe una cuenta con ese correo";

/// Creates a user. Returns `None` when the email is already taken.
///
/// The forms check the email is unique first, but that check can lose a race with a simultaneous
/// registration; the unique index has the last word.
pub async fn register(name: &str, email: &str, password: &Password) -> laravel::Result<Option<User>> {
    let created = db::transaction(async |_| {
        create!(User {
            name: name,
            email: email,
            password: password,
        })
        .await
    })
    .await;

    match created {
        Err(error) if db::is_unique_violation(&error) => Ok(None),
        result => result.map(Some),
    }
}
