use laravel::auth::Authenticated;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::validation::invalid;

use super::user_id;
use crate::actions::ledger::{self, NewMovement, NewTransfer};
use crate::domain::money::{self, Money};
use crate::domain::sync::PushStatus;
use crate::models::User;

/// Movements listed on the page; the app keeps the full history.
const PAGE_SIZE: u32 = 100;

#[laravel::input]
#[validate(authenticated)]
pub struct MovementForm {
    #[validate(
        required,
        one_of("gasto", "ingreso", "traslado").message("Elige si es un gasto, un ingreso o un traslado")
    )]
    kind: String,
    /// The account the money comes from, for a transfer.
    #[validate(required.message("Elige una cuenta"), max_length(64))]
    account_id: String,
    /// Where a transfer's money goes; other kinds ignore it.
    #[validate(max_length(64))]
    to_account_id: Option<String>,
    #[validate(max_length(64))]
    category_id: Option<String>,
    #[validate(required.message("Escribe el monto"), max_length(32))]
    amount: String,
    #[validate(required.message("Elige la fecha"), date.message("Elige una fecha válida"))]
    occurred_on: String,
    #[validate(max_length(255))]
    description: Option<String>,
    #[validate(max_length(1000))]
    note: Option<String>,
}

/// Trimmed text, or `None` when nothing is left.
fn filled(text: Option<String>) -> Option<String> {
    text.map(|text| text.trim().to_owned()).filter(|text| !text.is_empty())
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
    if form.kind == "traslado" {
        return store_transfer(user_id(&user), form).await;
    }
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

    let amount = positive_amount(&form.amount, &currency)?;
    let signed = if form.kind == "gasto" { Money(-amount.0) } else { amount };

    let description = filled(form.description)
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
            note: filled(form.note),
        },
    )
    .await?;

    if status != PushStatus::Applied {
        invalid!(amount => "No pudimos guardar el movimiento. Intenta de nuevo.");
    }

    inertia::flash("toast", "Movimiento guardado")?;

    Ok(Redirect::to("/movimientos"))
}

/// The app's rules for a transfer: two distinct accounts of the user, in one currency, and an
/// amount above zero.
async fn store_transfer(user_id: u64, form: MovementForm) -> laravel::Result<Redirect> {
    let accounts = ledger::accounts(user_id).await?;
    let find = |id: &str| accounts.iter().find(|account| account.id == id);

    let Some(from) = find(&form.account_id) else {
        invalid!(account_id => "Elige la cuenta de origen");
    };
    let Some(to) = form.to_account_id.as_deref().filter(|id| !id.is_empty()).and_then(find) else {
        invalid!(to_account_id => "Elige la cuenta de destino");
    };
    if from.id == to.id {
        invalid!(to_account_id => "Elige dos cuentas distintas");
    }
    if from.currency != to.currency {
        invalid!(to_account_id => format!("La cuenta {} está en {}", to.name, to.currency));
    }

    let amount = positive_amount(&form.amount, &from.currency)?;

    let stored = ledger::record_transfer(
        user_id,
        NewTransfer {
            from_account_id: from.id.clone(),
            to_account_id: to.id.clone(),
            amount_minor: amount,
            currency: from.currency.clone(),
            occurred_on: form.occurred_on,
            description: filled(form.description).unwrap_or_else(|| "Traslado".to_owned()),
            note: filled(form.note),
        },
    )
    .await?;

    if !stored {
        invalid!(amount => "No pudimos guardar el traslado. Intenta de nuevo.");
    }

    inertia::flash("toast", "Traslado guardado")?;

    Ok(Redirect::to("/movimientos"))
}

fn positive_amount(typed: &str, currency: &str) -> laravel::Result<Money> {
    match money::parse_typed(typed, currency) {
        Ok(amount) if amount.0 > 0 => Ok(amount),
        Ok(_) => invalid!(amount => "Escribe un monto mayor que cero"),
        Err(error) => invalid!(amount => error.to_string()),
    }
}
