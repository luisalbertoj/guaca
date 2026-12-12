use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};

use super::user_id;
use crate::actions::ledger;
use crate::models::User;

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    let accounts = ledger::accounts(user_id(&user)).await?;

    Ok(inertia::render(
        "Cuentas",
        props! { net_worth => ledger::net_worth(&accounts), accounts },
    ))
}
