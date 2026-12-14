//! Learner dashboard, vocabulary and spaced-repetition reviews, statistics and leaderboard.

use chrono::{Duration, Utc};
use serde_json::json;
use sqlx::PgPool;

use super::common::{group_by, index_by};
use crate::{
    dto::{
        course::{LessonWithModule, ModuleWithCourse, ModuleWithLessons},
        learning::*,
    },
    http::error::AppResult,
    http::response::{Paginated, Pagination},
    models::*,
    utils::{id::new_id, text::contains_pattern, time::Timestamp},
};

pub async fn dashboard(db: &PgPool, user_id: &str) -> AppResult<Dashboard> {
    let user: Option<(String, String)> =
        sqlx::query_as(r#"SELECT "id", "name" FROM "User" WHERE "id" = $1"#).bind(user_id).fetch_optional(db).await?;
    let profile: Option<UserProfile> =
        sqlx::query_as(r#"SELECT * FROM "UserProfile" WHERE "userId" = $1"#).bind(user_id).fetch_optional(db).await?;
    let streak: Option<UserStreak> =
        sqlx::query_as(r#"SELECT * FROM "UserStreak" WHERE "userId" = $1"#).bind(user_id).fetch_optional(db).await?;
    let (vocabulary_count, learned_count, due_reviews, xp): (i64, i64, i64, i64) = sqlx::query_as(
        r#"SELECT
            (SELECT COUNT(*) FROM "UserVocabularyProgress" WHERE "userId" = $1),
            (SELECT COUNT(*) FROM "UserVocabularyProgress" WHERE "userId" = $1 AND "status" = 'KNOWN'),
            (SELECT COUNT(*) FROM "UserVocabularyProgress" WHERE "userId" = $1 AND "nextReviewAt" <= now()),
            (SELECT COALESCE(SUM("amount"), 0)::bigint FROM "ExperienceLog" WHERE "userId" = $1)"#,
    )
    .bind(user_id)
    .fetch_one(db)
    .await?;

    let continue_learning = continue_learning(db, user_id).await?;
    let recent_lessons = recent_lessons(db, user_id).await?;
    let achievements: Vec<UserAchievementDetail> = sqlx::query_as(
        r#"SELECT ua.*, a.* FROM "UserAchievement" ua JOIN "Achievement" a ON a."id" = ua."achievementId"
           WHERE ua."userId" = $1 ORDER BY ua."unlockedAt" DESC LIMIT 4"#,
    )
    .bind(user_id)
    .fetch_all(db)
    .await?;

    let total_minutes = profile.as_ref().map_or(0, |profile| profile.total_minutes);
    let daily_target = profile.as_ref().map_or(15, |profile| profile.daily_target);
    Ok(Dashboard {
        stats: DashboardStats { xp, level: learner_level(xp), vocabulary_count, learned_count, due_reviews, total_minutes },
        streak: match streak {
            Some(streak) => serde_json::to_value(streak).map_err(anyhow::Error::from)?,
            None => json!({ "currentStreak": 0, "longestStreak": 0 }),
        },
        daily_goal: DailyGoal { target: daily_target, completed: total_minutes.min(daily_target) },
        user: user.map(|(id, name)| DashboardUser { id, name, profile }),
        continue_learning,
        recent_lessons,
        achievements,
    })
}

/// The most recently touched course that is not completed yet.
async fn continue_learning(db: &PgPool, user_id: &str) -> AppResult<Option<ContinueLearning>> {
    let Some(active): Option<UserCourseProgress> = sqlx::query_as(
        r#"SELECT * FROM "UserCourseProgress" WHERE "userId" = $1 AND "status" <> 'COMPLETED' ORDER BY "updatedAt" DESC LIMIT 1"#,
    )
    .bind(user_id)
    .fetch_optional(db)
    .await?
    else {
        return Ok(None);
    };
    let course: Course = sqlx::query_as(r#"SELECT * FROM "Course" WHERE "id" = $1"#).bind(&active.course_id).fetch_one(db).await?;
    let level: CourseLevel = sqlx::query_as(r#"SELECT * FROM "CourseLevel" WHERE "id" = $1"#).bind(&course.level_id).fetch_one(db).await?;
    let modules: Vec<Module> =
        sqlx::query_as(r#"SELECT * FROM "Module" WHERE "courseId" = $1 ORDER BY "sortOrder" ASC"#).bind(&course.id).fetch_all(db).await?;
    let lessons: Vec<LessonBrief> = sqlx::query_as(
        r#"SELECT l."id", l."moduleId", l."title", l."durationMinutes", l."sortOrder"
           FROM "Lesson" l JOIN "Module" m ON m."id" = l."moduleId" WHERE m."courseId" = $1 ORDER BY l."sortOrder" ASC"#,
    )
    .bind(&course.id)
    .fetch_all(db)
    .await?;
    let mut lessons_by_module = group_by(lessons, |lesson| lesson.module_id.clone());
    let modules: Vec<_> = modules
        .into_iter()
        .map(|module| ModuleWithLessons { lessons: lessons_by_module.remove(&module.id).unwrap_or_default(), module })
        .collect();
    let next_lesson = modules.first().and_then(|module| module.lessons.first()).cloned();
    Ok(Some(ContinueLearning { course: CourseWithModules { course, level, modules }, progress: active.progress_pct, next_lesson }))
}

async fn recent_lessons(db: &PgPool, user_id: &str) -> AppResult<Vec<RecentLesson>> {
    let progress: Vec<UserLessonProgress> =
        sqlx::query_as(r#"SELECT * FROM "UserLessonProgress" WHERE "userId" = $1 ORDER BY "updatedAt" DESC LIMIT 4"#)
            .bind(user_id)
            .fetch_all(db)
            .await?;
    let mut items = Vec::with_capacity(progress.len());
    for progress in progress {
        let lesson: Lesson = sqlx::query_as(r#"SELECT * FROM "Lesson" WHERE "id" = $1"#).bind(&progress.lesson_id).fetch_one(db).await?;
        let module: Module = sqlx::query_as(r#"SELECT * FROM "Module" WHERE "id" = $1"#).bind(&lesson.module_id).fetch_one(db).await?;
        let course: CourseBadge = sqlx::query_as(r#"SELECT "title", "coverColor", "slug" FROM "Course" WHERE "id" = $1"#)
            .bind(&module.course_id)
            .fetch_one(db)
            .await?;
        items.push(RecentLesson { progress, lesson: LessonWithModule { lesson, module: ModuleWithCourse { module, course } } });
    }
    Ok(items)
}

const VOCABULARY_FILTER: &str = r#""language" = 'zh-CN'
    AND ($1::text IS NULL OR "simplified" ILIKE $1 OR "pinyin" ILIKE $1 OR "meaningVi" ILIKE $1)
    AND ($2::text IS NULL OR "hskLevel" = $2)"#;

pub async fn list_vocabulary(db: &PgPool, query: VocabularyQuery, user_id: Option<&str>) -> AppResult<Paginated<VocabularyItem>> {
    let search = query.search.as_deref().map(contains_pattern);
    let words: Vec<Vocabulary> =
        sqlx::query_as(&format!(r#"SELECT * FROM "Vocabulary" WHERE {VOCABULARY_FILTER} ORDER BY "simplified" ASC LIMIT $3 OFFSET $4"#))
            .bind(&search)
            .bind(&query.hsk)
            .bind(query.limit)
            .bind(Pagination::offset(query.page, query.limit))
            .fetch_all(db)
            .await?;
    let total: i64 = sqlx::query_scalar(&format!(r#"SELECT COUNT(*) FROM "Vocabulary" WHERE {VOCABULARY_FILTER}"#))
        .bind(&search)
        .bind(&query.hsk)
        .fetch_one(db)
        .await?;

    let mut progress_by_word = match user_id {
        Some(user_id) => {
            let ids: Vec<String> = words.iter().map(|word| word.id.clone()).collect();
            let progress: Vec<UserVocabularyProgress> =
                sqlx::query_as(r#"SELECT * FROM "UserVocabularyProgress" WHERE "userId" = $1 AND "vocabularyId" = ANY($2)"#)
                    .bind(user_id)
                    .bind(&ids)
                    .fetch_all(db)
                    .await?;
            Some(group_by(progress, |item| item.vocabulary_id.clone()))
        }
        None => None,
    };
    let items = words
        .into_iter()
        .map(|vocabulary| VocabularyItem {
            progress: progress_by_word.as_mut().map(|groups| groups.remove(&vocabulary.id).unwrap_or_default()),
            vocabulary,
        })
        .collect();
    Ok(Paginated { items, pagination: Pagination::new(query.page, query.limit, total) })
}

pub async fn due_reviews(db: &PgPool, user_id: &str) -> AppResult<Vec<DueReview>> {
    let progress: Vec<UserVocabularyProgress> = sqlx::query_as(
        r#"SELECT * FROM "UserVocabularyProgress" WHERE "userId" = $1 AND "nextReviewAt" <= now() ORDER BY "nextReviewAt" ASC LIMIT 20"#,
    )
    .bind(user_id)
    .fetch_all(db)
    .await?;
    let ids: Vec<String> = progress.iter().map(|item| item.vocabulary_id.clone()).collect();
    let words: Vec<Vocabulary> = sqlx::query_as(r#"SELECT * FROM "Vocabulary" WHERE "id" = ANY($1)"#).bind(&ids).fetch_all(db).await?;
    let words = index_by(words, |word| word.id.clone());
    Ok(progress
        .into_iter()
        .filter_map(|progress| Some(DueReview { vocabulary: words.get(&progress.vocabulary_id)?.clone(), progress }))
        .collect())
}

/// Days until the next review, from the rating and the previous interval.
pub fn next_interval(rating: ReviewRating, previous: Option<i32>) -> i32 {
    let previous = previous.unwrap_or(1);
    match rating {
        ReviewRating::Again => 0,
        ReviewRating::Hard => (previous + 1).max(1),
        ReviewRating::Good => (previous * 2).max(2),
        ReviewRating::Easy => (previous * 3).max(4),
    }
}

pub async fn review_vocabulary(db: &PgPool, user_id: &str, vocabulary_id: &str, rating: ReviewRating) -> AppResult<UserVocabularyProgress> {
    let previous: Option<i32> =
        sqlx::query_scalar(r#"SELECT "interval" FROM "UserVocabularyProgress" WHERE "userId" = $1 AND "vocabularyId" = $2"#)
            .bind(user_id)
            .bind(vocabulary_id)
            .fetch_optional(db)
            .await?;
    let interval = next_interval(rating, previous);
    let status = if matches!(rating, ReviewRating::Easy | ReviewRating::Good) { "KNOWN" } else { "LEARNING" };
    let ease_delta = match rating {
        ReviewRating::Easy => 0.1,
        ReviewRating::Again => -0.2,
        _ => 0.0,
    };
    Ok(sqlx::query_as(
        r#"INSERT INTO "UserVocabularyProgress"
             ("id", "userId", "vocabularyId", "status", "interval", "reviewCount", "lastReviewedAt", "nextReviewAt")
           VALUES ($1, $2, $3, $4, $5, 1, now(), now() + make_interval(days => $5))
           ON CONFLICT ("userId", "vocabularyId") DO UPDATE SET
             "status" = EXCLUDED."status",
             "interval" = EXCLUDED."interval",
             "reviewCount" = "UserVocabularyProgress"."reviewCount" + 1,
             "lastReviewedAt" = EXCLUDED."lastReviewedAt",
             "nextReviewAt" = EXCLUDED."nextReviewAt",
             "easeFactor" = "UserVocabularyProgress"."easeFactor" + $6
           RETURNING *"#,
    )
    .bind(new_id())
    .bind(user_id)
    .bind(vocabulary_id)
    .bind(status)
    .bind(interval)
    .bind(ease_delta)
    .fetch_one(db)
    .await?)
}

pub async fn statistics(db: &PgPool, user_id: &str) -> AppResult<Statistics> {
    let total_minutes: Option<i32> =
        sqlx::query_scalar(r#"SELECT "totalMinutes" FROM "UserProfile" WHERE "userId" = $1"#).bind(user_id).fetch_optional(db).await?;
    let course_progress: Vec<UserCourseProgress> =
        sqlx::query_as(r#"SELECT * FROM "UserCourseProgress" WHERE "userId" = $1"#).bind(user_id).fetch_all(db).await?;
    let (completed_lessons, vocabulary): (i64, i64) = sqlx::query_as(
        r#"SELECT
            (SELECT COUNT(*) FROM "UserLessonProgress" WHERE "userId" = $1 AND "status" = 'COMPLETED'),
            (SELECT COUNT(*) FROM "UserVocabularyProgress" WHERE "userId" = $1)"#,
    )
    .bind(user_id)
    .fetch_one(db)
    .await?;
    let now = Utc::now();
    let since = Timestamp((now - Duration::days(6)).naive_utc());
    let activity: Vec<Timestamp> =
        sqlx::query_scalar(r#"SELECT "createdAt" FROM "ExperienceLog" WHERE "userId" = $1 AND "createdAt" >= $2 ORDER BY "createdAt" ASC"#)
            .bind(user_id)
            .bind(since)
            .fetch_all(db)
            .await?;

    // Each activity log counts as five minutes of study on its (UTC) day.
    let mut minutes_by_day = std::collections::HashMap::<String, i64>::new();
    for created_at in activity {
        *minutes_by_day.entry(created_at.date_key()).or_default() += 5;
    }
    let weekly_activity = (0..7)
        .map(|index| {
            let date = (now - Duration::days(6 - index)).format("%Y-%m-%d").to_string();
            DailyActivity { minutes: minutes_by_day.get(&date).copied().unwrap_or(0), date }
        })
        .collect();

    let course_ids: Vec<String> = course_progress.iter().map(|item| item.course_id.clone()).collect();
    let courses: Vec<(String, String, String)> =
        sqlx::query_as(r#"SELECT "id", "title", "coverColor" FROM "Course" WHERE "id" = ANY($1)"#).bind(&course_ids).fetch_all(db).await?;
    let courses = index_by(courses, |course| course.0.clone());
    let course_progress: Vec<CourseProgressItem> = course_progress
        .into_iter()
        .filter_map(|progress| {
            let (_, title, cover_color) = courses.get(&progress.course_id)?.clone();
            Some(CourseProgressItem { progress, course: CourseColor { title, cover_color } })
        })
        .collect();

    Ok(Statistics {
        totals: StatisticsTotals {
            total_minutes: total_minutes.unwrap_or(0),
            completed_lessons,
            vocabulary,
            active_courses: course_progress.len(),
        },
        weekly_activity,
        skill_scores: vec![
            SkillScore { skill: "Nghe", score: 82 },
            SkillScore { skill: "Nói", score: 74 },
            SkillScore { skill: "Đọc", score: 90 },
            SkillScore { skill: "Viết", score: 70 },
        ],
        course_progress,
    })
}

/// One point per completed activity, independent of account-wide XP.
pub async fn language_leaderboard(db: &PgPool, lang: &str) -> AppResult<Vec<LeaderboardEntry>> {
    let rows: Vec<(String, i64, i64)> = sqlx::query_as(
        r#"WITH totals AS (
            SELECT u.id, u.name, count(*) AS points
            FROM language_progress p JOIN "User" u ON u.id = p.user_id
            CROSS JOIN LATERAL jsonb_each(p.state) AS item(k, v)
            WHERE p.lang = $1 AND u.status = 'ACTIVE' AND v = 'true'::jsonb
              AND (k ~ '^situ-[0-9]+-[0-3]-[0-3]$'
                OR (p.lang = 'zh' AND k ~ '^([0-9]+-[0-4]-[0-9]+|scene-[0-6]-[0-3])$')
                OR (p.lang <> 'zh' AND k ~ '^(hoc|nghe|noi|doc|viet)-[0-9]+$'))
            GROUP BY u.id, u.name
        )
        SELECT name, points, rank() OVER (ORDER BY points DESC)
        FROM totals ORDER BY points DESC, name, id LIMIT 20"#,
    ).bind(lang).fetch_all(db).await?;
    Ok(rows.into_iter().map(|(name, xp, rank)| LeaderboardEntry {
        rank: rank as usize, name, xp, level: lang.to_owned(),
    }).collect())
}

/// Top 20 active learners by number of XP events, ranked by total XP.
pub async fn leaderboard(db: &PgPool) -> AppResult<Vec<LeaderboardEntry>> {
    let rows: Vec<(String, Option<String>, i64)> = sqlx::query_as(
        r#"SELECT u."name", p."currentLevel", COALESCE(SUM(e."amount"), 0)::bigint AS xp
           FROM "User" u
           LEFT JOIN "UserProfile" p ON p."userId" = u."id"
           LEFT JOIN "ExperienceLog" e ON e."userId" = u."id"
           WHERE u."status" = 'ACTIVE'
           GROUP BY u."id", p."currentLevel"
           ORDER BY COUNT(e."id") DESC, u."createdAt" ASC
           LIMIT 20"#,
    )
    .fetch_all(db)
    .await?;
    let mut entries: Vec<LeaderboardEntry> = rows
        .into_iter()
        .map(|(name, level, xp)| LeaderboardEntry { rank: 0, name, level: level.unwrap_or_else(|| "HSK 1".into()), xp })
        .collect();
    entries.sort_by_key(|entry| std::cmp::Reverse(entry.xp));
    for (index, entry) in entries.iter_mut().enumerate() {
        entry.rank = index + 1;
    }
    Ok(entries)
}

pub fn learner_level(xp: i64) -> LearnerLevel {
    let (number, label) = match xp {
        5000.. => (5, "Master"),
        3000.. => (4, "Scholar"),
        1500.. => (3, "Learner"),
        500.. => (2, "Explorer"),
        _ => (1, "Beginner"),
    };
    LearnerLevel { number, label }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_xp_to_learner_levels() {
        assert_eq!(learner_level(0), LearnerLevel { number: 1, label: "Beginner" });
        assert_eq!(learner_level(500), LearnerLevel { number: 2, label: "Explorer" });
        assert_eq!(learner_level(1500), LearnerLevel { number: 3, label: "Learner" });
        assert_eq!(learner_level(3000), LearnerLevel { number: 4, label: "Scholar" });
        assert_eq!(learner_level(5000), LearnerLevel { number: 5, label: "Master" });
    }

    #[test]
    fn review_intervals_grow_with_rating() {
        assert_eq!(next_interval(ReviewRating::Again, Some(8)), 0);
        assert_eq!(next_interval(ReviewRating::Hard, None), 2);
        assert_eq!(next_interval(ReviewRating::Good, None), 2);
        assert_eq!(next_interval(ReviewRating::Good, Some(3)), 6);
        assert_eq!(next_interval(ReviewRating::Easy, None), 4);
        assert_eq!(next_interval(ReviewRating::Easy, Some(0)), 4);
        assert_eq!(next_interval(ReviewRating::Hard, Some(0)), 1);
    }
}
