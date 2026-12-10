import { Client } from '@elastic/elasticsearch';
import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { SearchDto } from './dto/search.dto';
import { SearchIndexer } from './search-indexer.service';
import {
  buildDidYouMeanRequest,
  buildSearchRequest,
  buildSuggestRequest,
  decodeCursor,
  encodeCursor,
  escapeRegex,
  markName,
} from './search-query';
import { isSearchEnabled } from './search.config';
import {
  ELASTICSEARCH_CLIENT,
  FALLBACK_LIMIT,
  HEALTH_INTERVAL_MS,
  MAX_SEARCH_RESULTS,
  SUGGEST_FILES,
  SUGGEST_FOLDERS,
} from './search.constants';
import {
  SearchCounts,
  SearchMatch,
  SearchOptions,
  SearchResponse,
  SearchResultItem,
  SuggestFile,
  SuggestFolder,
  SuggestResponse,
  TextStatus,
  EsHit,
  SuggestEntry,
} from './search.types';
import { DocumentItemsService } from '../library/document-items.service';
import { FoldersService } from '../library/folders.service';
import { LIST_FILE_FIELDS } from '../library/library.constants';
import { FolderRef, ListFile } from '../library/library.types';
import { Folder } from '../library/schemas/folder.schema';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';

/**
 * Search over file names, PDF text and notes (docs/find-and-organize-documents.md, section 6). Elasticsearch answers
 * when it is enabled and healthy; otherwise MongoDB answers by file name only, with `degraded: true`. Every hit is
 * checked against MongoDB again before it is returned, because the index can lag a few seconds behind.
 */
