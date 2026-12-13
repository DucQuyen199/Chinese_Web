use serde::Serialize;
use sqlx::FromRow;

use crate::utils::time::Timestamp;

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Vocabulary {
    pub id: String,
    pub simplified: String,
    pub language: String,
    pub pinyin: String,
    pub meaning_vi: String,
    pub part_of_speech: String,
    pub hsk_level: String,
    pub example_cn: String,
    pub example_py: String,
    pub example_vi: String,
    pub audio_url: Option<String>,
    pub created_at: Timestamp,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct GrammarPoint {
    pub id: String,
    pub pattern: String,
    pub meaning_vi: String,
    pub explanation: String,
    pub example_cn: String,
    pub example_py: String,
    pub example_vi: String,
    pub common_mistake: Option<String>,
    pub hsk_level: String,
    pub created_at: Timestamp,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Radical {
    pub id: String,
    pub glyph: String,
    pub name_vi: String,
    pub meaning_vi: String,
    pub stroke_count: i32,
    pub frequency: i32,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Character {
    pub id: String,
    pub glyph: String,
    pub pinyin: String,
    pub meaning_vi: String,
    pub stroke_count: i32,
    pub hsk_level: String,
    pub radical_id: Option<String>,
    pub examples: Vec<String>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct HskLevel {
    pub id: String,
    pub code: String,
    pub name: String,
    pub description: String,
    pub order: i32,
}
