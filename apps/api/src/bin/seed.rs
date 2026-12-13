//! `hanlearn-seed`: runs the migrations, then loads demo and reference data.
//!
//! `hanlearn-seed --migrate-only` only applies pending migrations.

use hanlearn_api::{Config, app::db, seed};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    let migrate_only = std::env::args().skip(1).any(|arg| arg == "--migrate-only");
    let config = Config::from_env()?;
    let pool = db::connect(&config.database_url).await?;
    db::migrate(&pool).await?;
    if migrate_only {
        println!("Database migrations are up to date.");
    } else {
        seed::run(&pool).await?;
    }
    pool.close().await;
    Ok(())
}
