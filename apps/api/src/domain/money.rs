//! Money amounts: an integer in the currency's minor unit plus an ISO 4217 code, never a float.

use std::fmt;

use serde::{Deserialize, Deserializer, Serialize, Serializer, de};

/// An amount in its currency's minor unit (cents for USD, pesos for COP). The ISO 4217 code
/// travels next to it in its own `currency` field.
///
/// JSON carries it as a string of digits, because JavaScript numbers lose precision past 2^53.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Money(pub i64);

impl Money {
    /// Parses an optional minus sign followed by digits, rejecting decimals, spaces and overflow.
    pub fn parse(text: &str) -> Option<Self> {
        let digits = text.strip_prefix('-').unwrap_or(text);

        if digits.is_empty() || !digits.bytes().all(|byte| byte.is_ascii_digit()) {
            return None;
        }

        text.parse().ok().map(Self)
    }
}

impl fmt::Display for Money {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(f)
    }
}

impl Serialize for Money {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.collect_str(self)
    }
}

impl<'de> Deserialize<'de> for Money {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;

        Self::parse(&text).ok_or_else(|| de::Error::custom("expected a whole number of minor units as a string"))
    }
}

/// Whether `code` looks like an ISO 4217 currency code: three uppercase ASCII letters.
pub fn is_currency_code(code: &str) -> bool {
    code.len() == 3 && code.bytes().all(|byte| byte.is_ascii_uppercase())
}

/// Minor-unit digits per ISO 4217 for the currencies Guaca handles (mirrors the app's money module).
pub fn minor_digits(currency: &str) -> Option<u32> {
    match currency {
        "COP" | "USD" | "EUR" | "MXN" => Some(2),
        "CLP" | "JPY" => Some(0),
        _ => None,
    }
}

/// Why typed text is not an amount, worded for the person who typed it.
#[derive(Debug, PartialEq, Eq)]
pub enum TypedAmountError {
    Invalid,
    NoDecimals,
    TooManyDecimals(u32),
}

impl fmt::Display for TypedAmountError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Invalid => f.write_str("Escribe un monto válido"),
            Self::NoDecimals => f.write_str("Esta moneda no lleva decimales"),
            Self::TooManyDecimals(digits) => write!(f, "Usa máximo {digits} decimales"),
        }
    }
}

/// Reads what a person types, as the app does: `1.320.000`, `$ 45.000`, `120,50`, `45000 COP`.
/// Dots separate thousands and a comma separates decimals (es-CO). The sign is kept.
pub fn parse_typed(text: &str, currency: &str) -> Result<Money, TypedAmountError> {
    let digits = minor_digits(currency).ok_or(TypedAmountError::Invalid)?;

    let cleaned: String = text
        .chars()
        .filter(|c| !c.is_whitespace() && *c != '$')
        .collect::<String>()
        .to_uppercase();
    let cleaned = cleaned.strip_suffix(currency).unwrap_or(&cleaned);

    let (negative, unsigned) = match cleaned.chars().next() {
        Some('-' | '\u{2212}') => (true, &cleaned[cleaned.chars().next().map_or(0, char::len_utf8)..]),
        Some('+') => (false, &cleaned[1..]),
        _ => (false, cleaned),
    };

    let (whole, fraction) = unsigned.split_once(',').unwrap_or((unsigned, ""));
    if !is_whole_part(whole) || (unsigned.contains(',') && !is_digits(fraction)) {
        return Err(TypedAmountError::Invalid);
    }

    let fraction_len = u32::try_from(fraction.len()).map_err(|_| TypedAmountError::Invalid)?;
    if fraction_len > digits {
        return Err(if digits == 0 {
            TypedAmountError::NoDecimals
        } else {
            TypedAmountError::TooManyDecimals(digits)
        });
    }

    let mut minor_text = whole.replace('.', "");
    minor_text.push_str(fraction);
    minor_text.extend(std::iter::repeat_n('0', (digits - fraction_len) as usize));

    let minor: i64 = minor_text.parse().map_err(|_| TypedAmountError::Invalid)?;
    Ok(Money(if negative { -minor } else { minor }))
}

