//! URL layout of the API. Everything except `/health` lives under `/api/v1`.

mod admin;
mod auth;
mod course;
mod learning;
mod media;
mod progress;
mod study;

use axum::Router;

use crate::app::state::AppState;

pub fn api_router(state: &AppState) -> Router<AppState> {
    Router::new()
        .nest("/courses", course::router())
        .route("/study/{lang}/terms", axum::routing::get(study::terms))
        .route("/study/{lang}/{kind}/{num}", axum::routing::get(study::item))
        .merge(learning::router())
        .route("/language-progress", axum::routing::get(progress::get_all).post(progress::save))
        .route_layer(axum::middleware::from_fn_with_state(
            state.clone(),
            crate::middleware::auth::require_student,
        ))
        .route("/study-preview/{name}", axum::routing::get(study::preview))
        .nest("/auth", auth::router())
        .nest("/media", media::router(state))
        .nest("/admin", admin::router(state))
}
