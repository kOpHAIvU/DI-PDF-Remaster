# 📘 DI-PDF (Document Interface)

A web app to **view, annotate and share PDF files**, with real-time collaboration. Started as a Lumin 2025 internship project.

---

## 📁 Project Structure

This repository includes both **frontend** and **backend** projects. Please refer to each part for specific setup instructions.

- [`/di_pdf_viewer`](./di_pdf_viewer/README.md) — Next.js (App Router) + React 19 web application
  (UI from the [`@vulh/dsys`](https://github.com/kOpHAIvU/dsys) git submodule at `di_pdf_viewer/dsys`; clone with
  `git clone --recurse-submodules`, or run `git submodule update --init`)
- [`/di_pdf_backend`](./di_pdf_backend/README.md) — NestJS API server (MongoDB, Redis, RabbitMQ, AWS S3, Socket.io)
- [`/docs`](#-documentation) — behaviour and scenario documentation

✅ **Be sure to follow the README in each folder to correctly set up the `.env` configuration files.**

---

## 🐳 Quick Setup: Redis & RabbitMQ with Docker

The backend needs both running on `localhost` with the default ports (the hosts are not configurable yet).

- **Run Redis** (download-URL cache)

```bash
docker run -d --name lumin-redis -p 6379:6379 redis
```

- **Run RabbitMQ** (email queue: activation and invitation emails)

```bash
docker run -d --hostname lumin-rabbitmq --name lumin-rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```

You also need a MongoDB database, an AWS S3 bucket, a Gmail app password, Google OAuth credentials and an Apryse WebViewer license key (see each app's README).

---

## 🚀 Features

- 🔐 **Accounts**
  - Sign up with email and password, verified by an activation email (resend with a 60 s cooldown)
  - Sign in with email and password, or Google OAuth
  - Forgot password (single-use emailed link, 30 min) and change password from the user menu

- 📂 **Documents**
  - Upload from your computer (file picker or drag and drop) or import from Google Drive
  - PDF only, up to 1 MB (checked by the browser and the API), password-protected PDFs refused, 5 MB of storage per user
  - Recent documents as a grid of first-page previews or a list, with your access, sharing, size and last opened; infinite scroll, newest/oldest
  - Storage bar showing how much of the 5 MB is used
  - Rename and delete your files; remove files shared with you from your list

- 👁 **Viewer**
  - View PDFs online (Apryse WebViewer), page navigation, zoom (buttons, Ctrl + wheel, Ctrl +/-)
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

- 🚀 **Performance**
  - PDFs cached in IndexedDB, API responses cached in memory, download URLs cached in Redis

- 🌐 **Multilingual**
  - English 🇺🇸 / Vietnamese 🇻🇳

- 📱 **Responsive**
  - Works on phones and tablets

---

## 📚 Documentation

Each document lists every scenario and its result as the code behaves today, followed by known issues.

| Document | Covers |
|---|---|
| [signup-scenarios.md](./docs/signup-scenarios.md) | Sign-up form, activation email, resend cooldown |
| [login-scenarios.md](./docs/login-scenarios.md) | Email/password login, Google OAuth, activation link, sessions, forgot / reset / change password |
| [upload-and-dashboard.md](./docs/upload-and-dashboard.md) | Recent documents, local / drag-and-drop / Google Drive upload, limits and quota |
| [recent-documents-redesign.md](./docs/recent-documents-redesign.md) | Grid/list Recent documents with previews, access, sharing, last opened, size |
| [viewer-and-annotations.md](./docs/viewer-and-annotations.md) | Opening a file, navigation, zoom, download, annotation tools, autosave |
| [file-roles-scenarios.md](./docs/file-roles-scenarios.md) | Roles, sharing, share links, permission endpoints |
| [collaboration-and-caching.md](./docs/collaboration-and-caching.md) | Socket.io protocol, caches, Redis and RabbitMQ |

---

## 🧪 Checks

| App | Lint | Types | Tests |
|---|---|---|---|
| `di_pdf_backend` | `npm run lint` | — | `npm test` (Jest), `npm run test:cov`, `npm run test:e2e` |
| `di_pdf_viewer` | `npm run lint` | `npm run typecheck` | `npm test` (Vitest) |

Test coverage is still thin: the backend's main suite is `file-access.guard.spec.ts`, most other specs only check that the class can be created, the e2e test is the Nest scaffold, and the frontend has one test file (`utils/breakpoints.test.ts`).

---

## 🗺️ Not built yet

- Dark mode for the app and viewer

See the **Known issues** section of each document for details.

---

Feel free to contribute or open issues. Thanks for checking out the project! 💡
