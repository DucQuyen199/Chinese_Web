//! Demo and reference data: roles, HSK levels, vocabulary, grammar, courses and demo users.
//!
//! Safe to run repeatedly. Reference rows are upserted, and courses that
//! already have modules keep the content authored by admins.

mod data;

use std::collections::HashSet;

use anyhow::Context;
use serde_json::json;
use sqlx::PgPool;

use self::data::*;
use crate::utils::{id::new_id, password::hash_password};

struct Level {
    id: String,
    name: String,
}

pub async fn run(db: &PgPool) -> anyhow::Result<()> {
    let roles = seed_roles(db).await?;
    let levels = seed_course_levels(db).await?;
    let categories = seed_categories(db).await?;
    let hsk_levels = seed_hsk_levels(db, &levels).await?;
    let vocabulary = seed_vocabulary(db, &hsk_levels).await?;
    seed_characters_and_grammar(db).await?;
    let first_lessons = seed_courses(db, &levels, &categories, &vocabulary).await?;
    seed_content_blocks(db).await?;
    seed_achievements(db).await?;
    if std::env::var("APP_ENV").as_deref() == Ok("production") {
        println!("HanLearn reference data loaded.");
        return Ok(());
    }
    seed_demo_users(db, &roles, &first_lessons, &vocabulary).await?;
    println!("HanLearn seed completed. Demo password: {DEMO_PASSWORD}");
    Ok(())
}

