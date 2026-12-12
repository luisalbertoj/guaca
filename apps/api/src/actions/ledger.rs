//! What the web pages read and write, always scoped to one user.
//!
//! Reads come from the synced tables, where a row's owner is part of its key. Balances are computed
//! (opening balance plus movements), never stored. The one write, recording a movement, goes
//! through [`super::sync::push`] like a phone's outbox would, so phones receive it on their next pull.

use laravel::db::{self, FromRow};
use laravel::time::{civil::Date, tz};
use serde::Serialize;
use serde_json::json;

use super::sync::{self, PushOp};
use crate::domain::accounts::{ACCOUNT_CURRENCY, AccountDraft};
use crate::domain::default_categories::DEFAULT_CATEGORIES;
use crate::domain::money::Money;
use crate::domain::sync::PushStatus;

/// Colombia keeps UTC-5 all year, so "today" for the month summary and the form's default date
/// needs no time zone database.
const LOCAL_OFFSET_HOURS: i8 = -5;

#[derive(Debug, Serialize)]
pub struct AccountBalance {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    pub account_type: String,
    pub currency: String,
    pub balance_minor: Money,
}

#[derive(Debug, Serialize)]
pub struct Movement {
    pub id: String,
    pub amount_minor: Money,
    pub currency: String,
    pub occurred_on: String,
    pub description: String,
    pub category: Option<String>,
    pub account: String,
    pub is_transfer: bool,
}

#[derive(Debug, Serialize, FromRow)]
pub struct CategoryOption {
    pub id: String,
    pub name: String,
    pub kind: String,
}

/// An amount in one currency, for totals that may span several.
#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct Total {
    pub currency: String,
    pub amount_minor: Money,
}

#[derive(FromRow)]
struct AccountRow {
    id: String,
    name: String,
    account_type: String,
    currency: String,
    balance_minor: i64,
}

#[derive(FromRow)]
struct MovementRow {
    id: String,
    amount_minor: i64,
    currency: String,
    occurred_on: String,
    description: String,
    transfer_id: Option<String>,
    category_name: Option<String>,
    account_name: String,
}

#[derive(FromRow)]
struct CurrencyRow {
    currency: String,
}

#[derive(FromRow)]
struct NameRow {
    name: String,
}

#[derive(FromRow)]
struct TotalRow {
    currency: String,
    amount_minor: i64,
}

/// The user's live accounts with their computed balances, by name.
pub async fn accounts(user_id: u64) -> laravel::Result<Vec<AccountBalance>> {
    let user_id = user_key(user_id);

    let rows = db::query!(
        "SELECT a.id, a.name, a.type AS account_type, a.currency,
                CAST(a.opening_balance_minor + COALESCE((
                    SELECT SUM(t.amount_minor) FROM transactions t
                    WHERE t.user_id = a.user_id AND t.account_id = a.id AND t.deleted_at IS NULL
                ), 0) AS BIGINT) AS balance_minor
         FROM accounts a
         WHERE a.user_id = {user_id} AND a.deleted_at IS NULL
         ORDER BY a.name, a.id"
    )
    .select_as::<AccountRow>()
    .await?;

    Ok(rows
        .into_iter()
        .map(|row| AccountBalance {
            id: row.id,
            name: row.name,
            account_type: row.account_type,
            currency: row.currency,
            balance_minor: Money(row.balance_minor),
        })
        .collect())
}

/// The user's latest live movements, newest first.
pub async fn movements(user_id: u64, limit: u32) -> laravel::Result<Vec<Movement>> {
    let user_id = user_key(user_id);
    let limit = i64::from(limit);

    let rows = db::query!(
        "SELECT t.id, t.amount_minor, t.currency, t.occurred_on, t.description, t.transfer_id,
                c.name AS category_name, a.name AS account_name
         FROM transactions t
         JOIN accounts a ON a.user_id = t.user_id AND a.id = t.account_id
         LEFT JOIN categories c ON c.user_id = t.user_id AND c.id = t.category_id AND c.deleted_at IS NULL
         WHERE t.user_id = {user_id} AND t.deleted_at IS NULL
         ORDER BY t.occurred_on DESC, t.updated_at DESC, t.id
         LIMIT {limit}"
    )
    .select_as::<MovementRow>()
    .await?;

    Ok(rows
        .into_iter()
        .map(|row| Movement {
            id: row.id,
            amount_minor: Money(row.amount_minor),
            currency: row.currency,
            occurred_on: row.occurred_on,
            description: row.description,
            category: row.category_name,
            account: row.account_name,
            is_transfer: row.transfer_id.is_some(),
        })
        .collect())
}

