use serde::Serialize;
use sqlx::FromRow;

use super::ProgressStatus;
use crate::utils::time::Timestamp;

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct UserCourseProgress {
    pub id: String,
    pub user_id: String,
    pub course_id: String,
    pub progress_pct: i32,
    pub status: ProgressStatus,
    pub last_lesson_id: Option<String>,
    pub updated_at: Timestamp,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct UserLessonProgress {
    pub id: String,
    pub user_id: String,
    pub lesson_id: String,
    pub progress_pct: i32,
    pub status: ProgressStatus,
    pub completed_at: Option<Timestamp>,
    pub updated_at: Timestamp,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct UserVocabularyProgress {
    pub id: String,
    pub user_id: String,
    pub vocabulary_id: String,
    pub status: String,
    pub next_review_at: Timestamp,
    pub review_count: i32,
    pub ease_factor: f64,
    pub interval: i32,
    pub last_reviewed_at: Option<Timestamp>,
}