/// Returns (code, id) of the student, teacher and admin roles.
async fn seed_roles(db: &PgPool) -> anyhow::Result<Vec<(&'static str, String)>> {
    let mut roles = Vec::new();
    for (code, name) in [("student", "Học viên"), ("teacher", "Giáo viên"), ("admin", "Quản trị viên")] {
        let id: String = sqlx::query_scalar(
            r#"INSERT INTO "Role" ("id", "code", "name") VALUES ($1, $2, $3)
               ON CONFLICT ("code") DO UPDATE SET "name" = EXCLUDED."name" RETURNING "id""#,
        )
        .bind(new_id())
        .bind(code)
        .bind(name)
        .fetch_one(db)
        .await?;
        roles.push((code, id));
    }
    for code in PERMISSIONS {
        sqlx::query(r#"INSERT INTO "Permission" ("id", "code", "name") VALUES ($1, $2, $2) ON CONFLICT ("code") DO NOTHING"#)
            .bind(new_id())
            .bind(code)
            .execute(db)
            .await?;
    }
    sqlx::query(
        r#"INSERT INTO "RolePermission" ("roleId", "permissionId")
           SELECT r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
           WHERE r."code" IN ('teacher', 'admin') AND p."code" = ANY($1)
           ON CONFLICT DO NOTHING"#,
    )
    .bind(PERMISSIONS)
    .execute(db)
    .await?;
    Ok(roles)
}

async fn seed_course_levels(db: &PgPool) -> anyhow::Result<Vec<Level>> {
    let mut levels = Vec::new();
    for number in 1..=6 {
        let name = format!("HSK {number}");
        let id: String = sqlx::query_scalar(
            r#"INSERT INTO "CourseLevel" ("id", "code", "name", "order") VALUES ($1, $2, $3, $4)
               ON CONFLICT ("code") DO UPDATE SET "name" = EXCLUDED."name" RETURNING "id""#,
        )
        .bind(new_id())
        .bind(format!("HSK{number}"))
        .bind(&name)
        .bind(number)
        .fetch_one(db)
        .await?;
        levels.push(Level { id, name });
    }
    Ok(levels)
}

async fn seed_categories(db: &PgPool) -> anyhow::Result<Vec<String>> {
    let mut ids = Vec::new();
    for (slug, name) in [("foundation", "Nền tảng"), ("exam-prep", "Luyện thi HSK")] {
        let id: String = sqlx::query_scalar(
            r#"INSERT INTO "CourseCategory" ("id", "slug", "name") VALUES ($1, $2, $3)
               ON CONFLICT ("slug") DO UPDATE SET "slug" = EXCLUDED."slug" RETURNING "id""#,
        )
        .bind(new_id())
        .bind(slug)
        .bind(name)
        .fetch_one(db)
        .await?;
        ids.push(id);
    }
    Ok(ids)
}

async fn seed_hsk_levels(db: &PgPool, levels: &[Level]) -> anyhow::Result<Vec<Level>> {
    let mut hsk_levels = Vec::new();
    for (index, level) in levels.iter().enumerate() {
        let id: String = sqlx::query_scalar(
            r#"INSERT INTO "HskLevel" ("id", "code", "name", "description", "order") VALUES ($1, $2, $3, $4, $5)
               ON CONFLICT ("code") DO UPDATE SET "code" = EXCLUDED."code" RETURNING "id""#,
        )
        .bind(new_id())
        .bind(level.name.replace(' ', ""))
        .bind(&level.name)
        .bind(format!("Lộ trình từ vựng và kỹ năng {}.", level.name))
        .bind(index as i32 + 1)
        .fetch_one(db)
        .await?;
        hsk_levels.push(Level { id, name: level.name.clone() });
    }
    Ok(hsk_levels)
}

fn starter_example(word: &str, pinyin: &str, meaning: &str) -> (String, String, String) {
    if word == "你好" {
        ("你好，我叫小明。".into(), "Nǐ hǎo, wǒ jiào Xiǎomíng.".into(), format!("{meaning} trong một câu ví dụ."))
    } else {
        (format!("我学习{word}。"), format!("Wǒ xuéxí {pinyin}."), format!("{meaning} trong một câu ví dụ."))
    }
}

fn generated_example(word: &str, pinyin: &str, part_of_speech: &str, meaning: &str) -> (String, String, String) {
    let lower = meaning.to_lowercase();
    match part_of_speech {
        "Động từ" => (format!("我会{word}。"), format!("Wǒ huì {pinyin}."), format!("Tôi đang học cách dùng “{word}” ({meaning}).")),
        "Tính từ" => (format!("这个很{word}。"), format!("Zhège hěn {pinyin}."), format!("Từ “{word}” diễn tả {lower}.")),
        "Số từ" => (format!("这是第{word}个。"), format!("Zhè shì dì {pinyin} gè."), format!("Đây là số thứ {lower}.")),
        "Liên từ" => (
            format!("我学习{word}，也练习听力。"),
            format!("Wǒ xuéxí {pinyin}, yě liànxí tīnglì."),
            format!("Luyện cách dùng “{word}” trong câu liên kết."),
        ),
        "Giới từ" => {
            ("我从这里开始学习。".into(), "Wǒ cóng zhèlǐ kāishǐ xuéxí.".into(), format!("Ví dụ ngữ cảnh cho từ “{word}” ({meaning})."))
        }
        _ => (format!("这是{word}。"), format!("Zhè shì {pinyin}."), format!("Ví dụ sử dụng “{word}” ({meaning}).")),
    }
}

/// Seeds the three decks and rebuilds the HSK level links.
/// Returns up to 1000 Chinese vocabulary ids in creation order.
async fn seed_vocabulary(db: &PgPool, hsk_levels: &[Level]) -> anyhow::Result<Vec<String>> {
    let removed = sqlx::query(r#"DELETE FROM "Vocabulary" WHERE "language" <> 'zh-CN'"#).execute(db).await?.rows_affected();
    if removed > 0 {
        println!("Removed {removed} non-Chinese vocabulary records.");
    }

    for (index, (word, pinyin, meaning, part_of_speech)) in STARTER_VOCABULARY.iter().enumerate() {
        let hsk_level = if index < 40 { "HSK 1" } else { "HSK 2" };
        let (example_cn, example_py, example_vi) = starter_example(word, pinyin, meaning);
        sqlx::query(
            r#"INSERT INTO "Vocabulary" ("id", "simplified", "language", "pinyin", "meaningVi", "partOfSpeech", "hskLevel",
                 "exampleCn", "examplePy", "exampleVi", "createdAt")
               VALUES ($1, $2, 'zh-CN', $3, $4, $5, $6, $7, $8, $9, clock_timestamp())
               ON CONFLICT ("simplified") DO UPDATE SET "language" = 'zh-CN', "pinyin" = EXCLUDED."pinyin",
                 "meaningVi" = EXCLUDED."meaningVi", "partOfSpeech" = EXCLUDED."partOfSpeech", "hskLevel" = EXCLUDED."hskLevel",
                 "exampleCn" = EXCLUDED."exampleCn", "examplePy" = EXCLUDED."examplePy", "exampleVi" = EXCLUDED."exampleVi""#,
        )
        .bind(new_id())
        .bind(word)
        .bind(pinyin)
        .bind(meaning)
        .bind(part_of_speech)
        .bind(hsk_level)
        .bind(example_cn)
        .bind(example_py)
        .bind(example_vi)
        .execute(db)
        .await?;
    }

    let mut existing: HashSet<String> =
        sqlx::query_scalar(r#"SELECT "simplified" FROM "Vocabulary""#).fetch_all(db).await?.into_iter().collect();
    for (word, pinyin, meaning, part_of_speech, hsk_level) in expansion_vocabulary().into_iter().chain(advanced_vocabulary()) {
        if !existing.insert(word.clone()) {
            continue;
        }
        let pinyin = if word == "拒绝" { "jùjué".to_owned() } else { pinyin };
        let (example_cn, example_py, example_vi) = generated_example(&word, &pinyin, &part_of_speech, &meaning);
        sqlx::query(
            r#"INSERT INTO "Vocabulary" ("id", "simplified", "language", "pinyin", "meaningVi", "partOfSpeech", "hskLevel",
                 "exampleCn", "examplePy", "exampleVi", "createdAt")
               VALUES ($1, $2, 'zh-CN', $3, $4, $5, $6, $7, $8, $9, clock_timestamp())"#,
        )
        .bind(new_id())
        .bind(&word)
        .bind(&pinyin)
        .bind(&meaning)
        .bind(&part_of_speech)
        .bind(&hsk_level)
        .bind(example_cn)
        .bind(example_py)
        .bind(example_vi)
        .execute(db)
        .await?;
    }

    // Rebuild the HSK links from the current level of each word so a reclassified
    // word never inflates the count of its previous level.
    sqlx::query(r#"DELETE FROM "HskVocabulary" hv USING "Vocabulary" v WHERE v."id" = hv."vocabularyId" AND v."language" = 'zh-CN'"#)
        .execute(db)
        .await?;
    let words: Vec<(String, String)> = sqlx::query_as(
        r#"SELECT "id", "hskLevel" FROM "Vocabulary" WHERE "language" = 'zh-CN' ORDER BY "createdAt" ASC, "id" ASC LIMIT 1000"#,
    )
    .fetch_all(db)
    .await?;
    let (vocabulary_ids, level_ids): (Vec<String>, Vec<String>) = words
        .iter()
        .enumerate()
        .map(|(index, (id, hsk_level))| {
            let fallback = &hsk_levels[if index < 40 { 0 } else { 1 }];
            let level = hsk_levels.iter().find(|level| &level.name == hsk_level).unwrap_or(fallback);
            (id.clone(), level.id.clone())
        })
        .unzip();
    sqlx::query(
        r#"INSERT INTO "HskVocabulary" ("hskLevelId", "vocabularyId")
           SELECT * FROM UNNEST($1::text[], $2::text[]) ON CONFLICT DO NOTHING"#,
    )
    .bind(&level_ids)
    .bind(&vocabulary_ids)
    .execute(db)
    .await?;
    Ok(vocabulary_ids)
}

async fn seed_characters_and_grammar(db: &PgPool) -> anyhow::Result<()> {
    let mut radical_ids = Vec::new();
    for (glyph, name_vi, meaning_vi, stroke_count, frequency) in RADICALS {
        let id: String = sqlx::query_scalar(
            r#"INSERT INTO "Radical" ("id", "glyph", "nameVi", "meaningVi", "strokeCount", "frequency") VALUES ($1, $2, $3, $4, $5, $6)
               ON CONFLICT ("glyph") DO UPDATE SET "glyph" = EXCLUDED."glyph" RETURNING "id""#,
        )
        .bind(new_id())
        .bind(glyph)
        .bind(name_vi)
        .bind(meaning_vi)
        .bind(stroke_count)
        .bind(frequency)
        .fetch_one(db)
        .await?;
        radical_ids.push(id);
    }
    for (glyph, pinyin, meaning_vi, stroke_count, hsk_level, radical) in CHARACTERS {
        sqlx::query(
            r#"INSERT INTO "Character" ("id", "glyph", "pinyin", "meaningVi", "strokeCount", "hskLevel", "radicalId", "examples")
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
               ON CONFLICT ("glyph") DO UPDATE SET "pinyin" = EXCLUDED."pinyin", "meaningVi" = EXCLUDED."meaningVi""#,
        )
        .bind(new_id())
        .bind(glyph)
        .bind(pinyin)
        .bind(meaning_vi)
        .bind(stroke_count)
        .bind(hsk_level)
        .bind(radical_ids.get(*radical))
        .bind(vec![format!("{glyph}好")])
        .execute(db)
        .await?;
    }
    for row in GRAMMAR {
        sqlx::query(
            r#"INSERT INTO "GrammarPoint" ("id", "pattern", "meaningVi", "explanation", "exampleCn", "examplePy", "exampleVi",
                 "commonMistake", "hskLevel")
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
               ON CONFLICT ("pattern") DO UPDATE SET "meaningVi" = EXCLUDED."meaningVi", "explanation" = EXCLUDED."explanation""#,
        )
        .bind(new_id())
        .bind(row.pattern)
        .bind(row.meaning_vi)
        .bind(row.explanation)
        .bind(row.example_cn)
        .bind(row.example_py)
        .bind(row.example_vi)
        .bind(row.common_mistake)
        .bind(row.hsk_level)
        .execute(db)
        .await?;
    }
    Ok(())
}

/// Creates the demo courses. Returns (course id, first lesson id) per course.
async fn seed_courses(
    db: &PgPool,
    levels: &[Level],
    categories: &[String],
    vocabulary: &[String],
) -> anyhow::Result<Vec<(String, String)>> {
    let mut first_lessons = Vec::new();
    for spec in COURSES {
        let level = &levels[spec.level];
        let cover_alt = format!("Ảnh đại diện khóa học {}", spec.title);
        let course_id: String = sqlx::query_scalar(
            r#"INSERT INTO "Course" ("id", "slug", "title", "subtitle", "summary", "description", "coverColor", "coverImageUrl",
                 "coverImageAlt", "demoVideoUrl", "demoVideoThumbnailUrl", "durationHours", "levelId", "categoryId", "status", "updatedAt")
               VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9, $7, $10, $11, $12, 'PUBLISHED', now())
               ON CONFLICT ("slug") DO UPDATE SET "title" = EXCLUDED."title", "subtitle" = EXCLUDED."subtitle",
                 "summary" = EXCLUDED."summary", "description" = EXCLUDED."description",
                 "coverImageUrl" = EXCLUDED."coverImageUrl", "coverImageAlt" = EXCLUDED."coverImageAlt",
                 "demoVideoUrl" = EXCLUDED."demoVideoUrl", "demoVideoThumbnailUrl" = EXCLUDED."demoVideoThumbnailUrl",
                 "updatedAt" = now()
               RETURNING "id""#,
        )
        .bind(new_id())
        .bind(spec.slug)
        .bind(spec.title)
        .bind(spec.subtitle)
        .bind(spec.description)
        .bind(spec.color)
        .bind(COVER_IMAGE_URL)
        .bind(&cover_alt)
        .bind(DEMO_VIDEO_URL)
        .bind(spec.duration_hours)
        .bind(&level.id)
        .bind(&categories[spec.category])
        .fetch_one(db)
        .await?;

        // Keep modules and lessons authored by admins when the container restarts.
        let has_modules: bool =
            sqlx::query_scalar(r#"SELECT EXISTS (SELECT 1 FROM "Module" WHERE "courseId" = $1)"#).bind(&course_id).fetch_one(db).await?;
        if has_modules {
            let first: Option<String> = sqlx::query_scalar(
                r#"SELECT l."id" FROM "Lesson" l JOIN "Module" m ON m."id" = l."moduleId"
                   WHERE m."courseId" = $1 ORDER BY m."sortOrder" ASC, l."sortOrder" ASC LIMIT 1"#,
            )
            .bind(&course_id)
            .fetch_optional(db)
            .await?;
            if let Some(first) = first {
                first_lessons.push((course_id, first));
            }
            continue;
        }

        let mut tx = db.begin().await?;
        let groups: [&[(&str, &str, &str)]; 2] = [&spec.lessons[..2], &spec.lessons[2..]];
        for (module_index, lessons) in groups.into_iter().enumerate() {
            let module_id = new_id();
            let (title, subtitle) = if module_index == 0 {
                ("Nhánh 1 · Nền tảng", "Nắm kiến thức cốt lõi")
            } else {
                ("Nhánh 2 · Thực hành", "Củng cố qua bài luyện")
            };
            sqlx::query(r#"INSERT INTO "Module" ("id", "courseId", "title", "subtitle", "sortOrder") VALUES ($1, $2, $3, $4, $5)"#)
                .bind(&module_id)
                .bind(&course_id)
                .bind(title)
                .bind(subtitle)
                .bind(module_index as i32 + 1)
                .execute(&mut *tx)
                .await?;
            for (sort, (slug, title, summary)) in lessons.iter().enumerate() {
                let lesson_index = module_index * 2 + sort;
                let lesson_id = new_id();
                sqlx::query(
                    r#"INSERT INTO "Lesson" ("id", "moduleId", "slug", "title", "summary", "durationMinutes", "sortOrder", "status")
                       VALUES ($1, $2, $3, $4, $5, $6, $7, 'PUBLISHED')"#,
                )
                .bind(&lesson_id)
                .bind(&module_id)
                .bind(slug)
                .bind(title)
                .bind(summary)
                .bind(12 + lesson_index as i32 * 4)
                .bind(sort as i32 + 1)
                .execute(&mut *tx)
                .await?;
                seed_lesson_practice(&mut tx, &lesson_id, summary, &level.name, vocabulary, lesson_index).await?;
                if module_index == 0 && sort == 0 {
                    first_lessons.push((course_id.clone(), lesson_id));
                }
            }
        }
        tx.commit().await?;
    }
    Ok(first_lessons)
}

async fn seed_lesson_practice(
    tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    lesson_id: &str,
    summary: &str,
    level_name: &str,
    vocabulary: &[String],
    lesson_index: usize,
) -> anyhow::Result<()> {
    let sections = [
        ("INTRODUCTION", "Khởi động", summary),
        ("VOCABULARY", "Từ vựng trọng tâm", "Nắm chắc những từ khóa trước khi luyện tập."),
        ("SUMMARY", "Tổng kết", "Ôn lại điều bạn vừa học và tiếp tục sang bài tiếp theo."),
    ];
    for (index, (kind, title, body)) in sections.into_iter().enumerate() {
        sqlx::query(
            r#"INSERT INTO "LessonSection" ("id", "lessonId", "type", "title", "body", "sortOrder") VALUES ($1, $2, $3, $4, $5, $6)"#,
        )
        .bind(new_id())
        .bind(lesson_id)
        .bind(kind)
        .bind(title)
        .bind(body)
        .bind(index as i32 + 1)
        .execute(&mut **tx)
        .await?;
    }
    let start = (lesson_index * 5).min(vocabulary.len());
    let end = (lesson_index * 5 + 8).min(vocabulary.len());
    for (index, vocabulary_id) in vocabulary[start..end].iter().enumerate() {
        sqlx::query(r#"INSERT INTO "LessonVocabulary" ("lessonId", "vocabularyId", "sortOrder") VALUES ($1, $2, $3)"#)
            .bind(lesson_id)
            .bind(vocabulary_id)
            .bind(index as i32 + 1)
            .execute(&mut **tx)
            .await?;
    }
    sqlx::query(
        r#"INSERT INTO "SpeakingExercise" ("id", "lessonId", "promptCn", "promptPy", "promptVi", "sortOrder")
           VALUES ($1, $2, '你今天怎么样？', 'Nǐ jīntiān zěnmeyàng?', 'Hôm nay bạn thế nào?', 1)"#,
    )
    .bind(new_id())
    .bind(lesson_id)
    .execute(&mut **tx)
    .await?;

    let reading_id = new_id();
    sqlx::query(
        r#"INSERT INTO "ReadingExercise" ("id", "lessonId", "title", "level", "passageCn", "passagePy", "passageVi", "sortOrder")
           VALUES ($1, $2, 'Một buổi sáng của Tiểu Minh', $3, '小明每天早上七点起床。他吃完早饭以后去学校。',
                   'Xiǎomíng měitiān zǎoshang qī diǎn qǐchuáng. Tā chī wán zǎofàn yǐhòu qù xuéxiào.',
                   'Mỗi sáng Tiểu Minh thức dậy lúc bảy giờ. Sau khi ăn sáng, cậu ấy đi học.', 1)"#,
    )
    .bind(&reading_id)
    .bind(lesson_id)
    .bind(level_name)
    .execute(&mut **tx)
    .await?;
    sqlx::query(
        r#"INSERT INTO "ReadingQuestion" ("id", "exerciseId", "prompt", "options", "answer", "explanation")
           VALUES ($1, $2, '小明几点起床？', $3, '七点', 'Thông tin nằm ở câu đầu tiên.')"#,
    )
    .bind(new_id())
    .bind(&reading_id)
    .bind(json!(["六点", "七点", "八点", "九点"]))
    .execute(&mut **tx)
    .await?;

    sqlx::query(
        r#"INSERT INTO "WritingExercise" ("id", "lessonId", "promptVi", "expectedCn", "hint", "sortOrder")
           VALUES ($1, $2, 'Tôi thích học tiếng Trung.', '我喜欢学习中文。', '喜欢 + động từ để nói thích làm gì.', 1)"#,
    )
    .bind(new_id())
    .bind(lesson_id)
    .execute(&mut **tx)
    .await?;

    let listening_id = new_id();
    sqlx::query(
        r#"INSERT INTO "ListeningExercise" ("id", "lessonId", "title", "type", "transcript", "translation", "sortOrder")
           VALUES ($1, $2, 'Nghe và hiểu', 'MULTIPLE_CHOICE', '你叫什么名字？', 'Bạn tên là gì?', 1)"#,
    )
    .bind(&listening_id)
    .bind(lesson_id)
    .execute(&mut **tx)
    .await?;
    sqlx::query(
        r#"INSERT INTO "ListeningQuestion" ("id", "exerciseId", "prompt", "options", "answer")
           VALUES ($1, $2, 'Bạn nghe được câu nào?', $3, '你叫什么名字？')"#,
    )
    .bind(new_id())
    .bind(&listening_id)
    .bind(json!(["你叫什么名字？", "你住在哪里？", "你喜欢什么？", "你是哪国人？"]))
    .execute(&mut **tx)
    .await?;

    let quiz_id = new_id();
    let question_id = new_id();
    sqlx::query(r#"INSERT INTO "Quiz" ("id", "lessonId", "title", "passingScore") VALUES ($1, $2, 'Kiểm tra nhanh', 70)"#)
        .bind(&quiz_id)
        .bind(lesson_id)
        .execute(&mut **tx)
        .await?;
    sqlx::query(
        r#"INSERT INTO "QuizQuestion" ("id", "quizId", "prompt", "type", "options", "sortOrder")
           VALUES ($1, $2, '“谢谢” nghĩa là gì?', 'MULTIPLE_CHOICE', $3, 1)"#,
    )
    .bind(&question_id)
    .bind(&quiz_id)
    .bind(json!(["Xin chào", "Cảm ơn", "Tạm biệt", "Xin lỗi"]))
    .execute(&mut **tx)
    .await?;
    for (answer, is_correct) in [("Cảm ơn", true), ("Xin chào", false)] {
        sqlx::query(r#"INSERT INTO "QuizAnswer" ("id", "questionId", "answer", "isCorrect") VALUES ($1, $2, $3, $4)"#)
            .bind(new_id())
            .bind(&question_id)
            .bind(answer)
            .bind(is_correct)
            .execute(&mut **tx)
            .await?;
    }
    Ok(())
}

/// Gives every lesson without content a starter outline (never overwrites admin content).
async fn seed_content_blocks(db: &PgPool) -> anyhow::Result<()> {
    let lessons: Vec<(String, String)> = sqlx::query_as(
        r#"SELECT l."id", l."summary" FROM "Lesson" l
           WHERE NOT EXISTS (SELECT 1 FROM "LessonContentBlock" b WHERE b."lessonId" = l."id")"#,
    )
    .fetch_all(db)
    .await?;
    let tip = "Đọc to câu mẫu, nghe lại ít nhất hai lần và ghi chú một điều bạn muốn áp dụng hôm nay.";
    for (lesson_id, summary) in lessons {
        for (sort, kind, title, body) in [(1, "TEXT", "Mục tiêu bài học", summary.as_str()), (2, "CALLOUT", "Mẹo học", tip)] {
            sqlx::query(
                r#"INSERT INTO "LessonContentBlock" ("id", "lessonId", "type", "title", "body", "sortOrder", "updatedAt")
                   VALUES ($1, $2, $3::"LessonContentType", $4, $5, $6, now())"#,
            )
            .bind(new_id())
            .bind(&lesson_id)
            .bind(kind)
            .bind(title)
            .bind(body)
            .bind(sort)
            .execute(db)
            .await?;
        }
    }
    Ok(())
}

async fn seed_achievements(db: &PgPool) -> anyhow::Result<()> {
    for (code, title, description, icon, xp_reward) in ACHIEVEMENTS {
        sqlx::query(
            r#"INSERT INTO "Achievement" ("id", "code", "title", "description", "icon", "xpReward") VALUES ($1, $2, $3, $4, $5, $6)
               ON CONFLICT ("code") DO NOTHING"#,
        )
        .bind(new_id())
        .bind(code)
        .bind(title)
        .bind(description)
        .bind(icon)
        .bind(xp_reward)
        .execute(db)
        .await?;
    }
    Ok(())
}

async fn seed_demo_users(
    db: &PgPool,
    roles: &[(&'static str, String)],
    first_lessons: &[(String, String)],
    vocabulary: &[String],
) -> anyhow::Result<()> {
    let password_hash = hash_password(DEMO_PASSWORD.to_owned()).await?;
    for (email, name, role_code) in DEMO_USERS {
        let role_id = &roles.iter().find(|(code, _)| code == role_code).context("demo role missing")?.1;
        let (user_id, inserted): (String, bool) = sqlx::query_as(
            r#"INSERT INTO "User" ("id", "email", "name", "passwordHash", "status", "updatedAt") VALUES ($1, $2, $3, $4, 'ACTIVE', now())
               ON CONFLICT ("email") DO UPDATE SET "name" = EXCLUDED."name", "passwordHash" = EXCLUDED."passwordHash",
                 "status" = 'ACTIVE', "updatedAt" = now()
               RETURNING "id", (xmax = 0)"#,
        )
        .bind(new_id())
        .bind(email)
        .bind(name)
        .bind(&password_hash)
        .fetch_one(db)
        .await?;
        if inserted {
            let level = if *role_code == "student" { "HSK 1" } else { "HSK 3" };
            let current_streak = if *email == DEMO_STUDENT_EMAIL { 12 } else { 3 };
            sqlx::query(r#"INSERT INTO "UserProfile" ("id", "userId", "currentLevel", "dailyTarget") VALUES ($1, $2, $3, 15)"#)
                .bind(new_id())
                .bind(&user_id)
                .bind(level)
                .execute(db)
                .await?;
            sqlx::query(r#"INSERT INTO "UserStreak" ("id", "userId", "currentStreak", "longestStreak") VALUES ($1, $2, $3, 18)"#)
                .bind(new_id())
                .bind(&user_id)
                .bind(current_streak)
                .execute(db)
                .await?;
        }
        sqlx::query(r#"INSERT INTO "UserRole" ("userId", "roleId") VALUES ($1, $2) ON CONFLICT DO NOTHING"#)
            .bind(&user_id)
            .bind(role_id)
            .execute(db)
            .await?;
        if *email == DEMO_STUDENT_EMAIL {
            seed_student_activity(db, &user_id, first_lessons, vocabulary).await?;
        }
    }
    Ok(())
}

async fn seed_student_activity(
    db: &PgPool,
    user_id: &str,
    first_lessons: &[(String, String)],
    vocabulary: &[String],
) -> anyhow::Result<()> {
    sqlx::query(r#"DELETE FROM "ExperienceLog" WHERE "userId" = $1"#).bind(user_id).execute(db).await?;
    for (amount, reason) in [(900, "Hoàn thành bài học"), (850, "Daily challenge"), (680, "Ôn tập từ vựng")] {
        sqlx::query(r#"INSERT INTO "ExperienceLog" ("id", "userId", "amount", "reason") VALUES ($1, $2, $3, $4)"#)
            .bind(new_id())
            .bind(user_id)
            .bind(amount)
            .bind(reason)
            .execute(db)
            .await?;
    }
    if let Some((course_id, lesson_id)) = first_lessons.get(1) {
        sqlx::query(
            r#"INSERT INTO "UserCourseProgress" ("id", "userId", "courseId", "progressPct", "status", "lastLessonId", "updatedAt")
               VALUES ($1, $2, $3, 68, 'IN_PROGRESS', $4, now())
               ON CONFLICT ("userId", "courseId") DO UPDATE SET "progressPct" = 68, "status" = 'IN_PROGRESS',
                 "lastLessonId" = EXCLUDED."lastLessonId", "updatedAt" = now()"#,
        )
        .bind(new_id())
        .bind(user_id)
        .bind(course_id)
        .bind(lesson_id)
        .execute(db)
        .await?;
        sqlx::query(
            r#"INSERT INTO "UserLessonProgress" ("id", "userId", "lessonId", "progressPct", "status", "updatedAt")
               VALUES ($1, $2, $3, 80, 'IN_PROGRESS', now())
               ON CONFLICT ("userId", "lessonId") DO UPDATE SET "progressPct" = 80, "status" = 'IN_PROGRESS', "updatedAt" = now()"#,
        )
        .bind(new_id())
        .bind(user_id)
        .bind(lesson_id)
        .execute(db)
        .await?;
    }
    for (index, vocabulary_id) in vocabulary.iter().take(14).enumerate() {
        sqlx::query(
            r#"INSERT INTO "UserVocabularyProgress" ("id", "userId", "vocabularyId", "status", "nextReviewAt")
               VALUES ($1, $2, $3, $4, now() - interval '1 hour') ON CONFLICT ("userId", "vocabularyId") DO NOTHING"#,
        )
        .bind(new_id())
        .bind(user_id)
        .bind(vocabulary_id)
        .bind(if index % 2 == 0 { "KNOWN" } else { "LEARNING" })
        .execute(db)
        .await?;
    }
    sqlx::query(
        r#"INSERT INTO "UserAchievement" ("userId", "achievementId")
           SELECT $1, "id" FROM "Achievement" WHERE "code" = 'streak-7' ON CONFLICT DO NOTHING"#,
    )
    .bind(user_id)
    .execute(db)
    .await?;
    let title = "Bạn có từ cần ôn hôm nay";
    sqlx::query(r#"DELETE FROM "Notification" WHERE "userId" = $1 AND "title" = $2 AND "type" = 'REVIEW'"#)
        .bind(user_id)
        .bind(title)
        .execute(db)
        .await?;
    sqlx::query(
        r#"INSERT INTO "Notification" ("id", "userId", "title", "body", "type")
           VALUES ($1, $2, $3, 'Dành 5 phút để giữ vững chuỗi học 12 ngày nhé.', 'REVIEW')"#,
    )
    .bind(new_id())
    .bind(user_id)
    .bind(title)
    .execute(db)
    .await?;
    Ok(())
}
