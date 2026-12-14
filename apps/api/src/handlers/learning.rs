use axum::extract::{Path, State};
use serde_json::Value;

use crate::{
    app::state::AppState,
    dto::learning::*,
    http::error::AppResult,
    http::extract::{JsonBody, QueryParams},
    http::response::{ApiResponse, Paginated},
    http::validation::parse_choice,
    middleware::auth::{CurrentUser, MaybeUser},
    models::{GrammarPoint, UserVocabularyProgress},
    services::{
        learning,
        skill::{self, SkillExercises},
    },
};

pub async fn dashboard(State(state): State<AppState>, user: CurrentUser) -> AppResult<ApiResponse<Dashboard>> {
    Ok(ApiResponse::ok(learning::dashboard(&state.db, &user.id).await?))
}

pub async fn vocabulary(
    State(state): State<AppState>,
    user: MaybeUser,
    QueryParams(query): QueryParams,
) -> AppResult<ApiResponse<Paginated<VocabularyItem>>> {
    let query = VocabularyQuery::parse(&query)?;
    Ok(ApiResponse::ok(learning::list_vocabulary(&state.db, query, user.id()).await?))
}

pub async fn due_reviews(State(state): State<AppState>, user: CurrentUser) -> AppResult<ApiResponse<Vec<DueReview>>> {
    Ok(ApiResponse::ok(learning::due_reviews(&state.db, &user.id).await?))
}

pub async fn review(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(vocabulary_id): Path<String>,
    JsonBody(body): JsonBody,
) -> AppResult<ApiResponse<UserVocabularyProgress>> {
    let mut v = crate::http::validation::Validator::new(&body);
    let rating = v.choice::<ReviewRating>("rating");
    v.finish()?;
    let progress = learning::review_vocabulary(&state.db, &user.id, &vocabulary_id, rating.required()).await?;
    Ok(ApiResponse::ok(progress).message("Đã lưu kết quả ôn tập."))
}

pub async fn statistics(State(state): State<AppState>, user: CurrentUser) -> AppResult<ApiResponse<Statistics>> {
    Ok(ApiResponse::ok(learning::statistics(&state.db, &user.id).await?))
}

pub async fn leaderboard(State(state): State<AppState>, QueryParams(query): QueryParams) -> AppResult<ApiResponse<Vec<LeaderboardEntry>>> {
    if let Some(lang) = query.get("lang") {
        let code = lang.as_str().unwrap_or_default();
        if !matches!(code, "zh" | "en" | "ja" | "ko") {
            return Err(crate::http::error::AppError::bad_request("Ngôn ngữ không hợp lệ."));
        }
        return Ok(ApiResponse::ok(learning::language_leaderboard(&state.db, code).await?));
    }
    Ok(ApiResponse::ok(learning::leaderboard(&state.db).await?))
}

pub async fn skill(State(state): State<AppState>, Path(kind): Path<String>) -> AppResult<ApiResponse<SkillExercises>> {
    let skill_type = parse_choice::<SkillType>(Some(&Value::String(kind)))?;
    Ok(ApiResponse::ok(skill::skill_exercises(&state.db, skill_type).await?))
}

pub async fn characters(State(state): State<AppState>) -> AppResult<ApiResponse<Vec<CharacterDetail>>> {
    Ok(ApiResponse::ok(skill::characters(&state.db).await?))
}

pub async fn radicals(State(state): State<AppState>) -> AppResult<ApiResponse<Vec<RadicalDetail>>> {
    Ok(ApiResponse::ok(skill::radicals(&state.db).await?))
}

pub async fn grammar(State(state): State<AppState>) -> AppResult<ApiResponse<Vec<GrammarPoint>>> {
    Ok(ApiResponse::ok(skill::grammar(&state.db).await?))
}

pub async fn hsk(State(state): State<AppState>, user: CurrentUser) -> AppResult<ApiResponse<Vec<HskLevelProgress>>> {
    Ok(ApiResponse::ok(skill::hsk_levels(&state.db, &user.id).await?))
}
