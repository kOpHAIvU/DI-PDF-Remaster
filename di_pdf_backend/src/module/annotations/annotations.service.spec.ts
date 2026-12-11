import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';

import { AwsService } from '@/aws/aws.service';
import { PdfCollabGateway } from '@/common/gateway/gateway.module';

import { AnnotationHistoryService } from './annotation-history.service';
import { AnnotationsService } from './annotations.service';
import { Annotation } from './schemas/annotation.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { PdfFileDocument } from '../pdf-files/file-access.types';
import { SearchIndexQueue } from '../search/search-queue.service';
import { User } from '../user/schemas/user.schema';

const owner = new Types.ObjectId();
const linh = new Types.ObjectId();
const file = {
  _id: { toString: () => 'pdf1' },
  ownerId: owner,
  sharedWith: [{ userId: linh, access: 'Edit' }],
} as unknown as PdfFileDocument;
const lean = (value: unknown) => ({ lean: jest.fn().mockResolvedValue(value) });
const row = (overrides: Partial<Annotation> = {}): Annotation => ({
  pdfId: 'pdf1',
  annotationId: 'a1',
  page: 1,
  data: { subtype: 'square' },
  resources: {},
  resourceHashes: [],
  version: 1,
  updatedBy: 'u1',
  deletedAt: null,
  ...overrides,
});

