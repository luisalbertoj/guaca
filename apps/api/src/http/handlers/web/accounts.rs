use laravel::auth::Authenticated;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::validation::invalid;

use super::user_id;
use crate::actions::ledger;
use crate::domain::accounts;
use crate::domain::sync::PushStatus;
use crate::models::User;

/// What the person types; [`accounts::draft`] applies the app's rules to it.
#[laravel::input]
#[validate(authenticated)]
pub struct AccountForm {
    #[validate(max_length(255))]
    name: Option<String>,
    #[validate(required.message("Elige el tipo de cuenta"), max_length(32))]
    account_type: String,
    #[validate(max_length(32))]
    opening_balance: Option<String>,
    #[validate(max_length(8))]
    statement_day: Option<String>,
}

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    head::merge(Head::new().title("Cuentas"));
    let accounts = ledger::accounts(user_id(&user)).await?;

    Ok(inertia::render(
        "Cuentas",
        props! { net_worth => ledger::net_worth(&accounts), accounts },
    ))
}

pub async fn create() -> Page {
    head::merge(Head::new().title("Nueva cuenta"));
    inertia::render("NuevaCuenta", ())
}

pub async fn store(user: Authenticated<User>, Valid(form): Valid<AccountForm>) -> laravel::Result<Redirect> {
    let user_id = user_id(&user);
    let existing = ledger::account_names(user_id).await?;

    let draft = match accounts::draft(
        form.name.as_deref().unwrap_or_default(),
        &form.account_type,
        form.opening_balance.as_deref().unwrap_or_default(),
        form.statement_day.as_deref().unwrap_or_default(),
        &existing,
    ) {
        Ok(draft) => draft,
        Err(error) => invalid!(error.field => error.message),
    };

    if ledger::open_account(user_id, draft).await? != PushStatus::Applied {
        invalid!(name => "No pudimos guardar la cuenta. Intenta de nuevo.");
    }

    inertia::flash("toast", "Cuenta creada")?;

    Ok(Redirect::to("/cuentas"))
}
