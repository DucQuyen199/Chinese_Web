use std::net::SocketAddr;

use anyhow::Context;
use hanlearn_api::{AppState, Config, app::db, build_app};
use tokio::net::TcpListener;
use tracing_subscriber::{EnvFilter, fmt};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    fmt().with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info,sqlx=warn"))).init();

    let config = Config::from_env()?;
    tokio::fs::create_dir_all(&config.upload_dir)
        .await
        .with_context(|| format!("could not create upload directory {}", config.upload_dir.display()))?;

    let pool = db::connect(&config.database_url).await?;
    db::migrate(&pool).await?;

    let port = config.port;
    let app = build_app(AppState::new(pool.clone(), config));
    let listener =
        TcpListener::bind(SocketAddr::from(([0, 0, 0, 0], port))).await.with_context(|| format!("could not bind port {port}"))?;
    tracing::info!("HanLearn API listening on http://localhost:{port}");

    axum::serve(listener, app.into_make_service_with_connect_info::<SocketAddr>()).with_graceful_shutdown(shutdown_signal()).await?;
    pool.close().await;
    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut signal) = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            signal.recv().await;
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();
    tokio::select! {
        () = ctrl_c => {},
        () = terminate => {},
    }
    tracing::info!("shutting down");
}
