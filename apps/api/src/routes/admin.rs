use axum::{
    Router,
    middleware::from_fn_with_state,
    routing::{get, patch, post},
};

use crate::{app::state::AppState, handlers::admin, middleware::auth::require_admin};

/// All admin routes require an `admin` role.
pub fn router(state: &AppState) -> Router<AppState> {
    Router::new()
        .route("/summary", get(admin::summary))
        .route("/users", get(admin::users))
        .route("/users/{id}/status", patch(admin::update_user_status))
        .route("/users/{id}/role", patch(admin::update_user_role))
        .route("/courses", get(admin::courses).post(admin::create_course))
        .route("/courses/{id}", patch(admin::update_course))
        .route("/courses/{id}/modules", post(admin::create_module))
        .route("/modules/{id}", patch(admin::update_module).delete(admin::delete_module))
        .route("/modules/{id}/lessons", post(admin::create_lesson))
        .route("/lessons", get(admin::lessons))
        .route("/lessons/{id}", patch(admin::update_lesson).delete(admin::delete_lesson))
        .route("/lessons/{id}/content", get(admin::lesson_content))
        .route("/lessons/{id}/content-blocks", post(admin::create_content_block))
        .route("/content-blocks/{id}", patch(admin::update_content_block).delete(admin::delete_content_block))
        .route("/content-blocks/{id}/move", post(admin::move_content_block))
        .route("/hsk", get(admin::hsk_overview))
        .route("/notifications", get(admin::notifications))
        .route("/notifications/broadcast", post(admin::broadcast))
        .route_layer(from_fn_with_state(state.clone(), require_admin))
}
