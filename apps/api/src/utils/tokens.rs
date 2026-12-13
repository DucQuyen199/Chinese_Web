//! Access tokens (JWT, HS256) and opaque refresh tokens.

use anyhow::Context;
use chrono::Utc;
use jsonwebtoken::{Algorithm, DecodingKey, EncodingKey, Header, Validation};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::app::config::Config;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AccessClaims {
    pub sub: String,
    pub email: String,
    pub name: String,
    pub roles: Vec<String>,
    pub iat: i64,
    pub exp: i64,
}

pub fn create_access_token(config: &Config, user_id: &str, email: &str, name: &str, roles: Vec<String>) -> anyhow::Result<String> {
    let now = Utc::now().timestamp();
    let claims = AccessClaims {
        sub: user_id.to_owned(),
        email: email.to_owned(),
        name: name.to_owned(),
        roles,
        iat: now,
        exp: now + config.access_token_ttl.num_seconds(),
    };
    jsonwebtoken::encode(&Header::new(Algorithm::HS256), &claims, &EncodingKey::from_secret(config.jwt_access_secret.as_bytes()))
        .context("could not sign access token")
}

pub fn verify_access_token(config: &Config, token: &str) -> Option<AccessClaims> {
    let mut validation = Validation::new(Algorithm::HS256);
    validation.leeway = 0;
    jsonwebtoken::decode::<AccessClaims>(token, &DecodingKey::from_secret(config.jwt_access_secret.as_bytes()), &validation)
        .ok()
        .map(|data| data.claims)
}

/// A random refresh token for the cookie and the SHA-256 hash stored in the database.
pub struct RefreshToken {
    pub token: String,
    pub hash: String,
}

pub fn generate_refresh_token() -> RefreshToken {
    let mut bytes = [0u8; 48];
    rand::thread_rng().fill_bytes(&mut bytes);
    let token = hex::encode(bytes);
    RefreshToken { hash: hash_token(&token), token }
}

pub fn hash_token(token: &str) -> String {
    hex::encode(Sha256::digest(token.as_bytes()))
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use chrono::Duration;

    use super::*;
    use crate::app::config::AppEnv;

    fn config() -> Config {
        Config {
            env: AppEnv::Test,
            port: 0,
            database_url: String::new(),
            jwt_access_secret: "test-secret-with-enough-length".into(),
            access_token_ttl: Duration::minutes(15),
            refresh_token_ttl: Duration::days(30),
            frontend_url: "http://localhost:5173".into(),
            upload_dir: PathBuf::from("uploads"),
        }
    }

    #[test]
    fn access_tokens_round_trip() {
        let config = config();
        let token = create_access_token(&config, "user-1", "a@b.co", "An", vec!["student".into()]).unwrap();
        let claims = verify_access_token(&config, &token).unwrap();
        assert_eq!(claims.sub, "user-1");
        assert_eq!(claims.roles, ["student"]);
        assert!(verify_access_token(&config, &format!("{token}x")).is_none());
    }

    #[test]
    fn refresh_tokens_are_hashed() {
        let refresh = generate_refresh_token();
        assert_eq!(refresh.token.len(), 96);
        assert_eq!(refresh.hash, hash_token(&refresh.token));
        assert_ne!(refresh.hash, refresh.token);
    }
}
