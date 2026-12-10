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

/** Tools that place a picture: a saved signature, a preset stamp or an uploaded image (spec 11.7, 11.8). */
export type ImageToolId = 'signature' | 'stamp' | 'imageStamp';

/** A picture to place: PNG or JPEG bytes, its width on the page in points, and its pixel size (for the aspect). */
export interface PlacedImage {
  bytes: Uint8Array;
  width: number;
  pixelWidth: number;
  pixelHeight: number;
  /** Stored as the annotation's name, e.g. "Signature" or "APPROVED". */
  name: string;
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
  /** When it was last changed (ISO), as the engine records it; null when the PDF didn't say. */
  modified: string | null;
  /** Its box on the page, in PDF points from the page's top-left; null when the engine has none. */
  rect: PageRect | null;
}

export interface PageRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Whether undo and redo can run (the tool rail's buttons follow it). */
export interface HistoryState {
  canUndo: boolean;
  canRedo: boolean;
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
  /** Drawing order on its page: higher is in front. Absent on rows saved before it existed. */
  order?: number;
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
  /** Undo / redo availability changed. */
  history: HistoryState;
  /**
   * The set of annotations changed, whoever changed it: a load, a remote or 409 row, a preview, or the user. `change`
   * leaves loads and remote rows out on purpose (it feeds saving); lists use this one.
   */
  annotations: undefined;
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
  /**
   * Highlights every match of `text` in the document and reveals one: the first on `page` (1-based) when given,
   * otherwise the first after it. Resolves false when nothing matches or the PDF has no text layer.
   */
  find(text: string, page?: number): Promise<boolean>;
  /** Removes the highlights `find` drew. */
  clearFind(): void;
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
  /** Every annotation, sorted by page, then top to bottom, then left to right. */
  list(): AnnotationInfo[];
  /** Goes to the annotation's page and centres it; selects it unless `select` is false. Works read-only too. */
  focus(id: string, options?: { select?: boolean }): void;
  /** The document text under a text markup (highlight, underline, strikeout, squiggly); '' when there is none. */
  getTextOf(id: string): Promise<string>;
  /** Whether a page (1-based) has selectable text. Cached per page. */
  pageHasText(page: number): Promise<boolean>;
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
  /** Arms `tool`: a ghost of the image follows the pointer and a click places it. Placing goes back to Select. */
  armImage(tool: ImageToolId, image: PlacedImage): Promise<void>;
  /** True while an armed image follows the pointer. */
  isPlacing(): boolean;
  /** Places an image centred on a page point, selected. Answers its id. */
  placeImage(page: number, point: Point, image: PlacedImage): Promise<string | null>;
  /** A sticky note at a page point. Answers its id. */
  createNote(page: number, point: Point): Promise<string | null>;
  /** The eraser: deletes the ink stroke under a window point, if any. Answers whether it deleted one. */
  eraseAt(clientX: number, clientY: number): Promise<boolean>;
  /** Text selected in the document (not annotations). */
  hasTextSelection(): boolean;
  getSelectedText(): Promise<string>;
  reorder(id: string, to: 'front' | 'back'): Promise<void>;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  /**
   * Shows `rows` instead of the current annotations, read-only, until `endPreview`. Adds no `change` event; the undo
   * history is cleared when the preview ends, since the document was swapped under it.
   */
  preview(rows: StoredAnnotation[], loadResource: ResourceLoader): Promise<void>;
  /** Puts the current annotations back after `preview`. */
  endPreview(): Promise<void>;
  isPreviewing(): boolean;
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
