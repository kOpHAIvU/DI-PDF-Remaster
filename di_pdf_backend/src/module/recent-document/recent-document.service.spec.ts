import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';

import { AwsService } from '@/aws/aws.service';

import { toSharing } from './recent-document.mapper';
import { RecentDocumentService } from './recent-document.service';
import { RecentDocument } from './schemas/recent-document.schema';
import { DocumentItemsService } from '../library/document-items.service';
import { Star } from '../library/schemas/star.schema';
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
      aggregate: jest.fn().mockResolvedValue([]),
      findOneAndUpdate: jest.fn().mockResolvedValue({}),
    };
    pdfFileModel = { find: jest.fn(() => query([])), collection: { name: 'pdffiles' } } as never;
    userModel = { find: jest.fn(() => query([])) };
    aws = { getPresignedUrl: jest.fn().mockResolvedValue('https://signed/thumb') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecentDocumentService,
        DocumentItemsService,
        { provide: getModelToken(Star.name), useValue: { find: jest.fn(() => query([])) } },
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
      // MongoDB already dropped the entry whose file is gone; the privatised file changed after that query.
      recentModel.aggregate.mockResolvedValue([{ entries: entries.slice(0, 3), total: [{ count: 2 }] }]);
      pdfFileModel.find.mockReturnValue(query([ownFile, sharedFile, privatisedFile]));
      userModel.find.mockReturnValue(
        query([
          {
            _id: me,
            fullName: 'Le Vu',
            avatar: '',
            password: 'hash',
            gmail: 'me@example.com',
            codeId: 'c',
            resetTokenHash: 'r',
          },
          { _id: owner, fullName: 'Gia Bao', avatar: 'https://a/owner.png', password: 'hash' },
          { _id: friend, fullName: 'Bao Ngoc', avatar: null },
        ]),
      );
    });

    it('drops files in Trash or that the caller cannot open before sorting, paging and counting', async () => {
      await service.findAll({ page: 2, limit: 12, isDesc: 'true' }, me.toString());
      const [pipeline] = recentModel.aggregate.mock.calls[0];
      expect(pipeline[0]).toEqual({ $match: { userId: me } });
      const lookup = pipeline[1].$lookup.pipeline[0].$match;
      expect(lookup.trashedAt).toBeNull();
      expect(lookup.$or[0].ownerId).toEqual(me);
      expect(lookup.$or[1].sharedWith.$elemMatch.access.$in).toEqual([AccessLevel.EDIT, AccessLevel.VIEW]);
      expect(pipeline[2]).toEqual({ $match: { 'visible.0': { $exists: true } } });
      const { entries: page, total } = pipeline[3].$facet;
      expect(page.slice(0, 3)).toEqual([{ $sort: { openedAt: -1, _id: -1 } }, { $skip: 12 }, { $limit: 12 }]);
      expect(total).toEqual([{ $count: 'count' }]);

      await service.findAll({ page: 1, limit: 12, isDesc: 'false' }, me.toString());
      expect(recentModel.aggregate.mock.calls[1][0][3].$facet.entries[0]).toEqual({ $sort: { openedAt: 1, _id: 1 } });
    });

    it('loads the files and the people with one query each', async () => {
      await service.findAll({ page: 1, limit: 12, isDesc: 'true' }, me.toString());
      expect(pdfFileModel.find).toHaveBeenCalledTimes(1);
      expect(userModel.find).toHaveBeenCalledTimes(1);
    });

    it('leaves out deleted files and files the caller can no longer open', async () => {
      const result = await service.findAll({ page: 1, limit: 12, isDesc: 'true' }, me.toString());
      expect(result.items.map((item) => item.fileName)).toEqual(['mine.pdf', 'shared.pdf']);
      expect(result.totalRecords).toBe(2);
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
        owner: { id: me.toString(), fullName: 'Le Vu', avatar: null },
        sharing: { kind: 'private', peopleCount: 0, people: [] },
        thumbnailUrl: 'https://signed/thumb',
        folderId: null,
        starred: false,
      });
      expect(aws.getPresignedUrl).toHaveBeenCalledWith('thumbnails/a.webp', expect.any(Number));

      expect(shared.access).toBe(AccessLevel.VIEW);
      expect(shared.owner).toEqual({ id: owner.toString(), fullName: 'Gia Bao', avatar: 'https://a/owner.png' });
      expect(shared.sharing.kind).toBe('link');
      expect(shared.sharing.peopleCount).toBe(2);
      expect(shared.sharing.people).toEqual([
        { fullName: 'Le Vu', avatar: null },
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
