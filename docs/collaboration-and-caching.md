# Live Collaboration, Caching and Background Services

This document covers how annotation changes reach other people in real time, every cache the app uses, and the Redis / RabbitMQ services behind them, as the code behaves today. The access rules used by the socket are in [file-roles-scenarios.md](./file-roles-scenarios.md) (G3–G5).

**Source files**

| Area | Files |
|---|---|
| Backend | `di_pdf_backend/src/common/gateway/*` (`PdfCollabGateway.emitAnnotationsChanged`), `common/redis/redis.module.ts`, `mail/email.module.ts`, `mail/email.consumer.ts`, `main.ts`, `module/pdf-files/pdf-files.service.ts` (`getPdf`, `forgetDownloadUrl`), `module/annotations/annotations.service.ts` |
| Frontend | `di_pdf_viewer/src/views/PdfViewer/hooks/useAnnotationCollab.ts`, `annotationSync.ts`, `hooks/useAnnotationAutosave.ts`, `hooks/usePdfDocument.ts`, `utils/indexedDB.ts`, `utils/requestCache.ts`, `services/documentService.ts`, `services/userService.ts`, `contexts/AuthContext.tsx` |

---

## A. Live collaboration (Socket.io)

The viewer opens one socket per file to `NEXT_PUBLIC_SOCKET_URI` (the backend origin, without `/api`). Clients only
listen: changes travel over HTTP as saved batches, and the server tells the room after each one. So collaborators see
**saved** changes, within the autosave interval (up to 10 s), and the socket needs no permission checks of its own.

```
viewer A                              server                                          viewer B
  │ connect { auth: { token } }  ───▶  verify JWT → client.data.userId (or signed out)
  │ joinPdfRoom { pdfId, shared } ───▶ resolveFileAccess → join room <pdfId>       ◀─── (same for B)
  │ PUT /annotations/:id/batch  ─────▶ FileAccessGuard (Owner/Edit) → rows saved
  │   header X-Socket-Id: <A's id>     annotations:changed { pdfId, ops, by } ──────▶ apply each row, no undo step
```

### Events

| Event | Direction | Payload | Notes |
|---|---|---|---|
| `joinPdfRoom` | client → server | `{ pdfId, shared }` (a bare `pdfId` string is also accepted) | Sent on every (re)connect. Refused with `File id not found` or `You have no permission` |
| `annotations:changed` | server → the file's room, except the saver | `{ pdfId, ops: [{ type: 'upsert', annotation } \| { type: 'delete', id, version }], by }` | Sent after a batch with at least one saved op |
| `exception` | server → client | `{ status, message }` | Any refusal. The viewer logs it with `console.warn` |

### Scenarios

| # | Case | Result |
|---|---|---|
| A1 | Owner or Edit user draws or changes an annotation | Saved with the next autosave; everyone else with the file open then sees it. Only the changed annotations travel |
| A2 | View user or Guest | Joins and receives changes. Their viewer is read-only and the batch route refuses them |
| A3 | No access to the file | `joinPdfRoom` is refused. The viewer itself shows NoPermission anyway |
| A4 | User signs in or out in this tab | The socket reconnects with the new token, so the role always matches the login |
| A5 | Access revoked or downgraded while open | The next save answers 403: the save status says "You no longer have edit access" and autosave stops. The socket stays in the room until reload |
| A6 | Two editors change the same annotation | The first save wins; the second gets 409 for that annotation and takes the server's row (quiet merge, viewer E8). Changes to different annotations never collide |
| A7 | A remote change arrives while an annotation is selected | Only the changed annotations are replaced; the selection elsewhere is kept |

---

## B. Caches

| Cache | Where | Key | Content | Lifetime | Cleared when |
|---|---|---|---|---|---|
| PDF cache | Browser IndexedDB, database `pdfStorage`, store `pdfFiles` | file id | PDF bytes, file name (annotations are never cached) | No expiry, no size limit | Opening the file fails for any reason other than `File id not found` |
| Request cache | Browser memory (`utils/requestCache.ts`) | per request | Promise of the response | See below | Logout (`clearCache`), page reload, or explicit invalidation |
| Download URL cache | Redis | file id | Presigned S3 URL (valid 10 min) | 9 min (`PRESIGNED_URL_CACHE_SECONDS`) | Access revoked (file-roles B4, C6, E3) |

### Request cache entries

Concurrent calls with the same key share one request, and failed requests are dropped so the next call retries.

| Request | Key | TTL | Invalidated by |
|---|---|---|---|
| `GET /recent-document` | `page:limit:isDesc` | 30 s (`TTL.SHORT`) | Upload, Dashboard reload |
| `GET /user/profile` | profile | 5 min (`TTL.MEDIUM`) | Logout. (`invalidateProfile` exists but nothing calls it) |
| `GET /user/user-information/:id` | user id | 5 min | — |
| `POST /user/search-user` | `fileId:query` | 30 s | — |

### PDF cache scenarios

| # | Case | Result |
|---|---|---|
| B1 | First open of a file | PDF downloaded from the presigned URL and stored |
| B2 | Later opens | PDF bytes read from IndexedDB; annotation rows always come from the server |
| B4 | Access lost | Next open fails, shows NoPermission and deletes the entry |
| B5 | Logout | **The entry stays.** Only the request cache is cleared |

---

## C. Background services

Both are started by `main.ts` and are required for the backend to work fully. The README has `docker run` commands for both.

| Service | Used for | Connection |
|---|---|---|
| **Redis** | Download URL cache (B). Also connected as a Nest microservice transport | `localhost:6379`, hard-coded in `redis.module.ts` and `main.ts` |
| **RabbitMQ** | Email queue `send_email` (not durable). Events: `send_activation_email` (sign-up and resend, see [signup-scenarios.md](./signup-scenarios.md)) `send_reset_password_email` (forgot password, see [login-scenarios.md](./login-scenarios.md) section E) and `send_invitation` (file-roles C10). `EmailConsumer` in the same process sends them with Gmail SMTP and the Handlebars templates in `mail/templates` | `amqp://localhost:5672`, hard-coded in `email.module.ts` and `main.ts` |

---

## Known issues

| # | Issue | Where | Scenarios |
|---|---|---|---|
| 1 | ~~After a network drop the viewer doesn't join the room again~~ Fixed: `joinPdfRoom` is sent on every connect | `useAnnotationCollab.ts` | A1 |
| 2 | ~~Every change sends the whole XFDF; last write wins~~ Fixed: per-annotation rows, versions and server-sent changes | `annotations.service.ts`, `annotationSync.ts` | A6, A7 |
| 3 | No presence: users can't see who else has the file open | — | — |
| 4 | The socket gateway allows CORS from any origin (`origin: '*'`), unlike the HTTP API, which only allows `FE_URI` | `gateway.module.ts` | — |
| 5 | The IndexedDB cache is kept after logout and has no expiry or size limit, so PDFs stay on a shared computer | `AuthContext.tsx`, `utils/indexedDB.ts` | B5 |
| 6 | Redis and RabbitMQ hosts are hard-coded to `localhost`, so they can't be configured for Docker Compose or deployment | `main.ts`, `redis.module.ts`, `email.module.ts` | C |
| 7 | The email queue isn't durable, so queued emails are lost if RabbitMQ restarts | `email.module.ts` | C |
