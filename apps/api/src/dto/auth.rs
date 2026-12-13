use serde::Serialize;
use serde_json::Value;

use crate::{
    http::error::AppResult,
    http::validation::{Str, Validator},
    models::{UserProfile, UserStreak},
};

pub struct RegisterInput {
    pub email: String,
    pub password: String,
    pub name: String,
}

impl RegisterInput {
    pub fn parse(body: &Value) -> AppResult<Self> {
        let mut v = Validator::new(body);
        let email = v.string("email", Str::new().email());
        let password = v.string("password", Str::new().min(8));
        let name = v.string("name", Str::new().min(2).max(80));
        v.finish()?;
        Ok(Self { email: email.required(), password: password.required(), name: name.required() })
    }
}

pub struct LoginInput {
    pub email: String,
    pub password: String,
}

impl LoginInput {
    pub fn parse(body: &Value) -> AppResult<Self> {
        let mut v = Validator::new(body);
        let email = v.string("email", Str::new().email());
        let password = v.string("password", Str::new().min(1));
        v.finish()?;
        Ok(Self { email: email.required(), password: password.required() })
    }
}

/// The signed-in user as returned by the auth endpoints.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionUser {
    pub id: String,
    pub email: String,
    pub name: String,
    pub avatar_url: Option<String>,
    pub roles: Vec<String>,
    pub profile: Option<UserProfile>,
    /// Only `/auth/me` includes the streak.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub streak: Option<Option<UserStreak>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthPayload {
    pub access_token: String,
    pub user: SessionUser,
}
