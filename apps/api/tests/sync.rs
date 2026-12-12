mod support;

use laravel::testing::prelude::*;
use serde_json::Value;
use support::{Device, login, register};

const T1: &str = "2026-12-01T10:00:00.000Z";
const T2: &str = "2026-12-01T10:00:00.001Z";
const T3: &str = "2026-12-02T08:30:00.000Z";
const ACCOUNT: &str = "0193b8a0-0000-7000-8000-00000000a001";

fn account(id: &str, name: &str, version: i64, updated_at: &str) -> Value {
    json!({
        "id": id,
        "name": name,
        "type": "ahorros",
        "currency": "COP",
        "opening_balance_minor": "150000",
        "statement_day": null,
        "updated_at": updated_at,
        "version": version,
    })
}

fn upsert(op_id: &str, entity: &str, payload: Value) -> Value {
    json!({ "op_id": op_id, "entity": entity, "entity_id": payload["id"], "operation": "upsert", "payload": payload })
}

fn delete(op_id: &str, entity: &str, id: &str, version: i64, deleted_at: &str) -> Value {
    json!({
        "op_id": op_id,
        "entity": entity,
        "entity_id": id,
        "operation": "delete",
        "payload": { "id": id, "deleted_at": deleted_at, "version": version },
    })
}

async fn push(app: &Application, device: &Device, ops: Vec<Value>) -> Value {
    let response = app
        .post("/api/v1/sync/push")
        .token(&device.token)
        .json(json!({ "ops": ops }))
        .await;
    response.assert_ok();
    response.json()
}

async fn pull(app: &Application, device: &Device, query: &str) -> Value {
    let response = app.get(format!("/api/v1/sync/pull{query}")).token(&device.token).await;
    response.assert_ok();
    response.json()
}

fn statuses(body: &Value) -> Vec<&str> {
    body["results"]
        .as_array()
        .unwrap()
        .iter()
        .map(|result| result["status"].as_str().unwrap())
        .collect()
}

#[laravel::test]
async fn pushed_rows_come_back_on_pull_exactly_as_sent(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let category = json!({
        "id": "cat-mercado", "name": "Mercado", "kind": "gasto", "parent_id": null,
        "icon": "shopping-cart", "color": "limon", "updated_at": T1, "version": 1,
    });
    let outflow = json!({
        "id": "tx-1", "account_id": ACCOUNT, "category_id": null, "amount_minor": "-50000", "currency": "COP",
        "occurred_on": "2026-12-01", "description": "Traslado a efectivo", "note": null, "transfer_id": "tr-1",
        "updated_at": T1, "version": 1,
    });
    let transfer = json!({
        "id": "tr-1", "from_transaction_id": "tx-1", "to_transaction_id": "tx-2", "updated_at": T1, "version": 1,
    });

    let body = push(
        &app,
        &phone,
        vec![
            upsert("op-1", "accounts", account(ACCOUNT, "Ahorros", 1, T1)),
            upsert("op-2", "categories", category.clone()),
            upsert("op-3", "transactions", outflow.clone()),
            upsert("op-4", "transfers", transfer.clone()),
        ],
    )
    .await;

    assert_eq!(
        body,
        json!({ "results": [
            { "op_id": "op-1", "status": "applied" },
            { "op_id": "op-2", "status": "applied" },
            { "op_id": "op-3", "status": "applied" },
            { "op_id": "op-4", "status": "applied" },
        ] })
    );
    app.assert_database_has(
        "accounts",
        json!({ "user_id": phone.user_id, "id": ACCOUNT, "opening_balance_minor": 150000, "deleted_at": null }),
    )
    .await;
    app.assert_database_count("sync_operations", 4).await;

    let with_tombstone = |mut record: Value| {
        record["deleted_at"] = Value::Null;
        record
    };
    let pulled = pull(&app, &phone, "").await;
    assert_eq!(pulled["has_more"], json!(false));
    assert_eq!(
        pulled["changes"],
        json!([
            { "entity": "accounts", "record": with_tombstone(account(ACCOUNT, "Ahorros", 1, T1)) },
            { "entity": "categories", "record": with_tombstone(category) },
            { "entity": "transactions", "record": with_tombstone(outflow) },
            { "entity": "transfers", "record": with_tombstone(transfer) },
        ])
    );
}

