use serde::Serialize;
use sqlx::FromRow;

use crate::utils::time::Timestamp;

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Notification {
    pub id: String,
    pub user_id: String,
    pub title: String,
    pub body: String,
    #[serde(rename = "type")]
    #[sqlx(rename = "type")]
    pub kind: String,
    pub read_at: Option<Timestamp>,
    pub created_at: Timestamp,
}
