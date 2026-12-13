//! HanLearn REST API.
//!
//! Layers, from the outside in:
//! `routes` (URL layout) → `handlers` (HTTP in/out) → `services` (business logic and SQL)
//! → `models` (database rows). `dto` holds request inputs and response shapes,
//! `middleware` the cross-cutting concerns (auth, rate limit, security headers).
//!
//! Supporting modules: `app` (router, configuration, state, database pool),
//! `http` (errors, response envelope, extractors, validation), `utils`, `seed`.

pub mod app;
pub mod dto;
pub mod handlers;
pub mod http;
pub mod middleware;
pub mod models;
pub mod routes;
pub mod seed;
pub mod services;
pub mod utils;

pub use app::{build_app, config::Config, state::AppState};
