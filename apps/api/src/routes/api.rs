use laravel::auth::Authenticate;
use laravel::http::middleware::{ConvertEmptyStringsToNull, TrimStrings};
use laravel::prelude::*;

use crate::http::guards::ApiTokens;
use crate::http::handlers::auth::{devices, profile, registrations, sessions};
use crate::http::handlers::health;
use crate::http::handlers::sync::{changes, pushes};
use crate::http::middleware::throttle_credentials;

pub fn routes(route: &mut Router) {
    route.get("/health", health::show);

    route.prefix("/auth").group(|route| {
        route.middleware(throttle_credentials).group(|route| {
            route.post("/register", registrations::store);
            route.post("/login", sessions::store);
        });

        route.middleware(Authenticate::via::<ApiTokens>()).group(|route| {
            route.post("/logout", sessions::destroy);
            route.get("/me", profile::show);
            route.get("/devices", devices::index);
            route.delete("/devices/{device}", devices::destroy);
        });
    });

    route
        .prefix("/sync")
        .middleware(Authenticate::via::<ApiTokens>())
        .group(|route| {
            // Synced rows must come back byte for byte, so their strings are neither trimmed nor nulled...
            route
                .post("/push", pushes::store)
                .without_middleware::<TrimStrings>()
                .without_middleware::<ConvertEmptyStringsToNull>();
            route.get("/pull", changes::index);
        });
}
