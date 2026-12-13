//! Small request validator.
//!
//! Inputs are read as `serde_json::Value` and checked field by field. Errors are
//! collected and returned in the same shape the previous Zod-based API used:
//! `{ "formErrors": [...], "fieldErrors": { "field": [...] } }`, so the web
//! client keeps working unchanged. Numbers are coerced the way `z.coerce.number()`
//! did (query strings and numeric strings are accepted).

use std::collections::BTreeMap;

use serde::Serialize;
use serde_json::{Map, Value};

use crate::http::error::AppError;

#[derive(Debug, Default, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ValidationErrors {
    pub form_errors: Vec<String>,
    pub field_errors: BTreeMap<String, Vec<String>>,
}

impl ValidationErrors {
    pub fn is_empty(&self) -> bool {
        self.form_errors.is_empty() && self.field_errors.is_empty()
    }
}

/// A closed set of string values that can be parsed from input.
pub trait Choice: Sized + Copy {
    const LABELS: &'static [&'static str];
    fn parse(value: &str) -> Option<Self>;
}

/// Value of an input field: absent, explicitly `null`, or a valid value.
#[derive(Debug, Clone, PartialEq)]
pub enum Field<T> {
    Missing,
    Null,
    Value(T),
}

impl<T> Field<T> {
    pub fn value(self) -> Option<T> {
        match self {
            Self::Value(value) => Some(value),
            _ => None,
        }
    }

    pub fn is_missing(&self) -> bool {
        matches!(self, Self::Missing)
    }

    /// For partial updates: `None` = leave unchanged, `Some(None)` = set NULL.
    pub fn patch(self) -> Option<Option<T>> {
        match self {
            Self::Missing => None,
            Self::Null => Some(None),
            Self::Value(value) => Some(Some(value)),
        }
    }

    /// Value of a required field once [`Validator::finish`] has succeeded.
    pub fn required(self) -> T {
        match self {
            Self::Value(value) => value,
            _ => unreachable!("required field accepted without a value"),
        }
    }
}

/// A custom string check and the message reported when it fails.
type Check = (fn(&str) -> bool, &'static str);

/// Rules for a string field. Checks run in the order: trim, length, format.
#[derive(Debug, Clone, Copy, Default)]
pub struct Str {
    optional: bool,
    nullable: bool,
    trim: bool,
    min: Option<usize>,
    max: Option<usize>,
    email: bool,
    check: Option<Check>,
}

impl Str {
    pub fn new() -> Self {
        <Self as Default>::default()
    }
    pub fn optional(mut self) -> Self {
        self.optional = true;
        self
    }
    pub fn nullable(mut self) -> Self {
        self.nullable = true;
        self
    }
    pub fn trim(mut self) -> Self {
        self.trim = true;
        self
    }
    pub fn min(mut self, min: usize) -> Self {
        self.min = Some(min);
        self
    }
    pub fn max(mut self, max: usize) -> Self {
        self.max = Some(max);
        self
    }
    pub fn email(mut self) -> Self {
        self.email = true;
        self
    }
    pub fn check(mut self, check: fn(&str) -> bool, message: &'static str) -> Self {
        self.check = Some((check, message));
        self
    }
}

/// Rules for an integer field (coerced from strings like `z.coerce.number().int()`).
#[derive(Debug, Clone, Copy, Default)]
pub struct Int {
    optional: bool,
    nullable: bool,
    default: Option<i64>,
    positive: bool,
    min: Option<i64>,
    max: Option<i64>,
}

impl Int {
    pub fn new() -> Self {
        <Self as Default>::default()
    }
    pub fn optional(mut self) -> Self {
        self.optional = true;
        self
    }
    pub fn nullable(mut self) -> Self {
        self.nullable = true;
        self
    }
    pub fn default(mut self, value: i64) -> Self {
        self.default = Some(value);
        self
    }
    pub fn positive(mut self) -> Self {
        self.positive = true;
        self
    }
    pub fn min(mut self, min: i64) -> Self {
        self.min = Some(min);
        self
    }
    pub fn max(mut self, max: i64) -> Self {
        self.max = Some(max);
        self
    }
}

pub struct Validator<'a> {
    object: Option<&'a Map<String, Value>>,
    errors: ValidationErrors,
}

impl<'a> Validator<'a> {
    pub fn new(input: &'a Value) -> Self {
        let mut errors = ValidationErrors::default();
        let object = match input {
            Value::Object(map) => Some(map),
            other => {
                errors.form_errors.push(format!("Expected object, received {}", type_name(other)));
                None
            }
        };
        Self { object, errors }
    }

