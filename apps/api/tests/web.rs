mod support;

use app::actions::ledger;
use app::models::User;
use laravel::testing::prelude::*;
use serde_json::Value;
use support::{Device, PASSWORD, register};

const T1: &str = "2026-12-01T10:00:00.000Z";
const ANA_ACCOUNT: &str = "0193b8a0-0000-7000-8000-00000000a001";
const LUIS_ACCOUNT: &str = "0193b8a0-0000-7000-8000-00000000b001";
const LUNCH: &str = "0193b8a0-0000-7000-8000-00000000c001";
const SALARY: &str = "0193b8a0-0000-7000-8000-00000000c002";
const RESTAURANTS: &str = "0193b8a0-0000-7000-8000-00000000d001";

fn upsert(op_id: &str, entity: &str, payload: Value) -> Value {
    json!({ "op_id": op_id, "entity": entity, "entity_id": payload["id"], "operation": "upsert", "payload": payload })
}

fn account(id: &str, name: &str, opening: &str) -> Value {
    json!({
        "id": id,
        "name": name,
        "type": "ahorros",
        "currency": "COP",
        "opening_balance_minor": opening,
        "statement_day": null,
        "updated_at": T1,
        "version": 1,
    })
}

fn transaction(id: &str, account_id: &str, category_id: Option<&str>, amount: &str, on: &str, text: &str) -> Value {
    json!({
        "id": id,
        "account_id": account_id,
        "category_id": category_id,
        "amount_minor": amount,
        "currency": "COP",
        "occurred_on": on,
        "description": text,
        "note": null,
        "transfer_id": null,
        "updated_at": T1,
        "version": 1,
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

/// Ana has one account (150.000 opening), a restaurant category, a lunch today and a salary;
/// Luis has his own account, which Ana must never see.
async fn seed(app: &Application) -> (Device, Device) {
    let ana = register(app, "ana@example.com", "ios").await;
    let luis = register(app, "luis@example.com", "android").await;
    let today = ledger::today().to_string();

    push(
        app,
        &ana,
        vec![
            upsert("a1", "accounts", account(ANA_ACCOUNT, "Ahorros", "15000000")),
            upsert(
                "a2",
                "categories",
                json!({
                    "id": RESTAURANTS, "name": "Restaurantes", "kind": "gasto", "parent_id": null,
                    "icon": "fork-knife", "color": "mandarina", "updated_at": T1, "version": 1,
                }),
            ),
            upsert(
                "a3",
                "transactions",
                transaction(LUNCH, ANA_ACCOUNT, Some(RESTAURANTS), "-4500000", &today, "Almuerzo"),
            ),
            upsert(
                "a4",
                "transactions",
                transaction(SALARY, ANA_ACCOUNT, None, "100000000", "2026-11-30", "Salario"),
            ),
        ],
    )
    .await;
    push(
        app,
        &luis,
        vec![upsert("l1", "accounts", account(LUIS_ACCOUNT, "De Luis", "99900000"))],
    )
    .await;

    (ana, luis)
}

#[laravel::test]
async fn guests_are_sent_to_the_login_page(app: Application) {
    app.get("/").await.assert_redirect_to("/entrar");
    app.get("/cuentas").await.assert_redirect_to("/entrar");

    app.get("/entrar").await.assert_inertia().component("Entrar");
}

#[laravel::test]
async fn a_wrong_password_keeps_the_guest_out(app: Application) {
    register(&app, "ana@example.com", "ios").await;

    app.post("/entrar")
        .from("/entrar")
        .form([("email", "ana@example.com"), ("password", "otra-cosa")])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_guest();

    app.post("/entrar")
        .from("/entrar")
        .form([("email", "ana@example.com"), ("password", "otra-cosa")])
        .follow_redirects()
        .await
        .assert_inertia()
        .component("Entrar")
        .equals("errors.email", "El correo o la contraseña no coinciden");
}

#[laravel::test]
async fn web_login_attempts_are_limited_per_email_and_ip(app: Application) {
    register(&app, "ana@example.com", "ios").await;

    for _ in 0..5 {
        app.post("/entrar")
            .from("/entrar")
            .form([("email", "ana@example.com"), ("password", "otra-cosa")])
            .await
            .assert_redirect_back_with_errors(&["email"]);
    }

    app.post("/entrar")
        .from("/entrar")
        .form([("email", "ana@example.com"), ("password", PASSWORD)])
        .await
        .assert_too_many_requests()
        .assert_guest();
}

#[laravel::test]
async fn the_app_password_signs_in_on_the_web(app: Application) {
    register(&app, "ana@example.com", "ios").await;
    let ana = user("ana@example.com").await;

    app.post("/entrar")
        .form([("email", "ANA@example.com"), ("password", PASSWORD), ("remember", "1")])
        .await
        .assert_redirect_to("/")
        .assert_authenticated_as(&ana);

    app.get("/entrar").acting_as(&ana).await.assert_redirect_to("/");
}

#[laravel::test]
async fn the_summary_shows_only_the_users_own_money(app: Application) {
    seed(&app).await;
    let ana = user("ana@example.com").await;

    app.get("/")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .component("Inicio")
        .equals("auth.user.name", "Ana")
        // 150.000 + 1.000.000 − 45.000, in centavos.
        .equals("net_worth", json!([{ "currency": "COP", "amount_minor": "110500000" }]))
        .equals(
            "spent_this_month",
            json!([{ "currency": "COP", "amount_minor": "4500000" }]),
        )
        .has_count("latest", 2)
        .first("latest", |movement| {
            movement
                .equals("description", "Almuerzo")
                .equals("amount_minor", "-4500000")
                .equals("category", "Restaurantes")
                .equals("account", "Ahorros")
                .etc()
        })
        .equals("today", ledger::today().to_string());
}

#[laravel::test]
async fn pages_get_spanish_titles_and_stay_out_of_search_engines(app: Application) {
    seed(&app).await;
    let ana = user("ana@example.com").await;

    app.get("/")
        .acting_as(&ana)
        .await
        .assert_see("<title data-inertia=\"title\">Resumen · Guaca</title>")
        .assert_see("noindex, nofollow");
    app.get("/entrar").await.assert_see("Entrar · Guaca");
    app.get("/no-existe")
        .acting_as(&ana)
        .await
        .assert_not_found()
        .assert_see("Página no encontrada · Guaca");
}

#[laravel::test]
async fn accounts_and_movements_never_mix_users(app: Application) {
    seed(&app).await;
    let ana = user("ana@example.com").await;
    let luis = user("luis@example.com").await;

    app.get("/cuentas")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .component("Cuentas")
        .equals(
            "accounts",
            json!([{
                "id": ANA_ACCOUNT, "name": "Ahorros", "type": "ahorros", "currency": "COP",
                "balance_minor": "110500000",
            }]),
        );

    app.get("/movimientos")
        .acting_as(&luis)
        .await
        .assert_inertia()
        .component("Movimientos")
        .has_count("movements", 0);

    app.get("/movimientos")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("movements", 2)
        .first("movements", |movement| movement.equals("id", LUNCH).etc());
}

#[laravel::test]
async fn a_movement_saved_on_the_web_reaches_the_phone(app: Application) {
    let (ana_phone, _) = seed(&app).await;
    let ana = user("ana@example.com").await;

    app.get("/movimientos/nuevo")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .component("NuevoMovimiento")
        .has_count("accounts", 1)
        .has_count("categories", 1);

    app.post("/movimientos")
        .acting_as(&ana)
        .form([
            ("kind", "gasto"),
            ("account_id", ANA_ACCOUNT),
            ("category_id", RESTAURANTS),
            ("amount", "$ 12.500"),
            ("occurred_on", "2026-12-10"),
            ("description", ""),
        ])
        .await
        .assert_redirect_to("/movimientos");

    let pulled: Value = app
        .get("/api/v1/sync/pull?since=0")
        .token(&ana_phone.token)
        .await
        .json();
    let stored: Vec<&Value> = pulled["changes"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|change| change["entity"] == "transactions" && change["record"]["occurred_on"] == "2026-12-10")
        .collect();

    assert_eq!(stored.len(), 1);
    let record = &stored[0]["record"];
    assert_eq!(record["amount_minor"], json!("-1250000"));
    assert_eq!(record["account_id"], json!(ANA_ACCOUNT));
    assert_eq!(record["category_id"], json!(RESTAURANTS));
    // An empty description falls back to the category's name, as in the app.
    assert_eq!(record["description"], json!("Restaurantes"));
    assert_eq!(record["version"], json!(1));
    app.assert_database_count("sync_operations", 6).await;
}

#[laravel::test]
async fn an_income_is_stored_positive_with_a_default_description(app: Application) {
    seed(&app).await;
    let ana = user("ana@example.com").await;
    let today = ledger::today().to_string();

    // Same day as the seeded lunch; the newer write is listed first.
    app.post("/movimientos")
        .acting_as(&ana)
        .form([
            ("kind", "ingreso"),
            ("account_id", ANA_ACCOUNT),
            ("amount", "250.000,50"),
            ("occurred_on", today.as_str()),
        ])
        .follow_redirects()
        .await
        .assert_inertia()
        .component("Movimientos")
        .first("movements", |movement| {
            movement
                .equals("amount_minor", "25000050")
                .equals("description", "Ingreso")
                .etc()
        });
}

#[laravel::test]
async fn the_form_rejects_bad_amounts_and_other_users_accounts(app: Application) {
    seed(&app).await;
    let ana = user("ana@example.com").await;

    for (field, form) in [
        (
            "amount",
            [
                ("kind", "gasto"),
                ("account_id", ANA_ACCOUNT),
                ("amount", "12,345"),
                ("occurred_on", "2026-12-10"),
            ],
        ),
        (
            "amount",
            [
                ("kind", "gasto"),
                ("account_id", ANA_ACCOUNT),
                ("amount", "0"),
                ("occurred_on", "2026-12-10"),
            ],
        ),
        (
            "account_id",
            [
                ("kind", "gasto"),
                ("account_id", LUIS_ACCOUNT),
                ("amount", "1.000"),
                ("occurred_on", "2026-12-10"),
            ],
        ),
        (
            "kind",
            [
                ("kind", "traslado"),
                ("account_id", ANA_ACCOUNT),
                ("amount", "1.000"),
                ("occurred_on", "2026-12-10"),
            ],
        ),
        (
            "occurred_on",
            [
                ("kind", "gasto"),
                ("account_id", ANA_ACCOUNT),
                ("amount", "1.000"),
                ("occurred_on", "2026-02-30"),
            ],
        ),
    ] {
        app.post("/movimientos")
            .acting_as(&ana)
            .from("/movimientos/nuevo")
            .form(form)
            .await
            .assert_redirect_back_with_errors(&[field]);
    }

    // A category of the other kind is not a valid choice either.
    app.post("/movimientos")
        .acting_as(&ana)
        .from("/movimientos/nuevo")
        .form([
            ("kind", "ingreso"),
            ("account_id", ANA_ACCOUNT),
            ("category_id", RESTAURANTS),
            ("amount", "1.000"),
            ("occurred_on", "2026-12-10"),
        ])
        .await
        .assert_redirect_back_with_errors(&["category_id"]);

    // Only the seed's five operations: nothing from the rejected forms reached the sync log.
    app.assert_database_count("sync_operations", 5).await;
}

#[laravel::test]
async fn signing_out_ends_the_web_session(app: Application) {
    register(&app, "ana@example.com", "ios").await;
    let ana = user("ana@example.com").await;

    app.post("/salir")
        .acting_as(&ana)
        .await
        .assert_redirect_to("/entrar")
        .assert_guest();
}
