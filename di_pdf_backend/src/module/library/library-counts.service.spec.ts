import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';

import { LibraryCountsService } from './library-counts.service';
import { Folder } from './schemas/folder.schema';
import { StarsService } from './stars.service';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';

describe('LibraryCountsService', () => {
  const me = new Types.ObjectId().toString();
  const pdfFileModel = { countDocuments: jest.fn() };
  const folderModel = { countDocuments: jest.fn() };
  const stars = { countVisible: jest.fn() };
  let service: LibraryCountsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        LibraryCountsService,
        { provide: getModelToken(PdfFile.name), useValue: pdfFileModel },
        { provide: getModelToken(Folder.name), useValue: folderModel },
        { provide: StarsService, useValue: stars },
      ],
    }).compile();
    service = moduleRef.get(LibraryCountsService);
  });

  it('counts each page with its own rule', async () => {
    pdfFileModel.countDocuments
      .mockResolvedValueOnce(7) // my files
      .mockResolvedValueOnce(3) // shared with me
      .mockResolvedValueOnce(2); // trashed files
    folderModel.countDocuments.mockResolvedValueOnce(1);
    stars.countVisible.mockResolvedValueOnce(4);

    await expect(service.counts(me)).resolves.toEqual({ myFiles: 7, shared: 3, starred: 4, trash: 3 });

    const [mine, shared, trashed] = pdfFileModel.countDocuments.mock.calls.map(([filter]) => filter);
    expect(mine).toMatchObject({ trashedAt: null });
    expect(mine.ownerId.toString()).toBe(me);
    expect(shared).toMatchObject({ isPublic: true, trashedAt: null });
    expect(shared['sharedWith.userId'].toString()).toBe(me);
    // Only top-level Trash items: files that went in on their own, not with a folder.
    expect(trashed).toMatchObject({ trashedAt: { $ne: null }, trashedWith: null });
    expect(stars.countVisible).toHaveBeenCalledWith(me);
  });
});
