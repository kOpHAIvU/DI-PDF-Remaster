# PDF engine decision: replace Apryse WebViewer

Which library renders PDFs and draws annotations in `di_pdf_viewer`, now that Apryse WebViewer is no longer free for
this project. It is written for people and coding agents. The viewer's design
([viewer-redesign-spec.md](./viewer-redesign-spec.md)) builds on this decision.

| | |
|---|---|
| **Status** | Implemented with EmbedPDF 3.6.0 (exact pin): facade in `src/lib/pdf-engine`, per-annotation storage and server-sent `annotations:changed` ([viewer-and-annotations.md](../viewer-and-annotations.md) describes it). Old XFDF annotations are dropped (`di_pdf_backend/scripts/drop-xfdf-annotations.ts`) instead of migrated; a 409 is answered per op in a 200 batch response (`status: 409` with the current row) |
| **Decision** | [EmbedPDF](https://github.com/embedpdf/embed-pdf-viewer) 3.x (Apache-2.0, PDFium compiled to WebAssembly), used **only** through our own facade `src/lib/pdf-engine`. No app code imports `@embedpdf/*` directly |
| **Fallback** | If EmbedPDF stalls, re-implement the same facade on `pdfjs-dist` (rendering and text) with our own SVG annotation layer (section 6) |
| **Removed** | `@pdftron/webviewer`, `scripts/copy-webviewer.js`, the copied `public/lib/webviewer` files, `NEXT_PUBLIC_LICENSE_KEY` |

---

## 1. What the viewer needs from an engine

| Need | Used by |
|---|---|
| Render pages fast, zoom, fit width and fit page, page navigation, a text layer for selection | Viewer, zoom and page bar |
| Annotation types: highlight, underline, strikeout, squiggly, ink (pen and highlighter pen), rectangle, ellipse, line, arrow, polygon, free text, sticky note, image stamp (signatures, stamps) | Spec section 11 |
| Select, move, resize, restyle and delete annotations; undo and redo | Spec sections 7, 8, 10 |
| Events for local add, change and delete, separate from changes we load ourselves | Autosave, collaboration |
| Serialize annotations one by one, and load them back without adding undo steps | Backend storage, collaboration |
| Read-only mode that can change while the page is open | Roles (known issue 3) |
| Runs in a Next.js client component; light and dark document background; our own UI around it (dsys) | Whole viewer |
| Free for commercial use, maintained | Project |

## 2. Options

| | EmbedPDF 3.x | pdf.js + its editor layer | Self-built on pdf.js | Commercial (Nutrient, Foxit, Syncfusion) |
|---|---|---|---|---|
| Licence | Apache-2.0 (PDFium: Apache-2.0 / BSD) | Apache-2.0 | Apache-2.0 + ours | Paid, or community licences with company-size limits |
| Rendering | PDFium WASM, in a worker | pdf.js | pdf.js | Own |
| Annotation types | All of section 1: text markups, ink, square, circle, line, polygon, polyline, free text, note, stamp | Free text, ink, highlight, stamp (image), signature; **no** rectangle, ellipse, line, arrow, underline, strikeout | Whatever we build | All |
| UI | Headless plugins plus React bindings: our dsys UI stays | Tied to pdf.js's own viewer app; the editor API is internal and changes between releases | Ours | Their UI, hard to restyle |
| Serialization | `export()` / `import()` an **annotation bundle**: JSON rows plus binary resources keyed by SHA-256 | Saves into the PDF only | Ours | XFDF / JSON |
| Events, undo, permissions | Created / updated / deleted events, one undo step per user action, capability grants (`annotations:create`, `doc.download`) | Partial | Ours | Yes |
| Effort to reach section 11 | Medium: wire plugins to our UI | High: missing shapes and markups to build anyway | Very high: hit testing, text-markup geometry, appearance streams, undo | Low, but not free |
| Risk | Young project, API still moving (pin it, wrap it) | Internal API churn | Our time | Cost |

**Self-built only** was weighed seriously, since full control is attractive. Rendering is the hard 80 %
(fonts, CMaps, encryption, broken files), so a self-built SDK still starts from pdf.js. On top of it we would own text
selection geometry for markups, hit testing, resize handles, undo, and writing real PDF annotations on download
(`pdf-lib`). That is the fallback, not the plan.

## 3. Decision

Use **EmbedPDF**, pinned to an exact version, behind an in-house facade. The facade is our "SDK": a small,
documented TypeScript API the viewer codes against. It keeps EmbedPDF swappable and keeps its types out of
components.

```ts
// src/lib/pdf-engine/types.ts (sketch; names are ours, not EmbedPDF's)
export type ToolId =
  | 'select' | 'highlight' | 'underline' | 'strikeout' | 'squiggly'
  | 'pen' | 'highlighterPen' | 'eraser'
  | 'rectangle' | 'ellipse' | 'polygon' | 'line' | 'arrow'
  | 'text' | 'note' | 'signature' | 'stamp' | 'imageStamp';

export interface StoredAnnotation {
  id: string;                 // stable across saves (the PDF annotation's NM / name)
  page: number;
  data: unknown;              // one EmbedPDF bundle row, opaque to the app
  resources: Record<string, string>; // role → SHA-256 of an uploaded resource (image)
  version: number;            // optimistic concurrency, see section 4
}

export interface PdfEngine {
  open(src: ArrayBuffer | string): Promise<void>;
  destroy(): void;
  // view
  zoom: { get(): number; set(level: number | 'fitWidth' | 'fitPage'): void };
  pages: { count(): number; current(): number; goTo(page: number): void };
  setReadOnly(readOnly: boolean): void;           // can change while open (fixes known issue 3)
  // tools and selection
  setTool(tool: ToolId, defaults?: ToolStyle): void;
  getTool(): ToolId;
  hitTest(clientX: number, clientY: number): { annotationId?: string; page?: number; point?: Point };
  select(ids: string[]): void;
  // annotations
  load(annotations: StoredAnnotation[]): Promise<void>;       // no undo step, no change events
  apply(change: RemoteChange): Promise<void>;                 // a collaborator's upsert or delete
  update(id: string, style: Partial<ToolStyle>): Promise<void>;
  remove(ids: string[]): Promise<void>;
  duplicate(ids: string[]): Promise<string[]>;
  reorder(id: string, to: 'front' | 'back'): Promise<void>;
  undo(): void; redo(): void;
  on(event: 'change', fn: (c: LocalChange) => void): () => void;   // local add / update / delete, one per user action
  on(event: 'selection' | 'tool' | 'page' | 'zoom', fn: (v: unknown) => void): () => void;
  // output
  download(options: { flatten: boolean }): Promise<Blob>;    // PDF with annotations written in
}
```

Rules for the facade:

- Lives in `src/lib/pdf-engine/` (`types.ts`, `constants.ts`, `embedpdf/` adapter, `keymap.ts`), following the
  no-inline-definitions rule.
- Components and hooks import only `@/lib/pdf-engine`. A lint rule (`no-restricted-imports` on `@embedpdf/*`
  outside `src/lib/pdf-engine/embedpdf`) enforces it.
- Keyboard shortcuts are ours (`keymap.ts`), not the engine's: the keys in spec 11.2 stay the same. EmbedPDF only
  binds Delete and Escape itself.
- Tool styles map from the app's `COLORS` and defaults (spec 11.3–11.8) in one place.

## 4. Storage and collaboration (backend)

XFDF goes away. Annotations are stored **one document per annotation**, which also fixes last-write-wins between
editors (known issue 4) and makes request size a non-issue.

| Today | New |
|---|---|
| `annotations` collection: `{ pdfId, xfdf }`, one per file, replaced on every save | `annotations` collection: `{ pdfId, annotationId, page, data, resources, version, updatedBy, deletedAt }`, unique index `(pdfId, annotationId)` |
| `POST /annotations { pdfId, xfdf }` every 10 s with the whole document | `PUT /annotations/:pdfId/batch { ops: [{ type: 'upsert', annotation, baseVersion } \| { type: 'delete', annotationId, baseVersion }] }`, only what changed since the last save. Answers the new versions; a stale `baseVersion` answers 409 for that op with the current row |
| `GET /annotations/:id` → one XFDF string | `GET /annotations/:pdfId` → `StoredAnnotation[]` |
| Images inside the XFDF as base64 | `POST /annotations/:pdfId/resources` (multipart, ≤ `MAX_STAMP_IMAGE_BYTES`) stores the bytes in S3 under their SHA-256, once; rows name them by hash |
| Socket `msgToServer` / `msgToClient` with the whole XFDF | Socket `annotations:changed { pdfId, ops, by }` after a successful batch, sent by the server (not by the client), so collaborators only see saved changes |

- Permissions stay as in file-roles: Owner and Edit may write; View and Guest may read.
- A 409 is shown as a quiet merge: the engine applies the server's row and the save status stays Saved; the user's
  change is kept only if it touched another annotation. Spec 9.1 covers what is shown.
- The default request limits (Nest 100 KB JSON, Socket.io 1 MB) are kept and are now ample: a batch holds a few rows,
  and images travel once as multipart.

### Migration

A one-off script `di_pdf_backend/scripts/migrate-xfdf.ts` converts each stored XFDF into rows. Today the app only
creates rectangles, ellipses, polygons, lines, arrows and free text, so the script handles `square`, `circle`,
`polygon`, `line` (with `head`/`tail` arrows) and `freetext`. Anything else is skipped and listed in its log. For this
demo, dropping old annotations instead is acceptable if the script is not ready.

## 5. Plan

1. **Facade and viewing.** Add `src/lib/pdf-engine` with the EmbedPDF adapter; render, zoom (with fit), page
   navigation, download. Remove WebViewer and its copy script. Keep IndexedDB caching of the PDF.
2. **Existing tools on the new engine.** Shape and Text tools, selection, style editor, delete, undo. Backend: new
   annotation routes and socket event; migration script.
3. **Spec phase 1 and 2 tools** (spec 11.1) on the facade.

Each step is its own PR and leaves the viewer working.

## 6. Risks and checks

- **EmbedPDF is young** (three major versions so far). Pin the exact version, read its changelog before each upgrade,
  keep all usage in the adapter.
- **Bundle size:** the PDFium WASM file is a few MB. Serve it from `public/` with long-lived caching, and load the
  viewer route only (`next/dynamic`, `ssr: false`).
- **Vietnamese text in free-text annotations:** check that the bundled fonts draw every Vietnamese diacritic;
  add a Latin-extended font package if not.
- **Text markups on scanned pages:** no text layer, so the pill from spec 11.4 still applies.
- **Fallback trigger:** if a blocking EmbedPDF bug has no fix within two weeks, start the pdf.js adapter behind the
  same facade.