#[laravel::test]
async fn a_repeated_op_id_is_not_applied_twice(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    push(
        &app,
        &phone,
        vec![upsert("op-1", "accounts", account(ACCOUNT, "Ahorros", 1, T1))],
    )
    .await;

    let body = push(
        &app,
        &phone,
        vec![upsert("op-1", "accounts", account(ACCOUNT, "Cambiada", 2, T2))],
    )
    .await;

    assert_eq!(body, json!({ "results": [{ "op_id": "op-1", "status": "duplicate" }] }));
    app.assert_database_has("accounts", json!({ "id": ACCOUNT, "name": "Ahorros", "version": 1 }))
        .await;
    app.assert_database_missing("accounts", json!({ "name": "Cambiada" }))
        .await;
    app.assert_database_count("sync_operations", 1).await;

    let twice_in_one_batch = push(
        &app,
        &phone,
        vec![
            upsert("op-2", "accounts", account(ACCOUNT, "Nueva", 2, T2)),
            upsert("op-2", "accounts", account(ACCOUNT, "Otra", 3, T3)),
        ],
    )
    .await;
    assert_eq!(statuses(&twice_in_one_batch), ["applied", "duplicate"]);
    app.assert_database_has("accounts", json!({ "id": ACCOUNT, "name": "Nueva", "version": 2 }))
        .await;
}

#[laravel::test]
async fn a_user_cannot_read_or_write_another_users_data(app: Application) {
    let ana = register(&app, "ana@example.com", "ios").await;
    let beto = register(&app, "beto@example.com", "android").await;
    push(
        &app,
        &ana,
        vec![upsert("op-a", "accounts", account(ACCOUNT, "De Ana", 1, T1))],
    )
    .await;

    let nothing = pull(&app, &beto, "").await;
    assert_eq!(nothing["changes"], json!([]));

    let mut claim = account(ACCOUNT, "De Beto", 5, T3);
    claim["user_id"] = json!(ana.user_id);
    let body = push(&app, &beto, vec![upsert("op-b", "accounts", claim)]).await;
    assert_eq!(statuses(&body), ["applied"]);

    app.assert_database_has(
        "accounts",
        json!({ "user_id": ana.user_id, "id": ACCOUNT, "name": "De Ana", "version": 1 }),
    )
    .await;
    app.assert_database_has(
        "accounts",
        json!({ "user_id": beto.user_id, "id": ACCOUNT, "name": "De Beto", "version": 5 }),
    )
    .await;

    let anas = pull(&app, &ana, "").await;
    assert_eq!(anas["changes"].as_array().unwrap().len(), 1);
    assert_eq!(anas["changes"][0]["record"]["name"], json!("De Ana"));

    let betos_delete = push(&app, &beto, vec![delete("op-c", "accounts", ACCOUNT, 9, T3)]).await;
    assert_eq!(statuses(&betos_delete), ["applied"]);
    app.assert_database_has(
        "accounts",
        json!({ "user_id": ana.user_id, "id": ACCOUNT, "deleted_at": null }),
    )
    .await;
}

#[laravel::test]
async fn an_older_write_is_stale(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    push(
        &app,
        &phone,
        vec![upsert("op-1", "accounts", account(ACCOUNT, "Versión 2", 2, T1))],
    )
    .await;

    let body = push(
        &app,
        &phone,
        vec![
            upsert("op-2", "accounts", account(ACCOUNT, "Versión 1", 1, T3)),
            upsert("op-3", "accounts", account(ACCOUNT, "Mismo instante", 2, T1)),
            upsert("op-4", "accounts", account(ACCOUNT, "Más tarde", 2, T2)),
        ],
    )
    .await;

    assert_eq!(statuses(&body), ["stale", "stale", "applied"]);
    app.assert_database_has(
        "accounts",
        json!({ "id": ACCOUNT, "name": "Más tarde", "version": 2, "updated_at": T2 }),
    )
    .await;
}

