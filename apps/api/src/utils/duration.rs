//! Parses `jsonwebtoken`-style durations such as `15m`, `30d`, `2 hours` or `3600`.

use chrono::Duration;

/// A bare number is read as seconds; a number with a unit uses that unit
/// (`ms`, `s`, `m`, `h`, `d`, `w`, `y` and their long forms).
pub fn parse_duration(input: &str) -> Option<Duration> {
    let input = input.trim();
    if let Ok(seconds) = input.parse::<i64>() {
        return (seconds > 0).then(|| Duration::seconds(seconds));
    }
    let split = input.find(|c: char| !(c.is_ascii_digit() || c == '.'))?;
    let (number, unit) = input.split_at(split);
    let amount: f64 = number.parse().ok()?;
    let unit_ms: f64 = match unit.trim().to_ascii_lowercase().as_str() {
        "ms" | "msec" | "msecs" | "millisecond" | "milliseconds" => 1.0,
        "s" | "sec" | "secs" | "second" | "seconds" => 1_000.0,
        "m" | "min" | "mins" | "minute" | "minutes" => 60_000.0,
        "h" | "hr" | "hrs" | "hour" | "hours" => 3_600_000.0,
        "d" | "day" | "days" => 86_400_000.0,
        "w" | "week" | "weeks" => 604_800_000.0,
        "y" | "yr" | "yrs" | "year" | "years" => 31_557_600_000.0,
        _ => return None,
    };
    let millis = (amount * unit_ms).round() as i64;
    (millis > 0).then(|| Duration::milliseconds(millis))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_common_formats() {
        assert_eq!(parse_duration("15m"), Some(Duration::minutes(15)));
        assert_eq!(parse_duration("30d"), Some(Duration::days(30)));
        assert_eq!(parse_duration("2 hours"), Some(Duration::hours(2)));
        assert_eq!(parse_duration("3600"), Some(Duration::seconds(3600)));
        assert_eq!(parse_duration("1.5h"), Some(Duration::minutes(90)));
    }

    #[test]
    fn rejects_invalid_values() {
        assert_eq!(parse_duration(""), None);
        assert_eq!(parse_duration("abc"), None);
        assert_eq!(parse_duration("10 parsecs"), None);
        assert_eq!(parse_duration("0"), None);
    }
}
