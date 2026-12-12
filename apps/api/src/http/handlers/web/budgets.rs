use laravel::head::{self, Head};
use laravel::inertia::{self, Page};

/// The app's budgets tab is still an empty state (hito 3); the web mirrors it.
pub async fn index() -> Page {
    head::merge(Head::new().title("Presupuestos"));
    inertia::render("Presupuestos", ())
}
