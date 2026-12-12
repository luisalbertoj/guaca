//! The session page with the user's devices, and the budgets tab (still empty, as in the app).

mod support;

use app::models::User;
use laravel::testing::prelude::*;
use support::{Device, login, register};

async fn user(email: &str) -> User {
    User::first_where(User::email.eq(email))
        .await
        .expect("the query runs")
        .expect("the user exists")
}

/// Ana signs in on her phone; Luis on his.
async fn seed(app: &Application) -> (Device, Device) {
    (
        register(app, "ana@example.com", "ios").await,
        register(app, "luis@example.com", "android").await,
    )
}

#[laravel::test]
async fn the_session_page_lists_her_devices_only(app: Application) {
    seed(&app).await;
    login(&app, "ana@example.com", "web").await;

    app.get("/sesion")
        .acting_as(&user("ana@example.com").await)
        .await
        .assert_inertia()
        .component("Sesion")
        .equals("user.email", "ana@example.com")
        .has_count("devices", 2)
        .equals("devices.0.current", false);
}

#[laravel::test]
async fn signing_out_a_device_from_the_web_stops_its_sync(app: Application) {
    let (phone, _) = seed(&app).await;
    let browser = login(&app, "ana@example.com", "web").await;

    app.delete(format!("/sesion/dispositivos/{}", phone.device_id))
        .acting_as(&user("ana@example.com").await)
        .await
        .assert_redirect_to("/sesion");

    app.get("/api/v1/auth/me")
        .token(&phone.token)
        .await
        .assert_unauthorized();
    app.get("/api/v1/auth/me").token(&browser.token).await.assert_ok();
}

#[laravel::test]
async fn another_users_device_is_not_found_and_stays_signed_in(app: Application) {
    let (_, luis) = seed(&app).await;

    app.delete(format!("/sesion/dispositivos/{}", luis.device_id))
        .acting_as(&user("ana@example.com").await)
        .await
        .assert_not_found();

    app.get("/api/v1/auth/me").token(&luis.token).await.assert_ok();
}

#[laravel::test]
async fn guests_cannot_see_or_sign_out_devices(app: Application) {
    let (phone, _) = seed(&app).await;

    app.get("/sesion").await.assert_redirect_to("/entrar");
    app.delete(format!("/sesion/dispositivos/{}", phone.device_id))
        .await
        .assert_redirect_to("/entrar");
    app.get("/api/v1/auth/me").token(&phone.token).await.assert_ok();
}

#[laravel::test]
async fn the_budgets_tab_explains_it_is_coming(app: Application) {
    seed(&app).await;

    app.get("/presupuestos")
        .acting_as(&user("ana@example.com").await)
        .await
        .assert_inertia()
        .component("Presupuestos");
}
