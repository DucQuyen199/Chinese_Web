//! Request extractors that hand untyped input to [`crate::http::validation`].

use axum::{
    body::Bytes,
    extract::{FromRequest, FromRequestParts, Request},
    http::{StatusCode, header::CONTENT_TYPE, request::Parts},
};
use serde_json::{Map, Value};

use crate::http::error::AppError;

/// JSON request body. A missing body, or one that is not `application/json`,
/// reads as an empty object, so validation reports the missing fields.
pub struct JsonBody(pub Value);

impl<S: Send + Sync> FromRequest<S> for JsonBody {
    type Rejection = AppError;

    async fn from_request(req: Request, state: &S) -> Result<Self, Self::Rejection> {
        let is_json = req
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|value| value.to_str().ok())
            .map(|value| value.split(';').next().unwrap_or_default().trim().to_ascii_lowercase())
            .is_some_and(|mime| mime == "application/json" || mime.ends_with("+json"));

        let bytes = Bytes::from_request(req, state).await.map_err(|rejection| {
            if rejection.status() == StatusCode::PAYLOAD_TOO_LARGE {
                AppError::new(StatusCode::PAYLOAD_TOO_LARGE, "Dữ liệu gửi lên quá lớn.")
            } else {
                AppError::bad_request("Không đọc được dữ liệu gửi lên.")
            }
        })?;

        if !is_json || bytes.iter().all(u8::is_ascii_whitespace) {
            return Ok(Self(Value::Object(Map::new())));
        }
        match serde_json::from_slice::<Value>(&bytes) {
            Ok(value @ (Value::Object(_) | Value::Array(_))) => Ok(Self(value)),
            _ => Err(AppError::bad_request("Dữ liệu JSON không hợp lệ.")),
        }
    }
}

/// Query string as a JSON object of strings (first value wins for repeated keys).
pub struct QueryParams(pub Value);

impl<S: Send + Sync> FromRequestParts<S> for QueryParams {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        let mut map = Map::new();
        if let Some(query) = parts.uri.query() {
            for (key, value) in url::form_urlencoded::parse(query.as_bytes()) {
                map.entry(key.into_owned()).or_insert_with(|| Value::String(value.into_owned()));
            }
        }
        Ok(Self(Value::Object(map)))
    }
}
