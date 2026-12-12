use app::http::handlers::health::VERSION;
use laravel::http::Method;
use laravel::testing::prelude::*;

const WEB: &str = "https://guaca-web.example.workers.dev";

fn with_allowed_origins() -> Application {
    app::testing::configure()
        .with_env("CORS_ALLOWED_ORIGINS", format!("{WEB}, http://localhost:8081"))
        .create()
}

#[laravel::test]
async fn health_reports_status_and_version(app: Application) {
    assert!(!VERSION.is_empty());

    app.get("/api/v1/health")
        .await
        .assert_ok()
        .assert_json(json!({ "status": "ok", "version": VERSION }));
}

#[laravel::test(app = with_allowed_origins)]
async fn an_allowed_origin_may_read_the_api(app: Application) {
    app.get("/api/v1/health")
        .header("origin", WEB)
        .await
        .assert_ok()
        .assert_header("access-control-allow-origin", WEB);
}

#[laravel::test(app = with_allowed_origins)]
async fn an_unknown_origin_gets_no_cors_headers(app: Application) {
    app.get("/api/v1/health")
        .header("origin", "https://evil.example.com")
        .await
        .assert_header_missing("access-control-allow-origin");
}

#[laravel::test(app = with_allowed_origins)]
async fn a_preflight_from_an_allowed_origin_succeeds(app: Application) {
    let response = app
        .request(Method::OPTIONS, "/api/v1/health")
        .header("origin", "http://localhost:8081")
        .header("access-control-request-method", "GET")
        .header("access-control-request-headers", "authorization, content-type")
        .await;

    assert!(
        response.status().is_success(),
        "preflight status: {}",
        response.status()
    );
    response.assert_header("access-control-allow-origin", "http://localhost:8081");
}

fn without_allowed_origins() -> Application {
    app::testing::configure().with_env("CORS_ALLOWED_ORIGINS", "").create()
}

#[laravel::test(app = without_allowed_origins)]
async fn without_configured_origins_no_origin_is_allowed(app: Application) {
    app.get("/api/v1/health")
        .header("origin", WEB)
        .await
        .assert_header_missing("access-control-allow-origin");
}
