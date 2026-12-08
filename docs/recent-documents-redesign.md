# Recent documents redesign (implementation spec)

Status: **implemented** (all four steps of section 7). It replaces sections A4–A9 of
[upload-and-dashboard.md](./upload-and-dashboard.md). Choices made while building it are under
[Implementation notes](#implementation-notes).

Wireframe: the "Recent documents: grid + list" artboards of the Upload and Dashboard design canvas (Main, Loading,
Mobile).

## Summary

| | Today | After |
|---|---|---|
| Layout | Table only | **Grid of cards** (default) or **list**, switched with a `ToggleGroup` |
| Preview | None | First page of the PDF, as an image |
| Columns / fields | File name, Document Owner, Last Updated (date + time) | File name, **Your access**, **Sharing**, **Last opened**, **File size** |
| Owner | Own column, with avatar | Tooltip of the access badge ("Owned by Lan Nguyen"). Hidden for your own files |
| Sort | Last Updated, newest/oldest | Last opened, newest/oldest (same behaviour, new label) |
| Page size | 10 | 12 (fills 2, 3 and 4 column grids) |
| Loading | 5 skeleton rows | 8 skeleton cards (grid) or 5 skeleton rows (list) |

The Upload menu, storage bar, row actions (A14–A19), empty, guest and error states don't change.

---

## 1. Fields

| Field | Shown as | Source |
|---|---|---|
| File name | Card title / first column, truncated with the full name in `title` | `PdfFile.fileName` |
| Preview | Card image / 32×44 thumbnail in the list | `PdfFile.thumbnailPath` (new, section 3). Fallback: a file icon on `bg-muted` |
| Your access | `Badge` with icon: **Owner** (`faCrown`, default variant), **Can edit** (`faPen`, secondary), **Can view** (`faEye`, outline) | `resolveFileAccess(file, userId).access` |
| Sharing | **Private** (`faLock`), **Anyone with the link** (`faLink`), or up to 3 small avatars + "N people" | `isPublic`, `sharedLink`, `sharedWith` (section 2) |
| Last opened | Relative ("Opened 2 hours ago", "Opened yesterday", then a date) with the exact date and time in `title` | `RecentDocument.openedAt` (new) |
| File size | Decimal units, as the storage bar (`formatBytes`): `820 KB`, `1 MB` | `PdfFile.fileSize` |

**Sharing rules** (in this order):

1. `isPublic` and at least one `sharedLink` → **Anyone with the link**.
2. `isPublic` and `sharedWith` not empty → avatars + **N people** (`N` = `sharedWith.length`, the owner not counted).
3. Otherwise → **Private**.

Card layout (grid):

```
┌──────────────────────────┐
│        [preview]      ⋮ │  172 px, bg-muted, image object-contain, ⋮ = DocumentActionsMenu
├──────────────────────────┤
│ Q3 Financial Report.pdf  │  Text weight=medium, truncate
│ 820 KB · Opened 2h ago   │  Text muted xs
│ ◯◯◯ 3 people     [Owner] │  sharing (left), access badge (right)
└──────────────────────────┘
```

List row: `[thumb] name` · access badge · sharing · last opened (sortable header) · size · ⋮. Below `md`, the list
keeps name + ⋮ and moves "size · Opened …" and the access badge under the name.

Grid columns: `grid-cols-[repeat(auto-fill,minmax(220px,1fr))]`, 2 columns below `sm` with a 128 px preview.

The whole card is the link to `/file/<id>` (keyboard: `Enter`); the ⋮ menu stops propagation, as the row does today.

---

## 2. API: `GET /recent-document?page&limit&isDesc`

### Response

Replace `{ recent, pdf, user }` with an explicit item. **Only these fields are sent**:

```ts
interface RecentDocumentItem {
  fileId: string;
  fileName: string;
  fileSize: number;               // bytes
  openedAt: string;               // ISO 8601
  access: 'Owner' | 'Edit' | 'View';
  owner: { id: string; fullName: string; avatar: string | null };
  sharing: {
    kind: 'private' | 'people' | 'link';
    peopleCount: number;          // sharedWith.length
    people: { fullName: string; avatar: string | null }[]; // first 3, for the avatar stack
  };
  thumbnailUrl: string | null;    // presigned, same TTL as the download URL
}

interface RecentDocumentList {
  items: RecentDocumentItem[];
  totalRecords: number;
  totalPages: number;
}
```

> **Security fix included.** Today the endpoint returns the full `PdfFile` and owner `User` documents. Any user with
> the file in their list (including View users) receives the owner's password hash, `codeId`, reset-token hash and
> email, plus the file's `storagePath` and **share-link tokens**. The new response must be built field by field (a
> mapper in `recent-document.mapper.ts`), never by spreading a document. Ship this part first if the rest waits.

Put the interfaces in `recent-document.types.ts` and the mapper in its own file (no-inline-definitions rule).

### Query

- Store `openedAt: Date` on `RecentDocument` (new, indexed `{ userId: 1, openedAt: -1 }`). `create()` sets it to
  `new Date()`. Keep writing `date` until the frontend has shipped, then remove it.
