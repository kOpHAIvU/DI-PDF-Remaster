---
name: pdf-viewer
description: PDF viewer page of di_pdf_viewer — Apryse/PDFTron WebViewer, annotations (XFDF), autosave, real-time collaboration over Socket.io, zoom, paging, download, IndexedDB caching and share permissions. Use when changing anything under src/views/PdfViewer, ShareDialog, NoPermission, the annotation toolbar/popups, or the WebViewer setup.
---

# PDF viewer

All paths are under `di_pdf_viewer/`.

## Stack

- **Apryse WebViewer** (`@pdftron/webviewer`) renders the PDF and owns annotations. `scripts/copy-webviewer.js`
  copies its runtime into `public/lib/webviewer` (gitignored, ~160 MB) on `postinstall` / `predev` / `prebuild`;
  `WebViewer({ path: '/lib/webviewer', licenseKey: ENV.LICENSE_KEY })` loads it.
- `pdfjs-dist` is only used by `utils/file.ts` (password-protected check on upload) and is imported lazily there,
  because pdf.js needs browser globals. The viewer page does not render with it.
- Route: `src/app/(viewer)/file/[id]/page.tsx` renders the view inside `<Suspense>` (it reads `useSearchParams`). The `(viewer)` group has no layout, so the page is full screen without the app `Header`.
  Read the id with `useParams<{ id: string }>()` from `next/navigation`.
- No COOP/COEP headers are set (the old CRA `setupProxy.ts` was never loaded by CRA). If WebViewer ever needs
  them, add them with `headers()` in `next.config.ts`.
- Annotations travel as **XFDF strings**: from the API, over the socket and in IndexedDB.

## Files

| File | Role |
|------|------|
| `src/views/PdfViewer/index.tsx` | Page: wires the hooks together, popups, status screens |
| `hooks/usePdfDocument.ts` | Loads metadata + XFDF from the API and the PDF bytes from IndexedDB (downloads and caches on first visit). Returns `status`: `loading` / `ready` / `not-found` / `no-permission` |
| `hooks/useWebViewer.ts` | Creates the WebViewer instance once, read-only mode, hidden UI elements, allowed hotkeys, selection, local change events |
| `hooks/useAnnotationCollab.ts` | Socket.io room per PDF; `replaceAnnotations()` imports remote XFDF without echoing it back |
| `hooks/useAnnotationAutosave.ts` | Saves to the API + IndexedDB every 10 s, only when dirty; manual save |
| `hooks/usePdfZoom.ts` | `ZOOM_LEVELS`, Ctrl+wheel and Ctrl +/- |
| `hooks/usePageNavigation.ts` | Current page / page count synced with WebViewer |
| `components/ViewerHeader.tsx`, `ViewerControls.tsx`, `AnnotationToolbar.tsx` | Chrome around the canvas |
| `src/constants/annotationTools.ts` | WebViewer tool names (`FREE_TEXT_TOOL`, `PAN_TOOL`, `SHAPE_TOOLS`) |
| `src/components/Popup/ShapePop`, `TextPop` | Annotation style editors |
| `src/components/ShareDialog/` | Share dialog (spec 6.6): file card, invite panel, people list with role pills, General access cards, link card; every change saves at once (`useShareDialog.ts`) |
| `src/components/NoPermission/` | Access-denied screen |
| `src/utils/access.ts` | `canEditDocument(access)`, `isOwner(access)` |
| `src/utils/indexedDB.ts` | PDF bytes + XFDF cache |
| `src/services/pdfService.ts` | `getPdf(id, shared)`, annotation save, upload; `PDF_ERROR` message map |

## Data flow

1. `usePdfDocument` → `pdfService.getPdf(id, shared)` (`shared` is the `?shared=<token>` query for link sharing).
   The **server XFDF is the source of truth**; it is written back to IndexedDB.
2. `useWebViewer` loads the blob; once `isDocumentLoaded`, the page imports `initialXfdf` with `replaceAnnotations`.
3. A local add/modify/delete calls `onLocalChange(xfdf)` → `broadcast(xfdf)` to the room and `autosave.markDirty()`.
4. Remote XFDF arrives on `msgToClient` and replaces all annotations, with `isImportingRef` set so it is not re-broadcast.

Socket events must match `di_pdf_backend/src/common/gateway/gateway.module.ts`:
`joinPdfRoom` (payload: pdfId), `msgToServer` (`{ pdfId, message }`), `msgToClient` (`{ sender, message }`).
Change both sides together.

## Permissions

Access values come from `ACCESS` in `src/services/types.ts`: `Owner`, `Edit`, `View`, `Guest` (and `Remove` as a
share action). Always go through `utils/access.ts`:

- `canEditDocument`: Owner or Edit. View and Guest get a read-only viewer, no autosave and no annotation tools.
- `isOwner`: only owners see the share button / `ShareDialog`.

The frontend check is only UX; the backend must enforce the same rule on every write.

## Rules

- Create one WebViewer instance per page mount (`initialized` ref). Never re-create it on re-render.
- Always import remote or initial XFDF through `replaceAnnotations` so `isImportingRef` suppresses echo.
- Every `addEventListener` / `socket.on` needs a matching cleanup in the effect's return.
- Keep zoom steps in `ZOOM_LEVELS` and clamp pages with `Math.max(1, Math.min(totalPages, page))`.
- Download uses `instance.UI.downloadPdf` so annotations are flattened into the file.
- `status` drives the full-page states (`NotFoundLayout`, `NoPermission`, `Loading`). Map new backend errors to a
  status instead of showing the raw message, and keep `PDF_ERROR` in sync with the backend's exception messages.
- UI primitives come from `@vulh/dsys`, icons from `@fortawesome/*`, styling from Tailwind classes.
- All visible text goes through `t(...)` (see the `i18n` skill).
