import type { useAnnotation } from '@embedpdf/react/annotation';
import type { useHistory } from '@embedpdf/react/history';
import type { useInteraction } from '@embedpdf/react/interaction';
import type { useDocuments } from '@embedpdf/react/runtime';
import type { useSearch } from '@embedpdf/react/search';
import type { useSelection } from '@embedpdf/react/selection';
import type { useStage } from '@embedpdf/react/stage';

import {
  BUNDLE_FORMAT,
  BUNDLE_VERSION,
  DUPLICATE_OFFSET,
  ENGINE_TOOL_IDS,
  KIND_BY_SUBTYPE,
  MAX_ZOOM,
  MIN_ZOOM,
  NOTE_SIZE,
  TEXT_BOX_SIZE,
  ARMED_IMAGE_TOOL,
} from '../constants';
import {
  AnnotationInfo,
  EngineEvents,
  FitMode,
  ImageToolId,
  PdfEngine,
  PlacedImage,
  Point,
  RemoteChange,
  ResourceLoader,
  SerializedAnnotation,
  StoredAnnotation,
  ToolId,
  ToolStyle,
} from '../types';

type AnnotationApi = ReturnType<typeof useAnnotation>;
type StageApi = ReturnType<typeof useStage>;
type HistoryApi = ReturnType<typeof useHistory>;
type InteractionApi = ReturnType<typeof useInteraction>;
type DocumentsApi = ReturnType<typeof useDocuments>;
type TextSelectionApi = ReturnType<typeof useSelection>;
type SearchApi = ReturnType<typeof useSearch>;

/** The engine's refs, as far as this adapter reads them. */
interface PageRef {
  kind: 'objectNumber';
  objectNumber: number;
}
type AnnotationRef =
  | { kind: 'objectNumber'; page: PageRef; objectNumber: number }
  | { kind: 'baseIndex'; page: PageRef; baseIndex: number };

/** The fields of an engine annotation record this adapter reads. */
interface EngineAnnotation {
  ref: AnnotationRef;
  page: PageRef;
  subtype: string;
  nm: string | null;
  contents: string | null;
  author: string | null;
  color?: string | null;
  interiorColor?: string | null;
  strokeWidth?: number;
  opacity?: number;
  fontFamily?: string | null;
  fontSize?: number | null;
  fontColor?: string | null;
  lineEndings?: { start: string; end: string } | null;
  rect?: { x: number; y: number; width: number; height: number };
}

interface BundleItem {
  data: EngineAnnotation;
  resources: Record<string, string>;
}

interface Bundle {
  format: typeof BUNDLE_FORMAT;
  version: typeof BUNDLE_VERSION;
  pages: { page: PageRef; position: number; size: { width: number; height: number } }[];
  items: BundleItem[];
  resources: Record<string, Uint8Array>;
}

const IMAGE_TOOLS = new Set<ToolId>(['signature', 'stamp', 'imageStamp']);

const toStampInput = (image: PlacedImage) => ({
  source: image.bytes,
  targetWidth: image.width,
  name: image.name,
  intrinsicSize: { width: image.pixelWidth, height: image.pixelHeight },
});

export interface EngineDeps {
  annotation: AnnotationApi;
  stage: StageApi;
  history: HistoryApi;
  interaction: InteractionApi;
  documents: DocumentsApi;
  textSelection: TextSelectionApi;
  search: SearchApi;
  /** The element the stage fills: viewport coordinates are relative to it. */
  container: HTMLElement;
}

const refKey = (ref: AnnotationRef) => {
  const local = ref.kind === 'objectNumber' ? String(ref.objectNumber) : `b${ref.baseIndex}`;
  return `${ref.page.objectNumber}:${local}`;
};

const toHex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');

const sha256 = async (bytes: Uint8Array) =>
  toHex(await crypto.subtle.digest('SHA-256', bytes as unknown as ArrayBuffer));

/** The patch fields the engine knows, from our style names. Undefined values are left out. */
function toEnginePatch(patch: Partial<ToolStyle> & { contents?: string }) {
  const fields: Record<string, unknown> = {
    color: patch.color,
    interiorColor: patch.fill,
    strokeWidth: patch.strokeWidth,
    opacity: patch.opacity,
    fontFamily: patch.fontFamily,
    fontSize: patch.fontSize,
    fontColor: patch.fontColor,
    contents: patch.contents,
  };
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
}

