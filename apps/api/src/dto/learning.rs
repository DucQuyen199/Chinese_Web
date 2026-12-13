use serde::Serialize;
use serde_json::Value;
use sqlx::FromRow;

use super::course::{LessonWithModule, ModuleWithLessons};
use crate::{
    http::error::AppResult,
    http::validation::{Int, Str, Validator},
    models::*,
    services::common::SkillBreakdown,
};

crate::string_enum! {
    /// Self-assessment after reviewing a flashcard.
    pub enum ReviewRating { Again => "AGAIN", Hard => "HARD", Good => "GOOD", Easy => "EASY" }
}

crate::string_enum! {
    pub enum SkillType { Listening => "listening", Speaking => "speaking", Reading => "reading", Writing => "writing" }
}

pub struct VocabularyQuery {
    pub page: i64,
    pub limit: i64,
    pub search: Option<String>,
    pub hsk: Option<String>,
}

impl VocabularyQuery {
    pub fn parse(query: &Value) -> AppResult<Self> {
        let mut v = Validator::new(query);
        let page = v.int("page", Int::new().positive().default(1));
        let limit = v.int("limit", Int::new().min(1).max(100).default(20));
        let search = v.string("search", Str::new().optional());
        let hsk = v.string("hsk", Str::new().optional());
        v.finish()?;
        Ok(Self {
            page: page.required(),
            limit: limit.required(),
            search: search.value().filter(|s| !s.is_empty()),
            hsk: hsk.value().filter(|s| !s.is_empty()),
        })
    }
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
pub struct LearnerLevel {
    pub number: u8,
    pub label: &'static str,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Dashboard {
    pub user: Option<DashboardUser>,
    pub stats: DashboardStats,
    pub streak: Value,
    pub daily_goal: DailyGoal,
    pub continue_learning: Option<ContinueLearning>,
    pub recent_lessons: Vec<RecentLesson>,
    pub achievements: Vec<UserAchievementDetail>,
}

#[derive(Debug, Serialize)]
pub struct DashboardUser {
    pub id: String,
    pub name: String,
    pub profile: Option<UserProfile>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardStats {
    pub xp: i64,
    pub level: LearnerLevel,
    pub vocabulary_count: i64,
    pub learned_count: i64,
    pub due_reviews: i64,
    pub total_minutes: i32,
}

#[derive(Debug, Serialize)]
pub struct DailyGoal {
    pub target: i32,
    pub completed: i32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContinueLearning {
    pub course: CourseWithModules,
    pub progress: i32,
    pub next_lesson: Option<LessonBrief>,
}

#[derive(Debug, Serialize)]
pub struct CourseWithModules {
    #[serde(flatten)]
    pub course: Course,
    pub level: CourseLevel,
    pub modules: Vec<ModuleWithLessons<LessonBrief>>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct LessonBrief {
    pub id: String,
    #[serde(skip)]
    pub module_id: String,
    pub title: String,
    pub duration_minutes: i32,
    pub sort_order: i32,
}

/// Course columns shown next to a recently studied lesson.
#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct CourseBadge {
    pub title: String,
    pub cover_color: String,
    pub slug: String,
}

#[derive(Debug, Serialize)]
pub struct RecentLesson {
    #[serde(flatten)]
    pub progress: UserLessonProgress,
    pub lesson: LessonWithModule<CourseBadge>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct UserAchievementDetail {
    #[serde(flatten)]
    #[sqlx(flatten)]
    pub user_achievement: UserAchievement,
    #[sqlx(flatten)]
    pub achievement: Achievement,
}

#[derive(Debug, Serialize)]
pub struct VocabularyItem {
    #[serde(flatten)]
    pub vocabulary: Vocabulary,
    /// Present only for signed-in learners.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub progress: Option<Vec<UserVocabularyProgress>>,
}

#[derive(Debug, Serialize)]
pub struct DueReview {
    #[serde(flatten)]
    pub progress: UserVocabularyProgress,
    pub vocabulary: Vocabulary,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Statistics {
    pub totals: StatisticsTotals,
    pub weekly_activity: Vec<DailyActivity>,
    pub skill_scores: Vec<SkillScore>,
    pub course_progress: Vec<CourseProgressItem>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StatisticsTotals {
    pub total_minutes: i32,
    pub completed_lessons: i64,
    pub vocabulary: i64,
    pub active_courses: usize,
}

#[derive(Debug, Serialize)]
pub struct DailyActivity {
    pub date: String,
    pub minutes: i64,
}

#[derive(Debug, Serialize)]
pub struct SkillScore {
    pub skill: &'static str,
    pub score: u8,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct CourseColor {
    pub title: String,
    pub cover_color: String,
}

#[derive(Debug, Serialize)]
pub struct CourseProgressItem {
    #[serde(flatten)]
    pub progress: UserCourseProgress,
    pub course: CourseColor,
}

#[derive(Debug, Serialize)]
pub struct LeaderboardEntry {
    pub rank: usize,
    pub name: String,
    pub level: String,
    pub xp: i64,
}

/// Lesson columns shown next to a practice exercise.
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct LessonRef {
    pub id: String,
    pub title: String,
}

#[derive(Debug, Serialize)]
pub struct WithLesson<E> {
    #[serde(flatten)]
    pub exercise: E,
    pub lesson: LessonRef,
}

#[derive(Debug, Serialize)]
pub struct CharacterDetail {
    #[serde(flatten)]
    pub character: Character,
    pub radical: Option<Radical>,
}

#[derive(Debug, Serialize)]
pub struct RadicalDetail {
    #[serde(flatten)]
    pub radical: Radical,
    pub characters: Vec<Character>,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct HskWord {
    pub hsk_level_id: String,
    pub vocabulary_id: String,
    #[sqlx(flatten)]
    pub vocabulary: Vocabulary,
}

#[derive(Debug, Serialize)]
pub struct VocabularyCount {
    pub vocabulary: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HskLevelProgress {
    #[serde(flatten)]
    pub level: HskLevel,
    pub vocabulary: Vec<HskWord>,
    #[serde(rename = "_count")]
    pub count: VocabularyCount,
    pub vocabulary_count: i64,
    pub learned_count: i64,
    pub progress_pct: i64,
    pub course_count: usize,
    pub exercise_count: i64,
    pub skill_breakdown: SkillBreakdown,
}
