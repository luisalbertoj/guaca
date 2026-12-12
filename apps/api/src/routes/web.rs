use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::web::{accounts, budgets, devices, home, movements, profile, registrations, sessions};
use crate::http::middleware::throttle_credentials;

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/entrar", sessions::create);
        route.post("/entrar", sessions::store).middleware(throttle_credentials);
        route.get("/registro", registrations::create);
        route
            .post("/registro", registrations::store)
            .middleware(throttle_credentials);
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/", home::show);
        route.get("/movimientos", movements::index);
        route.get("/movimientos/nuevo", movements::create);
        route.post("/movimientos", movements::store);
        route.get("/cuentas", accounts::index);
        route.get("/cuentas/nueva", accounts::create);
        route.post("/cuentas", accounts::store);
        route.get("/presupuestos", budgets::index);
        route.get("/sesion", profile::show);
        route.delete("/sesion/dispositivos/{device}", devices::destroy);
        route.post("/salir", sessions::destroy);
    });

    route.fallback(async || laravel::abort(404));
}
