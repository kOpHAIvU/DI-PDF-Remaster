import dynamic from 'next/dynamic';

/**
 * The app's PDF engine (docs/design/pdf-engine-decision.md). Import from `@/lib/pdf-engine` (here `~/lib/pdf-engine`)
 * only: `@embedpdf/*` stays inside `./embedpdf`, which a lint rule enforces.
 */
export * from './types';
export { TOOL_KEYS } from './keymap';
export { kindOfSubtype } from './kinds';

/** Client-only: the engine needs Web Workers and WebAssembly, and its code loads with the viewer route alone. */
export const PdfEngineView = dynamic(() => import('./embedpdf/EmbedPdfView'), { ssr: false });
