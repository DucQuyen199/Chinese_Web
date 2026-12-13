use serde::Serialize;
use sqlx::FromRow;

use super::{CourseStatus, LessonContentType};
use crate::utils::time::Timestamp;

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Lesson {
    pub id: String,
    pub module_id: String,
    pub slug: String,
    pub title: String,
    pub summary: String,
    pub duration_minutes: i32,
    pub sort_order: i32,
    pub status: CourseStatus,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct LessonSection {
    pub id: String,
    pub lesson_id: String,
    #[serde(rename = "type")]
    #[sqlx(rename = "type")]
    pub kind: String,
    pub title: String,
    pub body: String,
    pub sort_order: i32,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct LessonContentBlock {
    pub id: String,
    pub lesson_id: String,
    #[serde(rename = "type")]
    #[sqlx(rename = "type")]
    pub kind: LessonContentType,
    pub title: Option<String>,
    pub body: Option<String>,
    pub asset_url: Option<String>,
    pub thumbnail_url: Option<String>,
    pub mime_type: Option<String>,
    pub duration_seconds: Option<i32>,
    pub alt_text: Option<String>,
    pub caption: Option<String>,
    pub sort_order: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
