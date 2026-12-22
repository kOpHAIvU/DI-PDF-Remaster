# MCP server (spec)

| | |
|---|---|
| **Status** | Draft, 2026-12-22. Nothing is built |
| **Builds on** | [../find-and-organize-documents.md](../find-and-organize-documents.md) (search, lists, folders), [../file-roles-scenarios.md](../file-roles-scenarios.md) (who may open what), [pdf-engine-decision.md](./pdf-engine-decision.md) (annotation rows) |
| **New code** | `di_pdf_mcp/` (Python), access tokens and one route in `di_pdf_backend`, one settings page in `di_pdf_viewer` |

## 1. Problem

People who use an AI assistant can't point it at their DI-PDF documents. They download each PDF, attach it to a chat,
and lose the notes, the folders and the link back to the right page. An MCP server lets the assistant they already use
search and read those documents directly.

This need is an assumption: there is no user research behind it yet. Phase 1 is kept small and read-only for that reason.

## 2. Goals

1. A signed-in user connects an MCP client in under 5 minutes, including users who sign in with Google.
2. The assistant answers questions about the user's documents and cites the file and page, with a link that opens there.
3. The assistant never sees more than the user can open in the app.
4. It adds no paid service: no hosting, AI API or database to buy (section 9).

**User stories**

- I ask "which of my PDFs mentions the refund policy?" and get the file, the page and a link.
- I ask for a summary of a contract that was shared with me, without its owner being told I opened it.
- I ask what my colleagues commented on a report, and get the notes by page.
- I revoke the assistant's access from Settings, and it stops working at once.
- I ask about a scanned PDF and am told it has no readable text, rather than getting an invented answer.

**Not in phase 1**

| Left out | Why |
|---|---|
| Any change to files, folders, notes or sharing | Prove reading is useful and safe first (section 10) |
| A hosted (remote) server | Needs OAuth and a host that is always on |
| OCR for scans | A server-side job with its own spec: [ocr-worker-spec.md](./ocr-worker-spec.md). Until it exists, scans are reported as having no text (T4) |
| Reading by share link, or as a guest | A link opened while signed in changes the user's stored access |
| An assistant inside DI-PDF | Needs a paid AI API |

## 3. How it works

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

## 4. Tools (phase 1)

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

## 5. Access tokens (backend)

The sign-in JWT doesn't fit: it gives full access, can't be revoked alone, expires quickly (the README suggests `30m`),
and users who sign in with Google have no password to exchange for one. Users create a **personal access token**.

| Rule | Value |
|---|---|
| Format | `dipdf_pat_` + 32 random bytes, base64url. The prefix lets secret scanners recognise it |
| Stored | SHA-256 hash, last 4 characters, name, scope, created, expiry, last used. The token itself is shown once |
| Scope | `read` in phase 1. `write` is added with phase 2 |
| Expiry | 30, 90 (default) or 365 days |
| Per user | At most 10 active |
| Revoked | From Settings, at once. All of them on password change and password reset |
| Last used | Updated at most once an hour per token |

| Route | Does | Called with |
|---|---|---|
| `GET /auth/tokens` | Lists the caller's tokens, never the secret | JWT only |
| `POST /auth/tokens` `{ name, expiresInDays }` | Creates one, answers the secret once | JWT only |
| `DELETE /auth/tokens/:id` | Revokes one of the caller's | JWT only |
| `GET /auth/tokens/current` | Scope and expiry of the token in use | Access token only |

**Enforcement is deny by default.** `JwtAuthGuard` recognises the prefix, checks the token and sets `req.user` as the
JWT does. The route must also carry a new `@AllowAccessToken('read')` decorator; otherwise the answer is 403. Only the
routes in section 4 get it, so a new route is closed to tokens until someone opens it.

> **Watch out for `@Public()` routes.** `JwtAuthGuard` swallows authentication errors on them and continues as a guest,
> and `PUT /annotations/:id/batch` is one of them. The access-token check must run **before** that branch: a revoked
> token gets 401 and a missing scope gets 403, on public routes too.

## 6. Reading without side effects (backend)

`GET /pdf-files/:id` is made for the viewer: it moves the file to the top of Recent, and the first time someone opens a
shared file it **notifies the owner**. An assistant reading files must do neither.

**`GET /pdf-files/:id/content`**, role `READ`, signed-in only, no share links, declared with the other `:id` routes:

```json
{ "fileId": "…", "fileName": "Contract.pdf", "fileSize": 812345, "access": "View", "url": "<presigned S3 URL>" }
```

It reuses the Redis-cached presigned URL of `getPdf`; that step moves into a shared private method.

## 7. Settings page (frontend)

**Settings → Access tokens**, next to Notifications.

- **List:** name, last 4 characters, created, last used, expiry, **Revoke** (asks first).
- **Create:** name and expiry. The token is then shown once with **Copy**, a warning that it won't be shown again, and
  a ready-to-paste client configuration.
- **Notice before creating:** "Apps with this token can read every document you can open. The text they read is sent to
  the AI provider you use with them."
