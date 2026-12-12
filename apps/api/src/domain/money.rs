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
}
