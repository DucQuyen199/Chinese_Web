use serde::Serialize;
use sqlx::FromRow;

use super::CourseStatus;
use crate::utils::time::Timestamp;

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct CourseLevel {
    pub id: String,
    pub code: String,
    pub name: String,
    pub order: i32,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct CourseCategory {
    pub id: String,
    pub slug: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Course {
    pub id: String,
    pub slug: String,
    pub title: String,
    pub subtitle: String,
    pub summary: String,
    pub description: String,
    pub cover_color: String,
    pub cover_image_url: Option<String>,
    pub cover_image_alt: Option<String>,
    pub demo_video_url: Option<String>,
    pub demo_video_thumbnail_url: Option<String>,
    pub level_id: String,
    pub category_id: String,
    pub status: CourseStatus,
    pub duration_hours: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Course {
    /// Summary shown to learners; older rows only have a subtitle.
    pub fn display_summary(&self) -> String {
        if self.summary.is_empty() { self.subtitle.clone() } else { self.summary.clone() }
    }
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Module {
    pub id: String,
    pub course_id: String,
    pub title: String,
    pub subtitle: Option<String>,
    pub sort_order: i32,
}

/// The few course columns embedded in lesson responses.
#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct CourseRef {
    pub id: String,
    pub slug: String,
    pub title: String,
    pub cover_color: String,
}
