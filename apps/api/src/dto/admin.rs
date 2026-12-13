use serde::Serialize;
use serde_json::Value;

use super::course::{LessonWithModule, ModuleWithCourse};
use crate::{
    http::error::AppResult,
    http::validation::{Field, Int, Str, Validator},
    models::*,
    services::common::SkillBreakdown,
    utils::{
        text::{is_hex_color, is_hsk_level_code, is_media_url, is_slug},
        time::Timestamp,
    },
};

const SLUG_MESSAGE: &str = "Slug chỉ được chứa chữ thường, số và dấu gạch ngang.";
const MEDIA_URL_MESSAGE: &str = "URL media phải bắt đầu bằng http://, https:// hoặc /.";

crate::string_enum! {
    pub enum Audience { All => "ALL", Students => "STUDENTS", Teachers => "TEACHERS", Admins => "ADMINS" }
}

impl Audience {
    pub fn role(self) -> Option<RoleCode> {
        match self {
            Self::All => None,
            Self::Students => Some(RoleCode::Student),
            Self::Teachers => Some(RoleCode::Teacher),
            Self::Admins => Some(RoleCode::Admin),
        }
    }
}

crate::string_enum! {
    pub enum MoveDirection { Up => "up", Down => "down" }
}

/// Makes every rule optional for PATCH requests.
fn optional_if(rules: Str, partial: bool) -> Str {
    if partial { rules.optional() } else { rules }
}

fn optional_int_if(rules: Int, partial: bool) -> Int {
    if partial { rules.optional() } else { rules }
}

fn media_url() -> Str {
    Str::new().trim().min(1).max(2000).check(is_media_url, MEDIA_URL_MESSAGE).optional().nullable()
}

// ----- queries -----------------------------------------------------------

pub struct AdminUsersQuery {
    pub page: i64,
    pub limit: i64,
    pub search: Option<String>,
    pub role: Option<RoleCode>,
    pub status: Option<UserStatus>,
}

impl AdminUsersQuery {
    pub fn parse(query: &Value) -> AppResult<Self> {
        let mut v = Validator::new(query);
        let page = v.int("page", Int::new().positive().default(1));
        let limit = v.int("limit", Int::new().min(1).max(100).default(50));
        let search = v.string("search", Str::new().trim().optional());
        let role = v.optional_choice("role");
        let status = v.optional_choice("status");
        v.finish()?;
        Ok(Self {
            page: page.required(),
            limit: limit.required(),
            search: search.value().filter(|s| !s.is_empty()),
            role: role.value(),
            status: status.value(),
        })
    }
}

pub struct AdminCoursesQuery {
    pub page: i64,
    pub limit: i64,
    pub search: Option<String>,
    pub status: Option<CourseStatus>,
    pub level: Option<String>,
}

impl AdminCoursesQuery {
    pub fn parse(query: &Value) -> AppResult<Self> {
        let mut v = Validator::new(query);
        let page = v.int("page", Int::new().positive().default(1));
        let limit = v.int("limit", Int::new().min(1).max(100).default(50));
        let search = v.string("search", Str::new().trim().optional());
        let status = v.optional_choice("status");
        let level = v.string("level", Str::new().optional());
        v.finish()?;
        Ok(Self {
            page: page.required(),
            limit: limit.required(),
            search: search.value().filter(|s| !s.is_empty()),
            status: status.value(),
            level: level.value().filter(|s| !s.is_empty()),
        })
    }
}

pub struct AdminLessonsQuery {
    pub course_id: Option<String>,
    pub level: Option<String>,
    pub limit: i64,
}

impl AdminLessonsQuery {
    pub fn parse(query: &Value) -> AppResult<Self> {
        let mut v = Validator::new(query);
        let course_id = v.string("courseId", Str::new().optional());
        let level = v.string("level", Str::new().optional());
        let limit = v.int("limit", Int::new().min(1).max(200).default(100));
        v.finish()?;
        Ok(Self {
            course_id: course_id.value().filter(|s| !s.is_empty()),
            level: level.value().filter(|s| !s.is_empty()),
            limit: limit.required(),
        })
    }
}

// ----- inputs ------------------------------------------------------------

/// Course fields for create (all required fields present) or update (`partial`).
pub struct CourseFields {
    pub title: Field<String>,
    pub slug: Field<String>,
    pub subtitle: Field<String>,
    pub summary: Field<String>,
    pub description: Field<String>,
    pub level_code: Field<String>,
    pub category_slug: Field<String>,
    pub duration_hours: Field<i64>,
    pub cover_color: Field<String>,
    pub cover_image_url: Field<String>,
    pub cover_image_alt: Field<String>,
    pub demo_video_url: Field<String>,
    pub demo_video_thumbnail_url: Field<String>,
    pub status: Field<CourseStatus>,
}

