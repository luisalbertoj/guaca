//! Offline-first synchronization rules, shared in spirit with the app's own sync engine.
//!
//! Pure Rust: no framework or database types, so the rules are tested on their own.

use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::domain::money::{Money, is_currency_code};

/// The most operations one push may carry.
pub const MAX_PUSH_OPS: usize = 500;

/// The most changes one pull page may return.
pub const MAX_PULL_LIMIT: u32 = 500;

/// The longest record id the server stores.
pub const MAX_ID_LENGTH: usize = 64;

/// A table the app synchronizes.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "snake_case")]
pub enum Entity {
    Accounts,
    Categories,
    Transactions,
    Transfers,
}

impl Entity {
    pub const ALL: [Entity; 4] = [
        Entity::Accounts,
        Entity::Categories,
        Entity::Transactions,
        Entity::Transfers,
    ];

    pub fn parse(name: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|entity| entity.table() == name)
    }

    /// The table that stores the entity, which is also its name on the wire.
    pub fn table(self) -> &'static str {
        match self {
            Entity::Accounts => "accounts",
            Entity::Categories => "categories",
            Entity::Transactions => "transactions",
            Entity::Transfers => "transfers",
        }
    }
}

/// What one pushed operation did.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "snake_case")]
pub enum PushStatus {
    /// The change is stored, or there was nothing left to change (a delete of a deleted row).
    Applied,
    /// The `op_id` was already processed; nothing was applied again.
    Duplicate,
    /// A newer write or a delete already won; the change was ignored.
    Stale,
    /// The operation is malformed; it is acknowledged so the client's outbox does not get stuck.
    Rejected,
}

impl PushStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            PushStatus::Applied => "applied",
            PushStatus::Duplicate => "duplicate",
            PushStatus::Stale => "stale",
            PushStatus::Rejected => "rejected",
        }
    }
}

/// The version bookkeeping of a stored row, as the conflict rule sees it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Stored<T> {
    pub version: i64,
    pub updated_at: T,
    pub deleted: bool,
}

/// The version bookkeeping of an incoming write.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Incoming<T> {
    Upsert { version: i64, updated_at: T },
    Delete { version: i64 },
}

/// What to do with an incoming write.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Decision {
    /// Store the incoming row as it is.
    Write,
    /// Keep the stored row as a tombstone with this version.
    Tombstone { version: i64 },
    /// A newer write or a delete already won.
    Stale,
    /// Nothing to change: the row is already deleted, or a delete names a row that never existed.
    Unchanged,
}

impl Decision {
    pub fn status(self) -> PushStatus {
        match self {
            Decision::Stale => PushStatus::Stale,
            Decision::Write | Decision::Tombstone { .. } | Decision::Unchanged => PushStatus::Applied,
        }
    }
}

/// Last write wins by `version`, then by `updated_at`; a delete wins over any edit.
///
/// A delete of a row the server never stored has nothing to keep as a tombstone (the delete
/// payload lacks the row's other columns), so it changes nothing.
pub fn resolve<T: Ord>(stored: Option<Stored<T>>, incoming: Incoming<T>) -> Decision {
    let Some(stored) = stored else {
        return match incoming {
            Incoming::Upsert { .. } => Decision::Write,
            Incoming::Delete { .. } => Decision::Unchanged,
        };
    };

    if stored.deleted {
        return match incoming {
            Incoming::Upsert { .. } => Decision::Stale,
            Incoming::Delete { .. } => Decision::Unchanged,
        };
    }

    match incoming {
        Incoming::Delete { version } => Decision::Tombstone {
            version: version.max(stored.version),
        },
        Incoming::Upsert { version, updated_at } => {
            let newer = version > stored.version || (version == stored.version && updated_at > stored.updated_at);

            if newer { Decision::Write } else { Decision::Stale }
        }
    }
}

/// A pushed operation's write, decoded and validated.
#[derive(Clone, Debug, PartialEq)]
pub enum Write {
    Upsert(Fields),
    Delete(Deletion),
}

impl Write {
    pub fn id(&self) -> &str {
        match self {
            Write::Upsert(fields) => fields.id(),
            Write::Delete(deletion) => &deletion.id,
        }
    }

    pub fn incoming(&self) -> Incoming<&str> {
        match self {
            Write::Upsert(fields) => Incoming::Upsert {
                version: fields.version(),
                updated_at: fields.updated_at(),
            },
            Write::Delete(deletion) => Incoming::Delete {
                version: deletion.version,
            },
        }
    }
}

