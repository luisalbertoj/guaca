//! Transfers and notes on the web, as the app records them.

mod support;

use app::actions::{ledger, sync::PushOp};
use app::models::User;
use laravel::testing::prelude::*;
use serde_json::Value;
use support::{Device, register};

const T1: &str = "2026-12-01T10:00:00.000Z";
const SAVINGS: &str = "0193b8a0-0000-7000-8000-00000000a001";
const WALLET: &str = "0193b8a0-0000-7000-8000-00000000a002";
const DOLLARS: &str = "0193b8a0-0000-7000-8000-00000000a003";
const LUIS_ACCOUNT: &str = "0193b8a0-0000-7000-8000-00000000b001";

fn account(id: &str, name: &str, currency: &str, opening: &str) -> Value {
    json!({
        "op_id": format!("op-{id}"),
        "entity": "accounts",
        "entity_id": id,
        "operation": "upsert",
        "payload": {
            "id": id, "name": name, "type": "ahorros", "currency": currency,
            "opening_balance_minor": opening, "statement_day": null, "updated_at": T1, "version": 1,
        },
    })
}

async fn push(app: &Application, device: &Device, ops: Vec<Value>) {
    app.post("/api/v1/sync/push")
        .token(&device.token)
        .json(json!({ "ops": ops }))
        .await
        .assert_ok();
}

async fn user(email: &str) -> User {
    User::first_where(User::email.eq(email))
        .await
        .expect("the query runs")
        .expect("the user exists")
}

async fn pulled(app: &Application, device: &Device, entity: &str) -> Vec<Value> {
    let body: Value = app.get("/api/v1/sync/pull?since=0").token(&device.token).await.json();

    body["changes"]
        .as_array()
        .expect("a list of changes")
        .iter()
        .filter(|change| change["entity"] == entity)
        .map(|change| change["record"].clone())
        .collect()
}

/// Ana has savings (100.000), a wallet (0) and a dollar account; Luis has his own account.
async fn seed(app: &Application) -> (Device, Device) {
    let ana = register(app, "ana@example.com", "ios").await;
    let luis = register(app, "luis@example.com", "android").await;
    push(
        app,
        &ana,
        vec![
            account(SAVINGS, "Ahorros", "COP", "10000000"),
            account(WALLET, "Nequi", "COP", "0"),
            account(DOLLARS, "Dólares", "USD", "50000"),
        ],
    )
    .await;
    push(app, &luis, vec![account(LUIS_ACCOUNT, "De Luis", "COP", "0")]).await;

    (ana, luis)
}

fn transfer<'a>(from: &'a str, to: &'a str, amount: &'a str) -> [(&'a str, &'a str); 7] {
    [
        ("kind", "traslado"),
        ("account_id", from),
        ("to_account_id", to),
        ("amount", amount),
        ("occurred_on", "2026-12-10"),
        ("description", ""),
        ("note", ""),
    ]
}

#[laravel::test]
async fn a_transfer_reaches_the_phone_as_two_linked_movements(app: Application) {
    let (phone, _) = seed(&app).await;
    let ana = user("ana@example.com").await;

    app.post("/movimientos")
        .acting_as(&ana)
        .form(transfer(SAVINGS, WALLET, "30.000"))
        .await
        .assert_redirect_to("/movimientos");

    let transactions = pulled(&app, &phone, "transactions").await;
    assert_eq!(transactions.len(), 2);
    let out = transactions
        .iter()
        .find(|t| t["account_id"] == SAVINGS)
        .expect("the outgoing half");
    let inn = transactions
        .iter()
        .find(|t| t["account_id"] == WALLET)
        .expect("the incoming half");
    assert_eq!(out["amount_minor"], json!("-3000000"));
    assert_eq!(inn["amount_minor"], json!("3000000"));
    for half in [out, inn] {
        assert_eq!(half["category_id"], Value::Null);
        assert_eq!(half["description"], json!("Traslado"));
        assert_eq!(half["note"], Value::Null);
        assert_eq!(half["currency"], json!("COP"));
        assert_eq!(half["occurred_on"], json!("2026-12-10"));
        assert_eq!(half["version"], json!(1));
    }
    assert!(out["transfer_id"].is_string());
    assert_eq!(out["transfer_id"], inn["transfer_id"]);

    let transfers = pulled(&app, &phone, "transfers").await;
    assert_eq!(transfers.len(), 1);
    assert_eq!(transfers[0]["id"], out["transfer_id"]);
    assert_eq!(transfers[0]["from_transaction_id"], out["id"]);
    assert_eq!(transfers[0]["to_transaction_id"], inn["id"]);

    // Moving money between her own accounts is neither spending nor a change in net worth.
    app.get("/")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("spent_this_month", 0)
        .has_count("latest", 2);
    app.get("/cuentas").acting_as(&ana).await.assert_inertia().contains(
        "accounts",
        json!({ "id": WALLET, "name": "Nequi", "type": "ahorros", "currency": "COP", "balance_minor": "3000000" }),
    );
}

