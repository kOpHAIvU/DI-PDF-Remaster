import { ConflictException } from '@nestjs/common';
import { Types } from 'mongoose';

import { FoldersService } from './folders.service';
import { FOLDER_NAME_TAKEN, FOLDER_TOO_DEEP } from './library.constants';

const lean = <T>(value: T) => {
  const chain: Record<string, jest.Mock> = {
    select: jest.fn(() => chain),
    sort: jest.fn(() => chain),
    lean: jest.fn(() => Promise.resolve(value)),
  };
  return chain;
};

const me = new Types.ObjectId().toString();

describe('FoldersService', () => {
  let folders: Record<string, jest.Mock>;
  let files: Record<string, jest.Mock>;
  let gateway: { emitFileTrashed: jest.Mock };
  let queue: { publish: jest.Mock };
  let service: FoldersService;

  beforeEach(() => {
    folders = {
      findOne: jest.fn(),
      find: jest.fn(() => lean([])),
      exists: jest.fn().mockResolvedValue(null),
      countDocuments: jest.fn().mockResolvedValue(0),
      create: jest.fn(async (doc) => ({ _id: new Types.ObjectId(), ...doc })),
      updateMany: jest.fn().mockResolvedValue({}),
    };
    files = { find: jest.fn(() => lean([])), updateMany: jest.fn().mockResolvedValue({}) };
    gateway = { emitFileTrashed: jest.fn() };
    queue = { publish: jest.fn() };
    service = new FoldersService(folders as never, files as never, {} as never, gateway as never, queue as never);
  });

  it('creates a folder under its parent with the parent in its ancestors', async () => {
    const parent = { _id: new Types.ObjectId(), name: 'Finance', ancestors: [], parentId: null };
    folders.findOne.mockReturnValue(lean(parent));
    const node = await service.create(me, { name: ' Reports ', parentId: parent._id.toString() });
    expect(node).toMatchObject({ name: 'Reports', parentId: parent._id.toString() });
    expect(folders.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Reports', nameKey: 'reports', ancestors: [parent._id] }),
    );
  });

  it('changes only the colour without re-indexing, and reports it back', async () => {
    const folder = { _id: new Types.ObjectId(), ownerId: new Types.ObjectId(me), name: 'Tax', parentId: null };
    folders.findOne.mockReturnValue(lean(folder));
    folders.updateOne = jest.fn().mockResolvedValue({});
    files.aggregate = jest.fn().mockResolvedValue([]);

    const node = await service.update(folder._id.toString(), me, { color: 'amber' });

    expect(node).toMatchObject({ name: 'Tax', color: 'amber' });
    expect(folders.updateOne).toHaveBeenCalledWith(
      { _id: folder._id },
      { $set: expect.objectContaining({ name: 'Tax', color: 'amber' }) },
    );
    expect(queue.publish).not.toHaveBeenCalled();
  });

  it('refuses a sixth level', async () => {
    const ancestors = Array.from({ length: 4 }, () => new Types.ObjectId());
    folders.findOne.mockReturnValue(lean({ _id: new Types.ObjectId(), name: 'L5', ancestors }));
    await expect(service.create(me, { name: 'L6', parentId: new Types.ObjectId().toString() })).rejects.toThrow(
      FOLDER_TOO_DEEP,
    );
  });

  it('answers 409 FOLDER_NAME_TAKEN on a sibling clash, whatever the case', async () => {
    folders.exists.mockResolvedValue({ _id: new Types.ObjectId() });
    const error = await service.create(me, { name: 'INVOICES' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as Error).message).toBe(FOLDER_NAME_TAKEN);
    expect(folders.exists).toHaveBeenCalledWith(expect.objectContaining({ nameKey: 'invoices' }));
  });

  it('trashes a folder with everything inside it and tells open viewers', async () => {
    const folder = { _id: new Types.ObjectId(), name: 'Finance', ownerId: new Types.ObjectId(me), ancestors: [] };
    const child = { _id: new Types.ObjectId(), ancestors: [folder._id] };
    const inside = [{ _id: new Types.ObjectId() }, { _id: new Types.ObjectId() }];
    folders.findOne.mockReturnValue(lean(folder));
    folders.find.mockReturnValue(lean([child]));
    files.find.mockReturnValue(lean(inside));

    await expect(service.trash(folder._id.toString(), me)).resolves.toMatchObject({ fileCount: 2 });
    expect(folders.updateMany).toHaveBeenCalledWith(
      { _id: { $in: [folder._id, child._id] }, trashedAt: null },
      { $set: { trashedAt: expect.any(Date), trashedWith: folder._id } },
    );
    expect(files.updateMany).toHaveBeenCalledWith(
      { _id: { $in: inside.map((file) => file._id) } },
      { $set: { trashedAt: expect.any(Date), trashedWith: folder._id } },
    );
    expect(gateway.emitFileTrashed).toHaveBeenCalledTimes(2);
  });
});
