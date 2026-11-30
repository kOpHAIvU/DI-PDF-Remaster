import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { InjectModel } from '@nestjs/mongoose';
import Redis from 'ioredis';
import { Model, Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

import { AwsService } from '@/aws/aws.service';

import { AddUserPermissionDto } from './dto/add-user-permission.dto';
import { CreatePdfFileDto } from './dto/create-pdf-file.dto';
import { GRANTABLE_ACCESS, GrantableAccess, isFileOwner, isGrantable, OWNER_ACCESS, sameId } from './file-access';
import { FileContext, PdfFileDocument } from './file-access.types';
import { MAKE_PUBLIC_FIRST, PRESIGNED_URL_CACHE_SECONDS, PRESIGNED_URL_TTL_SECONDS } from './pdf-files.constants';
import { AccessLevel, FileType, PdfFile } from './schemas/pdf-file.schema';
import { Annotation } from '../annotations/schemas/annotation.schema';
import { RecentDocument } from '../recent-document/schemas/recent-document.schema';
import { User } from '../user/schemas/user.schema';

@Injectable()
export class PdfFilesService {
  constructor(
    @InjectModel(PdfFile.name)
    private pdfFileModel: Model<PdfFile>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    @InjectModel(Annotation.name)
    private readonly annotationModel: Model<Annotation>,
    @InjectModel(RecentDocument.name)
    private readonly recentDocumentModel: Model<RecentDocument>,
    @Inject('REDIS_CLIENT') private readonly redisClient: Redis,
    @Inject('EMAIL_SERVICE') private client: ClientProxy,
    private readonly awsService: AwsService,
  ) {}

  async uploadPdf(file: Express.Multer.File, userId: Types.ObjectId | string, fileSizeDto: CreatePdfFileDto) {
    const user = await this.userModel.findById(userId);

    if (!user) throw new BadRequestException('User not found!');

    console.log(file.buffer);

    let storagePath: string = '';
    const newTotal = (Number(user.usedStorage) ?? 0) + Number(fileSizeDto.fileSize);
    if (newTotal > 1000000000) throw new BadRequestException('Out of memory!');

    await this.userModel.updateOne({ _id: userId }, { $set: { usedStorage: newTotal } });

    const fileKey = `pdfs/${Date.now()}-${file.originalname}`;
    await this.awsService.uploadFileAndGetPresignedUrl(fileKey, file.buffer, file.mimetype, 3600);

    storagePath = fileKey;
    const type = fileSizeDto.type || FileType.DEFAULT;

    const newPdfFile = await this.pdfFileModel.create({
      fileName: fileSizeDto.fileName,
      fileSize: fileSizeDto.fileSize,
      storagePath,
      ownerId: userId,
      type,
    });

    const newRecent = await this.recentDocumentModel.create({
      fileId: newPdfFile._id.toString(),
      userId: userId,
      date: new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
    });

    const xfdfDefault = `<?xml version="1.0" encoding="UTF-8" ?><xfdf xmlns="http://ns.adobe.com/xfdf/" xml:space="preserve"><pdf-info xmlns="http://www.pdftron.com/pdfinfo" version="2" import-version="4" /><fields /><annots><link page="0" rect="205.5,764.25,303,776.25" flags="print" name="b42c7108e90b6a20-82d75d7de885f322" width="0" style="solid"><apref gennum="0" objnum="7" x="205.5" y="776.25"/><OnActivation><Action Trigger="U"><URI Name="https://daa.uit.edu.vn/"/></Action></OnActivation></link><link page="0" rect="303,764.25,410.25,776.25" flags="print" name="b42c7109e90b6a21-82d75d7ce885f321" width="0" style="solid"><apref gennum="0" objnum="8" x="303" y="776.25"/><OnActivation><Action Trigger="U"><URI Name="https://daa.uit.edu.vn/"/></Action></OnActivation></link><link page="0" rect="29.25,744,63,752.25" flags="print" name="b42c710ae90b6a22-82d75d7be885f320" width="0" style="solid"><apref gennum="0" objnum="9" x="29.25" y="752.25"/><OnActivation><Action Trigger="U"><URI Name="https://daa.uit.edu.vn/"/></Action></OnActivation></link><link page="0" rect="63,744,72,752.25" flags="print" name="b42c710be90b6a23-82d75d7ae885f31f" width="0" style="solid"><apref gennum="0" objnum="10" x="63" y="752.25"/><OnActivation><Action Trigger="U"><URI Name="https://daa.uit.edu.vn/"/></Action></OnActivation></link><link page="0" rect="80.25,744,111,752.25" flags="print" name="b42c710ce90b6a24-82d75d79e885f31e" width="0" style="solid"><apref gennum="0" objnum="11" x="80.25" y="752.25"/><OnActivation><Action Trigger="U"><URI Name="https://daa.uit.edu.vn/user"/></Action></OnActivation></link><link page="0" rect="111,744,135,752.25" flags="print" name="b42c710de90b6a25-82d75d78e885f31d" width="0" style="solid"><apref gennum="0" objnum="12" x="111" y="752.25"/><OnActivation><Action Trigger="U"><URI Name="https://daa.uit.edu.vn/user"/></Action></OnActivation></link></annots><pages><defmtx matrix="1,0,0,-1,0,792" /></pages></xfdf>`;

    const newAnnotation = await this.annotationModel.create({
      pdfId: newPdfFile._id,
      xfdf: xfdfDefault,
    });

    return {
      newRecent,
      newPdfFile,
      newAnnotation,
    };
  }

  /**
   * Creates or bumps the caller's Recent entry in one atomic upsert. A find-then-create raced on the unique
   * (fileId, userId) index when the same file was opened twice at once and failed the request.
   */
  async updateRecent(fileId: Types.ObjectId | string, userId: Types.ObjectId | string) {
    await this.recentDocumentModel.updateOne(
      { fileId: new Types.ObjectId(fileId.toString()), userId: new Types.ObjectId(userId.toString()) },
      { $set: { date: new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) } },
      { upsert: true },
    );
  }

  /**
   * Forgets the shared presigned URL after access is revoked, so later requests get a fresh one.
   * A URL someone already holds stays valid until it expires (`PRESIGNED_URL_TTL_SECONDS`).
   */
  private async forgetDownloadUrl(file: PdfFileDocument) {
    await this.redisClient.del(file._id.toString());
  }

  private async removeRecent(fileId: Types.ObjectId | string, userIds: (Types.ObjectId | string)[]) {
    if (userIds.length === 0) return;
    await this.recentDocumentModel.deleteMany({
      fileId: fileId.toString(),
      userId: { $in: userIds.map((id) => id.toString()) },
    });
  }

  /** Access was already checked by `FileAccessGuard` (`FileRole.READ`); this loads what the viewer needs. */
  async getPdf(fileContext: FileContext, userId: Types.ObjectId | string | undefined) {
    const { file, access, storedAccess, link } = fileContext;

    // A signed-in user who opens a link keeps that access afterwards; a link never lowers a stored role.
    if (userId && link && access !== OWNER_ACCESS && access !== storedAccess && isGrantable(access)) {
      const userObjectId = new Types.ObjectId(userId.toString());
      const index = file.sharedWith.findIndex((entry) => sameId(entry.userId, userObjectId));
      if (index === -1) file.sharedWith.push({ userId: userObjectId, access });
      else file.sharedWith[index].access = access;
      file.markModified('sharedWith');
      await file.save();
    }

    const annotation = await this.annotationModel.findOne({ pdfId: file._id });
    if (!annotation) throw new BadRequestException('Annotation not found');

    const cacheKey = file._id.toString();
    let presignedUrl: string | null = await this.redisClient.get(cacheKey);
    if (!presignedUrl) {
      presignedUrl = await this.awsService.getPresignedUrl(file.storagePath, PRESIGNED_URL_TTL_SECONDS);
      if (!presignedUrl) throw new BadRequestException('File could not be loaded');
      // Cache for less than the URL lives, so a cached URL never hands out one that is about to expire.
      await this.redisClient.set(cacheKey, presignedUrl, 'EX', PRESIGNED_URL_CACHE_SECONDS);
    }

    if (userId) await this.updateRecent(file._id, userId);

    const ownerInformation = await this.userModel.findById(file.ownerId);

    return {
      file,
      owner: {
        gmail: ownerInformation?.gmail,
        fullName: ownerInformation?.fullName,
        avatar: ownerInformation?.avatar,
      },
      annotation,
      access,
      url: presignedUrl,
    };
  }

  /** Owner only (checked by `FileAccessGuard`). */
  async setIsPublic(file: PdfFileDocument, isPublic: boolean) {
    file.isPublic = isPublic;

    if (file.isPublic) {
      // Reuse existing links so turning sharing on again doesn't pile up tokens.
      for (const access of GRANTABLE_ACCESS) {
        if (!file.sharedLink.some((link) => link.access === access)) {
          file.sharedLink.push({ access, token: this.newToken(file) });
        }
      }
      file.markModified('sharedLink');
    } else {
      // Private means owner only: every link and every invited user loses access.
      await this.removeRecent(
        file._id,
        file.sharedWith.map((entry) => entry.userId),
      );
      file.sharedLink = [];
      file.sharedWith = [];
      await this.forgetDownloadUrl(file);
    }

    await file.save();

    return file;
  }

  /** Owner only (checked by `FileAccessGuard`). `ownerId` is the caller, used for the invitation email. */
  async addUserPermission(
    file: PdfFileDocument,
    ownerId: Types.ObjectId | string,
    userPermission: AddUserPermissionDto,
  ) {
    const targetUserId = new Types.ObjectId(userPermission.userId.toString());

    if (isFileOwner(file, targetUserId)) throw new BadRequestException('The owner already has full access');

    const index = file.sharedWith.findIndex((entry) => sameId(entry.userId, targetUserId));

    if (userPermission.access === AccessLevel.REMOVE) {
      if (index === -1) return file;
      file.sharedWith.splice(index, 1);
      await this.removeRecent(file._id, [targetUserId]);
      await this.forgetDownloadUrl(file);
    } else if (index !== -1) {
      file.sharedWith[index].access = userPermission.access;
    } else {
      // Invited users can only open a public file, so don't let an invite silently do nothing.
      if (!file.isPublic) throw new BadRequestException(MAKE_PUBLIC_FIRST);

      const user = await this.userModel.findById(targetUserId);
      if (!user) throw new BadRequestException('User not found');

      file.sharedWith.push({ userId: targetUserId, access: userPermission.access });
      await this.updateRecent(file._id, targetUserId);

      const owner = await this.userModel.findById(ownerId);
      this.client.emit('send_invitation', { user, owner, userPermission, file });
    }

    file.markModified('sharedWith');
    await file.save();

    return file;
  }

  /** Owner only (checked by `FileAccessGuard`). */
  async addLinkPermission(file: PdfFileDocument, access: GrantableAccess) {
    if (!file.isPublic) throw new BadRequestException(MAKE_PUBLIC_FIRST);

    const existedLink = file.sharedLink.find((link) => link.access === access);
    if (existedLink) return existedLink;

    const newData = { token: this.newToken(file), access };
    file.sharedLink.push(newData);
    file.markModified('sharedLink');
    await file.save();

    return newData;
  }

  /** Owner only (checked by `FileAccessGuard`). */
  async removeUserPermission(file: PdfFileDocument, targetUserId: Types.ObjectId | string) {
    const index = file.sharedWith.findIndex((entry) => sameId(entry.userId, targetUserId));
    if (index === -1) throw new BadRequestException('User not found');

    file.sharedWith.splice(index, 1);
    file.markModified('sharedWith');
    await file.save();
    await this.removeRecent(file._id, [targetUserId]);
    await this.forgetDownloadUrl(file);

    return { message: 'Permission removed successfully' };
  }

  /** Owner only (checked by `FileAccessGuard`). */
  async removeLinkPermission(file: PdfFileDocument, token: string) {
    const index = file.sharedLink.findIndex((link) => link.token === token);
    if (index === -1) throw new BadRequestException('Link not found');

    // Users who already joined through this link keep their stored access in `sharedWith`.
    file.sharedLink.splice(index, 1);
    file.markModified('sharedLink');
    await file.save();

    return { message: 'Permission removed successfully' };
  }

  private newToken(file: { sharedLink: { token: string }[] }) {
    const existing = new Set(file.sharedLink.map((link) => link.token));
    let token: string;
    do {
      token = uuidv4();
    } while (existing.has(token));
    return token;
  }
}
