# Viewer and Annotation Scenarios

This document covers the PDF viewer page (`/file/<id>`): loading, navigation, zoom, download, the annotation tools and how annotations are saved, as the code behaves today. Who may open, edit or share a file is covered in [file-roles-scenarios.md](./file-roles-scenarios.md). Live sync between users is covered in [collaboration-and-caching.md](./collaboration-and-caching.md). The agreed design for the planned changes (right-click menus, anchored style editor, save status) is [design/viewer-redesign-spec.md](./design/viewer-redesign-spec.md).

**Source files**

| Area | Files |
|---|---|
| Backend | `di_pdf_backend/src/module/annotations/*`, `module/pdf-files/pdf-files.service.ts` (`getPdf`) |
| Frontend | `di_pdf_viewer/src/views/PdfViewer` (`index.tsx`, `components/ViewerHeader.tsx`, `components/ViewerControls.tsx`, `components/AnnotationToolbar.tsx`, `hooks/useWebViewer.ts`, `hooks/usePdfDocument.ts`, `hooks/usePdfZoom.ts`, `hooks/usePageNavigation.ts`, `hooks/useAnnotationAutosave.ts`, `hooks/useViewerShortcuts.ts`, `components/SaveStatus.tsx`), `components/{AccountMenu,ShortcutsDialog}`, `components/DropDown/{Shape,Text}`, `components/Popup/{ShapePop,TextPop}`, `components/AnnotationControls`, `constants/annotationTools.ts`, `utils/annotationColor.ts` |

**Rendering:** Apryse WebViewer, served from `public/lib/webviewer` (copied from `node_modules` on install, not committed) with `NEXT_PUBLIC_LICENSE_KEY`. The built-in WebViewer header, popups, style panel, comment and link buttons are hidden. The app draws its own controls.

---

## A. Opening a file

```
/file/:id?shared=… ─▶ GET /pdf-files/:id ─▶ { file, owner, annotation, access, url }
     ─▶ IndexedDB has the PDF? ── yes ─▶ update cached XFDF from the server
                                └─ no ──▶ fetch the presigned S3 url ─▶ store PDF + XFDF in IndexedDB
     ─▶ WebViewer loads the blob (Pan tool, single-page layout, 100 %) ─▶ server XFDF imported
```

| # | Case | Result |
|---|---|---|
| A1 | Loading | Full-screen spinner. The page has no app header: the route is in the `(viewer)` group, outside `DashBoardLayout` |
| A2 | `File id not found` | NotFound page |
| A3 | Any other error | NoPermission page (full screen, with "Go to Dashboard"), and the file's IndexedDB entry is deleted |
| A4 | Owner or Edit | Editable: annotation toolbar, save status, Save now, autosave, style popups |
| A5 | View or Guest | Read-only: WebViewer `enableReadOnlyMode`, no toolbar, no Save now, no autosave, no popups. "View only" badge after the file name, "Owned by {{name}}" under it |
| A6 | Second visit | The PDF bytes come from IndexedDB. Only the metadata and XFDF are fetched |

The server XFDF is always the source of truth: it replaces the cached XFDF on every load.

---

## B. Header (`ViewerHeader`)

The page is full screen: this 56 px header, then the document edge to edge on `bg-muted`, with the zoom and page bar
floating at the bottom (spec 6.1, 6.2).

| Control | Shown to | Action |
|---|---|---|
| Back ("Back to dashboard") | Everyone | `router.back()` when this tab came from another page of the app (`~/utils/navigationHistory`), otherwise the dashboard. A file opened from a link never leaves the app |
| File name | Everyone | `h1`, truncated, full name in `title` |
| Meta line | Everyone | Owner / Edit: the save status (section E). View / Guest: "View only" badge next to the name and "Owned by {{name}}" here |
| Save now | Owner, Edit, from `sm` up | Ghost icon button with a "Save now Ctrl S" tooltip; spins while saving. **Ctrl+S** (⌘S on a Mac) does the same everywhere on the page and blocks the browser's "save page" |
| Download | Everyone | `instance.UI.downloadPdf({ filename })`. The PDF is downloaded with its current annotations included. On failure a sonner toast "Couldn't download the file" with the `viewer.downloadFailed` text and a close button stays 5 s (`DOWNLOAD_WARNING_MS`) |
| Share | Owner | Opens `ShareDialog` (file-roles, "Share roles"), with the first page and page count in its file card. After each saved change, metadata is re-read without reloading the document |
| Account menu | Signed in | Avatar button opening `~/components/AccountMenu` (the same menu as the app header): Dashboard, Keyboard shortcuts (`?`), theme Light / Dark / Auto and language (both keep the menu open), Change password (not for Google accounts), Log out (saves unsaved annotations first). Signed-out guests see "Sign in" instead |