fn is_digits(text: &str) -> bool {
    !text.is_empty() && text.bytes().all(|byte| byte.is_ascii_digit())
}

/// `1320000`, or `1.320.000` with groups of exactly three digits after the first.
fn is_whole_part(text: &str) -> bool {
    if !text.contains('.') {
        return is_digits(text);
    }

    let mut groups = text.split('.');
    let first = groups.next().unwrap_or_default();
    is_digits(first) && first.len() <= 3 && groups.all(|group| group.len() == 3 && is_digits(group))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_whole_numbers_of_any_sign() {
        assert_eq!(Money::parse("0"), Some(Money(0)));
        assert_eq!(Money::parse("-1500"), Some(Money(-1500)));
        assert_eq!(Money::parse("9223372036854775807"), Some(Money(i64::MAX)));
        assert_eq!(Money::parse("-9223372036854775808"), Some(Money(i64::MIN)));
    }

    #[test]
    fn rejects_decimals_signs_spaces_and_overflow() {
        for text in [
            "",
            "-",
            "+5",
            "1.5",
            "1e3",
            " 1",
            "1 ",
            "9223372036854775808",
            "abc",
            "--1",
        ] {
            assert_eq!(Money::parse(text), None, "{text:?} should not parse");
        }
    }

    #[test]
    fn travels_as_a_json_string() {
        let amount = Money(9_007_199_254_740_993);

        assert_eq!(serde_json::to_string(&amount).unwrap(), "\"9007199254740993\"");
        assert_eq!(serde_json::from_str::<Money>("\"9007199254740993\"").unwrap(), amount);
        assert!(serde_json::from_str::<Money>("12").is_err());
    }

    #[test]
    fn currency_codes_are_three_uppercase_letters() {
        assert!(is_currency_code("COP"));
        assert!(!is_currency_code("cop"));
        assert!(!is_currency_code("CO"));
        assert!(!is_currency_code("COPE"));
    }
    #[test]
    fn reads_typed_amounts_like_the_app() {
        assert_eq!(parse_typed("1.320.000", "COP"), Ok(Money(132_000_000)));
        assert_eq!(parse_typed("$ 45.000", "COP"), Ok(Money(4_500_000)));
        assert_eq!(parse_typed("120,50", "USD"), Ok(Money(12_050)));
        assert_eq!(parse_typed("45000 cop", "COP"), Ok(Money(4_500_000)));
        assert_eq!(parse_typed("\u{2212}1.000", "COP"), Ok(Money(-100_000)));
        assert_eq!(parse_typed("-7", "CLP"), Ok(Money(-7)));
        assert_eq!(parse_typed("0,5", "COP"), Ok(Money(50)));
    }

    #[test]
    fn rejects_typed_text_that_is_not_an_amount() {
        for text in ["", "abc", "1.32", "1..000", "1,2,3", ",5", "1.000,", "12.3456", "1e3"] {
            assert_eq!(parse_typed(text, "COP"), Err(TypedAmountError::Invalid), "{text:?}");
        }
        assert_eq!(parse_typed("10", "XXX"), Err(TypedAmountError::Invalid));
        assert_eq!(
            parse_typed("99999999999999999999", "COP"),
            Err(TypedAmountError::Invalid)
        );
    }

    #[test]
    fn caps_decimals_per_currency() {
        assert_eq!(parse_typed("1,234", "USD"), Err(TypedAmountError::TooManyDecimals(2)));
        assert_eq!(parse_typed("1,5", "CLP"), Err(TypedAmountError::NoDecimals));
        assert_eq!(
            TypedAmountError::TooManyDecimals(2).to_string(),
            "Usa máximo 2 decimales"
        );
    }
}
