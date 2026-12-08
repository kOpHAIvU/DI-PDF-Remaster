import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';

import { AwsService } from '@/aws/aws.service';

import { parseLegacyDate } from './recent-document.dates';
import { toSharing } from './recent-document.mapper';
import { RecentDocumentService } from './recent-document.service';
import { RecentDocument } from './schemas/recent-document.schema';
import { FILE_NOT_FOUND } from '../pdf-files/pdf-files.constants';
import { AccessLevel, PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { User } from '../user/schemas/user.schema';

/** A chainable stand-in for a Mongoose query that resolves to `value`. */
const query = <T>(value: T) => {
  const chain = {
    sort: jest.fn(() => chain),
    skip: jest.fn(() => chain),
    limit: jest.fn(() => chain),
    select: jest.fn(() => chain),
    lean: jest.fn(() => Promise.resolve(value)),
  };
  return chain;
};

const me = new Types.ObjectId();
const owner = new Types.ObjectId();
const friend = new Types.ObjectId();

describe('RecentDocumentService', () => {
  let service: RecentDocumentService;
  let recentModel: Record<string, jest.Mock>;
  let pdfFileModel: Record<string, jest.Mock>;
  let userModel: Record<string, jest.Mock>;
  let aws: Record<string, jest.Mock>;

  beforeEach(async () => {
    recentModel = {
      deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
      find: jest.fn(),
      countDocuments: jest.fn().mockResolvedValue(0),
      findOneAndUpdate: jest.fn().mockResolvedValue({}),
    };
    pdfFileModel = { find: jest.fn(() => query([])) };
    userModel = { find: jest.fn(() => query([])) };
    aws = { getPresignedUrl: jest.fn().mockResolvedValue('https://signed/thumb') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecentDocumentService,
        { provide: getModelToken(RecentDocument.name), useValue: recentModel },
        { provide: getModelToken(PdfFile.name), useValue: pdfFileModel },
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: AwsService, useValue: aws },
      ],
    }).compile();

    service = module.get<RecentDocumentService>(RecentDocumentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('upserts the entry with openedAt', async () => {
      const fileId = new Types.ObjectId().toString();
      await service.create(fileId, me.toString());
      const [filter, update, options] = recentModel.findOneAndUpdate.mock.calls[0];
      expect(filter).toEqual({ fileId: new Types.ObjectId(fileId), userId: me });
      expect(update.$set.openedAt).toBeInstanceOf(Date);
      expect(options).toEqual(expect.objectContaining({ upsert: true }));
    });
  });

  describe('findAll', () => {
    const ownFile = {
      _id: new Types.ObjectId(),
      fileName: 'mine.pdf',
      fileSize: 820_000,
      ownerId: me,
      isPublic: false,
      sharedWith: [],
      sharedLink: [],
      thumbnailPath: 'thumbnails/a.webp',
      storagePath: 'pdfs/secret.pdf',
    };
    const sharedFile = {
      _id: new Types.ObjectId(),
      fileName: 'shared.pdf',
      fileSize: 1000,
      ownerId: owner,
      isPublic: true,
      sharedWith: [
        { userId: me, access: AccessLevel.VIEW },
        { userId: friend, access: AccessLevel.EDIT },
      ],
      sharedLink: [{ access: AccessLevel.VIEW, token: 'secret-token' }],
      thumbnailPath: null,
    };
    const privatisedFile = {
      ...sharedFile,
      _id: new Types.ObjectId(),
      isPublic: false,
      sharedWith: [],
      sharedLink: [],
    };
    const openedAt = new Date('2026-12-04T02:14:00Z');
    const entries = [ownFile, sharedFile, privatisedFile, { _id: new Types.ObjectId() }].map((file) => ({
      fileId: file._id,
      openedAt,
    }));

    beforeEach(() => {
      recentModel.find.mockReturnValue(query(entries));
      recentModel.countDocuments.mockResolvedValue(4);
      pdfFileModel.find.mockReturnValue(query([ownFile, sharedFile, privatisedFile]));
      userModel.find.mockReturnValue(
        query([
          {
            _id: me,
            fullName: 'Linh Tran',
            avatar: '',
            password: 'hash',
            gmail: 'me@example.com',
            codeId: 'c',
            resetTokenHash: 'r',
          },
          { _id: owner, fullName: 'Lan Nguyen', avatar: 'https://a/owner.png', password: 'hash' },
          { _id: friend, fullName: 'Bao Ngoc', avatar: null },
        ]),
      );
    });

    it('sorts and paginates in MongoDB by openedAt', async () => {
      await service.findAll({ page: 2, limit: 12, isDesc: 'true' }, me.toString());
      const chain = recentModel.find.mock.results[0].value;
      expect(recentModel.find).toHaveBeenCalledWith({ userId: me });
      expect(chain.sort).toHaveBeenCalledWith({ openedAt: -1, _id: -1 });
      expect(chain.skip).toHaveBeenCalledWith(12);
      expect(chain.limit).toHaveBeenCalledWith(12);

      await service.findAll({ page: 1, limit: 12, isDesc: 'false' }, me.toString());
      expect(recentModel.find.mock.results[1].value.sort).toHaveBeenCalledWith({ openedAt: 1, _id: 1 });
    });

    it('loads the files and the people with one query each', async () => {
      await service.findAll({ page: 1, limit: 12, isDesc: 'true' }, me.toString());
      expect(pdfFileModel.find).toHaveBeenCalledTimes(1);
      expect(userModel.find).toHaveBeenCalledTimes(1);
    });

    it('leaves out deleted files and files the caller can no longer open', async () => {
      const result = await service.findAll({ page: 1, limit: 12, isDesc: 'true' }, me.toString());
      expect(result.items.map((item) => item.fileName)).toEqual(['mine.pdf', 'shared.pdf']);
      expect(result.totalRecords).toBe(4);
      expect(result.totalPages).toBe(1);
    });

    it('sends access, sharing, owner, size, openedAt and a signed preview URL', async () => {
      const [mine, shared] = (await service.findAll({ page: 1, limit: 12, isDesc: 'true' }, me.toString())).items;

      expect(mine).toEqual({
        fileId: ownFile._id.toString(),
        fileName: 'mine.pdf',
        fileSize: 820_000,
        openedAt: openedAt.toISOString(),
        access: 'Owner',
        owner: { id: me.toString(), fullName: 'Linh Tran', avatar: null },
        sharing: { kind: 'private', peopleCount: 0, people: [] },
        thumbnailUrl: 'https://signed/thumb',
      });
      expect(aws.getPresignedUrl).toHaveBeenCalledWith('thumbnails/a.webp', expect.any(Number));

      expect(shared.access).toBe(AccessLevel.VIEW);
      expect(shared.owner).toEqual({ id: owner.toString(), fullName: 'Lan Nguyen', avatar: 'https://a/owner.png' });
      expect(shared.sharing.kind).toBe('link');
      expect(shared.sharing.peopleCount).toBe(2);
      expect(shared.sharing.people).toEqual([
        { fullName: 'Linh Tran', avatar: null },
        { fullName: 'Bao Ngoc', avatar: null },
      ]);
      expect(shared.thumbnailUrl).toBeNull();
    });

    it('never sends secrets, emails, storage paths or share-link tokens', async () => {
      const result = await service.findAll({ page: 1, limit: 12, isDesc: 'true' }, me.toString());
      const json = JSON.stringify(result);
      for (const secret of ['password', 'hash', 'codeId', 'resetTokenHash', 'gmail', 'me@example.com']) {
        expect(json).not.toContain(secret);
      }
      expect(json).not.toContain('storagePath');
      expect(json).not.toContain('pdfs/secret.pdf');
      expect(json).not.toContain('secret-token');
      expect(json).not.toContain('thumbnails/a.webp');
    });

    it('shows no preview when signing fails', async () => {
      aws.getPresignedUrl.mockRejectedValue(new Error('no creds'));
      const [mine] = (await service.findAll({ page: 1, limit: 12, isDesc: 'true' }, me.toString())).items;
      expect(mine.thumbnailUrl).toBeNull();
    });
  });

  describe('remove', () => {
    const fileId = new Types.ObjectId().toString();
    const userId = new Types.ObjectId().toString();

    it("deletes only the caller's entry for that file", async () => {
      await expect(service.remove(fileId, userId)).resolves.toEqual({ removed: true });
      expect(recentModel.deleteOne).toHaveBeenCalledWith({
        fileId: new Types.ObjectId(fileId),
        userId: new Types.ObjectId(userId),
      });
    });

    it('reports when there was nothing to remove', async () => {
      recentModel.deleteOne.mockResolvedValue({ deletedCount: 0 });
      await expect(service.remove(fileId, userId)).resolves.toEqual({ removed: false });
    });

    it('refuses a malformed file id', async () => {
      await expect(service.remove('nope', userId)).rejects.toThrow(FILE_NOT_FOUND);
      expect(recentModel.deleteOne).not.toHaveBeenCalled();
    });
  });
});

