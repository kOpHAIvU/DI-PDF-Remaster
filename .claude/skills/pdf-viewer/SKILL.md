---
name: pdf-viewer
description: PDF viewer page of di_pdf_viewer — the EmbedPDF engine behind src/lib/pdf-engine, per-annotation storage and sync, autosave, real-time collaboration over Socket.io, zoom, paging, download, IndexedDB caching and share permissions. Use when changing anything under src/views/PdfViewer, src/lib/pdf-engine, ShareDialog, NoPermission, the annotation toolbar or style editor, or the annotations API.
---

# PDF viewer

All paths are under `di_pdf_viewer/` unless they start with `di_pdf_backend/`.
Behaviour is documented in `docs/viewer-and-annotations.md` and `docs/collaboration-and-caching.md`; the design is
`docs/design/viewer-redesign-spec.md`, the engine choice `docs/design/pdf-engine-decision.md`.

## Stack

- **EmbedPDF 3.6.0** (PDFium in WebAssembly, in a worker), pinned exactly. Only `src/lib/pdf-engine/embedpdf/` may
  import `@embedpdf/*` (ESLint `no-restricted-imports`). Everything else uses the facade from `~/lib/pdf-engine`:
  `PdfEngine` (`types.ts`), `PdfEngineView` (client-only `next/dynamic`) and `TOOL_KEYS` (`keymap.ts`).
- The bundler copies the engine's `.wasm` into `.next/static/media`; no CDN, no licence key, no copy script.
- The plugins used are headless (stage, render, interaction, selection, history, annotation): they draw pages and
  annotations and bind **no keys**. The app draws every control and owns every shortcut.
- Annotations are stored **one row per annotation** with a version (`di_pdf_backend/src/module/annotations`). The
  engine's bundle row is stored as opaque `data`; images are uploaded once by SHA-256.

## Files