- `findAll` sorts and paginates in MongoDB: `find({ userId }).sort({ openedAt: isDesc ? -1 : 1 }).skip().limit()`, then
  loads the page's files with one `$in` query and the owners and the first 3 shared users with one more. This removes
  Known issue 3 and the two queries per row.
- Rows are left out when the file no longer exists (as today) **or** the caller has no access any more
  (`resolveFileAccess(...).access` is `undefined`, e.g. the owner made the file private). The entry is kept, so the
  file comes back if it is shared again.
- `access` for a user who joined through a link comes from `sharedWith` (they were added there, file-roles A10), so no
  token is needed.

### Migration

One-off script `scripts/migrate-recent-opened-at.ts`: for every entry without `openedAt`, parse `date` with the
existing `parseCustomDate` (a `vi-VN` string in `Asia/Ho_Chi_Minh`, so add the `+07:00` offset) and save it. Until it
has run, `findAll` treats a missing `openedAt` as the oldest.

---

## 3. First-page previews

The backend can't render PDFs today, so the **browser** renders the preview, with `pdfjs-dist` (already a dependency).

| # | Case | Result |
|---|---|---|
| P1 | Upload (local, drag and drop, Google Drive) | After the existing checks, `usePdfUpload` renders page 1 at 480 px wide to a WebP (JPEG if WebP isn't supported), quality 0.8, and sends it as a second multipart field `thumbnail`. If rendering fails, the upload goes on without one |
| P2 | Server receives `thumbnail` | Accepted only if `image/webp` or `image/jpeg`, ≤ 100 KB and the bytes match the type. Otherwise ignored (the upload still succeeds). Stored at `thumbnails/<fileId>.<ext>` in S3, `PdfFile.thumbnailPath` set. **Not** counted in `usedStorage` |
| P3 | File with no preview (uploaded before this change, or P1/P2 failed) | Card shows the fallback icon. The first time an **Owner or Edit** user opens it in the viewer, the viewer renders page 1 the same way and sends `PUT /pdf-files/:id/thumbnail` (`FileRole.EDIT`) |
| P4 | Delete (A16) | The thumbnail object is deleted with the PDF; `rollbackUpload` (B8) deletes it too |
| P5 | Rename | No change |
| P6 | Image fails to load in the card | Fallback icon (`onError`) |

Previews show the page **without** annotations. Images use `alt=""` (the file name is already the card title) and
`loading="lazy"`.

---

## 4. Frontend

| File | Change |
|---|---|
| `services/types.ts` | `RecentDocument` gets `fileSize`, `openedAt`, `access`, `owner`, `sharing`, `thumbnailUrl`; drop `ownerName`, `avatar`, `date`, `time`. `RecentDocumentResponse` follows section 2 |
| `services/documentService.ts` | `toPage` maps the new response |
| `views/DashBoard/components/DocumentGrid.tsx` (new) | Grid + skeleton cards |
| `views/DashBoard/components/DocumentCard.tsx` (new) | One card (section 1) |
| `views/DashBoard/components/DocumentPreview.tsx` (new) | Image with fallback, used by the card and the list |
| `views/DashBoard/components/AccessBadge.tsx` (new) | Badge + owner tooltip |
| `views/DashBoard/components/SharingSummary.tsx` (new) | Private / link / avatar stack |
| `views/DashBoard/components/DocumentTable.tsx` | New columns (section 1). Owner column removed |
| `views/DashBoard/components/RecentToolbar.tsx` (new) | Sort button "Last opened ↓/↑" + grid/list `ToggleGroup` (`aria-label` from i18n) |
| `views/DashBoard/components/constants.ts` | `SKELETON_CARDS = 8`, `VIEW_STORAGE_KEY = 'dashboard.view'` |
| `views/DashBoard/hooks/useRecentDocuments.ts` | `PAGE_SIZE = 12` |
| `views/DashBoard/hooks/useDocumentView.ts` (new) | `'grid' \| 'list'`, default `grid`, remembered in `localStorage` (wrapped in try/catch) |
| `utils/date.ts` (new) | `formatRelative(date, lang)` with `Intl.RelativeTimeFormat` in the current i18n language |

Infinite scroll (A5), the request cache (A8), row actions and dialogs are reused unchanged.

### i18n (`translation-en.json` / `translation-vi.json`, under `dashboard`)

| Key | en | vi |
|---|---|---|
| `lastOpened` | Last opened | Mở gần đây |
| `openedAt` | Opened {{time}} | Đã mở {{time}} |
| `fileSize` | Size | Dung lượng |
| `yourAccess` | Your access | Quyền của bạn |
| `sharing` | Sharing | Chia sẻ |
| `access.owner` / `access.edit` / `access.view` | Owner / Can edit / Can view | Chủ sở hữu / Có thể chỉnh sửa / Chỉ xem |
| `ownedBy` | Owned by {{name}} | Chủ sở hữu: {{name}} |
| `share.private` | Private | Riêng tư |
| `share.link` | Anyone with the link | Bất kỳ ai có đường liên kết |
| `share.people_one` / `share.people_other` | {{count}} person / {{count}} people | {{count}} người |
| `view.label` / `view.grid` / `view.list` | View / Grid / List | Chế độ xem / Lưới / Danh sách |
| `sortBy` | Sort by {{field}} | Sắp xếp theo {{field}} |

Remove `documentOwner` and `lastUpdated` once nothing uses them.

---

## 5. Scenarios (replace A4–A9)

| # | Case | Result |
|---|---|---|
| R1 | First load | 12 items, last opened first, in the view the user last chose (grid the first time) |
| R2 | Switch view | Same items and scroll position, no refetch. Choice remembered on this browser |
| R3 | Scroll to the bottom | Next page appended (as A5) |
| R4 | Click "Last opened" | Toggles newest/oldest and reloads from page 1 (as A6) |
| R5 | Click a card or row | Opens `/file/<id>` (as A7) |
| R6 | Your own file | Badge **Owner**, no tooltip. ⋮: Open, Share, Rename, Delete |
| R7 | Shared with you | Badge **Can edit** / **Can view**, tooltip "Owned by …". ⋮: Open, Remove from list |
| R8 | Owner makes a file private | It disappears from other users' lists on their next load; comes back if shared again |
| R9 | Open a file | Its `openedAt` updates, so it moves to the top on the next load |
| R10 | No preview yet | Fallback icon (P3) |
| R11 | Load fails | As A9 |
| R12 | Phone (< 640 px) | 2-column grid with 128 px previews; list view puts size, last opened and access under the name |
| R13 | Select files | A checkbox on each card (on hover or focus, always on touch screens and while selecting) and in each list row; the list header selects every loaded file. While anything is selected, clicking a card or row toggles it instead of opening it, and Escape clears the selection |
| R14 | Bulk actions | The toolbar becomes "N selected" with **Delete N files** (your own files) and **Remove N from list** (files shared with you). Delete asks once, listing the files. Requests run in parallel; one toast reports all, some ("Deleted 2 of 3 files") or none. The selection ends and the list reloads after any change; sorting also clears it |

## 6. Tests

- Backend: mapper sends none of `password`, `codeId`, `gmail`, `storagePath`, `sharedLink[].token`; sorting by
  `openedAt` both ways; rows without access are left out; thumbnail type/size checks; thumbnail deleted on delete and
  rollback.
- Frontend: `AccessBadge`, `SharingSummary` (3 rules), view toggle persists, relative time in en and vi.

## 7. Order of work

1. Response mapper + security fix (section 2, without new fields if needed).
2. `openedAt` + migration + Mongo sort/pagination.
3. New fields in the response, frontend grid/list and i18n (fallback icon everywhere).
4. Thumbnails on upload, then the viewer backfill.

---

## Implementation notes

| Topic | What was built |
|---|---|
| Relative time | Relative up to 3 days ("Opened 3 days ago", as in the wireframe), then a short date ("Nov 28", with the year when it isn't this year). `utils/date.ts` → `formatRelative` |
| `openedAt` | Sent as `null` for an entry the migration hasn't reached yet; the row then shows no time. Run the migration with `npm run migrate:recent-opened-at` in `di_pdf_backend`: it also fixes the id types (next row) |
| Id types | `RecentDocument.fileId/userId` and `PdfFile.ownerId` are real ObjectId paths now. They were Mixed, so uploads stored string ids and opening a file stored ObjectIds, and the list only matched one kind. The migration converts old string ids and merges the duplicates this left (keeping the most recently opened) |
| `POST /recent-document` | Now one atomic upsert, like `updateRecent`, and both write `openedAt` and the legacy `date` |
| Access filter | `resolveFileAccess(file, userId)` with no token: a user who joined through a link is in `sharedWith`, so they keep their row |
| `totalRecords` | Counts the caller's entries, including rows hidden because the file is gone or no longer shared (as before) |
| P2 thumbnail on upload | Multer drops a preview whose MIME type isn't WebP/JPEG; the service checks size and magic bytes. The preview is stored after the PDF, file, Recent entry and annotation, and a failure there only skips it |
| P3 backfill | `PUT /pdf-files/:id/thumbnail` (multipart field `thumbnail`, `FileRole.EDIT`). A file that already has a preview keeps it and the call answers `{ thumbnail: false }`. The viewer only sends it when `GET /pdf-files/:id` has no `thumbnailPath` |
| Avatars | The sharing stack uses dsys `Avatar` with the first letter as the fallback; up to 3 (`SHARING_AVATARS`) |
| Sort control | Only in the toolbar, for both views. The list's "Last opened" header is plain text (it still reports the order with `aria-sort`), so there is one sort control, not two |
| Share from the Dashboard | Owners get **Share** in the ⋮ menu. It opens the viewer's share dialog (`PermissionBox`) with data from `GET /pdf-files/:id/sharing` (owner only: name, owner, visibility, people, links). Unlike `GET /pdf-files/:id`, it doesn't bump "Last opened" or sign a download URL. The list reloads when the dialog closes |
| Row menu surface | The ⋮ menu has an explicit white background (`bg-white`, the popover colour in dark mode) and a stronger shadow, so cards never show through it |
