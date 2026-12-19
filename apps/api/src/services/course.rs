//! Public course catalogue, lesson content and lesson completion.

use sqlx::PgPool;

use super::common::{categories_by_id, group_by, levels_by_id};
use crate::{
    dto::course::*,
    http::error::{AppError, AppResult},
    http::response::{Paginated, Pagination},
    models::*,
    utils::{id::new_id, text::contains_pattern},
};

const COURSE_FILTER: &str = r#"c."status" = 'PUBLISHED'
    AND ($1::text IS NULL OR c."title" ILIKE $1 OR c."summary" ILIKE $1 OR c."subtitle" ILIKE $1 OR c."description" ILIKE $1)
    AND ($2::text IS NULL OR c."levelId" IN (SELECT "id" FROM "CourseLevel" WHERE "code" = $2))"#;

pub async fn list_courses(db: &PgPool, query: CourseListQuery) -> AppResult<Paginated<CourseListItem>> {
    let search = query.search.as_deref().map(contains_pattern);
    let courses: Vec<Course> =
        sqlx::query_as(&format!(r#"SELECT c.* FROM "Course" c WHERE {COURSE_FILTER} ORDER BY c."createdAt" ASC LIMIT $3 OFFSET $4"#))
            .bind(&search)
            .bind(&query.level)
            .bind(query.limit)
            .bind(Pagination::offset(query.page, query.limit))
            .fetch_all(db)
            .await?;
    let total: i64 = sqlx::query_scalar(&format!(r#"SELECT COUNT(*) FROM "Course" c WHERE {COURSE_FILTER}"#))
        .bind(&search)
        .bind(&query.level)
        .fetch_one(db)
        .await?;

    let course_ids: Vec<String> = courses.iter().map(|course| course.id.clone()).collect();
    let lesson_counts: Vec<(String, i64)> = sqlx::query_as(
        r#"SELECT m."courseId", COUNT(l."id") FROM "Module" m JOIN "Lesson" l ON l."moduleId" = m."id"
           WHERE m."courseId" = ANY($1) GROUP BY m."courseId""#,
    )
    .bind(&course_ids)
    .fetch_all(db)
    .await?;
    let lesson_counts: std::collections::HashMap<_, _> = lesson_counts.into_iter().collect();
    let levels = levels_by_id(db).await?;
    let categories = categories_by_id(db).await?;

    let items = courses
        .into_iter()
        .map(|mut course| {
            course.summary = course.display_summary();
            Ok(CourseListItem {
                level: levels.get(&course.level_id).cloned().ok_or_else(|| anyhow::anyhow!("course level missing"))?,
                category: categories.get(&course.category_id).cloned().ok_or_else(|| anyhow::anyhow!("course category missing"))?,
                lesson_count: lesson_counts.get(&course.id).copied().unwrap_or(0),
                course,
            })
        })
        .collect::<AppResult<Vec<_>>>()?;
    Ok(Paginated { items, pagination: Pagination::new(query.page, query.limit, total) })
}

pub async fn get_course_by_slug(db: &PgPool, slug: &str, user_id: Option<&str>) -> AppResult<CourseDetail> {
    let mut course: Course = sqlx::query_as(r#"SELECT * FROM "Course" WHERE "slug" = $1 AND "status" = 'PUBLISHED'"#)
        .bind(slug)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::not_found("Không tìm thấy khóa học."))?;
    let level: CourseLevel = sqlx::query_as(r#"SELECT * FROM "CourseLevel" WHERE "id" = $1"#).bind(&course.level_id).fetch_one(db).await?;
    let category: CourseCategory =
        sqlx::query_as(r#"SELECT * FROM "CourseCategory" WHERE "id" = $1"#).bind(&course.category_id).fetch_one(db).await?;
    let modules: Vec<Module> =
        sqlx::query_as(r#"SELECT * FROM "Module" WHERE "courseId" = $1 ORDER BY "sortOrder" ASC"#).bind(&course.id).fetch_all(db).await?;
    let lessons: Vec<LessonOutline> = sqlx::query_as(
        r#"SELECT l."id", l."moduleId", l."title", l."summary", l."durationMinutes", l."sortOrder"
           FROM "Lesson" l JOIN "Module" m ON m."id" = l."moduleId"
           WHERE m."courseId" = $1 ORDER BY l."sortOrder" ASC"#,
    )
    .bind(&course.id)
    .fetch_all(db)
    .await?;

    let (progress, lesson_progress) = match user_id {
        Some(user_id) => {
            let progress: Option<UserCourseProgress> =
                sqlx::query_as(r#"SELECT * FROM "UserCourseProgress" WHERE "userId" = $1 AND "courseId" = $2"#)
                    .bind(user_id)
                    .bind(&course.id)
                    .fetch_optional(db)
                    .await?;
            let lesson_progress: Vec<LessonProgressRef> = sqlx::query_as(
                r#"SELECT p."lessonId", p."progressPct", p."status" FROM "UserLessonProgress" p
                   JOIN "Lesson" l ON l."id" = p."lessonId" JOIN "Module" m ON m."id" = l."moduleId"
                   WHERE p."userId" = $1 AND m."courseId" = $2"#,
            )
            .bind(user_id)
            .bind(&course.id)
            .fetch_all(db)
            .await?;
            (progress, lesson_progress)
        }
        None => (None, Vec::new()),
    };
    let progress_by_lesson = super::common::index_by(lesson_progress, |item| item.lesson_id.clone());

    let mut lessons_by_module = group_by(lessons, |lesson| lesson.module_id.clone());
    let modules = modules
        .into_iter()
        .map(|module| {
            let lessons = lessons_by_module
                .remove(&module.id)
                .unwrap_or_default()
                .into_iter()
                .map(|mut lesson| {
                    lesson.progress = progress_by_lesson.get(&lesson.id).cloned();
                    lesson
                })
                .collect();
            ModuleWithLessons { module, lessons }
        })
        .collect();

    course.summary = course.display_summary();
    Ok(CourseDetail { course, level, category, progress, modules })
}

pub async fn get_lesson(db: &PgPool, lesson_id: &str, user_id: Option<&str>, section: Option<u8>) -> AppResult<LessonDetail> {
    let lesson: Lesson = sqlx::query_as(r#"SELECT * FROM "Lesson" WHERE "id" = $1 AND "status" = 'PUBLISHED'"#)
        .bind(lesson_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::not_found("Không tìm thấy bài học."))?;
    let module = module_with_course_ref(db, &lesson.module_id).await?;
    let wants = |n| section.is_none() || section == Some(n);
    let sections = if section.is_none() { lesson_sections(db, lesson_id).await? } else { Vec::new() };
    let content_blocks = if wants(1) { lesson_content_blocks(db, lesson_id).await? } else { Vec::new() };
    let lesson_words = if wants(2) {
        sqlx::query_as::<_, LessonWord>(
            r#"SELECT lv."lessonId", lv."vocabularyId", lv."sortOrder", v.*
               FROM "LessonVocabulary" lv JOIN "Vocabulary" v ON v."id" = lv."vocabularyId"
               WHERE lv."lessonId" = $1 ORDER BY lv."sortOrder" ASC"#,
        )
        .bind(lesson_id)
        .fetch_all(db)
        .await?
    } else {
        Vec::new()
    };
    let listening = if wants(3) {
        let listening: Vec<ListeningExercise> =
            sqlx::query_as(r#"SELECT * FROM "ListeningExercise" WHERE "lessonId" = $1 ORDER BY "sortOrder" ASC"#)
                .bind(lesson_id)
                .fetch_all(db)
                .await?;
        attach_questions(db, "ListeningQuestion", listening, |e| e.id.clone()).await?
    } else {
        Vec::new()
    };
    let speaking = if wants(4) {
        sqlx::query_as::<_, SpeakingExercise>(r#"SELECT * FROM "SpeakingExercise" WHERE "lessonId" = $1 ORDER BY "sortOrder" ASC"#)
            .bind(lesson_id)
            .fetch_all(db)
            .await?
    } else {
        Vec::new()
    };
    let reading = if wants(5) {
        let reading: Vec<ReadingExercise> =
            sqlx::query_as(r#"SELECT * FROM "ReadingExercise" WHERE "lessonId" = $1 ORDER BY "sortOrder" ASC"#)
                .bind(lesson_id)
                .fetch_all(db)
                .await?;
        attach_questions(db, "ReadingQuestion", reading, |e| e.id.clone()).await?
    } else {
        Vec::new()
    };
    let writing = if wants(6) {
        sqlx::query_as::<_, WritingExercise>(r#"SELECT * FROM "WritingExercise" WHERE "lessonId" = $1 ORDER BY "sortOrder" ASC"#)
            .bind(lesson_id)
            .fetch_all(db)
            .await?
    } else {
        Vec::new()
    };
    let quizzes = if section.is_none() { lesson_quizzes(db, lesson_id).await? } else { Vec::new() };
    let progress = match user_id {
        Some(user_id) => {
            sqlx::query_as(r#"SELECT * FROM "UserLessonProgress" WHERE "userId" = $1 AND "lessonId" = $2"#)
                .bind(user_id)
                .bind(lesson_id)
                .fetch_optional(db)
                .await?
        }
        None => None,
    };

    Ok(LessonDetail { lesson, module, sections, content_blocks, lesson_words, listening, speaking, reading, writing, quizzes, progress })
}

pub async fn module_with_course_ref(db: &PgPool, module_id: &str) -> AppResult<ModuleWithCourse<CourseRef>> {
    let module: Module = sqlx::query_as(r#"SELECT * FROM "Module" WHERE "id" = $1"#).bind(module_id).fetch_one(db).await?;
    let course: CourseRef = sqlx::query_as(r#"SELECT "id", "slug", "title", "coverColor" FROM "Course" WHERE "id" = $1"#)
        .bind(&module.course_id)
        .fetch_one(db)
        .await?;
    Ok(ModuleWithCourse { module, course })
}

pub async fn lesson_sections(db: &PgPool, lesson_id: &str) -> AppResult<Vec<LessonSection>> {
    Ok(sqlx::query_as(r#"SELECT * FROM "LessonSection" WHERE "lessonId" = $1 ORDER BY "sortOrder" ASC"#)
        .bind(lesson_id)
        .fetch_all(db)
        .await?)
}

pub async fn lesson_content_blocks(db: &PgPool, lesson_id: &str) -> AppResult<Vec<LessonContentBlock>> {
    Ok(sqlx::query_as(r#"SELECT * FROM "LessonContentBlock" WHERE "lessonId" = $1 ORDER BY "sortOrder" ASC"#)
        .bind(lesson_id)
        .fetch_all(db)
        .await?)
}

/// Loads the questions of listening or reading exercises (`table` is a fixed table name).
pub async fn attach_questions<E>(
    db: &PgPool,
    table: &'static str,
    exercises: Vec<E>,
    id: impl Fn(&E) -> String,
) -> AppResult<Vec<WithQuestions<E>>> {
    let ids: Vec<String> = exercises.iter().map(&id).collect();
    let questions: Vec<ExerciseQuestion> =
        sqlx::query_as(&format!(r#"SELECT * FROM "{table}" WHERE "exerciseId" = ANY($1)"#)).bind(&ids).fetch_all(db).await?;
    let mut by_exercise = group_by(questions, |question| question.exercise_id.clone());
    Ok(exercises
        .into_iter()
        .map(|exercise| {
            let questions = by_exercise.remove(&id(&exercise)).unwrap_or_default();
            WithQuestions { exercise, questions }
        })
        .collect())
}

async fn lesson_quizzes(db: &PgPool, lesson_id: &str) -> AppResult<Vec<QuizDetail>> {
    let quizzes: Vec<Quiz> = sqlx::query_as(r#"SELECT * FROM "Quiz" WHERE "lessonId" = $1"#).bind(lesson_id).fetch_all(db).await?;
    let quiz_ids: Vec<String> = quizzes.iter().map(|quiz| quiz.id.clone()).collect();
    let questions: Vec<QuizQuestion> = sqlx::query_as(r#"SELECT * FROM "QuizQuestion" WHERE "quizId" = ANY($1) ORDER BY "sortOrder" ASC"#)
        .bind(&quiz_ids)
        .fetch_all(db)
        .await?;
    let question_ids: Vec<String> = questions.iter().map(|question| question.id.clone()).collect();
    let answers: Vec<QuizAnswer> =
        sqlx::query_as(r#"SELECT * FROM "QuizAnswer" WHERE "questionId" = ANY($1)"#).bind(&question_ids).fetch_all(db).await?;
    let mut answers_by_question = group_by(answers, |answer| answer.question_id.clone());
    let mut questions_by_quiz = group_by(questions, |question| question.quiz_id.clone());
    Ok(quizzes
        .into_iter()
        .map(|quiz| {
            let questions = questions_by_quiz
                .remove(&quiz.id)
                .unwrap_or_default()
                .into_iter()
                .map(|question| QuizQuestionDetail { answers: answers_by_question.remove(&question.id).unwrap_or_default(), question })
                .collect();
            QuizDetail { quiz, questions }
        })
        .collect())
}

/// Marks a lesson completed, recomputes the course progress and awards 20 XP.
pub async fn complete_lesson(db: &PgPool, user_id: &str, lesson_id: &str) -> AppResult<UserLessonProgress> {
    let course_id: String =
        sqlx::query_scalar(r#"SELECT m."courseId" FROM "Lesson" l JOIN "Module" m ON m."id" = l."moduleId" WHERE l."id" = $1"#)
            .bind(lesson_id)
            .fetch_optional(db)
            .await?
            .ok_or_else(|| AppError::not_found("Không tìm thấy bài học."))?;

    let mut tx = db.begin().await?;
    let progress: UserLessonProgress = sqlx::query_as(
        r#"INSERT INTO "UserLessonProgress" ("id", "userId", "lessonId", "progressPct", "status", "completedAt", "updatedAt")
           VALUES ($1, $2, $3, 100, 'COMPLETED', now(), now())
           ON CONFLICT ("userId", "lessonId") DO UPDATE
             SET "progressPct" = 100, "status" = 'COMPLETED', "completedAt" = now(), "updatedAt" = now()
           RETURNING *"#,
    )
    .bind(new_id())
    .bind(user_id)
    .bind(lesson_id)
    .fetch_one(&mut *tx)
    .await?;
    let lessons_in_course: i64 = sqlx::query_scalar(
        r#"SELECT COUNT(*) FROM "Lesson" l JOIN "Module" m ON m."id" = l."moduleId"
           WHERE m."courseId" = $1 AND l."status" = 'PUBLISHED'"#,
    )
    .bind(&course_id)
    .fetch_one(&mut *tx)
    .await?;
    let completed_lessons: i64 = sqlx::query_scalar(
        r#"SELECT COUNT(*) FROM "UserLessonProgress" p JOIN "Lesson" l ON l."id" = p."lessonId"
           JOIN "Module" m ON m."id" = l."moduleId"
           WHERE p."userId" = $1 AND p."status" = 'COMPLETED' AND m."courseId" = $2"#,
    )
    .bind(user_id)
    .bind(&course_id)
    .fetch_one(&mut *tx)
    .await?;
    let (progress_pct, status) = course_progress(completed_lessons, lessons_in_course);
    sqlx::query(
        r#"INSERT INTO "UserCourseProgress" ("id", "userId", "courseId", "progressPct", "status", "lastLessonId", "updatedAt")
           VALUES ($1, $2, $3, $4, $5::"ProgressStatus", $6, now())
           ON CONFLICT ("userId", "courseId") DO UPDATE
             SET "progressPct" = EXCLUDED."progressPct", "status" = EXCLUDED."status",
                 "lastLessonId" = EXCLUDED."lastLessonId", "updatedAt" = now()"#,
    )
    .bind(new_id())
    .bind(user_id)
    .bind(&course_id)
    .bind(progress_pct)
    .bind(status)
    .bind(lesson_id)
    .execute(&mut *tx)
    .await?;
    sqlx::query(r#"INSERT INTO "ExperienceLog" ("id", "userId", "amount", "reason") VALUES ($1, $2, 20, 'Hoàn thành bài học')"#)
        .bind(new_id())
        .bind(user_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(progress)
}

/// Percentage (0–100) of published lessons completed and the resulting status.
pub fn course_progress(completed: i64, total: i64) -> (i32, ProgressStatus) {
    if total <= 0 {
        return (100, ProgressStatus::Completed);
    }
    let pct = ((completed as f64 / total as f64) * 100.0).round().clamp(0.0, 100.0) as i32;
    let status = if completed >= total { ProgressStatus::Completed } else { ProgressStatus::InProgress };
    (pct, status)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn course_progress_rounds_and_completes() {
        assert_eq!(course_progress(1, 3), (33, ProgressStatus::InProgress));
        assert_eq!(course_progress(2, 3), (67, ProgressStatus::InProgress));
        assert_eq!(course_progress(3, 3), (100, ProgressStatus::Completed));
        assert_eq!(course_progress(4, 3), (100, ProgressStatus::Completed));
        assert_eq!(course_progress(0, 0), (100, ProgressStatus::Completed));
    }
}