#[laravel::test]
async fn a_delete_wins_over_a_later_edit(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let web = login(&app, "ana@example.com", "web").await;
    push(
        &app,
        &phone,
        vec![upsert("op-1", "accounts", account(ACCOUNT, "Ahorros", 1, T1))],
    )
    .await;

    let deleted = push(&app, &phone, vec![delete("op-2", "accounts", ACCOUNT, 2, T2)]).await;
    let edited = push(
        &app,
        &web,
        vec![upsert("op-3", "accounts", account(ACCOUNT, "Editada", 7, T3))],
    )
    .await;
    let deleted_again = push(&app, &web, vec![delete("op-4", "accounts", ACCOUNT, 9, T3)]).await;

    assert_eq!(statuses(&deleted), ["applied"]);
    assert_eq!(statuses(&edited), ["stale"]);
    assert_eq!(statuses(&deleted_again), ["applied"]);
    app.assert_database_has(
        "accounts",
        json!({ "id": ACCOUNT, "name": "Ahorros", "deleted_at": T2, "version": 2, "updated_at": T1 }),
    )
    .await;

    let pulled = pull(&app, &web, "").await;
    assert_eq!(pulled["changes"][0]["record"]["deleted_at"], json!(T2));
    assert_eq!(pulled["changes"][0]["record"]["version"], json!(2));
}

#[laravel::test]
async fn a_delete_of_a_row_the_server_never_saw_stores_nothing(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;

    let body = push(&app, &phone, vec![delete("op-1", "accounts", ACCOUNT, 2, T2)]).await;

    assert_eq!(statuses(&body), ["applied"]);
    app.assert_database_empty("accounts").await;
    app.assert_database_has(
        "sync_operations",
        json!({ "user_id": phone.user_id, "op_id": "op-1", "status": "applied" }),
    )
    .await;
}

#[laravel::test]
async fn pull_pages_follow_the_cursor(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let ops = (1..=5).map(|n| {
        upsert(
            &format!("op-{n}"),
            "accounts",
            account(&format!("acc-{n}"), &format!("Cuenta {n}"), 1, T1),
        )
    });
    push(&app, &phone, ops.collect()).await;

    let first = pull(&app, &phone, "?limit=2").await;
    let second = pull(
        &app,
        &phone,
        &format!("?limit=2&since={}", first["cursor"].as_str().unwrap()),
    )
    .await;
    let third = pull(
        &app,
        &phone,
        &format!("?limit=2&since={}", second["cursor"].as_str().unwrap()),
    )
    .await;
    let caught_up = pull(
        &app,
        &phone,
        &format!("?limit=2&since={}", third["cursor"].as_str().unwrap()),
    )
    .await;

    let ids = |page: &Value| -> Vec<String> {
        page["changes"]
            .as_array()
            .unwrap()
            .iter()
            .map(|change| change["record"]["id"].as_str().unwrap().to_owned())
            .collect()
    };
    assert_eq!(ids(&first), ["acc-1", "acc-2"]);
    assert_eq!(first["has_more"], json!(true));
    assert_eq!(ids(&second), ["acc-3", "acc-4"]);
    assert_eq!(second["has_more"], json!(true));
    assert_eq!(ids(&third), ["acc-5"]);
    assert_eq!(third["has_more"], json!(false));
    assert_eq!(ids(&caught_up), Vec::<String>::new());
    assert_eq!(caught_up["cursor"], third["cursor"]);
    assert_eq!(caught_up["has_more"], json!(false));

    push(
        &app,
        &phone,
        vec![upsert("op-6", "accounts", account("acc-1", "Cuenta 1 editada", 2, T2))],
    )
    .await;
    let after_edit = pull(
        &app,
        &phone,
        &format!("?since={}", caught_up["cursor"].as_str().unwrap()),
    )
    .await;
    assert_eq!(ids(&after_edit), ["acc-1"]);
    assert_eq!(after_edit["changes"][0]["record"]["name"], json!("Cuenta 1 editada"));
}

#[laravel::test]
async fn an_invalid_cursor_is_unprocessable(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;

    app.get("/api/v1/sync/pull?since=abc")
        .token(&phone.token)
        .await
        .assert_unprocessable()
        .assert_invalid(&["since"]);
}

