mod support;

use app::models::User;
use laravel::testing::prelude::*;
use serde_json::Value;
use support::{Device, PASSWORD, login, register};

/// The fixed ids the app gives its default categories (`categorias-iniciales.ts`).
const MERCADO: &str = "0193c0de-0000-7000-8000-000000000002";
const SALARIO: &str = "0193c0de-0000-7000-8000-000000000007";

async fn user(email: &str) -> User {
    User::first_where(User::email.eq(email))
        .await
        .expect("the query runs")
        .expect("the user exists")
}

/// What a phone signed in as `device` would pull, filtered to one entity.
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

#[laravel::test]
async fn the_login_page_links_to_signing_up(app: Application) {
    app.get("/registro")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Registro");
}

#[laravel::test]
async fn signing_up_on_the_web_creates_the_user_with_the_apps_default_categories(app: Application) {
    app.post("/registro")
        .form([
            ("name", "  Ana  "),
            ("email", "ANA@example.com"),
            ("password", PASSWORD),
        ])
        .await
        .assert_redirect_to("/cuentas/nueva");

    let ana = user("ana@example.com").await;
    assert_eq!(ana.name, "Ana");
    app.get("/").acting_as(&ana).await.assert_ok();

    // The phone signs in with the same password and pulls the eight defaults, with the app's ids.
    let phone = login(&app, "ana@example.com", "ios").await;
    let categories = pulled(&app, &phone, "categories").await;
    assert_eq!(categories.len(), 8);
    let mercado = categories
        .iter()
        .find(|c| c["id"] == MERCADO)
        .expect("Mercado has its fixed id");
    assert_eq!(mercado["name"], json!("Mercado"));
    assert_eq!(mercado["kind"], json!("gasto"));
    let salario = categories
        .iter()
        .find(|c| c["id"] == SALARIO)
        .expect("Salario has its fixed id");
    assert_eq!(salario["kind"], json!("ingreso"));
    app.assert_database_count("sync_operations", 8).await;
}

#[laravel::test]
async fn signing_up_logs_the_new_user_in(app: Application) {
    app.post("/registro")
        .form([("name", "Ana"), ("email", "ana@example.com"), ("password", PASSWORD)])
        .await
        .assert_authenticated_as(&user("ana@example.com").await);
}

#[laravel::test]
async fn sign_up_explains_a_taken_email_and_a_short_password(app: Application) {
    register(&app, "ana@example.com", "ios").await;

    app.post("/registro")
        .from("/registro")
        .form([("name", "Ana"), ("email", "ana@example.com"), ("password", PASSWORD)])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_guest();

    app.post("/registro")
        .from("/registro")
        .form([("name", "   "), ("email", "luis@example.com"), ("password", "corta")])
        .await
        .assert_redirect_back_with_errors(&["name", "password"])
        .assert_guest();

    app.assert_database_count("users", 1).await;
}

#[laravel::test]
async fn web_sign_up_attempts_are_limited_per_email_and_ip(app: Application) {
    for _ in 0..5 {
        app.post("/registro")
            .from("/registro")
            .form([("name", "Ana"), ("email", "ana@example.com"), ("password", "corta")])
            .await
            .assert_redirect_back_with_errors(&["password"]);
    }

    app.post("/registro")
        .from("/registro")
        .form([("name", "Ana"), ("email", "ana@example.com"), ("password", PASSWORD)])
        .await
        .assert_too_many_requests();
    app.assert_database_count("users", 0).await;
}

#[laravel::test]
async fn signed_in_users_skip_the_sign_up_page(app: Application) {
    register(&app, "ana@example.com", "ios").await;

    app.get("/registro")
        .acting_as(&user("ana@example.com").await)
        .await
        .assert_redirect_to("/");
}

