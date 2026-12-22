---
name: react-conventions
description: React and Next.js conventions of di_pdf_viewer (Next.js 16 App Router, React 19, client-rendered views). Use when writing, reviewing or refactoring components, hooks or data fetching, or when looking at bundle size or re-renders in di_pdf_viewer.
---

# React conventions (di_pdf_viewer)

- Route files in `src/app/` are thin server components. Everything they render lives in `'use client'` views
  (`src/views/*`), and `src/app/providers.tsx` renders pages only after translations load.
- Structure: a view plus its own hooks (`views/PdfViewer/index.tsx` + `views/PdfViewer/hooks/*`).
- UI primitives come from `@vulh/dsys`. Compose them instead of rebuilding them.
- React 19: pass `ref` as a prop, and prefer `use()` over `useContext()` in new code.
- The token lives in a client cookie, so there are no Server Actions and no server data fetching.
- Requests go through `src/services/*` (`apiRequest` in `apiClient.ts`). Dedupe with `src/utils/requestCache.ts`; PDF
  bytes are cached in IndexedDB (`src/utils/indexedDB.ts`). Don't add a data-fetching library unless asked.
- Load heavy code with `next/dynamic`, or a lazy `import()` inside the function that needs it (see `utils/file.ts`).
- Wrap views that call `useSearchParams` in `<Suspense>` in their route file.
- Talk to the PDF canvas only through the `PdfEngine` facade (`~/lib/pdf-engine`), using its events, not polling.
  Never import `@embedpdf/*` outside `src/lib/pdf-engine/embedpdf`.
- Never touch `window`, `document` or `localStorage` at module load: client modules also run during server rendering.
