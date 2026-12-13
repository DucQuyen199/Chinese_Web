//! Registration, login and refresh-token sessions.

use chrono::Utc;
use sqlx::{PgExecutor, PgPool};

use crate::{
    app::state::AppState,
    dto::auth::{LoginInput, RegisterInput, SessionUser},
    http::error::{AppError, AppResult},
    middleware::auth::CurrentUser,
    models::{Role, User, UserProfile, UserStatus, UserStreak},
    utils::{
        id::new_id,
        password::{hash_password, verify_password},
        tokens::{create_access_token, generate_refresh_token, hash_token},
    },
};

pub struct Session {
    pub access_token: String,
    pub refresh_token: String,
    pub user: SessionUser,
}

pub async fn register(state: &AppState, input: RegisterInput) -> AppResult<Session> {
    let email = input.email.trim().to_lowercase();
    let taken: bool =
        sqlx::query_scalar(r#"SELECT EXISTS (SELECT 1 FROM "User" WHERE "email" = $1)"#).bind(&email).fetch_one(&state.db).await?;
    if taken {
        return Err(AppError::conflict("Email này đã được sử dụng."));
    }
    let password_hash = hash_password(input.password).await?;

    let mut tx = state.db.begin().await?;
    let role_id = upsert_role(&mut *tx, "student", "Học viên").await?;
    let user_id = new_id();
    sqlx::query(r#"INSERT INTO "User" ("id", "email", "passwordHash", "name", "updatedAt") VALUES ($1, $2, $3, $4, now())"#)
        .bind(&user_id)
        .bind(&email)
        .bind(&password_hash)
        .bind(input.name.trim())
        .execute(&mut *tx)
        .await?;
    sqlx::query(r#"INSERT INTO "UserProfile" ("id", "userId", "currentLevel", "dailyTarget") VALUES ($1, $2, 'HSK 1', 15)"#)
        .bind(new_id())
        .bind(&user_id)
        .execute(&mut *tx)
        .await?;
    sqlx::query(r#"INSERT INTO "UserStreak" ("id", "userId") VALUES ($1, $2)"#).bind(new_id()).bind(&user_id).execute(&mut *tx).await?;
    sqlx::query(r#"INSERT INTO "UserRole" ("userId", "roleId") VALUES ($1, $2)"#).bind(&user_id).bind(&role_id).execute(&mut *tx).await?;
    tx.commit().await?;

    let user = load_session_user(&state.db, &user_id, false).await?.ok_or_else(|| AppError::not_found("Không tìm thấy người dùng."))?;
    issue_session(state, user).await
}

pub async fn login(state: &AppState, input: LoginInput) -> AppResult<Session> {
    let email = input.email.trim().to_lowercase();
    let user: Option<User> = sqlx::query_as(r#"SELECT * FROM "User" WHERE "email" = $1"#).bind(&email).fetch_optional(&state.db).await?;
    let wrong_credentials = || AppError::unauthorized("Email hoặc mật khẩu chưa chính xác.");
    let user = user.ok_or_else(wrong_credentials)?;
    let hash = user.password_hash.clone().ok_or_else(wrong_credentials)?;
    if !verify_password(input.password, hash).await? {
        return Err(wrong_credentials());
    }
    if user.status != UserStatus::Active {
        return Err(AppError::forbidden("Tài khoản của bạn đang tạm khóa."));
    }
    sqlx::query(r#"UPDATE "User" SET "lastLoginAt" = now(), "updatedAt" = now() WHERE "id" = $1"#)
        .bind(&user.id)
        .execute(&state.db)
        .await?;
    let session_user = load_session_user(&state.db, &user.id, false).await?.ok_or_else(wrong_credentials)?;
    issue_session(state, session_user).await
}

/// Rotates the refresh token: the presented token is revoked and a new session issued.
pub async fn refresh(state: &AppState, raw_token: Option<&str>) -> AppResult<Session> {
    let raw_token = raw_token.filter(|token| !token.is_empty()).ok_or_else(|| AppError::unauthorized("Không tìm thấy refresh token."))?;
    let row: Option<(String, String, UserStatus, bool)> = sqlx::query_as(
        r#"SELECT t."id", t."userId", u."status", (t."revokedAt" IS NULL AND t."expiresAt" >= now()) AS usable
           FROM "RefreshToken" t JOIN "User" u ON u."id" = t."userId"
           WHERE t."tokenHash" = $1"#,
    )
    .bind(hash_token(raw_token))
    .fetch_optional(&state.db)
    .await?;
    let invalid = || AppError::unauthorized("Refresh token không còn hợp lệ.");
    let (token_id, user_id, status, usable) = row.ok_or_else(invalid)?;
    if !usable || status != UserStatus::Active {
        return Err(invalid());
    }
    sqlx::query(r#"UPDATE "RefreshToken" SET "revokedAt" = now() WHERE "id" = $1"#).bind(&token_id).execute(&state.db).await?;
    let user = load_session_user(&state.db, &user_id, false).await?.ok_or_else(invalid)?;
    issue_session(state, user).await
}

pub async fn logout(db: &PgPool, raw_token: Option<&str>) -> AppResult<()> {
    if let Some(raw_token) = raw_token.filter(|token| !token.is_empty()) {
        sqlx::query(r#"UPDATE "RefreshToken" SET "revokedAt" = now() WHERE "tokenHash" = $1 AND "revokedAt" IS NULL"#)
            .bind(hash_token(raw_token))
            .execute(db)
            .await?;
    }
    Ok(())
}

pub async fn current_user(db: &PgPool, user_id: &str) -> AppResult<SessionUser> {
    load_session_user(db, user_id, true).await?.ok_or_else(|| AppError::not_found("Không tìm thấy người dùng."))
}

/// The active, not deleted user behind an access token.
pub async fn find_active_user(db: &PgPool, user_id: &str) -> AppResult<Option<CurrentUser>> {
    let user: Option<(String, String, String)> =
        sqlx::query_as(r#"SELECT "id", "email", "name" FROM "User" WHERE "id" = $1 AND "status" = 'ACTIVE' AND "deletedAt" IS NULL"#)
            .bind(user_id)
            .fetch_optional(db)
            .await?;
    let Some((id, email, name)) = user else { return Ok(None) };
    let roles = user_roles(db, &id).await?;
    Ok(Some(CurrentUser { id, email, name, roles }))
}

async fn user_roles(db: &PgPool, user_id: &str) -> AppResult<Vec<Role>> {
    Ok(sqlx::query_as(r#"SELECT r.* FROM "Role" r JOIN "UserRole" ur ON ur."roleId" = r."id" WHERE ur."userId" = $1"#)
        .bind(user_id)
        .fetch_all(db)
        .await?)
}

async fn load_session_user(db: &PgPool, user_id: &str, with_streak: bool) -> AppResult<Option<SessionUser>> {
    let Some(user) = sqlx::query_as::<_, User>(r#"SELECT * FROM "User" WHERE "id" = $1"#).bind(user_id).fetch_optional(db).await? else {
        return Ok(None);
    };
    let roles = user_roles(db, user_id).await?;
    let profile: Option<UserProfile> =
        sqlx::query_as(r#"SELECT * FROM "UserProfile" WHERE "userId" = $1"#).bind(user_id).fetch_optional(db).await?;
    let streak = if with_streak {
        Some(sqlx::query_as::<_, UserStreak>(r#"SELECT * FROM "UserStreak" WHERE "userId" = $1"#).bind(user_id).fetch_optional(db).await?)
    } else {
        None
    };
    Ok(Some(SessionUser {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar_url: user.avatar_url,
        roles: roles.into_iter().map(|role| role.code).collect(),
        profile,
        streak,
    }))
}

async fn issue_session(state: &AppState, user: SessionUser) -> AppResult<Session> {
    let refresh = generate_refresh_token();
    let expires_at = (Utc::now() + state.config.refresh_token_ttl).naive_utc();
    sqlx::query(r#"INSERT INTO "RefreshToken" ("id", "userId", "tokenHash", "expiresAt") VALUES ($1, $2, $3, $4)"#)
        .bind(new_id())
        .bind(&user.id)
        .bind(&refresh.hash)
        .bind(expires_at)
        .execute(&state.db)
        .await?;
    let access_token = create_access_token(&state.config, &user.id, &user.email, &user.name, user.roles.clone())?;
    Ok(Session { access_token, refresh_token: refresh.token, user })
}

/// Creates the role if needed and returns its id.
pub async fn upsert_role<'e>(db: impl PgExecutor<'e>, code: &str, name: &str) -> AppResult<String> {
    Ok(sqlx::query_scalar(
        r#"INSERT INTO "Role" ("id", "code", "name") VALUES ($1, $2, $3)
           ON CONFLICT ("code") DO UPDATE SET "code" = EXCLUDED."code" RETURNING "id""#,
    )
    .bind(new_id())
    .bind(code)
    .bind(name)
    .fetch_one(db)
    .await?)
}
