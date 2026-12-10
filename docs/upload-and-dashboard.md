# Upload and Dashboard Scenarios

This document covers the Dashboard (`/`): the Recent documents list and every way to upload a PDF, with each result, as the code behaves today.

**Source files**

| Area | Files |
|---|---|
| Backend | `di_pdf_backend/src/module/pdf-files/pdf-files.controller.ts` (`upload`, `renameFile`, `deleteFile`), `module/recent-document/recent-document.service.ts` (`remove`), `pdf-upload.ts` (Multer options, PDF signature check), `pdf-files.constants.ts`, `pdf-files.service.ts` (`uploadPdf`, `rollbackUpload`), `dto/create-pdf-file.dto.ts`, `aws/aws.service.ts`, `module/recent-document/*`, `module/user/schemas/user.schema.ts` (`usedStorage`) |
| Frontend | `di_pdf_viewer/src/views/DashBoard` (`index.tsx`, `components/DocumentTable.tsx`, `components/DocumentActionsMenu.tsx`, `components/RenameFileDialog.tsx`, `hooks/useDocumentActions.ts`, `hooks/usePdfUpload.ts`, `hooks/useGoogleDrivePicker.ts`, `hooks/useRecentDocuments.ts`), `components/DocsEmpty`, `components/GuestDashboard`, `components/Popup/Upload*`, `services/pdfService.ts`, `services/documentService.ts`, `utils/file.ts`, `hooks/useInfiniteScroll.ts` |

**Limits**

| Limit | Value | Enforced by |
|---|---|---|
| File type | `application/pdf` only | Browser (`isValidUploadFile`, the file input filters `.pdf`) **and** server: Multer refuses other MIME types, and the bytes must start with `%PDF-` |
| File size | 1 MB = 1,000,000 bytes (`MAX_UPLOAD_SIZE` / `MAX_UPLOAD_SIZE_BYTES`) | Browser and server (Multer `limits.fileSize`, 413 above it) |
| Storage per user | 5 MB = 5,000,000 bytes (`STORAGE_LIMIT_BYTES`, `usedStorage`) | Server, using the size **it measured**. Reserved in one atomic update, so parallel uploads can't go over |
| Password-protected PDFs | Refused | Browser only (pdf.js `PasswordException`) |

---

## A. Dashboard states

| # | Case | What the user sees |
|---|---|---|
| A1 | Signed out | `GuestDashboard`: a prompt to sign in. No list, no upload |
| A2 | Signed in, no documents | `DocsEmpty` with **Upload from local** and **Upload from Google Drive** buttons |
| A3 | Signed in, has documents | Title, a **total** badge, the **storage bar**, the **Upload** menu (Local file / Google Drive) and the Recent documents table |

### Storage bar (`GET /user/storage` → `{ used, limit }`, `components/StorageUsage`)

| # | Case | Result |
|---|---|---|
| A10 | Dashboard opens | Shows "*used* of *limit* used" (decimal units, e.g. `1.2 MB of 5 MB used`) and a progress bar. Not cached |
| A11 | 90 % of the quota or more | Label and bar turn to the destructive colour |
| A12 | After a successful upload | Re-read together with the Recent list |
| A13 | Request fails | The bar isn't shown. Logged only |

### Recent documents table (`GET /recent-document?page&limit&isDesc`)

> **Redesigned.** The list is now a grid of cards with first-page previews or a list, with Your access, Sharing, Last opened and File size. Scenarios R1–R12 in [recent-documents-redesign.md](./recent-documents-redesign.md) replace A4–A9 below, which describe the old table.

A file appears in your Recent list when you upload it, open it, are invited to it (file-roles C10) or join it through a share link (file-roles A10).

| # | Case | Result |
|---|---|---|
| A4 | First load | 10 rows (`PAGE_SIZE`), newest first. Columns: file name, owner (hidden on small screens, shows "(you)" for your own files) and last opened/updated date |
| A5 | Scroll to the bottom | `useInfiniteScroll` loads the next page and appends it while `page < totalPages` |
| A6 | Click the date header | Toggles newest/oldest first and reloads from page 1 |
| A7 | Click a row | Opens `/file/<id>` |
| A8 | Dashboard → viewer → back within 30 s | The list is served from the in-memory request cache (`TTL.SHORT`) instead of refetching |
| A9 | Load fails | Rows stay as they were. The error only goes to `console.error` |

Rows whose file no longer exists are left out of the response.

### Row actions (the ⋮ menu at the end of each row)

| # | Who | Action | Result |
|---|---|---|---|
| A14 | Everyone | **Open** | Same as clicking the row |
| A15 | Owner | **Rename** | Dialog with the current name selected. `PATCH /pdf-files/:id { fileName }`: trimmed, 1–255 characters. An empty or unchanged name just closes the dialog. Toast `dashboard.rename.success`, then the list reloads. The new name shows for everyone with access |
| A16 | Owner | **Move to Trash** | No dialog: `DELETE /pdf-files/:id` moves the file to Trash and a toast offers **Undo** for 8 s. Nobody can open it any more; people who have it open are told it was moved to Trash by its owner. It still counts toward storage until it is deleted forever from Trash (or after 30 days), which removes the `PdfFile`, its annotations, every Recent entry and star, the cached download URL, the search document and the S3 object, and gives the storage back. See [find-and-organize-documents.md](./find-and-organize-documents.md) section 4 |
| A17 | Edit / View user | **Remove from list** | `DELETE /recent-document/:fileId` removes only the caller's own Recent entry. Their access is unchanged, and opening the file again (or a share link) brings it back |
| A18 | Not the owner calling rename/delete through the API | — | 403 `You have no permission` (guard) |
| A19 | Any action fails | — | Error toast (`dashboard.*.failed`). Dialogs stay open so the user can retry |

