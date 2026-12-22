# DI-PDF

**View, annotate and share PDF files in the browser, with real-time collaboration.**

[![Viewer CI](https://github.com/kOpHAIvU/DI-PDF-Remaster/actions/workflows/viewer-ci.yml/badge.svg?branch=production)](https://github.com/kOpHAIvU/DI-PDF-Remaster/actions/workflows/viewer-ci.yml)
[![Backend CI](https://github.com/kOpHAIvU/DI-PDF-Remaster/actions/workflows/backend-ci.yml/badge.svg?branch=production)](https://github.com/kOpHAIvU/DI-PDF-Remaster/actions/workflows/backend-ci.yml)
[![Dependency audit](https://github.com/kOpHAIvU/DI-PDF-Remaster/actions/workflows/audit.yml/badge.svg?branch=production)](https://github.com/kOpHAIvU/DI-PDF-Remaster/actions/workflows/audit.yml)
[![Viewer deploy](https://github.com/kOpHAIvU/DI-PDF-Remaster/actions/workflows/viewer-deploy.yml/badge.svg)](https://github.com/kOpHAIvU/DI-PDF-Remaster/actions/workflows/viewer-deploy.yml)

**Live:** https://d2zstczxep4jh2.cloudfront.net

Built end to end in TypeScript: a WebAssembly PDF engine, a Next.js frontend, a NestJS backend with queues and search,
and an automated pipeline from pull request to production.

---

## Highlights

- **PDF engine in the browser.** EmbedPDF (PDFium compiled to WebAssembly) behind an in-house facade, replacing a
  licensed SDK. Annotations are stored one by one, so two people editing the same file don't overwrite each other.
- **Real-time collaboration.** Annotation changes reach everyone who has the file open, over Socket.io.
- **Search inside documents.** Elasticsearch indexes file names, the text of each PDF and annotation notes, with
  accent-insensitive Vietnamese, highlighted snippets and jump-to-page.
- **Reliable background work.** Emails and search indexing go through durable RabbitMQ queues and are acknowledged
  only once done; download URLs are cached in Redis.
- **Sharing model.** Owner / Editor / Viewer roles, invitation emails, editor and viewer links, read-only guest access.
- **Static frontend on a CDN.** The Next.js app is exported as static files to S3 behind CloudFront. A CloudFront
  Function maps `/file/<id>` to one pre-built page, so links already sent by email keep working.
- **CI/CD with GitHub Actions.** Lint, type checks, 370+ unit tests and builds on every pull request; deploy to
  S3 + CloudFront on merge; a dependency audit that blocks critical vulnerabilities.

---

## Architecture

```mermaid
flowchart LR
  Browser["Browser<br/>Next.js static app"]
  CF["CloudFront<br/>+ URL mapping function"]
  S3web[("S3<br/>frontend files")]
  API["NestJS API<br/>REST + Socket.io"]
  Mongo[("MongoDB")]
  Redis[("Redis")]
  MQ[["RabbitMQ<br/>email + search queues"]]
  ES[("Elasticsearch")]
  S3pdf[("S3<br/>PDF files")]

  Browser --> CF --> S3web
  Browser -- "REST /api, Socket.io" --> API
  Browser -- "presigned URLs" --> S3pdf
  API --> Mongo
  API --> Redis
  API --> MQ --> ES
  API --> S3pdf
```

| Part | Stack |
|---|---|
| Frontend: [`di_pdf_viewer`](./di_pdf_viewer/README.md) | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, EmbedPDF (PDFium / WebAssembly), Socket.io client, i18next, IndexedDB, [`@vulh/dsys`](https://github.com/kOpHAIvU/dsys) UI kit |
| Backend: [`di_pdf_backend`](./di_pdf_backend/README.md) | NestJS 11, MongoDB (Mongoose 9), Redis, RabbitMQ, Elasticsearch 8, AWS S3, Socket.io, JWT + Google OAuth, Nodemailer |
| MCP server: [`di_pdf_mcp`](./di_pdf_mcp/README.md) | Python 3.11+, official MCP SDK, httpx, PDFium (`pypdfium2`); runs on the user's computer, read-only |
| Testing | Vitest + Testing Library (frontend), Jest (backend), pytest (MCP server), Node test runner (CloudFront function) |
| Infrastructure | AWS S3 + CloudFront (frontend), Render (backend), MongoDB Atlas, Docker Compose (local) |
| CI/CD | GitHub Actions, ESLint 9, Prettier, npm audit gate |

---

## Features

| Area | What you can do |
|---|---|
| **Accounts** | Sign up with email activation (resend with a 60 s cooldown), sign in with a password or Google, forgot / change password |
| **Documents** | Upload from your computer (drag and drop) or Google Drive; PDF up to 1 MB, 5 MB of storage per user; Recent as a grid of page previews or a list; rename |
| **Organize** | Folders up to 5 levels with drag and drop and breadcrumbs, Starred, Trash kept 30 days with Undo and restore |
| **Search** | `Ctrl K` across file names, PDF text and annotation notes, with suggestions, filters and snippets that open the right page |
| **Viewer** | Page navigation, zoom (buttons, `Ctrl` + wheel, `Ctrl +/-`), download with annotations |
| **Annotations** | Rectangle, ellipse, polygon, line, arrow and free text; fill, stroke, colour, width, opacity, font; autosave every 10 s |
| **Sharing** | Owner / Editor / Viewer, invite by email, editor and viewer links, public / private switch, read-only guest access |
| **Collaboration** | Live annotation updates for everyone with the file open |
| **Notifications** | In-app bell and page, action emails, per-type preferences, one-click unsubscribe |
| **AI assistants** | Connect Claude Desktop, Claude Code or another MCP client with a read-only access token: search, read pages and notes, with links to the cited page |
| **Everywhere** | English and Vietnamese, phones and tablets |

---

## CI/CD

| Workflow | Runs on | Does |
|---|---|---|
| [Viewer CI](./.github/workflows/viewer-ci.yml) | Pull requests and pushes that change the frontend | Lint, type check, unit tests, CloudFront function tests, static export build |
| [Backend CI](./.github/workflows/backend-ci.yml) | Pull requests and pushes that change the backend | Lint, unit tests, build, checks the `dist/main.js` entry point |
| [MCP CI](./.github/workflows/mcp-ci.yml) | Pull requests and pushes that change the MCP server | Ruff, pytest and a wheel build on Python 3.11 and the latest |
| [Dependency audit](./.github/workflows/audit.yml) | Dependency changes, and every Monday | `npm audit` for both apps: a critical advisory fails the job, a high one warns ([details](./.github/scripts/npm-audit-gate.mjs)) |
| [Viewer deploy](./.github/workflows/viewer-deploy.yml) | Merge to `production`, or by hand | Static export → S3 (hashed assets cached a year, pages revalidated) → publish the CloudFront function → invalidate the cache |

Branches: feature branch → pull request into `develop` → release pull request into `production`.
Frontend hosting setup: [deploy/README.md](./deploy/README.md).

### Versions

Every merge into `production` is a numbered release: `production-1`, `production-2`, and so on. Nothing to bump: the
number is how many merges `production` has had since numbering began, so both apps get the same one and a deploy run
again keeps it. A release that changes only one app still uses up a number. Builds from anywhere else are labelled
`dev+commit`, for example `dev+5e0c520`. CI job names carry the label (`Deploy viewer production-1`).

| Where | How to see it |
|---|---|
| Frontend | DevTools console on any page (`DI-PDF viewer production-1 · built …`), or `window.__APP_VERSION__` |
| Frontend, deployed | `https://<site>/version.json`; the deploy fails if the site does not serve the new label |
| Backend | `GET /api/version` (no sign-in): version, commit, build and start time |

---

## Run it locally

**You need:** Node.js 24, Docker with Compose v2, and Git.
For the full app you also need an AWS S3 bucket, a Gmail address with an
[app password](https://support.google.com/accounts/answer/185833), and a Google OAuth client.

```bash
# 1. Clone with the UI kit submodule
git clone --recurse-submodules git@github.com:kOpHAIvU/DI-PDF-Remaster.git
cd DI-PDF-Remaster

# 2. Install both apps and start MongoDB, Redis, RabbitMQ and Elasticsearch
npm run setup

# 3. Create the env files, then fill them in (see below)
cp di_pdf_backend/.env.example di_pdf_backend/.env
cp di_pdf_viewer/.env.example di_pdf_viewer/.env

# 4. Start the backend and the frontend together
npm run dev
```

Open **http://localhost:3000** and sign up: the activation email comes from the Gmail account you configured.

<details>
<summary><b>Environment values for local development</b></summary>

`di_pdf_backend/.env` (every variable: [backend README](./di_pdf_backend/README.md#-environment-variables-description))

```dotenv
PORT=8081
FE_URI=http://localhost:3000
MONGODB_URI=mongodb://root:123456@localhost:27017/di_pdf?authSource=admin
REDIS_URL=redis://localhost:6379
RABBITMQ_URL=amqp://localhost:5672
ELASTICSEARCH_NODE=http://localhost:9200
SEARCH_ENABLED=true
GOOGLE_CALLBACK_URL=http://localhost:8081/api/auth/google/callback
# plus JWT_SECRET, MAIL_USER / MAIL_PASSWORD, GOOGLE_CLIENT_ID / GOOGLE_SECRET, AWS_*
```

Add `http://localhost:8081/api/auth/google/callback` as an authorised redirect URI on your Google OAuth client.
To index files that existed before search was on: `npm run search:reindex` in `di_pdf_backend`.

`di_pdf_viewer/.env` (every variable: [frontend README](./di_pdf_viewer/README.md#-environment-variables-description))

```dotenv
NEXT_PUBLIC_BE_URI=http://localhost:8081/api
NEXT_PUBLIC_SOCKET_URI=http://localhost:8081
# plus NEXT_PUBLIC_GOOGLE_CLIENT_ID / NEXT_PUBLIC_GOOGLE_API_KEY for Google Drive import
```

</details>

<details>
<summary><b>Scripts and local addresses</b></summary>

| From the repo root | Does |
|---|---|
| `npm run dev` | Backend and frontend together (`dev:backend` / `dev:viewer` for one) |
| `npm run infra:up` / `infra:down` | Start / stop the containers (data is kept) |
| `npm run infra:reset` | Remove the containers **and** their data |
| `npm run infra:ocr` | Also start the optional OCR worker ([di_pdf_ocr](./di_pdf_ocr/README.md)); set `OCR_ENABLED=true` in the backend |
| `npm run infra:ps` / `infra:logs` | Status / follow the logs |

| Service | Address |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API / Socket.io | http://localhost:8081/api / http://localhost:8081 |
| MongoDB | `localhost:27017` (`root` / `123456`) |
| Redis | `localhost:6379` |
| RabbitMQ | `localhost:5672`, UI http://localhost:15672 (`guest` / `guest`) |
| Elasticsearch | http://localhost:9200 (no security, local only) |

</details>

<details>
<summary><b>Checks to run before a pull request</b></summary>

| App | Lint | Types | Tests |
|---|---|---|---|
| `di_pdf_backend` | `npm run lint` | `npm run build` | `npm test` (Jest) |
| `di_pdf_viewer` | `npm run lint` | `npm run typecheck` | `npm test` (Vitest) |

CI runs the same commands on every pull request.

</details>

<details>
<summary><b>Troubleshooting</b></summary>

| Symptom | Fix |
|---|---|
| `di_pdf_viewer/dsys` is empty, or installing the frontend fails building dsys | `git submodule update --init` from the repo root |
| Submodule clone fails with `Permission denied (publickey)` | Add an SSH key to GitHub, or `git config --global url."https://github.com/".insteadOf git@github.com:` |
| Backend exits with `PORT configuration is not set` | `di_pdf_backend/.env` is missing or has no `PORT` |
| Backend fails at startup with Redis or AMQP errors | The containers are not running: `npm run infra:up` |
| CORS errors in the browser | Backend `FE_URI` must match the frontend origin exactly, e.g. `http://localhost:3000` |
| PDF viewer stays blank | The engine needs WebAssembly and Web Workers; `.wasm` must be served as `application/wasm` |
| `infra:up` fails with `port is already allocated` | Something else uses 27017, 6379, 5672, 15672 or 9200: stop it |
| No activation email | `MAIL_USER` / `MAIL_PASSWORD` must be a Gmail address and an app password |

</details>

---

## Repository layout

```text
DI-PDF-Remaster/
├── di_pdf_viewer/        Next.js frontend
│   └── dsys/             @vulh/dsys UI kit (git submodule)
├── di_pdf_backend/       NestJS API
├── deploy/               CloudFront function, AWS policies, hosting guide
├── docs/                 Behaviour specs and design specs
├── .github/workflows/    CI, deploy and audit pipelines
└── docker-compose.yml    Local MongoDB, Redis, RabbitMQ, Elasticsearch
```

---

## Documentation

Each behaviour spec lists every scenario and its result as the code behaves today, then its known issues.

| Behaviour | Design |
|---|---|
| [Sign up](./docs/signup-scenarios.md) · [Login](./docs/login-scenarios.md) | [Sign in and sign up screens](./docs/design/signin-redesign-spec.md) |
| [Upload and dashboard](./docs/upload-and-dashboard.md) · [Recent documents](./docs/recent-documents-redesign.md) | [First visit](./docs/design/first-visit-design-spec.md) |
| [Find and organize](./docs/find-and-organize-documents.md) | |
| [Viewer and annotations](./docs/viewer-and-annotations.md) | [Viewer](./docs/design/viewer-redesign-spec.md) · [PDF engine decision](./docs/design/pdf-engine-decision.md) |
| [Roles and sharing](./docs/file-roles-scenarios.md) · [Collaboration and caching](./docs/collaboration-and-caching.md) | |
| [First visit](./docs/first-visit-experience.md) · [Notifications and email](./docs/notifications-and-email.md) | [Notifications](./docs/design/notifications-design-spec.md) |

---

## Roadmap

- Move the backend from Render to an always-on VM (Docker Compose, Caddy for HTTPS) with its own deploy pipeline
- Dark mode for the app and the viewer
