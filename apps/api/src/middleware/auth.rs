//! Authentication (Bearer access token) and role checks.
//!
//! - [`CurrentUser`] as a handler argument requires a signed-in, active user (401 otherwise).
//! - [`MaybeUser`] reads the user when a valid token is sent and is `None` otherwise.
//! - [`require_admin`] is a route layer for admin-only routes (401, then 403).

use axum::{
    extract::{FromRequestParts, Request, State},
    http::{HeaderMap, header::AUTHORIZATION, request::Parts},
    middleware::Next,
    response::Response,
};
use serde::Serialize;

use crate::{
    app::state::AppState,
    http::error::{AppError, AppResult},
    models::{Role, RoleCode},
    services,
    utils::tokens::verify_access_token,
};

#[derive(Debug, Clone, Serialize)]
pub struct CurrentUser {
    pub id: String,
    pub email: String,
    pub name: String,
    pub roles: Vec<Role>,
}

impl CurrentUser {
    pub fn has_role(&self, role: RoleCode) -> bool {
        self.roles.iter().any(|candidate| candidate.code == role.as_str())
    }
}

fn bearer_token(headers: &HeaderMap) -> Option<&str> {
    headers.get(AUTHORIZATION)?.to_str().ok()?.strip_prefix("Bearer ")
}

async fn authenticate(state: &AppState, headers: &HeaderMap) -> AppResult<CurrentUser> {
    let token = bearer_token(headers).ok_or_else(|| AppError::unauthorized("Vui lòng đăng nhập để tiếp tục."))?;
    let invalid = || AppError::unauthorized("Phiên đăng nhập không còn hợp lệ.");
    let claims = verify_access_token(&state.config, token).ok_or_else(invalid)?;
    services::auth::find_active_user(&state.db, &claims.sub).await.map_err(|_| invalid())?.ok_or_else(invalid)
}

impl FromRequestParts<AppState> for CurrentUser {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, Self::Rejection> {
        if let Some(user) = parts.extensions.get::<CurrentUser>() {
            return Ok(user.clone());
        }
        let user = authenticate(state, &parts.headers).await?;
        parts.extensions.insert(user.clone());
        Ok(user)
    }
}

/// The signed-in user if the request carries a valid access token.
pub struct MaybeUser(pub Option<CurrentUser>);

impl MaybeUser {
    pub fn id(&self) -> Option<&str> {
        self.0.as_ref().map(|user| user.id.as_str())
    }
}

impl FromRequestParts<AppState> for MaybeUser {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, Self::Rejection> {
        if bearer_token(&parts.headers).is_none() {
            return Ok(Self(None));
        }
        Ok(Self(CurrentUser::from_request_parts(parts, state).await.ok()))
    }
}

pub async fn require_student(State(state): State<AppState>, mut req: Request, next: Next) -> AppResult<Response> {
    let user = authenticate(&state, req.headers()).await?;
    req.extensions_mut().insert(user);
    Ok(next.run(req).await)
}

pub async fn require_admin(State(state): State<AppState>, mut req: Request, next: Next) -> AppResult<Response> {
    let user = authenticate(&state, req.headers()).await?;
    if !user.has_role(RoleCode::Admin) {
        return Err(AppError::forbidden("Bạn không có quyền thực hiện thao tác này."));
    }
    req.extensions_mut().insert(user);
    Ok(next.run(req).await)
}
