//! Application error type and its JSON representation.

use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::{Value, json};

use crate::http::validation::ValidationErrors;

pub type AppResult<T> = Result<T, AppError>;

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    /// An expected failure with a message meant for the user.
    #[error("{message}")]
    Http { status: StatusCode, message: String },
    /// Request data failed validation (HTTP 422).
    #[error("validation failed")]
    Validation(ValidationErrors),
    #[error(transparent)]
    Database(#[from] sqlx::Error),
    #[error(transparent)]
    Internal(#[from] anyhow::Error),
}

impl AppError {
    pub fn new(status: StatusCode, message: impl Into<String>) -> Self {
        Self::Http { status, message: message.into() }
    }

    pub fn bad_request(message: impl Into<String>) -> Self {
        Self::new(StatusCode::BAD_REQUEST, message)
    }

    pub fn unauthorized(message: impl Into<String>) -> Self {
        Self::new(StatusCode::UNAUTHORIZED, message)
    }

    pub fn forbidden(message: impl Into<String>) -> Self {
        Self::new(StatusCode::FORBIDDEN, message)
    }

    pub fn not_found(message: impl Into<String>) -> Self {
        Self::new(StatusCode::NOT_FOUND, message)
    }

    pub fn conflict(message: impl Into<String>) -> Self {
        Self::new(StatusCode::CONFLICT, message)
    }
}

/// Body shared by every error response: `{ success: false, message, errors? }`.
pub fn error_body(status: StatusCode, message: &str, errors: Option<Value>) -> Response {
    let mut body = json!({ "success": false, "message": message });
    if let Some(errors) = errors {
        body["errors"] = errors;
    }
    (status, Json(body)).into_response()
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        match self {
            Self::Http { status, message } => error_body(status, &message, None),
            Self::Validation(errors) => error_body(
                StatusCode::UNPROCESSABLE_ENTITY,
                "Dữ liệu chưa hợp lệ.",
                Some(serde_json::to_value(errors).unwrap_or(Value::Null)),
            ),
            Self::Database(error) => database_error(error),
            Self::Internal(error) => {
                tracing::error!(error = ?error, "unhandled error");
                internal_error()
            }
        }
    }
}

fn database_error(error: sqlx::Error) -> Response {
    if let sqlx::Error::RowNotFound = error {
        return error_body(StatusCode::NOT_FOUND, "Không tìm thấy tài nguyên.", None);
    }
    if let Some(db_error) = error.as_database_error() {
        match db_error.code().as_deref() {
            // unique_violation
            Some("23505") => return error_body(StatusCode::CONFLICT, "Dữ liệu đã tồn tại, vui lòng chọn giá trị khác.", None),
            // foreign_key_violation
            Some("23503") => return error_body(StatusCode::NOT_FOUND, "Không tìm thấy dữ liệu liên quan.", None),
            _ => {}
        }
    }
    tracing::error!(error = ?error, "database error");
    internal_error()
}

fn internal_error() -> Response {
    error_body(StatusCode::INTERNAL_SERVER_ERROR, "Đã có lỗi xảy ra. Vui lòng thử lại.", None)
}
