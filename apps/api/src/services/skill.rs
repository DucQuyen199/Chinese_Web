//! Practice exercises by skill, characters, radicals, grammar and HSK level progress.

use serde::Serialize;
use sqlx::{FromRow, PgPool};

use super::{
    common::{course_ids_for_level_code, group_by, index_by, skill_breakdown},
    course::attach_questions,
};
use crate::{
    dto::{
        course::WithQuestions,
        learning::{CharacterDetail, HskLevelProgress, HskWord, LessonRef, RadicalDetail, SkillType, VocabularyCount, WithLesson},
    },
    http::error::AppResult,
    models::*,
};

/// Exercises of one skill, each with its lesson (`{ id, title }`).
#[derive(Debug, Serialize)]
#[serde(untagged)]
pub enum SkillExercises {
    Listening(Vec<WithLesson<WithQuestions<ListeningExercise>>>),
    Speaking(Vec<WithLesson<SpeakingExercise>>),
    Reading(Vec<WithLesson<WithQuestions<ReadingExercise>>>),
    Writing(Vec<WithLesson<WritingExercise>>),
}

pub async fn skill_exercises(db: &PgPool, skill: SkillType) -> AppResult<SkillExercises> {
    Ok(match skill {
        SkillType::Listening => {
            let rows: Vec<ListeningExercise> = first_100(db, "ListeningExercise").await?;
            let lessons = lesson_refs(db, rows.iter().map(|e| e.lesson_id.clone()).collect()).await?;
            let rows = attach_questions(db, "ListeningQuestion", rows, |e| e.id.clone()).await?;
            SkillExercises::Listening(with_lessons(rows, &lessons, |e| &e.exercise.lesson_id))
        }
        SkillType::Speaking => {
            let rows: Vec<SpeakingExercise> = first_100(db, "SpeakingExercise").await?;
            let lessons = lesson_refs(db, rows.iter().map(|e| e.lesson_id.clone()).collect()).await?;
            SkillExercises::Speaking(with_lessons(rows, &lessons, |e| &e.lesson_id))
        }
        SkillType::Reading => {
            let rows: Vec<ReadingExercise> = first_100(db, "ReadingExercise").await?;
            let lessons = lesson_refs(db, rows.iter().map(|e| e.lesson_id.clone()).collect()).await?;
            let rows = attach_questions(db, "ReadingQuestion", rows, |e| e.id.clone()).await?;
            SkillExercises::Reading(with_lessons(rows, &lessons, |e| &e.exercise.lesson_id))
        }
        SkillType::Writing => {
            let rows: Vec<WritingExercise> = first_100(db, "WritingExercise").await?;
            let lessons = lesson_refs(db, rows.iter().map(|e| e.lesson_id.clone()).collect()).await?;
            SkillExercises::Writing(with_lessons(rows, &lessons, |e| &e.lesson_id))
        }
    })
}