describe('toSharing', () => {
  const people = [{ _id: friend, fullName: 'Bao Ngoc', avatar: null }];

  it('is "link" when public with a link', () => {
    const file = { isPublic: true, sharedLink: [{ access: AccessLevel.VIEW, token: 't' }], sharedWith: [] };
    expect(toSharing(file, []).kind).toBe('link');
  });

  it('is "people" when public and shared with people only', () => {
    const file = { isPublic: true, sharedLink: [], sharedWith: [{ userId: friend, access: AccessLevel.VIEW }] };
    expect(toSharing(file, people)).toEqual({
      kind: 'people',
      peopleCount: 1,
      people: [{ fullName: 'Bao Ngoc', avatar: null }],
    });
  });

  it('is "private" otherwise', () => {
    expect(toSharing({ isPublic: false, sharedLink: [], sharedWith: [] }, []).kind).toBe('private');
    expect(toSharing({ isPublic: true, sharedLink: [], sharedWith: [] }, []).kind).toBe('private');
  });
});

describe('parseLegacyDate', () => {
  it('reads the vi-VN string in Asia/Ho_Chi_Minh', () => {
    expect(parseLegacyDate('09:14:05 4/12/2026')?.toISOString()).toBe('2026-12-04T02:14:05.000Z');
    expect(parseLegacyDate('00:30:00 1/1/2026')?.toISOString()).toBe('2025-12-31T17:30:00.000Z');
  });

  it('returns null for anything else', () => {
    expect(parseLegacyDate('yesterday')).toBeNull();
    expect(parseLegacyDate(undefined)).toBeNull();
  });
});
