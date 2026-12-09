# File Roles and Sharing Scenarios

This document lists every way a document can be shared or opened in DI-PDF, and every result each one can produce, as the code behaves today.

There are two ways to share: **inviting a user** (`sharedWith`) and **share links** (`sharedLink` tokens, which only work while the file is public). Sections A–E cover the sharing endpoints, F covers the annotation endpoints, and G covers live collaboration and related edge cases. What each role sees inside the viewer is in [viewer-and-annotations.md](./viewer-and-annotations.md), and the socket protocol and caches are in [collaboration-and-caching.md](./collaboration-and-caching.md).

**Source files**

| Area | Files |
|---|---|
| Backend | `di_pdf_backend/src/module/pdf-files/file-access.ts` (**all role rules**), `file-access.guard.ts` + `file-access.decorator.ts` (**route guard**), `pdf-files.controller.ts`, `pdf-files.service.ts`, `schemas/pdf-file.schema.ts`, `dto/*`, `module/annotations/*`, `module/recent-document/recent-document.service.ts`, `module/user/user.service.ts` (`searchUser`), `common/gateway/gateway.module.ts`, `auth/passport/jwt-auth.guard.ts` |
| Frontend | `di_pdf_viewer/src/views/PdfViewer` (`index.tsx`, `hooks/usePdfDocument.ts`, `hooks/useAnnotationCollab.ts`), `components/ShareDialog`, `services/pdfService.ts`, `utils/access.ts`, `utils/file.ts` (`buildShareLink`) |

**Access levels:** `Owner` (only ever computed, never stored), `Edit`, `View`, `Guest` (a signed-out visitor who opened a link), and `Remove` (a command, not a level). Only `Edit` and `View` can be stored on a user or a link. In the browser, `canEditDocument` allows editing for `Owner` and `Edit` only. The share button only appears for `Owner`.

**Share link format:** `${FE_URI}/file/<fileId>?shared=<token>`. An empty `?shared=` counts as no token.

---

## How access is decided (`file-access.ts` → `resolveFileAccess`)

One function decides the caller's role, so the rules can't drift apart:

- **HTTP routes** declare the role they need with `@RequireFileRole(role, { from, allowShareLink })`. `FileAccessGuard` reads the file id from `from` (default: the `:id` param; e.g. `{ from: { in: 'body', key: 'fileId' } }`), loads the file, resolves the role, and refuses with **404 `File id not found`** or **403 `You have no permission`** / **403 `Shared not found`** before the handler runs. A `?shared=<token>` query is honoured **only on routes declared with `allowShareLink`**, which today is just `GET /pdf-files/:id` (opening a file by link). Everywhere else a token is ignored, so a link can't be used to read annotations or add Recent entries without opening the file first. The handler gets the loaded file and role through `@CurrentFile()`, so services never re-check.
- **Roles a route can require** (`FileRole`): `read` (any access, including Guest), `edit` (Owner or Edit), `owner`.
- **The collaboration socket** calls the same `resolveFileAccess` on join.

| Route | Requires | File id from |
|---|---|---|
| `GET /pdf-files/:id` | `read`, share links allowed | `:id` |
| `PATCH /pdf-files/public` | `owner` | body `fileId` |
| `POST /pdf-files/add-user-permission` | `owner` | body `fileId` |
| `POST /pdf-files/add-link-permission` | `owner` | body `fileId` |
| `DELETE /pdf-files/delete-user-permission` | `owner` | body `fileId` |
| `DELETE /pdf-files/delete-link-permission` | `owner` | body `fileId` |
| `PATCH /pdf-files/:id` (rename) | `owner` | `:id` |
| `DELETE /pdf-files/:id` (delete) | `owner` | `:id` |
| `GET /annotations/:id` | `read`, share links allowed | `:id` |
| `PUT /annotations/:id/batch` | `edit`, share links allowed | `:id` |
| `POST /annotations/:id/resources` | `edit`, share links allowed | `:id` |
| `GET /annotations/:id/resources/:hash` | `read`, share links allowed | `:id` |
| `POST /user/search-user` | `owner` | body `fileId` |
| `POST /recent-document` | `read` | body `fileId` |

The decision itself:

1. The **owner** is always `Owner`, whether or not the file is public and whatever link they use. IDs are compared with `sameId`, which compares the string forms. Before, `ObjectId === string` meant the owner check never passed.
2. Everyone else needs the file to be **public**. Making a file private removes all sharing.
3. A **signed-in** user gets the **higher** of their stored role and the link's role. A link can raise a role but never lowers it.
4. A **signed-out** visitor with a valid link is a read-only `Guest`.
5. An **invalid token** only causes an error when the caller has no access of their own.