/// First 100 rows of an exercise table (`table` is a fixed table name).
async fn first_100<T>(db: &PgPool, table: &'static str) -> AppResult<Vec<T>>
where
    T: for<'r> FromRow<'r, sqlx::postgres::PgRow> + Send + Unpin,
{
    Ok(sqlx::query_as(&format!(r#"SELECT * FROM "{table}" ORDER BY "sortOrder" ASC LIMIT 100"#)).fetch_all(db).await?)
}

async fn lesson_refs(db: &PgPool, ids: Vec<String>) -> AppResult<std::collections::HashMap<String, LessonRef>> {
    let lessons: Vec<LessonRef> =
        sqlx::query_as(r#"SELECT "id", "title" FROM "Lesson" WHERE "id" = ANY($1)"#).bind(&ids).fetch_all(db).await?;
    Ok(index_by(lessons, |lesson| lesson.id.clone()))
}

fn with_lessons<E>(
    rows: Vec<E>,
    lessons: &std::collections::HashMap<String, LessonRef>,
    lesson_id: impl Fn(&E) -> &String,
) -> Vec<WithLesson<E>> {
    rows.into_iter().filter_map(|exercise| Some(WithLesson { lesson: lessons.get(lesson_id(&exercise))?.clone(), exercise })).collect()
}

pub async fn characters(db: &PgPool) -> AppResult<Vec<CharacterDetail>> {
    let characters: Vec<Character> =
        sqlx::query_as(r#"SELECT * FROM "Character" ORDER BY "hskLevel" ASC, "glyph" ASC LIMIT 100"#).fetch_all(db).await?;
    let radical_ids: Vec<String> = characters.iter().filter_map(|c| c.radical_id.clone()).collect();
    let radicals: Vec<Radical> = sqlx::query_as(r#"SELECT * FROM "Radical" WHERE "id" = ANY($1)"#).bind(&radical_ids).fetch_all(db).await?;
    let radicals = index_by(radicals, |radical| radical.id.clone());
    Ok(characters
        .into_iter()
        .map(|character| CharacterDetail { radical: character.radical_id.as_ref().and_then(|id| radicals.get(id).cloned()), character })
        .collect())
}

/// The 100 most frequent radicals, each with up to five example characters.
pub async fn radicals(db: &PgPool) -> AppResult<Vec<RadicalDetail>> {
    let radicals: Vec<Radical> = sqlx::query_as(r#"SELECT * FROM "Radical" ORDER BY "frequency" DESC LIMIT 100"#).fetch_all(db).await?;
    let ids: Vec<String> = radicals.iter().map(|radical| radical.id.clone()).collect();
    let characters: Vec<Character> = sqlx::query_as(
        r#"SELECT * FROM (
             SELECT c.*, ROW_NUMBER() OVER (PARTITION BY c."radicalId" ORDER BY c."id") AS rank
             FROM "Character" c WHERE c."radicalId" = ANY($1)
           ) ranked WHERE rank <= 5"#,
    )
    .bind(&ids)
    .fetch_all(db)
    .await?;
    let mut by_radical = group_by(characters, |character| character.radical_id.clone().unwrap_or_default());
    Ok(radicals
        .into_iter()
        .map(|radical| RadicalDetail { characters: by_radical.remove(&radical.id).unwrap_or_default(), radical })
        .collect())
}

pub async fn grammar(db: &PgPool) -> AppResult<Vec<GrammarPoint>> {
    Ok(sqlx::query_as(r#"SELECT * FROM "GrammarPoint" ORDER BY "hskLevel" ASC LIMIT 100"#).fetch_all(db).await?)
}

/// HSK levels with 20 sample words, the learner's progress and available practice.
pub async fn hsk_levels(db: &PgPool, user_id: &str) -> AppResult<Vec<HskLevelProgress>> {
    let levels: Vec<HskLevel> = sqlx::query_as(r#"SELECT * FROM "HskLevel" ORDER BY "order" ASC"#).fetch_all(db).await?;
    let level_ids: Vec<String> = levels.iter().map(|level| level.id.clone()).collect();
    let words: Vec<HskWord> = sqlx::query_as(
        r#"SELECT * FROM (
             SELECT hv."hskLevelId", hv."vocabularyId", v.*,
                    ROW_NUMBER() OVER (PARTITION BY hv."hskLevelId" ORDER BY hv."vocabularyId") AS rank
             FROM "HskVocabulary" hv JOIN "Vocabulary" v ON v."id" = hv."vocabularyId"
             WHERE hv."hskLevelId" = ANY($1)
           ) ranked WHERE rank <= 20"#,
    )
    .bind(&level_ids)
    .fetch_all(db)
    .await?;
    let mut words_by_level = group_by(words, |word| word.hsk_level_id.clone());

    let mut result = Vec::with_capacity(levels.len());
    for level in levels {
        let (vocabulary_count, learned_count): (i64, i64) = sqlx::query_as(
            r#"SELECT
                (SELECT COUNT(*) FROM "HskVocabulary" WHERE "hskLevelId" = $1),
                (SELECT COUNT(*) FROM "UserVocabularyProgress" p
                 WHERE p."userId" = $2
                   AND EXISTS (SELECT 1 FROM "HskVocabulary" hv WHERE hv."vocabularyId" = p."vocabularyId" AND hv."hskLevelId" = $1))"#,
        )
        .bind(&level.id)
        .bind(user_id)
        .fetch_one(db)
        .await?;
        let course_ids = course_ids_for_level_code(db, &level.code).await?;
        let skills = skill_breakdown(db, &course_ids).await?;
        result.push(HskLevelProgress {
            vocabulary: words_by_level.remove(&level.id).unwrap_or_default(),
            count: VocabularyCount { vocabulary: vocabulary_count },
            vocabulary_count,
            learned_count,
            progress_pct: percent(learned_count, vocabulary_count),
            course_count: course_ids.len(),
            exercise_count: skills.total(),
            skill_breakdown: skills,
            level,
        });
    }
    Ok(result)
}

fn percent(part: i64, total: i64) -> i64 {
    if total == 0 { 0 } else { ((part as f64 / total as f64) * 100.0).round() as i64 }
}