/// The user's live categories, for the movement form.
pub async fn categories(user_id: u64) -> laravel::Result<Vec<CategoryOption>> {
    let user_id = user_key(user_id);

    db::query!(
        "SELECT id, name, kind FROM categories
         WHERE user_id = {user_id} AND deleted_at IS NULL
         ORDER BY name, id"
    )
    .select_as::<CategoryOption>()
    .await
}

/// What the user spent from the first day of `today`'s month, per currency. Transfers between
/// the user's own accounts are not spending.
pub async fn spent_this_month(user_id: u64, today: Date) -> laravel::Result<Vec<Total>> {
    let user_id = user_key(user_id);
    let since = today.first_of_month().to_string();

    let rows = db::query!(
        "SELECT currency, CAST(-SUM(amount_minor) AS BIGINT) AS amount_minor
         FROM transactions
         WHERE user_id = {user_id} AND deleted_at IS NULL AND transfer_id IS NULL
           AND amount_minor < 0 AND occurred_on >= {since}
         GROUP BY currency
         ORDER BY currency"
    )
    .select_as::<TotalRow>()
    .await?;

    Ok(rows
        .into_iter()
        .map(|row| Total {
            currency: row.currency,
            amount_minor: Money(row.amount_minor),
        })
        .collect())
}

/// The sum of the balances per currency (the "patrimonio"), in currency order.
pub fn net_worth(accounts: &[AccountBalance]) -> Vec<Total> {
    let mut totals: Vec<Total> = Vec::new();

    for account in accounts {
        match totals.iter_mut().find(|total| total.currency == account.currency) {
            Some(total) => total.amount_minor = Money(total.amount_minor.0.saturating_add(account.balance_minor.0)),
            None => totals.push(Total {
                currency: account.currency.clone(),
                amount_minor: account.balance_minor,
            }),
        }
    }

    totals.sort_by(|a, b| a.currency.cmp(&b.currency));
    totals
}

/// Today's date in the user's local time.
pub fn today() -> Date {
    tz::offset(LOCAL_OFFSET_HOURS)
        .to_datetime(laravel::now().timestamp())
        .date()
}

/// The account's currency, when the account is the user's and is live.
pub async fn account_currency(user_id: u64, account_id: &str) -> laravel::Result<Option<String>> {
    let user_id = user_key(user_id);

    let row = db::query!(
        "SELECT currency FROM accounts WHERE user_id = {user_id} AND id = {account_id} AND deleted_at IS NULL"
    )
    .select_as::<CurrencyRow>()
    .await?;

    Ok(row.into_iter().next().map(|row| row.currency))
}

/// The category's name, when the category is the user's, is live and has this kind.
pub async fn category_name(user_id: u64, category_id: &str, kind: &str) -> laravel::Result<Option<String>> {
    let user_id = user_key(user_id);

    let row = db::query!(
        "SELECT name FROM categories
         WHERE user_id = {user_id} AND id = {category_id} AND kind = {kind} AND deleted_at IS NULL"
    )
    .select_as::<NameRow>()
    .await?;

    Ok(row.into_iter().next().map(|row| row.name))
}

/// A checked movement, ready to store. `amount_minor` is already signed.
pub struct NewMovement {
    pub account_id: String,
    pub category_id: Option<String>,
    pub amount_minor: Money,
    pub currency: String,
    pub occurred_on: String,
    pub description: String,
    pub note: Option<String>,
}

/// Money moved between two of the user's accounts in one currency. `amount_minor` is positive.
pub struct NewTransfer {
    pub from_account_id: String,
    pub to_account_id: String,
    pub amount_minor: Money,
    pub currency: String,
    pub occurred_on: String,
    pub description: String,
    pub note: Option<String>,
}

/// Stores a movement as one upsert through the sync push, with a fresh UUID v7.
///
/// Returns the push status. Anything but `Applied` means the movement was not stored.
pub async fn record(user_id: u64, movement: NewMovement) -> laravel::Result<PushStatus> {
    let id = laravel::str::uuid7().to_string();
    let op = upsert(
        "transactions",
        &id,
        json!({
            "account_id": movement.account_id,
            "category_id": movement.category_id,
            "amount_minor": movement.amount_minor,
            "currency": movement.currency,
            "occurred_on": movement.occurred_on,
            "description": movement.description,
            "note": movement.note,
            "transfer_id": null,
        }),
    );

    Ok(first_status(sync::push(user_id, std::slice::from_ref(&op)).await?))
}

