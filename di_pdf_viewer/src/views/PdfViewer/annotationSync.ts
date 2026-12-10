import type { LocalChange, PdfEngine, StoredAnnotation } from '~/lib/pdf-engine';
import { annotationService } from '~/services/annotationService';
import { AnnotationOp, AnnotationsChangedEvent } from '~/services/types';

/**
 * Keeps one open file's annotations in step with the server (docs/design/pdf-engine-decision.md, section 4):
 * - remembers which annotations changed since the last save, and the version of each as the server last said;
 * - `save()` sends only those, uploading new image resources first;
 * - a 409 is a quiet merge: the server's row replaces ours and the save still counts as done (spec 9.1);
 * - a collaborator's saved change replaces ours too, and drops our unsaved change to that annotation.
 */
export function createAnnotationSync(pdfId: string, shared: string | null, engine: PdfEngine) {
  const versions = new Map<string, number>();
  const pending = new Map<string, LocalChange['type']>();
  // Resources the server has: those named by loaded rows, and those uploaded since.
  const uploaded = new Set<string>();
  let socketId: string | null = null;
  // While a history version is previewed, collaborators' changes wait here and apply when it ends (plan 7.4).
  let held: AnnotationsChangedEvent[] | null = null;

  const loadResource = (hash: string) => annotationService.getResource(pdfId, hash, shared);

  const remember = (row: StoredAnnotation) => {
    versions.set(row.id, row.version);
    Object.values(row.resources).forEach((hash) => uploaded.add(hash));
  };

  const applyServerRow = async (id: string, row: StoredAnnotation | null, version: number) => {
    versions.set(id, version);
    if (row) remember(row);
    await engine.apply(row ? { type: 'upsert', annotation: row } : { type: 'delete', id }, loadResource);
  };

  return {
    /** Puts the saved annotations on the open document, without an undo step. */
    async load(rows: StoredAnnotation[]) {
      rows.forEach(remember);
      await engine.load(rows, loadResource);
    },

    track(change: LocalChange) {
      pending.set(change.id, change.type);
    },

    hasChanges: () => pending.size > 0,

    setSocketId(id: string | null) {
      socketId = id;
    },

    async save(options?: { keepalive?: boolean }) {
      if (pending.size === 0) return;
      const batch = new Map(pending);
      pending.clear();
      try {
        const upserts = [...batch].filter(([, type]) => type === 'upsert').map(([id]) => id);
        const serialized = await engine.serialize(upserts);
        const found = new Set(serialized.map(({ row }) => row.id));
        const ops: AnnotationOp[] = [];

        for (const { row, resources } of serialized) {
          for (const [hash, bytes] of Object.entries(resources)) {
            if (uploaded.has(hash)) continue;
            await annotationService.uploadResource(pdfId, bytes, 'application/octet-stream', shared);
            uploaded.add(hash);
          }
          ops.push({ type: 'upsert', annotation: row, baseVersion: versions.get(row.id) ?? 0 });
        }
        // An annotation removed after it changed is saved as deleted; one the server never had is just dropped.
        for (const [id, type] of batch) {
          if (!versions.has(id)) continue;
          if (type === 'delete' || !found.has(id))
            ops.push({ type: 'delete', annotationId: id, baseVersion: versions.get(id) ?? 0 });
        }
        if (ops.length === 0) return;

        const results = await annotationService.saveBatch(pdfId, ops, {
          shared,
          socketId,
          keepalive: options?.keepalive,
        });
        for (const result of results) {
          if (result.status === 200) versions.set(result.annotationId, result.version);
          else if (!pending.has(result.annotationId)) {
            await applyServerRow(result.annotationId, result.current, result.version);
          }
        }
      } catch (error) {
        // Put the batch back, unless the same annotation changed again while it was in flight.
        for (const [id, type] of batch) if (!pending.has(id)) pending.set(id, type);
        throw error;
      }
    },

    /** Queues collaborators' changes instead of applying them (a preview is showing other rows). */
    hold() {
      held ??= [];
    },

    /** Applies what was queued since `hold`, in order, and goes back to applying changes as they come. */
    async release() {
      const queued = held ?? [];
      held = null;
      for (const event of queued) await this.applyRemote(event);
    },

    /** A collaborator's saved changes. */
    async applyRemote(event: AnnotationsChangedEvent) {
      if (event.pdfId !== pdfId) return;
      if (held) {
        held.push(event);
        return;
      }
      for (const op of event.ops) {
        const id = op.type === 'upsert' ? op.annotation.id : op.id;
        pending.delete(id);
        if (op.type === 'upsert') await applyServerRow(id, op.annotation, op.annotation.version);
        else await applyServerRow(id, null, op.version);
      }
    },
  };
}

export type AnnotationSync = ReturnType<typeof createAnnotationSync>;