    fn raw(&self, key: &str) -> Option<&'a Value> {
        self.object.and_then(|map| map.get(key))
    }

    fn push(&mut self, key: &str, message: impl Into<String>) {
        self.errors.field_errors.entry(key.to_owned()).or_default().push(message.into());
    }

    pub fn string(&mut self, key: &str, rules: Str) -> Field<String> {
        match self.raw(key) {
            None => {
                if !rules.optional {
                    self.push(key, "Required");
                }
                Field::Missing
            }
            Some(Value::Null) if rules.nullable => Field::Null,
            Some(Value::String(raw)) => {
                let value = if rules.trim { raw.trim().to_owned() } else { raw.clone() };
                let length = value.encode_utf16().count();
                let mut ok = true;
                if let Some(min) = rules.min.filter(|min| length < *min) {
                    self.push(key, format!("String must contain at least {min} character(s)"));
                    ok = false;
                }
                if let Some(max) = rules.max.filter(|max| length > *max) {
                    self.push(key, format!("String must contain at most {max} character(s)"));
                    ok = false;
                }
                if rules.email && !crate::utils::text::is_email(&value) {
                    self.push(key, "Invalid email");
                    ok = false;
                }
                if let Some((check, message)) = rules.check {
                    if !check(&value) {
                        self.push(key, message);
                        ok = false;
                    }
                }
                if ok { Field::Value(value) } else { Field::Missing }
            }
            Some(other) => {
                self.push(key, format!("Expected string, received {}", type_name(other)));
                Field::Missing
            }
        }
    }

    pub fn int(&mut self, key: &str, rules: Int) -> Field<i64> {
        let raw = match self.raw(key) {
            None => match rules.default {
                Some(default) => return Field::Value(default),
                None if rules.optional => return Field::Missing,
                None => &Value::Null,
            },
            Some(Value::Null) if rules.nullable => return Field::Null,
            Some(value) => value,
        };
        // Missing required numbers coerce to NaN, like `Number(undefined)`.
        let number = if self.raw(key).is_none() { f64::NAN } else { coerce_number(raw) };
        if number.is_nan() {
            self.push(key, "Expected number, received nan");
            return Field::Missing;
        }
        if !number.is_finite() || number.fract() != 0.0 {
            self.push(key, "Expected integer, received float");
            return Field::Missing;
        }
        let mut ok = true;
        if rules.positive && number <= 0.0 {
            self.push(key, "Number must be greater than 0");
            ok = false;
        }
        if let Some(min) = rules.min.filter(|min| number < *min as f64) {
            self.push(key, format!("Number must be greater than or equal to {min}"));
            ok = false;
        }
        if let Some(max) = rules.max.filter(|max| number > *max as f64) {
            self.push(key, format!("Number must be less than or equal to {max}"));
            ok = false;
        }
        if ok { Field::Value(number as i64) } else { Field::Missing }
    }

    /// A required value from a closed set.
    pub fn choice<T: Choice>(&mut self, key: &str) -> Field<T> {
        self.choice_inner(key, false, None)
    }

    pub fn optional_choice<T: Choice>(&mut self, key: &str) -> Field<T> {
        self.choice_inner(key, true, None)
    }

    pub fn choice_or<T: Choice>(&mut self, key: &str, default: T) -> Field<T> {
        self.choice_inner(key, true, Some(default))
    }

    fn choice_inner<T: Choice>(&mut self, key: &str, optional: bool, default: Option<T>) -> Field<T> {
        match self.raw(key) {
            None => match default {
                Some(default) => Field::Value(default),
                None => {
                    if !optional {
                        self.push(key, "Required");
                    }
                    Field::Missing
                }
            },
            Some(value) => match parse_choice_value::<T>(value) {
                Ok(choice) => Field::Value(choice),
                Err(message) => {
                    self.push(key, message);
                    Field::Missing
                }
            },
        }
    }

    /// The field must be the JSON literal `true` (used to confirm deletes).
    pub fn literal_true(&mut self, key: &str) {
        if self.raw(key) != Some(&Value::Bool(true)) {
            self.push(key, "Invalid literal value, expected true");
        }
    }

    pub fn finish(self) -> Result<(), AppError> {
        if self.errors.is_empty() { Ok(()) } else { Err(AppError::Validation(self.errors)) }
    }
}

/// Validates a single value (not an object field) against a closed set.
pub fn parse_choice<T: Choice>(value: Option<&Value>) -> Result<T, AppError> {
    let result = match value {
        None => Err("Required".to_owned()),
        Some(value) => parse_choice_value::<T>(value),
    };
    result.map_err(|message| AppError::Validation(ValidationErrors { form_errors: vec![message], field_errors: BTreeMap::new() }))
}

