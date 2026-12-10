import { Types } from 'mongoose';

import { decodeCursor, encodeCursor, groupEntries } from './annotation-history.grouping';
import { RevisionRecord } from './annotation-history.types';

const MINUTE = 60_000;
const GROUP_MS = 10 * MINUTE;
const start = new Date('2026-12-10T14:00:00Z').getTime();

const revision = (overrides: Partial<RevisionRecord> & { at: number }): RevisionRecord => {
  const { at, ...rest } = overrides;
  return {
    _id: new Types.ObjectId(),
    pdfId: 'pdf1',
    annotationId: 'a1',
    version: 1,
    type: 'update',
    page: 1,
    data: {},
    resources: {},
    order: 0,
    subtype: 'highlight',
    userId: 'u1',
    userName: 'Vu Le',
    batchId: 'b1',
    createdAt: new Date(start + at * MINUTE),
    ...rest,
  };
};

describe('groupEntries', () => {
  it('joins one person’s saves within 10 minutes, and splits on another person or a longer gap', () => {
    // Newest first, as the log is read.
    const log = [
      revision({ at: 30, batchId: 'b4', userId: 'u1', annotationId: 'a4' }),
      revision({ at: 25, batchId: 'b3', userId: 'u2', userName: 'Gia Bao', annotationId: 'a3', type: 'delete' }),
      revision({ at: 9, batchId: 'b2', annotationId: 'a2', type: 'create', page: 3 }),
      revision({ at: 1, batchId: 'b1', annotationId: 'a1' }),
    ];
    const entries = groupEntries(log, GROUP_MS);

    expect(entries.map((entry) => entry.batchIds)).toEqual([['b4'], ['b3'], ['b2', 'b1']]);
    expect(entries[1]).toEqual(
      expect.objectContaining({ userName: 'Gia Bao', counts: { created: 0, updated: 0, deleted: 1, restored: 0 } }),
    );
    expect(entries[2]).toEqual(
      expect.objectContaining({
        id: log[2]._id.toString(),
        from: log[3].createdAt.toISOString(),
        to: log[2].createdAt.toISOString(),
        pages: [1, 3],
        counts: { created: 1, updated: 1, deleted: 0, restored: 0 },
      }),
    );
  });

  it('never splits a batch, lists each annotation once with its newest change, and skips base revisions', () => {
    const log = [
      revision({ at: 40, batchId: 'b1', annotationId: 'a1', type: 'update' }),
      revision({ at: 20, batchId: 'b1', annotationId: 'a1', type: 'create' }),
      revision({ at: 0, batchId: 'base-a9', annotationId: 'a9', type: 'base' }),
    ];
    const [entry, ...rest] = groupEntries(log, GROUP_MS);
    expect(rest).toHaveLength(0);
    expect(entry.changes).toEqual([expect.objectContaining({ annotationId: 'a1', type: 'update' })]);
  });
});

describe('history cursor', () => {
  it('round-trips, and refuses junk', () => {
    const position = { createdAt: new Date(start), id: new Types.ObjectId() };
    const decoded = decodeCursor(encodeCursor(position));
    expect(decoded.createdAt.getTime()).toBe(start);
    expect(decoded.id.toString()).toBe(position.id.toString());
    expect(() => decodeCursor('nope')).toThrow('Invalid history cursor');
  });
});
