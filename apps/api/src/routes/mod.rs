//! URL layout of the API. Everything except `/health` lives under `/api/v1`.

mod admin;
mod auth;
mod course;
mod learning;
mod media;
mod progress;

use axum::Router;

use crate::app::state::AppState;

pub fn api_router(state: &AppState) -> Router<AppState> {
    Router::new()
        .nest("/courses", course::router())
        .merge(learning::router())
        .route("/language-progress", axum::routing::get(progress::get_all).post(progress::save))
        .route_layer(axum::middleware::from_fn_with_state(
            state.clone(),
            crate::middleware::auth::require_student,
        ))
        .nest("/auth", auth::router())
        .nest("/media", media::router(state))
        .nest("/admin", admin::router(state))
}