fn parse_choice_value<T: Choice>(value: &Value) -> Result<T, String> {
    let expected = T::LABELS.iter().map(|label| format!("'{label}'")).collect::<Vec<_>>().join(" | ");
    match value {
        Value::String(text) => T::parse(text).ok_or_else(|| format!("Invalid enum value. Expected {expected}, received '{text}'")),
        other => Err(format!("Expected {expected}, received {}", type_name(other))),
    }
}

/// JavaScript `Number(value)` semantics for the inputs a JSON body or query can carry.
fn coerce_number(value: &Value) -> f64 {
    match value {
        Value::Null => 0.0,
        Value::Bool(flag) => f64::from(u8::from(*flag)),
        Value::Number(number) => number.as_f64().unwrap_or(f64::NAN),
        Value::String(text) => {
            let text = text.trim();
            if text.is_empty() {
                0.0
            } else if let Some(hex) = text.strip_prefix("0x").or_else(|| text.strip_prefix("0X")) {
                i64::from_str_radix(hex, 16).map(|n| n as f64).unwrap_or(f64::NAN)
            } else {
                match text {
                    "Infinity" | "+Infinity" => f64::INFINITY,
                    "-Infinity" => f64::NEG_INFINITY,
                    _ if text.chars().any(|c| c.is_ascii_alphabetic() && c != 'e' && c != 'E') => f64::NAN,
                    _ => text.parse().unwrap_or(f64::NAN),
                }
            }
        }
        Value::Array(items) if items.is_empty() => 0.0,
        Value::Array(items) if items.len() == 1 => coerce_number(&items[0]),
        _ => f64::NAN,
    }
}

fn type_name(value: &Value) -> &'static str {
    match value {
        Value::Null => "null",
        Value::Bool(_) => "boolean",
        Value::Number(_) => "number",
        Value::String(_) => "string",
        Value::Array(_) => "array",
        Value::Object(_) => "object",
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    crate::string_enum! {
        enum Color { Red => "RED", Blue => "BLUE" }
    }

    fn field_errors(result: Result<(), AppError>) -> BTreeMap<String, Vec<String>> {
        match result {
            Err(AppError::Validation(errors)) => errors.field_errors,
            other => panic!("expected validation error, got {other:?}"),
        }
    }

    #[test]
    fn strings_are_trimmed_and_length_checked() {
        let input = json!({ "name": "  ab  ", "short": "a" });
        let mut v = Validator::new(&input);
        assert_eq!(v.string("name", Str::new().trim().min(2)), Field::Value("ab".into()));
        v.string("short", Str::new().min(2));
        v.string("absent", Str::new());
        let errors = field_errors(v.finish());
        assert_eq!(errors["short"], ["String must contain at least 2 character(s)"]);
        assert_eq!(errors["absent"], ["Required"]);
    }

    #[test]
    fn nullable_and_optional_fields() {
        let input = json!({ "a": null, "b": null });
        let mut v = Validator::new(&input);
        assert_eq!(v.string("a", Str::new().optional().nullable()), Field::Null);
        assert_eq!(v.string("missing", Str::new().optional()), Field::Missing);
        v.string("b", Str::new().optional());
        assert_eq!(field_errors(v.finish())["b"], ["Expected string, received null"]);
    }

    #[test]
    fn integers_are_coerced() {
        let input = json!({ "page": "3", "limit": "abc", "hours": 2.5, "count": 0 });
        let mut v = Validator::new(&input);
        assert_eq!(v.int("page", Int::new().positive().default(1)), Field::Value(3));
        assert_eq!(v.int("size", Int::new().default(20)), Field::Value(20));
        v.int("limit", Int::new());
        v.int("hours", Int::new());
        v.int("count", Int::new().positive());
        let errors = field_errors(v.finish());
        assert_eq!(errors["limit"], ["Expected number, received nan"]);
        assert_eq!(errors["hours"], ["Expected integer, received float"]);
        assert_eq!(errors["count"], ["Number must be greater than 0"]);
    }

    #[test]
    fn choices_and_literals() {
        let input = json!({ "color": "GREEN", "confirm": false });
        let mut v = Validator::new(&input);
        assert_eq!(v.choice_or("other", Color::Red), Field::Value(Color::Red));
        v.choice::<Color>("color");
        v.literal_true("confirm");
        let errors = field_errors(v.finish());
        assert_eq!(errors["color"], ["Invalid enum value. Expected 'RED' | 'BLUE', received 'GREEN'"]);
        assert_eq!(errors["confirm"], ["Invalid literal value, expected true"]);
        let empty = json!({});
        let mut missing = Validator::new(&empty);
        missing.literal_true("confirm");
        assert_eq!(field_errors(missing.finish())["confirm"], ["Invalid literal value, expected true"]);
        assert!(parse_choice::<Color>(Some(&json!("BLUE"))).is_ok());
    }
}
