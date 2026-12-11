'use client';

import { localEngine } from '@embedpdf/engine';
import { AnnotationLayer, annotationPlugin, useAnnotation } from '@embedpdf/react/annotation';
import { historyPlugin, useHistory, useHistoryState } from '@embedpdf/react/history';
import { interactionPlugin, PagePointerSource, useInteraction } from '@embedpdf/react/interaction';
import { RenderLayer, renderPlugin } from '@embedpdf/react/render';
import { DocumentGate, useDocuments, Viewer } from '@embedpdf/react/runtime';
import { SearchLayer, searchPlugin, useSearch } from '@embedpdf/react/search';
import { SelectionLayer, selectionPlugin, useSelection } from '@embedpdf/react/selection';
import { Stage, stagePlugin, useStage } from '@embedpdf/react/stage';
import { useEffect, useMemo, useRef, useState } from 'react';

import { ARROW_LINE_ENDINGS, TOOL_DEFAULTS } from '../constants';
import { PdfEngineViewProps } from '../types';
import { createEngine } from './createEngine';

// One engine for the app: it boots PDFium in a worker on first use and is reused across files.
const engine = localEngine();

/** Lives inside the document gate: builds the facade once the document's capabilities resolve. */
function EngineBridge({
  readOnly,
  onReady,
  container,
}: Pick<PdfEngineViewProps, 'readOnly' | 'onReady'> & { container: React.RefObject<HTMLDivElement | null> }) {
  const annotation = useAnnotation();
  const stage = useStage();
  const history = useHistory();
  const interaction = useInteraction();
  const documents = useDocuments();
  const textSelection = useSelection();
  const search = useSearch();
  const canUndo = useHistoryState((state) => state.canUndo);
  const canRedo = useHistoryState((state) => state.canRedo);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  const [facade, setFacade] = useState<ReturnType<typeof createEngine> | null>(null);

  // Built and destroyed in the same effect, so a re-run (Strict Mode, a new capability) never leaves the app holding
  // a facade whose listeners are gone.
  useEffect(() => {
    if (!container.current) return undefined;
    const next = createEngine({
      annotation,
      stage,
      history,
      interaction,
      documents,
      textSelection,
      search,
      container: container.current,
    });
    next.setReadOnly(readOnlyRef.current);
    setFacade(next);
    onReadyRef.current(next);
    return () => next.destroy();
  }, [annotation, stage, history, interaction, documents, textSelection, search, container]);

  useEffect(() => {
    facade?.setReadOnly(readOnly);
  }, [facade, readOnly]);

  useEffect(() => {
    facade?.setHistoryState({ canUndo, canRedo });
  }, [facade, canUndo, canRedo]);

  return null;
}

/**
 * The PDF view: EmbedPDF's viewer with pages, text selection and annotations, and no UI of its own. The app draws
 * every control and talks to it through the `PdfEngine` handed to `onReady`.
 */
export default function EmbedPdfView({
  file,
  readOnly,
  author,
  dark,
  onReady,
  onError,
  className,
}: PdfEngineViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Init-only for the viewer: built once per mounted file.
  const plugins = useMemo(
    () => [
      stagePlugin(),
      renderPlugin(),
      interactionPlugin(),
      selectionPlugin(),
      historyPlugin(),
      // Highlights the term a search result linked here with (`?q=`).
      searchPlugin(),
      annotationPlugin({
        tools: [{ id: 'arrow', extends: 'line', defaults: { lineEndings: ARROW_LINE_ENDINGS } }, ...TOOL_DEFAULTS],
        // A new annotation is selected without opening the style editor (spec 8.1); the tool stays on (11.3).
        afterCreate: { select: true, tool: 'stay', editText: true },
      } as never),
    ],
    [],
  );
  const initialDocuments = useMemo(
    () => [
      { source: async () => ({ kind: 'bytes' as const, id: 'file', bytes: new Uint8Array(await file.arrayBuffer()) }) },
    ],
    [file],
  );

  return (
    <div ref={containerRef} className={className} data-theme={dark ? 'dark' : 'light'}>
      <Viewer
        engine={engine}
        plugins={plugins}
        initialDocuments={initialDocuments as never}
        identity={author ? { displayName: author } : null}
        renderError={(error) => {
          onError?.(error);
          return null;
        }}
      >
        <DocumentGate error={(failed) => (onError?.(failed), null)}>
          <Stage style={{ height: '100%', width: '100%' }}>
            {() => (
              <>
                <RenderLayer />
                <SearchLayer />
                <SelectionLayer />
                <AnnotationLayer />
                <PagePointerSource />
              </>
            )}
          </Stage>
          <EngineBridge readOnly={readOnly} onReady={onReady} container={containerRef} />
        </DocumentGate>
      </Viewer>
    </div>
  );
}
