//! Application assembly: configuration, shared state, database pool and the
//! Axum router with its middleware stack.

pub mod config;
pub mod db;
pub mod state;

use std::{sync::Arc, time::Duration};

use axum::{
    Router,
    extract::DefaultBodyLimit,
    http::{HeaderValue, Method},
    middleware::{from_fn, from_fn_with_state},
    routing::get,
};
use tower_http::{
    cors::{AllowHeaders, CorsLayer},
    trace::TraceLayer,
};

use crate::{
    app::state::AppState,
    handlers,
    middleware::{
        rate_limit::{RateLimiter, rate_limit},
        security_headers::security_headers,
    },
    routes,
};

const JSON_BODY_LIMIT: usize = 1024 * 1024;
const RATE_LIMIT_REQUESTS: u32 = 300;
const RATE_LIMIT_WINDOW: Duration = Duration::from_secs(15 * 60);

pub fn build_app(state: AppState) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(HeaderValue::from_str(&state.config.frontend_url).expect("FRONTEND_URL is a valid header value"))
        .allow_credentials(true)
        .allow_methods([Method::GET, Method::HEAD, Method::PUT, Method::PATCH, Method::POST, Method::DELETE])
        .allow_headers(AllowHeaders::mirror_request());
    let limiter = Arc::new(RateLimiter::new(RATE_LIMIT_REQUESTS, RATE_LIMIT_WINDOW));

    // Layers wrap from the bottom up: security headers are outermost, then CORS,
    // the rate limit and request tracing.
    Router::new()
        .route("/health", get(handlers::health))
        .nest("/api/v1", routes::api_router(&state))
        .fallback(handlers::not_found)
        .method_not_allowed_fallback(handlers::not_found)
        .layer(DefaultBodyLimit::max(JSON_BODY_LIMIT))
        .layer(TraceLayer::new_for_http())
        .layer(from_fn_with_state(limiter, rate_limit))
        .layer(cors)
        .layer(from_fn(security_headers))
        .with_state(state)
}
