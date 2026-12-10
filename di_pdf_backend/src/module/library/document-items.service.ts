import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, PipelineStage, Types } from 'mongoose';

import { AwsService } from '@/aws/aws.service';

import { LIST_FILE_FIELDS, MODIFIED_WINDOW_DAYS } from './library.constants';
import { LibraryItem, LibraryList, ListFile, ListQuery, ListRow } from './library.types';
import { Star } from './schemas/star.schema';
import { resolveFileAccess } from '../pdf-files/file-access';
import { PRESIGNED_URL_TTL_SECONDS } from '../pdf-files/pdf-files.constants';
import { AccessLevel, PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { PUBLIC_USER_FIELDS, SHARING_PREVIEW_COUNT } from '../recent-document/recent-document.constants';
import { toRecentDocumentItem } from '../recent-document/recent-document.mapper';
import { RecentUser } from '../recent-document/recent-document.types';
import { RecentDocument } from '../recent-document/schemas/recent-document.schema';
import { User } from '../user/schemas/user.schema';

/**
 * Builds the rows every Dashboard list shows (Recent, My documents, Shared with me, Starred, search results), so they all
 * render with the same card. Rows are built field by field (`toRecentDocumentItem`): nothing private leaks.
 */
@Injectable()
export class DocumentItemsService {
  private readonly logger = new Logger(DocumentItemsService.name);

  constructor(
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Star.name) private readonly starModel: Model<Star>,
    @InjectModel(RecentDocument.name) private readonly recentModel: Model<RecentDocument>,
    private readonly awsService: AwsService,
  ) {}

  /**
   * One page of the files matching `match`, sorted in MongoDB. "Last opened" is the caller's own Recent entry, joined
   * in so it can be sorted on. Files the caller can't open (or could only open as a Guest) are dropped.
   */
  async listFiles(match: FilterQuery<PdfFile>, query: ListQuery, userId: string): Promise<LibraryList> {
    const me = new Types.ObjectId(userId);
    const direction = query.order === 'asc' ? 1 : -1;
    const sortField = {
      name: 'fileName',
      opened: 'openedAt',
      size: 'fileSize',
      added: 'createdAt',
      modified: 'updatedAt',
    }[query.sort];
    const filter: FilterQuery<PdfFile> = { ...match, trashedAt: null, ...this.modifiedFilter(query) };

    const pipeline: PipelineStage[] = [
      { $match: filter },
      {
        $lookup: {
          from: this.recentModel.collection.name,
          let: { fid: '$_id' },
          pipeline: [
            { $match: { $expr: { $and: [{ $eq: ['$fileId', '$$fid'] }, { $eq: ['$userId', me] }] } } },
            { $project: { openedAt: 1 } },
          ],
          as: 'recent',
        },
      },
      { $addFields: { openedAt: { $first: '$recent.openedAt' } } },
      { $sort: { [sortField]: direction, _id: direction } },
      {
        $facet: {
          rows: [
            { $skip: (query.page - 1) * query.limit },
            { $limit: query.limit },
            { $project: { ...LIST_FILE_FIELDS, openedAt: 1 } },
          ],
          total: [{ $count: 'count' }],
        },
      },
    ];

    const [result] = await this.pdfFileModel
      .aggregate<{ rows: (ListFile & { openedAt?: Date })[]; total: { count: number }[] }>(pipeline)
      .collation({ locale: 'en', strength: 2 });
    const totalRecords = result?.total[0]?.count ?? 0;
    const rows = this.readableRows(result?.rows ?? [], userId, (file) => file.openedAt);

    return {
      items: await this.toItems(rows, userId),
      totalRecords,
      totalPages: Math.ceil(totalRecords / query.limit),
    };
  }

  private modifiedFilter(query: ListQuery): FilterQuery<PdfFile> {
    const days = query.modified ? MODIFIED_WINDOW_DAYS[query.modified] : undefined;
    return days ? { updatedAt: { $gte: new Date(Date.now() - days * 86_400_000) } } : {};
  }

  /** Keeps the files the caller can open as a signed-in user, with their access. Trashed files are never readable. */
  readableRows<T extends ListFile & { trashedAt?: Date | null }>(
    files: T[],
    userId: string,
    openedAt: (file: T) => Date | null | undefined,
  ): ListRow[] {
    return files.flatMap((file) => {
      if (file.trashedAt) return [];
      const { access } = resolveFileAccess(file, userId);
      // A signed-in caller is never a Guest: no access at all means the row is hidden.
      if (!access || access === AccessLevel.GUEST) return [];
      return [{ file, access, openedAt: openedAt(file) }];
    });
  }

  /** The list rows, with owners, the first people of each file, the caller's stars and signed previews. */
  async toItems(rows: ListRow[], userId: string): Promise<LibraryItem[]> {
    if (rows.length === 0) return [];
    const peopleIds = (file: ListFile) =>
      file.isPublic ? file.sharedWith.slice(0, SHARING_PREVIEW_COUNT).map((entry) => entry.userId) : [];
    const userIds = rows.flatMap(({ file }) => [file.ownerId, ...peopleIds(file)]).filter(Boolean);

    const [users, starred] = await Promise.all([
      userIds.length
        ? this.userModel
            .find({ _id: { $in: userIds } })
            .select(PUBLIC_USER_FIELDS)
            .lean<RecentUser[]>()
        : Promise.resolve<RecentUser[]>([]),
      this.starredIds(
        userId,
        rows.map(({ file }) => file._id),
      ),
    ]);
    const usersById = new Map(users.map((user) => [user._id.toString(), user]));

    return Promise.all(
      rows.map(async ({ file, access, openedAt }) => ({
        ...toRecentDocumentItem({
          file,
          access,
          openedAt,
          owner: usersById.get(file.ownerId?.toString()),
          people: peopleIds(file).flatMap((id) => usersById.get(id?.toString()) ?? []),
          thumbnailUrl: await this.thumbnailUrl(file.thumbnailPath),
        }),
        folderId: file.folderId ? file.folderId.toString() : null,
        starred: starred.has(file._id.toString()),
      })),
    );
  }

  /** Which of `fileIds` the caller starred. */
  async starredIds(userId: string, fileIds: (Types.ObjectId | string)[]) {
    if (fileIds.length === 0) return new Set<string>();
    const stars = await this.starModel
      .find({
        userId: new Types.ObjectId(userId),
        fileId: { $in: fileIds.map((id) => new Types.ObjectId(id.toString())) },
      })
      .select('fileId')
      .lean();
    return new Set(stars.map((star) => star.fileId.toString()));
  }

  /** Presigned URL of a preview; `null` when there is none or signing fails (the card shows the fallback icon). */
  private async thumbnailUrl(path: string | null | undefined) {
    if (!path) return null;
    try {
      return await this.awsService.getPresignedUrl(path, PRESIGNED_URL_TTL_SECONDS);
    } catch (error) {
      this.logger.warn(`Could not sign a preview URL: ${String(error)}`);
      return null;
    }
  }
}
