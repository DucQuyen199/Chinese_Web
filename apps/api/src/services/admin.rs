//! Admin back office: users, courses, modules, lessons, lesson content, HSK overview and notifications.

use sqlx::{PgPool, Postgres, QueryBuilder};

use super::{
    common::{categories_by_id, course_ids_for_level_code, group_by, index_by, levels_by_id, skill_breakdown},
    course::{lesson_content_blocks, lesson_sections, module_with_course_ref},
};
use crate::{
    dto::{admin::*, course::ModuleWithCourse},
    http::error::{AppError, AppResult},
    http::response::{Paginated, Pagination},
    http::validation::Field,
    models::*,
    utils::{
        id::new_id,
        text::{contains_pattern, is_media_url, truncate_chars},
    },
};

// ----- summary & users -----------------------------------------------------

pub async fn summary(db: &PgPool) -> AppResult<AdminSummary> {
    let row: (i64, i64, i64, i64, i64, i64, i64, i64, i64) = sqlx::query_as(
        r#"SELECT
            (SELECT COUNT(*) FROM "User"),
            (SELECT COUNT(*) FROM "User" WHERE "status" = 'ACTIVE' AND "lastLoginAt" >= now() - interval '30 days'),
            (SELECT COUNT(*) FROM "Course"),
            (SELECT COUNT(*) FROM "Course" WHERE "status" = 'PUBLISHED'),
            (SELECT COUNT(*) FROM "Lesson"),
            (SELECT COUNT(*) FROM "Vocabulary" WHERE "language" = 'zh-CN'),
            (SELECT COUNT(*) FROM "HskLevel"),
            (SELECT (SELECT COUNT(*) FROM "ListeningExercise") + (SELECT COUNT(*) FROM "SpeakingExercise")
                  + (SELECT COUNT(*) FROM "ReadingExercise") + (SELECT COUNT(*) FROM "WritingExercise")),
            (SELECT COUNT(*) FROM "Notification")"#,
    )
    .fetch_one(db)
    .await?;
    let (users, active_users, courses, published_courses, lessons, vocabulary, hsk_levels, exercises, notifications) = row;
    Ok(AdminSummary {
        users,
        active_users,
        courses,
        published_courses,
        lessons,
        vocabulary,
        hsk_levels,
        exercises,
        notifications,
        revenue: 0,
    })
}

const USER_FILTER: &str = r#"($1::text IS NULL OR u."name" ILIKE $1 OR u."email" ILIKE $1)
    AND ($2::text IS NULL OR u."status" = $2::"UserStatus")
    AND ($3::text IS NULL OR EXISTS (
        SELECT 1 FROM "UserRole" ur JOIN "Role" r ON r."id" = ur."roleId" WHERE ur."userId" = u."id" AND r."code" = $3))"#;