/// Stores a transfer as the app does: the outgoing and incoming movements, linked by one
/// `transfer_id` and with no category, then the transfer row. All three or none.
pub async fn record_transfer(user_id: u64, transfer: NewTransfer) -> laravel::Result<bool> {
    let transfer_id = laravel::str::uuid7().to_string();
    let half = |account_id: &str, amount: Money| {
        let id = laravel::str::uuid7().to_string();
        let op = upsert(
            "transactions",
            &id,
            json!({
                "account_id": account_id,
                "category_id": null,
                "amount_minor": amount,
                "currency": transfer.currency,
                "occurred_on": transfer.occurred_on,
                "description": transfer.description,
                "note": transfer.note,
                "transfer_id": transfer_id,
            }),
        );
        (id, op)
    };
    let (out_id, out) = half(&transfer.from_account_id, Money(-transfer.amount_minor.0));
    let (in_id, inn) = half(&transfer.to_account_id, transfer.amount_minor);
    let link = upsert(
        "transfers",
        &transfer_id,
        json!({ "from_transaction_id": out_id, "to_transaction_id": in_id }),
    );

    push_all(user_id, &[out, inn, link]).await
}

/// Pushes `ops` all or nothing: unless the push applies every one, it rolls back and stores none.
///
/// Inside another transaction this is a savepoint, so the caller can tie it to its own writes.
pub async fn push_all(user_id: u64, ops: &[PushOp]) -> laravel::Result<bool> {
    let mut transaction = db::begin().await?;
    let results = transaction.scope(async |_| sync::push(user_id, ops).await).await?;

    if results.len() == ops.len() && results.iter().all(|result| result.status == PushStatus::Applied) {
        transaction.commit().await?;
        Ok(true)
    } else {
        transaction.rollback().await?;
        Ok(false)
    }
}

/// The names of the user's live accounts, for the repeated-name rule.
pub async fn account_names(user_id: u64) -> laravel::Result<Vec<String>> {
    Ok(accounts(user_id)
        .await?
        .into_iter()
        .map(|account| account.name)
        .collect())
}

/// Stores a checked account, in pesos, as one upsert through the sync push, with a fresh UUID v7.
///
/// Returns the push status. Anything but `Applied` means the account was not stored.
pub async fn open_account(user_id: u64, account: AccountDraft) -> laravel::Result<PushStatus> {
    let id = laravel::str::uuid7().to_string();
    let op = upsert(
        "accounts",
        &id,
        json!({
            "name": account.name,
            "type": account.account_type,
            "currency": ACCOUNT_CURRENCY,
            "opening_balance_minor": account.opening_balance_minor,
            "statement_day": account.statement_day,
        }),
    );

    Ok(first_status(sync::push(user_id, std::slice::from_ref(&op)).await?))
}

/// Gives a new user the app's default categories, with their fixed ids, in one push.
///
/// Returns whether they were stored; if one is rejected, none is.
pub async fn seed_default_categories(user_id: u64) -> laravel::Result<bool> {
    let ops: Vec<PushOp> = DEFAULT_CATEGORIES
        .iter()
        .map(|category| {
            upsert(
                "categories",
                category.id,
                json!({
                    "name": category.name,
                    "kind": category.kind,
                    "parent_id": null,
                    "icon": category.icon,
                    "color": category.color,
                }),
            )
        })
        .collect();

    push_all(user_id, &ops).await
}

/// A first-version upsert of `entity`, as a phone's outbox would send it.
fn upsert(entity: &str, id: &str, mut payload: serde_json::Value) -> PushOp {
    let updated_at = laravel::now()
        .timestamp()
        .strftime("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();
    payload["id"] = json!(id);
    payload["updated_at"] = json!(updated_at);
    payload["version"] = json!(1);

    PushOp {
        op_id: laravel::str::uuid7().to_string(),
        entity: Some(entity.to_owned()),
        entity_id: Some(id.to_owned()),
        operation: Some("upsert".to_owned()),
        payload,
    }
}

fn first_status(results: Vec<sync::PushResult>) -> PushStatus {
    results
        .into_iter()
        .next()
        .map_or(PushStatus::Rejected, |result| result.status)
}

fn user_key(user_id: u64) -> i64 {
    i64::try_from(user_id).expect("user ids fit in a BIGINT")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn account(currency: &str, balance: i64) -> AccountBalance {
        AccountBalance {
            id: format!("{currency}-{balance}"),
            name: "Cuenta".to_owned(),
            account_type: "ahorros".to_owned(),
            currency: currency.to_owned(),
            balance_minor: Money(balance),
        }
    }

    #[test]
    fn net_worth_adds_balances_per_currency() {
        let totals = net_worth(&[account("USD", 500), account("COP", 1_000), account("COP", -300)]);

        assert_eq!(
            totals,
            vec![
                Total {
                    currency: "COP".to_owned(),
                    amount_minor: Money(700),
                },
                Total {
                    currency: "USD".to_owned(),
                    amount_minor: Money(500),
                },
            ]
        );
    }

    #[test]
    fn net_worth_of_no_accounts_is_empty() {
        assert!(net_worth(&[]).is_empty());
    }
}
