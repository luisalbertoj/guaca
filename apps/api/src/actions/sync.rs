//! Storing pushed operations and paging changes back out, scoped to one user.
//!
//! The rules live in [`crate::domain::sync`]; this module only reads and writes the database.

use laravel::db::{self, col, values};
use serde::Serialize;
use serde_json::Value;

use crate::domain::money::Money;
use crate::domain::sync::{
    self, AccountFields, CategoryFields, Change, Decision, Deletion, Entity, Fields, Page, PushStatus, Record,
    Rejection, Stored, TransactionFields, TransferFields, Write,
};

/// One operation from the client's outbox. Only `op_id` is required here: anything else that is
/// wrong rejects this operation alone, so one bad row never blocks the rest of the outbox.
#[laravel::input]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct PushOp {
    #[validate(required, max_length(64))]
    pub op_id: String,
    #[cfg_attr(test, ts(type = "Entity"))]
    pub entity: Option<String>,
    #[cfg_attr(test, ts(type = "string"))]
    pub entity_id: Option<String>,
    #[cfg_attr(test, ts(type = "\"upsert\" | \"delete\""))]
    pub operation: Option<String>,
    #[serde(default)]
    #[cfg_attr(
        test,
        ts(type = "AccountFields | CategoryFields | TransactionFields | TransferFields | Deletion")
    )]
    pub payload: Value,
}

#[derive(Debug, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct PushResult {
    pub op_id: String,
    pub status: PushStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(test, ts(optional))]
    pub error: Option<String>,
}

/// Applies each operation in order, recording its `op_id` in the same transaction.
///
/// Holding the exclusive side of a per-user lock for the whole push means a user's `seq` values
/// commit in order, and a pull (which holds the shared side) never sees a push half-way.
pub async fn push(user_id: u64, ops: &[PushOp]) -> laravel::Result<Vec<PushResult>> {
    let user_id = user_key(user_id);

    db::transaction(async |_| {
        db::query!("SELECT pg_advisory_xact_lock({user_id})")
            .select_one()
            .await?;

        let mut results = Vec::with_capacity(ops.len());
        for op in ops {
            results.push(apply(user_id, op).await?);
        }

        Ok(results)
    })
    .await
}

/// The user's changes after `since`, at most `limit` of them, in `seq` order.
///
/// The four tables are read in separate statements, so the reads hold the shared side of the
/// user's push lock: no push of the same user can commit between them. Without it, a push that
/// commits after `accounts` was read but before `transfers` moves the cursor past an account row
/// that is never delivered.
pub async fn pull(user_id: u64, since: i64, limit: u32) -> laravel::Result<Page<Change>> {
    let user_id = user_key(user_id);

    db::transaction(async |_| {
        db::query!("SELECT pg_advisory_xact_lock_shared({user_id})")
            .select_one()
            .await?;
        read_changes(user_id, since, limit).await
    })
    .await
}

async fn read_changes(user_id: i64, since: i64, limit: u32) -> laravel::Result<Page<Change>> {
    let take = i64::from(limit) + 1;

    let mut candidates: Vec<(i64, Change)> = Vec::new();

    let accounts = db::query!(
        "SELECT seq, id, name, type AS account_type, currency, opening_balance_minor, statement_day, updated_at,
                deleted_at, version
         FROM accounts WHERE user_id = {user_id} AND seq > {since} ORDER BY seq LIMIT {take}"
    )
    .select_as::<AccountRow>()
    .await?;
    candidates.extend(accounts.into_iter().map(AccountRow::into_change));

    let categories = db::query!(
        "SELECT seq, id, name, kind, parent_id, icon, color, updated_at, deleted_at, version
         FROM categories WHERE user_id = {user_id} AND seq > {since} ORDER BY seq LIMIT {take}"
    )
    .select_as::<CategoryRow>()
    .await?;
    candidates.extend(categories.into_iter().map(CategoryRow::into_change));

    let transactions = db::query!(
        "SELECT seq, id, account_id, category_id, amount_minor, currency, occurred_on, description, note,
                transfer_id, updated_at, deleted_at, version
         FROM transactions WHERE user_id = {user_id} AND seq > {since} ORDER BY seq LIMIT {take}"
    )
    .select_as::<TransactionRow>()
    .await?;
    candidates.extend(transactions.into_iter().map(TransactionRow::into_change));

    let transfers = db::query!(
        "SELECT seq, id, from_transaction_id, to_transaction_id, updated_at, deleted_at, version
         FROM transfers WHERE user_id = {user_id} AND seq > {since} ORDER BY seq LIMIT {take}"
    )
    .select_as::<TransferRow>()
    .await?;
    candidates.extend(transfers.into_iter().map(TransferRow::into_change));

    candidates.sort_by_key(|(seq, _)| *seq);

    Ok(sync::page(candidates, since, limit as usize))
}

fn user_key(user_id: u64) -> i64 {
    i64::try_from(user_id).expect("user ids fit in a BIGINT")
}

