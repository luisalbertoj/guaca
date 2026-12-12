mod support;

use laravel::testing::prelude::*;
use support::{PASSWORD, login, register, sha256_hex};

#[laravel::test]
async fn registering_creates_the_account_and_a_device_token(app: Application) {
    let response = app
        .post("/api/v1/auth/register")
        .json(json!({
            "name": "Ana",
            "email": "Ana@Example.com",
            "password": PASSWORD,
            "device_name": "iPhone de Ana",
            "platform": "ios",
        }))
        .await;

    response
        .assert_created()
        .assert_json(json!({
            "user": { "name": "Ana", "email": "ana@example.com" },
            "device": { "name": "iPhone de Ana", "platform": "ios" },
        }))
        .assert_json_missing_path("user.password");
    let body = response.json();
    let token = body["token"].as_str().unwrap();
    assert_eq!(token.len(), 48);

    app.assert_database_has("users", json!({ "id": body["user"]["id"], "email": "ana@example.com" }))
        .await;
    app.assert_database_has(
        "device_tokens",
        json!({
            "id": body["device"]["id"],
            "user_id": body["user"]["id"],
            "platform": "ios",
            "token_hash": sha256_hex(token),
            "expires_at": null,
        }),
    )
    .await;
    app.assert_database_missing("device_tokens", json!({ "token_hash": token }))
        .await;
}

#[laravel::test]
async fn a_taken_email_cannot_register_again(app: Application) {
    register(&app, "ana@example.com", "ios").await;

    let response = app
        .post("/api/v1/auth/register")
        .json(json!({
            "name": "Otra Ana",
            "email": "ANA@example.com",
            "password": PASSWORD,
            "device_name": "Web",
            "platform": "web",
        }))
        .await;

    println!("422 body: {}", response.text());
    response
        .assert_unprocessable()
        .assert_json(json!({ "errors": { "email": ["Ya existe una cuenta con ese correo"] } }));
    app.assert_database_count("users", 1).await;
}

#[laravel::test]
async fn registration_explains_invalid_fields_in_spanish(app: Application) {
    app.post("/api/v1/auth/register")
        .json(json!({
            "name": "Ana",
            "email": "ana-at-example",
            "password": "corta",
            "device_name": "Web",
            "platform": "web",
        }))
        .await
        .assert_unprocessable()
        .assert_json(json!({
            "errors": {
                "email": ["Escribe un correo válido"],
                "password": ["La contraseña necesita al menos 8 caracteres"],
            },
        }));
    app.assert_database_empty("users").await;
}

#[laravel::test]
async fn logging_in_issues_a_token_for_another_device(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;

    let response = app
        .post("/api/v1/auth/login")
        .json(
            json!({ "email": "ana@example.com", "password": PASSWORD, "device_name": "Navegador", "platform": "web" }),
        )
        .await;

    response.assert_ok().assert_json(json!({
        "user": { "id": phone.user_id, "email": "ana@example.com" },
        "device": { "name": "Navegador", "platform": "web" },
    }));
    let token = response.json()["token"].as_str().unwrap().to_owned();
    assert_ne!(token, phone.token);
    app.assert_database_count("device_tokens", 2).await;
    app.assert_database_missing(
        "device_tokens",
        json!({ "token_hash": sha256_hex(&token), "expires_at": null }),
    )
    .await;
}

#[laravel::test]
async fn wrong_credentials_get_one_generic_answer(app: Application) {
    register(&app, "ana@example.com", "ios").await;

    for (email, password) in [("ana@example.com", "otra-contraseña"), ("nadie@example.com", PASSWORD)] {
        app.post("/api/v1/auth/login")
            .json(json!({ "email": email, "password": password, "device_name": "Web", "platform": "web" }))
            .await
            .assert_unauthorized()
            .assert_exact_json(json!({ "message": "El correo o la contraseña no coinciden" }));
    }

    app.assert_database_count("device_tokens", 1).await;
}

#[laravel::test]
async fn login_attempts_are_limited_per_email_and_ip(app: Application) {
    register(&app, "ana@example.com", "ios").await;
    let attempt =
        json!({ "email": "ana@example.com", "password": "otra-contraseña", "device_name": "Web", "platform": "web" });

    for _ in 0..5 {
        app.post("/api/v1/auth/login")
            .json(attempt.clone())
            .await
            .assert_unauthorized();
    }

    let response = app
        .post("/api/v1/auth/login")
        .json(json!({ "email": "ana@example.com", "password": PASSWORD, "device_name": "Web", "platform": "web" }))
        .await;
    println!("429 body: {}", response.text());
    response.assert_too_many_requests();

    app.post("/api/v1/auth/login")
        .with_ip([203, 0, 113, 7])
        .json(json!({ "email": "ana@example.com", "password": PASSWORD, "device_name": "Web", "platform": "web" }))
        .await
        .assert_ok();

    app.travel(2.minutes());
    login(&app, "ana@example.com", "web").await;
}

#[laravel::test]
async fn registration_attempts_are_limited_too(app: Application) {
    let attempt = json!({ "name": "Ana", "email": "ana@example.com", "password": "corta", "device_name": "Web", "platform": "web" });

    for _ in 0..5 {
        app.post("/api/v1/auth/register")
            .json(attempt.clone())
            .await
            .assert_unprocessable();
    }

    app.post("/api/v1/auth/register")
        .json(attempt)
        .await
        .assert_too_many_requests();
}