@Injectable()
export class SearchService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SearchService.name);
  private readonly enabled: boolean;
  private healthy = false;
  private healthTimer?: NodeJS.Timeout;

  constructor(
    @Inject(ELASTICSEARCH_CLIENT) private readonly es: Client,
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
    @InjectModel(Folder.name) private readonly folderModel: Model<Folder>,
    private readonly indexer: SearchIndexer,
    private readonly items: DocumentItemsService,
    private readonly folders: FoldersService,
    configService: ConfigService,
  ) {
    this.enabled = isSearchEnabled(configService);
  }

  async onModuleInit() {
    if (!this.enabled) return;
    await this.checkHealth();
    if (this.healthy) {
      try {
        await this.indexer.ensureIndex();
      } catch (error) {
        this.logger.error(`Could not create the search index: ${String(error)}`);
      }
    }
    this.healthTimer = setInterval(() => void this.checkHealth(), HEALTH_INTERVAL_MS);
    this.healthTimer.unref();
  }

  onModuleDestroy() {
    if (this.healthTimer) clearInterval(this.healthTimer);
  }

  /** Up unless the cluster is red or unreachable. */
  async checkHealth() {
    try {
      const health = await this.es.cluster.health({ timeout: '2s' });
      this.healthy = health.status !== 'red';
    } catch {
      this.healthy = false;
    }
    return this.healthy;
  }

  private get useElasticsearch() {
    return this.enabled && this.healthy;
  }

  async search(userId: string, dto: SearchDto): Promise<SearchResponse> {
    const started = Date.now();
    const options = this.options(dto);
    if (this.useElasticsearch) {
      try {
        return { ...(await this.searchElasticsearch(userId, options)), tookMs: Date.now() - started };
      } catch (error) {
        this.logger.error(`Elasticsearch search failed, answering from MongoDB: ${String(error)}`);
        this.healthy = false;
      }
    }
    return { ...(await this.searchMongo(userId, options)), tookMs: Date.now() - started };
  }

  async suggest(userId: string, q: string): Promise<SuggestResponse> {
    const query = q.trim();
    const folders = await this.suggestFolders(userId, query);
    if (this.useElasticsearch) {
      try {
        return { files: await this.suggestFilesElasticsearch(userId, query), folders, degraded: false };
      } catch (error) {
        this.logger.warn(`Elasticsearch suggest failed: ${String(error)}`);
        this.healthy = false;
      }
    }
    return { files: await this.suggestFilesMongo(userId, query), folders, degraded: this.enabled };
  }

  private options(dto: SearchDto): SearchOptions {
    return {
      q: dto.q.trim(),
      in: dto.in?.length ? dto.in : ['name', 'text', 'notes'],
      owner: dto.owner ?? 'any',
      folderId: dto.folderId,
      modified: dto.modified,
      starred: !!dto.starred,
      sort: dto.sort ?? 'best',
      cursor: decodeCursor(dto.cursor),
    };
  }

  private async searchElasticsearch(userId: string, options: SearchOptions): Promise<Omit<SearchResponse, 'tookMs'>> {
    const request = buildSearchRequest(this.indexer.alias, userId, options);
    const response = await this.es.search(request);
    const hits = response.hits.hits as EsHit[];
    const total = Math.min(this.totalOf(response.hits.total), MAX_SEARCH_RESULTS);
    const aggs = response.aggregations as Record<string, { doc_count: number }> | undefined;
    const counts: SearchCounts = {
      names: aggs?.names?.doc_count ?? 0,
      text: aggs?.text?.doc_count ?? 0,
      notes: aggs?.notes?.doc_count ?? 0,
      owner: { me: aggs?.owner_me?.doc_count ?? 0, others: aggs?.owner_others?.doc_count ?? 0 },
    };

    const items = await this.toResults(userId, hits);
    const seen = (options.cursor?.seen ?? 0) + hits.length;
    const last = hits[hits.length - 1];
    const nextCursor =
      last?.sort && hits.length === request.size && seen < total ? encodeCursor({ after: last.sort, seen }) : null;
    const didYouMean = total === 0 && !options.cursor ? await this.didYouMean(userId, options.q) : null;

    return { items, total, counts, nextCursor, didYouMean, degraded: false };
  }

  /** Re-checks each hit against MongoDB (access, Trash) and builds the result rows in hit order. */
  private async toResults(userId: string, hits: EsHit[]): Promise<SearchResultItem[]> {
    const ids = hits.map((hit) => hit._source?.fileId ?? hit._id).filter((id) => Types.ObjectId.isValid(id));
    if (ids.length === 0) return [];
    const files = await this.pdfFileModel
      .find({ _id: { $in: ids } })
      .select({ ...LIST_FILE_FIELDS, trashedAt: 1 })
      .lean<(ListFile & { trashedAt: Date | null })[]>();
    const byId = new Map(files.map((file) => [file._id.toString(), file]));
    const ordered = ids.flatMap((id) => byId.get(id) ?? []);
    const rows = this.items.readableRows(ordered, userId, () => null);
    const built = await this.items.toItems(rows, userId);
    const paths = await this.folderPaths(built.filter((item) => item.owner.id === userId).map((item) => item.folderId));

    const hitsById = new Map(hits.map((hit) => [hit._source?.fileId ?? hit._id, hit]));
    return built.map((item) => {
      const hit = hitsById.get(item.fileId);
      return {
        ...item,
        folderPath: (item.owner.id === userId && item.folderId && paths.get(item.folderId)) || [],
        nameHighlight: hit?.highlight?.fileName?.[0] ?? null,
        matches: hit ? this.matches(hit) : [],
        textStatus: (hit?._source?.textStatus as TextStatus | undefined) ?? null,
      };
    });
  }

  private matches(hit: EsHit): SearchMatch[] {
    const text = (hit.inner_hits?.pages?.hits.hits ?? []).flatMap((inner): SearchMatch[] => {
      const snippet = inner.highlight?.['pages.text']?.[0];
      const page = Number(inner.fields?.['pages.page']?.[0]);
      return snippet && page ? [{ kind: 'text', page, snippet }] : [];
    });
    const notes = (hit.inner_hits?.notes?.hits.hits ?? []).flatMap((inner): SearchMatch[] => {
      const snippet = inner.highlight?.['notes.text']?.[0];
      const page = Number(inner.fields?.['notes.page']?.[0]);
      const author = inner.fields?.['notes.author']?.[0];
      return snippet && page
        ? [{ kind: 'note', page, snippet, ...(typeof author === 'string' && author ? { author } : {}) }]
        : [];
    });
    // One of each when both matched, otherwise up to two of the one that did.
    if (text.length && notes.length) return [text[0], notes[0]];
    return [...text, ...notes].slice(0, 2);
  }

  /** "Did you mean": each word replaced by its best suggestion from file names or PDF text, if any changed. */
  private async didYouMean(userId: string, q: string): Promise<string | null> {
    try {
      const response = await this.es.search(buildDidYouMeanRequest(this.indexer.alias, userId, q));
      const suggest = response.suggest as Record<string, SuggestEntry[]> | undefined;
      if (!suggest) return null;
      let changed = false;
      const words = q.split(/\s+/);
      const corrected = words.map((word) => {
        const best = [...(suggest.names ?? []), ...(suggest.body ?? [])]
          .filter((entry) => entry.text.toLowerCase() === word.toLowerCase())
          .flatMap((entry) => entry.options)
          .sort((a, b) => b.score - a.score)[0];
        if (!best) return word;
        changed = true;
        return best.text;
      });
      return changed ? corrected.join(' ') : null;
    } catch {
      return null;
    }
  }

  /** Name-only search in MongoDB, for when Elasticsearch is off or down. */
  private async searchMongo(userId: string, options: SearchOptions): Promise<Omit<SearchResponse, 'tookMs'>> {
    const me = new Types.ObjectId(userId);
    const readable = [{ ownerId: me }, { isPublic: true, 'sharedWith.userId': me }];
    const owner = options.owner === 'me' ? { ownerId: me } : options.owner === 'others' ? { ownerId: { $ne: me } } : {};
    const files = await this.pdfFileModel
      .find({ fileName: { $regex: escapeRegex(options.q), $options: 'i' }, trashedAt: null, $or: readable, ...owner })
      .sort({ updatedAt: -1 })
      .limit(FALLBACK_LIMIT)
      .select({ ...LIST_FILE_FIELDS, trashedAt: 1 })
      .lean<(ListFile & { trashedAt: Date | null })[]>();
    const rows = this.items.readableRows(files, userId, () => null);
    const built = await this.items.toItems(rows, userId);
    const paths = await this.folderPaths(built.filter((item) => item.owner.id === userId).map((item) => item.folderId));
    const items: SearchResultItem[] = built.map((item) => ({
      ...item,
      folderPath: (item.owner.id === userId && item.folderId && paths.get(item.folderId)) || [],
      nameHighlight: markName(item.fileName, options.q),
      matches: [],
      textStatus: null,
    }));
    const mine = items.filter((item) => item.owner.id === userId).length;
    return {
      items,
      total: items.length,
      counts: { names: items.length, text: 0, notes: 0, owner: { me: mine, others: items.length - mine } },
      nextCursor: null,
      didYouMean: null,
      degraded: true,
    };
  }

  private async suggestFilesElasticsearch(userId: string, q: string): Promise<SuggestFile[]> {
    const response = await this.es.search(buildSuggestRequest(this.indexer.alias, userId, q));
    const hits = response.hits.hits as EsHit[];
    const ids = hits.map((hit) => hit._source?.fileId ?? hit._id);
    // Same re-check as full search: a file the caller lost access to never shows up.
    const files = await this.pdfFileModel
      .find({ _id: { $in: ids.filter((id) => Types.ObjectId.isValid(id)) } })
      .select({ ...LIST_FILE_FIELDS, trashedAt: 1 })
      .lean<(ListFile & { trashedAt: Date | null })[]>();
    const readable = new Set(this.items.readableRows(files, userId, () => null).map((row) => row.file._id.toString()));
    const folderIds = hits.flatMap((hit) => {
      const path = hit._source?.folderPath ?? [];
      return hit._source?.ownerId === userId && path.length ? [path[path.length - 1]] : [];
    });
    const paths = await this.folderPaths(folderIds);

    return hits.flatMap((hit) => {
      const source = hit._source;
      if (!source?.fileId || !readable.has(source.fileId)) return [];
      const path = source.folderPath ?? [];
      const folderId = path[path.length - 1];
      return [
        {
          id: source.fileId,
          name: source.fileName ?? '',
          nameHighlight: hit.highlight?.['fileName.prefix']?.[0] ?? markName(source.fileName ?? '', q) ?? '',
          ownerId: source.ownerId ?? '',
          ownerName: source.ownerName ?? '',
          folderPath: (source.ownerId === userId && folderId && paths.get(folderId)) || [],
        },
      ];
    });
  }

  private async suggestFilesMongo(userId: string, q: string): Promise<SuggestFile[]> {
    const me = new Types.ObjectId(userId);
    const files = await this.pdfFileModel
      .find({
        fileName: { $regex: `(^|\\s)${escapeRegex(q)}`, $options: 'i' },
        trashedAt: null,
        $or: [{ ownerId: me }, { isPublic: true, 'sharedWith.userId': me }],
      })
      .sort({ updatedAt: -1 })
      .limit(SUGGEST_FILES)
      .select({ ...LIST_FILE_FIELDS, trashedAt: 1 })
      .lean<(ListFile & { trashedAt: Date | null })[]>();
    const rows = this.items.readableRows(files, userId, () => null);
    const built = await this.items.toItems(rows, userId);
    const paths = await this.folderPaths(built.filter((item) => item.owner.id === userId).map((item) => item.folderId));
    return built.map((item) => ({
      id: item.fileId,
      name: item.fileName,
      nameHighlight: markName(item.fileName, q) ?? '',
      ownerId: item.owner.id,
      ownerName: item.owner.fullName,
      folderPath: (item.owner.id === userId && item.folderId && paths.get(item.folderId)) || [],
    }));
  }

  /** The caller's own folders whose name contains `q` (at a word start), with their file count and path. */
  private async suggestFolders(userId: string, q: string): Promise<SuggestFolder[]> {
    const folders = await this.folderModel
      .find({
        ownerId: new Types.ObjectId(userId),
        trashedAt: null,
        name: { $regex: `(^|\\s)${escapeRegex(q)}`, $options: 'i' },
      })
      .sort({ nameKey: 1 })
      .limit(SUGGEST_FOLDERS)
      .select('_id name ancestors')
      .lean();
    if (folders.length === 0) return [];
    const counts = await this.pdfFileModel.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { folderId: { $in: folders.map((folder) => folder._id) }, trashedAt: null } },
      { $group: { _id: '$folderId', count: { $sum: 1 } } },
    ]);
    const countById = new Map(counts.map((row) => [row._id.toString(), row.count]));
    return Promise.all(
      folders.map(async (folder) => ({
        id: folder._id.toString(),
        name: folder.name,
        fileCount: countById.get(folder._id.toString()) ?? 0,
        path: await this.folders.names(folder.ancestors),
      })),
    );
  }

  /** Root → folder path of each folder id. */
  private async folderPaths(folderIds: (string | null)[]): Promise<Map<string, FolderRef[]>> {
    const ids = [...new Set(folderIds.filter((id): id is string => !!id && Types.ObjectId.isValid(id)))];
    if (ids.length === 0) return new Map();
    const folders = await this.folderModel
      .find({ _id: { $in: ids } })
      .select('_id ancestors')
      .lean();
    const entries = await Promise.all(
      folders.map(
        async (folder) => [folder._id.toString(), await this.folders.names([...folder.ancestors, folder._id])] as const,
      ),
    );
    return new Map(entries);
  }

  private totalOf(total: number | { value: number } | undefined) {
    if (typeof total === 'number') return total;
    return total?.value ?? 0;
  }
}
