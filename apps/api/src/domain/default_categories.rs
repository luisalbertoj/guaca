//! The categories every new account starts with.
//!
//! They mirror the app's `categorias-iniciales.ts`, ids included: those ids are fixed and shared
//! by every device, so an account created on the web and a phone that seeded its own defaults end
//! up with one «Mercado», not two. Never change an id.

pub struct DefaultCategory {
    pub id: &'static str,
    pub name: &'static str,
    pub kind: &'static str,
    pub icon: &'static str,
    pub color: &'static str,
}

pub const DEFAULT_CATEGORIES: [DefaultCategory; 8] = [
    category(
        "0193c0de-0000-7000-8000-000000000001",
        "Transporte",
        "gasto",
        "car",
        "cielo",
    ),
    category(
        "0193c0de-0000-7000-8000-000000000002",
        "Mercado",
        "gasto",
        "shopping-cart",
        "limon",
    ),
    category(
        "0193c0de-0000-7000-8000-000000000003",
        "Restaurantes",
        "gasto",
        "fork-knife",
        "mandarina",
    ),
    category(
        "0193c0de-0000-7000-8000-000000000004",
        "Servicios",
        "gasto",
        "lightning",
        "cielo",
    ),
    category(
        "0193c0de-0000-7000-8000-000000000005",
        "Ocio",
        "gasto",
        "game-controller",
        "guayaba",
    ),
    category(
        "0193c0de-0000-7000-8000-000000000006",
        "Vivienda",
        "gasto",
        "house",
        "mandarina",
    ),
    category(
        "0193c0de-0000-7000-8000-000000000007",
        "Salario",
        "ingreso",
        "briefcase",
        "limon",
    ),
    category(
        "0193c0de-0000-7000-8000-000000000008",
        "Otros ingresos",
        "ingreso",
        "tag",
        "lulo",
    ),
];

const fn category(
    id: &'static str,
    name: &'static str,
    kind: &'static str,
    icon: &'static str,
    color: &'static str,
) -> DefaultCategory {
    DefaultCategory {
        id,
        name,
        kind,
        icon,
        color,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The app's list, read at compile time, so the two can't drift apart unnoticed.
    const APP_DEFAULTS: &str = include_str!("../../../mobile/src/db/categorias-iniciales.ts");

    #[test]
    fn every_default_matches_the_apps_line_for_line() {
        let app_lines: Vec<&str> = APP_DEFAULTS
            .lines()
            .map(str::trim)
            .filter(|line| line.starts_with("{ id: '"))
            .collect();

        assert_eq!(app_lines.len(), DEFAULT_CATEGORIES.len());
        for (line, category) in app_lines.iter().zip(&DEFAULT_CATEGORIES) {
            let expected = format!(
                "{{ id: '{}', name: '{}', kind: '{}', icon: '{}', color: '{}' }},",
                category.id, category.name, category.kind, category.icon, category.color
            );
            assert_eq!(*line, expected);
        }
    }
}
