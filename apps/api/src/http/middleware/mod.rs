mod handle_inertia_requests;

use laravel::http::middleware::Throttle;
use laravel::http::{Next, Request, Response, middleware};

pub use handle_inertia_requests::HandleInertiaRequests;

/// Attempts allowed per minute for each email address and IP address on register and login.
const CREDENTIAL_ATTEMPTS_PER_MINUTE: u32 = 5;

#[laravel::input]
struct CredentialAttempt {
    email: Option<String>,
}

/// Counts every register or login attempt, valid or not, per route, email address and IP address.
#[middleware]
pub async fn throttle_credentials(mut request: Request, next: Next) -> laravel::Result<Response> {
    request.load_input().await?;

    let email = request
        .parse::<CredentialAttempt>()
        .ok()
        .and_then(|attempt| attempt.email)
        .unwrap_or_default()
        .to_lowercase();
    let key = format!("{email}|{}", request.ip());
    let bucket = format!("credentials:{}", request.path());

    Throttle::per_minute(CREDENTIAL_ATTEMPTS_PER_MINUTE)
        .bucket(bucket)
        .by(key)
        .handle(request, next)
        .await
}