Owners aren't offered **Remove from list**: the Recent list is the only place their files are listed.

The server sorts in memory after loading **all** of the user's Recent entries and parsing their `vi-VN` date strings, then slices the page. Each row then costs two more queries (file and owner).

---

## B. Uploading

Three entry points all go through `usePdfUpload.upload(file)`:

1. **Local file**: the Upload menu or the empty-state button opens a hidden `<input type="file" accept=".pdf">`. Picking the same file twice works (the input is reset).
2. **Drag and drop**: dropping a file anywhere on the Dashboard. A "Drop to upload" overlay shows while dragging. Only the first file is used.
3. **Google Drive**: see section C.

```
file ─▶ isValidUploadFile ─▶ isPasswordProtectedPdf ─▶ POST /pdf-files/upload (multipart: file, fileName, type)
     ─▶ Multer type/size check ─▶ %PDF- check ─▶ reserve quota ─▶ S3 put (pdfs/<uuid>-<name>) ─▶ PdfFile + RecentDocument + Annotation created
     ─▶ success toast (1 s) ─▶ Recent list reloaded from page 1
```

| # | Case | Result |
|---|---|---|
| B1 | Not a PDF, or larger than 1 MB | Warning toast `dashboard.errors.invalidFile` (2 s). No request |
| B2 | Password-protected PDF | Warning toast `dashboard.errors.passwordProtected`. No request |
| B3 | Signed out (API called directly) | 401 from `JwtAuthGuard` |
| B4 | API called without a file | 400 `No file was uploaded` |
| B5 | API gets a non-PDF MIME type, or bytes that don't start with `%PDF-` | 400 `Only PDF files can be uploaded`, warning toast `dashboard.errors.invalidFile` |
| B6 | API gets more than 1 MB | 413 `File too large`, warning toast `dashboard.errors.invalidFile` |
| B7 | `usedStorage` + the file's real size > 5 MB | 400 `Out of memory!`, warning toast `dashboard.errors.outOfStorage`. Nothing is stored |
| B8 | S3 or the database fails after the quota was reserved | The quota is given back, and the S3 object, file, Recent entry and annotation document created so far are removed. Warning toast `dashboard.errors.uploadFailed` |
| B9 | Any other server or network error | Warning toast `dashboard.errors.uploadFailed` |
| B10 | Success | Quota increased by the real size, file stored in S3, a `PdfFile` (private, `type` = `DEFAULT` unless sent, `fileSize` = real size), a Recent entry and an **empty** annotation document are created. Success toast, then the list reloads |

While uploading, the `UploadProcess` popup is shown. `pdfService.upload` can report progress (it uses XHR), but the Dashboard doesn't pass a progress callback, so no percentage is displayed.

A new file is **private** with no share links. Sharing starts in the viewer (see [file-roles-scenarios.md](./file-roles-scenarios.md), section B).

---

## C. Importing from Google Drive (`useGoogleDrivePicker`)

Uses `react-google-drive-picker` with `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and `NEXT_PUBLIC_GOOGLE_API_KEY`. The picker shows the user's Drive (including shared drives) and lets them upload to Drive from inside the picker. The chosen file is downloaded in the browser from `drive/v3/files/<id>?alt=media` and then goes through section B like a local file.

| # | Case | Result |
|---|---|---|
| C1 | Picker closed without choosing | Nothing |
| C2 | Chosen file isn't a PDF | `dashboard.errors.invalidFile` |
| C3 | No Google access token available | `dashboard.errors.driveTokenMissing` |
| C4 | Drive download returns non-2xx | `dashboard.errors.invalidFile` |
| C5 | Network error during the download | `dashboard.errors.driveLoadFailed` |
| C6 | Downloaded | Same checks and results as B1–B10 |

---

## Known issues

| # | Issue | Where | Scenarios |
|---|---|---|---|
| 1 | ~~Deleting a file doesn't notify people who have it open~~. Fixed: moving a file to Trash sends `fileTrashed` to its room, and the viewer leaves with a message | `pdf-files.service.ts` → `trashFile` | A16 |
| 2 | The Drive access token is read from the previous `authResponse`, so the very first pick after loading the page may fail with `driveTokenMissing` until the picker is opened again (not yet verified in a browser) | `useGoogleDrivePicker.ts` | C3 |
| 3 | ~~Recent sorting loads every entry and parses a localized date string~~. Fixed: sorted and paginated in MongoDB by `openedAt` (recent-documents-redesign §2) | `recent-document.service.ts` → `findAll` | A4 |
| 4 | Password-protected PDFs are only refused in the browser | `usePdfUpload.ts` | B2 |
| 5 | ~~The Recent list response spreads whole documents (owner's password hash, `codeId`, reset-token hash, email; the file's `storagePath` and share-link tokens)~~. Fixed: built field by field in `recent-document.mapper.ts` | `recent-document.service.ts` → `findAll` | A4 |