impl CourseFields {
    pub fn parse(body: &Value, partial: bool) -> AppResult<Self> {
        let mut v = Validator::new(body);
        let fields = Self {
            title: v.string("title", optional_if(Str::new().min(2).max(120), partial)),
            slug: v.string("slug", optional_if(Str::new().check(is_slug, SLUG_MESSAGE), partial)),
            subtitle: v.string("subtitle", Str::new().trim().min(2).max(180).optional()),
            summary: v.string("summary", Str::new().trim().min(10).max(280).optional()),
            description: v.string("description", optional_if(Str::new().min(10).max(1000), partial)),
            level_code: v.string("levelCode", optional_if(Str::new().check(is_hsk_level_code, "Invalid"), partial)),
            category_slug: v.string("categorySlug", optional_if(Str::new().min(2).max(60), partial)),
            duration_hours: v.int("durationHours", optional_int_if(Int::new().min(1).max(500), partial)),
            cover_color: v.string("coverColor", optional_if(Str::new().check(is_hex_color, "Invalid"), partial)),
            cover_image_url: v.string("coverImageUrl", media_url()),
            cover_image_alt: v.string("coverImageAlt", Str::new().trim().max(240).optional().nullable()),
            demo_video_url: v.string("demoVideoUrl", media_url()),
            demo_video_thumbnail_url: v.string("demoVideoThumbnailUrl", media_url()),
            status: if partial { v.optional_choice("status") } else { v.choice_or("status", CourseStatus::Draft) },
        };
        v.finish()?;
        Ok(fields)
    }
}

pub struct ModuleFields {
    pub title: Field<String>,
    pub subtitle: Field<String>,
    pub sort_order: Field<i64>,
}

impl ModuleFields {
    pub fn parse(body: &Value, partial: bool) -> AppResult<Self> {
        let mut v = Validator::new(body);
        let fields = Self {
            title: v.string("title", optional_if(Str::new().min(2).max(120), partial)),
            subtitle: v.string("subtitle", Str::new().max(180).optional()),
            sort_order: v.int("sortOrder", Int::new().min(1).max(10_000).optional()),
        };
        v.finish()?;
        Ok(fields)
    }
}

pub struct LessonFields {
    pub module_id: Field<String>,
    pub slug: Field<String>,
    pub title: Field<String>,
    pub summary: Field<String>,
    pub duration_minutes: Field<i64>,
    pub sort_order: Field<i64>,
    pub status: Field<CourseStatus>,
}

impl LessonFields {
    pub fn parse(body: &Value, partial: bool) -> AppResult<Self> {
        let mut v = Validator::new(body);
        let fields = Self {
            module_id: v.string("moduleId", Str::new().min(1).optional()),
            slug: v.string("slug", optional_if(Str::new().check(is_slug, SLUG_MESSAGE), partial)),
            title: v.string("title", optional_if(Str::new().min(2).max(160), partial)),
            summary: v.string("summary", optional_if(Str::new().min(2).max(1000), partial)),
            duration_minutes: v.int("durationMinutes", optional_int_if(Int::new().min(1).max(600), partial)),
            sort_order: v.int("sortOrder", Int::new().min(1).max(10_000).optional()),
            status: if partial { v.optional_choice("status") } else { v.choice_or("status", CourseStatus::Draft) },
        };
        v.finish()?;
        Ok(fields)
    }
}

pub struct ContentBlockFields {
    pub kind: Field<LessonContentType>,
    pub title: Field<String>,
    pub body: Field<String>,
    pub asset_url: Field<String>,
    pub thumbnail_url: Field<String>,
    pub mime_type: Field<String>,
    pub duration_seconds: Field<i64>,
    pub alt_text: Field<String>,
    pub caption: Field<String>,
}

impl ContentBlockFields {
    pub fn parse(body: &Value, partial: bool) -> AppResult<Self> {
        let mut v = Validator::new(body);
        let text = |max| Str::new().trim().max(max).optional().nullable();
        let fields = Self {
            kind: if partial { v.optional_choice("type") } else { v.choice("type") },
            title: v.string("title", text(160)),
            body: v.string("body", Str::new().max(20_000).optional().nullable()),
            asset_url: v.string("assetUrl", text(2000)),
            thumbnail_url: v.string("thumbnailUrl", text(2000)),
            mime_type: v.string("mimeType", text(120)),
            duration_seconds: v.int("durationSeconds", Int::new().min(0).max(86_400).optional().nullable()),
            alt_text: v.string("altText", text(240)),
            caption: v.string("caption", text(500)),
        };
        v.finish()?;
        Ok(fields)
    }
}

