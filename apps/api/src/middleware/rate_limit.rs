//! Fixed-window rate limit per client IP (300 requests / 15 minutes by default),
//! with IETF `RateLimit-*` headers.

use std::{
    collections::HashMap,
    net::{IpAddr, Ipv4Addr, SocketAddr},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use axum::{
    extract::{ConnectInfo, Request, State},
    http::{HeaderName, HeaderValue, StatusCode, header::RETRY_AFTER},
    middleware::Next,
    response::{IntoResponse, Response},
};

use crate::http::error::error_body;

pub struct RateLimiter {
    limit: u32,
    window: Duration,
    buckets: Mutex<HashMap<IpAddr, Bucket>>,
}

#[derive(Clone, Copy)]
struct Bucket {
    started: Instant,
    count: u32,
}

struct Decision {
    allowed: bool,
    remaining: u32,
    reset_secs: u64,
}

impl RateLimiter {
    pub fn new(limit: u32, window: Duration) -> Self {
        Self { limit, window, buckets: Mutex::new(HashMap::new()) }
    }

    fn hit(&self, ip: IpAddr) -> Decision {
        let now = Instant::now();
        let mut buckets = self.buckets.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        if buckets.len() > 10_000 {
            buckets.retain(|_, bucket| now.duration_since(bucket.started) < self.window);
        }
        let bucket = buckets.entry(ip).or_insert(Bucket { started: now, count: 0 });
        if now.duration_since(bucket.started) >= self.window {
            *bucket = Bucket { started: now, count: 0 };
        }
        bucket.count += 1;
        let reset = self.window.saturating_sub(now.duration_since(bucket.started));
        Decision {
            allowed: bucket.count <= self.limit,
            remaining: self.limit.saturating_sub(bucket.count),
            reset_secs: reset.as_secs_f64().ceil() as u64,
        }
    }
}

/// The API runs behind one trusted reverse proxy (Nginx / Cloudflare Tunnel),
/// so the client is the last address that proxy appended to `X-Forwarded-For`.
fn client_ip(req: &Request) -> IpAddr {
    req.headers()
        .get("x-forwarded-for")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.rsplit(',').next())
        .and_then(|value| value.trim().parse().ok())
        .or_else(|| req.extensions().get::<ConnectInfo<SocketAddr>>().map(|info| info.0.ip()))
        .unwrap_or(IpAddr::V4(Ipv4Addr::UNSPECIFIED))
}

pub async fn rate_limit(State(limiter): State<Arc<RateLimiter>>, req: Request, next: Next) -> Response {
    let decision = limiter.hit(client_ip(&req));
    let mut response = if decision.allowed {
        next.run(req).await
    } else {
        let mut response =
            error_body(StatusCode::TOO_MANY_REQUESTS, "Bạn gửi quá nhiều yêu cầu. Vui lòng thử lại sau.", None).into_response();
        response.headers_mut().insert(RETRY_AFTER, HeaderValue::from(decision.reset_secs));
        response
    };
    let headers = response.headers_mut();
    let policy = format!("{};w={}", limiter.limit, limiter.window.as_secs());
    if let Ok(policy) = HeaderValue::from_str(&policy) {
        headers.insert(HeaderName::from_static("ratelimit-policy"), policy);
    }
    headers.insert(HeaderName::from_static("ratelimit-limit"), HeaderValue::from(limiter.limit));
    headers.insert(HeaderName::from_static("ratelimit-remaining"), HeaderValue::from(decision.remaining));
    headers.insert(HeaderName::from_static("ratelimit-reset"), HeaderValue::from(decision.reset_secs));
    response
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_after_limit_and_counts_per_ip() {
        let limiter = RateLimiter::new(2, Duration::from_secs(60));
        let a: IpAddr = "10.0.0.1".parse().unwrap();
        let b: IpAddr = "10.0.0.2".parse().unwrap();
        assert!(limiter.hit(a).allowed);
        assert_eq!(limiter.hit(a).remaining, 0);
        assert!(!limiter.hit(a).allowed);
        assert!(limiter.hit(b).allowed);
    }
}