/**
 * Builds the app's `PdfEngine` over EmbedPDF's capabilities for one open document. Every EmbedPDF call the app makes
 * goes through here, so the rest of the app never sees EmbedPDF's types.
 */
export function createEngine({
  annotation,
  stage,
  history,
  interaction,
  documents,
  textSelection,
  search,
  container,
}: EngineDeps) {
  const listeners = new Map<keyof EngineEvents, Set<(value: never) => void>>();
  const idByRef = new Map<string, string>();
  const toolStyles = new Map<ToolId, Partial<ToolStyle>>();
  const cleanups: (() => void)[] = [];
  let tool: ToolId = 'select';
  // Load and remote changes run with this above 0, so their events are not reported as the user's changes.
  let applyingDepth = 0;
  // Ids on the document as of the last event: undo and redo of a delete arrive as a re-read, not a create, so a re-read
  // is compared against this. Off until the saved rows are loaded, so the PDF's own annotations aren't saved as rows.
  let knownIds = new Set<string>();
  let tracking = false;

  const emit = <K extends keyof EngineEvents>(event: K, value: EngineEvents[K]) =>
    listeners.get(event)?.forEach((fn) => (fn as (v: EngineEvents[K]) => void)(value));

  const list = () => annotation.list() as unknown as EngineAnnotation[];
  const pageNumberOf = (page: PageRef) => documents.getPageIndex(page as never) + 1;
  const findById = (id: string) => list().find((item) => item.nm === id) ?? null;
  const remember = (item: EngineAnnotation) => {
    if (item.nm) idByRef.set(refKey(item.ref), item.nm);
  };

  const toInfo = (item: EngineAnnotation): AnnotationInfo => {
    let kind = KIND_BY_SUBTYPE[item.subtype] ?? 'other';
    if (kind === 'line' && item.lineEndings && item.lineEndings.end !== 'none') kind = 'arrow';
    return {
      id: item.nm ?? refKey(item.ref),
      page: pageNumberOf(item.page),
      kind,
      contents: item.contents ?? null,
      author: item.author ?? null,
      style: {
        color: item.color ?? null,
        fill: item.interiorColor ?? null,
        strokeWidth: item.strokeWidth,
        opacity: item.opacity,
        fontFamily: item.fontFamily ?? undefined,
        fontSize: item.fontSize ?? undefined,
        fontColor: item.fontColor ?? undefined,
      },
    };
  };

  const getSelection = () => (annotation.selection.getSelected() as unknown as EngineAnnotation[]).map(toInfo);

  const withoutEvents = async <T>(work: () => Promise<T>) => {
    applyingDepth += 1;
    try {
      return await work();
    } finally {
      applyingDepth -= 1;
    }
  };

  const toBundle = async (rows: StoredAnnotation[], loadResource: ResourceLoader): Promise<Bundle> => {
    const pages = documents.listPages() as unknown as { ref: PageRef; size: { width: number; height: number } }[];
    const bundle: Bundle = { format: BUNDLE_FORMAT, version: BUNDLE_VERSION, pages: [], items: [], resources: {} };
    const usedPages = new Set<number>();
    for (const row of rows) {
      const page = pages[row.page - 1];
      if (!page) continue;
      if (!usedPages.has(row.page)) {
        usedPages.add(row.page);
        bundle.pages.push({ page: (row.data as EngineAnnotation).page, position: row.page - 1, size: page.size });
      }
      for (const hash of Object.values(row.resources)) {
        bundle.resources[hash] ??= await loadResource(hash);
      }
      bundle.items.push({ data: row.data as EngineAnnotation, resources: row.resources });
    }
    return bundle;
  };

  const importRows = async (rows: StoredAnnotation[], loadResource: ResourceLoader) => {
    if (rows.length === 0) return;
    const bundle = await toBundle(rows, loadResource);
    const result = await annotation.import(bundle as never, {
      history: false,
      attribution: 'restore',
      pages: 'by-position',
    });
    (result.annotations as unknown as EngineAnnotation[]).forEach(remember);
  };

  // Local changes: the user's own adds, changes and deletes (undo and redo included).
  cleanups.push(
    annotation.onCreated(({ annotation: created, origin }) => {
      const item = created as unknown as EngineAnnotation;
      remember(item);
      if (item.nm) knownIds.add(item.nm);
      if (applyingDepth === 0 && origin.kind === 'local' && item.nm) {
        emit('change', { type: 'upsert', id: item.nm, created: true });
      }
    }),
    annotation.onUpdated(({ annotation: updated, origin }) => {
      const item = updated as unknown as EngineAnnotation;
      remember(item);
      if (applyingDepth === 0 && origin.kind === 'local' && item.nm) emit('change', { type: 'upsert', id: item.nm });
    }),
    annotation.onDeleted(({ refs, origin }) => {
      for (const ref of refs as unknown as AnnotationRef[]) {
        const id = idByRef.get(refKey(ref));
        idByRef.delete(refKey(ref));
        if (id) knownIds.delete(id);
        if (id && applyingDepth === 0 && origin.kind === 'local') emit('change', { type: 'delete', id });
      }
    }),
    annotation.onSelectionChanged(() => emit('selection', getSelection())),
    interaction.onToolChanged(() => {
      // The engine goes back to the pointer by itself (Esc, or after placing an image); keep our id in step.
      const engineTool = interaction.getActiveToolId();
      const placing = IMAGE_TOOLS.has(tool);
      if (placing && engineTool === ARMED_IMAGE_TOOL) return;
      if (placing || ENGINE_TOOL_IDS[tool] !== engineTool) {
        tool = (Object.keys(ENGINE_TOOL_IDS) as ToolId[]).find((id) => ENGINE_TOOL_IDS[id] === engineTool) ?? 'select';
        emit('tool', tool);
      }
    }),
    stage.onPageChanged(({ pageIndex }) => emit('page', pageIndex + 1)),
    stage.onZoomChanged(({ level }) => {
      emit('zoom', Math.round(level * 100));
      emit('viewport', undefined);
    }),
    stage.onCameraChanged(() => emit('viewport', undefined)),
  );
  list().forEach(remember);

  const currentIds = () => new Set(list().flatMap((item) => (item.nm ? [item.nm] : [])));
  cleanups.push(
    annotation.onResynced(() => {
      list().forEach(remember);
      const now = currentIds();
      if (tracking && applyingDepth === 0) {
        now.forEach((id) => !knownIds.has(id) && emit('change', { type: 'upsert', id }));
        knownIds.forEach((id) => !now.has(id) && emit('change', { type: 'delete', id }));
      }
      knownIds = now;
    }),
  );

  const engine: PdfEngine & { destroy: () => void } = {
    zoom: {
      get: () => Math.round(stage.getZoomLevel() * 100),
      fitMode: () => {
        const mode = stage.getZoomMode();
        if (mode === 'fit-width') return 'fitWidth';
        if (mode === 'fit-page') return 'fitPage';
        return null;
      },
      set: (level: number | FitMode) => {
        if (level === 'fitWidth') stage.fitWidth();
        else if (level === 'fitPage') stage.fitPage();
        else stage.zoomTo(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, level / 100)));
      },
      zoomIn: () => stage.zoomIn(),
      zoomOut: () => stage.zoomOut(),
    },
    pages: {
      count: () => stage.getPageCount(),
      current: () => stage.getCurrentPageIndex() + 1,
      goTo: (page: number) => stage.goToPage(Math.max(0, page - 1)),
    },
    find: async (text: string, page?: number) => {
      if (!text.trim() || !search.canSearch()) return false;
      const from = page ? Math.max(0, page - 1) : undefined;
      const result = await search.search({ text: text.trim() }, from === undefined ? undefined : { from });
      if (result.status !== 'complete' || result.hitCount === 0) return false;
      // Prefer a match on the page the link pointed at; otherwise the first one after it.
      const onPage = from === undefined ? [] : search.listHits({ page: from });
      search.goToHit(onPage[0] ?? 0);
      return true;
    },
    clearFind: () => search.clear(),
    setReadOnly: (readOnly: boolean) => {
      annotation.updateSettings({ editable: !readOnly } as never);
      if (readOnly) engine.setTool('select');
    },
    setTool: (next: ToolId) => {
      if (annotation.stamps.isArmed()) annotation.stamps.disarm();
      tool = next;
      const engineTool = ENGINE_TOOL_IDS[next];
      if (interaction.getActiveToolId() !== engineTool) interaction.activateTool(engineTool);
      emit('tool', next);
    },
    getTool: () => tool,
    setToolStyle: (target: ToolId, style: Partial<ToolStyle>) => {
      toolStyles.set(target, { ...toolStyles.get(target), ...style });
      const engineTool = ENGINE_TOOL_IDS[target];
      if (engineTool !== 'pointer') annotation.tools.updateDefaults(engineTool, toEnginePatch(style));
    },
    getToolStyle: (target: ToolId) => {
      const engineTool = ENGINE_TOOL_IDS[target];
      const defaults = (
        engineTool === 'pointer' ? {} : annotation.tools.getDefaults(engineTool)
      ) as Partial<EngineAnnotation>;
      const known: Partial<ToolStyle> = {
        color: defaults.color,
        fill: defaults.interiorColor,
        strokeWidth: defaults.strokeWidth,
        opacity: defaults.opacity,
        fontFamily: defaults.fontFamily ?? undefined,
        fontSize: defaults.fontSize ?? undefined,
        fontColor: defaults.fontColor ?? undefined,
      };
      const set = Object.fromEntries(Object.entries(known).filter(([, value]) => value !== undefined));
      return { ...set, ...toolStyles.get(target) };
    },
    hitTest: (clientX: number, clientY: number) => {
      const box = container.getBoundingClientRect();
      const hit = stage.getPageAt({ x: clientX - box.left, y: clientY - box.top });
      if (!hit) return {};
      const found = annotation.getAt(hit.ref, hit.point) as unknown as EngineAnnotation | null;
      return {
        page: pageNumberOf(hit.ref as unknown as PageRef),
        point: hit.point,
        annotationId: found?.nm ?? undefined,
      };
    },
    select: (ids: string[]) => {
      const refs = ids
        .map(findById)
        .filter((item): item is EngineAnnotation => !!item)
        .map((item) => item.ref);
      annotation.selection.select(refs as never);
    },
    clearSelection: () => annotation.selection.clear(),
    getSelection,
    get: (id: string) => {
      const item = findById(id);
      return item ? toInfo(item) : null;
    },
    rectOf: (id: string) => {
      const item = findById(id);
      if (!item?.rect) return null;
      const rect = stage.pageRectToViewport(item.page as never, item.rect as never) as unknown as {
        x: number;
        y: number;
        width: number;
        height: number;
      } | null;
      if (!rect) return null;
      const box = container.getBoundingClientRect();
      return new DOMRect(box.left + rect.x, box.top + rect.y, rect.width, rect.height);
    },
    load: async (rows: StoredAnnotation[], loadResource: ResourceLoader) => {
      await withoutEvents(() => importRows(rows, loadResource));
      knownIds = currentIds();
      tracking = true;
    },
    apply: (change: RemoteChange, loadResource: ResourceLoader) =>
      withoutEvents(async () => {
        const id = change.type === 'delete' ? change.id : change.annotation.id;
        const existing = findById(id);
        if (existing) await annotation.delete(existing.ref as never);
        if (change.type === 'upsert') await importRows([change.annotation], loadResource);
        knownIds = currentIds();
      }),
    update: async (id: string, patch: Partial<ToolStyle> & { contents?: string }) => {
      const item = findById(id);
      if (item) await annotation.update(item.ref as never, toEnginePatch(patch) as never);
    },
    remove: async (ids: string[]) => {
      for (const id of ids) {
        const item = findById(id);
        if (item) await annotation.delete(item.ref as never);
      }
    },
    duplicate: async (ids: string[], at?: { page: number; point: Point }) => {
      const items = ids.map(findById).filter((item): item is EngineAnnotation => !!item);
      if (items.length === 0) return [];
      const first = items[0].rect;
      const offset =
        at && first
          ? { x: at.point.x - first.x, y: at.point.y - first.y }
          : { x: DUPLICATE_OFFSET, y: DUPLICATE_OFFSET };
      const result = await annotation.duplicate(
        items.map((item) => item.ref) as never,
        { select: true, offset, ...(at ? { page: at.page - 1 } : {}) } as never,
      );
      return (result.annotations as unknown as EngineAnnotation[]).map((item) => item.nm ?? refKey(item.ref));
    },
    createText: async (page: number, point: Point) => {
      const draft = { subtype: 'free-text', rect: { ...point, ...TEXT_BOX_SIZE } };
      const { annotation: created } = await annotation.create(page - 1, draft as never, undefined, {
        tool: 'free-text',
        select: true,
      });
      // Start typing in it, as a click with the Text tool does (spec 7.3).
      annotation.text.begin(created.ref);
      return (created as unknown as EngineAnnotation).nm;
    },
    armImage: async (target: ImageToolId, image: PlacedImage) => {
      tool = target;
      await annotation.stamps.arm(toStampInput(image));
      emit('tool', target);
    },
    isPlacing: () => annotation.stamps.isArmed(),
    placeImage: async (page: number, point: Point, image: PlacedImage) => {
      const { annotation: placed } = await annotation.stamps.place(toStampInput(image), {
        page: page - 1,
        center: point,
        targetWidth: image.width,
        select: true,
      });
      return (placed as unknown as EngineAnnotation).nm;
    },
    createNote: async (page: number, point: Point) => {
      const draft = { subtype: 'text', rect: { ...point, ...NOTE_SIZE } };
      const { annotation: created } = await annotation.create(page - 1, draft as never, undefined, {
        tool: 'note',
        select: true,
      });
      return (created as unknown as EngineAnnotation).nm;
    },
    eraseAt: async (clientX: number, clientY: number) => {
      const box = container.getBoundingClientRect();
      const hit = stage.getPageAt({ x: clientX - box.left, y: clientY - box.top });
      if (!hit) return false;
      const found = annotation.getAt(hit.ref, hit.point) as unknown as EngineAnnotation | null;
      if (!found || found.subtype !== 'ink') return false;
      await annotation.delete(found.ref as never);
      return true;
    },
    hasTextSelection: () => textSelection.hasSelection(),
    getSelectedText: () => textSelection.readText(),
    reorder: async (id: string, to: 'front' | 'back') => {
      const item = findById(id);
      if (item) await annotation.reorder([item.ref] as never, to === 'front' ? 'end' : 'start');
    },
    undo: () => history.undo(),
    redo: () => history.redo(),
    canUndo: () => history.canUndo(),
    canRedo: () => history.canRedo(),
    serialize: async (ids: string[]) => {
      const items = ids.map(findById).filter((item): item is EngineAnnotation => !!item);
      if (items.length === 0) return [];
      const bundle = (await annotation.export({ refs: items.map((item) => item.ref) } as never)) as unknown as Bundle;
      const wanted = new Set(ids);
      const out: SerializedAnnotation[] = [];
      for (const item of bundle.items) {
        const id = item.data.nm;
        if (!id || !wanted.has(id)) continue;
        const resources: Record<string, string> = {};
        const bytes: Record<string, Uint8Array> = {};
        for (const [role, resourceId] of Object.entries(item.resources)) {
          const data = bundle.resources[resourceId];
          if (!data) continue;
          const hash = await sha256(data);
          resources[role] = hash;
          bytes[hash] = data;
        }
        out.push({ row: { id, page: pageNumberOf(item.data.page), data: item.data, resources }, resources: bytes });
      }
      return out;
    },
    download: async () => new Blob([(await documents.download()) as BlobPart], { type: 'application/pdf' }),
    on: (event, fn) => {
      const set = listeners.get(event) ?? new Set();
      set.add(fn as (value: never) => void);
      listeners.set(event, set);
      return () => set.delete(fn as (value: never) => void);
    },
    destroy: () => {
      cleanups.forEach((cleanup) => cleanup());
      listeners.clear();
    },
  };

  return engine;
}
