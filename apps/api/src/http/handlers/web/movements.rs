use laravel::auth::Authenticated;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::validation::invalid;

use super::user_id;
use crate::actions::ledger::{self, NewMovement};
use crate::domain::money::{self, Money};
use crate::domain::sync::PushStatus;
use crate::models::User;

/// Movements listed on the page; the app keeps the full history.
const PAGE_SIZE: u32 = 100;

#[laravel::input]
#[validate(authenticated)]
pub struct MovementForm {
    #[validate(required, one_of("gasto", "ingreso").message("Elige si es un gasto o un ingreso"))]
    kind: String,
    #[validate(required.message("Elige una cuenta"), max_length(64))]
    account_id: String,
    #[validate(max_length(64))]
    category_id: Option<String>,
    #[validate(required.message("Escribe el monto"), max_length(32))]
    amount: String,
    #[validate(required.message("Elige la fecha"), date.message("Elige una fecha válida"))]
    occurred_on: String,
    #[validate(max_length(255))]
    description: Option<String>,
}

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    head::merge(Head::new().title("Movimientos"));
    let movements = ledger::movements(user_id(&user), PAGE_SIZE).await?;

    Ok(inertia::render(
        "Movimientos",
        props! { movements, today => ledger::today().to_string() },
    ))
}

pub async fn create(user: Authenticated<User>) -> laravel::Result<Page> {
    head::merge(Head::new().title("Nuevo movimiento"));
    let user_id = user_id(&user);

    Ok(inertia::render(
        "NuevoMovimiento",
        props! {
            accounts => ledger::accounts(user_id).await?,
            categories => ledger::categories(user_id).await?,
            today => ledger::today().to_string(),
        },
    ))
}

pub async fn store(user: Authenticated<User>, Valid(form): Valid<MovementForm>) -> laravel::Result<Redirect> {
    let user_id = user_id(&user);

    let Some(currency) = ledger::account_currency(user_id, &form.account_id).await? else {
        invalid!(account_id => "Elige una cuenta");
    };

    let category_id = form.category_id.filter(|id| !id.is_empty());
    let category_name = match &category_id {
        Some(id) => match ledger::category_name(user_id, id, &form.kind).await? {
            Some(name) => Some(name),
            None => invalid!(category_id => "Elige una categoría"),
        },
        None => None,
    };

    let amount = match money::parse_typed(&form.amount, &currency) {
        Ok(amount) if amount.0 > 0 => amount,
        Ok(_) => invalid!(amount => "Escribe un monto mayor que cero"),
        Err(error) => invalid!(amount => error.to_string()),
    };
    let signed = if form.kind == "gasto" { Money(-amount.0) } else { amount };

    let description = form
        .description
        .map(|text| text.trim().to_owned())
        .filter(|text| !text.is_empty())
        .or(category_name)
        .unwrap_or_else(|| if form.kind == "gasto" { "Gasto" } else { "Ingreso" }.to_owned());

    let status = ledger::record(
        user_id,
        NewMovement {
            account_id: form.account_id,
            category_id,
            amount_minor: signed,
            currency,
            occurred_on: form.occurred_on,
            description,
        },
    )
    .await?;

    if status != PushStatus::Applied {
        invalid!(amount => "No pudimos guardar el movimiento. Intenta de nuevo.");
    }

    inertia::flash("toast", "Movimiento guardado")?;

    Ok(Redirect::to("/movimientos"))
}
