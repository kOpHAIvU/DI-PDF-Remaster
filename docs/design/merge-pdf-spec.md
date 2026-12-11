# Merge PDF (spec)

| | |
|---|---|
| **Status** | Implemented, 2026-12-10 (phase 1) on `feat/annotation-review-merge`. The dialog shows page counts for files from the computer only; for stored files the server reports them with a range error |
| **Builds on** | [../upload-and-dashboard.md](../upload-and-dashboard.md) (limits, upload, storage), [../recent-documents-redesign.md](../recent-documents-redesign.md) (R13–R14 multi-select), [../file-roles-scenarios.md](../file-roles-scenarios.md) |
| **Wireframe** | "Merge PDF" page of the annotation tools design canvas |

## 1. Goal

Signed-in users combine two or more PDFs into one new file, without leaving the app: pick the files, put them in
order, optionally keep only some pages of each, name the result, and open it. The source files are never changed.

**User stories**

- I select a contract and its two appendices on the dashboard and merge them into one file to send.
- I merge a file from my documents with a scan on my computer, without uploading the scan as its own file first.
- I keep only pages 1–3 of a long report and append them to a cover letter.

**Not in this version:** splitting, deleting or rotating pages inside a file, merging from Google Drive (phase 2),
keeping annotations (phase 2, section 7), merging in the viewer.

## 2. What exists today

- `POST /pdf-files/upload` checks the type (`%PDF-` signature), the size (1 MB, `MAX_UPLOAD_SIZE_BYTES`) and reserves
  storage atomically (5 MB per user, `STORAGE_LIMIT_BYTES`, `usedStorage`), with a rollback if a later step fails.
- The dashboard selects several files (R13) and has bulk actions (R14: Delete, Remove from list).
- `pdf-lib` is already a backend dependency; nothing uses it yet.
- Annotations are separate rows (`annotations` collection), not written into the PDF bytes, so a merge of the stored
  bytes carries no annotations.

## 3. Rules

| Rule | Value | Why |
|---|---|---|
| Files per merge | 2 to 10 (`MERGE_MAX_FILES`) | Keeps one request small and the dialog readable |
| Which files | Any file the user can open: Owner, Edit or View, by invite or share link. Not as a guest (must sign in) | Viewers can already download the file, so merging gives them nothing new |
| Files from the computer | PDF, at most 1 MB each (same as upload). Sent with the merge request; **not** stored on their own | The user asked for one file, not four |
| Pages per input | All pages, or a range like `1-3, 5, 8-` (1-based, in order, no repeats) | Covers "keep only some pages" without a page editor |
| Total pages | At most 500 (`MERGE_MAX_PAGES`) | Bounds memory and time on the server |
| Result size | Must fit in the user's free storage; counted in `usedStorage` like an upload. No separate 1 MB cap (two 1 MB files must be able to merge) | Storage is the real limit |
| Password-protected or damaged inputs | Refused, naming the file | `pdf-lib` cannot copy encrypted pages |
| Owner of the result | The user who merged. Private, like a new upload. Not shared with the sources' collaborators | Sharing stays a deliberate step |
| Name | Default "Merged – {first file name}.pdf", editable, same rules as rename | — |
| Annotations | Not copied in this version; the dialog says so | Rows reference their own file's pages (section 7) |

## 4. Backend (`di_pdf_backend/src/module/pdf-files`)

**`POST /pdf-files/merge`** (`@UseGuards(JwtAuthGuard)`, multipart):

| Field | Content |
|---|---|
| `plan` | JSON: `{ name, parts: [{ source: 'file', fileId, shared?, pages? } \| { source: 'upload', index, pages? }] }` in output order. `shared` is the share-link token when the file was opened through a link |
| `files` | The computer files, referenced by `index` |

Steps in `PdfFilesService.mergePdfs`:

1. Validate the plan (2–10 parts, each `pages` parses, `index` points to an uploaded file). Uploads go through the
   same Multer options as `upload` (MIME, `%PDF-`, 1 MB).
2. For each `fileId`, resolve access with `resolveFileAccess` (any role but none). Read the bytes from S3.
3. `PDFDocument.load` each input (refuse `EncryptedPDFError` and parse failures), check the page ranges against the
   page count, and copy the pages with `copyPages` into a new document. Total pages ≤ `MERGE_MAX_PAGES`.
4. `save()` the result, then the same path as `uploadPdf`: reserve storage atomically, store in S3, create the
   `PdfFile` and the Recent row, roll back on failure. Returns the new file like `upload`.
5. The client renders and uploads the first-page preview afterwards with the existing `setThumbnail` route.

Errors carry the failing part's position so the dialog can mark that row:

| Status | Message | Shown as |
|---|---|---|
| 400 | `Invalid page range` + `{ part }` | Under the row: "Pages 9–12 don't exist. This file has 8 pages." |
| 403 / 404 | `You have no permission` / `File id not found` + `{ part }` | Under the row: "You no longer have access to this file." |
| 413 | `File too large` (an upload) | Under the row: "This file is over 1 MB." |
| 413 | `Out of memory!` (`OUT_OF_STORAGE`) | Alert in the dialog: "This merge needs 2.1 MB but you have 1.4 MB left." |
| 422 | `Password-protected PDF` / `Damaged PDF` + `{ part }` | Under the row: "This file is password-protected." / "This file can't be read." |

New constants in `pdf-files.constants.ts`: `MERGE_MAX_FILES`, `MERGE_MAX_PAGES`, the messages above. Time limit:
the request is synchronous; ten 1 MB files merge in well under the 30 s proxy timeout.

## 5. Frontend

