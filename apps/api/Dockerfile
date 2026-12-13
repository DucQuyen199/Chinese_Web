# syntax=docker/dockerfile:1

# ---- build ----------------------------------------------------------------
FROM rust:1-slim-bookworm AS build
WORKDIR /app

# Compile dependencies first so they are cached between source changes.
COPY Cargo.toml Cargo.lock ./
RUN mkdir -p src/bin \
    && echo "fn main() {}" > src/main.rs \
    && echo "fn main() {}" > src/bin/seed.rs \
    && touch src/lib.rs \
    && cargo build --release --locked \
    && rm -rf src

COPY migrations ./migrations
COPY data ./data
COPY src ./src
RUN touch src/main.rs src/lib.rs src/bin/seed.rs && cargo build --release --locked

# ---- runtime --------------------------------------------------------------
FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates wget \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app/target/release/hanlearn-api /app/target/release/hanlearn-seed /usr/local/bin/
ENV APP_ENV=production \
    PORT=5000 \
    UPLOAD_DIR=/app/uploads \
    RUST_LOG=info,sqlx=warn
EXPOSE 5000
# Runs pending migrations, then serves. `hanlearn-seed` loads demo data.
CMD ["hanlearn-api"]
