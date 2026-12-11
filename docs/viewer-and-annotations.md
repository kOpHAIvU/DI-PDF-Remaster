# Viewer and Annotation Scenarios

This document covers the PDF viewer page (`/file/<id>`): loading, navigation, zoom, download, the annotation tools and how annotations are saved, as the code behaves today. Who may open, edit or share a file is covered in [file-roles-scenarios.md](./file-roles-scenarios.md). Live sync between users is covered in [collaboration-and-caching.md](./collaboration-and-caching.md). The agreed design is [design/viewer-redesign-spec.md](./design/viewer-redesign-spec.md); the engine and storage choice is [design/pdf-engine-decision.md](./design/pdf-engine-decision.md).

**Source files**

| Area | Files |
|---|---|
| Backend | `di_pdf_backend/src/module/annotations/*` (per-annotation rows), `common/gateway/gateway.module.ts` (`annotations:changed`), `module/pdf-files/pdf-files.service.ts` (`getPdf`), `scripts/drop-xfdf-annotations.ts` |
| Engine | `di_pdf_viewer/src/lib/pdf-engine` (`types.ts` the facade, `keymap.ts`, `embedpdf/` the only code that imports EmbedPDF; a lint rule enforces it) |
| Frontend | `di_pdf_viewer/src/views/PdfViewer` (`index.tsx`, `annotationSync.ts`, `components/{ViewerHeader,ViewerControls,ToolRail,ToolPanels,ToolStatusPill,SelectionEditor,NotePopover,SignatureDialog,SaveStatus}.tsx`, `hooks/{usePdfDocument,useEngineSession,useAnnotationAutosave,useAnnotationCollab,usePdfZoom,usePageNavigation,useViewerShortcuts,useEditorShortcuts,useEraser,useSignaturePlacement,useNoteViewer}.ts`), `components/{AccountMenu,ShortcutsDialog,AnnotationStyle,AnnotationControls}`, `services/annotationService.ts`, `utils/annotationColor.ts` |