#[laravel::test]
async fn a_transfer_keeps_its_description_and_note(app: Application) {
    let (phone, _) = seed(&app).await;
    let mut fields = transfer(SAVINGS, WALLET, "1.000");
    fields[5] = ("description", " Para el arriendo ");
    fields[6] = ("note", " Mitad de diciembre ");

    app.post("/movimientos")
        .acting_as(&user("ana@example.com").await)
        .form(fields)
        .await
        .assert_redirect_to("/movimientos");

    for half in pulled(&app, &phone, "transactions").await {
        assert_eq!(half["description"], json!("Para el arriendo"));
        assert_eq!(half["note"], json!("Mitad de diciembre"));
    }
}

#[laravel::test]
async fn a_transfer_needs_two_distinct_accounts_of_hers_in_one_currency(app: Application) {
    seed(&app).await;
    let ana = user("ana@example.com").await;
    let attempt = async |fields: [(&str, &str); 7]| {
        app.post("/movimientos")
            .acting_as(&ana)
            .from("/movimientos/nuevo")
            .form(fields)
            .await
    };

    attempt(transfer(SAVINGS, SAVINGS, "1.000"))
        .await
        .assert_redirect_back_with_errors(&["to_account_id"]);
    attempt(transfer(SAVINGS, "", "1.000"))
        .await
        .assert_redirect_back_with_errors(&["to_account_id"]);
    attempt(transfer(SAVINGS, LUIS_ACCOUNT, "1.000"))
        .await
        .assert_redirect_back_with_errors(&["to_account_id"]);
    attempt(transfer(LUIS_ACCOUNT, SAVINGS, "1.000"))
        .await
        .assert_redirect_back_with_errors(&["account_id"]);
    attempt(transfer(SAVINGS, DOLLARS, "1.000"))
        .await
        .assert_redirect_back_with_errors(&["to_account_id"]);
    attempt(transfer(SAVINGS, WALLET, "0"))
        .await
        .assert_redirect_back_with_errors(&["amount"]);

    // Only the seed's four accounts reached the sync log.
    app.assert_database_count("sync_operations", 4).await;
}

#[laravel::test]
async fn a_transfer_is_stored_whole_or_not_at_all(app: Application) {
    let (ana, _) = seed(&app).await;
    let ok = |entity: &str, id: &str, payload: Value| json!({ "op_id": format!("op-{id}"), "entity": entity, "entity_id": id, "operation": "upsert", "payload": payload });
    let half = |id: &str, account: &str, amount: &str| {
        ok(
            "transactions",
            id,
            json!({
                "id": id, "account_id": account, "category_id": null, "amount_minor": amount, "currency": "COP",
                "occurred_on": "2026-12-10", "description": "Traslado", "note": null,
                "transfer_id": "0193b8a0-0000-7000-8000-00000000f001", "updated_at": T1, "version": 1,
            }),
        )
    };
    // The third operation is malformed, so the push answers it as rejected.
    let ops: Vec<PushOp> = serde_json::from_value(json!([
        half("0193b8a0-0000-7000-8000-00000000e001", SAVINGS, "-100"),
        half("0193b8a0-0000-7000-8000-00000000e002", WALLET, "100"),
        ok(
            "transfers",
            "0193b8a0-0000-7000-8000-00000000f001",
            json!({ "id": "0193b8a0-0000-7000-8000-00000000f001" })
        ),
    ]))
    .expect("push operations");

    let stored = ledger::push_all(ana.user_id, &ops).await.expect("the push runs");

    assert!(!stored);
    app.assert_database_count("transactions", 0).await;
    app.assert_database_count("transfers", 0).await;
}

#[laravel::test]
async fn a_movement_keeps_its_note(app: Application) {
    let (phone, _) = seed(&app).await;

    app.post("/movimientos")
        .acting_as(&user("ana@example.com").await)
        .form([
            ("kind", "gasto"),
            ("account_id", SAVINGS),
            ("category_id", ""),
            ("amount", "12.000"),
            ("occurred_on", "2026-12-10"),
            ("description", "Almuerzo"),
            ("note", "  Con el equipo  "),
        ])
        .await
        .assert_redirect_to("/movimientos");

    let transactions = pulled(&app, &phone, "transactions").await;
    assert_eq!(transactions[0]["note"], json!("Con el equipo"));
    assert_eq!(transactions[0]["transfer_id"], Value::Null);
}