---

## Share roles

### Where you pick a role (`components/ShareDialog`)

The share dialog (spec 6.6 in [design/viewer-redesign-spec.md](./design/viewer-redesign-spec.md)) gives a role in three places, and every change is saved at once (there is no Save button):

1. **When inviting:** people picked in the search become chips; the role select next to them (**Can view** by default, or **Can edit**) applies to all of them, and **Invite** sends one `add-user-permission` per person (C10). People the server refuses (C8, C9) stay as chips and the server's message shows in a toast.
2. **Per invited person:** a role pill opens a menu with **Can edit**, **Can view** and **Remove access**. A role change is sent straight away (C5) and reverts with a toast if it fails. *Remove access* takes the row away and shows an Undo toast for 5 s; the `Remove` request (C6) is sent only when the toast closes without Undo.
3. **Per link:** the link card's **Viewer** / **Editor** toggle picks which link is shown and copied. Whoever opens one gets that role (A10–A12). A signed-out visitor always gets `Guest` (A9).

There is **no Owner option** and no way to hand over ownership. `Owner` only comes from `ownerId`, and only the owner can share.

### When the role options appear

| # | Case | What the dialog shows |
|---|---|---|
| R1 | Caller isn't `Owner` | The share button is hidden, so there are no role options at all |
| R2 | General access is **Restricted** (private) | The file card, the owner row with a dashed hint ("Choose “Anyone with the link” below to invite people.") and the two access cards. Choosing **Restricted** first asks "Restrict access?" and says how many people lose access (B4) |
| R3 | **Anyone with the link**, no links yet | Invite panel and the people list with role pills. The link card is hidden |
| R4 | **Anyone with the link**, links exist | Everything: invite panel, role pills, the link card |
| R5 | Search | Up to 8 results, debounced 300 ms, with a spinner; people who already have access are disabled with "Has access"; the owner is never listed (C4) |
| R6 | Save with changes | One `add-user-permission` request **per changed user only** (new users and changed roles), in parallel. If one fails, you see the error toast, while the rest stay saved |

### What each role can do

| Action | Owner | Edit | View | Guest (link, signed out) | Signed in, not shared |
|---|---|---|---|---|---|
| Open the file while it's private | ✅ | ❌ | ❌ | ❌ | ❌ |
| Open the file while it's public | ✅ | ✅ | ✅ | ✅ by link | Only by link, and then they get that link's role |
| Edit annotations in the viewer | ✅ | ✅ | ❌ read-only | ❌ read-only | — |
| Save annotations through the API | ✅ | ✅ | ❌ 403 (F3) | ❌ 401 | ❌ 403 (F3) |
| Read annotations through the API | ✅ | ✅ | ✅ | ❌ 401 | ❌ 403 (F2) |
| Receive live annotation changes (socket) | ✅ | ✅ | ✅ | ✅ | ❌ (G3) |
| Push live annotation changes (socket) | ✅ | ✅ | ❌ | ❌ | ❌ |
| Download | ✅ | ✅ | ✅ | ✅ | — |
| Rename or delete the file | ✅ | ❌ | ❌ | ❌ | ❌ |
| Remove it from their own Recent list | — (not offered) | ✅ | ✅ | — | — |
| See the share button and change roles | ✅ | ❌ | ❌ | ❌ | ❌ |
| Make the file public or private | ✅ | ❌ | ❌ | ❌ | ❌ |
| Create or get a share link through the API | ✅ | ❌ (D2) | ❌ | ❌ | ❌ |
| Search users to invite | ✅ | ❌ (G2) | ❌ | ❌ | ❌ |
| Invite or remove users | ✅ | ❌ | ❌ | ❌ | ❌ |

### How a role changes

| # | Case | Result |
|---|---|---|
| R7 | Owner changes a user's role in the dropdown and saves | Stored role is overwritten (C5). The user sees it on their next load, because nothing is pushed live |
| R8 | A user opens a link with a higher role | Their stored role is **raised** to the link's (A11). A lower link leaves it unchanged |
| R9 | Owner turns the file private | Every role is wiped (B4) |
| R10 | A role value other than Edit/View | Rejected: the DTOs only accept `Edit`/`View` (and `Remove` as a command). The browser treats any unknown value as **read-only** |

