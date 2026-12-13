use axum::extract::{Path, State};
use serde_json::Value;

use crate::{
    app::state::AppState,
    dto::admin::*,
    http::error::AppResult,
    http::extract::{JsonBody, QueryParams},
    http::response::{ApiResponse, Paginated},
    http::validation::{Validator, parse_choice},
    middleware::auth::CurrentUser,
    models::{LessonContentBlock, Module, RoleCode, UserStatus},
    services::admin,
};

/// Requires `{ "confirm": true }` in the body of destructive requests.
fn require_confirmation(body: &Value) -> AppResult<()> {
    let mut v = Validator::new(body);
    v.literal_true("confirm");
    v.finish()
}

pub async fn summary(State(state): State<AppState>) -> AppResult<ApiResponse<AdminSummary>> {
    Ok(ApiResponse::ok(admin::summary(&state.db).await?))
}

pub async fn users(State(state): State<AppState>, QueryParams(query): QueryParams) -> AppResult<ApiResponse<Paginated<AdminUserItem>>> {
    Ok(ApiResponse::ok(admin::list_users(&state.db, AdminUsersQuery::parse(&query)?).await?))
}

pub async fn update_user_status(
    State(state): State<AppState>,
    actor: CurrentUser,
    Path(id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<UserStatusChange>> {
    let status = parse_choice::<UserStatus>(body.get("status"))?;
    let change = admin::update_user_status(&state.db, &actor.id, &id, status).await?;
    Ok(ApiResponse::ok(change).message("Đã cập nhật trạng thái người dùng."))
}

pub async fn update_user_role(
    State(state): State<AppState>,
    actor: CurrentUser,
    Path(id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<UserRoleChange>> {
    let role = parse_choice::<RoleCode>(body.get("role"))?;
    let change = admin::update_user_role(&state.db, &actor.id, &id, role).await?;
    Ok(ApiResponse::ok(change).message("Đã cập nhật vai trò người dùng."))
}

pub async fn courses(State(state): State<AppState>, QueryParams(query): QueryParams) -> AppResult<ApiResponse<Paginated<AdminCourseItem>>> {
    Ok(ApiResponse::ok(admin::list_courses(&state.db, AdminCoursesQuery::parse(&query)?).await?))
}

pub async fn create_course(State(state): State<AppState>, JsonBody(body): JsonBody) -> AppResult<ApiResponse<CourseWithRefs>> {
    let course = admin::create_course(&state.db, CourseFields::parse(&body, false)?).await?;
    Ok(ApiResponse::ok(course).message("Đã tạo khóa học.").created())
}

pub async fn update_course(
    State(state): State<AppState>,
    Path(id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<CourseWithRefs>> {
    let course = admin::update_course(&state.db, &id, CourseFields::parse(&body, true)?).await?;
    Ok(ApiResponse::ok(course).message("Đã cập nhật khóa học."))
}

pub async fn create_module(
    State(state): State<AppState>,
    Path(course_id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<Module>> {
    let module = admin::create_module(&state.db, &course_id, ModuleFields::parse(&body, false)?).await?;
    Ok(ApiResponse::ok(module).message("Đã tạo nhánh module.").created())
}

pub async fn update_module(
    State(state): State<AppState>,
    Path(id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<Module>> {
    let module = admin::update_module(&state.db, &id, ModuleFields::parse(&body, true)?).await?;
    Ok(ApiResponse::ok(module).message("Đã cập nhật nhánh module."))
}

pub async fn delete_module(
    State(state): State<AppState>,
    Path(id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<DeletedModule>> {
    require_confirmation(&body)?;
    let deleted = admin::delete_module(&state.db, &id).await?;
    Ok(ApiResponse::ok(deleted).message("Đã xóa nhánh module và các bài học con."))
}

pub async fn lessons(State(state): State<AppState>, QueryParams(query): QueryParams) -> AppResult<ApiResponse<LessonTree>> {
    Ok(ApiResponse::ok(admin::lesson_tree(&state.db, AdminLessonsQuery::parse(&query)?).await?))
}

pub async fn lesson_content(State(state): State<AppState>, Path(id): Path<String>) -> AppResult<ApiResponse<AdminLessonContent>> {
    Ok(ApiResponse::ok(admin::lesson_content(&state.db, &id).await?))
}

pub async fn create_lesson(
    State(state): State<AppState>,
    Path(module_id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<AdminLesson>> {
    let lesson = admin::create_lesson(&state.db, &module_id, LessonFields::parse(&body, false)?).await?;
    Ok(ApiResponse::ok(lesson).message("Đã tạo bài học.").created())
}

pub async fn update_lesson(
    State(state): State<AppState>,
    Path(id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<AdminLesson>> {
    let lesson = admin::update_lesson(&state.db, &id, LessonFields::parse(&body, true)?).await?;
    Ok(ApiResponse::ok(lesson).message("Đã cập nhật bài học."))
}

pub async fn delete_lesson(
    State(state): State<AppState>,
    Path(id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<DeletedItem>> {
    require_confirmation(&body)?;
    let deleted = admin::delete_lesson(&state.db, &id).await?;
    Ok(ApiResponse::ok(deleted).message("Đã xóa bài học và nội dung luyện tập liên quan."))
}

pub async fn create_content_block(
    State(state): State<AppState>,
    Path(lesson_id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<LessonContentBlock>> {
    let block = admin::create_content_block(&state.db, &lesson_id, ContentBlockFields::parse(&body, false)?).await?;
    Ok(ApiResponse::ok(block).message("Đã thêm nội dung bài học.").created())
}

pub async fn update_content_block(
    State(state): State<AppState>,
    Path(id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<LessonContentBlock>> {
    let block = admin::update_content_block(&state.db, &id, ContentBlockFields::parse(&body, true)?).await?;
    Ok(ApiResponse::ok(block).message("Đã cập nhật nội dung bài học."))
}

pub async fn delete_content_block(
    State(state): State<AppState>,
    Path(id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<DeletedItem>> {
    require_confirmation(&body)?;
    let deleted = admin::delete_content_block(&state.db, &id).await?;
    Ok(ApiResponse::ok(deleted).message("Đã xóa nội dung bài học."))
}

pub async fn move_content_block(
    State(state): State<AppState>,
    Path(id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<LessonContentBlock>> {
    let direction = parse_choice::<MoveDirection>(body.get("direction"))?;
    let (block, moved) = admin::move_content_block(&state.db, &id, direction).await?;
    let message = if moved { "Đã sắp xếp nội dung bài học." } else { "Nội dung đã ở vị trí đầu/cuối." };
    Ok(ApiResponse::ok(block).message(message))
}

pub async fn hsk_overview(State(state): State<AppState>) -> AppResult<ApiResponse<Vec<HskOverviewItem>>> {
    Ok(ApiResponse::ok(admin::hsk_overview(&state.db).await?))
}

pub async fn notifications(State(state): State<AppState>) -> AppResult<ApiResponse<AdminNotifications>> {
    Ok(ApiResponse::ok(admin::notifications(&state.db).await?))
}

pub async fn broadcast(State(state): State<AppState>, JsonBody(body): JsonBody) -> AppResult<ApiResponse<BroadcastResult>> {
    let result = admin::broadcast(&state.db, BroadcastInput::parse(&body)?).await?;
    let message = match result.sent {
        0 => "Không có người nhận phù hợp.".to_owned(),
        sent => format!("Đã gửi thông báo cho {sent} người dùng."),
    };
    Ok(ApiResponse::ok(result).message(message))
}
