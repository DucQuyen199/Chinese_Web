use serde::Serialize;
use serde_json::Value;
use sqlx::FromRow;

use super::ExerciseType;

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct ListeningExercise {
    pub id: String,
    pub lesson_id: String,
    pub title: String,
    #[serde(rename = "type")]
    #[sqlx(rename = "type")]
    pub kind: ExerciseType,
    pub transcript: String,
    pub translation: String,
    pub audio_url: Option<String>,
    pub sort_order: i32,
}

/// Row of `ListeningQuestion` or `ReadingQuestion` (same columns).
#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct ExerciseQuestion {
    pub id: String,
    pub exercise_id: String,
    pub prompt: String,
    pub options: Value,
    pub answer: String,
    pub explanation: Option<String>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct SpeakingExercise {
    pub id: String,
    pub lesson_id: String,
    pub prompt_cn: String,
    pub prompt_py: String,
    pub prompt_vi: String,
    pub sort_order: i32,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct ReadingExercise {
    pub id: String,
    pub lesson_id: String,
    pub title: String,
    pub level: String,
    pub passage_cn: String,
    pub passage_py: String,
    pub passage_vi: String,
    pub sort_order: i32,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct WritingExercise {
    pub id: String,
    pub lesson_id: String,
    pub prompt_vi: String,
    pub expected_cn: String,
    pub hint: Option<String>,
    pub sort_order: i32,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Quiz {
    pub id: String,
    pub lesson_id: String,
    pub title: String,
    pub passing_score: i32,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct QuizQuestion {
    pub id: String,
    pub quiz_id: String,
    pub prompt: String,
    #[serde(rename = "type")]
    #[sqlx(rename = "type")]
    pub kind: String,
    pub options: Value,
    pub sort_order: i32,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct QuizAnswer {
    pub id: String,
    pub question_id: String,
    pub answer: String,
    pub is_correct: bool,
    pub explanation: Option<String>,
}