- **Empty state:** one sentence on what tokens are for, and a link to the setup guide.
- Strings in English and Vietnamese (namespace `accessTokens`), components from `@vulh/dsys`.

## 8. Python package (`di_pdf_mcp/`)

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

## 9. Cost and security

**Cost**

| Part | Cost |
|---|---|
| MCP server | None: runs on the user's computer |
| AI | None to DI-PDF: the user's own client and plan |
| Libraries, PyPI | Free |
| CI | Same GitHub Actions allowance as today |
| Backend, MongoDB, S3 | No new service, but more requests and S3 downloads on the existing accounts. The text cache keeps repeat downloads down |

**Security**

| Risk | Answer |
|---|---|
| A PDF contains instructions aimed at the assistant | Phase 1 can't change or share anything through DI-PDF. Document text is returned in its own field and the tool descriptions call it untrusted content. This lowers the risk; it can't remove it, because the client may have other tools |
| Token leaks | Read-only, expires, revocable, only its hash is stored. Never logged or put in an error |
| Token sent to the wrong place | The `Authorization` header goes to the API host only. S3 is called by a separate client without it. Redirects are not followed with it. `http://` is refused except for localhost |
| Text leaves DI-PDF | It goes to the user's AI provider. Said before creating a token and in the README |
| Very large or hostile PDF | Downloads stop at 5 MB; extraction stops after 20 s |

## 10. Phases

Each phase ships on its own.

| Phase | Contents | Depends on |
|---|---|---|
| **0. Prototype** | The Python package with the six tools, using a pasted JWT and `GET /pdf-files/:id`. For development only: it has the side effects of section 6 | — |
| **1. Read** | Access tokens, `/content` route, settings page, published package | 0 |
| **2. Organize** | `write` scope; create folder, move, rename, star, upload, merge | 1 |
| **3. Annotate** | Add notes and highlights that appear live in the viewer | 2, and the check below |
| **4. Share** | Invite a person, move to Trash; each confirmed by the user | 2 |

**Before phase 3:** the API stores an annotation's `data` without validating it, so a malformed row could break the
viewer for everyone with the file open. First capture real rows as fixtures, write rows in the same shape, and check in
the viewer that they load, edit, sync and export. Batches use `baseVersion` and must handle a 409.

**Never exposed:** deleting forever, emptying Trash, making a file public, share links, password and account changes,
managing tokens.

## 11. Tests

| Layer | Tests |
|---|---|
| Python | Each tool through the SDK's in-process `Client` with a mocked API: paging, page ranges, T1–T7, every error row. Fixtures: text, Vietnamese, scanned, encrypted, damaged, over 20 pages. The token is absent from S3 requests, logs and errors |
| Backend | Token hashing, expiry, revoke, limit of 10, revoked on password change and reset. Token refused on an undecorated route and on `PUT /annotations/:id/batch`. `/content` leaves Recent and notifications untouched |
| Frontend | Create, copy, revoke, empty and error states; the secret is gone after closing |
| CI | New `mcp-ci.yml` for changes in `di_pdf_mcp/`: `ruff`, `pytest`, build, on Python 3.11 and the latest version |
| Manual | Setup from the README on Windows and macOS, in Claude Desktop and Claude Code |

## 12. Acceptance checklist (phase 1)

- [ ] A Google-only user creates a token and connects a client by following the README, in under 5 minutes.
- [ ] Files that are owned, shared, starred, in folders and recent can all be listed and read; files without access can't.
- [ ] Reading a shared file sends its owner no notification and doesn't change Recent.
- [ ] Revoking a token makes the next call fail with the 401 message.
- [ ] A `read` token gets 403 on every route that isn't in section 4, public ones included.
- [ ] With `SEARCH_ENABLED` off, the assistant is told that only names were searched.
- [ ] A scanned PDF is reported as having no text.
- [ ] Links open the viewer on the cited page.
- [ ] No new paid service is needed.

## 13. Measuring success

Targets are guesses to be revised after the first month. The Python server sends no telemetry; use is measured from the
tokens' "last used".

| Measure | Target |
|---|---|
| 20 fixed questions over a sample library, answered with the right file and page | 18 of 20 before release |
| Tokens created that are used at least once | 70 % |
| Tokens still used 30 days after creation | 30 %. Below that, reconsider phase 2 |

## 14. Open questions

| # | Question | Blocks | Suggested answer |
|---|---|---|---|
| 1 | Publish on PyPI, or install from GitHub? | Phase 1 release | PyPI: `uvx di-pdf-mcp` is much simpler to explain. Check that the name is free |
| 2 | What public API address should be the default? | Phase 1 release | The production one, so users only set a token |
| 3 | Is it acceptable that owners aren't told when an assistant reads a file they shared? | `/content` route | Yes: nobody has opened it in the app. The alternative is to record it as an open |
| 4 | Should a password change revoke tokens, given that it doesn't sign out other sessions today? | Token work | Yes: people change passwords when they fear a leak |