pub struct BroadcastInput {
    pub title: String,
    pub body: String,
    pub kind: String,
    pub audience: Audience,
    pub user_id: Option<String>,
}

impl BroadcastInput {
    pub fn parse(body: &Value) -> AppResult<Self> {
        let mut v = Validator::new(body);
        let title = v.string("title", Str::new().min(2).max(120));
        let message = v.string("body", Str::new().min(2).max(1000));
        let kind = v.string("type", Str::new().min(2).max(40).optional());
        let audience = v.choice_or("audience", Audience::All);
        let user_id = v.string("userId", Str::new().optional());
        v.finish()?;
        Ok(Self {
            title: title.required(),
            body: message.required(),
            kind: kind.value().unwrap_or_else(|| "ANNOUNCEMENT".into()),
            audience: audience.required(),
            user_id: user_id.value(),
        })
    }
}

// ----- responses ---------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminSummary {
    pub users: i64,
    pub active_users: i64,
    pub courses: i64,
    pub published_courses: i64,
    pub lessons: i64,
    pub vocabulary: i64,
    pub hsk_levels: i64,
    pub exercises: i64,
    pub notifications: i64,
    pub revenue: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminUserItem {
    pub id: String,
    pub name: String,
    pub email: String,
    pub avatar_url: Option<String>,
    pub status: UserStatus,
    pub created_at: Timestamp,
    pub last_login_at: Option<Timestamp>,
    /// Omitted when the user has no profile.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub level: Option<Option<String>>,
    pub roles: Vec<String>,
    pub notification_count: i64,
    pub course_count: i64,
}

#[derive(Debug, Serialize)]
pub struct UserStatusChange {
    pub id: String,
    pub status: UserStatus,
}

#[derive(Debug, Serialize)]
pub struct UserRoleChange {
    pub id: String,
    pub role: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminCourseItem {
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
    pub duration_hours: i32,
    pub status: CourseStatus,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
    pub level: CourseLevel,
    pub category: CourseCategory,
    pub module_count: i64,
    pub lesson_count: i64,
    pub learner_count: i64,
}

#[derive(Debug, Serialize)]
pub struct CourseWithRefs {
    #[serde(flatten)]
    pub course: Course,
    pub level: CourseLevel,
    pub category: CourseCategory,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeletedModule {
    pub id: String,
    pub deleted_lessons: i64,
}

#[derive(Debug, Clone, Serialize, sqlx::FromRow)]
pub struct CourseBrief {
    pub id: String,
    pub title: String,
}

pub type AdminLesson = LessonWithModule<CourseBrief>;

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct DeletedItem {
    pub id: String,
    pub title: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LessonTree {
    pub items: Vec<CourseLessonTree>,
    pub total_courses: usize,
    pub total_lessons: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CourseLessonTree {
    pub course: TreeCourse,
    pub module_count: usize,
    pub lesson_count: usize,
    pub branches: Vec<TreeBranch>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TreeCourse {
    pub id: String,
    pub slug: String,
    pub title: String,
    pub level: String,
    pub level_code: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TreeBranch {
    pub id: String,
    pub title: String,
    pub subtitle: Option<String>,
    pub sort_order: i32,
    pub lessons: Vec<TreeLesson>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct TreeLesson {
    pub id: String,
    #[serde(skip)]
    pub module_id: String,
    pub slug: String,
    pub title: String,
    pub summary: String,
    pub duration_minutes: i32,
    pub sort_order: i32,
    pub status: CourseStatus,
    pub exercise_count: i64,
    pub vocabulary_count: i64,
    pub content_count: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminLessonContent {
    #[serde(flatten)]
    pub lesson: Lesson,
    pub module: ModuleWithCourse<CourseRef>,
    pub content_blocks: Vec<LessonContentBlock>,
    pub sections: Vec<LessonSection>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HskOverviewItem {
    pub code: String,
    pub name: String,
    pub description: String,
    pub vocabulary_count: i64,
    pub course_count: usize,
    pub exercise_count: i64,
    pub skill_breakdown: SkillBreakdown,
}

#[derive(Debug, Clone, Serialize, sqlx::FromRow)]
pub struct UserContact {
    pub name: String,
    pub email: String,
}

#[derive(Debug, Serialize)]
pub struct NotificationWithUser {
    #[serde(flatten)]
    pub notification: Notification,
    pub user: UserContact,
}

#[derive(Debug, Serialize)]
pub struct AdminNotifications {
    pub items: Vec<NotificationWithUser>,
    pub total: i64,
}

#[derive(Debug, Serialize)]
pub struct BroadcastResult {
    pub sent: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub audience: Option<Audience>,
}
