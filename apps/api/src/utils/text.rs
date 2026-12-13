//! String checks and helpers used by validation and queries.

/// `lowercase-words-with-dashes`.
pub fn is_slug(value: &str) -> bool {
    !value.is_empty() && value.split('-').all(|part| !part.is_empty() && part.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit()))
}

/// `#RRGGBB`.
pub fn is_hex_color(value: &str) -> bool {
    value.len() == 7 && value.starts_with('#') && value[1..].bytes().all(|b| b.is_ascii_hexdigit())
}

/// `HSK1` .. `HSK6`.
pub fn is_hsk_level_code(value: &str) -> bool {
    matches!(value, "HSK1" | "HSK2" | "HSK3" | "HSK4" | "HSK5" | "HSK6")
}

/// A site-relative path (`/…`) or an absolute `http(s)://` URL.
pub fn is_media_url(value: &str) -> bool {
    let lower = value.get(..8).unwrap_or(value).to_ascii_lowercase();
    value.starts_with('/') || lower.starts_with("http://") || lower.starts_with("https://")
}

/// Pragmatic e-mail check: `local@domain.tld`, no whitespace.
pub fn is_email(value: &str) -> bool {
    let Some((local, domain)) = value.rsplit_once('@') else { return false };
    !local.is_empty()
        && !value.chars().any(char::is_whitespace)
        && !local.contains('@')
        && domain.contains('.')
        && !domain.starts_with('.')
        && !domain.ends_with('.')
        && !domain.contains("..")
}

/// First `max` characters of `value`.
pub fn truncate_chars(value: &str, max: usize) -> String {
    value.chars().take(max).collect()
}

/// `%value%` pattern for `ILIKE`, with LIKE wildcards in `value` escaped.
pub fn contains_pattern(value: &str) -> String {
    let mut pattern = String::with_capacity(value.len() + 2);
    pattern.push('%');
    for c in value.chars() {
        if matches!(c, '%' | '_' | '\\') {
            pattern.push('\\');
        }
        pattern.push(c);
    }
    pattern.push('%');
    pattern
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugs() {
        assert!(is_slug("hsk-1-core"));
        assert!(!is_slug("HSK-1"));
        assert!(!is_slug("a--b"));
        assert!(!is_slug("-a"));
        assert!(!is_slug(""));
    }

    #[test]
    fn media_urls() {
        assert!(is_media_url("/api/v1/media/files/a.png"));
        assert!(is_media_url("HTTPS://cdn.example.com/a.png"));
        assert!(!is_media_url("ftp://example.com/a.png"));
        assert!(!is_media_url("javascript:alert(1)"));
    }

    #[test]
    fn emails() {
        assert!(is_email("student@hanlearn.local"));
        assert!(!is_email("student@localhost"));
        assert!(!is_email("a b@c.de"));
        assert!(!is_email("@c.de"));
    }

    #[test]
    fn like_patterns_escape_wildcards() {
        assert_eq!(contains_pattern("50%_off"), "%50\\%\\_off%");
    }
}
