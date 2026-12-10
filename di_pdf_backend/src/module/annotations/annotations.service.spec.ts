import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';

import { AwsService } from '@/aws/aws.service';
import { PdfCollabGateway } from '@/common/gateway/gateway.module';

import { AnnotationsService } from './annotations.service';
import { Annotation } from './schemas/annotation.schema';
import { PdfFileDocument } from '../pdf-files/file-access.types';
import { SearchIndexQueue } from '../search/search-queue.service';

const file = { _id: { toString: () => 'pdf1' } } as unknown as PdfFileDocument;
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
  let gateway: { emitAnnotationsChanged: jest.Mock };

  beforeEach(async () => {
    model = { find: jest.fn(), findOneAndUpdate: jest.fn(), findOne: jest.fn(), exists: jest.fn() };
    gateway = { emitAnnotationsChanged: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnnotationsService,
        { provide: getModelToken(Annotation.name), useValue: model },
        { provide: AwsService, useValue: { uploadFile: jest.fn(), getFile: jest.fn() } },
        { provide: PdfCollabGateway, useValue: gateway },
        { provide: SearchIndexQueue, useValue: { notesChanged: jest.fn().mockResolvedValue(undefined) } },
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

  it('refuses a resource no row of the file names', async () => {
    model.exists.mockResolvedValue(null);
    await expect(service.readResource(file, 'a'.repeat(64))).rejects.toThrow('Resource not found');
  });
});
