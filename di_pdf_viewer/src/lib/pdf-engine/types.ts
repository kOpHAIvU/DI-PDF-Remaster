/**
 * The viewer's PDF engine facade (docs/design/pdf-engine-decision.md, section 3). App code talks only to these
 * types; the EmbedPDF adapter in `./embedpdf` implements them. Names are ours, not EmbedPDF's.
 */

/** Every annotation tool the viewer offers (spec 11.1). `select` is the resting state. */
export type ToolId =
  | 'select'
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'squiggly'
  | 'pen'
  | 'highlighterPen'
  | 'eraser'
  | 'rectangle'
  | 'ellipse'
  | 'polygon'
  | 'line'
  | 'arrow'
  | 'text'
  | 'note'
  | 'signature'
  | 'stamp'
  | 'imageStamp';

/** What an annotation is, as the style editor and menus name it. */
export type AnnotationKind =
  | 'rectangle'
  | 'ellipse'
  | 'polygon'
  | 'line'
  | 'arrow'
  | 'text'
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'squiggly'
  | 'ink'
  | 'note'
  | 'image'
  | 'other';

/** Colours are CSS hex (`#rrggbb`); `null` is "no colour". Opacity is 0–1. */
export interface ToolStyle {
  color: string | null;
  fill: string | null;
  strokeWidth: number;
  opacity: number;
  fontFamily: string;
  fontSize: number;
  fontColor: string;
}

export interface Point {
  x: number;
  y: number;
}

/** One annotation as the app sees it. `id` is the PDF annotation's name (`/NM`), stable across saves. */
export interface AnnotationInfo {
  id: string;
  /** 1-based page number. */
  page: number;
  kind: AnnotationKind;
  style: Partial<ToolStyle>;
  /** A note's text, a text box's text. */
  contents: string | null;
  author: string | null;
}

/**
 * One stored annotation (backend contract, decision section 4). `data` is one engine bundle row, opaque to the app;
 * `resources` names the uploaded bytes it carries (role → SHA-256).
 */
export interface StoredAnnotation {
  id: string;
  /** 1-based page number. */
  page: number;
  data: unknown;
  resources: Record<string, string>;
  version: number;
}

/** An annotation ready to save: its row (without a version) and the bytes of each resource, by hash. */
export interface SerializedAnnotation {
  row: Omit<StoredAnnotation, 'version'>;
  resources: Record<string, Uint8Array>;
}

/** A change this user made, one per user action and annotation. `created` marks a new annotation. */
export type LocalChange = { type: 'upsert'; id: string; created?: boolean } | { type: 'delete'; id: string };

/** A collaborator's saved change, applied without an undo step and without being saved again. */
export type RemoteChange = { type: 'upsert'; annotation: StoredAnnotation } | { type: 'delete'; id: string };

/** Fetches a resource's bytes by hash when loading annotations. */
export type ResourceLoader = (hash: string) => Promise<Uint8Array>;

export type FitMode = 'fitWidth' | 'fitPage';

export interface HitResult {
  /** The annotation under the point, if any. */
  annotationId?: string;
  /** 1-based page number, when the point is over a page. */
  page?: number;
  /** The point in page space (PDF points), when over a page. */
  point?: Point;
}

export interface EngineEvents {
  change: LocalChange;
  selection: AnnotationInfo[];
  tool: ToolId;
  page: number;
  zoom: number;
  /** Annotations moved on screen (scroll, zoom, page change): anchored UI re-measures. */
  viewport: undefined;
}

export interface PdfEngine {
  zoom: {
    /** Percent, e.g. 125. */
    get(): number;
    fitMode(): FitMode | null;
    set(level: number | FitMode): void;
    zoomIn(): void;
    zoomOut(): void;
  };
  pages: {
    count(): number;
    /** 1-based. */
    current(): number;
    goTo(page: number): void;
  };
  /** Can change while the document is open (fixes viewer known issue 3). */
  setReadOnly(readOnly: boolean): void;
  setTool(tool: ToolId): void;
  getTool(): ToolId;
  /** Styles the next annotation drawn with `tool` takes. */
  setToolStyle(tool: ToolId, style: Partial<ToolStyle>): void;
  getToolStyle(tool: ToolId): Partial<ToolStyle>;
  hitTest(clientX: number, clientY: number): HitResult;
  select(ids: string[]): void;
  clearSelection(): void;
  getSelection(): AnnotationInfo[];
  get(id: string): AnnotationInfo | null;
  /** The annotation's box on screen, in window coordinates; null when it isn't laid out. */
  rectOf(id: string): DOMRect | null;
  /** Initial load: no undo step, no change events. */
  load(annotations: StoredAnnotation[], loadResource: ResourceLoader): Promise<void>;
  apply(change: RemoteChange, loadResource: ResourceLoader): Promise<void>;
  update(id: string, patch: Partial<ToolStyle> & { contents?: string }): Promise<void>;
  remove(ids: string[]): Promise<void>;
  /** Copies, selected after creation: 10 pt down-right, or with the first one's corner at `at`. Answers the new ids. */
  duplicate(ids: string[], at?: { page: number; point: Point }): Promise<string[]>;
  /** A text box at a page point with the Text tool's style, selected. Answers its id. */
  createText(page: number, point: Point): Promise<string | null>;
  /** Text selected in the document (not annotations). */
  hasTextSelection(): boolean;
  getSelectedText(): Promise<string>;
  reorder(id: string, to: 'front' | 'back'): Promise<void>;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  /** Rows to save for these annotations; those that no longer exist are left out. */
  serialize(ids: string[]): Promise<SerializedAnnotation[]>;
  /** The PDF with the annotations written in. */
  download(): Promise<Blob>;
  on<K extends keyof EngineEvents>(event: K, fn: (value: EngineEvents[K]) => void): () => void;
}

export interface PdfEngineViewProps {
  /** The PDF bytes. */
  file: Blob;
  readOnly: boolean;
  /** Written as the author of new annotations. */
  author: string | null;
  /** Dark document area around the pages. */
  dark: boolean;
  onReady: (engine: PdfEngine) => void;
  onError?: (error: unknown) => void;
  className?: string;
}