describe('AnnotationsService', () => {
  let service: AnnotationsService;
  let model: Record<string, jest.Mock>;
  let gateway: { emitAnnotationsChanged: jest.Mock; emitHistoryChanged: jest.Mock };
  let history: Record<string, jest.Mock>;
  let notifications: { notify: jest.Mock };
  let userModel: Record<string, jest.Mock>;

  beforeEach(async () => {
    model = { find: jest.fn(), findOneAndUpdate: jest.fn(), findOne: jest.fn(), exists: jest.fn() };
    gateway = { emitAnnotationsChanged: jest.fn(), emitHistoryChanged: jest.fn() };
    history = {
      keepBase: jest.fn().mockResolvedValue(undefined),
      record: jest.fn().mockResolvedValue(undefined),
      stateAt: jest.fn(),
      rowToRestore: jest.fn(),
      namesResource: jest.fn().mockResolvedValue(false),
    };
    notifications = { notify: jest.fn().mockResolvedValue(undefined) };
    userModel = {
      findById: jest.fn().mockReturnValue(lean({ fullName: 'Vu Le' })),
      find: jest.fn().mockReturnValue({
        select: () =>
          lean([
            { _id: owner, fullName: 'Vu Le' },
            { _id: linh, fullName: 'Linh Tran' },
          ]),
      }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnnotationsService,
        { provide: getModelToken(Annotation.name), useValue: model },
        { provide: AwsService, useValue: { uploadFile: jest.fn(), getFile: jest.fn() } },
        { provide: PdfCollabGateway, useValue: gateway },
        { provide: SearchIndexQueue, useValue: { notesChanged: jest.fn().mockResolvedValue(undefined) } },
        { provide: AnnotationHistoryService, useValue: history },
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: NotificationsService, useValue: notifications },
      ],
    }).compile();
    service = module.get(AnnotationsService);
  });

  it('lists live rows only, skipping old XFDF documents', async () => {
    model.find.mockReturnValue(lean([row()]));
    await expect(service.list(file)).resolves.toEqual([
      { id: 'a1', page: 1, data: { subtype: 'square' }, resources: {}, version: 1, order: 0 },
    ]);
    expect(model.find).toHaveBeenCalledWith({ pdfId: 'pdf1', annotationId: { $exists: true }, deletedAt: null });
  });

  it('saves an upsert at its base version and tells collaborators, leaving the editor out', async () => {
    model.findOneAndUpdate.mockReturnValue(lean(row({ version: 2 })));
    const annotation = { id: 'a1', page: 1, data: {}, resources: {} };
    const result = await service.batch(file, { ops: [{ type: 'upsert', annotation, baseVersion: 1 }] }, 'u1', 's1');

    expect(result.results).toEqual([{ annotationId: 'a1', status: 200, version: 2 }]);
    expect(model.findOneAndUpdate.mock.calls[0][0]).toEqual({ pdfId: 'pdf1', annotationId: 'a1', version: 1 });
    expect(gateway.emitAnnotationsChanged).toHaveBeenCalledWith(
      expect.objectContaining({ pdfId: 'pdf1', by: 's1', ops: [expect.objectContaining({ type: 'upsert' })] }),
    );
  });

  it('returns a saved order, and the creation time for rows saved before order existed', async () => {
    const createdAt = new Date('2026-12-01T10:00:00Z');
    model.find.mockReturnValue(lean([row({ order: 42 }), { ...row({ annotationId: 'a2' }), createdAt }]));
    const [first, second] = await service.list(file);
    expect(first.order).toBe(42);
    expect(second.order).toBe(createdAt.getTime());
  });

  it('saves the drawing order sent with an upsert, and leaves it alone when none is sent', async () => {
    model.findOneAndUpdate.mockReturnValue(lean(row({ version: 2, order: 7 })));
    const annotation = { id: 'a1', page: 1, data: {}, resources: {}, order: 7 };
    await service.batch(file, { ops: [{ type: 'upsert', annotation, baseVersion: 1 }] }, 'u1', null);
    expect(model.findOneAndUpdate.mock.calls[0][1].$set).toEqual(expect.objectContaining({ order: 7 }));

    const { order: _order, ...withoutOrder } = annotation;
    await service.batch(file, { ops: [{ type: 'upsert', annotation: withoutOrder, baseVersion: 2 }] }, 'u1', null);
    expect(model.findOneAndUpdate.mock.calls[1][1].$set).not.toHaveProperty('order');
  });

  it('answers 409 with the current row for a stale op, and emits nothing', async () => {
    model.findOneAndUpdate.mockReturnValue(lean(null));
    model.findOne.mockReturnValue(lean(row({ version: 5 })));
    const result = await service.batch(
      file,
      { ops: [{ type: 'delete', annotationId: 'a1', baseVersion: 3 }] },
      null,
      null,
    );

    expect(result.results[0]).toEqual(
      expect.objectContaining({
        annotationId: 'a1',
        status: 409,
        version: 5,
        current: expect.objectContaining({ id: 'a1' }),
      }),
    );
    expect(gateway.emitAnnotationsChanged).not.toHaveBeenCalled();
  });

  it('treats an insert that collides with an existing row as a conflict', async () => {
    model.findOneAndUpdate.mockReturnValue({ lean: jest.fn().mockRejectedValue({ code: 11000 }) });
    model.findOne.mockReturnValue(lean(row({ version: 1, deletedAt: new Date() })));
    const annotation = { id: 'a1', page: 1, data: {}, resources: {} };
    const result = await service.batch(file, { ops: [{ type: 'upsert', annotation, baseVersion: 0 }] }, 'u1', null);

    expect(result.results[0]).toEqual({ annotationId: 'a1', status: 409, version: 1, current: null });
  });

  it('treats deleting a never-saved annotation as done', async () => {
    model.findOneAndUpdate.mockReturnValue(lean(null));
    model.exists.mockResolvedValue(null);
    const result = await service.batch(
      file,
      { ops: [{ type: 'delete', annotationId: 'a9', baseVersion: 0 }] },
      null,
      null,
    );
    expect(result.results).toEqual([{ annotationId: 'a9', status: 200, version: 0 }]);
  });

  it('records a revision per applied op with the editor’s name, and none for a 409', async () => {
    model.findOneAndUpdate
      .mockReturnValueOnce(lean(row({ version: 1, data: { subtype: 'ink' } })))
      .mockReturnValueOnce(lean(null));
    model.findOne.mockReturnValue(lean(row({ annotationId: 'a2', version: 4 })));
    const annotation = { id: 'a1', page: 1, data: { subtype: 'ink' }, resources: {} };
    const userId = '507f1f77bcf86cd799439011';
    await service.batch(
      file,
      {
        ops: [
          { type: 'upsert', annotation, baseVersion: 0 },
          { type: 'delete', annotationId: 'a2', baseVersion: 2 },
        ],
      },
      userId,
      null,
    );

    expect(history.keepBase).toHaveBeenCalledWith('pdf1', 'a2');
    expect(history.record).toHaveBeenCalledTimes(1);
    const [pdfId, drafts, who] = history.record.mock.calls[0];
    expect(pdfId).toBe('pdf1');
    expect(drafts).toEqual([expect.objectContaining({ annotationId: 'a1', type: 'create', subtype: 'ink' })]);
    expect(who).toEqual(expect.objectContaining({ userId, userName: 'Vu Le', batchId: expect.any(String) }));
    expect(gateway.emitHistoryChanged).toHaveBeenCalledWith('pdf1');
  });

  it('restores a version: changed rows come back, rows added since go, unchanged rows are left alone', async () => {
    const same = row({ annotationId: 'same', version: 3, data: { subtype: 'square' }, order: 1 });
    const changed = row({ annotationId: 'changed', version: 5, data: { subtype: 'ink', v: 2 }, order: 2 });
    const added = row({ annotationId: 'added', version: 1, order: 3 });
    const deleted = row({ annotationId: 'gone', version: 2, deletedAt: new Date(), order: 4 });
    model.find.mockReturnValue(lean([same, changed, added, deleted]));
    history.stateAt.mockResolvedValue({
      rows: [
        { id: 'same', page: 1, data: { subtype: 'square' }, resources: {}, version: 3, order: 1 },
        { id: 'changed', page: 1, data: { subtype: 'ink', v: 1 }, resources: {}, version: 4, order: 2 },
        { id: 'gone', page: 1, data: { subtype: 'text' }, resources: {}, version: 1, order: 4 },
      ],
    });
    model.findOneAndUpdate.mockImplementation((filter: { annotationId: string; version: number }) =>
      lean(row({ annotationId: filter.annotationId, version: filter.version + 1 })),
    );

    const result = await service.restore(file, { entryId: '507f1f77bcf86cd799439012' }, null);

    const touched = model.findOneAndUpdate.mock.calls.map(([filter, update]) => [
      filter.annotationId,
      filter.version,
      update.$set.deletedAt === null ? 'upsert' : 'delete',
    ]);
    expect(touched).toEqual([
      ['changed', 5, 'upsert'],
      ['gone', 2, 'upsert'],
      ['added', 1, 'delete'],
    ]);
    expect(result.restored).toBe(3);
    expect(history.record.mock.calls[0][1].every((draft: { type: string }) => draft.type === 'restore')).toBe(true);
    // Everyone applies a restore, the restorer's own client too.
    expect(gateway.emitAnnotationsChanged).toHaveBeenCalledWith(expect.objectContaining({ by: null }));
  });

  it('refuses a restore without a target, or one that changes nothing', async () => {
    model.find.mockReturnValue(lean([row()]));
    await expect(service.restore(file, {}, null)).rejects.toThrow('Give an entryId or a revisionId');
    history.rowToRestore.mockResolvedValue({
      id: 'a1',
      page: 1,
      data: { subtype: 'square' },
      resources: {},
      version: 1,
      order: 0,
    });
    await expect(service.restore(file, { revisionId: '507f1f77bcf86cd799439013' }, null)).rejects.toThrow(
      'Nothing to restore',
    );
  });

  it('serves a resource that only an older version names', async () => {
    model.exists.mockResolvedValue(null);
    history.namesResource.mockResolvedValue(true);
    await service.readResource(file, 'b'.repeat(64));
    expect(history.namesResource).toHaveBeenCalledWith('pdf1', 'b'.repeat(64));
  });

  it('refuses a resource no row of the file names', async () => {
    model.exists.mockResolvedValue(null);
    await expect(service.readResource(file, 'a'.repeat(64))).rejects.toThrow('Resource not found');
  });

  describe('notifications', () => {
    const upsert = (id: string, baseVersion: number, data: unknown) => ({
      type: 'upsert' as const,
      baseVersion,
      annotation: { id, page: 2, data, resources: {} },
    });
    const savedAs = (id: string, data: unknown) =>
      model.findOneAndUpdate.mockReturnValueOnce(lean(row({ annotationId: id, data, version: 1 })));

    it('tells the owner about new annotations, grouped', async () => {
      savedAs('a1', { subtype: 'square' });
      savedAs('a2', { subtype: 'ink' });
      await service.batch(file, { ops: [upsert('a1', 0, {}), upsert('a2', 0, {})] }, linh.toString(), null);
      expect(notifications.notify).toHaveBeenCalledWith({
        type: NotificationType.ANNOTATION_ACTIVITY,
        actorId: linh.toString(),
        recipients: [owner],
        fileId: file._id,
        payload: { count: 2 },
        group: true,
      });
    });

    it('tells people newly @mentioned in a note, with the page and a quote', async () => {
      const data = { subtype: 'text', contents: 'Can you check this, @Linh Tran?' };
      model.find.mockReturnValue({ select: () => lean([{ annotationId: 'n1', data: { contents: 'draft' } }]) });
      savedAs('n1', data);
      await service.batch(file, { ops: [upsert('n1', 1, data)] }, owner.toString(), null);
      expect(notifications.notify).toHaveBeenCalledWith({
        type: NotificationType.ANNOTATION_MENTION,
        actorId: owner.toString(),
        recipients: [linh.toString()],
        fileId: file._id,
        payload: { page: 2, annotationId: 'n1', quote: 'Can you check this, @Linh Tran?' },
      });
    });

    it('does not tell someone again when a note that already mentioned them is edited', async () => {
      const data = { subtype: 'text', contents: '@Linh Tran please check page 2 (edited)' };
      model.find.mockReturnValue({
        select: () => lean([{ annotationId: 'n1', data: { contents: '@Linh Tran please check' } }]),
      });
      savedAs('n1', data);
      await service.batch(file, { ops: [upsert('n1', 3, data)] }, owner.toString(), null);
      expect(notifications.notify).not.toHaveBeenCalled();
    });
  });
});