#[laravel::test]
async fn an_account_opened_on_the_web_reaches_the_phone(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let ana = user("ana@example.com").await;

    app.get("/cuentas/nueva")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .component("NuevaCuenta");

    app.post("/cuentas")
        .acting_as(&ana)
        .form([
            ("name", " Nequi "),
            ("account_type", "billetera"),
            ("opening_balance", "$ 50.000"),
            ("statement_day", ""),
        ])
        .await
        .assert_redirect_to("/cuentas");

    let accounts = pulled(&app, &phone, "accounts").await;
    assert_eq!(accounts.len(), 1);
    let account = &accounts[0];
    assert_eq!(account["name"], json!("Nequi"));
    assert_eq!(account["type"], json!("billetera"));
    assert_eq!(account["currency"], json!("COP"));
    assert_eq!(account["opening_balance_minor"], json!("5000000"));
    assert_eq!(account["statement_day"], Value::Null);
    assert_eq!(account["version"], json!(1));

    app.get("/cuentas")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("accounts", 1);
}

#[laravel::test]
async fn a_credit_card_starts_as_debt_with_its_statement_day(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;

    app.post("/cuentas")
        .acting_as(&user("ana@example.com").await)
        .form([
            ("name", "Visa"),
            ("account_type", "credito"),
            ("opening_balance", "1.200.000"),
            ("statement_day", "15"),
        ])
        .await
        .assert_redirect_to("/cuentas");

    let accounts = pulled(&app, &phone, "accounts").await;
    assert_eq!(accounts[0]["opening_balance_minor"], json!("-120000000"));
    assert_eq!(accounts[0]["statement_day"], json!(15));
}

#[laravel::test]
async fn an_empty_opening_balance_starts_at_zero_and_ignores_the_statement_day(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;

    app.post("/cuentas")
        .acting_as(&user("ana@example.com").await)
        .form([
            ("name", "Bolsillo"),
            ("account_type", "efectivo"),
            ("opening_balance", ""),
            ("statement_day", "15"),
        ])
        .await
        .assert_redirect_to("/cuentas");

    let accounts = pulled(&app, &phone, "accounts").await;
    assert_eq!(accounts[0]["opening_balance_minor"], json!("0"));
    assert_eq!(accounts[0]["statement_day"], Value::Null);
}

#[laravel::test]
async fn the_account_form_rejects_repeated_names_bad_amounts_and_days(app: Application) {
    register(&app, "ana@example.com", "ios").await;
    let ana = user("ana@example.com").await;
    let open = async |fields: [(&str, &str); 4]| {
        app.post("/cuentas")
            .acting_as(&ana)
            .from("/cuentas/nueva")
            .form(fields)
            .await
    };

    open([
        ("name", "Nequi"),
        ("account_type", "billetera"),
        ("opening_balance", ""),
        ("statement_day", ""),
    ])
    .await
    .assert_redirect_to("/cuentas");

    open([
        ("name", "NEQUI"),
        ("account_type", "billetera"),
        ("opening_balance", ""),
        ("statement_day", ""),
    ])
    .await
    .assert_redirect_back_with_errors(&["name"]);
    open([
        ("name", "Banco"),
        ("account_type", "ahorros"),
        ("opening_balance", "12,345"),
        ("statement_day", ""),
    ])
    .await
    .assert_redirect_back_with_errors(&["opening_balance"]);
    open([
        ("name", "Visa"),
        ("account_type", "credito"),
        ("opening_balance", ""),
        ("statement_day", "40"),
    ])
    .await
    .assert_redirect_back_with_errors(&["statement_day"]);
    open([
        ("name", "Otra"),
        ("account_type", "cdt"),
        ("opening_balance", ""),
        ("statement_day", ""),
    ])
    .await
    .assert_redirect_back_with_errors(&["account_type"]);

    // Only Nequi reached the sync log.
    app.assert_database_count("sync_operations", 1).await;
}

#[laravel::test]
async fn guests_cannot_open_accounts(app: Application) {
    app.get("/cuentas/nueva").await.assert_redirect_to("/entrar");
    app.post("/cuentas")
        .form([
            ("name", "Nequi"),
            ("account_type", "billetera"),
            ("opening_balance", ""),
            ("statement_day", ""),
        ])
        .await
        .assert_redirect_to("/entrar");
    app.assert_database_count("sync_operations", 0).await;
}