/// The columns of a row, exactly as the app's outbox payloads carry them.
#[derive(Clone, Debug, PartialEq)]
pub enum Fields {
    Account(AccountFields),
    Category(CategoryFields),
    Transaction(TransactionFields),
    Transfer(TransferFields),
}

impl Fields {
    pub fn id(&self) -> &str {
        match self {
            Fields::Account(fields) => &fields.id,
            Fields::Category(fields) => &fields.id,
            Fields::Transaction(fields) => &fields.id,
            Fields::Transfer(fields) => &fields.id,
        }
    }

    pub fn version(&self) -> i64 {
        match self {
            Fields::Account(fields) => fields.version,
            Fields::Category(fields) => fields.version,
            Fields::Transaction(fields) => fields.version,
            Fields::Transfer(fields) => fields.version,
        }
    }

    pub fn updated_at(&self) -> &str {
        match self {
            Fields::Account(fields) => &fields.updated_at,
            Fields::Category(fields) => &fields.updated_at,
            Fields::Transaction(fields) => &fields.updated_at,
            Fields::Transfer(fields) => &fields.updated_at,
        }
    }
}

pub const ACCOUNT_TYPES: [&str; 4] = ["ahorros", "billetera", "efectivo", "credito"];
pub const CATEGORY_KINDS: [&str; 2] = ["gasto", "ingreso"];

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct AccountFields {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    #[cfg_attr(test, ts(type = "\"ahorros\" | \"billetera\" | \"efectivo\" | \"credito\""))]
    pub account_type: String,
    pub currency: String,
    #[cfg_attr(test, ts(type = "string"))]
    pub opening_balance_minor: Money,
    pub statement_day: Option<i32>,
    pub updated_at: String,
    #[cfg_attr(test, ts(type = "number"))]
    pub version: i64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct CategoryFields {
    pub id: String,
    pub name: String,
    #[cfg_attr(test, ts(type = "\"gasto\" | \"ingreso\""))]
    pub kind: String,
    pub parent_id: Option<String>,
    pub icon: String,
    pub color: String,
    pub updated_at: String,
    #[cfg_attr(test, ts(type = "number"))]
    pub version: i64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct TransactionFields {
    pub id: String,
    pub account_id: String,
    pub category_id: Option<String>,
    /// Signed: negative leaves the account, positive enters it.
    #[cfg_attr(test, ts(type = "string"))]
    pub amount_minor: Money,
    pub currency: String,
    pub occurred_on: String,
    pub description: String,
    pub note: Option<String>,
    pub transfer_id: Option<String>,
    pub updated_at: String,
    #[cfg_attr(test, ts(type = "number"))]
    pub version: i64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct TransferFields {
    pub id: String,
    pub from_transaction_id: String,
    pub to_transaction_id: String,
    pub updated_at: String,
    #[cfg_attr(test, ts(type = "number"))]
    pub version: i64,
}

/// The payload of a delete operation.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct Deletion {
    pub id: String,
    pub deleted_at: String,
    #[cfg_attr(test, ts(type = "number"))]
    pub version: i64,
}

/// A stored row as pull returns it: the payload's columns plus `deleted_at`.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[cfg_attr(test, ts(rename = "SyncRecord"))]
pub struct Record<F> {
    #[serde(flatten)]
    pub fields: F,
    pub deleted_at: Option<String>,
}

/// One changed row in a pull page, tagged with its entity.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(tag = "entity", content = "record", rename_all = "snake_case")]
pub enum Change {
    Accounts(Record<AccountFields>),
    Categories(Record<CategoryFields>),
    Transactions(Record<TransactionFields>),
    Transfers(Record<TransferFields>),
}

/// Why an operation was rejected.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Rejection(pub String);

impl Rejection {
    fn new(message: impl Into<String>) -> Self {
        Self(message.into())
    }
}

/// Decodes and validates a pushed operation. Fields the payload doesn't declare, such as a
/// `user_id`, are ignored.
pub fn decode(
    entity: Option<&str>,
    entity_id: Option<&str>,
    operation: Option<&str>,
    payload: &Value,
) -> Result<(Entity, Write), Rejection> {
    let entity = entity
        .and_then(Entity::parse)
        .ok_or_else(|| Rejection::new("unknown entity"))?;

    let write = match operation {
        Some("upsert") => Write::Upsert(decode_fields(entity, payload)?),
        Some("delete") => Write::Delete(decode_deletion(payload)?),
        _ => return Err(Rejection::new("unknown operation")),
    };

    if entity_id != Some(write.id()) {
        return Err(Rejection::new("entity_id does not match payload.id"));
    }

    Ok((entity, write))
}

fn decode_fields(entity: Entity, payload: &Value) -> Result<Fields, Rejection> {
    let fields = match entity {
        Entity::Accounts => Fields::Account(parse(payload)?),
        Entity::Categories => Fields::Category(parse(payload)?),
        Entity::Transactions => Fields::Transaction(parse(payload)?),
        Entity::Transfers => Fields::Transfer(parse(payload)?),
    };

    check_meta(fields.id(), fields.version(), Some(fields.updated_at()))?;

    match &fields {
        Fields::Account(account) => {
            check(ACCOUNT_TYPES.contains(&account.account_type.as_str()), "type")?;
            check(is_currency_code(&account.currency), "currency")?;
            check(
                account.statement_day.is_none_or(|day| (1..=31).contains(&day)),
                "statement_day",
            )?;
        }
        Fields::Category(category) => {
            check(CATEGORY_KINDS.contains(&category.kind.as_str()), "kind")?;
            check(category.parent_id.as_deref().is_none_or(is_record_id), "parent_id")?;
        }
        Fields::Transaction(transaction) => {
            check(is_record_id(&transaction.account_id), "account_id")?;
            check(
                transaction.category_id.as_deref().is_none_or(is_record_id),
                "category_id",
            )?;
            check(
                transaction.transfer_id.as_deref().is_none_or(is_record_id),
                "transfer_id",
            )?;
            check(is_currency_code(&transaction.currency), "currency")?;
            check(is_calendar_date(&transaction.occurred_on), "occurred_on")?;
        }
        Fields::Transfer(transfer) => {
            check(is_record_id(&transfer.from_transaction_id), "from_transaction_id")?;
            check(is_record_id(&transfer.to_transaction_id), "to_transaction_id")?;
        }
    }

    Ok(fields)
}

fn decode_deletion(payload: &Value) -> Result<Deletion, Rejection> {
    let deletion: Deletion = parse(payload)?;

    check_meta(&deletion.id, deletion.version, None)?;
    check(is_sync_timestamp(&deletion.deleted_at), "deleted_at")?;

    Ok(deletion)
}

fn parse<T: DeserializeOwned>(payload: &Value) -> Result<T, Rejection> {
    T::deserialize(payload).map_err(|error| Rejection::new(format!("invalid payload: {error}")))
}

fn check_meta(id: &str, version: i64, updated_at: Option<&str>) -> Result<(), Rejection> {
    check(is_record_id(id), "id")?;
    check(version >= 1, "version")?;
    check(updated_at.is_none_or(is_sync_timestamp), "updated_at")
}

fn check(valid: bool, field: &str) -> Result<(), Rejection> {
    if valid {
        Ok(())
    } else {
        Err(Rejection::new(format!("invalid payload: {field}")))
    }
}

/// Ids are client-generated (UUID v7, or the fixed ids of the default categories).
pub fn is_record_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= MAX_ID_LENGTH && id.bytes().all(|byte| byte.is_ascii_graphic())
}

/// A UTC instant as JavaScript's `toISOString` writes it: `2026-12-12T15:04:05.123Z`.
///
/// Every timestamp has this one shape, so comparing the strings compares the instants.
pub fn is_sync_timestamp(text: &str) -> bool {
    let bytes = text.as_bytes();
    if bytes.len() != 24 || !is_calendar_date(&text[..10]) {
        return false;
    }

    let shape_matches = bytes[10] == b'T'
        && bytes[13] == b':'
        && bytes[16] == b':'
        && bytes[19] == b'.'
        && bytes[23] == b'Z'
        && [11, 12, 14, 15, 17, 18, 20, 21, 22]
            .iter()
            .all(|&index| bytes[index].is_ascii_digit());

    shape_matches && number(&text[11..13]) < 24 && number(&text[14..16]) < 60 && number(&text[17..19]) < 60
}

/// A calendar date written `YYYY-MM-DD`.
pub fn is_calendar_date(text: &str) -> bool {
    let bytes = text.as_bytes();
    let shape_matches = bytes.len() == 10
        && bytes[4] == b'-'
        && bytes[7] == b'-'
        && [0, 1, 2, 3, 5, 6, 8, 9]
            .iter()
            .all(|&index| bytes[index].is_ascii_digit());
    if !shape_matches {
        return false;
    }

    let (year, month, day) = (number(&text[..4]), number(&text[5..7]), number(&text[8..10]));

    (1..=12).contains(&month) && day >= 1 && day <= days_in_month(year, month)
}

fn number(digits: &str) -> u32 {
    digits.parse().unwrap_or(u32::MAX)
}

fn days_in_month(year: u32, month: u32) -> u32 {
    match month {
        2 if year.is_multiple_of(4) && (!year.is_multiple_of(100) || year.is_multiple_of(400)) => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

/// Reads a pull cursor. A missing or empty cursor starts from the beginning.
pub fn parse_cursor(cursor: Option<&str>) -> Option<i64> {
    match cursor {
        None | Some("") => Some(0),
        Some(text) => text.parse().ok().filter(|seq: &i64| *seq >= 0),
    }
}

/// One page of changes, in `seq` order.
#[derive(Debug, PartialEq, Eq)]
pub struct Page<T> {
    pub items: Vec<T>,
    pub cursor: String,
    pub has_more: bool,
}

/// Cuts a page of at most `limit` changes from candidates sorted by `seq`, after `since`.
///
/// Callers fetch `limit + 1` candidates so `has_more` is known without counting.
pub fn page<T>(mut candidates: Vec<(i64, T)>, since: i64, limit: usize) -> Page<T> {
    let has_more = candidates.len() > limit;
    candidates.truncate(limit);

    let cursor = candidates.last().map_or(since, |(seq, _)| *seq).to_string();

    Page {
        items: candidates.into_iter().map(|(_, item)| item).collect(),
        cursor,
        has_more,
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    const EARLY: &str = "2026-12-01T10:00:00.000Z";
    const LATE: &str = "2026-12-01T10:00:00.001Z";

    fn live(version: i64, updated_at: &str) -> Option<Stored<&str>> {
        Some(Stored {
            version,
            updated_at,
            deleted: false,
        })
    }

    fn deleted(version: i64) -> Option<Stored<&'static str>> {
        Some(Stored {
            version,
            updated_at: EARLY,
            deleted: true,
        })
    }

    fn upsert(version: i64, updated_at: &str) -> Incoming<&str> {
        Incoming::Upsert { version, updated_at }
    }

    #[test]
    fn a_row_the_server_never_saw_is_written() {
        assert_eq!(resolve(None, upsert(1, EARLY)), Decision::Write);
    }

    #[test]
    fn a_delete_of_an_unknown_row_changes_nothing() {
        assert_eq!(
            resolve::<&str>(None, Incoming::Delete { version: 2 }),
            Decision::Unchanged
        );
    }

    #[test]
    fn a_higher_version_wins() {
        assert_eq!(resolve(live(2, LATE), upsert(3, EARLY)), Decision::Write);
    }

    #[test]
    fn a_lower_version_is_stale() {
        assert_eq!(resolve(live(3, EARLY), upsert(2, LATE)), Decision::Stale);
    }

    #[test]
    fn on_the_same_version_the_later_update_wins() {
        assert_eq!(resolve(live(2, EARLY), upsert(2, LATE)), Decision::Write);
        assert_eq!(resolve(live(2, LATE), upsert(2, EARLY)), Decision::Stale);
        assert_eq!(resolve(live(2, EARLY), upsert(2, EARLY)), Decision::Stale);
    }

    #[test]
    fn a_delete_wins_over_any_later_edit() {
        assert_eq!(resolve(deleted(2), upsert(9, LATE)), Decision::Stale);
    }

    #[test]
    fn a_delete_of_a_deleted_row_is_a_no_op() {
        assert_eq!(
            resolve(deleted(5), Incoming::Delete { version: 7 }),
            Decision::Unchanged
        );
    }

    #[test]
    fn a_delete_keeps_the_highest_version() {
        assert_eq!(
            resolve(live(5, LATE), Incoming::Delete { version: 2 }),
            Decision::Tombstone { version: 5 }
        );
        assert_eq!(
            resolve(live(2, LATE), Incoming::Delete { version: 4 }),
            Decision::Tombstone { version: 4 }
        );
    }

    #[test]
    fn decisions_map_to_push_statuses() {
        assert_eq!(Decision::Write.status(), PushStatus::Applied);
        assert_eq!(Decision::Tombstone { version: 1 }.status(), PushStatus::Applied);
        assert_eq!(Decision::Unchanged.status(), PushStatus::Applied);
        assert_eq!(Decision::Stale.status(), PushStatus::Stale);
    }

    fn account() -> Value {
        json!({
            "id": "0193b8a0-0000-7000-8000-000000000001",
            "name": "Ahorros",
            "type": "ahorros",
            "currency": "COP",
            "opening_balance_minor": "150000",
            "statement_day": null,
            "updated_at": EARLY,
            "version": 1,
            "user_id": 999
        })
    }

    #[test]
    fn decodes_an_account_upsert_and_ignores_extra_fields() {
        let (entity, write) = decode(
            Some("accounts"),
            Some("0193b8a0-0000-7000-8000-000000000001"),
            Some("upsert"),
            &account(),
        )
        .unwrap();

        assert_eq!(entity, Entity::Accounts);
        let Write::Upsert(Fields::Account(fields)) = write else {
            panic!("expected an account upsert")
        };
        assert_eq!(fields.opening_balance_minor, Money(150_000));
        assert_eq!(fields.account_type, "ahorros");
    }

    #[test]
    fn decodes_a_delete() {
        let payload = json!({ "id": "a", "deleted_at": LATE, "version": 3 });

        let (_, write) = decode(Some("transfers"), Some("a"), Some("delete"), &payload).unwrap();

        assert_eq!(
            write,
            Write::Delete(Deletion {
                id: "a".into(),
                deleted_at: LATE.into(),
                version: 3
            })
        );
    }

    #[test]
    fn rejects_malformed_operations() {
        let id = Some("0193b8a0-0000-7000-8000-000000000001");
        let mut float_money = account();
        float_money["opening_balance_minor"] = json!(1500.5);
        let mut bad_type = account();
        bad_type["type"] = json!("cripto");
        let mut bad_time = account();
        bad_time["updated_at"] = json!("2026-12-01T10:00:00Z");
        let mut zero_version = account();
        zero_version["version"] = json!(0);

        assert!(decode(Some("budgets"), id, Some("upsert"), &account()).is_err());
        assert!(decode(None, id, Some("upsert"), &account()).is_err());
        assert!(decode(Some("accounts"), id, Some("patch"), &account()).is_err());
        assert!(decode(Some("accounts"), Some("other"), Some("upsert"), &account()).is_err());
        assert!(decode(Some("accounts"), id, Some("upsert"), &float_money).is_err());
        assert!(decode(Some("accounts"), id, Some("upsert"), &bad_type).is_err());
        assert!(decode(Some("accounts"), id, Some("upsert"), &bad_time).is_err());
        assert!(decode(Some("accounts"), id, Some("upsert"), &zero_version).is_err());
        assert!(decode(Some("accounts"), id, Some("upsert"), &Value::Null).is_err());
    }

    #[test]
    fn sync_timestamps_have_one_exact_shape() {
        assert!(is_sync_timestamp("2026-12-12T15:04:05.123Z"));
        assert!(is_sync_timestamp("2024-02-29T23:59:59.999Z"));
        for text in [
            "2026-12-12T15:04:05Z",
            "2026-12-12T15:04:05.123+00:00",
            "2026-12-12 15:04:05.123Z",
            "2026-13-12T15:04:05.123Z",
            "2025-02-29T15:04:05.123Z",
            "2026-12-12T24:00:00.000Z",
            "2026-12-12T15:04:05.1234Z",
        ] {
            assert!(!is_sync_timestamp(text), "{text:?} should not be a sync timestamp");
        }
    }

    #[test]
    fn calendar_dates_are_checked() {
        assert!(is_calendar_date("2026-12-31"));
        assert!(!is_calendar_date("2026-04-31"));
        assert!(!is_calendar_date("2026-1-01"));
    }

    #[test]
    fn record_ids_are_short_printable_text() {
        assert!(is_record_id("0193b8a0-0000-7000-8000-000000000001"));
        assert!(!is_record_id(""));
        assert!(!is_record_id("has space"));
        assert!(!is_record_id(&"x".repeat(MAX_ID_LENGTH + 1)));
    }

    #[test]
    fn cursors_start_from_the_beginning_when_empty() {
        assert_eq!(parse_cursor(None), Some(0));
        assert_eq!(parse_cursor(Some("")), Some(0));
        assert_eq!(parse_cursor(Some("42")), Some(42));
        assert_eq!(parse_cursor(Some("-1")), None);
        assert_eq!(parse_cursor(Some("abc")), None);
    }

    #[test]
    fn a_page_reports_its_cursor_and_whether_more_follow() {
        let full = page(vec![(3, "a"), (5, "b"), (8, "c")], 0, 2);
        assert_eq!(
            full,
            Page {
                items: vec!["a", "b"],
                cursor: "5".into(),
                has_more: true
            }
        );

        let last = page(vec![(8, "c")], 5, 2);
        assert_eq!(
            last,
            Page {
                items: vec!["c"],
                cursor: "8".into(),
                has_more: false
            }
        );

        let empty = page(Vec::<(i64, &str)>::new(), 8, 2);
        assert_eq!(
            empty,
            Page {
                items: vec![],
                cursor: "8".into(),
                has_more: false
            }
        );
    }
}
