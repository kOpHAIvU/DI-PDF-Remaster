import { Client, errors } from '@elastic/elasticsearch';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Readable } from 'stream';

import { AwsService } from '@/aws/aws.service';

import { withOcrPages } from './ocr-pages';
import { extractPdfText } from './pdf-text';
import {
  DEFAULT_INDEX_ALIAS,
  ELASTICSEARCH_CLIENT,
  INDEX_MAPPINGS,
  INDEX_SETTINGS,
  INDEX_VERSION,
} from './search.constants';
import { NoteText, PageText, SearchMetadata, TextStatus } from './search.types';
import { noteText } from '../annotations/annotations.mapper';
import { Annotation } from '../annotations/schemas/annotation.schema';
import { Folder } from '../library/schemas/folder.schema';
import { Star } from '../library/schemas/star.schema';
import { OcrText } from '../ocr/schemas/ocr-text.schema';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';
import { User } from '../user/schemas/user.schema';

/**
 * Turns a file in MongoDB into its search document. It always reads the current state, so a message that arrives
 * twice or out of order does no harm: the last one processed writes what is true now.
 */
@Injectable()
export class SearchIndexer {
  private readonly logger = new Logger(SearchIndexer.name);
  readonly alias: string;

  constructor(
    @Inject(ELASTICSEARCH_CLIENT) private readonly es: Client,
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    @InjectModel(Folder.name) private readonly folderModel: Model<Folder>,
    @InjectModel(Star.name) private readonly starModel: Model<Star>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Annotation.name) private readonly annotationModel: Model<Annotation>,
    @InjectModel(OcrText.name) private readonly ocrTextModel: Model<OcrText>,
    private readonly awsService: AwsService,
    configService: ConfigService,
  ) {
    this.alias = configService.get<string>('ELASTICSEARCH_INDEX') || DEFAULT_INDEX_ALIAS;
  }

  /** Creates `<alias>_v<n>` and points the alias at it, unless the alias already exists. */
  async ensureIndex() {
    if (await this.es.indices.existsAlias({ name: this.alias })) return;
    await this.createIndex(`${this.alias}_v${INDEX_VERSION}`, true);
  }

  async createIndex(name: string, withAlias: boolean) {
    await this.es.indices.create({
      index: name,
      settings: INDEX_SETTINGS,
      mappings: INDEX_MAPPINGS,
      ...(withAlias ? { aliases: { [this.alias]: {} } } : {}),
    });
  }

  async indexContent(fileId: string, index = this.alias) {
    const file = await this.load(fileId);
    if (!file) return this.remove(fileId, index);

    const [metadata, extracted, ocrPages] = await Promise.all([
      this.metadata(file),
      this.pageText(file),
      this.ocrPages(file._id),
    ]);
    const { pages, status } = withOcrPages(extracted, ocrPages);
    await this.es.index({
      index,
      id: fileId,
      document: { ...metadata, pages, textStatus: status },
      refresh: false,
    });
  }

  /** `file.upsert`: metadata and notes only, the stored page text is kept. A file not indexed yet is fully indexed. */
  async indexMetadata(fileId: string) {
    const file = await this.load(fileId);
    if (!file) return this.remove(fileId);

    try {
      await this.es.update({ index: this.alias, id: fileId, doc: await this.metadata(file), retry_on_conflict: 3 });
    } catch (error) {
      if (!this.isNotFound(error)) throw error;
      await this.indexContent(fileId);
    }
  }

  /** `file.delete`, or a file that no longer exists. */
  async remove(fileId: string, index = this.alias) {
    try {
      await this.es.delete({ index, id: fileId });
    } catch (error) {
      if (!this.isNotFound(error)) throw error;
    }
  }

  private load(fileId: string) {
    if (!Types.ObjectId.isValid(fileId)) return null;
    return this.pdfFileModel.findById(fileId).lean<PdfFile & { _id: Types.ObjectId }>();
  }

  private async metadata(file: PdfFile & { _id: Types.ObjectId }): Promise<SearchMetadata> {
    const fileId = file._id.toString();
    const folder = file.folderId ? await this.folderModel.findById(file.folderId).select('ancestors').lean() : null;
    const folderPath = folder ? [...folder.ancestors, folder._id] : [];
    const [owner, stars, folders, notes] = await Promise.all([
      this.userModel.findById(file.ownerId).select('fullName').lean(),
      this.starModel.find({ fileId: file._id }).select('userId').lean(),
      folderPath.length
        ? this.folderModel
            .find({ _id: { $in: folderPath } })
            .select('_id name')
            .lean<{ _id: Types.ObjectId; name: string }[]>()
        : Promise.resolve<{ _id: Types.ObjectId; name: string }[]>([]),
      this.notes(fileId),
    ]);
    const names = new Map(folders.map((entry) => [entry._id.toString(), entry.name]));

    // Mirrors `resolveFileAccess`: the owner, plus every invited user while the file is public.
    const readerIds = [
      file.ownerId.toString(),
      ...(file.isPublic ? file.sharedWith.map((entry) => entry.userId.toString()) : []),
    ];

    return {
      fileId,
      fileName: file.fileName ?? '',
      ownerId: file.ownerId.toString(),
      ownerName: (owner as { fullName?: string } | null)?.fullName ?? '',
      readerIds: [...new Set(readerIds)],
      starredBy: stars.map((star) => star.userId.toString()),
      folderId: file.folderId?.toString() ?? null,
      folderPath: folderPath.map((id) => id.toString()),
      folderNames: folderPath.flatMap((id) => names.get(id.toString()) ?? []),
      tags: [],
      fileSize: Number(file.fileSize) || 0,
      createdAt: file.createdAt ? new Date(file.createdAt).toISOString() : null,
      updatedAt: file.updatedAt ? new Date(file.updatedAt).toISOString() : null,
      trashed: !!file.trashedAt,
      notes,
    };
  }

  /** Live annotations that carry text, with their page and who last edited them. */
  private async notes(fileId: string): Promise<NoteText[]> {
    const rows = await this.annotationModel
      .find({ pdfId: fileId, annotationId: { $exists: true }, deletedAt: null })
      .select('page data updatedBy')
      .lean<Annotation[]>();
    const withText = rows.flatMap((row) => {
      const text = noteText(row.data);
      return text ? [{ page: row.page, updatedBy: row.updatedBy, text }] : [];
    });
    const authorIds = [...new Set(withText.flatMap((row) => (row.updatedBy ? [row.updatedBy] : [])))].filter((id) =>
      Types.ObjectId.isValid(id),
    );
    const authors = authorIds.length
      ? await this.userModel
          .find({ _id: { $in: authorIds } })
          .select('fullName')
          .lean()
      : [];
    const names = new Map(authors.map((author) => [author._id.toString(), (author as { fullName?: string }).fullName]));
    return withText.map((row) => ({
      page: row.page,
      author: (row.updatedBy && names.get(row.updatedBy)) || null,
      text: row.text,
    }));
  }

  /** Reads the PDF from S3 and extracts its text. A failure is logged and the file stays searchable by name and notes. */
  private async pageText(file: PdfFile & { _id: Types.ObjectId }): Promise<{ pages: PageText[]; status: TextStatus }> {
    try {
      const body = await this.awsService.getFile(file.storagePath);
      const buffer = await this.toBuffer(body);
      return await extractPdfText(buffer);
    } catch (error) {
      this.logger.warn(`Text extraction failed for ${file._id.toString()}: ${String(error)}`);
      return { pages: [], status: 'failed' };
    }
  }

  /** Pages the OCR worker recognised (`ocr_texts`), kept in MongoDB so a re-index doesn't lose them. */
  private async ocrPages(fileId: Types.ObjectId): Promise<PageText[]> {
    const row = await this.ocrTextModel.findOne({ fileId, status: 'done' }).select('pages').lean();
    return row?.pages ?? [];
  }

  private async toBuffer(body: unknown): Promise<Buffer> {
    if (!body) throw new Error('Empty S3 object');
    const withBytes = body as { transformToByteArray?: () => Promise<Uint8Array> };
    if (typeof withBytes.transformToByteArray === 'function')
      return Buffer.from(await withBytes.transformToByteArray());
    const chunks: Buffer[] = [];
    for await (const chunk of body as Readable) chunks.push(Buffer.from(chunk as Buffer));
    return Buffer.concat(chunks);
  }

  private isNotFound(error: unknown) {
    return error instanceof errors.ResponseError && error.meta.statusCode === 404;
  }
}
