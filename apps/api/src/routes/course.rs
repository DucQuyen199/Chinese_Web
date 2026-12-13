use axum::{
    Router,
    routing::{get, post},
};

use crate::{app::state::AppState, handlers::course};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/", get(course::list))
        .route("/{slug}", get(course::detail))
        .route("/lessons/{id}", get(course::lesson))
        .route("/lessons/{id}/complete", post(course::complete))
}