#[laravel::test]
async fn me_returns_the_user_and_the_calling_device(app: Application) {
    let phone = register(&app, "ana@example.com", "android").await;

    app.get("/api/v1/auth/me")
        .token(&phone.token)
        .await
        .assert_ok()
        .assert_exact_json(json!({
            "user": { "id": phone.user_id, "name": "Ana", "email": "ana@example.com" },
            "device": { "id": phone.device_id, "name": "Teléfono de Ana", "platform": "android" },
        }));

    let last_used: Option<String> =
        laravel::db::query!("SELECT last_used_at::text FROM device_tokens WHERE id = {phone.device_id}")
            .scalar()
            .await
            .unwrap();
    assert!(last_used.is_some(), "the guard records when the token was used");
}

async fn last_used_at(device_id: u64) -> Option<String> {
    laravel::db::query!("SELECT last_used_at::text FROM device_tokens WHERE id = {device_id}")
        .scalar()
        .await
        .unwrap()
}

#[laravel::test]
async fn the_guard_records_token_use_at_most_once_a_minute(app: Application) {
    let phone = register(&app, "ana@example.com", "android").await;

    app.get("/api/v1/auth/me").token(&phone.token).await.assert_ok();
    let first = last_used_at(phone.device_id).await;
    assert!(first.is_some(), "the first use is recorded");

    app.travel(30.seconds());
    app.get("/api/v1/auth/me").token(&phone.token).await.assert_ok();
    assert_eq!(
        last_used_at(phone.device_id).await,
        first,
        "a use within a minute writes nothing"
    );

    app.travel(31.seconds());
    app.get("/api/v1/auth/me").token(&phone.token).await.assert_ok();
    let later = last_used_at(phone.device_id).await;
    assert!(
        later > first,
        "a use over a minute later is recorded: {first:?} then {later:?}"
    );
}

#[laravel::test]
async fn requests_without_a_valid_token_are_unauthorized(app: Application) {
    app.get("/api/v1/auth/me").await.assert_unauthorized();
    app.get("/api/v1/auth/me")
        .header("accept", "application/json")
        .await
        .assert_unauthorized();
    app.get("/api/v1/auth/me")
        .token("not-a-real-token")
        .await
        .assert_unauthorized();
    app.get("/api/v1/sync/pull").await.assert_unauthorized();
}

#[laravel::test]
async fn web_tokens_expire_after_thirty_days(app: Application) {
    let web = register(&app, "ana@example.com", "web").await;
    let phone = login(&app, "ana@example.com", "ios").await;

    app.travel(29.days());
    app.get("/api/v1/auth/me").token(&web.token).await.assert_ok();

    app.travel(2.days());
    app.get("/api/v1/auth/me").token(&web.token).await.assert_unauthorized();
    app.get("/api/v1/sync/pull")
        .token(&web.token)
        .await
        .assert_unauthorized();
    app.get("/api/v1/auth/me").token(&phone.token).await.assert_ok();
}

#[laravel::test]
async fn logging_out_revokes_only_the_calling_token(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let web = login(&app, "ana@example.com", "web").await;

    app.post("/api/v1/auth/logout")
        .token(&web.token)
        .await
        .assert_no_content();

    app.get("/api/v1/auth/me").token(&web.token).await.assert_unauthorized();
    app.get("/api/v1/auth/me").token(&phone.token).await.assert_ok();
    app.assert_database_missing("device_tokens", json!({ "id": web.device_id }))
        .await;
    app.assert_database_has("device_tokens", json!({ "id": phone.device_id }))
        .await;
}

#[laravel::test]
async fn devices_are_listed_with_the_current_one_marked(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let web = login(&app, "ana@example.com", "web").await;
    register(&app, "otro@example.com", "android").await;

    let response = app.get("/api/v1/auth/devices").token(&web.token).await;

    response
        .assert_ok()
        .assert_json_count_at("devices", 2)
        .assert_json(json!({
            "devices": [
                { "id": web.device_id, "name": "Navegador", "platform": "web", "current": true },
                { "id": phone.device_id, "name": "Teléfono de Ana", "platform": "ios", "current": false },
            ],
        }))
        .assert_json_path_where("devices.0.created_at", |at: String| !at.is_empty())
        .assert_json_path_where("devices.0.last_used_at", |at: String| !at.is_empty());
}

#[laravel::test]
async fn a_device_can_revoke_another_device_of_the_same_user(app: Application) {
    let phone = register(&app, "ana@example.com", "ios").await;
    let web = login(&app, "ana@example.com", "web").await;

    app.delete(format!("/api/v1/auth/devices/{}", phone.device_id))
        .token(&web.token)
        .await
        .assert_no_content();

    app.get("/api/v1/auth/me")
        .token(&phone.token)
        .await
        .assert_unauthorized();
    app.assert_database_missing("device_tokens", json!({ "id": phone.device_id }))
        .await;
}

#[laravel::test]
async fn another_users_device_cannot_be_revoked(app: Application) {
    let ana = register(&app, "ana@example.com", "ios").await;
    let beto = register(&app, "beto@example.com", "ios").await;

    app.delete(format!("/api/v1/auth/devices/{}", ana.device_id))
        .token(&beto.token)
        .await
        .assert_not_found();

    app.get("/api/v1/auth/me").token(&ana.token).await.assert_ok();
    app.assert_database_has("device_tokens", json!({ "id": ana.device_id }))
        .await;
}
