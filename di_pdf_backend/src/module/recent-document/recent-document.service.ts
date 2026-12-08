import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { AwsService } from '@/aws/aws.service';
import { PaginationDto2 } from '@/common/dto/pagination2.dto';

import { FILE_NOT_FOUND, PRESIGNED_URL_TTL_SECONDS } from './../pdf-files/pdf-files.constants';
import { AccessLevel, PdfFile } from './../pdf-files/schemas/pdf-file.schema';
import { PUBLIC_USER_FIELDS, RECENT_FILE_FIELDS, SHARING_PREVIEW_COUNT } from './recent-document.constants';
import { openedNow } from './recent-document.dates';
import { toRecentDocumentItem } from './recent-document.mapper';
import { RecentDocumentItem, RecentDocumentList, RecentFile, RecentUser } from './recent-document.types';
import { RecentDocument } from './schemas/recent-document.schema';
import { resolveFileAccess } from '../pdf-files/file-access';
import { User } from '../user/schemas/user.schema';

@Injectable()
export class RecentDocumentService {
  private readonly logger = new Logger(RecentDocumentService.name);

  constructor(
    @InjectModel(RecentDocument.name)
    private readonly recentDocumentModel: Model<RecentDocument>,
    @InjectModel(PdfFile.name)
    private pdfFileModel: Model<PdfFile>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    private readonly awsService: AwsService,
  ) {}

  /**
   * Access to the file was checked by `FileAccessGuard` (`FileRole.READ`). Creates or bumps the caller's entry in
   * one atomic upsert, so opening the same file twice at once can't race on the unique index.
   */
  async create(fileId: string, userId: Types.ObjectId | string) {
    return await this.recentDocumentModel.findOneAndUpdate(
      { fileId: new Types.ObjectId(fileId), userId: new Types.ObjectId(userId.toString()) },
      { $set: openedNow() },
      { upsert: true, new: true },
    );
  }

  /**
   * The caller's Recent list, last opened first (or oldest first). Sorted and paginated in MongoDB, then the page's
   * files and the people shown on it are loaded with one query each. Entries whose file is gone, or that the caller
   * can no longer open (e.g. the owner made it private), are left out but kept, so the file comes back if it is
   * shared again. An entry without `openedAt` (written before it existed) sorts as the oldest.
   */
  async findAll(paginationDto: PaginationDto2, userId: Types.ObjectId | string): Promise<RecentDocumentList> {
    const { page = 1, limit = 10 } = paginationDto;
    const direction = paginationDto.isDesc === 'false' ? 1 : -1;
    const filter = { userId: new Types.ObjectId(userId.toString()) };

    const [entries, totalRecords] = await Promise.all([
      this.recentDocumentModel
        .find(filter)
        .sort({ openedAt: direction, _id: direction })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.recentDocumentModel.countDocuments(filter),
    ]);

    const files = await this.pdfFileModel
      .find({ _id: { $in: entries.map((entry) => entry.fileId) } })
      .select(RECENT_FILE_FIELDS)
      .lean<RecentFile[]>();
    const filesById = new Map(files.map((file) => [file._id.toString(), file]));

    const rows = entries.flatMap((entry) => {
      const file = filesById.get(entry.fileId?.toString());
      if (!file) return [];
      // A signed-in caller is never a Guest: no access at all means the row is hidden.
      const { access } = resolveFileAccess(file, userId);
      if (!access || access === AccessLevel.GUEST) return [];
      return [{ file, access, openedAt: entry.openedAt }];
    });

    const peopleIds = (file: RecentFile) =>
      file.isPublic ? file.sharedWith.slice(0, SHARING_PREVIEW_COUNT).map((entry) => entry.userId) : [];
    const userIds = rows.flatMap(({ file }) => [file.ownerId, ...peopleIds(file)]).filter(Boolean);
    const users = userIds.length
      ? await this.userModel
          .find({ _id: { $in: userIds } })
          .select(PUBLIC_USER_FIELDS)
          .lean<RecentUser[]>()
      : [];
    const usersById = new Map(users.map((user) => [user._id.toString(), user]));

    const items: RecentDocumentItem[] = await Promise.all(
      rows.map(async ({ file, access, openedAt }) =>
        toRecentDocumentItem({
          file,
          access,
          openedAt,
          owner: usersById.get(file.ownerId?.toString()),
          people: peopleIds(file).flatMap((id) => usersById.get(id?.toString()) ?? []),
          thumbnailUrl: await this.thumbnailUrl(file.thumbnailPath),
        }),
      ),
    );

    return { items, totalRecords, totalPages: Math.ceil(totalRecords / limit) };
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

  /**
   * Removes the file from the caller's own Recent list. The file, its sharing and other people's lists are untouched,
   * and opening the file again puts it back.
   */
  async remove(fileId: string, userId: Types.ObjectId | string) {
    if (!Types.ObjectId.isValid(fileId)) throw new NotFoundException(FILE_NOT_FOUND);

    const { deletedCount } = await this.recentDocumentModel.deleteOne({
      fileId: new Types.ObjectId(fileId),
      userId: new Types.ObjectId(userId.toString()),
    });
    return { removed: deletedCount > 0 };
  }
}
