use laravel::auth::Authenticated;
use laravel::inertia;
use laravel::prelude::*;

use super::user_id;
use crate::actions::devices;
use crate::models::User;

/// Signs one of the user's devices out. Another user's device is a `404`, as if it didn't exist.
pub async fn destroy(user: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    devices::revoke(user_id(&user), id).await?.then_some(()).or_abort(404)?;

    inertia::flash("toast", "Listo. Ese dispositivo dejó de sincronizar.")?;

    Ok(Redirect::to("/sesion"))
}