pub async fn list_users(db: &PgPool, query: AdminUsersQuery) -> AppResult<Paginated<AdminUserItem>> {
    let search = query.search.as_deref().map(contains_pattern);
    let status = query.status.map(UserStatus::as_str);
    let role = query.role.map(RoleCode::as_str);
    let users: Vec<User> =
        sqlx::query_as(&format!(r#"SELECT u.* FROM "User" u WHERE {USER_FILTER} ORDER BY u."createdAt" DESC LIMIT $4 OFFSET $5"#))
            .bind(&search)
            .bind(status)
            .bind(role)
            .bind(query.limit)
            .bind(Pagination::offset(query.page, query.limit))
            .fetch_all(db)
            .await?;
    let total: i64 = sqlx::query_scalar(&format!(r#"SELECT COUNT(*) FROM "User" u WHERE {USER_FILTER}"#))
        .bind(&search)
        .bind(status)
        .bind(role)
        .fetch_one(db)
        .await?;

    let ids: Vec<String> = users.iter().map(|user| user.id.clone()).collect();
    let roles: Vec<(String, String)> = sqlx::query_as(
        r#"SELECT ur."userId", r."code" FROM "UserRole" ur JOIN "Role" r ON r."id" = ur."roleId" WHERE ur."userId" = ANY($1)"#,
    )
    .bind(&ids)
    .fetch_all(db)
    .await?;
    let mut roles = group_by(roles, |(user_id, _)| user_id.clone());
    // (userId, has profile, currentLevel, notifications, course progress rows)
    let stats: Vec<(String, bool, Option<String>, i64, i64)> = sqlx::query_as(
        r#"SELECT u."id", p."id" IS NOT NULL, p."currentLevel",
                  (SELECT COUNT(*) FROM "Notification" n WHERE n."userId" = u."id"),
                  (SELECT COUNT(*) FROM "UserCourseProgress" c WHERE c."userId" = u."id")
           FROM "User" u LEFT JOIN "UserProfile" p ON p."userId" = u."id" WHERE u."id" = ANY($1)"#,
    )
    .bind(&ids)
    .fetch_all(db)
    .await?;
    let stats = index_by(stats, |row| row.0.clone());

    let items = users
        .into_iter()
        .map(|user| {
            let (_, has_profile, level, notification_count, course_count) =
                stats.get(&user.id).cloned().unwrap_or((String::new(), false, None, 0, 0));
            AdminUserItem {
                roles: roles.remove(&user.id).unwrap_or_default().into_iter().map(|(_, code)| code).collect(),
                level: has_profile.then_some(level),
                notification_count,
                course_count,
                id: user.id,
                name: user.name,
                email: user.email,
                avatar_url: user.avatar_url,
                status: user.status,
                created_at: user.created_at,
                last_login_at: user.last_login_at,
            }
        })
        .collect();
    Ok(Paginated { items, pagination: Pagination::new(query.page, query.limit, total) })
}

pub async fn update_user_status(db: &PgPool, actor_id: &str, user_id: &str, status: UserStatus) -> AppResult<UserStatusChange> {
    if user_id == actor_id {
        return Err(AppError::bad_request("Bạn không thể tự khóa tài khoản quản trị của mình."));
    }
    let row: Option<(String, UserStatus)> =
        sqlx::query_as(r#"UPDATE "User" SET "status" = $2::"UserStatus", "updatedAt" = now() WHERE "id" = $1 RETURNING "id", "status""#)
            .bind(user_id)
            .bind(status)
            .fetch_optional(db)
            .await?;
    let (id, status) = row.ok_or_else(|| AppError::not_found("Không tìm thấy người dùng."))?;
    Ok(UserStatusChange { id, status })
}

pub async fn update_user_role(db: &PgPool, actor_id: &str, user_id: &str, role: RoleCode) -> AppResult<UserRoleChange> {
    if user_id == actor_id {
        return Err(AppError::bad_request("Bạn không thể tự thay đổi vai trò quản trị của mình."));
    }
    let role_id: String = sqlx::query_scalar(r#"SELECT "id" FROM "Role" WHERE "code" = $1"#)
        .bind(role.as_str())
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::not_found("Vai trò chưa được cấu hình."))?;
    let mut tx = db.begin().await?;
    sqlx::query(r#"DELETE FROM "UserRole" WHERE "userId" = $1"#).bind(user_id).execute(&mut *tx).await?;
    sqlx::query(r#"INSERT INTO "UserRole" ("userId", "roleId") VALUES ($1, $2)"#).bind(user_id).bind(&role_id).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(UserRoleChange { id: user_id.to_owned(), role: role.as_str().to_owned() })
}

// ----- courses -------------------------------------------------------------

const COURSE_FILTER: &str = r#"($1::text IS NULL OR c."title" ILIKE $1 OR c."slug" ILIKE $1)
    AND ($2::text IS NULL OR c."status" = $2::"CourseStatus")
    AND ($3::text IS NULL OR c."levelId" IN (SELECT "id" FROM "CourseLevel" WHERE "code" = $3))"#;

pub async fn list_courses(db: &PgPool, query: AdminCoursesQuery) -> AppResult<Paginated<AdminCourseItem>> {
    let search = query.search.as_deref().map(contains_pattern);
    let status = query.status.map(CourseStatus::as_str);
    let courses: Vec<Course> =
        sqlx::query_as(&format!(r#"SELECT c.* FROM "Course" c WHERE {COURSE_FILTER} ORDER BY c."updatedAt" DESC LIMIT $4 OFFSET $5"#))
            .bind(&search)
            .bind(status)
            .bind(&query.level)
            .bind(query.limit)
            .bind(Pagination::offset(query.page, query.limit))
            .fetch_all(db)
            .await?;
    let total: i64 = sqlx::query_scalar(&format!(r#"SELECT COUNT(*) FROM "Course" c WHERE {COURSE_FILTER}"#))
        .bind(&search)
        .bind(status)
        .bind(&query.level)
        .fetch_one(db)
        .await?;

    let ids: Vec<String> = courses.iter().map(|course| course.id.clone()).collect();
    // (courseId, modules, lessons, learners)
    let counts: Vec<(String, i64, i64, i64)> = sqlx::query_as(
        r#"SELECT c."id",
                  (SELECT COUNT(*) FROM "Module" m WHERE m."courseId" = c."id"),
                  (SELECT COUNT(*) FROM "Lesson" l JOIN "Module" m ON m."id" = l."moduleId" WHERE m."courseId" = c."id"),
                  (SELECT COUNT(*) FROM "UserCourseProgress" p WHERE p."courseId" = c."id")
           FROM "Course" c WHERE c."id" = ANY($1)"#,
    )
    .bind(&ids)
    .fetch_all(db)
    .await?;
    let counts = index_by(counts, |row| row.0.clone());
    let levels = levels_by_id(db).await?;
    let categories = categories_by_id(db).await?;

    let items = courses
        .into_iter()
        .map(|course| {
            let (_, module_count, lesson_count, learner_count) = counts.get(&course.id).cloned().unwrap_or_default();
            Ok(AdminCourseItem {
                summary: course.display_summary(),
                level: levels.get(&course.level_id).cloned().ok_or_else(|| anyhow::anyhow!("course level missing"))?,
                category: categories.get(&course.category_id).cloned().ok_or_else(|| anyhow::anyhow!("course category missing"))?,
                module_count,
                lesson_count,
                learner_count,
                id: course.id,
                slug: course.slug,
                title: course.title,
                subtitle: course.subtitle,
                description: course.description,
                cover_color: course.cover_color,
                cover_image_url: course.cover_image_url,
                cover_image_alt: course.cover_image_alt,
                demo_video_url: course.demo_video_url,
                demo_video_thumbnail_url: course.demo_video_thumbnail_url,
                duration_hours: course.duration_hours,
                status: course.status,
                created_at: course.created_at,
                updated_at: course.updated_at,
            })
        })
        .collect::<AppResult<Vec<_>>>()?;
    Ok(Paginated { items, pagination: Pagination::new(query.page, query.limit, total) })
}

/// First non-empty of summary and subtitle (trimmed).
fn course_summary(summary: Option<&str>, subtitle: Option<&str>) -> String {
    [summary, subtitle].into_iter().flatten().map(str::trim).find(|value| !value.is_empty()).unwrap_or_default().to_owned()
}

/// What a course needs before it can be published.
struct Publishable<'a> {
    summary: &'a str,
    description: Option<&'a str>,
    cover_image_url: Option<&'a str>,
    cover_image_alt: Option<&'a str>,
    demo_video_url: Option<&'a str>,
}

fn assert_publishable(course: Publishable<'_>, status: CourseStatus) -> AppResult<()> {
    if status != CourseStatus::Published {
        return Ok(());
    }
    let blank = |value: Option<&str>| value.is_none_or(|value| value.trim().is_empty());
    let mut missing = Vec::new();
    if course.summary.encode_utf16().count() < 10 {
        missing.push("tóm tắt");
    }
    if blank(course.description) {
        missing.push("mô tả");
    }
    if course.cover_image_url.is_none_or(str::is_empty) {
        missing.push("ảnh đại diện");
    }
    if blank(course.cover_image_alt) {
        missing.push("văn bản thay thế cho ảnh");
    }
    if course.demo_video_url.is_none_or(str::is_empty) {
        missing.push("video demo");
    }
    if missing.is_empty() {
        Ok(())
    } else {
        Err(AppError::bad_request(format!("Không thể xuất bản khóa học vì còn thiếu: {}.", missing.join(", "))))
    }
}

async fn find_level(db: &PgPool, code: &str) -> AppResult<CourseLevel> {
    sqlx::query_as(r#"SELECT * FROM "CourseLevel" WHERE "code" = $1"#)
        .bind(code)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::not_found("Không tìm thấy cấp độ HSK."))
}

async fn find_category(db: &PgPool, slug: &str) -> AppResult<CourseCategory> {
    sqlx::query_as(r#"SELECT * FROM "CourseCategory" WHERE "slug" = $1"#)
        .bind(slug)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::not_found("Không tìm thấy danh mục khóa học."))
}

/// Value of an optional/nullable field, falling back to the stored value when absent or null.
fn or_existing<'a>(field: &'a Field<String>, existing: Option<&'a str>) -> Option<&'a str> {
    match field {
        Field::Value(value) => Some(value),
        _ => existing,
    }
}

pub async fn create_course(db: &PgPool, input: CourseFields) -> AppResult<CourseWithRefs> {
    let summary = course_summary(or_existing(&input.summary, None), or_existing(&input.subtitle, None));
    if summary.encode_utf16().count() < 10 {
        return Err(AppError::bad_request("Tóm tắt khóa học phải có ít nhất 10 ký tự."));
    }
    let status = input.status.clone().required();
    let description = input.description.clone().required();
    assert_publishable(
        Publishable {
            summary: &summary,
            description: Some(&description),
            cover_image_url: or_existing(&input.cover_image_url, None),
            cover_image_alt: or_existing(&input.cover_image_alt, None),
            demo_video_url: or_existing(&input.demo_video_url, None),
        },
        status,
    )?;
    let level = find_level(db, &input.level_code.clone().required()).await?;
    let category = find_category(db, &input.category_slug.clone().required()).await?;
    let subtitle = truncate_chars(or_existing(&input.subtitle, None).unwrap_or(&summary), 180);

    let mut tx = db.begin().await?;
    let course: Course = sqlx::query_as(
        r#"INSERT INTO "Course" ("id", "title", "slug", "subtitle", "summary", "description", "coverColor", "coverImageUrl",
             "coverImageAlt", "demoVideoUrl", "demoVideoThumbnailUrl", "durationHours", "status", "levelId", "categoryId", "updatedAt")
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::"CourseStatus", $14, $15, now())
           RETURNING *"#,
    )
    .bind(new_id())
    .bind(input.title.required())
    .bind(input.slug.required())
    .bind(subtitle)
    .bind(&summary)
    .bind(description)
    .bind(input.cover_color.required())
    .bind(input.cover_image_url.value())
    .bind(input.cover_image_alt.value())
    .bind(input.demo_video_url.value())
    .bind(input.demo_video_thumbnail_url.value())
    .bind(input.duration_hours.required() as i32)
    .bind(status)
    .bind(&level.id)
    .bind(&category.id)
    .fetch_one(&mut *tx)
    .await?;
    sqlx::query(r#"INSERT INTO "Module" ("id", "courseId", "title", "subtitle", "sortOrder") VALUES ($1, $2, $3, $4, 1)"#)
        .bind(new_id())
        .bind(&course.id)
        .bind("Module 1 · Bắt đầu")
        .bind("Từng bước vững chắc")
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(CourseWithRefs { course, level, category })
}

pub async fn update_course(db: &PgPool, course_id: &str, input: CourseFields) -> AppResult<CourseWithRefs> {
    let existing: Course = sqlx::query_as(r#"SELECT * FROM "Course" WHERE "id" = $1"#)
        .bind(course_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::not_found("Không tìm thấy khóa học."))?;
    let summary =
        course_summary(or_existing(&input.summary, Some(&existing.summary)), or_existing(&input.subtitle, Some(&existing.subtitle)));
    let next_status = input.status.clone().value().unwrap_or(existing.status);
    assert_publishable(
        Publishable {
            summary: &summary,
            description: or_existing(&input.description, Some(&existing.description)),
            cover_image_url: or_existing(&input.cover_image_url, existing.cover_image_url.as_deref()),
            cover_image_alt: or_existing(&input.cover_image_alt, existing.cover_image_alt.as_deref()),
            demo_video_url: or_existing(&input.demo_video_url, existing.demo_video_url.as_deref()),
        },
        next_status,
    )?;
    let level_id = match input.level_code.clone().value() {
        Some(code) => Some(find_level(db, &code).await?.id),
        None => None,
    };
    let category_id = match input.category_slug.clone().value() {
        Some(slug) => Some(find_category(db, &slug).await?.id),
        None => None,
    };

    let mut sql = QueryBuilder::<Postgres>::new(r#"UPDATE "Course" SET "updatedAt" = now()"#);
    set_value(&mut sql, "title", input.title.value());
    set_value(&mut sql, "slug", input.slug.value());
    if !input.summary.is_missing() || !input.subtitle.is_missing() {
        let subtitle = truncate_chars(or_existing(&input.subtitle, None).unwrap_or(&summary), 180);
        set_value(&mut sql, "summary", Some(summary));
        set_value(&mut sql, "subtitle", Some(subtitle));
    }
    set_value(&mut sql, "description", input.description.value());
    set_value(&mut sql, "durationHours", input.duration_hours.value().map(|hours| hours as i32));
    set_value(&mut sql, "coverColor", input.cover_color.value());
    set_patch(&mut sql, "coverImageUrl", input.cover_image_url.patch());
    set_patch(&mut sql, "coverImageAlt", input.cover_image_alt.patch());
    set_patch(&mut sql, "demoVideoUrl", input.demo_video_url.patch());
    set_patch(&mut sql, "demoVideoThumbnailUrl", input.demo_video_thumbnail_url.patch());
    if let Some(status) = input.status.value() {
        sql.push(r#", "status" = "#).push_bind(status).push(r#"::"CourseStatus""#);
    }
    set_value(&mut sql, "levelId", level_id);
    set_value(&mut sql, "categoryId", category_id);
    sql.push(r#" WHERE "id" = "#).push_bind(course_id).push(" RETURNING *");
    let course: Course = sql.build_query_as().fetch_one(db).await?;

    let level: CourseLevel = sqlx::query_as(r#"SELECT * FROM "CourseLevel" WHERE "id" = $1"#).bind(&course.level_id).fetch_one(db).await?;
    let category: CourseCategory =
        sqlx::query_as(r#"SELECT * FROM "CourseCategory" WHERE "id" = $1"#).bind(&course.category_id).fetch_one(db).await?;
    Ok(CourseWithRefs { course, level, category })
}

/// Appends `, "column" = $n` when a value is given (column names are fixed literals).
fn set_value<'a, T>(sql: &mut QueryBuilder<'a, Postgres>, column: &'static str, value: Option<T>)
where
    T: 'a + sqlx::Encode<'a, Postgres> + sqlx::Type<Postgres> + Send,
{
    if let Some(value) = value {
        sql.push(format!(r#", "{column}" = "#)).push_bind(value);
    }
}

/// Like [`set_value`] for nullable columns: `Some(None)` writes NULL.
fn set_patch<'a, T>(sql: &mut QueryBuilder<'a, Postgres>, column: &'static str, value: Option<Option<T>>)
where
    T: 'a + sqlx::Encode<'a, Postgres> + sqlx::Type<Postgres> + Send,
{
    if let Some(value) = value {
        sql.push(format!(r#", "{column}" = "#)).push_bind(value);
    }
}

// ----- modules -------------------------------------------------------------

pub async fn create_module(db: &PgPool, course_id: &str, input: ModuleFields) -> AppResult<Module> {
    let exists: bool =
        sqlx::query_scalar(r#"SELECT EXISTS (SELECT 1 FROM "Course" WHERE "id" = $1)"#).bind(course_id).fetch_one(db).await?;
    if !exists {
        return Err(AppError::not_found("Không tìm thấy khóa học."));
    }
    Ok(sqlx::query_as(
        r#"INSERT INTO "Module" ("id", "courseId", "title", "subtitle", "sortOrder")
           VALUES ($1, $2, $3, $4, COALESCE($5, (SELECT COALESCE(MAX("sortOrder"), 0) + 1 FROM "Module" WHERE "courseId" = $2)))
           RETURNING *"#,
    )
    .bind(new_id())
    .bind(course_id)
    .bind(input.title.required())
    .bind(input.subtitle.value())
    .bind(input.sort_order.value().map(|order| order as i32))
    .fetch_one(db)
    .await?)
}

pub async fn update_module(db: &PgPool, module_id: &str, input: ModuleFields) -> AppResult<Module> {
    let mut sql = QueryBuilder::<Postgres>::new(r#"UPDATE "Module" SET "id" = "id""#);
    set_value(&mut sql, "title", input.title.value());
    set_value(&mut sql, "subtitle", input.subtitle.value());
    set_value(&mut sql, "sortOrder", input.sort_order.value().map(|order| order as i32));
    sql.push(r#" WHERE "id" = "#).push_bind(module_id).push(" RETURNING *");
    sql.build_query_as().fetch_optional(db).await?.ok_or_else(|| AppError::not_found("Không tìm thấy nhánh module."))
}

/// Deletes a module and (by cascade) its lessons.
pub async fn delete_module(db: &PgPool, module_id: &str) -> AppResult<DeletedModule> {
    let lessons: Option<i64> =
        sqlx::query_scalar(r#"SELECT (SELECT COUNT(*) FROM "Lesson" WHERE "moduleId" = m."id") FROM "Module" m WHERE m."id" = $1"#)
            .bind(module_id)
            .fetch_optional(db)
            .await?;
    let deleted_lessons = lessons.ok_or_else(|| AppError::not_found("Không tìm thấy nhánh module."))?;
    sqlx::query(r#"DELETE FROM "Module" WHERE "id" = $1"#).bind(module_id).execute(db).await?;
    Ok(DeletedModule { id: module_id.to_owned(), deleted_lessons })
}

// ----- lessons -------------------------------------------------------------

async fn lesson_with_course_brief(db: &PgPool, lesson: Lesson) -> AppResult<AdminLesson> {
    let module: Module = sqlx::query_as(r#"SELECT * FROM "Module" WHERE "id" = $1"#).bind(&lesson.module_id).fetch_one(db).await?;
    let course: CourseBrief =
        sqlx::query_as(r#"SELECT "id", "title" FROM "Course" WHERE "id" = $1"#).bind(&module.course_id).fetch_one(db).await?;
    Ok(AdminLesson { lesson, module: ModuleWithCourse { module, course } })
}

pub async fn create_lesson(db: &PgPool, module_id: &str, input: LessonFields) -> AppResult<AdminLesson> {
    if input.module_id.clone().value().is_some_and(|id| id != module_id) {
        return Err(AppError::bad_request("Nhánh module trong URL và dữ liệu không trùng khớp."));
    }
    let exists: bool =
        sqlx::query_scalar(r#"SELECT EXISTS (SELECT 1 FROM "Module" WHERE "id" = $1)"#).bind(module_id).fetch_one(db).await?;
    if !exists {
        return Err(AppError::not_found("Không tìm thấy nhánh module."));
    }
    let summary = input.summary.required();

    let mut tx = db.begin().await?;
    let lesson: Lesson = sqlx::query_as(
        r#"INSERT INTO "Lesson" ("id", "moduleId", "slug", "title", "summary", "durationMinutes", "sortOrder", "status")
           VALUES ($1, $2, $3, $4, $5, $6,
                   COALESCE($7, (SELECT COALESCE(MAX("sortOrder"), 0) + 1 FROM "Lesson" WHERE "moduleId" = $2)),
                   $8::"CourseStatus")
           RETURNING *"#,
    )
    .bind(new_id())
    .bind(module_id)
    .bind(input.slug.required())
    .bind(input.title.required())
    .bind(&summary)
    .bind(input.duration_minutes.required() as i32)
    .bind(input.sort_order.value().map(|order| order as i32))
    .bind(input.status.required())
    .fetch_one(&mut *tx)
    .await?;
    let sections = [
        ("INTRODUCTION", "Khởi động", summary.as_str()),
        ("VOCABULARY", "Từ vựng trọng tâm", "Thêm từ vựng phù hợp với bài học này."),
        ("SUMMARY", "Tổng kết", "Ôn lại nội dung chính trước khi chuyển sang bài tiếp theo."),
    ];
    for (index, (kind, title, body)) in sections.into_iter().enumerate() {
        sqlx::query(
            r#"INSERT INTO "LessonSection" ("id", "lessonId", "type", "title", "body", "sortOrder") VALUES ($1, $2, $3, $4, $5, $6)"#,
        )
        .bind(new_id())
        .bind(&lesson.id)
        .bind(kind)
        .bind(title)
        .bind(body)
        .bind(index as i32 + 1)
        .execute(&mut *tx)
        .await?;
    }
    sqlx::query(
        r#"INSERT INTO "LessonContentBlock" ("id", "lessonId", "type", "title", "body", "sortOrder", "updatedAt")
           VALUES ($1, $2, 'TEXT', 'Mục tiêu bài học', $3, 1, now())"#,
    )
    .bind(new_id())
    .bind(&lesson.id)
    .bind(&summary)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    lesson_with_course_brief(db, lesson).await
}

pub async fn update_lesson(db: &PgPool, lesson_id: &str, input: LessonFields) -> AppResult<AdminLesson> {
    let exists: bool =
        sqlx::query_scalar(r#"SELECT EXISTS (SELECT 1 FROM "Lesson" WHERE "id" = $1)"#).bind(lesson_id).fetch_one(db).await?;
    if !exists {
        return Err(AppError::not_found("Không tìm thấy bài học."));
    }
    if let Some(module_id) = input.module_id.clone().value() {
        let module_exists: bool =
            sqlx::query_scalar(r#"SELECT EXISTS (SELECT 1 FROM "Module" WHERE "id" = $1)"#).bind(&module_id).fetch_one(db).await?;
        if !module_exists {
            return Err(AppError::not_found("Không tìm thấy nhánh module đích."));
        }
    }
    let mut sql = QueryBuilder::<Postgres>::new(r#"UPDATE "Lesson" SET "id" = "id""#);
    set_value(&mut sql, "moduleId", input.module_id.value());
    set_value(&mut sql, "slug", input.slug.value());
    set_value(&mut sql, "title", input.title.value());
    set_value(&mut sql, "summary", input.summary.value());
    set_value(&mut sql, "durationMinutes", input.duration_minutes.value().map(|minutes| minutes as i32));
    set_value(&mut sql, "sortOrder", input.sort_order.value().map(|order| order as i32));
    if let Some(status) = input.status.value() {
        sql.push(r#", "status" = "#).push_bind(status).push(r#"::"CourseStatus""#);
    }
    sql.push(r#" WHERE "id" = "#).push_bind(lesson_id).push(" RETURNING *");
    let lesson: Lesson = sql.build_query_as().fetch_one(db).await?;
    lesson_with_course_brief(db, lesson).await
}

/// Deletes a lesson and (by cascade) its content and exercises.
pub async fn delete_lesson(db: &PgPool, lesson_id: &str) -> AppResult<DeletedItem> {
    sqlx::query_as(r#"DELETE FROM "Lesson" WHERE "id" = $1 RETURNING "id", "title""#)
        .bind(lesson_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::not_found("Không tìm thấy bài học."))
}

/// Course → module → lesson tree with per-lesson counts.
pub async fn lesson_tree(db: &PgPool, query: AdminLessonsQuery) -> AppResult<LessonTree> {
    let courses: Vec<Course> = sqlx::query_as(
        r#"SELECT c.* FROM "Course" c
           WHERE ($1::text IS NULL OR c."id" = $1)
             AND ($2::text IS NULL OR c."levelId" IN (SELECT "id" FROM "CourseLevel" WHERE "code" = $2))
           ORDER BY c."title" ASC"#,
    )
    .bind(&query.course_id)
    .bind(&query.level)
    .fetch_all(db)
    .await?;
    let course_ids: Vec<String> = courses.iter().map(|course| course.id.clone()).collect();
    let modules: Vec<Module> = sqlx::query_as(r#"SELECT * FROM "Module" WHERE "courseId" = ANY($1) ORDER BY "sortOrder" ASC"#)
        .bind(&course_ids)
        .fetch_all(db)
        .await?;
    let module_ids: Vec<String> = modules.iter().map(|module| module.id.clone()).collect();
    let lessons: Vec<TreeLesson> = sqlx::query_as(
        r#"SELECT * FROM (
             SELECT l."id", l."moduleId", l."slug", l."title", l."summary", l."durationMinutes", l."sortOrder", l."status",
                    (SELECT COUNT(*) FROM "ListeningExercise" WHERE "lessonId" = l."id")
                  + (SELECT COUNT(*) FROM "SpeakingExercise" WHERE "lessonId" = l."id")
                  + (SELECT COUNT(*) FROM "ReadingExercise" WHERE "lessonId" = l."id")
                  + (SELECT COUNT(*) FROM "WritingExercise" WHERE "lessonId" = l."id")
                  + (SELECT COUNT(*) FROM "Quiz" WHERE "lessonId" = l."id") AS "exerciseCount",
                    (SELECT COUNT(*) FROM "LessonVocabulary" WHERE "lessonId" = l."id") AS "vocabularyCount",
                    (SELECT COUNT(*) FROM "LessonContentBlock" WHERE "lessonId" = l."id") AS "contentCount",
                    ROW_NUMBER() OVER (PARTITION BY l."moduleId" ORDER BY l."sortOrder" ASC) AS rank
             FROM "Lesson" l WHERE l."moduleId" = ANY($1)
           ) ranked WHERE rank <= $2 ORDER BY "sortOrder" ASC"#,
    )
    .bind(&module_ids)
    .bind(query.limit)
    .fetch_all(db)
    .await?;
    let levels = levels_by_id(db).await?;
    let mut lessons_by_module = group_by(lessons, |lesson| lesson.module_id.clone());
    let mut modules_by_course = group_by(modules, |module| module.course_id.clone());

    let items: Vec<CourseLessonTree> = courses
        .into_iter()
        .map(|course| {
            let level = levels.get(&course.level_id).ok_or_else(|| anyhow::anyhow!("course level missing"))?;
            let branches: Vec<TreeBranch> = modules_by_course
                .remove(&course.id)
                .unwrap_or_default()
                .into_iter()
                .map(|module| TreeBranch {
                    lessons: lessons_by_module.remove(&module.id).unwrap_or_default(),
                    id: module.id,
                    title: module.title,
                    subtitle: module.subtitle,
                    sort_order: module.sort_order,
                })
                .collect();
            Ok(CourseLessonTree {
                course: TreeCourse {
                    id: course.id,
                    slug: course.slug,
                    title: course.title,
                    level: level.name.clone(),
                    level_code: level.code.clone(),
                },
                module_count: branches.len(),
                lesson_count: branches.iter().map(|branch| branch.lessons.len()).sum(),
                branches,
            })
        })
        .collect::<AppResult<_>>()?;
    Ok(LessonTree { total_courses: items.len(), total_lessons: items.iter().map(|item| item.lesson_count).sum(), items })
}

pub async fn lesson_content(db: &PgPool, lesson_id: &str) -> AppResult<AdminLessonContent> {
    let lesson: Lesson = sqlx::query_as(r#"SELECT * FROM "Lesson" WHERE "id" = $1"#)
        .bind(lesson_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::not_found("Không tìm thấy bài học."))?;
    Ok(AdminLessonContent {
        module: module_with_course_ref(db, &lesson.module_id).await?,
        content_blocks: lesson_content_blocks(db, lesson_id).await?,
        sections: lesson_sections(db, lesson_id).await?,
        lesson,
    })
}

// ----- content blocks ------------------------------------------------------

/// The block as it would be stored, used to check required fields.
struct BlockShape<'a> {
    kind: LessonContentType,
    body: Option<&'a str>,
    asset_url: Option<&'a str>,
    thumbnail_url: Option<&'a str>,
}

fn assert_content_block(block: BlockShape<'_>) -> AppResult<()> {
    if block.kind.needs_asset() && block.asset_url.is_none_or(str::is_empty) {
        return Err(AppError::bad_request("Nội dung này cần có URL hoặc tệp media."));
    }
    if block.kind.needs_body() && block.body.is_none_or(|body| body.trim().is_empty()) {
        return Err(AppError::bad_request("Nội dung văn bản không được để trống."));
    }
    for (value, label) in [(block.asset_url, "URL media"), (block.thumbnail_url, "Ảnh đại diện")] {
        if let Some(value) = value.filter(|value| !value.is_empty()) {
            if !is_media_url(value) {
                return Err(AppError::bad_request(format!("{label} phải bắt đầu bằng http://, https:// hoặc /.")));
            }
        }
    }
    Ok(())
}

/// Field value after applying a patch over the stored value.
fn merged<'a>(field: &'a Field<String>, existing: Option<&'a str>) -> Option<&'a str> {
    match field {
        Field::Missing => existing,
        Field::Null => None,
        Field::Value(value) => Some(value),
    }
}

pub async fn create_content_block(db: &PgPool, lesson_id: &str, input: ContentBlockFields) -> AppResult<LessonContentBlock> {
    let kind = input.kind.clone().required();
    assert_content_block(BlockShape {
        kind,
        body: merged(&input.body, None),
        asset_url: merged(&input.asset_url, None),
        thumbnail_url: merged(&input.thumbnail_url, None),
    })?;
    let exists: bool =
        sqlx::query_scalar(r#"SELECT EXISTS (SELECT 1 FROM "Lesson" WHERE "id" = $1)"#).bind(lesson_id).fetch_one(db).await?;
    if !exists {
        return Err(AppError::not_found("Không tìm thấy bài học."));
    }
    Ok(sqlx::query_as(
        r#"INSERT INTO "LessonContentBlock" ("id", "lessonId", "type", "title", "body", "assetUrl", "thumbnailUrl", "mimeType",
             "durationSeconds", "altText", "caption", "sortOrder", "updatedAt")
           VALUES ($1, $2, $3::"LessonContentType", $4, $5, $6, $7, $8, $9, $10, $11,
                   (SELECT COALESCE(MAX("sortOrder"), 0) + 1 FROM "LessonContentBlock" WHERE "lessonId" = $2), now())
           RETURNING *"#,
    )
    .bind(new_id())
    .bind(lesson_id)
    .bind(kind)
    .bind(input.title.value())
    .bind(input.body.value())
    .bind(input.asset_url.value())
    .bind(input.thumbnail_url.value())
    .bind(input.mime_type.value())
    .bind(input.duration_seconds.value().map(|seconds| seconds as i32))
    .bind(input.alt_text.value())
    .bind(input.caption.value())
    .fetch_one(db)
    .await?)
}

pub async fn update_content_block(db: &PgPool, block_id: &str, input: ContentBlockFields) -> AppResult<LessonContentBlock> {
    let existing: LessonContentBlock = sqlx::query_as(r#"SELECT * FROM "LessonContentBlock" WHERE "id" = $1"#)
        .bind(block_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::not_found("Không tìm thấy nội dung bài học."))?;
    assert_content_block(BlockShape {
        kind: input.kind.clone().value().unwrap_or(existing.kind),
        body: merged(&input.body, existing.body.as_deref()),
        asset_url: merged(&input.asset_url, existing.asset_url.as_deref()),
        thumbnail_url: merged(&input.thumbnail_url, existing.thumbnail_url.as_deref()),
    })?;

    let mut sql = QueryBuilder::<Postgres>::new(r#"UPDATE "LessonContentBlock" SET "updatedAt" = now()"#);
    if let Some(kind) = input.kind.value() {
        sql.push(r#", "type" = "#).push_bind(kind).push(r#"::"LessonContentType""#);
    }
    set_patch(&mut sql, "title", input.title.patch());
    set_patch(&mut sql, "body", input.body.patch());
    set_patch(&mut sql, "assetUrl", input.asset_url.patch());
    set_patch(&mut sql, "thumbnailUrl", input.thumbnail_url.patch());
    set_patch(&mut sql, "mimeType", input.mime_type.patch());
    set_patch(&mut sql, "durationSeconds", input.duration_seconds.patch().map(|value| value.map(|seconds| seconds as i32)));
    set_patch(&mut sql, "altText", input.alt_text.patch());
    set_patch(&mut sql, "caption", input.caption.patch());
    sql.push(r#" WHERE "id" = "#).push_bind(block_id).push(" RETURNING *");
    Ok(sql.build_query_as().fetch_one(db).await?)
}

pub async fn delete_content_block(db: &PgPool, block_id: &str) -> AppResult<DeletedItem> {
    sqlx::query_as(r#"DELETE FROM "LessonContentBlock" WHERE "id" = $1 RETURNING "id", "title""#)
        .bind(block_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::not_found("Không tìm thấy nội dung bài học."))
}

/// Swaps a block with its neighbour. Returns the block and whether it moved.
pub async fn move_content_block(db: &PgPool, block_id: &str, direction: MoveDirection) -> AppResult<(LessonContentBlock, bool)> {
    let existing: LessonContentBlock = sqlx::query_as(r#"SELECT * FROM "LessonContentBlock" WHERE "id" = $1"#)
        .bind(block_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::not_found("Không tìm thấy nội dung bài học."))?;
    let neighbour_sql = match direction {
        MoveDirection::Up => {
            r#"SELECT * FROM "LessonContentBlock" WHERE "lessonId" = $1 AND "sortOrder" < $2 ORDER BY "sortOrder" DESC LIMIT 1"#
        }
        MoveDirection::Down => {
            r#"SELECT * FROM "LessonContentBlock" WHERE "lessonId" = $1 AND "sortOrder" > $2 ORDER BY "sortOrder" ASC LIMIT 1"#
        }
    };
    let neighbour: Option<LessonContentBlock> =
        sqlx::query_as(neighbour_sql).bind(&existing.lesson_id).bind(existing.sort_order).fetch_optional(db).await?;
    let Some(neighbour) = neighbour else { return Ok((existing, false)) };

    // ("lessonId", "sortOrder") is unique, so park the block on 0 during the swap.
    let mut tx = db.begin().await?;
    let set_order = r#"UPDATE "LessonContentBlock" SET "sortOrder" = $2, "updatedAt" = now() WHERE "id" = $1 RETURNING *"#;
    sqlx::query(set_order).bind(&existing.id).bind(0).execute(&mut *tx).await?;
    sqlx::query(set_order).bind(&neighbour.id).bind(existing.sort_order).execute(&mut *tx).await?;
    let updated: LessonContentBlock = sqlx::query_as(set_order).bind(&existing.id).bind(neighbour.sort_order).fetch_one(&mut *tx).await?;
    tx.commit().await?;
    Ok((updated, true))
}

// ----- HSK & notifications -------------------------------------------------

pub async fn hsk_overview(db: &PgPool) -> AppResult<Vec<HskOverviewItem>> {
    let levels: Vec<(String, String, String, String, i64)> = sqlx::query_as(
        r#"SELECT h."id", h."code", h."name", h."description",
                  (SELECT COUNT(*) FROM "HskVocabulary" hv WHERE hv."hskLevelId" = h."id")
           FROM "HskLevel" h ORDER BY h."order" ASC"#,
    )
    .fetch_all(db)
    .await?;
    let mut items = Vec::with_capacity(levels.len());
    for (_, code, name, description, vocabulary_count) in levels {
        let course_ids = course_ids_for_level_code(db, &code).await?;
        let skills = skill_breakdown(db, &course_ids).await?;
        items.push(HskOverviewItem {
            code,
            name,
            description,
            vocabulary_count,
            course_count: course_ids.len(),
            exercise_count: skills.total(),
            skill_breakdown: skills,
        });
    }
    Ok(items)
}

pub async fn notifications(db: &PgPool) -> AppResult<AdminNotifications> {
    let notifications: Vec<Notification> =
        sqlx::query_as(r#"SELECT * FROM "Notification" ORDER BY "createdAt" DESC LIMIT 50"#).fetch_all(db).await?;
    let total: i64 = sqlx::query_scalar(r#"SELECT COUNT(*) FROM "Notification""#).fetch_one(db).await?;
    let user_ids: Vec<String> = notifications.iter().map(|n| n.user_id.clone()).collect();
    let users: Vec<(String, String, String)> =
        sqlx::query_as(r#"SELECT "id", "name", "email" FROM "User" WHERE "id" = ANY($1)"#).bind(&user_ids).fetch_all(db).await?;
    let users = index_by(users, |user| user.0.clone());
    let items = notifications
        .into_iter()
        .filter_map(|notification| {
            let (_, name, email) = users.get(&notification.user_id)?.clone();
            Some(NotificationWithUser { notification, user: UserContact { name, email } })
        })
        .collect();
    Ok(AdminNotifications { items, total })
}

pub async fn broadcast(db: &PgPool, input: BroadcastInput) -> AppResult<BroadcastResult> {
    let recipients: Vec<String> = sqlx::query_scalar(
        r#"SELECT u."id" FROM "User" u
           WHERE u."status" = 'ACTIVE'
             AND ($1::text IS NULL OR u."id" = $1)
             AND ($2::text IS NULL OR EXISTS (
                 SELECT 1 FROM "UserRole" ur JOIN "Role" r ON r."id" = ur."roleId" WHERE ur."userId" = u."id" AND r."code" = $2))"#,
    )
    .bind(&input.user_id)
    .bind(input.audience.role().map(RoleCode::as_str))
    .fetch_all(db)
    .await?;
    if recipients.is_empty() {
        return Ok(BroadcastResult { sent: 0, audience: None });
    }
    let ids: Vec<String> = recipients.iter().map(|_| new_id()).collect();
    let sent = sqlx::query(
        r#"INSERT INTO "Notification" ("id", "userId", "title", "body", "type")
           SELECT recipient.id, recipient.user_id, $3, $4, $5 FROM UNNEST($1::text[], $2::text[]) AS recipient(id, user_id)"#,
    )
    .bind(&ids)
    .bind(&recipients)
    .bind(&input.title)
    .bind(&input.body)
    .bind(&input.kind)
    .execute(db)
    .await?
    .rows_affected();
    Ok(BroadcastResult { sent, audience: Some(input.audience) })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn publishable() -> Publishable<'static> {
        Publishable {
            summary: "Một khóa học đầy đủ",
            description: Some("Mô tả"),
            cover_image_url: Some("/cover.png"),
            cover_image_alt: Some("Ảnh bìa"),
            demo_video_url: Some("https://cdn.example.com/demo.mp4"),
        }
    }

    #[test]
    fn drafts_skip_publish_checks() {
        let course = Publishable { cover_image_url: None, ..publishable() };
        assert!(assert_publishable(course, CourseStatus::Draft).is_ok());
    }

    #[test]
    fn publishing_lists_missing_fields() {
        let course = Publishable { cover_image_url: None, demo_video_url: Some(""), ..publishable() };
        let error = assert_publishable(course, CourseStatus::Published).unwrap_err();
        assert_eq!(error.to_string(), "Không thể xuất bản khóa học vì còn thiếu: ảnh đại diện, video demo.");
        assert!(assert_publishable(publishable(), CourseStatus::Published).is_ok());
    }

    #[test]
    fn summary_falls_back_to_subtitle() {
        assert_eq!(course_summary(Some("  "), Some(" Phụ đề ")), "Phụ đề");
        assert_eq!(course_summary(None, None), "");
    }

    #[test]
    fn content_blocks_need_assets_or_text() {
        let image = BlockShape { kind: LessonContentType::Image, body: None, asset_url: None, thumbnail_url: None };
        assert!(assert_content_block(image).is_err());
        let text = BlockShape { kind: LessonContentType::Text, body: Some(" "), asset_url: None, thumbnail_url: None };
        assert!(assert_content_block(text).is_err());
        let bad_url = BlockShape { kind: LessonContentType::Video, body: None, asset_url: Some("ftp://x"), thumbnail_url: None };
        assert!(assert_content_block(bad_url).is_err());
        let ok = BlockShape { kind: LessonContentType::Divider, body: None, asset_url: None, thumbnail_url: None };
        assert!(assert_content_block(ok).is_ok());
    }
}
