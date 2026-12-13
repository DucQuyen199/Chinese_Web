use axum::{
    Json,
    extract::{Multipart, State},
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::json;

use crate::{
    app::state::AppState,
    http::error::{AppError, AppResult},
    http::response::ApiResponse,
    services::media,
};

/// `POST /media/upload` (admin): multipart form with a `file` field.
/// Files with a type outside the allow-list are ignored, which reads as "no file".
pub async fn upload(State(state): State<AppState>, mut multipart: Multipart) -> AppResult<Response> {
    let unreadable = |_| AppError::bad_request("Không đọc được dữ liệu tải lên.");
    while let Some(field) = multipart.next_field().await.map_err(unreadable)? {
        if field.name() != Some("file") || field.file_name().is_none() {
            continue;
        }
        let mime_type = field.content_type().unwrap_or_default().to_owned();
        if !media::is_allowed_mime_type(&mime_type) {
            continue;
        }
        let uploaded = media::save_field(field, &state.config.upload_dir, mime_type).await?;
        return Ok(ApiResponse::ok(uploaded).message("Đã tải tệp lên.").created().into_response());
    }
    let body = json!({ "success": false, "message": "Vui lòng chọn một tệp media.", "data": null });
    Ok((StatusCode::BAD_REQUEST, Json(body)).into_response())
}