**`?`** (outside text fields) or the menu item opens the keyboard shortcuts dialog (`~/components/ShortcutsDialog`).
It lists only keys that work today; viewers see the document keys without save, undo and redo.

---

## C. Navigation and zoom (`ViewerControls`)

| # | Action | Result |
|---|---|---|
| C1 | First / previous / next / last page buttons | Moves page. Out-of-range numbers are clamped to `1…totalPages` |
| C2 | Type a page number | Jumps to that page (clamped) |
| C3 | Scrolling the document | The page counter follows (`pageNumberUpdated`) |
| C4 | Zoom select | **Fit width** and **Fit page** (`UI.setFitMode`), then levels **50, 75, 90, 100, 125, 150, 200 %**. In a fit mode the trigger shows the resulting percentage |
| C5 | Zoom in / out buttons | Next / previous level in that list. Leaves the fit mode |
| C6 | **Ctrl + mouse wheel** over the viewer | Zoom in / out by one level |
| C7 | **Ctrl + `+`/`=`** and **Ctrl + `-`** anywhere | Zoom in / out. The browser's own page zoom is blocked on the whole page |
| C8 | WebViewer zooms on its own (pinch, fit) | The zoom label updates to the real value |

**Keyboard shortcuts:** only these WebViewer hotkeys stay on, with their default WebViewer actions: `p`, `a`, `l`, `r`, `o`, `t`, `f`, `Ctrl+Z` / `Ctrl+Y` (undo / redo) and `Esc`. All others are turned off (`ALLOWED_HOTKEYS` in `useWebViewer.ts`).

---

## D. Annotation tools (Owner and Edit only)

The bottom-right toolbar has two toggles, **Shape** and **Type**. Clicking the open one again closes its panel. On phones the buttons are icon-only.

### Creating

| Tool | Options before drawing |
|---|---|
| **Shape**: Rectangle, Ellipse, Polygon, Line, Arrow | Style tab **Fill** / **Stroke**, 8 colour swatches (the first is "no colour"), stroke width slider (default 5), opacity slider (default 100 %) |
| **Type** (free text) | Font family (Helvetica, Arimo, Caladea, Carlito, Cousine, Liberation Serif, Open Sans, Roboto, Roboto Mono, Tinos), font size (`0pt`–`512pt`, default 12pt), text colour (7 opaque swatches), frame tab **Fill** / **Border line**, border width (default 1), opacity (default 50 %) |

The options are applied to the WebViewer tool with `setStyles`, so they affect the next annotation drawn.

### Editing a selected annotation

Selecting an annotation opens a popup. Its position is the last **left-click** point minus 50 px (`POPUP_OFFSET`), clamped to the window as if the popup were 300 × 200 px (`POPUP_SIZE`); the real popups are about 260 px (shape) and 370 px (text) tall, so near the bottom edge they run off screen. A newly drawn annotation is selected at once, so the popup also opens over a shape right after drawing it. On phones it docks to the bottom edge instead (max 60 % of the height, scrollable).

| Selected | Popup (`ShapePop` / `TextPop`) |
|---|---|
| Shape | Fill / stroke colour, stroke width, opacity, **Delete** |
| Free text (subject `Free Text`) | Font, size, text colour, fill / border colour, border width, opacity, **Delete** |

Every change is applied straight to the annotation and redrawn. Opening the share dialog closes the popup. The popup has no close button; it closes when the annotation is deselected.

### Right-click

WebViewer's own context menu is disabled (`contextMenuPopup` in `useWebViewer.ts`) and the app adds none, so right-clicking the page shows no menu. If the right-click selects an annotation, the popup opens at the previous left-click point (or not at all if there was none), because the position is only updated by `onClick`.

### Keyboard

`Delete` / `Backspace` do nothing on a selected annotation (not in `ALLOWED_HOTKEYS`); deleting needs the popup's **Delete** button. There is no undo toast, but `Ctrl+Z` works.

