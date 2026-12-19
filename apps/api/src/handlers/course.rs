use axum::extract::{Path, State};

use crate::{
    app::state::AppState,
    dto::course::{CourseDetail, CourseListItem, CourseListQuery, LessonDetail},
    http::error::AppResult,
    http::extract::QueryParams,
    http::response::{ApiResponse, Paginated},
    middleware::auth::{CurrentUser, MaybeUser},
    models::UserLessonProgress,
    services::course,
};

pub async fn list(State(state): State<AppState>, QueryParams(query): QueryParams) -> AppResult<ApiResponse<Paginated<CourseListItem>>> {
    let query = CourseListQuery::parse(&query)?;
    Ok(ApiResponse::ok(course::list_courses(&state.db, query).await?))
}

pub async fn detail(State(state): State<AppState>, user: MaybeUser, Path(slug): Path<String>) -> AppResult<ApiResponse<CourseDetail>> {
    Ok(ApiResponse::ok(course::get_course_by_slug(&state.db, &slug, user.id()).await?))
}

pub async fn lesson(
    State(state): State<AppState>,
    user: MaybeUser,
    Path(id): Path<String>,
    QueryParams(query): QueryParams,
) -> AppResult<ApiResponse<LessonDetail>> {
    let section = query["section"]
        .as_str()
        .map(|s| {
            s.parse::<u8>().ok().filter(|v| *v <= 6).ok_or_else(|| crate::http::error::AppError::bad_request("Mục bài học không hợp lệ."))
        })
        .transpose()?;
    Ok(ApiResponse::ok(course::get_lesson(&state.db, &id, user.id(), section).await?))
}

pub async fn complete(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(id): Path<String>,
) -> AppResult<ApiResponse<UserLessonProgress>> {
    let progress = course::complete_lesson(&state.db, &user.id, &id).await?;
    Ok(ApiResponse::ok(progress).message("Đã lưu tiến độ."))
}
