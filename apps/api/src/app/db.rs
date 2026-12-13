//! PostgreSQL connection pool and embedded migrations.

use std::{str::FromStr, time::Duration};

use anyhow::Context;
use sqlx::{
    PgPool,
    migrate::Migrator,
    postgres::{PgConnectOptions, PgPoolOptions},
};

/// SQL migrations in `migrations/`, compiled into the binary.
pub static MIGRATOR: Migrator = sqlx::migrate!("./migrations");

pub async fn connect(database_url: &str) -> anyhow::Result<PgPool> {
    PgPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(Duration::from_secs(10))
        .connect_with(connect_options(database_url)?)
        .await
        .context("could not connect to PostgreSQL")
}

pub async fn migrate(pool: &PgPool) -> anyhow::Result<()> {
    MIGRATOR.run(pool).await.context("could not run database migrations")
}

/// Accepts Prisma-style URLs: `?schema=name` becomes the `search_path`.
/// Every session uses UTC so `now()` matches the stored `TIMESTAMP(3)` values.
pub fn connect_options(database_url: &str) -> anyhow::Result<PgConnectOptions> {
    let mut url = url::Url::parse(database_url).context("DATABASE_URL is not a valid URL")?;
    let mut schema = None;
    let params: Vec<(String, String)> = url
        .query_pairs()
        .filter_map(|(key, value)| {
            if key == "schema" {
                schema = Some(value.into_owned());
                None
            } else {
                Some((key.into_owned(), value.into_owned()))
            }
        })
        .collect();
    url.set_query(None);
    if !params.is_empty() {
        url.query_pairs_mut().extend_pairs(params);
    }

    let mut options = PgConnectOptions::from_str(url.as_str()).context("invalid DATABASE_URL")?;
    options = options.options([("timezone", "UTC")]);
    if let Some(schema) = schema.filter(|schema| schema != "public") {
        options = options.options([("search_path", schema)]);
    }
    Ok(options)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_prisma_schema_parameter() {
        let options = connect_options("postgresql://u:p@localhost:5432/hanlearn?schema=public").unwrap();
        assert_eq!(options.get_database(), Some("hanlearn"));
        assert_eq!(options.get_host(), "localhost");
    }
}