| File | Role |
|---|---|
| `src/lib/pdf-engine/types.ts` | The facade: `PdfEngine`, `ToolId`, `ToolStyle`, `AnnotationInfo`, `StoredAnnotation`, events (`history` for undo/redo state, `annotations` after any change). Also `list()`, `focus(id)`, `getTextOf(id)` (a markup's words), `pageHasText(page)`, and `preview(rows)` / `endPreview()` (a read-only history version that restores the live document and clears undo) |
| `src/lib/pdf-engine/embedpdf/createEngine.ts` | Implements `PdfEngine` over EmbedPDF capabilities; maps refs to stable ids (`nm`), suppresses change events while loading or applying remote rows; keeps each annotation's drawing `order` (saved with the row, applied on load and remote changes) |
| `src/lib/pdf-engine/embedpdf/EmbedPdfView.tsx` | Mounts EmbedPDF's `Viewer` + `Stage` and hands the facade to `onReady` |
| `views/PdfViewer/annotationSync.ts` | Pending changes, versions, batch save, 409 quiet merge, remote changes; `hold()` / `release()` queue remote changes during a history preview |
| `hooks/useEngineSession.ts` | Loads the rows into the engine, tracks local changes, follows the selection |
| `hooks/useAnnotationAutosave.ts` | Save status machine (spec 9.1, 9.2), 10 s autosave, leave warning, keepalive flush |
| `hooks/useAnnotationCollab.ts` | Socket room per file; applies `annotations:changed`; passes our socket id to saves |
| `hooks/usePdfDocument.ts` | Metadata + rows from the API, PDF bytes from IndexedDB (downloaded on first visit) |
| `hooks/usePdfZoom.ts`, `usePageNavigation.ts` | Zoom (levels, fit modes, Ctrl+wheel) and paging on the engine's events |
| `hooks/useViewerShortcuts.ts`, `useEditorShortcuts.ts` | All viewer keys |
| `components/ReviewPanel/`, `hooks/useAnnotationList.ts` | Review panel: the Annotations tab (live list, filters, jump) and the History tab |
| `hooks/useAnnotationHistory.ts`, `useHistoryPreview.ts`, `components/PreviewBar.tsx`, `PreviewOutlines.tsx`, `historyFormat.ts` | History timeline (reloads on `history:changed`), read-only preview, restore with Undo |
| `components/ToolRail.tsx`, `ToolPanels.tsx`, `ToolStatusPill.tsx`, `SelectionEditor.tsx`, `NotePopover.tsx`, `SignatureDialog.tsx` | Tool rail with its panels and status pill, the anchored style editor, the note popover and the signature dialog; panels and editor use `~/components/AnnotationStyle` |
| `src/services/annotationService.ts` | `saveBatch`, `uploadResource`, `getResource`, `getHistory`, `getHistoryState`, `restoreHistory` |
| `src/utils/indexedDB.ts` | PDF bytes cache only (annotations are never cached) |

## Data flow

1. `GET /pdf-files/:id` → `{ file, annotations, access, url }`; PDF bytes come from IndexedDB or the presigned URL.
2. `PdfEngineView` opens the bytes; `onReady` gives the `PdfEngine`. `useEngineSession` imports the rows with
   `engine.load` (no undo step, no change events).
3. The user's adds, changes and deletes (undo/redo included) arrive as `engine.on('change')` → `sync.track` and the
   save status turns Unsaved.
4. `sync.save()` → `engine.serialize(ids)` → new resources to `POST /annotations/:id/resources` →
   `PUT /annotations/:id/batch { ops }` with each row's `baseVersion` (0 when new). A 200 op stores the new version; a
   409 op applies the server's row with `engine.apply` (quiet merge).
5. The server sends `annotations:changed { pdfId, ops, by }` to the room except socket `by` (our `X-Socket-Id`
   header); `sync.applyRemote` applies each row and drops our pending change to it.

Socket events must match `di_pdf_backend/src/common/gateway/gateway.module.ts` and
`di_pdf_backend/src/module/annotations/annotations.constants.ts`: `joinPdfRoom` (`{ pdfId, shared }`, sent on every
connect), `annotations:changed` and `history:changed` (after any save or restore). Change both sides together.

History lives in `annotation_revisions` (`AnnotationHistoryService`, 90 days); every batch records one revision per
op, and restore goes through the same batch path with `by: null` so this page gets it over the socket too.

## Permissions

Access values come from `ACCESS` in `src/services/types.ts`: `Owner`, `Edit`, `View`, `Guest` (and `Remove` as a
share action). Always go through `utils/access.ts`:

- `canEditDocument`: Owner or Edit. View and Guest get a read-only engine (`setReadOnly`, can change while open), no
  autosave and no annotation tools.
- `isOwner`: only owners see the share button / `ShareDialog`.

The backend enforces the same rule on every write (`@RequireFileRole(FileRole.EDIT, { allowShareLink: true })`).

## Rules

- Never import `@embedpdf/*` outside `src/lib/pdf-engine/embedpdf/`. Add what the app needs to `PdfEngine` first.
- Never cast EmbedPDF types into app code; the facade speaks ids (`nm`), 1-based pages, hex colours, 0–1 opacity.
- Anything applied from the server (load, 409, remote) goes through `engine.load` / `engine.apply`, which add no undo
  step and emit no `change` events, so it is never saved again.
- Every `engine.on`, `addEventListener` and `socket.on` needs a matching cleanup in the effect's return.
- Keep zoom steps in `ZOOM_LEVELS` (`views/PdfViewer/constants.ts`) and clamp pages to `1…count`.
- Tool keys live in `keymap.ts` and must be listed in `ShortcutsDialog/constants.ts` too.
- `status` drives the full-page states (`NotFoundLayout`, `NoPermission`, `Loading`). Map new backend errors to a
  status instead of showing the raw message, and keep `PDF_ERROR` in sync with the backend's exception messages.
- UI primitives come from `@vulh/dsys`, icons from `@fortawesome/*`, styling from Tailwind classes.
- All visible text goes through `t(...)` (see the `i18n` skill).
