use laravel::foundation::ApplicationBuilder;
use laravel::head::{Head, Robots};
use laravel::http::middleware::{ConvertEmptyStringsToNull, TrimStrings};
use laravel::{Application, inertia, model};

use crate::http::middleware::HandleInertiaRequests;
use crate::models::User;
use crate::routes;

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_middleware(|middleware, _| {
            // Global input middleware can't be skipped per route, so they move to the `api` group,
            // where the sync push route opts out of them...
            middleware.remove::<TrimStrings>();
            middleware.remove::<ConvertEmptyStringsToNull>();
            middleware.api(|api| {
                api.append(TrimStrings::default());
                api.append(ConvertEmptyStringsToNull::default());
            });
            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests));
            });
        })
        .with_head(|head, _| {
            // The web pages are private: a fixed brand in titles, and never indexed.
            head.defaults(
                Head::new()
                    .title_template("%s · Guaca")
                    .robots([Robots::NoIndex, Robots::NoFollow]),
            );
            for (status, title) in [
                (403, "Sin acceso"),
                (404, "Página no encontrada"),
                (419, "Página vencida"),
                (429, "Demasiados intentos"),
                (500, "Algo salió mal"),
            ] {
                head.error(status, Head::new().title(title));
            }
        })
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .api_prefix("/api/v1")
                .channels(routes::channels::routes)
                .health("/up");
        })
}

pub fn create() -> Application {
    configure().create()
}
