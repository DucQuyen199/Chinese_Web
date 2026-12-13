//! Query helpers shared by several services.

use std::{collections::HashMap, hash::Hash};

use serde::Serialize;
use sqlx::{FromRow, PgExecutor, PgPool};

use crate::{
    http::error::AppResult,
    models::{CourseCategory, CourseLevel},
};

/// Groups rows by a key, keeping their order inside each group.
pub fn group_by<T, K: Eq + Hash>(items: Vec<T>, key: impl Fn(&T) -> K) -> HashMap<K, Vec<T>> {
    let mut groups: HashMap<K, Vec<T>> = HashMap::new();
    for item in items {
        groups.entry(key(&item)).or_default().push(item);
    }
    groups
}

/// Indexes rows by a unique key.
pub fn index_by<T, K: Eq + Hash>(items: Vec<T>, key: impl Fn(&T) -> K) -> HashMap<K, T> {
    items.into_iter().map(|item| (key(&item), item)).collect()
}

pub async fn levels_by_id(db: &PgPool) -> AppResult<HashMap<String, CourseLevel>> {
    let levels: Vec<CourseLevel> = sqlx::query_as(r#"SELECT * FROM "CourseLevel""#).fetch_all(db).await?;
    Ok(index_by(levels, |level| level.id.clone()))
}

pub async fn categories_by_id(db: &PgPool) -> AppResult<HashMap<String, CourseCategory>> {
    let categories: Vec<CourseCategory> = sqlx::query_as(r#"SELECT * FROM "CourseCategory""#).fetch_all(db).await?;
    Ok(index_by(categories, |category| category.id.clone()))
}

pub async fn count<'e>(db: impl PgExecutor<'e>, sql: &str) -> AppResult<i64> {
    Ok(sqlx::query_scalar(sql).fetch_one(db).await?)
}

/// Exercise counts per skill for the lessons of the given courses.
#[derive(Debug, Clone, Copy, Default, Serialize, FromRow)]
pub struct SkillBreakdown {
    pub listening: i64,
    pub speaking: i64,
    pub reading: i64,
    pub writing: i64,
}

impl SkillBreakdown {
    pub fn total(&self) -> i64 {
        self.listening + self.speaking + self.reading + self.writing
    }
}

pub async fn skill_breakdown(db: &PgPool, course_ids: &[String]) -> AppResult<SkillBreakdown> {
    const SCOPE: &str = r#"JOIN "Lesson" l ON l."id" = e."lessonId" JOIN "Module" m ON m."id" = l."moduleId" WHERE m."courseId" = ANY($1)"#;
    let sql = format!(
        r#"SELECT
            (SELECT COUNT(*) FROM "ListeningExercise" e {SCOPE}) AS listening,
            (SELECT COUNT(*) FROM "SpeakingExercise" e {SCOPE}) AS speaking,
            (SELECT COUNT(*) FROM "ReadingExercise" e {SCOPE}) AS reading,
            (SELECT COUNT(*) FROM "WritingExercise" e {SCOPE}) AS writing"#
    );
    Ok(sqlx::query_as(&sql).bind(course_ids).fetch_one(db).await?)
}

/// Ids of the courses whose `CourseLevel.code` equals an HSK level code.
pub async fn course_ids_for_level_code(db: &PgPool, code: &str) -> AppResult<Vec<String>> {
    Ok(sqlx::query_scalar(r#"SELECT c."id" FROM "Course" c JOIN "CourseLevel" cl ON cl."id" = c."levelId" WHERE cl."code" = $1"#)
        .bind(code)
        .fetch_all(db)
        .await?)
}