`ALLOWED_HOTKEYS` lets through only these WebViewer 11.4.0 defaults: `P` Pan, `Esc` back to Edit, `F` freehand, `T` free text, `O` ellipse, `R` rectangle, `A` arrow, `L` line, `Ctrl+Z` undo, `Ctrl+Y` redo. Every other WebViewer hotkey (zoom, print, search, the other tools) is turned off.

---

## E. Saving annotations

Every local add, modify or delete exports the **whole document's XFDF**, broadcasts it to collaborators and marks the document as changed. Imports (initial load and remote changes) don't count as local changes.

| # | Case | Result |
|---|---|---|
| E1 | Nothing changed | Autosave does nothing |
| E2 | Something changed | The save status says "Unsaved changes". Within **10 s** (`AUTOSAVE_INTERVAL_MS`), `POST /annotations { pdfId, xfdf }` and the IndexedDB XFDF are updated together; the status shows "Saving…", then "All changes saved" |
| E3 | Save now, Ctrl+S, or Retry | Saves immediately, even if nothing changed |
| E4 | Save fails | The status turns red: "Couldn't save" with **Retry** (`role="alert"`). Autosave keeps retrying every 10 s. A 413 adds "This document has too many large annotations". A 403 (access revoked) shows "You no longer have edit access", has no Retry and stops autosave |
| E6 | Closing or leaving with unsaved work | `beforeunload` warns while the status is Unsaved, Saving or Failed. When the page is hidden (`visibilitychange`, `pagehide`) the pending save is sent with `fetch(…, { keepalive: true })` (browsers cap keepalive bodies at 64 KB) |
| E7 | Log out with unsaved work | The account menu saves first, then logs out |
| E5 | View / Guest | Autosave is off and Save is hidden. `POST /annotations` would return 403 / 401 anyway (file-roles F1, F3) |

---

## Known issues

| # | Issue | Where | Scenarios |
|---|---|---|---|
| 1 | ~~Unsaved changes are lost if the tab is closed within 10 s of the last edit~~ Fixed: leave warning and keepalive save (E6) | `useAnnotationAutosave.ts` | E2 |
| 2 | ~~Save failures are silent~~ Fixed: save status (E4) | `useAnnotationAutosave.ts` | E4 |
| 3 | Read-only mode is decided once when WebViewer mounts. A role change while the page is open needs a reload | `useWebViewer.ts` | A4, A5 |
| 4 | The whole XFDF is saved every time, so two editors saving close together overwrite each other (last write wins) | `annotations.service.ts` → `create` | E2 |
| 5 | The toolbar has no highlight, ink, sticky note or signature tools | `constants/annotationTools.ts` | D |
| 6 | No dark mode for the viewer yet (the app's Toaster is fixed to `theme="light"`) | `app/providers.tsx` | — |
| 7 | No right-click menu, and a right-click selection opens the style popup at the stale left-click point | `useWebViewer.ts`, `PdfViewer/index.tsx` | D |
| 8 | The style popup is clamped with a fixed 300 × 200 size, so the taller shape and text popups can run off the bottom of the window; it also opens over a shape right after it is drawn | `PdfViewer/constants.ts`, `PdfViewer/index.tsx` | D |
| 9 | ~~The download-failure toast is titled "Cannot upload this file" and disappears after 1 s~~ Fixed: own title, 5 s, close button | `PdfViewer/index.tsx` | B |
| 10 | New free-text boxes default to 50 % opacity, which also fades the text | `DropDown/Text` | D |
| 11 | `Delete` / `Backspace` don't delete the selected annotation | `useWebViewer.ts` | D |
| 12 | Colour swatches are announced as `rgba(…)` values; the font size list has 513 entries including `0pt` | `AnnotationControls` | D |
| 13 | Saves use the default request limits (Nest JSON body 100 KB, Socket.io 1 MB). Accepted for this demo: once signatures, image stamps or long ink strokes push the XFDF past 100 KB, saving fails with 413 | `main.ts`, `common/gateway/gateway.ts` | E2 |

Planned fixes for 5 and 7–12 (5: highlight, draw, note, sign and stamp tools in section 11; 13 goes away with per-annotation saves, section 11.9). WebViewer is being replaced by EmbedPDF: [design/pdf-engine-decision.md](./design/pdf-engine-decision.md): [design/viewer-redesign-spec.md](./design/viewer-redesign-spec.md).
