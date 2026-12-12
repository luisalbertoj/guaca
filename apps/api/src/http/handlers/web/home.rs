use laravel::auth::Authenticated;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};

use super::user_id;
use crate::actions::ledger;
use crate::models::User;

/// Movements shown under the summary.
const LATEST: u32 = 5;

#[laravel::auth::page(home)]
pub async fn show(user: Authenticated<User>) -> laravel::Result<Page> {
    head::merge(Head::new().title("Resumen"));
    let user_id = user_id(&user);
    let accounts = ledger::accounts(user_id).await?;

    Ok(inertia::render(
        "Inicio",
        props! {
            net_worth => ledger::net_worth(&accounts),
            spent_this_month => ledger::spent_this_month(user_id, ledger::today()).await?,
            latest => ledger::movements(user_id, LATEST).await?,
            today => ledger::today().to_string(),
        },
    ))
}
