//! HTTP handlers: read the request, validate input, call a service, wrap the result.

pub mod admin;
pub mod auth;
pub mod course;
pub mod learning;
pub mod media;

use axum::{Json, response::IntoResponse};
use serde_json::json;

use crate::http::error::error_body;

pub async fn health() -> impl IntoResponse {
    Json(json!({ "success": true, "message": "HanLearn API is healthy", "data": { "service": "api" } }))
}

pub async fn not_found() -> impl IntoResponse {
    error_body(axum::http::StatusCode::NOT_FOUND, "Không tìm thấy tài nguyên.", None)
}