---

## A. Opening a document (`GET /pdf-files/:id?shared=<token>`, `@Public`)

```
/file/:id?shared=… ─▶ usePdfDocument ─▶ GET /pdf-files/:id ─▶ PdfFilesService.getPdf ─▶ resolveFileAccess
      ─▶ { file, owner, annotations, access, url } ─▶ fetch S3 presigned URL ─▶ IndexedDB cache ─▶ PDF engine (readOnly = !canEdit)
```

The route is `@Public`, so `JwtAuthGuard` lets the request through **even if the JWT is missing, expired or invalid**. In those cases `req.user` is `undefined` and the caller is treated as signed out, with no error.

On the frontend, the error message `File id not found` shows the **NotFound** page. **Any other error** shows the **NoPermission** page and deletes the file's IndexedDB cache.

### Checks on the server (run in this order)

| # | Case | Backend reply | What the user sees |
|---|---|---|---|
| A1 | `:id` isn't a valid ObjectId | 404 `File id not found` | NotFound page |
| A2 | No file with that id | 404 `File id not found` | NotFound page |
| A3 | File is **private**, caller isn't the owner | 403 `You have no permission` | NoPermission page |
| A4 | File is public, caller has no stored role and no valid token | 403 `You have no permission` (or `Shared not found` if a bad token was given) | NoPermission page |
| A5 | Annotation document missing for the file | 400 `Annotation not found` | NoPermission page |
| A6 | S3 presigned URL couldn't be created (and none cached in Redis) | 400 `File could not be loaded` | NoPermission page |

### With a share token (`?shared=<token>`, file public)

| # | Case | Result |
|---|---|---|
| A7 | Token doesn't match any link, caller has a stored role | The bad token is ignored. Opens with their own role |
| A8 | Token doesn't match any link, caller has no role | 403 `Shared not found`, so NoPermission page |
| A9 | Valid token, **signed out** | `access: 'Guest'`, so the document is **read-only even with an Edit link**. Nothing is recorded. Works whether or not `sharedWith` is empty |
| A10 | Valid token, **signed in**, not yet in `sharedWith` | The user is **added** to `sharedWith` with the link's role, the file is added to their Recent list, and `access` = the link's role. They keep that access later **without** the link (A13/A14) |
| A11 | Valid token, signed in, already in `sharedWith` | They get the **higher** of the two roles, and it's stored. An Edit user opening a View link stays Edit. A View user opening an Edit link becomes Edit |
| A12 | Valid token, signed in as the **owner** | `Owner`. Nothing is stored |

### Without a token

| # | Case | Result |
|---|---|---|
| A13 | Signed in, in `sharedWith` as `Edit` | Opens editable. Recent list updated |
| A14 | Signed in, in `sharedWith` as `View` | Opens read-only (read-only engine, no autosave). Recent list updated |
| A15 | Owner | Opens as `Owner`, public or private. Recent list updated |

---

## B. Making a file public or private (`PATCH /pdf-files/public`)

Triggered by the General access cards in `ShareDialog` (turning it off asks first).

| # | Case | Result |
|---|---|---|
| B1 | `fileId` not a Mongo id or doesn't exist | 404 `File id not found` (guard) |
| B2 | `isPublic` not a boolean | 400 (DTO validation) |
| B3 | Caller isn't the owner | 403 `You have no permission`. The toggle flips back |
| B4 | Owner turns it **off** | `sharedLink` **and** `sharedWith` are both cleared, those users' Recent entries are removed, and the cached download URL is dropped (G4). Every invited user loses access, and turning it back on doesn't bring them back |
| B5 | Owner turns it **on** | An Edit link and a View link are created **if they don't exist yet**. Turning it on again reuses them, so links no longer pile up |

---

## C. Inviting a user (`POST /pdf-files/add-user-permission`)

`ShareDialog` finds users with `POST /user/search-user`; **Invite**, each role change and each removal send their request at once (a removal when its Undo toast closes).

| # | Case | Result |
|---|---|---|
| C1 | `userId` not a Mongo id, or `access` not `Edit`/`View`/`Remove` | 400 (DTO validation) |
| C2 | `fileId` malformed or no such file | 404 `File id not found` (guard) |
| C3 | Caller isn't the owner | 403 `You have no permission` (guard) |
| C4 | Target is the owner | 400 `The owner already has full access` |
| C5 | Existing user, `Edit`/`View` | Role updated. No email is sent |
| C6 | Existing user, `Remove` | Removed from `sharedWith` and from their Recent list. The cached download URL is dropped (G4) |
| C7 | User not shared yet, `Remove` | Nothing changes. Returns the file |
| C8 | New user, file is **private** | 400 `Make the file public before sharing it` |
| C9 | New user who doesn't exist | 400 `User not found` |
| C10 | New user, `Edit`/`View`, file public | Added to `sharedWith`, file added to their Recent list, `send_invitation` email sent |

