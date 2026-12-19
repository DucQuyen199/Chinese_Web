use crate::{
    app::state::AppState,
    http::{
        error::{AppError, AppResult},
        extract::QueryParams,
        response::ApiResponse,
    },
};
use axum::extract::{Path, State};
use serde_json::Value;

// The public catalogue has its own table. Never query member content here.
pub async fn preview(State(state): State<AppState>, Path(name): Path<String>) -> AppResult<ApiResponse<Value>> {
    let body = sqlx::query_scalar::<_, Value>("SELECT body FROM study_preview WHERE name=$1")
        .bind(name)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::not_found("Không có nội dung giới thiệu."))?;
    Ok(ApiResponse::ok(body))
}

pub async fn item(State(state): State<AppState>, Path((lang, kind, num)): Path<(String, String, i32)>) -> AppResult<ApiResponse<Value>> {
    let row = sqlx::query_scalar::<_, Value>("SELECT body FROM study_content WHERE lang=$1 AND kind=$2 AND num=$3")
        .bind(lang)
        .bind(kind)
        .bind(num)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::not_found("Không tìm thấy học liệu."))?;
    Ok(ApiResponse::ok(row))
}

pub async fn terms(State(state): State<AppState>, Path(lang): Path<String>, QueryParams(q): QueryParams) -> AppResult<ApiResponse<Value>> {
    let number = |key: &str, fallback: i32| q[key].as_str().and_then(|v| v.parse::<i32>().ok()).unwrap_or(fallback);
    let text = q["q"].as_str().unwrap_or("");
    if text.chars().count() > 256 {
        return Err(AppError::bad_request("Từ khóa quá dài."));
    }
    let start = number("start", 1).clamp(1, 150);
    let end = number("end", 150).clamp(start, 150);
    let ids = q["ids"].as_str().map(|csv| csv.split(',').take(800).filter_map(|s| s.parse::<i32>().ok()).collect::<Vec<_>>());
    let value = sqlx::query_scalar::<_, Value>(
        r#"
        WITH matches AS (
            SELECT id, body, CASE WHEN $2='' OR terms->>0=$2 THEN 0
                WHEN terms ? $2 THEN 1
                WHEN EXISTS (SELECT 1 FROM jsonb_array_elements_text(terms) t WHERE starts_with(t,$2)) THEN 2
                ELSE 3 END AS rank
            FROM study_terms WHERE lang=$1 AND lesson BETWEEN $3 AND $4
                AND ($5 OR lang<>'zh' OR id<1500)
                AND ($6::int[] IS NULL OR id=ANY($6))
                AND ($2='' OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(terms) t WHERE strpos(t,$2)>0))
        ), page AS (SELECT * FROM matches ORDER BY rank,id LIMIT $7 OFFSET $8)
        SELECT jsonb_build_object('count',(SELECT count(*) FROM matches),
            'items',COALESCE((SELECT jsonb_agg(page ORDER BY rank,id) FROM page),'[]'::jsonb))
    "#,
    )
    .bind(lang)
    .bind(text)
    .bind(start)
    .bind(end)
    .bind(q["includeLessons"] == "1")
    .bind(ids)
    .bind(number("limit", 24).clamp(1, 216))
    .bind(number("offset", 0).clamp(0, 2000))
    .fetch_one(&state.db)
    .await?;
    Ok(ApiResponse::ok(value))
}
