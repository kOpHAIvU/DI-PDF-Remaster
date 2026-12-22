# MCP server (technical design)

| | |
|---|---|
| **Status** | Draft, 2026-12-22. Phase 1 is built (access tokens, `/content`, the dialog, `di_pdf_mcp/`); not released yet |
| **What and why** | [mcp-server-spec.md](./mcp-server-spec.md): goals, tools, risks, phases, open questions |
| **Wireframe** | "DI-PDF access tokens wireframe" design canvas (claude.ai artifact `2qR8j3NjRmDxPFrVXgyoKr`, owner's account): **Desktop**, **Phone** and **Tiếng Việt** pages. Each board has a Dark tweak; the account menu and list boards are clickable in Play |
| **New code** | `di_pdf_mcp/` (Python), access tokens and one route in `di_pdf_backend`, one dialog in `di_pdf_viewer` |

## 1. How it works

```
MCP client (Claude Desktop, Claude Code, …)
   │ stdio, on the user's computer
   ▼
di_pdf_mcp ── HTTPS, access token ──▶ NestJS API ──▶ MongoDB, search
   │
   └── presigned URL, no token ──▶ S3 ──▶ PDF bytes in memory ──▶ text per page (PDFium)
```

The server only talks to the API. It never gets MongoDB or S3 credentials, so `FileAccessGuard` stays the single place
that decides access.

**Text is extracted on the user's computer**, not read from the search index, because search may be off
(`SEARCH_ENABLED`) and the index cuts pages at 20,000 characters. Files are at most 1 MB on upload (merged ones can be
larger, up to the 5 MB storage limit), so this is quick.

## 2. Tool details (phase 1)

All six are marked read-only (`readOnlyHint`). Results are typed objects. They leave out avatars, email addresses,
thumbnails, storage paths and presigned URLs.

| Tool | Input | Returns | API |
|---|---|---|---|
| `search_documents` | `query` (1–200 characters), `in?` (name, text, notes), `owner?`, `modified?`, `starred?`, `cursor?` | Files with matching pages and snippets, `next_cursor`, `names_only` | `GET /search` |
| `list_documents` | `location` (`recent`, `my_documents`, `shared`, `starred`), `folder_id?` (with `my_documents`), `page?`, `limit?` (20, at most 50) | Files, sub-folders, total | `GET /recent-document`, `/folders/:id/contents`, `/pdf-files/shared`, `/pdf-files/starred` |
| `read_pages` | `file_id`, `pages?` (`1-3, 5, 8-`; default from page 1) | Text per page, page count, `next_page` | `GET /pdf-files/:id/content` (new) |
| `find_in_document` | `file_id`, `query` | Up to 20 matches with page and surrounding text | same |
| `list_annotations` | `file_id`, `pages?`, `only_with_text?` (default true) | Page, type, text and author when present | `GET /annotations/:id` |
| `get_account` | — | Name, storage used and limit, token scope and expiry | `GET /user/profile`, `/user/storage`, `/auth/tokens/current` (new) |

**Rules**

| # | Rule |
|---|---|
| T1 | Every file, page and match carries a link: `<app>/file/<id>`, with `?page=N` when a page is known |
| T2 | `read_pages` returns at most 20 pages and 40,000 characters per call. It stops at a page boundary and sets `next_page`. A single page over the limit is cut and marked `truncated` |
| T3 | When `/search` answers `degraded: true`, the result has `names_only: true` and a sentence saying that text and notes were not searched, suggesting `find_in_document` on likely files. It never reads every file by itself |
| T4 | A page without text is returned as `no_text: true`. If the whole file has none, the result says it looks like a scan |
| T5 | `find_in_document` ignores case and Vietnamese accents (`hop dong` finds `hợp đồng`, `d` finds `đ`), like the app's search |
| T6 | Search snippets arrive as escaped HTML with `<mark>`; they are turned into plain text |
| T7 | Text is cached in memory for the process only: the last 10 files. Access is checked with the API on **every** call before the cache is used, so a revoked file can't be read again. Nothing is written to disk |

**Errors** are returned as tool errors the assistant can act on, never as a stack trace:

| API answer | Message to the assistant |
|---|---|
| 401 | "The DI-PDF access token is invalid, expired or revoked. Create a new one in Settings → Access tokens." |
| 403 / 404 | "This file doesn't exist or you no longer have access to it." |
| 429 | "Too many searches. Try again in N seconds." (`Retry-After`) |
| 5xx, timeout | "DI-PDF isn't responding. It may be starting up; try again in a minute." |
| Encrypted / damaged PDF | "This PDF is password-protected." / "This PDF can't be read." |

Reads are retried once after a 5xx or a timeout. The timeout is 60 s, to allow for a backend that is waking up.

## 3. Access tokens (backend)

The sign-in JWT doesn't fit: it gives full access, can't be revoked alone, expires quickly (the README suggests `30m`),
and users who sign in with Google have no password to exchange for one. Users create a **personal access token**.

| Rule | Value |
|---|---|
| Format | `dipdf_pat_` + 32 random bytes, base64url. The prefix lets secret scanners recognise it |
| Stored | SHA-256 hash, last 4 characters, name, scope, created, expiry, last used. The token itself is shown once |
| Scope | `read` in phase 1. `write` is added with phase 2 |
| Expiry | 30, 90 (default) or 365 days |
| Per user | At most 10 active |
| Revoked | From the access tokens dialog, at once. All of them on password change and password reset |
| Last used | Updated at most once an hour per token |

| Route | Does | Called with |
|---|---|---|
| `GET /auth/tokens` | Lists the caller's tokens, never the secret | JWT only |
| `POST /auth/tokens` `{ name, expiresInDays }` | Creates one, answers the secret once | JWT only |
| `DELETE /auth/tokens/:id` | Revokes one of the caller's | JWT only |
| `GET /auth/tokens/current` | Scope and expiry of the token in use | Access token only |

**Enforcement is deny by default.** `JwtAuthGuard` recognises the prefix, checks the token and sets `req.user` as the
JWT does. The route must also carry a new `@AllowAccessToken('read')` decorator; otherwise the answer is 403. Only the
routes in section 2 get it, so a new route is closed to tokens until someone opens it.

> **Watch out for `@Public()` routes.** `JwtAuthGuard` swallows authentication errors on them and continues as a guest,
> and `PUT /annotations/:id/batch` is one of them. The access-token check must run **before** that branch: a revoked
> token gets 401 and a missing scope gets 403, on public routes too.

## 4. Reading without side effects (backend)

`GET /pdf-files/:id` is made for the viewer: it moves the file to the top of Recent, and the first time someone opens a
shared file it **notifies the owner**. An assistant reading files must do neither.

**`GET /pdf-files/:id/content`**, role `READ`, signed-in only, no share links, declared with the other `:id` routes:

```json
{ "fileId": "…", "fileName": "Contract.pdf", "fileSize": 812345, "access": "View", "url": "<presigned S3 URL>" }
```

It reuses the Redis-cached presigned URL of `getPdf`; that step moves into a shared private method.

## 5. Access tokens dialog (frontend)

**Account menu → Settings → Access tokens**, next to Notifications. It opens as a dialog over the current page, like
Change password: there is no route and no sidebar item. "Settings" is a new group label in the menu, so the 401 message
in section 2 matches what the user sees.

One dialog with three steps, not stacked dialogs:

1. **List:** name, last 4 characters, created, last used, expiry, and **Revoke**. Below it, "2 of 10 active tokens" and
   **Create token**. A long list scrolls while the button stays visible.
2. **Create:** name (required) and expiry. **Back** returns to the list. Notice before creating: "Apps with this token
   can read every document you can open. The text they read is sent to the AI provider you use with them."
3. **Shown once:** the token with **Copy**, a warning that it won't be shown again, and a ready-to-paste client
   configuration. **Done** returns to the list.

| Case | Behaviour |
|---|---|
| Revoke | Asks first in an `AlertDialog` on top. Esc closes only that one |
| Closing | X, Esc or a click outside, except in step 3: only **Done** closes it, so the token isn't lost by accident |
| Focus on opening | The dialog itself, never the first **Revoke** button |
| Expiring soon / expired | Badge with the days left / "Expired". Expired tokens stay listed until the user picks **Remove**, which doesn't ask |
| Empty | One sentence on what tokens are for and **Create token**. The setup guide link is in the dialog's description |
| List or create fails | Message in the dialog. The list has **Try again**; the form keeps what was typed |
| 10 active tokens | **Create token** is disabled, and a message says to revoke one first |
| Change password dialog | Warns that active tokens will be revoked too ([open question 4](./mcp-server-spec.md)) |

Strings in English and Vietnamese (namespace `accessTokens`), components from `@vulh/dsys`. The layout is the same on
phones.

## 6. Python package (`di_pdf_mcp/`)

```text
di_pdf_mcp/
├── pyproject.toml          Python 3.11+, command `di-pdf-mcp`
├── README.md               Setup for each client
├── src/di_pdf_mcp/
│   ├── server.py           Tools and their descriptions
│   ├── api.py              API client: envelope, errors, retry
│   ├── pdf_text.py         PDFium text, page ranges, find
│   ├── models.py           Typed results
│   └── config.py           Settings from the environment
└── tests/
```

| Dependency | Licence | For |
|---|---|---|
| `mcp` 2.x (official SDK, `MCPServer`), pinned `>=2.4,<3` | MIT | The protocol, over stdio |
| `httpx` | BSD-3 | API and S3 requests |
| `pypdfium2` | BSD-3 / Apache-2.0 | Text. The same engine family as the viewer; PyMuPDF is AGPL or paid |

| Setting | Meaning |
|---|---|
| `DIPDF_TOKEN` | The access token. Required |
| `DIPDF_API_URL` | API address, for example `http://localhost:8081/api`. Required until a public default is chosen |
| `DIPDF_APP_URL` | App address used in links. Defaults to the live site |

Client configuration once published:

```json
{
  "mcpServers": {
    "di-pdf": {
      "command": "uvx",
      "args": ["di-pdf-mcp"],
      "env": { "DIPDF_TOKEN": "dipdf_pat_…", "DIPDF_API_URL": "https://<api>/api" }
    }
  }
}
```

**Implementation notes**

- API answers are wrapped as `{ statusCode, message, data }`; `api.py` unwraps them.
- Logs go to stderr. Anything else on stdout breaks the stdio protocol.
- PDFium is not thread-safe: extraction runs in one worker thread, behind a lock, so the server keeps answering.

## 7. Tests

| Layer | Tests |
|---|---|
| Python | Each tool through the SDK's in-process `Client` with a mocked API: paging, page ranges, T1–T7, every error row. Fixtures: text, Vietnamese, scanned, encrypted, damaged, over 20 pages. The token is absent from S3 requests, logs and errors |
| Backend | Token hashing, expiry, revoke, limit of 10, revoked on password change and reset. Token refused on an undecorated route and on `PUT /annotations/:id/batch`. `/content` leaves Recent and notifications untouched |
| Frontend | Create, copy, revoke, empty and error states; the secret is gone after **Done**; Esc and a click outside don't close the shown-once step |
| CI | New `mcp-ci.yml` for changes in `di_pdf_mcp/`: `ruff`, `pytest`, build, on Python 3.11 and the latest version |
| Manual | Setup from the README on Windows and macOS, in Claude Desktop and Claude Code |