### 5.1 Entry points

- **Dashboard selection toolbar** (R14): with 2–10 files selected, **Merge N files** (outline, `faObjectGroup`)
  sits before Delete. More than 10 selected: the button is disabled with the tooltip "Merge up to 10 files at once".
  It opens the dialog with those files in the order they appear.
- **Dashboard Upload menu**: a third item, **Merge PDFs…**, opens the dialog empty.
- Signed-out guests see neither.

### 5.2 Merge dialog (`views/DashBoard/components/MergeDialog.tsx`, dsys `Dialog`, 640 px; `Drawer` on phones)

From top to bottom:

1. **Title** "Merge PDFs" and the line "Files are combined top to bottom. The originals don't change."
2. **File list** (`role="list"`). Each row:
   - order number, a first-page preview (40 × 52, the stored thumbnail or rendered from the local file),
   - name (14/500) and "12 pages · 840 KB" (12, muted),
   - **Pages**: a `Select` "All pages" / "Custom range…"; Custom shows an `Input` ("e.g. 1-3, 5") checked on blur,
     with the error under it,
   - **Move up** / **Move down** icon buttons (also drag by the handle; keyboard users use the buttons),
   - **Remove** icon button.
   Rows from the computer carry a "From your computer" note instead of a size from storage.
3. **Add files**: an outline button with a menu: **From your documents** (a picker `Dialog` with search over the
   Recent list, checkboxes, "Add N files") and **From your computer** (file input, `.pdf`, several at once).
4. **Name**: `Input` "File name", default "Merged – {first file}.pdf".
5. **Summary** (12, muted, `aria-live="polite"`): "3 files · 27 pages · about 2.1 MB · 2.9 MB of storage left". The
   size is the sum of the inputs (an estimate; the server measures the real one).
6. **Note** (12, muted): "Annotations aren't included. Download a file from the viewer first if you need them written in."
7. **Footer**: **Cancel** (ghost) and **Merge** (primary, the only primary), disabled with fewer than 2 files or with
   a row error. While merging: "Merging…" with a spinner, rows locked, Cancel still closes the dialog (the request is
   aborted).

**After a merge:** the dialog closes, the selection ends, the Recent list reloads, and the viewer opens the new file.
A toast "Merged 3 files into Merged – Supply contract v3.pdf" stays on the dashboard for when the user comes back.

**Errors:** row errors as in section 4, focus moves to the first one; a storage error shows a destructive `Alert`
above the footer with a link "Manage files" that closes the dialog; network errors show "Couldn't merge the files.
Check your connection and try again." with Merge enabled again.

### 5.3 Accessibility

- Reorder by keyboard with the Move buttons; after a move, focus stays on the moved row's button and a live region says
  "Appendix A moved to position 2 of 3".
- Each icon button has a name that includes the file ("Remove Appendix A").
- The page-range input has a label "Pages of Appendix A" and `aria-invalid` + `aria-describedby` for its error.
- The dialog traps focus; Escape cancels (and aborts a running merge).

### 5.4 i18n (namespace `merge`)

`title`, `description`, `addFiles`, `fromDocuments`, `fromComputer`, `pages`, `allPages`, `customRange`,
`rangePlaceholder`, `moveUp`, `moveDown`, `remove`, `moved`, `name`, `summary` (with counts and sizes),
`annotationsNote`, `merge`, `merging`, `merged`, `errors.{range,access,tooLarge,storage,locked,damaged,network}`,
`toolbar.merge_one/other`, `toolbar.tooMany`, `uploadMenu.merge`. Vietnamese strings run longer: the row layout wraps
the Pages control under the name below 560 px.

## 6. Tests

| Layer | Tests |
|---|---|
| Backend | Page-range parser (valid, out of range, repeats, open end); merge of owned, shared (View) and uploaded parts in order; refusal for no access, encrypted, damaged, over 10 files, over 500 pages; storage reserved once and rolled back on S3 failure; result owned by the caller and private |
| Frontend | Toolbar button states (0–1, 2–10, 11 selected); dialog reorder by buttons with the live message; custom range validation; Merge disabled states; row error mapping from the API; success opens the viewer |
| Manual | 10 files of 1 MB; a scanned PDF; a password-protected PDF; a Vietnamese file name; phone drawer |

## 7. Phase 2

- **Keep annotations:** copy each source's annotation rows to the new file with `page` shifted by the pages before
  it and dropped for pages left out. Needs a check that EmbedPDF's stored row (`data`) does not hold its own page
  reference; if it does, the facade must rewrite it (`engine.retarget(row, page)`).
- **Google Drive** as a third "Add files" source, reusing `useGoogleDrivePicker`.
- **Merge from the viewer**: "Merge with other files…" in the header menu, starting with the open file.
- A page thumbnails editor (reorder, delete, rotate single pages).

## 8. Acceptance checklist

- [ ] 2–10 files from the dashboard selection or the Upload menu merge into one new private file that opens in the viewer.
- [ ] Order, page ranges and the name are applied; the originals are unchanged.
- [ ] Files from the computer are merged but not stored on their own.
- [ ] Storage is checked and counted once; a failure rolls everything back.
- [ ] Every error names the file it concerns, next to it.
- [ ] Reorder, remove and ranges work by keyboard; screen readers hear moves and errors.
- [ ] English and Vietnamese strings; light and dark; phone drawer.

## 9. Open questions

1. Is 10 files / 500 pages right, or should the limit follow storage alone?
2. Should a merge from files shared with View access be allowed? (This spec says yes: those users can already download.)
3. Annotations: is "not included" acceptable for the first version, or is phase 2's copy a must?
