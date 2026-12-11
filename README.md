# 📘 DI-PDF (Document Interface)

A web app to **view, annotate and share PDF files**, with real-time collaboration. Started as a Lumin 2025 internship project.

---

## 📑 Contents

- [Overview](#-overview)
- [Repository layout](#-repository-layout)
- [Prerequisites](#-prerequisites)
- [Quick start](#-quick-start)
- [Ports and URLs](#-ports-and-urls)
- [Features](#-features)
- [Documentation](#-documentation)
- [Checks](#-checks)
- [Troubleshooting](#-troubleshooting)
- [Not built yet](#️-not-built-yet)

---

## 🧭 Overview

| Part | Stack |
|---|---|
| Frontend — [`di_pdf_viewer`](./di_pdf_viewer/README.md) | Next.js 16 (App Router), React 19, TypeScript, EmbedPDF (PDFium/WebAssembly), i18next, [`@vulh/dsys`](https://github.com/kOpHAIvU/dsys) UI kit |
| Backend — [`di_pdf_backend`](./di_pdf_backend/README.md) | NestJS 11, MongoDB (Mongoose), Redis, RabbitMQ, AWS S3, Socket.io |

The browser talks to the backend over REST (`/api/...`) and Socket.io. The backend stores files in S3, metadata in
MongoDB, caches download URLs in Redis and sends emails through a RabbitMQ queue.

---

## 📁 Repository layout

```text
DI-PDF-Remaster/
├── di_pdf_viewer/    # Next.js web app (see its README)
│   └── dsys/         # @vulh/dsys UI kit — git submodule, not an npm package
├── di_pdf_backend/   # NestJS API server (see its README)
├── docs/             # Behaviour and scenario documentation
├── docker-compose.yml  # Local MongoDB, Redis, RabbitMQ, Elasticsearch
└── package.json      # Root scripts: setup, dev, infra:*
```

---

## 🧰 Prerequisites

**Local tools**

- Node.js (a current LTS release) and npm
- Docker with Compose v2 (for MongoDB, Redis, RabbitMQ and Elasticsearch)
- Git with access to the `dsys` submodule (it uses an SSH URL — see [Troubleshooting](#-troubleshooting))

**External accounts / keys**

| You need | Used for | Goes in |
|---|---|---|
| AWS S3 bucket + access key | Storing uploaded PDFs | backend `.env` |
| Gmail address + [app password](https://support.google.com/accounts/answer/185833) | Activation, invitation and reset emails | backend `.env` |
| Google OAuth client ID + secret | "Sign in with Google" | backend `.env` |
| Google client ID + API key | Google Drive import | frontend `.env` |

---

## 🚀 Quick start

### 1. Clone with the submodule

```bash
git clone --recurse-submodules git@github.com:kOpHAIvU/DI-PDF-Remaster.git
```

Already cloned without it? From the repo root:

```bash
git submodule update --init
```

### 2. Install dependencies and start the infrastructure

From the repo root:

```bash
npm run setup
```

This installs the root tools, both apps' dependencies (`npm run install:all`) and starts MongoDB, Redis, RabbitMQ and
Elasticsearch from [`docker-compose.yml`](./docker-compose.yml), waiting until every container is healthy
(`npm run infra:up`). MongoDB uses user `root`, password `123456`. Elasticsearch powers search when the backend has
`SEARCH_ENABLED=true`; run `npm run search:reindex` in `di_pdf_backend` once to index existing files.

| Script | Does |
|---|---|
| `npm run infra:up` | Start the containers and wait until they are healthy |
| `npm run infra:down` | Stop and remove the containers (data is kept) |
| `npm run infra:reset` | Remove the containers **and** their data volumes |
| `npm run infra:ps` / `npm run infra:logs` | Status / follow the logs |

> ⚠️ Redis and RabbitMQ must run on `localhost` with their default ports: the backend does not read their address from
> `.env` yet.

### 3. Configure the backend

```bash
cd di_pdf_backend
cp .env.example .env
```

Fill in `.env` — every variable is described in the [backend README](./di_pdf_backend/README.md#-environment-variables-description).
For the local setup above, typical values are:

```dotenv
MONGODB_URI=mongodb://root:123456@localhost:27017/di_pdf?authSource=admin
ELASTICSEARCH_NODE=http://localhost:9200
SEARCH_ENABLED=true
FE_URI=http://localhost:3000
PORT=8081
GOOGLE_CALLBACK_URL=http://localhost:8081/api/auth/google/callback
```

Add `http://localhost:8081/api/auth/google/callback` as an authorised redirect URI on your Google OAuth client.

### 4. Configure the frontend

```bash
cd di_pdf_viewer
cp .env.example .env
```

Fill in `.env` — see the [frontend README](./di_pdf_viewer/README.md#-environment-variables-description). Local values:

```dotenv
NEXT_PUBLIC_BE_URI=http://localhost:8081/api
NEXT_PUBLIC_SOCKET_URI=http://localhost:8081
```

### 5. Run

From the repo root, start the backend and the frontend together (logs are prefixed `[backend]` / `[viewer]`):

```bash
npm run dev
```

To run one of them alone: `npm run dev:backend` or `npm run dev:viewer`.

Installing the frontend also builds the `dsys` submodule. The PDF engine's WebAssembly ships with the build; there is no licence key.

Open **http://localhost:3000** and sign up — the activation email is sent from the Gmail account you configured.

---

## 🔌 Ports and URLs

| Service | Address |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:8081/api |
| Socket.io | http://localhost:8081 |
| MongoDB | `localhost:27017` |
| Redis | `localhost:6379` |
| RabbitMQ | `localhost:5672` (management UI: http://localhost:15672, `guest` / `guest`) |
| Elasticsearch | http://localhost:9200 (security off, local only) |

---

## ✨ Features

- 🔐 **Accounts**
  - Sign up with email and password, verified by an activation email (resend with a 60 s cooldown)
  - Sign in with email and password, or Google OAuth
  - Forgot password (single-use emailed link, 30 min) and change password from the user menu

- 📂 **Documents**
  - Upload from your computer (file picker or drag and drop) or import from Google Drive
  - PDF only, up to 1 MB (checked by the browser and the API), password-protected PDFs refused, 5 MB of storage per user
  - Recent documents as a grid of first-page previews or a list, with your access, sharing, size and last opened; infinite scroll, newest/oldest
  - Storage bar showing how much of the 5 MB is used
  - Rename your files; remove files shared with you from your Recent list
  - Sidebar with Recent, My documents, Shared with me, Starred and Trash (bottom bar on phones)
  - Folders: create, rename, nest up to 5 levels, move files and folders (drag and drop or Move to…), breadcrumbs
  - Star files to find them on the Starred page
  - Trash: deleting moves a file or folder to Trash for 30 days, with Undo; restore or delete forever
  - Search (`Ctrl K`): file names, text inside PDFs and annotation notes, with suggestions, highlighted snippets that
    open the right page, filters and accent-insensitive Vietnamese (Elasticsearch; names only when it's off)

- 👁 **Viewer**
  - View PDFs online (EmbedPDF), page navigation, zoom (buttons, Ctrl + wheel, Ctrl +/-)
  - Download with annotations

- ✏️ **Annotations**
  - Shapes (rectangle, ellipse, polygon, line, arrow) and free text
  - Fill, stroke, colours, width, opacity, font family and size
  - Autosave every 10 s when something changed, plus a Save button

- 🛡 **Sharing and permissions**
  - Owner / Edit / View, and read-only Guest access for signed-out visitors with a link
  - Invite users by email (with an invitation email) or share Editor / Viewer links
  - Public / private switch

- 👥 **Real-time collaboration**
  - Annotation changes appear live for everyone with the file open (Socket.io)

- ⚡ **Performance**
  - PDFs cached in IndexedDB, API responses cached in memory, download URLs cached in Redis

- 🌐 **Multilingual** — English 🇺🇸 / Vietnamese 🇻🇳

- 📱 **Responsive** — works on phones and tablets

---

## 📚 Documentation

Each document lists every scenario and its result as the code behaves today, followed by known issues.

| Document | Covers |
|---|---|
| [signup-scenarios.md](./docs/signup-scenarios.md) | Sign-up form, activation email, resend cooldown |
| [login-scenarios.md](./docs/login-scenarios.md) | Email/password login, Google OAuth, activation link, sessions, forgot / reset / change password |
| [upload-and-dashboard.md](./docs/upload-and-dashboard.md) | Recent documents, local / drag-and-drop / Google Drive upload, limits and quota |
| [recent-documents-redesign.md](./docs/recent-documents-redesign.md) | Grid/list Recent documents with previews, access, sharing, last opened, size |
| [find-and-organize-documents.md](./docs/find-and-organize-documents.md) | Folders, Starred, Trash and Elasticsearch search (behaviour spec; design spec in `docs/design`) |
| [viewer-and-annotations.md](./docs/viewer-and-annotations.md) | Opening a file, navigation, zoom, download, annotation tools, autosave |
| [file-roles-scenarios.md](./docs/file-roles-scenarios.md) | Roles, sharing, share links, permission endpoints |
| [collaboration-and-caching.md](./docs/collaboration-and-caching.md) | Socket.io protocol, caches, Redis and RabbitMQ |
| [first-visit-experience.md](./docs/first-visit-experience.md) | Guest home, onboarding checklist, Continue card and tips on Recent: plan, behaviour and API (proposed) |
| [notifications-and-email.md](./docs/notifications-and-email.md) | In-app notifications, action emails, preferences and email pipeline fixes: plan, behaviour and API (proposed) |

Design specs (the agreed look and states of a screen, for people and coding agents):

| Spec | Covers |
|---|---|
| [design/signin-redesign-spec.md](./docs/design/signin-redesign-spec.md) | Sign in, sign up, password and activation screens |
| [design/viewer-redesign-spec.md](./docs/design/viewer-redesign-spec.md) | PDF viewer: full-page layout and account menu, share dialog, annotation tools (highlight, draw, note, sign, stamp), right-click menus, anchored style editor, save status (proposed) |
| [design/pdf-engine-decision.md](./docs/design/pdf-engine-decision.md) | Replacing Apryse WebViewer: options compared, EmbedPDF behind an in-house facade, per-annotation storage (decided) |
| [design/first-visit-design-spec.md](./docs/design/first-visit-design-spec.md) | Guest home with demo, empty Recent with the setup checklist, returning Recent with Continue card, Starred and tips (proposed) |
| [design/notifications-design-spec.md](./docs/design/notifications-design-spec.md) | Bell and dropdown, Notifications page, notification settings, phone sheet and the action emails (proposed) |

---

## 🧪 Checks

Run these inside each app folder before opening a pull request.

| App | Lint | Types | Tests |
|---|---|---|---|
| `di_pdf_backend` | `npm run lint` | — | `npm test` (Jest), `npm run test:cov`, `npm run test:e2e` |
| `di_pdf_viewer` | `npm run lint` | `npm run typecheck` | `npm test` (Vitest) |

Test coverage is still thin: the backend's main suite is `file-access.guard.spec.ts`, most other specs only check that
the class can be created, the e2e test is the Nest scaffold, and the frontend has one test file
(`utils/breakpoints.test.ts`).

---

## 🩺 Troubleshooting

| Symptom | Fix |
|---|---|
| `di_pdf_viewer/dsys` is empty, or `npm install` fails building dsys | Run `git submodule update --init` from the repo root. |
| Submodule clone fails with `Permission denied (publickey)` | Add an SSH key to GitHub, or run `git config --global url."https://github.com/".insteadOf git@github.com:` and retry. |
| Backend exits with `PORT configuration is not set` | `di_pdf_backend/.env` is missing or has no `PORT`. |
| Backend hangs or fails at startup with Redis / AMQP connection errors | Redis or RabbitMQ is not running on `localhost` — run `npm run infra:up`. |
| Browser shows CORS errors | `FE_URI` in the backend `.env` must match the frontend origin exactly (e.g. `http://localhost:3000`). |
| PDF viewer stays blank | Check the browser console: the engine needs WebAssembly and Web Workers, and `.wasm` files must be served as `application/wasm`. |
| `infra:up` fails with `port is already allocated` | Another container or local install uses the port (27017, 6379, 5672, 15672 or 9200). Stop it, e.g. `docker stop <name>`. |
| No activation email arrives | `MAIL_USER` / `MAIL_PASSWORD` must be a Gmail address and an app password, not the account password. |

---

## 🗺️ Not built yet

- Dark mode for the app and viewer

See the **Known issues** section of each document for details.

---

Feel free to contribute or open issues. Thanks for checking out the project! 💡
