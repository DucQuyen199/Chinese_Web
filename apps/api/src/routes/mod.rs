//! URL layout of the API. Everything except `/health` lives under `/api/v1`.

mod admin;
mod auth;
mod course;
mod learning;
mod media;

use axum::Router;

use crate::app::state::AppState;

pub fn api_router(state: &AppState) -> Router<AppState> {
    Router::new()
        .nest("/auth", auth::router())
        .nest("/courses", course::router())
        .nest("/media", media::router(state))
        .nest("/admin", admin::router(state))
        .merge(learning::router())
}
