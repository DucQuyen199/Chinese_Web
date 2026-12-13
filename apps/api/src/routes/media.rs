use axum::{Router, extract::DefaultBodyLimit, middleware::from_fn_with_state, routing::post};
use tower_http::services::ServeDir;

use crate::{app::state::AppState, handlers::media, middleware::auth::require_admin, services::media::MAX_UPLOAD_BYTES};

pub fn router(state: &AppState) -> Router<AppState> {
    let upload = post(media::upload)
        .layer(DefaultBodyLimit::max(MAX_UPLOAD_BYTES as usize + 1024 * 1024))
        .route_layer(from_fn_with_state(state.clone(), require_admin));
    Router::new().route("/upload", upload).nest_service("/files", ServeDir::new(&state.config.upload_dir))
}