async fn apply(user_id: i64, op: &PushOp) -> laravel::Result<PushResult> {
    let op_id = &op.op_id;

    let seen = db::query!("SELECT 1 AS seen FROM sync_operations WHERE user_id = {user_id} AND op_id = {op_id}")
        .select_one()
        .await?
        .is_some();
    if seen {
        return Ok(PushResult {
            op_id: op_id.clone(),
            status: PushStatus::Duplicate,
            error: None,
        });
    }

    let (status, error) = match sync::decode(
        op.entity.as_deref(),
        op.entity_id.as_deref(),
        op.operation.as_deref(),
        &op.payload,
    ) {
        Err(Rejection(message)) => (PushStatus::Rejected, Some(message)),
        Ok((entity, write)) => store(user_id, entity, &write).await?,
    };

    let status_name = status.as_str();
    let created_at = laravel::now().timestamp();
    db::query!(
        "INSERT INTO sync_operations (user_id, op_id, status, error, created_at)
         VALUES ({user_id}, {op_id}, {status_name}, {error}, {created_at})"
    )
    .insert()
    .await?;

    Ok(PushResult {
        op_id: op_id.clone(),
        status,
        error,
    })
}

/// Writes one decoded operation inside a savepoint. A value the database refuses (a NUL byte in a
/// text, for example) rejects just this operation; a lost connection fails the whole push.
async fn store(user_id: i64, entity: Entity, write: &Write) -> laravel::Result<(PushStatus, Option<String>)> {
    match db::transaction(async |_| write_row(user_id, entity, write).await).await {
        Ok(status) => Ok((status, None)),
        Err(error) if db::is_lost_connection(&error) => Err(error),
        Err(error) => {
            tracing::warn!(%error, entity = entity.table(), "sync operation refused by the database");
            Ok((
                PushStatus::Rejected,
                Some("the server could not store this record".to_owned()),
            ))
        }
    }
}

#[derive(db::FromRow)]
struct StoredRow {
    version: i64,
    updated_at: String,
    deleted_at: Option<String>,
}

async fn write_row(user_id: i64, entity: Entity, write: &Write) -> laravel::Result<PushStatus> {
    let row = db::table(entity.table())
        .select(["version", "updated_at", "deleted_at"])
        .filter(col("user_id").eq(user_id) & col("id").eq(write.id()))
        .lock_for_update()
        .first::<StoredRow>()
        .await?;

    let stored = row.as_ref().map(|row| Stored {
        version: row.version,
        updated_at: row.updated_at.as_str(),
        deleted: row.deleted_at.is_some(),
    });
    let decision = sync::resolve(stored, write.incoming());

    match (decision, write) {
        (Decision::Write, Write::Upsert(fields)) => upsert(user_id, fields).await?,
        (Decision::Tombstone { version }, Write::Delete(deletion)) => {
            tombstone(user_id, entity, deletion, version).await?;
        }
        _ => {}
    }

    Ok(decision.status())
}

async fn tombstone(user_id: i64, entity: Entity, deletion: &Deletion, version: i64) -> laravel::Result<()> {
    db::table(entity.table())
        .filter(col("user_id").eq(user_id) & col("id").eq(&deletion.id))
        .update(values! {
            deleted_at: &deletion.deleted_at,
            version: version,
            seq: db::raw!("nextval('sync_seq')"),
        })
        .await?;

    Ok(())
}

