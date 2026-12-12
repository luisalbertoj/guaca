use laravel::db::{self, Transaction};

/// The synchronized tables mirror the app's SQLite schema, keyed by `(user_id, id)` so a client id
/// can never reach another user's row. Every write takes the next `seq`, which pull pages follow.
pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.query("CREATE SEQUENCE sync_seq").statement().await?;

    tx.schema()
        .create("accounts", |table| {
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("id").length(64);
            table.text("name");
            table.string("type").length(32);
            table.char("currency").length(3);
            table.big_integer("opening_balance_minor").default(0);
            table.integer("statement_day").nullable();
            sync_columns(table);
        })
        .await?;

    tx.schema()
        .create("categories", |table| {
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("id").length(64);
            table.text("name");
            table.string("kind").length(16);
            table.string("parent_id").length(64).nullable();
            table.text("icon");
            table.text("color");
            sync_columns(table);
        })
        .await?;

    tx.schema()
        .create("transactions", |table| {
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("id").length(64);
            table.string("account_id").length(64);
            table.string("category_id").length(64).nullable();
            table.big_integer("amount_minor");
            table.char("currency").length(3);
            table.char("occurred_on").length(10);
            table.text("description");
            table.text("note").nullable();
            table.string("transfer_id").length(64).nullable();
            sync_columns(table);
        })
        .await?;

    tx.schema()
        .create("transfers", |table| {
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("id").length(64);
            table.string("from_transaction_id").length(64);
            table.string("to_transaction_id").length(64);
            sync_columns(table);
        })
        .await?;

    tx.schema()
        .create("sync_operations", |table| {
            table.id();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("op_id").length(64);
            table.string("status").length(16);
            table.text("error").nullable();
            table.timestamp("created_at");
            table.unique(["user_id", "op_id"]);
        })
        .await
}

/// Timestamps are the client's `toISOString()` text, kept verbatim so ties compare exactly.
fn sync_columns(table: &mut laravel::db::schema::Blueprint) {
    table.char("updated_at").length(24);
    table.char("deleted_at").length(24).nullable();
    table.big_integer("version").default(1);
    table.big_integer("seq").default(db::raw!("nextval('sync_seq')"));
    table.primary(["user_id", "id"]);
    table.index(["user_id", "seq"]);
}
