//! Password hashing with bcrypt (compatible with hashes written by `bcryptjs`).

use anyhow::Context;

const COST: u32 = 12;

pub async fn hash_password(password: String) -> anyhow::Result<String> {
    tokio::task::spawn_blocking(move || bcrypt::hash(password, COST))
        .await
        .context("password hashing task failed")?
        .context("could not hash password")
}

/// `false` for a wrong password or a malformed stored hash.
pub async fn verify_password(password: String, hash: String) -> anyhow::Result<bool> {
    tokio::task::spawn_blocking(move || bcrypt::verify(password, &hash).unwrap_or(false)).await.context("password verification task failed")
}
