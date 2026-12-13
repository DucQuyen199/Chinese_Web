//! Runtime configuration read from environment variables (and `.env` in development).

use std::{env, path::PathBuf};

use anyhow::{Context, bail};
use chrono::Duration;

use crate::utils::duration::parse_duration;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AppEnv {
    Development,
    Test,
    Production,
}

impl AppEnv {
    fn parse(value: &str) -> anyhow::Result<Self> {
        match value {
            "development" => Ok(Self::Development),
            "test" => Ok(Self::Test),
            "production" => Ok(Self::Production),
            other => bail!("APP_ENV must be development, test or production (got {other:?})"),
        }
    }
}

#[derive(Debug, Clone)]
pub struct Config {
    pub env: AppEnv,
    pub port: u16,
    pub database_url: String,
    pub jwt_access_secret: String,
    pub access_token_ttl: Duration,
    pub refresh_token_ttl: Duration,
    pub frontend_url: String,
    pub upload_dir: PathBuf,
}

impl Config {
    /// Reads the configuration. `APP_ENV` falls back to `NODE_ENV` so existing
    /// deployment files keep working.
    pub fn from_env() -> anyhow::Result<Self> {
        let app_env = var("APP_ENV").or_else(|| var("NODE_ENV")).unwrap_or_else(|| "development".into());
        let env = AppEnv::parse(&app_env)?;

        let port = match var("PORT") {
            Some(value) => value.parse().with_context(|| format!("PORT must be a number (got {value:?})"))?,
            None => 5000,
        };

        let jwt_access_secret = var("JWT_ACCESS_SECRET").unwrap_or_else(|| "local-access-secret-change-me".into());
        if jwt_access_secret.chars().count() < 16 {
            bail!("JWT_ACCESS_SECRET must be at least 16 characters");
        }

        let access_expires = var("JWT_ACCESS_EXPIRES_IN").unwrap_or_else(|| "15m".into());
        let refresh_expires = var("JWT_REFRESH_EXPIRES_IN").unwrap_or_else(|| "30d".into());

        let frontend_url = var("FRONTEND_URL").unwrap_or_else(|| "http://localhost:5173".into());
        url::Url::parse(&frontend_url).with_context(|| format!("FRONTEND_URL must be a URL (got {frontend_url:?})"))?;

        Ok(Self {
            env,
            port,
            database_url: var("DATABASE_URL")
                .unwrap_or_else(|| "postgresql://hanlearn:hanlearn@localhost:5432/hanlearn?schema=public".into()),
            jwt_access_secret,
            access_token_ttl: parse_duration(&access_expires)
                .with_context(|| format!("invalid JWT_ACCESS_EXPIRES_IN {access_expires:?}"))?,
            refresh_token_ttl: parse_duration(&refresh_expires)
                .with_context(|| format!("invalid JWT_REFRESH_EXPIRES_IN {refresh_expires:?}"))?,
            // The browser sends `Origin` without a trailing slash.
            frontend_url: frontend_url.trim_end_matches('/').to_owned(),
            upload_dir: PathBuf::from(var("UPLOAD_DIR").unwrap_or_else(|| "./uploads".into())),
        })
    }

    pub fn is_production(&self) -> bool {
        self.env == AppEnv::Production
    }
}

fn var(key: &str) -> Option<String> {
    env::var(key).ok().filter(|value| !value.trim().is_empty())
}
