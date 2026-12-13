//! UTC timestamps as stored in `TIMESTAMP(3)` columns.

use chrono::{NaiveDateTime, Utc};
use serde::{Serialize, Serializer};

/// A UTC point in time read from a `TIMESTAMP(3)` column.
///
/// Serialized as `2026-01-31T08:15:00.000Z`, the format the web client already parses.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, sqlx::Type)]
#[sqlx(transparent)]
pub struct Timestamp(pub NaiveDateTime);

impl Timestamp {
    pub fn now() -> Self {
        Self(Utc::now().naive_utc())
    }

    /// Calendar day (`YYYY-MM-DD`) in UTC.
    pub fn date_key(&self) -> String {
        self.0.format("%Y-%m-%d").to_string()
    }
}

impl Serialize for Timestamp {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.collect_str(&self.0.format("%Y-%m-%dT%H:%M:%S%.3fZ"))
    }
}

#[cfg(test)]
mod tests {
    use chrono::NaiveDate;

    use super::*;

    #[test]
    fn serializes_as_iso_8601_with_milliseconds() {
        let at = NaiveDate::from_ymd_opt(2026, 1, 31).unwrap().and_hms_milli_opt(8, 15, 0, 42).unwrap();
        assert_eq!(serde_json::to_string(&Timestamp(at)).unwrap(), "\"2026-01-31T08:15:00.042Z\"");
    }
}
