use serde::Serialize;
use serde_json::Value;
use sqlx::FromRow;

use crate::{
    http::error::AppResult,
    http::validation::{Int, Str, Validator},
    models::*,
};

pub struct CourseListQuery {
    pub page: i64,
    pub limit: i64,
    pub search: Option<String>,
    pub level: Option<String>,
}

impl CourseListQuery {
    pub fn parse(query: &Value) -> AppResult<Self> {
        let mut v = Validator::new(query);
        let page = v.int("page", Int::new().positive().default(1));
        let limit = v.int("limit", Int::new().min(1).max(50).default(12));
        let search = v.string("search", Str::new().optional());
        let level = v.string("level", Str::new().optional());
        v.finish()?;
        Ok(Self {
            page: page.required(),
            limit: limit.required(),
            search: search.value().filter(|s| !s.is_empty()),
            level: level.value().filter(|s| !s.is_empty()),
        })
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CourseListItem {
    #[serde(flatten)]
    pub course: Course,
    pub level: CourseLevel,
    pub category: CourseCategory,
    pub lesson_count: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CourseDetail {
    #[serde(flatten)]
    pub course: Course,
    pub level: CourseLevel,
    pub category: CourseCategory,
    pub progress: Option<UserCourseProgress>,
    pub modules: Vec<ModuleWithLessons<LessonOutline>>,
}

#[derive(Debug, Serialize)]
pub struct ModuleWithLessons<L> {
    #[serde(flatten)]
    pub module: Module,
    pub lessons: Vec<L>,
}

/// A lesson inside the course outline, with the learner's progress.
#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct LessonOutline {
    pub id: String,
    #[serde(skip)]
    pub module_id: String,
    pub title: String,
    pub summary: String,
    pub duration_minutes: i32,
    pub sort_order: i32,
    #[sqlx(skip)]
    pub progress: Option<LessonProgressRef>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct LessonProgressRef {
    pub lesson_id: String,
    pub progress_pct: i32,
    pub status: ProgressStatus,
}

/// A module with the course it belongs to; `C` picks the course columns.
#[derive(Debug, Serialize)]
pub struct ModuleWithCourse<C> {
    #[serde(flatten)]
    pub module: Module,
    pub course: C,
}

#[derive(Debug, Serialize)]
pub struct LessonWithModule<C> {
    #[serde(flatten)]
    pub lesson: Lesson,
    pub module: ModuleWithCourse<C>,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct LessonWord {
    pub lesson_id: String,
    pub vocabulary_id: String,
    pub sort_order: i32,
    #[sqlx(flatten)]
    pub vocabulary: Vocabulary,
}

#[derive(Debug, Serialize)]
pub struct WithQuestions<E> {
    #[serde(flatten)]
    pub exercise: E,
    pub questions: Vec<ExerciseQuestion>,
}

#[derive(Debug, Serialize)]
pub struct QuizDetail {
    #[serde(flatten)]
    pub quiz: Quiz,
    pub questions: Vec<QuizQuestionDetail>,
}

#[derive(Debug, Serialize)]
pub struct QuizQuestionDetail {
    #[serde(flatten)]
    pub question: QuizQuestion,
    pub answers: Vec<QuizAnswer>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LessonDetail {
    #[serde(flatten)]
    pub lesson: Lesson,
    pub module: ModuleWithCourse<CourseRef>,
    pub sections: Vec<LessonSection>,
    pub content_blocks: Vec<LessonContentBlock>,
    pub lesson_words: Vec<LessonWord>,
    pub listening: Vec<WithQuestions<ListeningExercise>>,
    pub speaking: Vec<SpeakingExercise>,
    pub reading: Vec<WithQuestions<ReadingExercise>>,
    pub writing: Vec<WritingExercise>,
    pub quizzes: Vec<QuizDetail>,
    pub progress: Option<UserLessonProgress>,
}
