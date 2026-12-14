//! HTTP-level tests against the full router.
//!
//! Tests that need data run only when `TEST_DATABASE_URL` points to a migrated
//! and seeded database (`cargo run --bin hanlearn-seed`); the others use a lazy
//! pool that never connects.

use axum::{
    Router,
    body::Body,
    http::{Request, StatusCode, header},
};
use chrono::Duration;
use hanlearn_api::{
    AppState, Config,
    app::{config::AppEnv, db},
    build_app,
};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use sqlx::postgres::PgPoolOptions;
use tower::ServiceExt;

fn config(database_url: &str) -> Config {
    Config {
        env: AppEnv::Test,
        port: 0,
        database_url: database_url.to_owned(),
        jwt_access_secret: "integration-test-secret-0123456789".into(),
        access_token_ttl: Duration::minutes(15),
        refresh_token_ttl: Duration::days(30),
        frontend_url: "http://localhost:5173".into(),
        upload_dir: std::env::temp_dir().join("hanlearn-api-tests"),
    }
}

/// App with a pool that only connects if a handler touches the database.
fn offline_app() -> Router {
    let url = "postgresql://hanlearn:hanlearn@127.0.0.1:1/unused";
    let pool = PgPoolOptions::new().connect_lazy_with(db::connect_options(url).unwrap());
    build_app(AppState::new(pool, config(url)))
}

async fn database_app() -> Option<Router> {
    let url = std::env::var("TEST_DATABASE_URL").ok()?;
    let pool = db::connect(&url).await.expect("TEST_DATABASE_URL is reachable");
    db::migrate(&pool).await.expect("migrations run");
    Some(build_app(AppState::new(pool, config(&url))))
}

async fn send(app: &Router, method: &str, uri: &str, token: Option<&str>, body: Option<Value>) -> (StatusCode, Value) {
    let mut request = Request::builder().method(method).uri(uri);
    if let Some(token) = token {
        request = request.header(header::AUTHORIZATION, format!("Bearer {token}"));
    }
    let body = match body {
        Some(body) => {
            request = request.header(header::CONTENT_TYPE, "application/json");
            Body::from(body.to_string())
        }
        None => Body::empty(),
    };
    let response = app.clone().oneshot(request.body(body).unwrap()).await.unwrap();
    let status = response.status();
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    (status, serde_json::from_slice(&bytes).unwrap_or(Value::Null))
}

#[tokio::test]
async fn health_check_responds_with_security_headers() {
    let response = offline_app().oneshot(Request::get("/health").body(Body::empty()).unwrap()).await.unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let headers = response.headers();
    assert_eq!(headers["x-content-type-options"], "nosniff");
    assert_eq!(headers["x-frame-options"], "SAMEORIGIN");
    assert_eq!(headers["ratelimit-limit"], "300");
    let body = response.into_body().collect().await.unwrap().to_bytes();
    let body: Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(body, json!({ "success": true, "message": "HanLearn API is healthy", "data": { "service": "api" } }));
}

#[tokio::test]
async fn unknown_routes_return_json_404() {
    let app = offline_app();
    let (status, body) = send(&app, "GET", "/api/v1/does-not-exist", None, None).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body, json!({ "success": false, "message": "Không tìm thấy tài nguyên." }));
    let (status, _) = send(&app, "DELETE", "/api/v1/courses", None, None).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn protected_routes_require_a_token() {
    let app = offline_app();
    for path in ["/api/v1/courses", "/api/v1/courses/lessons/1", "/api/v1/vocabularies", "/api/v1/skills/listening"] {
        let (status, _) = send(&app, "GET", path, None, None).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED, "{path}");
    }
    let (status, body) = send(&app, "GET", "/api/v1/dashboard", None, None).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["message"], "Vui lòng đăng nhập để tiếp tục.");
    let (status, body) = send(&app, "GET", "/api/v1/admin/summary", Some("not-a-jwt"), None).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["message"], "Phiên đăng nhập không còn hợp lệ.");
}

#[tokio::test]
async fn invalid_input_returns_field_errors() {
    let app = offline_app();
    let (status, body) = send(&app, "POST", "/api/v1/auth/register", None, Some(json!({ "email": "x", "password": "1" }))).await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body["errors"]["fieldErrors"]["email"], json!(["Invalid email"]));
    assert_eq!(body["errors"]["fieldErrors"]["name"], json!(["Required"]));
}

#[tokio::test]
async fn malformed_json_is_rejected() {
    let request = Request::post("/api/v1/auth/login").header(header::CONTENT_TYPE, "application/json").body(Body::from("{oops")).unwrap();
    let response = offline_app().oneshot(request).await.unwrap();
    assert_eq!(response.status(), StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn seeded_database_flow() {
    let Some(app) = database_app().await else {
        eprintln!("skipped: set TEST_DATABASE_URL to run database tests");
        return;
    };

    let (status, body) =
        send(&app, "POST", "/api/v1/auth/login", None, Some(json!({ "email": "student@hanlearn.local", "password": "DemoPass123!" })))
            .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    let token = body["data"]["accessToken"].as_str().unwrap().to_owned();
    assert_eq!(body["data"]["user"]["roles"], json!(["student"]));

    let (status, body) = send(&app, "GET", "/api/v1/courses?limit=abc&page=0", Some(&token), None).await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body["message"], "Dữ liệu chưa hợp lệ.");
    assert_eq!(body["errors"]["fieldErrors"]["limit"], json!(["Expected number, received nan"]));
    assert_eq!(body["errors"]["fieldErrors"]["page"], json!(["Number must be greater than 0"]));

    let (status, body) = send(&app, "GET", "/api/v1/skills/cooking", Some(&token), None).await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body["errors"]["formErrors"].as_array().map(Vec::len), Some(1));

    let (status, body) = send(&app, "GET", "/api/v1/auth/me", Some(&token), None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["data"]["email"], "student@hanlearn.local");
    assert!(body["data"]["streak"].is_object());

    let (status, body) = send(&app, "GET", "/api/v1/dashboard", Some(&token), None).await;
    assert_eq!(status, StatusCode::OK);
    assert!(body["data"]["stats"]["xp"].as_i64().unwrap() >= 2430);

    let (status, body) = send(&app, "GET", "/api/v1/courses?limit=3", Some(&token), None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["data"]["items"].as_array().unwrap().len(), 3);
    assert_eq!(body["data"]["pagination"]["limit"], 3);

    let (status, body) = send(&app, "GET", "/api/v1/courses/hsk-1-core", Some(&token), None).await;
    assert_eq!(status, StatusCode::OK);
    let lesson_id = body["data"]["modules"][0]["lessons"][0]["id"].as_str().unwrap().to_owned();

    let (status, body) = send(&app, "GET", &format!("/api/v1/courses/lessons/{lesson_id}"), Some(&token), None).await;
    assert_eq!(status, StatusCode::OK);
    assert!(!body["data"]["lessonWords"].as_array().unwrap().is_empty());

    let (status, _) = send(&app, "GET", "/api/v1/admin/summary", Some(&token), None).await;
    assert_eq!(status, StatusCode::FORBIDDEN);
}
