//! State shared by all request handlers.

use std::sync::Arc;

use sqlx::PgPool;

use crate::app::config::Config;

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub config: Arc<Config>,
}

impl AppState {
    pub fn new(db: PgPool, config: Config) -> Self {
        Self { db, config: Arc::new(config) }
    }
}
