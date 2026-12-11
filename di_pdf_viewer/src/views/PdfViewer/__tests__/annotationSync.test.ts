import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PdfEngine, StoredAnnotation } from '~/lib/pdf-engine';
import { annotationService } from '~/services/annotationService';

import { createAnnotationSync } from '../annotationSync';

vi.mock('~/services/annotationService', () => ({
  annotationService: { saveBatch: vi.fn(), uploadResource: vi.fn(), getResource: vi.fn() },
}));

const saveBatch = vi.mocked(annotationService.saveBatch);
const uploadResource = vi.mocked(annotationService.uploadResource);

const row = (id: string, version = 1, resources: Record<string, string> = {}): StoredAnnotation => ({
  id,
  page: 1,
  data: { nm: id },
  resources,
  version,
});

const makeEngine = () =>
  ({
    load: vi.fn().mockResolvedValue(undefined),
    apply: vi.fn().mockResolvedValue(undefined),
    serialize: vi.fn(async (ids: string[]) =>
      ids.map((id) => ({ row: { id, page: 1, data: { nm: id }, resources: {} }, resources: {} })),
    ),
  }) as unknown as PdfEngine & { apply: ReturnType<typeof vi.fn>; serialize: ReturnType<typeof vi.fn> };

describe('createAnnotationSync', () => {
  beforeEach(() => {
    saveBatch.mockReset();
    uploadResource.mockReset();
  });

  it('sends only changed annotations, at the version last loaded', async () => {
    const engine = makeEngine();
    const sync = createAnnotationSync('pdf-1', null, engine);
    await sync.load([row('a', 3), row('b', 1)]);
    saveBatch.mockResolvedValue([{ annotationId: 'a', status: 200, version: 4 }]);

    sync.track({ type: 'upsert', id: 'a' });
    await sync.save();

    expect(saveBatch).toHaveBeenCalledWith(
      'pdf-1',
      [{ type: 'upsert', annotation: expect.objectContaining({ id: 'a' }), baseVersion: 3 }],
      expect.anything(),
    );
    expect(sync.hasChanges()).toBe(false);

    // The next save builds on the version the server answered.
    sync.track({ type: 'delete', id: 'a' });
    saveBatch.mockResolvedValue([{ annotationId: 'a', status: 200, version: 5 }]);
    await sync.save();
    expect(saveBatch.mock.calls[1][1]).toEqual([{ type: 'delete', annotationId: 'a', baseVersion: 4 }]);
  });

  it('saves an annotation that no longer exists as deleted', async () => {
    const engine = makeEngine();
    engine.serialize.mockResolvedValue([]);
    const sync = createAnnotationSync('pdf-1', null, engine);
    await sync.load([row('gone', 2)]);
    saveBatch.mockResolvedValue([{ annotationId: 'gone', status: 200, version: 3 }]);

    sync.track({ type: 'upsert', id: 'gone' });
    await sync.save();
    expect(saveBatch.mock.calls[0][1]).toEqual([{ type: 'delete', annotationId: 'gone', baseVersion: 2 }]);
  });

  it('sends nothing for an annotation removed before it was ever saved', async () => {
    const engine = makeEngine();
    const sync = createAnnotationSync('pdf-1', null, engine);
    await sync.load([]);

    sync.track({ type: 'upsert', id: 'stroke', created: true });
    sync.track({ type: 'delete', id: 'stroke' });
    await sync.save();

    expect(saveBatch).not.toHaveBeenCalled();
    expect(sync.hasChanges()).toBe(false);
  });

  it('applies the server row on a 409 (quiet merge)', async () => {
    const engine = makeEngine();
    const sync = createAnnotationSync('pdf-1', null, engine);
    const current = row('a', 7);
    saveBatch.mockResolvedValue([{ annotationId: 'a', status: 409, version: 7, current }]);

    sync.track({ type: 'upsert', id: 'a' });
    await expect(sync.save()).resolves.toBeUndefined();
    expect(engine.apply).toHaveBeenCalledWith({ type: 'upsert', annotation: current }, expect.any(Function));
  });

  it('keeps the changes for the next try when the request fails', async () => {
    const engine = makeEngine();
    const sync = createAnnotationSync('pdf-1', null, engine);
    saveBatch.mockRejectedValue(new TypeError('Failed to fetch'));

    sync.track({ type: 'upsert', id: 'a' });
    await expect(sync.save()).rejects.toThrow('Failed to fetch');
    expect(sync.hasChanges()).toBe(true);
  });

  it('uploads a new resource once, and skips ones the server already has', async () => {
    const engine = makeEngine();
    engine.serialize.mockResolvedValue([
      { row: { id: 'img', page: 1, data: {}, resources: { image: 'h1' } }, resources: { h1: new Uint8Array([1]) } },
      { row: { id: 'old', page: 1, data: {}, resources: { image: 'h0' } }, resources: { h0: new Uint8Array([0]) } },
    ]);
    const sync = createAnnotationSync('pdf-1', null, engine);
    await sync.load([row('old', 1, { image: 'h0' })]);
    saveBatch.mockResolvedValue([]);

    sync.track({ type: 'upsert', id: 'img' });
    sync.track({ type: 'upsert', id: 'old' });
    await sync.save();
    expect(uploadResource).toHaveBeenCalledTimes(1);
  });

  it("applies a collaborator's change and drops our unsaved change to it", async () => {
    const engine = makeEngine();
    const sync = createAnnotationSync('pdf-1', null, engine);
    sync.track({ type: 'upsert', id: 'a' });

    await sync.applyRemote({ pdfId: 'pdf-1', by: 'other', ops: [{ type: 'delete', id: 'a', version: 2 }] });
    expect(engine.apply).toHaveBeenCalledWith({ type: 'delete', id: 'a' }, expect.any(Function));
    expect(sync.hasChanges()).toBe(false);
  });

  it('holds collaborators’ changes during a preview and applies them in order on release', async () => {
    const engine = makeEngine();
    const sync = createAnnotationSync('pdf-1', null, engine);
    sync.hold();
    await sync.applyRemote({ pdfId: 'pdf-1', ops: [{ type: 'upsert', annotation: row('a1', 2) }], by: null });
    await sync.applyRemote({ pdfId: 'pdf-1', ops: [{ type: 'delete', id: 'a1', version: 3 }], by: null });
    expect(engine.apply).not.toHaveBeenCalled();

    await sync.release();
    expect(engine.apply.mock.calls.map(([change]) => change.type)).toEqual(['upsert', 'delete']);

    await sync.applyRemote({ pdfId: 'pdf-1', ops: [{ type: 'upsert', annotation: row('a2', 1) }], by: null });
    expect(engine.apply).toHaveBeenCalledTimes(3);
  });
});
