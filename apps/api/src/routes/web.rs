use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::web::{accounts, home, movements, sessions};
use crate::http::middleware::throttle_credentials;

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/entrar", sessions::create);
        route.post("/entrar", sessions::store).middleware(throttle_credentials);
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/", home::show);
        route.get("/movimientos", movements::index);
        route.get("/movimientos/nuevo", movements::create);
        route.post("/movimientos", movements::store);
        route.get("/cuentas", accounts::index);
        route.post("/salir", sessions::destroy);
    });

    route.fallback(async || laravel::abort(404));
}
