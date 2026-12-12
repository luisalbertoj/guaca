use laravel::auth::Authenticated;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};

use super::user_id;
use crate::actions::ledger;
use crate::models::User;

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    head::merge(Head::new().title("Cuentas"));
    let accounts = ledger::accounts(user_id(&user)).await?;

    Ok(inertia::render(
        "Cuentas",
        props! { net_worth => ledger::net_worth(&accounts), accounts },
    ))
}
