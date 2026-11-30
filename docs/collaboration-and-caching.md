# Live Collaboration, Caching and Background Services

This document covers how annotation changes reach other people in real time, every cache the app uses, and the Redis / RabbitMQ services behind them, as the code behaves today. The access rules used by the socket are in [file-roles-scenarios.md](./file-roles-scenarios.md) (G3–G5).

**Source files**

| Area | Files |
|---|---|
| Backend | `di_pdf_backend/src/common/gateway/*` (`PdfCollabGateway`), `common/redis/redis.module.ts`, `mail/email.module.ts`, `mail/email.consumer.ts`, `main.ts`, `module/pdf-files/pdf-files.service.ts` (`getPdf`, `forgetDownloadUrl`), `module/annotations/annotations.service.ts` |
| Frontend | `di_pdf_viewer/src/views/PdfViewer/hooks/useAnnotationCollab.ts`, `hooks/useAnnotationAutosave.ts`, `hooks/usePdfDocument.ts`, `utils/indexedDB.ts`, `utils/requestCache.ts`, `services/documentService.ts`, `services/userService.ts`, `contexts/AuthContext.tsx` |

---

## A. Live collaboration (Socket.io)

The viewer opens one socket per file to `NEXT_PUBLIC_SOCKET_URI` (the backend origin, without `/api`).

```
viewer A                              server (PdfCollabGateway)                      viewer B
  │ connect { auth: { token } }  ───▶  verify JWT → client.data.userId (or signed out)
  │ joinPdfRoom { pdfId, shared } ───▶ resolveFileAccess → join room <pdfId>
  │ (local add / modify / delete)
  │ msgToServer { pdfId, message: <full XFDF> } ─▶ role re-checked if older than 5 s
  │                                     Owner/Edit only ─▶ msgToClient { sender, message } ─▶ replace all annotations
```

### Events

| Event | Direction | Payload | Notes |
|---|---|---|---|
| `joinPdfRoom` | client → server | `{ pdfId, shared }` (a bare `pdfId` string is also accepted) | Refused with `File id not found` or `You have no permission` |
| `msgToServer` | client → server | `{ pdfId, message }`, where `message` is the **whole document's XFDF** | Only relayed for `Owner` / `Edit` |
| `msgToClient` | server → other clients in the room | `{ sender, message }` | Not sent back to the sender |
| `exception` | server → client | `{ status, message }` | Any refusal. The viewer logs it with `console.warn` |

### Scenarios

| # | Case | Result |
|---|---|---|
| A1 | Owner or Edit user draws or changes an annotation | Everyone else with the file open sees it immediately. The receiving viewer deletes all its annotations and imports the XFDF, without echoing it back |
| A2 | View user or Guest | Joins and receives changes, but can't send (read-only viewer, and the server refuses `msgToServer`) |
| A3 | No access to the file | `joinPdfRoom` is refused. The viewer itself shows NoPermission anyway |
| A4 | User signs in or out in this tab | The socket reconnects with the new token, so the role always matches the login |
| A5 | Access revoked or downgraded while open | Within 5 s (`ROLE_RECHECK_MS`) the next `msgToServer` is refused and the user is removed from the room |
| A6 | Two editors change annotations at the same moment | Each message carries the sender's full XFDF, so the last message received wins on every screen. Saved data follows the same rule (whichever autosave runs last) |
| A7 | A remote change arrives while the user has an annotation selected | All annotations are replaced, so the selection and its style popup point at a deleted annotation |

Live messages are **not stored**. Saving still happens through each editor's own autosave (see [viewer-and-annotations.md](./viewer-and-annotations.md), section E). Someone who opens the file later gets the last **saved** XFDF.

---

## B. Caches

| Cache | Where | Key | Content | Lifetime | Cleared when |
|---|---|---|---|---|---|
| PDF cache | Browser IndexedDB, database `pdfStorage`, store `pdfFiles` | file id | PDF bytes, file name, XFDF | No expiry, no size limit | Opening the file fails for any reason other than `File id not found` |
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
| B1 | First open of a file | PDF downloaded from the presigned URL and stored with the server XFDF |
| B2 | Later opens | PDF bytes read from IndexedDB, XFDF replaced with the server's |
| B3 | Annotations saved | IndexedDB XFDF updated together with the API |
| B4 | Access lost | Next open fails, shows NoPermission and deletes the entry |
| B5 | Logout | **The entry stays.** Only the request cache is cleared |

---

## C. Background services

Both are started by `main.ts` and are required for the backend to work fully. The README has `docker run` commands for both.

| Service | Used for | Connection |
|---|---|---|
| **Redis** | Download URL cache (B). Also connected as a Nest microservice transport | `localhost:6379`, hard-coded in `redis.module.ts` and `main.ts` |
| **RabbitMQ** | Email queue `send_email` (not durable). Events: `send_activation_email` (sign-up and resend, see [signup-scenarios.md](./signup-scenarios.md)) and `send_invitation` (file-roles C10). `EmailConsumer` in the same process sends them with Gmail SMTP and the Handlebars templates in `mail/templates` | `amqp://localhost:5672`, hard-coded in `email.module.ts` and `main.ts` |

---

## Known issues

| # | Issue | Where | Scenarios |
|---|---|---|---|
| 1 | After a network drop, Socket.io reconnects but the viewer doesn't emit `joinPdfRoom` again, so the user silently stops receiving and sending live changes until they reload | `useAnnotationCollab.ts` | A1 |
| 2 | Every change sends the whole XFDF, and receivers replace everything. Concurrent edits overwrite each other (last write wins) and large documents send large messages | `useWebViewer.ts`, `useAnnotationCollab.ts` | A6, A7 |
| 3 | No presence: users can't see who else has the file open | — | — |
| 4 | The socket gateway allows CORS from any origin (`origin: '*'`), unlike the HTTP API, which only allows `FE_URI` | `gateway.module.ts` | — |
| 5 | The IndexedDB cache is kept after logout and has no expiry or size limit, so PDFs stay on a shared computer | `AuthContext.tsx`, `utils/indexedDB.ts` | B5 |
| 6 | When a file has no annotation document, `annotations.service.ts` writes the annotation JSON to Redis under the **file id**, the same key `getPdf` uses for the download URL. The next open would return that JSON as the URL | `annotations.service.ts` → `create` | — |
| 7 | Redis and RabbitMQ hosts are hard-coded to `localhost`, so they can't be configured for Docker Compose or deployment | `main.ts`, `redis.module.ts`, `email.module.ts` | C |
| 8 | The email queue isn't durable, so queued emails are lost if RabbitMQ restarts | `email.module.ts` | C |
