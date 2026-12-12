use laravel::auth::Authenticated;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};

use super::user_id;
use crate::actions::devices;
use crate::http::handlers::auth::DeviceSummary;
use crate::models::User;

/// The signed-in user and the devices that sync with their account. The browser holds a session,
/// not a device token, so no device is the current one here.
pub async fn show(user: Authenticated<User>) -> laravel::Result<Page> {
    head::merge(Head::new().title("Sesión"));

    let devices: Vec<DeviceSummary> = devices::active(user_id(&user))
        .await?
        .into_iter()
        .map(|device| DeviceSummary::new(device, None))
        .collect();

    Ok(inertia::render(
        "Sesion",
        props! {
            user => serde_json::json!({ "name": user.name, "email": user.email }),
            devices,
            // The page says «Usado hace 3 h»; counting from the server's clock keeps the server
            // render and the browser's identical.
            now => laravel::now().timestamp().to_string(),
        },
    ))
}