async fn upsert(user_id: i64, fields: &Fields) -> laravel::Result<()> {
    match fields {
        Fields::Account(account) => {
            let opening_balance_minor = account.opening_balance_minor.0;
            db::query!(
                r#"INSERT INTO accounts (user_id, id, name, "type", currency, opening_balance_minor, statement_day,
                                         updated_at, version)
                   VALUES ({user_id}, {account.id}, {account.name}, {account.account_type}, {account.currency},
                           {opening_balance_minor}, {account.statement_day}, {account.updated_at}, {account.version})
                   ON CONFLICT (user_id, id) DO UPDATE SET
                       name = EXCLUDED.name, "type" = EXCLUDED."type", currency = EXCLUDED.currency,
                       opening_balance_minor = EXCLUDED.opening_balance_minor,
                       statement_day = EXCLUDED.statement_day, updated_at = EXCLUDED.updated_at,
                       version = EXCLUDED.version, seq = nextval('sync_seq')"#
            )
            .insert()
            .await?;
        }
        Fields::Category(category) => {
            db::query!(
                "INSERT INTO categories (user_id, id, name, kind, parent_id, icon, color, updated_at, version)
                 VALUES ({user_id}, {category.id}, {category.name}, {category.kind}, {category.parent_id},
                         {category.icon}, {category.color}, {category.updated_at}, {category.version})
                 ON CONFLICT (user_id, id) DO UPDATE SET
                     name = EXCLUDED.name, kind = EXCLUDED.kind, parent_id = EXCLUDED.parent_id,
                     icon = EXCLUDED.icon, color = EXCLUDED.color, updated_at = EXCLUDED.updated_at,
                     version = EXCLUDED.version, seq = nextval('sync_seq')"
            )
            .insert()
            .await?;
        }
        Fields::Transaction(transaction) => {
            let amount_minor = transaction.amount_minor.0;
            db::query!(
                "INSERT INTO transactions (user_id, id, account_id, category_id, amount_minor, currency, occurred_on,
                                           description, note, transfer_id, updated_at, version)
                 VALUES ({user_id}, {transaction.id}, {transaction.account_id}, {transaction.category_id},
                         {amount_minor}, {transaction.currency}, {transaction.occurred_on},
                         {transaction.description}, {transaction.note}, {transaction.transfer_id},
                         {transaction.updated_at}, {transaction.version})
                 ON CONFLICT (user_id, id) DO UPDATE SET
                     account_id = EXCLUDED.account_id, category_id = EXCLUDED.category_id,
                     amount_minor = EXCLUDED.amount_minor, currency = EXCLUDED.currency,
                     occurred_on = EXCLUDED.occurred_on, description = EXCLUDED.description,
                     note = EXCLUDED.note, transfer_id = EXCLUDED.transfer_id,
                     updated_at = EXCLUDED.updated_at, version = EXCLUDED.version, seq = nextval('sync_seq')"
            )
            .insert()
            .await?;
        }
        Fields::Transfer(transfer) => {
            db::query!(
                "INSERT INTO transfers (user_id, id, from_transaction_id, to_transaction_id, updated_at, version)
                 VALUES ({user_id}, {transfer.id}, {transfer.from_transaction_id}, {transfer.to_transaction_id},
                         {transfer.updated_at}, {transfer.version})
                 ON CONFLICT (user_id, id) DO UPDATE SET
                     from_transaction_id = EXCLUDED.from_transaction_id,
                     to_transaction_id = EXCLUDED.to_transaction_id, updated_at = EXCLUDED.updated_at,
                     version = EXCLUDED.version, seq = nextval('sync_seq')"
            )
            .insert()
            .await?;
        }
    }

    Ok(())
}

#[derive(db::FromRow)]
struct AccountRow {
    seq: i64,
    id: String,
    name: String,
    account_type: String,
    currency: String,
    opening_balance_minor: i64,
    statement_day: Option<i32>,
    updated_at: String,
    deleted_at: Option<String>,
    version: i64,
}

impl AccountRow {
    fn into_change(self) -> (i64, Change) {
        let fields = AccountFields {
            id: self.id,
            name: self.name,
            account_type: self.account_type,
            currency: self.currency,
            opening_balance_minor: Money(self.opening_balance_minor),
            statement_day: self.statement_day,
            updated_at: self.updated_at,
            version: self.version,
        };

        (
            self.seq,
            Change::Accounts(Record {
                fields,
                deleted_at: self.deleted_at,
            }),
        )
    }
}

#[derive(db::FromRow)]
struct CategoryRow {
    seq: i64,
    id: String,
    name: String,
    kind: String,
    parent_id: Option<String>,
    icon: String,
    color: String,
    updated_at: String,
    deleted_at: Option<String>,
    version: i64,
}

impl CategoryRow {
    fn into_change(self) -> (i64, Change) {
        let fields = CategoryFields {
            id: self.id,
            name: self.name,
            kind: self.kind,
            parent_id: self.parent_id,
            icon: self.icon,
            color: self.color,
            updated_at: self.updated_at,
            version: self.version,
        };

        (
            self.seq,
            Change::Categories(Record {
                fields,
                deleted_at: self.deleted_at,
            }),
        )
    }
}

#[derive(db::FromRow)]
struct TransactionRow {
    seq: i64,
    id: String,
    account_id: String,
    category_id: Option<String>,
    amount_minor: i64,
    currency: String,
    occurred_on: String,
    description: String,
    note: Option<String>,
    transfer_id: Option<String>,
    updated_at: String,
    deleted_at: Option<String>,
    version: i64,
}

impl TransactionRow {
    fn into_change(self) -> (i64, Change) {
        let fields = TransactionFields {
            id: self.id,
            account_id: self.account_id,
            category_id: self.category_id,
            amount_minor: Money(self.amount_minor),
            currency: self.currency,
            occurred_on: self.occurred_on,
            description: self.description,
            note: self.note,
            transfer_id: self.transfer_id,
            updated_at: self.updated_at,
            version: self.version,
        };

        (
            self.seq,
            Change::Transactions(Record {
                fields,
                deleted_at: self.deleted_at,
            }),
        )
    }
}

#[derive(db::FromRow)]
struct TransferRow {
    seq: i64,
    id: String,
    from_transaction_id: String,
    to_transaction_id: String,
    updated_at: String,
    deleted_at: Option<String>,
    version: i64,
}

impl TransferRow {
    fn into_change(self) -> (i64, Change) {
        let fields = TransferFields {
            id: self.id,
            from_transaction_id: self.from_transaction_id,
            to_transaction_id: self.to_transaction_id,
            updated_at: self.updated_at,
            version: self.version,
        };

        (
            self.seq,
            Change::Transfers(Record {
                fields,
                deleted_at: self.deleted_at,
            }),
        )
    }
}
