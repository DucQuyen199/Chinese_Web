use axum::extract::State;
use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};

use crate::{
    app::config::Config,
    app::state::AppState,
    dto::auth::{AuthPayload, LoginInput, RegisterInput, SessionUser},
    http::error::AppResult,
    http::extract::JsonBody,
    http::response::ApiResponse,
    middleware::auth::CurrentUser,
    services::auth::{self, Session},
};

const REFRESH_COOKIE: &str = "hanlearn_refresh";
const REFRESH_COOKIE_PATH: &str = "/api/v1/auth";

fn refresh_cookie(config: &Config, token: String) -> Cookie<'static> {
    Cookie::build((REFRESH_COOKIE, token))
        .http_only(true)
        .secure(config.is_production())
        .same_site(SameSite::Lax)
        .path(REFRESH_COOKIE_PATH)
        .max_age(cookie::time::Duration::seconds(config.refresh_token_ttl.num_seconds()))
        .build()
}

fn session_response(state: &AppState, jar: CookieJar, session: Session) -> (CookieJar, ApiResponse<AuthPayload>) {
    let jar = jar.add(refresh_cookie(&state.config, session.refresh_token));
    (jar, ApiResponse::ok(AuthPayload { access_token: session.access_token, user: session.user }))
}

pub async fn register(
    State(state): State<AppState>,
    jar: CookieJar,
    JsonBody(body): JsonBody,
) -> AppResult<(CookieJar, ApiResponse<AuthPayload>)> {
    let session = auth::register(&state, RegisterInput::parse(&body)?).await?;
    let (jar, response) = session_response(&state, jar, session);
    Ok((jar, response.message("Đăng ký thành công.").created()))
}

pub async fn login(
    State(state): State<AppState>,
    jar: CookieJar,
    JsonBody(body): JsonBody,
) -> AppResult<(CookieJar, ApiResponse<AuthPayload>)> {
    let session = auth::login(&state, LoginInput::parse(&body)?).await?;
    let (jar, response) = session_response(&state, jar, session);
    Ok((jar, response.message("Đăng nhập thành công.")))
}

pub async fn refresh(State(state): State<AppState>, jar: CookieJar) -> AppResult<(CookieJar, ApiResponse<AuthPayload>)> {
    let raw = jar.get(REFRESH_COOKIE).map(|cookie| cookie.value().to_owned());
    let session = auth::refresh(&state, raw.as_deref()).await?;
    Ok(session_response(&state, jar, session))
}

pub async fn logout(State(state): State<AppState>, jar: CookieJar) -> AppResult<(CookieJar, ApiResponse<()>)> {
    auth::logout(&state.db, jar.get(REFRESH_COOKIE).map(Cookie::value)).await?;
    let jar = jar.remove(Cookie::build(REFRESH_COOKIE).path(REFRESH_COOKIE_PATH));
    Ok((jar, ApiResponse::ok(()).message("Đã đăng xuất.")))
}

pub async fn me(State(state): State<AppState>, user: CurrentUser) -> AppResult<ApiResponse<SessionUser>> {
    Ok(ApiResponse::ok(auth::current_user(&state.db, &user.id).await?))
}
