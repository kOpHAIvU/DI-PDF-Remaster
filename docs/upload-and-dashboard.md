# Upload and Dashboard Scenarios

This document covers the Dashboard (`/`): the Recent documents list and every way to upload a PDF, with each result, as the code behaves today.

**Source files**

| Area | Files |
|---|---|
| Backend | `di_pdf_backend/src/module/pdf-files/pdf-files.controller.ts` (`upload`), `pdf-files.service.ts` (`uploadPdf`), `dto/create-pdf-file.dto.ts`, `aws/aws.service.ts`, `module/recent-document/*`, `module/user/schemas/user.schema.ts` (`usedStorage`) |
| Frontend | `di_pdf_viewer/src/views/DashBoard` (`index.tsx`, `components/DocumentTable.tsx`, `hooks/usePdfUpload.ts`, `hooks/useGoogleDrivePicker.ts`, `hooks/useRecentDocuments.ts`), `components/DocsEmpty`, `components/GuestDashboard`, `components/Popup/Upload*`, `services/pdfService.ts`, `services/documentService.ts`, `utils/file.ts`, `hooks/useInfiniteScroll.ts` |

**Limits**

| Limit | Value | Enforced by |
|---|---|---|
| File type | `application/pdf` only | Browser only (`isValidUploadFile`). The file input also filters `.pdf` |
| File size | 20 MB (`MAX_UPLOAD_SIZE`) | Browser only. The Multer limit in the controller is commented out |
| Storage per user | 1 GB (`1000000000` bytes, `usedStorage`) | Server, using the `fileSize` **the client sends** |
| Password-protected PDFs | Refused | Browser only (pdf.js `PasswordException`) |

---

## A. Dashboard states

| # | Case | What the user sees |
|---|---|---|
| A1 | Signed out | `GuestDashboard`: a prompt to sign in. No list, no upload |
| A2 | Signed in, no documents | `DocsEmpty` with **Upload from local** and **Upload from Google Drive** buttons |
| A3 | Signed in, has documents | Title, a **total** badge, the **Upload** menu (Local file / Google Drive) and the Recent documents table |

### Recent documents table (`GET /recent-document?page&limit&isDesc`)

A file appears in your Recent list when you upload it, open it, are invited to it (file-roles C10) or join it through a share link (file-roles A10).

| # | Case | Result |
|---|---|---|
| A4 | First load | 10 rows (`PAGE_SIZE`), newest first. Columns: file name, owner (hidden on small screens, shows "(you)" for your own files) and last opened/updated date |
| A5 | Scroll to the bottom | `useInfiniteScroll` loads the next page and appends it while `page < totalPages` |
| A6 | Click the date header | Toggles newest/oldest first and reloads from page 1 |
| A7 | Click a row | Opens `/file/<id>` |
| A8 | Dashboard → viewer → back within 30 s | The list is served from the in-memory request cache (`TTL.SHORT`) instead of refetching |
| A9 | Load fails | Rows stay as they were. The error only goes to `console.error` |

The server sorts in memory after loading **all** of the user's Recent entries and parsing their `vi-VN` date strings, then slices the page. Each row then costs two more queries (file and owner).

---

## B. Uploading

Three entry points all go through `usePdfUpload.upload(file)`:

1. **Local file**: the Upload menu or the empty-state button opens a hidden `<input type="file" accept=".pdf">`. Picking the same file twice works (the input is reset).
2. **Drag and drop**: dropping a file anywhere on the Dashboard. A "Drop to upload" overlay shows while dragging. Only the first file is used.
3. **Google Drive**: see section C.

```
file ─▶ isValidUploadFile ─▶ isPasswordProtectedPdf ─▶ POST /pdf-files/upload (multipart: file, fileName, fileSize, type)
     ─▶ quota check ─▶ S3 put (pdfs/<timestamp>-<name>) ─▶ PdfFile + RecentDocument + Annotation created
     ─▶ success toast (1 s) ─▶ Recent list reloaded from page 1
```

| # | Case | Result |
|---|---|---|
| B1 | Not a PDF, or larger than 20 MB | Warning toast `dashboard.errors.invalidFile` (2 s). No request |
| B2 | Password-protected PDF | Warning toast `dashboard.errors.passwordProtected`. No request |
| B3 | Signed out (API called directly) | 401 from `JwtAuthGuard` |
| B4 | `usedStorage + fileSize` > 1 GB | 400 `Out of memory!`, warning toast `dashboard.errors.outOfStorage` |
| B5 | Any other server or network error | The progress popup closes. **No message**, only `console.error` |
| B6 | Success | Quota increased, file stored in S3, a `PdfFile` (private, `type` = `DEFAULT` unless sent), a Recent entry and an annotation document are created. Success toast, then the list reloads |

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
| C6 | Downloaded | Same checks and results as B1–B6 |

---

## Known issues

| # | Issue | Where | Scenarios |
|---|---|---|---|
| 1 | Type and size are only checked in the browser. The API accepts any file of any size | `pdf-files.controller.ts` (Multer `limits`/`fileFilter` commented out) | B1 |
| 2 | The quota trusts the client's `fileSize` instead of `file.size` from Multer, so the quota can be bypassed or broken with a fake value | `pdf-files.service.ts` → `uploadPdf` | B4 |
| 3 | The quota is increased **before** the S3 upload. If S3 or the database fails, the storage stays counted | `uploadPdf` | B5 |
| 4 | Every new file's annotation document starts with a hard-coded XFDF containing six link annotations to `daa.uit.edu.vn` (leftover test data) | `uploadPdf`, `annotations.service.ts` | B6 |
| 5 | There is no way to delete or rename a file, or remove it from Recent. `GET/PATCH/DELETE /recent-document/:id` are scaffold stubs that return placeholder strings | `recent-document.service.ts` | — |
| 6 | Used storage is never shown to the user, and deleting files (if it existed) wouldn't give it back | — | — |
| 7 | Generic upload errors show no message | `usePdfUpload.ts` | B5 |
| 8 | The Drive access token is read from the previous `authResponse`, so the very first pick after loading the page may fail with `driveTokenMissing` until the picker is opened again (not yet verified in a browser) | `useGoogleDrivePicker.ts` | C3 |
| 9 | Recent sorting loads every entry and parses a localized date string. Dates are stored as `vi-VN` strings, not `Date` | `recent-document.service.ts` → `findAll` | A4 |
| 10 | `uploadPdf` logs the whole file buffer with `console.log` | `uploadPdf` | B6 |
