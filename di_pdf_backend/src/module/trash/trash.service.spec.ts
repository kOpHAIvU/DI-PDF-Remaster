import { Types } from 'mongoose';

import { TrashService } from './trash.service';
import { FoldersService } from '../library/folders.service';
import { PdfFilesService } from '../pdf-files/pdf-files.service';
import { SearchIndexQueue } from '../search/search-queue.service';

const lean = <T>(value: T) => {
  const chain: Record<string, jest.Mock> = {
    select: jest.fn(() => chain),
    limit: jest.fn(() => chain),
    lean: jest.fn(() => Promise.resolve(value)),
  };
  return chain;
};

const me = new Types.ObjectId();

describe('TrashService', () => {
  let files: Record<string, jest.Mock>;
  let folders: Record<string, jest.Mock>;
  let pdfFilesService: { deleteFile: jest.Mock };
  let searchQueue: { publish: jest.Mock };
  let service: TrashService;

  beforeEach(() => {
    files = {
      find: jest.fn(),
      updateOne: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({}),
      aggregate: jest.fn().mockResolvedValue([]),
    };
    folders = {
      find: jest.fn(),
      exists: jest.fn(),
      updateOne: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({}),
      bulkWrite: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    };
    pdfFilesService = { deleteFile: jest.fn().mockResolvedValue({}) };
    searchQueue = { publish: jest.fn() };
    service = new TrashService(
      files as never,
      folders as never,
      pdfFilesService as unknown as PdfFilesService,
      { names: jest.fn().mockResolvedValue([]) } as unknown as FoldersService,
      searchQueue as unknown as SearchIndexQueue,
    );
  });

  it('restores a file to the root when its folder is gone (S13)', async () => {
    const file = { _id: new Types.ObjectId(), fileName: 'a.pdf', folderId: new Types.ObjectId() };
    files.find.mockResolvedValueOnce([file]);
    folders.exists.mockResolvedValue(null);
    folders.find.mockReturnValueOnce(lean([]));

    const { restored } = await service.restore(me.toString(), { fileIds: [file._id.toString()], folderIds: [] });

    expect(restored).toEqual([{ kind: 'file', id: file._id.toString(), name: 'a.pdf', folderId: null, toRoot: true }]);
    expect(files.updateOne).toHaveBeenCalledWith(
      { _id: file._id },
      { $set: { trashedAt: null, trashedWith: null, folderId: null } },
    );
    expect(searchQueue.publish).toHaveBeenCalledWith('file.upsert', [file._id]);
  });

  it('restores a folder with exactly what went to Trash with it (S12)', async () => {
    const folder = {
      _id: new Types.ObjectId(),
      name: 'Finance',
      ownerId: me,
      parentId: null,
      ancestors: [],
      trashedAt: new Date(),
    };
    const inside = Array.from({ length: 6 }, () => ({ _id: new Types.ObjectId() }));
    files.find.mockResolvedValueOnce([]).mockReturnValueOnce(lean(inside));
    folders.find.mockReturnValueOnce(lean([folder])).mockReturnValueOnce(lean([{ nameKey: 'other' }]));

    const { restored } = await service.restore(me.toString(), { fileIds: [], folderIds: [folder._id.toString()] });

    expect(restored[0]).toMatchObject({ kind: 'folder', name: 'Finance', toRoot: false });
    expect(files.updateMany).toHaveBeenCalledWith(
      { trashedWith: folder._id },
      { $set: { trashedAt: null, trashedWith: null } },
    );
    expect(searchQueue.publish).toHaveBeenLastCalledWith(
      'file.upsert',
      inside.map((file) => file._id),
    );
  });

  it('renames a restored folder when the name is taken again', async () => {
    const folder = { _id: new Types.ObjectId(), name: 'Finance', ownerId: me, parentId: null, ancestors: [] };
    files.find.mockResolvedValueOnce([]).mockReturnValueOnce(lean([]));
    folders.find.mockReturnValueOnce(lean([folder])).mockReturnValueOnce(lean([{ nameKey: 'finance' }]));

    const { restored } = await service.restore(me.toString(), { fileIds: [], folderIds: [folder._id.toString()] });
    expect(restored[0].name).toBe('Finance (2)');
  });

  it('deletes forever through deleteFile, so storage, S3 and stars are cleaned up', async () => {
    const trashed = [{ _id: new Types.ObjectId() }, { _id: new Types.ObjectId() }];
    folders.find.mockReturnValueOnce(lean([]));
    files.find.mockResolvedValueOnce(trashed);

    await expect(
      service.deleteForever(me.toString(), { fileIds: trashed.map((f) => f._id.toString()), folderIds: [] }),
    ).resolves.toEqual({ deletedFiles: 2, deletedFolders: 0 });
    expect(pdfFilesService.deleteFile).toHaveBeenCalledTimes(2);
  });

  it('purges only what is older than 30 days, in batches', async () => {
    const old = [{ _id: new Types.ObjectId() }];
    files.find
      .mockReturnValueOnce({ limit: () => Promise.resolve(old) })
      .mockReturnValueOnce({ limit: () => Promise.resolve([]) });

    await service.purge();

    const filter = files.find.mock.calls[0][0] as { trashedAt: { $lt: Date } };
    const days = (Date.now() - filter.trashedAt.$lt.getTime()) / 86_400_000;
    expect(Math.round(days)).toBe(30);
    expect(pdfFilesService.deleteFile).toHaveBeenCalledWith(old[0]);
    expect(folders.deleteMany).toHaveBeenCalled();
  });
});
