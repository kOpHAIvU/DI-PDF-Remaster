# Find and organize documents (implementation spec)

Status: **built** for phases 1 and 2 (folders, Move, Starred, Trash; Elasticsearch search). Phase 3 (tags) is not
built. Where the code differs from this spec:

- On the search page, the "Search in" and Owner filters are applied as `post_filter`, so the tab and owner counts don't
  change when you pick one.
- Paging uses `search_after` without a point-in-time, so a file indexed between pages can shift the order slightly.
- With `SEARCH_ENABLED` off, `/search` still answers (file names only, from MongoDB) with `degraded: true`.
- `?page=` opens the viewer on that page and `?q=` highlights every match (EmbedPDF's search plugin), revealing the
  one on that page; Esc clears the highlights.
- `GET /library/counts` (not in the first draft) feeds the sidebar badges.

It extends the Dashboard described in
[upload-and-dashboard.md](./upload-and-dashboard.md) and [recent-documents-redesign.md](./recent-documents-redesign.md).

Wireframe: the "Find and organize documents" design canvas
(<https://claude.ai/artifact/AisHPzjfEkZx5HqM6ku4j6>), artboards 1–6: My documents, search suggestions, search results,
Trash, Move dialog, phone.

Design spec (components, tokens, every state and string): [design/find-and-organize-design-spec.md](./design/find-and-organize-design-spec.md).

## Summary

Today the only way to find a file is to scroll the Recent list. There are no folders, no search, no favourites, and
deleting a file is permanent. This spec adds:

| Feature | What the user gets |
|---|---|
| **Sidebar** | Recent · My documents · Shared with me · Starred · Trash, plus the folder tree and the storage bar |
| **Folders** | Create, rename, nest (2 levels: a folder and its sub-folders), move files and folders, breadcrumbs |
| **Starred** | One click to pin a file; a Starred page |
| **Trash** | Deleting moves to Trash for 30 days; restore or delete forever; Undo toast |
| **Search** (Elasticsearch) | One box (`Ctrl K`) that searches **file names, text inside PDFs and annotation notes**, with suggestions while typing, highlighted snippets with page numbers, filters, typo tolerance and accent-insensitive Vietnamese |
| **Tags** (phase 3) | Labels on files, used as a search filter |

### Goals

1. A user with 100+ files finds any one in under 10 seconds, even when they only remember a phrase inside it.
2. Search never shows a file the user can't open.
3. Mongo stays the source of truth: if Elasticsearch is down or behind, nothing is lost and the app still works.

### Non-goals (v1)

- Shared folders (sharing stays per file, as today).
- OCR of scanned PDFs (text is only extracted from PDFs that have a text layer).
- Searching other people's files that aren't shared with you, or public-link files you never opened.
- Find-in-document (`Ctrl F`) inside the open viewer: a separate viewer feature.

---

## 1. Navigation

The Dashboard gets a left sidebar (dsys `Sidebar`; on phones it becomes a `Sheet`, and the main sections move to a bottom
bar, artboard 6).

| Item | Route | Shows |
|---|---|---|
| Recent | `/` | Today's Recent grid/list, unchanged |
| My documents | `/files`, `/files/<folderId>` | Folders, then files I own in that folder |
| Shared with me | `/shared` | Files where I'm in `sharedWith` |
| Starred | `/starred` | Files I starred, any owner |
| Trash | `/trash` | My trashed files and folders |
| Search | `/search?q=…&…filters` | Search results (artboard 3). Filters live in the URL so results can be bookmarked and Back works |

The header gets the search box (dsys `InputGroup` that opens a `Command` palette with suggestions, artboard 2).
`Ctrl K` / `⌘ K` focuses it from anywhere except inside the viewer.

The grid and list views, the card, the actions menu and the selection bar from the Recent redesign are reused on every
page. The actions menu gains **Move to…**, **Star / Unstar** and **Move to Trash** (replacing Delete).

---

## 2. Folders

### Model (`folders` collection)

```ts
@Schema({ timestamps: true })
class Folder {
  name: string;                  // 1–100 chars, trimmed, no "/"
  ownerId: ObjectId;             // ref User
  parentId: ObjectId | null;     // null = "My documents" root
  ancestors: ObjectId[];         // root → parent, for breadcrumbs and "everything inside"
  trashedAt: Date | null;
  trashedWith: ObjectId | null;  // the folder whose trashing took this one along (see Trash)
}
// indexes: { ownerId: 1, parentId: 1, name: 1 } unique (partial: trashedAt null),
//          { ancestors: 1 }, { ownerId: 1, trashedAt: 1 }
```

`PdfFile` gains `folderId: ObjectId | null` (null = root), `trashedAt`, `trashedWith` and, for phase 3, `tags: string[]`.

### Rules

- Folders belong to one owner. Only the owner's own files go in them. A file shared with me appears in **Shared with
  me**, never inside my folders.
- Max depth 2 (a top-level folder and one level of sub-folders; a sub-folder can't hold folders, only files); a move
  that would put any folder, counting what is inside it, past depth 2 returns `400 FOLDER_TOO_DEEP`. Max 500 folders per user. Names are unique among siblings (case-insensitive); on a clash the API returns
  `409 FOLDER_NAME_TAKEN` and the UI suggests "Invoices (2)".
- Moving a folder into itself or one of its descendants returns `400 FOLDER_CYCLE`.
- Moving a folder rewrites `ancestors` for it and all its descendants in one `bulkWrite`, and re-indexes the files
  inside (their `folderPath` changes, section 6).
- Uploading from inside a folder puts the file there (`POST /pdf-files/upload` takes an optional `folderId`).
- Drag and drop: a card can be dropped on a folder card or a sidebar folder. A keyboard path always exists through
  **Move to…** (artboard 5), because drag and drop alone isn't accessible.

---

## 3. Starred

A `stars` collection `{ userId, fileId, createdAt }` with a unique `{ userId, fileId }` index. Stars are per person:
starring a shared file doesn't change it for anyone else. Losing access to a file removes the star (same places that
call `removeRecent` today). `PUT /pdf-files/:id/star` and `DELETE /pdf-files/:id/star`, both idempotent, any role
that can read the file.

---

## 4. Trash

| Action | Result |
|---|---|
| Move a file to Trash (owner) | `trashedAt = now`. Nobody else can open it (`getPdf` returns `404`, as for a deleted file), it leaves every Recent / Shared / Starred list and search. Storage stays counted. A toast offers **Undo** for 8 s |
| Move a folder to Trash | The folder and everything in it get `trashedAt` and `trashedWith = <folderId>`, so a restore brings back exactly what went with it |
| Restore | Clears `trashedAt`. If the original folder is gone or trashed, the item comes back to the root and the toast says so |
| Delete forever / Empty trash | Calls today's `deleteFile` for each file (S3, annotations, Recent, storage), then removes folders |
| After 30 days | A daily `@nestjs/schedule` cron (`03:00`) deletes forever anything with `trashedAt` older than 30 days, in batches of 100 |
| Someone else's file in my list | "Remove from my list" stays as today: it removes my Recent entry and star, not the file |

Removing the file the moment it's trashed (rather than when it's purged) answers upload-and-dashboard known issue #1:
the collaboration room gets a `fileTrashed` event, and people with it open see "This file was moved to Trash by its
owner" instead of a silent 404 on their next save.

---

## 5. Lists: My documents, Shared with me, Starred

These are plain Mongo queries (no Elasticsearch), paginated like Recent (`page`, `limit=12`), and return the same
`RecentDocumentItem` shape plus `folderId` and `starred`, so the existing grid/list components render them.

| Endpoint | Query |
|---|---|
| `GET /folders/:id/contents` (`root` for the top) | sub-folders (all, sorted by name), then files `{ ownerId: me, folderId, trashedAt: null }` |
| `GET /pdf-files/shared` | `{ isPublic: true, 'sharedWith.userId': me, trashedAt: null }` |
| `GET /pdf-files/starred` | `stars` for me → files not trashed and still readable (`resolveFileAccess`) |

Sort options: Name, Last opened (from `recentdocuments`), Size, Date added. Filter chips (Type, Owner, Modified) on these
pages run the same query with extra conditions.

---

## 6. Search with Elasticsearch

### Why Elasticsearch, not Mongo `$text`

The backend already uses a Mongo text index for user search (`user.service.ts → searchUser`). It isn't enough here:

| Need | Mongo `$text` | Elasticsearch |
|---|---|---|
| Search inside PDF text and return **the page and a highlighted snippet** | No highlighting, no per-page hits | `nested` pages + `highlight` / `inner_hits` |
| Prefix while typing ("budg" → Budget) | No | `search_as_you_type` / edge n-grams |
| Typos ("budgte") | No | `fuzziness: AUTO`, "Did you mean" suggester |
| Vietnamese without accents ("ngan sach" → "ngân sách") | No folding | `asciifolding` analyzer |
| Relevance mixing name, text, notes, recency and stars | One score, fixed weights | Field boosts + `function_score` |
| Facet counts (Names 4 · Text 17 · Notes 5, Owner counts) | Separate queries | One request with `aggs` |

### Architecture

```text
 Browser ──REST──▶ NestJS API ──writes──▶ MongoDB (source of truth)
                     │   │
                     │   └─ publishes { type, fileId } ──▶ RabbitMQ queue "search_index" (durable)
                     │                                          │
                     │                                          ▼
                     │                               SearchIndexConsumer (same Nest app,
                     │                               or a separate worker later)
                     │                                 1. load file, folder path, sharing, stars, annotations from Mongo
                     │                                 2. if PDF changed: download from S3, extract text per page (pdf-parse)
                     │                                 3. index / delete the document in Elasticsearch
                     ▼
              SearchModule ──query──▶ Elasticsearch  (index alias "di_pdf_files")
```

- **New module** `src/module/search/` (`search.module.ts`, `search.service.ts`, `search.controller.ts`,
  `search-index.consumer.ts`, `search.constants.ts`, `search.types.ts`, `dto/`), following the `nestjs-backend` and
  `no-inline-definitions` skills.
- **Client**: `@elastic/elasticsearch` v8, one client provided by `SearchModule`, configured from env.
- **Why a queue** and not a direct ES call in each service: an upload or share change must not fail or slow down
  because Elasticsearch is slow; RabbitMQ retries; and text extraction (up to 1 MB PDF) is kept off the request.
  The queue is **durable** with persistent messages (unlike today's email queue, collaboration known issue #7).

### What triggers a re-index

Messages carry only `{ type: 'file.upsert' | 'file.delete' | 'file.content', fileId }`. The consumer always reads the
current state from Mongo, so messages can arrive twice or out of order safely.

| Event in the code | Message |
|---|---|
| `uploadPdf` | `file.content` (extract text + index) |
| `renameFile`, move, trash, restore, `setIsPublic`, add/remove user permission, star/unstar, tags | `file.upsert` (metadata only; keeps stored page text) |
| Annotations saved (`annotations.service.ts → batch`) | `file.upsert` (notes are re-read from the `annotations` collection), debounced: at most one per file per 30 s |
| Folder rename / move | `file.upsert` for every file under it |
| `deleteFile` (delete forever) | `file.delete` |

A file that's trashed stays in the index with `trashed: true` (so restore is cheap) and is always filtered out.

### Index mapping

Index `di_pdf_files_v1`, reached through the alias `di_pdf_files` so a mapping change is a new index + reindex + alias
swap with no downtime.

```jsonc
{
  "settings": {
    "number_of_shards": 1,
    "analysis": {
      "analyzer": {
        // "Ngân sách" and "ngan sach" both become "ngan sach"; the original token is kept so exact accents rank higher.
        "folded": { "tokenizer": "standard", "filter": ["lowercase", "folding_keep"] },
        "name_prefix": { "tokenizer": "standard", "filter": ["lowercase", "folding_keep", "edge_2_20"] }
      },
      "filter": {
        "folding_keep": { "type": "asciifolding", "preserve_original": true },
        "edge_2_20": { "type": "edge_ngram", "min_gram": 2, "max_gram": 20 }
      },
      "normalizer": { "folded_keyword": { "type": "custom", "filter": ["lowercase", "asciifolding"] } }
    }
  },
  "mappings": {
    "dynamic": "strict",
    "properties": {
      "fileId":      { "type": "keyword" },
      "fileName":    {
        "type": "text", "analyzer": "folded",
        "fields": {
          "prefix": { "type": "text", "analyzer": "name_prefix", "search_analyzer": "folded" },
          "sort":   { "type": "keyword", "normalizer": "folded_keyword" }
        }
      },
      "ownerId":     { "type": "keyword" },
      "ownerName":   { "type": "text", "analyzer": "folded" },
      "readerIds":   { "type": "keyword" },        // owner + sharedWith users (only while isPublic)
      "starredBy":   { "type": "keyword" },
      "folderId":    { "type": "keyword" },
      "folderPath":  { "type": "keyword" },        // ancestor ids + folderId: "everything under Finance"
      "folderNames": { "type": "text", "analyzer": "folded" },
      "tags":        { "type": "keyword", "normalizer": "folded_keyword" },
      "fileSize":    { "type": "long" },
      "createdAt":   { "type": "date" },
      "updatedAt":   { "type": "date" },
      "trashed":     { "type": "boolean" },
      "textStatus":  { "type": "keyword" },        // "ok" | "empty" (scanned) | "failed"
      "pages": {
        "type": "nested",
        "properties": {
          "page": { "type": "integer" },
          "text": { "type": "text", "analyzer": "folded", "term_vector": "with_positions_offsets" }
        }
      },
      "notes": {
        "type": "nested",
        "properties": {
          "page":   { "type": "integer" },
          "author": { "type": "keyword" },
          "text":   { "type": "text", "analyzer": "folded" }
        }
      }
    }
  }
}
```

Size check: a PDF is at most 1 MB and a user at most 5 MB, so a document is at most a few hundred KB of text. One shard
is plenty until well past 100 k files.

Vietnamese: the `standard` tokenizer splits on spaces, which suits Vietnamese (one syllable per token), and phrase
queries keep multi-syllable words together. The ICU plugin (`analysis-icu`) is a later option, not required.

### Text extraction

- `pdf-parse` is already a backend dependency. Use its `pagerender` hook to get text **per page**, normalize whitespace,
  and cap each page at 20 000 characters and the document at 300 pages.
- Annotation text comes from the `annotations` collection (one row per annotation since the EmbedPDF switch): rows with
  `deletedAt: null` and a non-empty `contents` in their engine record (`data`), with their `page` and `updatedBy` as
  author. `data` stays opaque to the rest of the API; only the indexer reads `contents` from it, in one helper next to
  the engine's record type, so a record format change breaks one place.
- A PDF with no text layer gets `textStatus: "empty"`; the result shows "Only the name was searched: this PDF is a scan".
- Extraction runs in the consumer with a 10 s timeout. A failure is logged, `textStatus: "failed"`, and the file is
  still searchable by name and notes.

### Access control (the most important rule)

Every search request is built by the backend; the browser never sends an ES query. The service always adds:

```jsonc
"filter": [
  { "term": { "readerIds": "<me>" } },
  { "term": { "trashed": false } }
]
```

`readerIds` mirrors `resolveFileAccess`: the owner, plus every `sharedWith` user **while `isPublic` is true** (making a
file private clears it). Signed-out guests can't search. Users who join through a link are already added to
`sharedWith` by the app, so link access needs no extra field.

Because the index can lag a few seconds behind Mongo, the service also re-checks the returned page of hits against Mongo
with `resolveFileAccess` and drops any that fail. That costs one `find({ _id: { $in: ids } })` per page (≤ 20 ids).
A revoked user can therefore never open a result, and at worst sees counts that are briefly one too high.

### Queries

**Full search** `GET /search`:

```jsonc
{
  "query": {
    "function_score": {
      "query": {
        "bool": {
          "filter": [ /* access, trashed, then: owner, folderPath, updatedAt range, tags, starredBy */ ],
          "should": [
            { "multi_match": { "query": "<q>", "fields": ["fileName^5", "fileName.prefix^2", "folderNames", "ownerName"],
                               "fuzziness": "AUTO", "prefix_length": 1 } },
            { "nested": { "path": "pages", "score_mode": "max",
                "query": { "match": { "pages.text": { "query": "<q>", "operator": "and", "fuzziness": "AUTO" } } },
                "inner_hits": { "size": 2, "_source": ["pages.page"],
                  "highlight": { "fields": { "pages.text": { "fragment_size": 140, "number_of_fragments": 1 } } } } } },
            { "nested": { "path": "notes", "score_mode": "max",
                "query": { "match": { "notes.text": "<q>" } },
                "inner_hits": { "size": 1, "_source": ["notes.page", "notes.author"],
                  "highlight": { "fields": { "notes.text": {} } } } } },
            { "match_phrase": { "fileName": { "query": "<q>", "boost": 10 } } }
          ],
          "minimum_should_match": 1
        }
      },
      "functions": [
        { "filter": { "term": { "starredBy": "<me>" } }, "weight": 1.3 },
        { "gauss": { "updatedAt": { "origin": "now", "scale": "60d", "decay": 0.7 } } }
      ],
      "boost_mode": "multiply"
    }
  },
  "highlight": { "pre_tags": ["<mark>"], "post_tags": ["</mark>"], "fields": { "fileName": {} } },
  "aggs": { /* counts for "Names / Text / Notes" tabs and the Owner filter */ },
  "_source": ["fileId"],
  "size": 20
}
```

- The "Search in" checkboxes drop the matching `should` clause.
- Highlights are **HTML-escaped by Elasticsearch** (`"encoder": "html"`), and the frontend renders only the
  `<mark>` tags (split the string on them; never `dangerouslySetInnerHTML`).
- Sorts: Best match (default), Last modified, Name (`fileName.sort`).
- Paging: `search_after` with a point-in-time for infinite scroll; at most 1 000 results.
- No hits: run the `term` suggester on `fileName` and `pages.text` and return `didYouMean`.

**Suggestions** `GET /search/suggest?q=` (artboard 2): only `fileName.prefix` and folder names, `size: 5` files +
3 folders, `_source` limited, target < 50 ms at the API. Called after 200 ms of no typing and at least 2 characters;
the frontend cancels the previous request (`AbortController`). Recent searches are kept in `localStorage`
per user (last 5), never sent anywhere.

### Response

```ts
interface SearchResultItem extends RecentDocumentItem {
  folderPath: { id: string; name: string }[];   // empty for shared files
  starred: boolean;
  nameHighlight: string | null;                  // "<mark>Budg</mark>et 2027 draft.pdf", escaped
  matches: {
    kind: 'text' | 'note';
    page: number;
    author?: string;                             // notes only
    snippet: string;                             // escaped, with <mark>
  }[];                                           // at most 2
}

interface SearchResponse {
  items: SearchResultItem[];
  total: number;                                 // capped at 1000, "1000+" in the UI
  counts: { names: number; text: number; notes: number; owner: { me: number; others: number } };
  nextCursor: string | null;
  didYouMean: string | null;
  degraded: boolean;                             // true when the Mongo fallback answered
  tookMs: number;
}
```

Clicking a text or note match opens `/file/<id>?page=<n>&q=<query>`. The viewer reads `page` and calls the engine
facade's `goTo(page)` (`src/lib/pdf-engine`) once the document is loaded. Highlighting `q` in the PDF needs a new
`find(query)` method on the facade, backed by EmbedPDF's search plugin; it ships in phase 2 with the results page,
and until then the viewer only jumps to the page.

### When Elasticsearch is down

- `SearchService` checks `cluster.health` at start-up and every 30 s. When it's red or unreachable, `/search` answers
  from Mongo (`fileName` regex on files I can read, escaped input, limit 20) with `degraded: true`, and the UI shows an
  `Alert`: "Only file names were searched. Full-text search is temporarily unavailable."
- Index messages stay in RabbitMQ and are processed when Elasticsearch is back.
- `npm run search:reindex` rebuilds the whole index from Mongo + S3 into a new index and swaps the alias. It is also
  how existing files get indexed the first time (backfill), in batches of 50.

### Infrastructure and configuration

`di_pdf_backend/docker-compose.yml` gains:

```yaml
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:8.15.0
    environment:
      - discovery.type=single-node
      - xpack.security.enabled=false   # local only; production uses an API key over HTTPS
      - ES_JAVA_OPTS=-Xms512m -Xmx512m
    ports:
      - 9200:9200
    volumes:
      - es_data:/usr/share/elasticsearch/data
```

New backend env vars (documented in the backend README and `.env.example`): `ELASTICSEARCH_NODE`
(`http://localhost:9200`), `ELASTICSEARCH_API_KEY` (empty locally), `ELASTICSEARCH_INDEX` (`di_pdf_files`),
`RABBITMQ_URL` (also fixes collaboration known issue #6 for the new queue). In production Elasticsearch is never exposed
publicly; only the API talks to it.

---

## 7. API summary

All routes need a signed-in user. File routes use the existing `FileAccessGuard` and roles.

| Method | Route | Role | Purpose |
|---|---|---|---|
| GET | `/search` | user | Full search: `q`, `in=name,text,notes`, `owner=any\|me\|others`, `folderId`, `modified=7d\|30d\|1y`, `tags`, `starred`, `sort`, `cursor` |
| GET | `/search/suggest` | user | Typeahead: `q` |
| POST | `/folders` | user | `{ name, parentId }` |
| GET | `/folders/tree` | user | All my folders (id, name, parentId) for the sidebar and the Move dialog |
| GET | `/folders/:id/contents` | folder owner | Sub-folders + files, paginated (`root` for the top level) |
| PATCH | `/folders/:id` | folder owner | Rename, recolour and/or move: `{ name?, color?, parentId? }` (`color`: default, teal, amber, rose, grey) |
| DELETE | `/folders/:id` | folder owner | Move to Trash with its contents |
| PATCH | `/pdf-files/move` | owner of each | `{ fileIds, folderIds, targetFolderId }`, all or nothing |
| PUT / DELETE | `/pdf-files/:id/star` | read | Star / unstar |
| GET | `/pdf-files/shared`, `/pdf-files/starred` | user | Lists (section 5) |
| DELETE | `/pdf-files/:id` | owner | **Changes**: moves to Trash instead of deleting |
| GET | `/trash` | user | My trashed files and top-level trashed folders |
| POST | `/trash/restore` | owner | `{ fileIds, folderIds }` |
| DELETE | `/trash/items` | owner | Delete forever: `{ fileIds, folderIds }` |
| DELETE | `/trash` | user | Empty trash |
| GET | `/library/counts` | user | Sidebar badges `{ myFiles, shared, starred, trash }`, each counted with its page's rule (Starred: files you can still open; Trash: top-level items) |

Rate limits: `/search` 30/min/user, `/search/suggest` 120/min/user (Redis counter, `429` with `Retry-After`).

---

## 8. Frontend

### Structure

```text
src/
  layout/DashBoardLayout/          + AppSidebar (dsys Sidebar), header search
  components/GlobalSearch/         Command palette: input, suggestion groups, recent searches
  views/Files/                     My documents + folder pages (reuses DashBoard/components)
  views/Shared/  views/Starred/  views/Trash/  views/Search/
  views/DashBoard/components/      + MoveDialog, FolderCard, NewFolderDialog, Highlighted (renders <mark> safely)
  services/folderService.ts  searchService.ts  trashService.ts   (+ types/constants files)
  hooks/useSearchParamsState.ts    filters <-> URL
```

### dsys components

`Sidebar`, `Sheet` (phone sidebar), `Breadcrumb`, `Command` + `Kbd` (search palette), `Dialog` (New folder, Move),
`AlertDialog` (Empty trash, Delete forever), `Checkbox` / `RadioGroup` / `Select` (filters), `Badge` (match kind, access),
`Tabs` (All / Names / Text / Notes), `Empty`, `Skeleton`, `Alert` (degraded search), `toaster` (Undo). No new dsys
component is needed; if a tree view is wanted later it belongs in dsys (`add-component` skill).

### Copy (en / vi, sample)

| Key | English | Tiếng Việt |
|---|---|---|
| `search.placeholder` | Search file names, text and notes | Tìm tên tệp, nội dung và ghi chú |
| `search.results` | {{count}} results for “{{q}}” | {{count}} kết quả cho “{{q}}” |
| `search.didYouMean` | Did you mean {{term}}? | Có phải bạn muốn tìm {{term}}? |
| `search.degraded` | Only file names were searched. Full-text search is temporarily unavailable. | Chỉ tìm theo tên tệp. Tìm kiếm toàn văn tạm thời không khả dụng. |
| `search.scanned` | Only the name was searched: this PDF is a scan | Chỉ tìm theo tên: PDF này là bản quét |
| `nav.myFiles` | My documents | Tài liệu của tôi |
| `nav.sharedWithMe` | Shared with me | Được chia sẻ với tôi |
| `nav.starred` | Starred | Có gắn sao |
| `nav.trash` | Trash | Thùng rác |
| `folder.new` | New folder | Thư mục mới |
| `folder.nameTaken` | A folder named “{{name}}” is already here | Đã có thư mục tên “{{name}}” ở đây |
| `trash.notice` | Items are deleted for good 30 days after you move them here. | Mục trong thùng rác sẽ bị xoá vĩnh viễn sau 30 ngày. |
| `trash.moved` | “{{name}}” moved to Trash | Đã chuyển “{{name}}” vào thùng rác |
| `common.undo` | Undo | Hoàn tác |

All strings go through `t()` in both translation files (`i18n` skill).

---

## 9. States and edge cases

| # | Scenario | Result |
|---|---|---|
| S1 | Type 1 character | No request; palette shows recent searches |
| S2 | Type "budg" | Within ~250 ms: files and folders whose names start with it, highlighted (artboard 2) |
| S3 | Press Enter | `/search?q=budg`: results with name, text and note matches (artboard 3) |
| S4 | Word only inside page 3 of a PDF | Result shows "Page 3" badge + snippet; click opens the viewer on page 3 with the word highlighted (every match in the file is highlighted; Esc clears them) |
| S5 | "ngan sach" | Matches "Ngân sách 2027.pdf" and Vietnamese text inside PDFs |
| S6 | Typo "budgte" | Fuzzy matches if any; otherwise empty state with "Did you mean budget?" |
| S7 | Owner makes a file private while I'm on the results page | Next request no longer returns it; opening a stale result shows NoPermission, as today |
| S8 | File uploaded 2 s ago | Found by name within ~5 s (index lag); text a few seconds later |
| S9 | Scanned PDF | Found by name and notes; result notes that it's a scan |
| S10 | Elasticsearch down | Name-only results with the degraded `Alert` |
| S11 | Move a folder into its own child | Disabled in the Move dialog; API `400 FOLDER_CYCLE` |
| S12 | Trash a folder with 6 files, then restore | All 6 come back inside it |
| S13 | Restore a file whose folder was deleted forever | Comes back to My documents root; toast says where |
| S14 | Trash a file someone has open | They see "This file was moved to Trash by its owner" |
| S15 | Star a file, then lose access | Star removed; it leaves Starred |
| S16 | Storage | Trashed files still count until deleted forever; the Trash page says so |
| S17 | Phone | Sidebar in a `Sheet`, bottom bar, filters in a `Drawer` behind "Filters · n" (artboard 6) |
| S18 | Keyboard | `Ctrl K` opens search, ↑ ↓ Enter in suggestions, Esc closes; everything drag-and-drop does is in a menu too |

---

## 10. Security and privacy

- Access filter added server-side on every query, plus the Mongo re-check (section 6). Tests must prove a removed
  user gets zero hits.
- User input is only ever placed in `match` / `multi_match` values, never in `query_string` (which accepts query syntax).
- Highlights are HTML-escaped by Elasticsearch and rendered by splitting on `<mark>`.
- Indexed text is as sensitive as the PDFs: Elasticsearch runs on a private network with authentication and TLS in
  production, and its snapshots are encrypted like the S3 bucket.
- Delete forever removes the ES document in the same flow; the reindex script drops documents whose file no longer exists.
- Search terms are not logged with the user id; recent searches stay in the browser.

## 11. Performance targets and metrics

| Measure | Target |
|---|---|
| `/search/suggest` p95 at the API | < 80 ms |
| `/search` p95 at the API | < 300 ms |
| Upload → searchable by name / by text | < 5 s / < 15 s |
| Index queue depth | Alert when > 1 000 or oldest message > 5 min |

Product metrics: share of Dashboard sessions that use search, search → open rate, zero-result rate (and its top terms,
aggregated, no user ids), number of users with at least one folder, Undo rate after Trash.

## 12. Rollout

| Phase | Scope | Notes |
|---|---|---|
| 1 | Sidebar, Folders, Move dialog, Starred, Trash (Mongo only) | Changes `DELETE /pdf-files/:id` to Trash. Release note needed |
| 2 | Elasticsearch: module, queue, consumer, backfill script, `/search`, `/search/suggest`, header search, results page, viewer `?page&q`, engine `find()` | Behind `SEARCH_ENABLED`; until it's on, the header box does the Mongo name search |
| 3 | Tags, saved searches, search inside "Shared with me" filters, ICU analyzer if needed | |

Each phase updates `docs/upload-and-dashboard.md` scenarios, the README feature list and `.env.example`.

## 13. Tests

- **Backend (Jest)**: folder rules (depth, cycles, unique names, ancestors rewrite); trash/restore/purge including
  `trashedWith`; `SearchService` builds the access filter for every request (unit test on the built query); consumer is
  idempotent (same message twice, out-of-order delete then upsert); fallback when the ES client throws.
- **Integration**: Elasticsearch in Testcontainers (or the compose service in CI): index three users' files, assert
  user B never sees user A's private file, sees it after sharing, and loses it after `setIsPublic(false)`.
  Accent folding and per-page highlights.
- **Frontend (Vitest + Testing Library)**: palette keyboard flow, `Highlighted` never renders HTML other than `<mark>`,
  filters sync with the URL, Move dialog disables invalid targets, Undo toast restores.

## 14. Open questions

Resolved:

1. ~~Should Recent stay the home page?~~ Yes: `/` is Recent; My documents is one click away in the sidebar.
2. ~~Edit users putting shared files into their own folders?~~ Not in v1 (non-goal); Starred covers "keep it handy".

Open (blocking means it must be answered before release):

3. **Product, non-blocking.** Is 30 days right for Trash, and should trashed files stop counting toward the 5 MB
   quota? Today they count, and the Trash notice says so.
4. **Engineering + ops, blocking for production.** Self-managed Elasticsearch in Docker, or a managed service
   (Elastic Cloud / OpenSearch Service)? The code works with either; OpenSearch would need its own client package.
5. **Product + data, non-blocking.** Section 11's product metrics (search use, search → open, zero-result rate,
   folder adoption, Undo rate) have no targets and nothing records them yet: the app has no analytics. Decide the
   tool and the targets (e.g. "30% of Dashboard sessions use search within a month") before judging the launch.

