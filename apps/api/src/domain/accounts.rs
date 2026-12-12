//! The rules for opening an account, the same as the app's `armarCuenta`.

use super::money::{self, Money};
use super::sync::ACCOUNT_TYPES;

/// New accounts are in pesos, as in the app.
pub const ACCOUNT_CURRENCY: &str = "COP";

/// An account that passed the rules, ready to store.
#[derive(Debug, PartialEq, Eq)]
pub struct AccountDraft {
    pub name: String,
    pub account_type: String,
    pub opening_balance_minor: Money,
    pub statement_day: Option<i32>,
}

/// Which field broke a rule, and what the person reads.
#[derive(Debug, PartialEq, Eq)]
pub struct AccountError {
    pub field: &'static str,
    pub message: String,
}

fn fail(field: &'static str, message: impl Into<String>) -> AccountError {
    AccountError {
        field,
        message: message.into(),
    }
}

/// Checks a typed account. `existing` holds the names of the user's live accounts.
///
/// A credit card's balance is a debt, so it is stored negative whatever sign was typed, and only a
/// credit card keeps a statement day (1 to 31).
pub fn draft(
    name: &str,
    account_type: &str,
    opening_balance: &str,
    statement_day: &str,
    existing: &[String],
) -> Result<AccountDraft, AccountError> {
    let name = name.trim();
    if name.is_empty() {
        return Err(fail("name", "Escribe un nombre para la cuenta"));
    }
    if existing
        .iter()
        .any(|other| other.trim().to_lowercase() == name.to_lowercase())
    {
        return Err(fail("name", "Ya tienes una cuenta con ese nombre"));
    }
    if !ACCOUNT_TYPES.contains(&account_type) {
        return Err(fail("account_type", "Elige el tipo de cuenta"));
    }

    let mut opening = if opening_balance.trim().is_empty() {
        Money(0)
    } else {
        money::parse_typed(opening_balance, ACCOUNT_CURRENCY)
            .map_err(|error| fail("opening_balance", error.to_string()))?
    };

    let is_credit = account_type == "credito";
    let mut day = None;
    if is_credit {
        opening = Money(-opening.0.abs());
        let typed = statement_day.trim();
        if !typed.is_empty() {
            match typed.parse::<i32>() {
                Ok(value) if (1..=31).contains(&value) => day = Some(value),
                _ => return Err(fail("statement_day", "El día de corte va de 1 a 31")),
            }
        }
    }

    Ok(AccountDraft {
        name: name.to_owned(),
        account_type: account_type.to_owned(),
        opening_balance_minor: opening,
        statement_day: day,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn names(list: &[&str]) -> Vec<String> {
        list.iter().map(|name| (*name).to_owned()).collect()
    }

    #[test]
    fn a_savings_account_keeps_its_typed_balance() {
        let account = draft(" Bancolombia ", "ahorros", "$ 1.320.000", "", &[]).unwrap();

        assert_eq!(
            account,
            AccountDraft {
                name: "Bancolombia".to_owned(),
                account_type: "ahorros".to_owned(),
                opening_balance_minor: Money(132_000_000),
                statement_day: None,
            }
        );
    }

    #[test]
    fn a_credit_card_balance_is_a_debt_with_an_optional_statement_day() {
        let card = draft("Visa", "credito", "1.200.000", "15", &[]).unwrap();
        assert_eq!(card.opening_balance_minor, Money(-120_000_000));
        assert_eq!(card.statement_day, Some(15));

        let typed_negative = draft("Master", "credito", "-50.000", "", &[]).unwrap();
        assert_eq!(typed_negative.opening_balance_minor, Money(-5_000_000));
        assert_eq!(typed_negative.statement_day, None);
    }

    #[test]
    fn an_empty_balance_is_zero_and_only_cards_keep_a_statement_day() {
        let cash = draft("Bolsillo", "efectivo", "  ", "15", &[]).unwrap();

        assert_eq!(cash.opening_balance_minor, Money(0));
        assert_eq!(cash.statement_day, None);
    }

    #[test]
    fn each_rule_names_its_field() {
        let field = |result: Result<AccountDraft, AccountError>| result.unwrap_err().field;

        assert_eq!(field(draft("  ", "ahorros", "", "", &[])), "name");
        assert_eq!(field(draft("nequi", "billetera", "", "", &names(&["Nequi "]))), "name");
        assert_eq!(field(draft("CDT", "cdt", "", "", &[])), "account_type");
        assert_eq!(field(draft("Banco", "ahorros", "12,345", "", &[])), "opening_balance");
        assert_eq!(field(draft("Banco", "ahorros", "doce", "", &[])), "opening_balance");
        assert_eq!(field(draft("Visa", "credito", "", "0", &[])), "statement_day");
        assert_eq!(field(draft("Visa", "credito", "", "32", &[])), "statement_day");
        assert_eq!(field(draft("Visa", "credito", "", "quince", &[])), "statement_day");
    }

    #[test]
    fn messages_match_the_app() {
        assert_eq!(
            draft("Nequi", "billetera", "", "", &names(&["NEQUI"]))
                .unwrap_err()
                .message,
            "Ya tienes una cuenta con ese nombre"
        );
        assert_eq!(
            draft("Banco", "ahorros", "12,345", "", &[]).unwrap_err().message,
            "Usa máximo 2 decimales"
        );
    }
}