#[laravel::test]
async fn money_round_trips_as_strings_beyond_two_to_the_fifty_three(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let mut big = account(ACCOUNT, "Grande", 1, T1);
    big["opening_balance_minor"] = json!("9007199254740993");
    let expense = json!({
        "id": "tx-big", "account_id": ACCOUNT, "category_id": null, "amount_minor": "-9223372036854775807",
        "currency": "COP", "occurred_on": "2026-12-01", "description": "Enorme", "note": null, "transfer_id": null,
        "updated_at": T1, "version": 1,
    });

    let body = push(
        &app,
        &phone,
        vec![upsert("op-1", "accounts", big), upsert("op-2", "transactions", expense)],
    )
    .await;

    assert_eq!(statuses(&body), ["applied", "applied"]);
    let stored: i64 = laravel::db::query!("SELECT opening_balance_minor FROM accounts WHERE id = {ACCOUNT}")
        .scalar()
        .await
        .unwrap()
        .unwrap();
    assert_eq!(stored, 9_007_199_254_740_993);
    let pulled = pull(&app, &phone, "").await;
    assert_eq!(
        pulled["changes"][0]["record"]["opening_balance_minor"],
        json!("9007199254740993")
    );
    assert_eq!(
        pulled["changes"][1]["record"]["amount_minor"],
        json!("-9223372036854775807")
    );
}

#[laravel::test]
async fn strings_are_stored_verbatim(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let expense = json!({
        "id": "tx-1", "account_id": ACCOUNT, "category_id": null, "amount_minor": "-100", "currency": "COP",
        "occurred_on": "2026-12-01", "description": "  con espacios  ", "note": "", "transfer_id": null,
        "updated_at": T1, "version": 1,
    });

    push(&app, &phone, vec![upsert("op-1", "transactions", expense)]).await;

    let pulled = pull(&app, &phone, "").await;
    assert_eq!(pulled["changes"][0]["record"]["description"], json!("  con espacios  "));
    assert_eq!(pulled["changes"][0]["record"]["note"], json!(""));
}

#[laravel::test]
async fn malformed_operations_are_rejected_one_by_one(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let mut float_money = account("acc-float", "Flotante", 1, T1);
    float_money["opening_balance_minor"] = json!(1500.5);
    let mut nul_byte = account("acc-nul", "Con \u{0000} adentro", 1, T1);
    nul_byte["currency"] = json!("COP");

    let body = push(
        &app,
        &phone,
        vec![
            upsert("op-1", "budgets", account("acc-1", "Presupuesto", 1, T1)),
            upsert("op-2", "accounts", float_money),
            upsert("op-3", "accounts", nul_byte),
            upsert("op-4", "accounts", account(ACCOUNT, "Válida", 1, T1)),
        ],
    )
    .await;

    assert_eq!(statuses(&body), ["rejected", "rejected", "rejected", "applied"]);
    assert_eq!(body["results"][0]["error"], json!("unknown entity"));
    assert!(
        body["results"][1]["error"]
            .as_str()
            .unwrap()
            .starts_with("invalid payload")
    );
    assert!(body["results"][3].get("error").is_none());
    app.assert_database_count("accounts", 1).await;
    app.assert_database_has("sync_operations", json!({ "op_id": "op-1", "status": "rejected" }))
        .await;
}

#[laravel::test]
async fn a_push_holds_at_most_five_hundred_operations(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let ops: Vec<Value> = (0..501)
        .map(|n| {
            upsert(
                &format!("op-{n}"),
                "accounts",
                account(&format!("acc-{n}"), "Cuenta", 1, T1),
            )
        })
        .collect();

    app.post("/api/v1/sync/push")
        .token(&phone.token)
        .json(json!({ "ops": ops }))
        .await
        .assert_unprocessable()
        .assert_invalid(&["ops"]);
    app.assert_database_empty("accounts").await;
}

#[laravel::test]
async fn revoking_a_device_cuts_its_sync(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let web = login(&app, "ana@example.com", "web").await;
    push(
        &app,
        &web,
        vec![upsert("op-1", "accounts", account(ACCOUNT, "Ahorros", 1, T1))],
    )
    .await;

    app.delete(format!("/api/v1/auth/devices/{}", web.device_id))
        .token(&phone.token)
        .await
        .assert_no_content();

    app.get("/api/v1/sync/pull")
        .token(&web.token)
        .await
        .assert_unauthorized();
    app.post("/api/v1/sync/push")
        .token(&web.token)
        .json(json!({ "ops": [upsert("op-2", "accounts", account(ACCOUNT, "Tras revocar", 2, T2))] }))
        .await
        .assert_unauthorized();
    app.assert_database_has("accounts", json!({ "id": ACCOUNT, "name": "Ahorros", "version": 1 }))
        .await;
    pull(&app, &phone, "").await;
}
