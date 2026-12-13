# HanLearn — Chinese Learning Platform

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Node.js: 22+](https://img.shields.io/badge/Node.js-22%2B-339933.svg)](https://nodejs.org/)
[![Rust: 1.85+](https://img.shields.io/badge/Rust-1.85%2B-DEA584.svg)](https://www.rust-lang.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6.svg)](https://www.typescriptlang.org/)

HanLearn (repository name: **Chinese_Web**) is an open-source, self-hostable Chinese-learning platform for Vietnamese learners. It supports structured courses, four-skill practice, vocabulary review, HSK learning, Chinese characters, grammar, progress tracking, and administration.

The default interface is Vietnamese and the learning content uses Simplified Chinese.

> **Status:** v0.1.0 MVP. Suitable for local development, education, and experimentation. Review the production checklist before handling real learner data.

## Features

- Course catalog, modules, lessons, lesson player, quizzes, and progress.
- Listening, speaking, reading, and writing learning flows.
- Vocabulary, pinyin, spaced review, HSK, characters, radicals, and grammar.
- Streaks, XP, achievements, leaderboard, statistics, notes, bookmarks, and notifications.
- Authentication with JWT access tokens and refresh-token cookies.
- Admin tools for users, roles, courses, lessons, content blocks, HSK, notifications, and media.
- Responsive UI, dark mode, loading/error/empty states, and keyboard-friendly navigation.

For the complete product, API, data model, architecture, configuration, and acceptance criteria, see the [Project Specification](docs/PROJECT_SPECIFICATION.md).

## Technology

- React 18, TypeScript, Vite 6, Tailwind CSS 4.
- React Router, TanStack Query, Zustand, Axios, Zod, React Hook Form.
- Rust, Axum 0.8, SQLx 0.8, PostgreSQL 16 (API in `apps/api`).
- JWT, bcrypt, security headers, CORS, rate limiting, tracing, multipart uploads.
- Docker Compose, Nginx, Vitest and `cargo test`.

## Quick start

Requirements: Node.js 22+ and npm (web), Rust 1.85+ via rustup (API), and Docker Compose v2.

Clone and install:

```bash
git clone https://github.com/DucQuyen199/Chinese_Web.git
cd Chinese_Web
npm install
```

Create environment files.

macOS/Linux:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Windows PowerShell:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

Start PostgreSQL and seed development data:

```bash
docker compose up -d postgres
npm run db:migrate
npm run db:seed
npm run dev
```

Open:

| Service | URL |
| --- | --- |
| Web | http://localhost:5173 |
| API | http://localhost:5000 |
| Health check | http://localhost:5000/health |

For a full Docker stack:

```bash
docker compose up --build
```

Database migrations are versioned SQL files in `apps/api/migrations` and run automatically when the API starts. See [apps/api/README.md](apps/api/README.md) for the API layout and commands.

## Development commands

| Command | Purpose |
| --- | --- |
| npm run dev | Start web and API |
| npm run build | Build the web app and the API (release) |
| npm run typecheck | Type-check the web app, `cargo check` the API |
| npm run lint | ESLint, Clippy and rustfmt |
| npm test | Vitest and `cargo test` |
| npm run db:migrate | Apply pending SQL migrations |
| npm run db:seed | Apply migrations and load demo/reference data |

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Student | student@hanlearn.local | DemoPass123! |
| Teacher | teacher@hanlearn.local | DemoPass123! |
| Administrator | admin@hanlearn.local | DemoPass123! |

Demo credentials are for local development only. Replace or disable them before public deployment.

## Documentation

- [Project Specification](docs/PROJECT_SPECIFICATION.md) — detailed product and technical requirements.
- [Contributing Guide](CONTRIBUTING.md) — setup, branch, commit, testing, and pull-request workflow.
- [Security Policy](SECURITY.md) — private vulnerability reporting and security expectations.
- [Code of Conduct](CODE_OF_CONDUCT.md) — community behavior and enforcement.
- [Apache License 2.0](LICENSE).

## Repository layout

```text
apps/web/       React/Vite frontend
apps/api/       Rust API (Axum + SQLx), SQL migrations, seed data
ops/            Nginx and tunnel examples
docs/           Detailed project specification
docker-compose.yml
```

## Community

Issues and pull requests are welcome. Please read the [Contributing Guide](CONTRIBUTING.md), follow the [Code of Conduct](CODE_OF_CONDUCT.md), and report security vulnerabilities through the [Security Policy](SECURITY.md).

## License

Copyright 2026 Duc Quyen.

HanLearn is distributed under the [Apache License 2.0](LICENSE).