**Rendering:** [EmbedPDF](https://www.embedpdf.com) 3.6 (PDFium in WebAssembly, in a worker), headless: pages, text selection and annotations only. The bundler ships the `.wasm` with the build; there is no licence key and no CDN. The app draws every control and talks to the engine only through `PdfEngine` (`~/lib/pdf-engine`). The view is loaded client-side only (`next/dynamic`, `ssr: false`).

---

## A. Opening a file

```
/file/:id?shared=… ─▶ GET /pdf-files/:id ─▶ { file, owner, annotations[], access, url }
     ─▶ IndexedDB has the PDF? ── no ──▶ fetch the presigned S3 url ─▶ store the PDF bytes in IndexedDB
     ─▶ the engine opens the bytes ─▶ the annotation rows are imported (no undo step, not saved again)
```

| # | Case | Result |
|---|---|---|
| A1 | Loading | Full-screen spinner. The page has no app header: the route is in the `(viewer)` group, outside `DashBoardLayout`. A smaller spinner stays over the pages until the annotations are on them |
| A2 | `File id not found` | NotFound page |
| A3 | Any other error | NoPermission page (full screen, with "Go to Dashboard"), and the file's IndexedDB entry is deleted |
| A4 | Owner or Edit | Editable: tool rail, save status, Save now, autosave, selection editor |
| A5 | View or Guest | Read-only: the engine's `editable: false` (annotations can be selected but not changed), no tool rail, no Save now, no autosave, no editor. "View only" badge after the file name, "Owned by {{name}}" under it. A role change while the page is open applies at once |
| A6 | Second visit | The PDF bytes come from IndexedDB. Only the metadata and annotation rows are fetched |

Annotations are never cached: the server's rows are loaded on every open. Images (stamps, signatures) are fetched by hash from `GET /annotations/:id/resources/:hash`.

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
| Download | Everyone | `engine.download()`: the PDF with its current annotations written in, saved under the file name. On failure a sonner toast "Couldn't download the file" with the `viewer.downloadFailed` text and a close button stays 5 s (`DOWNLOAD_WARNING_MS`) |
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
| C3 | Scrolling the document | The page counter follows (the engine's `page` event) |
| C4 | Zoom select | **Fit width** and **Fit page** (`engine.zoom.set('fitWidth' | 'fitPage')`), then levels **50, 75, 90, 100, 125, 150, 200 %**. In a fit mode the trigger shows the resulting percentage |
| C5 | Zoom in / out buttons | Next / previous level in that list. Leaves the fit mode |
| C6 | **Ctrl + mouse wheel** over the viewer | Zoom in / out by one level |
| C7 | **Ctrl + `+`/`=`** and **Ctrl + `-`** anywhere | Zoom in / out. The browser's own page zoom is blocked on the whole page |
| C8 | The engine zooms on its own (pinch, fit on resize) | The zoom label updates to the real value |

**Keyboard shortcuts:** the app owns every key (`useViewerShortcuts`, `useEditorShortcuts`); the engine binds none.
Keys typed into a field or a text box are left alone.

| Key | Who | Action |
|---|---|---|
| `P` `R` `O` `L` `A` `T` | Owner, Edit | Select, Rectangle, Ellipse, Line, Arrow, Text (`TOOL_KEYS` in `lib/pdf-engine/keymap.ts`) |
| Ctrl/⌘ `Z`, Ctrl/⌘ `Y` or Ctrl/⌘ Shift `Z` | Owner, Edit | Undo, redo |
| `Delete` / `Backspace` | Owner, Edit | Deletes the selected annotations |
| `Esc` | Everyone | Clears the selection; with nothing selected, goes back to Select |
| Ctrl/⌘ `S` | Owner, Edit | Save now |
| `?` | Everyone | Keyboard shortcuts dialog |

---

## D. Annotation tools (Owner and Edit only)

The **tool rail** (`ToolRail`) sits at the top left of the document on tablets and up, and as a strip above the zoom
bar on phones. Groups: **Select** | **Highlight, Draw, Shape, Text** | **Note, Sign, Stamp**. Each button has a tooltip
with its key. Choosing a tool (by click or key) opens its options panel to the right of the rail; clicking the active
tool again toggles the panel. The tool stays on until `Esc`, Select or another tool. While a tool waits for input a
status pill at the top centre says what to do next and "Esc to cancel". Only one floating surface shows at a time: a
menu, the style editor or a note hides the panel, and opening a panel closes them.

**Undo** and **Redo** sit at the end of the rail, enabled with the engine's history (`useHistoryState`) and doing the
same as Ctrl Z / Ctrl Y. They are hidden for View and Guest like the rest of the rail.

Keys: P select, H / U / K / G highlight / underline / strikeout / squiggly, F pen, E eraser, R / O / L / A shapes,
T text, N note, S sign, Q stamp, I image stamp (`src/lib/pdf-engine/keymap.ts`, listed in the shortcuts dialog).

### Creating

| Tool | Options before drawing |
|---|---|
| **Shape**: Rectangle, Ellipse, Polygon, Line, Arrow | Rectangle, ellipse, polygon: tab **Fill** / **Stroke** with 8 swatches (the first is "no colour") and, on Stroke, the width (0–20 px). Line, arrow: stroke colour (7 swatches) and width (1–20 px). Opacity (default 100 %) |
| **Type** (free text) | Font (Helvetica, Times, Courier: the standard PDF fonts), size (type 1–512 pt or pick a preset), text colour, frame tab **Fill** / **Border line**, border width, opacity (default 100 %) |
| **Highlight**: Highlight, Underline, Strikeout, Squiggly | Colour (7 swatches), opacity. Defaults: highlight yellow 100 % (multiply blending), underline blue, strikeout and squiggly red. Drag over text; scanned pages have no text to mark |
| **Draw**: Pen, Highlighter pen, Eraser | Colour, thickness 1–20 px, opacity. Pen black 3 px 100 %, highlighter pen yellow 12 px 50 %. Strokes drawn within 1 s of each other join into one annotation and one undo step (`INK_JOIN_MS`). The eraser deletes each ink stroke it is dragged across (`useEraser`, `engine.eraseAt`) |
| **Note** | None. A click places a 24 pt note and opens its popover (`NotePopover`): author, "Just now · page n", text, colour, Cancel / Save note, ⋯ → Delete. Cancel on a note never given text deletes it. Editors open a note by selecting it; View / Guest click it to read it |
| **Sign** | Saved signatures (up to 4, in this browser's `localStorage` per user id), **Add signature**. The dialog (`SignatureDialog`) has Draw / Type / Upload tabs and "Save for next time". Clicking a saved one arms it: a ghost follows the pointer and a click places it 200 pt wide. It is a picture, not a certified digital signature |
| **Stamp** | Approved, Reviewed, Draft, Rejected, Confidential, a check and a cross mark (drawn to a canvas, English text), or **Upload image** (PNG / JPG up to 1 MB). **Add date** appends today's date in a fixed English format ("APPROVED · 10 DEC 2026"); the **Date** stamp is the date with your name under it. Choosing one arms placement like a signature |

Images are downsized to 600 px on the long side and saved once through `POST /annotations/:id/resources` (E).
The page menu adds **Add note here** and **Add signature here** (the newest saved signature, or the dialog first);
a note's annotation menu starts with **Open note**.

The options go to `engine.setToolStyle(tool, …)`. A new annotation is selected and the tool stays on (spec 11.3); a
new text box starts in typing mode. Every swatch has a colour name as its accessible name.

### Editing a selected annotation

`SelectionEditor` shows the same form (`components/AnnotationStyle`) under a title row ("Rectangle", "Text", …) with a
close button, and **Delete** at the end. It opens when the user clicks one annotation with Select, or from "Edit
style…"; **not** right after drawing (the new annotation is selected without it) and not from a right-click
(`useStyleEditor`). On larger screens it is a popover below the annotation (flips above when there is no room,
scrolls inside), follows it while the page scrolls or zooms, and hides while the annotation is off screen. On phones
it docks to the bottom edge. Each change is one undo step. Close or Esc closes it and deselects. Opening the share
dialog or a menu closes it.

### Right-click and long-press (`useViewerContextMenu`, `ViewerContextMenu`, `ActionSheet`)

Only a press over a page opens an app menu; elsewhere the browser keeps its own. Opening one leaves the drawing tool
and closes the editor; scrolling or zooming closes it. The desktop menu is a dsys dropdown at the pointer; on touch a
500 ms long-press (cancelled by moving more than 10 px) opens the same rows as a bottom sheet.

| Target | Who | Rows |
|---|---|---|
| Annotation | Owner, Edit | Edit style…, Duplicate (Ctrl D), Copy (Ctrl C) · Bring to front, Send to back · Delete (Del) |
| Page | Owner, Edit | Add text here (starts typing), Add shape ▸ (picks the tool), Paste (Ctrl V, at the click point; disabled when nothing copied still exists) · Zoom in, Zoom out · Download |
| Page or annotation | View, Guest | Copy text (disabled with no text selected) · Zoom in, Zoom out · Download |

Duplicate lands 10 pt down-right and is selected. Copy keeps the annotation ids in an app clipboard (lost on reload).
A highlight, underline, strikeout or squiggly also has **Copy text**, which copies the words it covers. With a text
tool on, a page with no text layer (a scan) shows "No text on this page" in the status pill when the pointer is over
it (`useNoTextHint`).

### Delete with undo

Delete from the menu, the sheet, the editor or the `Delete` / `Backspace` key shows a toast "Annotation deleted" with
**Undo** for 5 s (`DELETE_UNDO_MS`); Undo is the same as Ctrl+Z. Undo and redo of a delete reach the engine as a
re-read of the page's annotations; the adapter compares ids before and after and reports them as changes, so they are
saved.

### Review panel (`components/ReviewPanel`)

**Review** in the header (key `C`) opens a panel docked at the right from `lg`, a sheet on tablets and a drawer on
phones. It has two tabs.

- **Annotations** (every role): every annotation grouped by page, live with collaborators' changes (new ones are
  marked). A row shows the kind, author, time and the text it marks or contains. Filters by author, kind and text
  combine, with counts and Clear filters. Clicking a row (or Enter) goes to the page, centres the annotation and
  selects it; a note opens its popover. Selecting on the page highlights the row.
- **History** (Owner and Edit): every save, newest first, grouped by day; one person's saves within 10 minutes form
  one entry, with change chips ("+ Highlight ×2", "− Note"). The newest is **Current**. Selecting an older entry
  previews that version read-only: a bar over the document ("Viewing the version from …", **Back to current**,
  **Restore this version**), what it added or changed is outlined, the tool rail hides, pending edits are saved
  first and collaborators' changes wait until the preview ends. Esc ends it. **Restore this version** (after a
  confirm) or **Restore** on one deleted annotation saves a new step that reaches everyone; its toast offers Undo.
  The server keeps 90 days of history (`annotation_revisions`).

---

## E. Saving annotations

Each annotation is its own row on the server, with a version. The engine reports each local add, change and delete
(undo and redo included); `annotationSync.ts` remembers which annotations changed. Loading and collaborators' changes
are not reported.

| # | Case | Result |
|---|---|---|
| E1 | Nothing changed | Autosave does nothing |
| E2 | Something changed | The save status says "Unsaved changes". Within **10 s** (`AUTOSAVE_INTERVAL_MS`), `PUT /annotations/:id/batch` sends only the changed annotations, each with the version it was last seen at; new images go first to `POST /annotations/:id/resources` (once per SHA-256). "Saving…", then "All changes saved" |
| E3 | Save now, Ctrl+S, or Retry | Saves immediately |
| E4 | Save fails | The status turns red: "Couldn't save" with **Retry** (`role="alert"`). The changes stay queued and autosave keeps retrying every 10 s. A 413 adds "This document has too many large annotations". A 403 (access revoked) shows "You no longer have edit access", has no Retry and stops autosave |
| E5 | View / Guest | Autosave is off and Save is hidden. The batch route answers 403 anyway (file-roles F1, F3) |
| E6 | Closing or leaving with unsaved work | `beforeunload` warns while the status is Unsaved, Saving or Failed. When the page is hidden (`visibilitychange`, `pagehide`) the pending batch is sent with `fetch(…, { keepalive: true })` |
| E7 | Log out with unsaved work | The account menu saves first, then logs out |
| E8 | Someone else saved the same annotation first | That op answers 409 with the server's row. It replaces ours (no undo step) and the status still ends at Saved: a quiet merge. Other annotations in the batch are saved as usual |
| E9 | A collaborator saves | The server sends `annotations:changed` to the file's room, leaving out the editor who saved. Each row is applied without an undo step; an unsaved local change to the same annotation is dropped |

---

## Known issues

| # | Issue | Where | Scenarios |
|---|---|---|---|
| 1 | ~~Unsaved changes are lost if the tab is closed within 10 s of the last edit~~ Fixed: leave warning and keepalive save (E6) | `useAnnotationAutosave.ts` | E2 |
| 2 | ~~Save failures are silent~~ Fixed: save status (E4) | `useAnnotationAutosave.ts` | E4 |
| 3 | ~~Read-only mode is decided once when the viewer mounts~~ Fixed: `setReadOnly` follows the role (A5) | `lib/pdf-engine` | A4, A5 |
| 4 | ~~The whole XFDF is saved every time, last write wins~~ Fixed: per-annotation rows with versions (E2, E8) | `annotations.service.ts` | E2 |
| 5 | ~~No highlight, ink, sticky note or signature tools~~ Fixed: tool rail (D) | `ToolRail.tsx` | D |
| 6 | No dark mode for the document area yet (the app's Toaster is fixed to `theme="light"`) | `app/providers.tsx` | — |
| 7 | ~~No right-click menu~~ Fixed (D) | `useViewerContextMenu.ts` | D |
| 8 | ~~The style popup opens at the last click point and can run off screen~~ Fixed: anchored to the annotation, with collision handling | `SelectionEditor.tsx` | D |
| 9 | ~~The download-failure toast is titled "Cannot upload this file" and disappears after 1 s~~ Fixed: own title, 5 s, close button | `PdfViewer/index.tsx` | B |
| 10 | ~~New free-text boxes default to 50 % opacity~~ Fixed: 100 % | `components/AnnotationStyle` | D |
| 11 | Annotations saved before the engine change (XFDF) are not shown; `scripts/drop-xfdf-annotations.ts` deletes them | backend | A |
| 12 | ~~Delete has no undo toast~~ Fixed (D, "Delete with undo") | `useAnnotationActions.ts` | D |
| 13 | ~~Bring to front / Send to back is not saved~~ Fixed: rows carry `order` | `annotations.service.ts` | D |
| 14 | ~~Ink strokes within 1 s are separate, no "Copy text" on a markup, no "no text on this page" pill~~ Fixed (D) | `ToolRail.tsx`, `useMenuItems.ts` | D |
