use axum::{
    Router,
    routing::{get, post},
};

use crate::{app::state::AppState, handlers::learning};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/dashboard", get(learning::dashboard))
        .route("/vocabularies", get(learning::vocabulary))
        .route("/reviews/due", get(learning::due_reviews))
        .route("/reviews/{id}", post(learning::review))
        .route("/statistics", get(learning::statistics))
        .route("/leaderboard", get(learning::leaderboard))
        .route("/skills/{type}", get(learning::skill))
        .route("/characters", get(learning::characters))
        .route("/radicals", get(learning::radicals))
        .route("/grammar", get(learning::grammar))
        .route("/hsk", get(learning::hsk))
}