---

## D. Getting or creating a share link (`POST /pdf-files/add-link-permission`)

| # | Case | Result |
|---|---|---|
| D1 | File doesn't exist (404, guard), or `access` not `Edit`/`View` (400, DTO) | Refused |
| D2 | Caller isn't the owner (Edit users included) | 403 `You have no permission` (guard) |
| D3 | File is private | 400 `Make the file public before sharing it` |
| D4 | Owner, file public | Returns the existing link for that role, or creates one |

---

## E. Removing access (`DELETE /pdf-files/delete-user-permission`, `DELETE /pdf-files/delete-link-permission`)

Owner only. The frontend removes people through C6, but both endpoints work.

| # | Case | Result |
|---|---|---|
| E1 | Caller isn't the owner | 403 `You have no permission` (guard) |
| E2 | User or link not found | 400 `User not found` / `Link not found` |
| E3 | Removing a user (at any index, including the first) | That exact user is removed, along with their Recent entry. The cached download URL is dropped (G4) |
| E4 | Removing a link | That exact link is removed. Users who already joined through it **keep** their stored role, because the link a user joined through isn't recorded. Remove them with C6/E3, or turn the file private |

---

## F. Annotations (`/annotations`)

These endpoints are public routes: `FileAccessGuard` checks the caller's role from the JWT (if any) and the `?shared=` link token. The rows themselves are described in [viewer-and-annotations.md](./viewer-and-annotations.md), section E.

| # | Case | Result |
|---|---|---|
| F1 | Signed out | Follows the share link like `GET /pdf-files/:id`: a link with Edit may save, a Guest (View link) gets 403 |
| F2 | `GET /annotations/:id` and resources | Any role on the file. Otherwise 403 `You have no permission`. A resource is served only if one of the file's rows names its hash |
| F3 | `PUT /annotations/:id/batch`, `POST …/resources` | `Owner` or `Edit` only. `View` users, Guests and users without access get 403 `You have no permission` |
| F4 | Deleting a file | Deletes its annotation rows (the stored images are shared by hash and kept) |
| F5 | Malformed or unknown file id | 404 `File id not found` |

---

## G. Live collaboration and related edge cases

| # | Case | Result |
|---|---|---|
| G1 | `POST /recent-document` | Guarded with `read` (no token), so it follows section A |
| G2 | `POST /user/search-user` | Owner of the file only. Otherwise 403 `You have no permission` |
| G3 | Live collaboration (socket.io, `common/gateway/gateway.module.ts`) | The client sends its JWT in the handshake (`auth.token`) and `{ pdfId, shared }` on `joinPdfRoom`. The server checks the role with the same rules as section A and refuses the join if there's none. Clients only listen: changes are saved over HTTP (`PUT /annotations/:id/batch`, Owner/Edit, `allowShareLink`) and the server then sends `annotations:changed` to the room, so the socket needs no write checks |
| G4 | Presigned download URL | Valid for **10 min** (`PRESIGNED_URL_TTL_SECONDS`) and cached in Redis under the `fileId` for 9 min, so a cached URL is never about to expire. Revoking access (B4, C6, E3) drops the cache, so later requests get a new URL. A URL someone already copied keeps working until it expires, at most 10 min |
| G5 | Revoking access while someone has the file open | Their next save returns 403 and autosave stops ("You no longer have edit access"). The page itself isn't closed, they keep receiving saved changes until they reload, and the PDF bytes stay cached in their IndexedDB until their next load fails |

---

## Known limitations

| # | Limitation | Where |
|---|---|---|
| 1 | Removing a link doesn't remove users who joined through it (E4) | `removeLinkPermission` |
| 2 | A download URL someone already copied stays valid for up to 10 min after access is removed (G4) | `getPdf` |
| 3 | Revoked users keep the open page until they reload. Their saves get 403 and their live edits stop within 5 s, but the viewer doesn't switch to read-only on its own (G5) | `gateway.module.ts` |
| 4 | A Guest with the editor link is read-only, because saving needs an account | By design |
