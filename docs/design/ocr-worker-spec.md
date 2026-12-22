# OCR worker for scanned PDFs (spec)

| | |
|---|---|
| **Status** | Draft, 2026-12-22. Nothing is built |
| **Builds on** | [../find-and-organize-documents.md](../find-and-organize-documents.md) (search index and its queue), [../notifications-and-email.md](../notifications-and-email.md) (retries and dead-letter queue), [mcp-server-spec.md](./mcp-server-spec.md) (reads the text in phase 2) |
| **New code** | `di_pdf_ocr/` (C#, .NET 10), one module and one collection in `di_pdf_backend`, one text in `di_pdf_viewer` |

## 1. Problem

A scanned PDF is a set of pictures. Search can't look inside it: the result says "Only the name was searched: this PDF
is a scan". An AI assistant connected through the MCP server can't read it either.

**Users can then** find a scanned contract by the words on its pages, in Vietnamese or English.

**Check the need first.** Uploads are limited to 1 MB, and many scans are larger, so there may be few scans stored.
Before phase 1, count the files whose index entry has `textStatus: empty`. If it is only a handful, raise the upload
limit first or don't build this.

## 2. Goals

1. The text of a scanned PDF becomes searchable without the user doing anything.
2. Uploading and searching stay as fast as today, and keep working when the worker is off.
3. The worker holds no database or S3 credentials.
4. No paid software or OCR service.

**Not in this version**

| Left out | Why |
|---|---|
| Selecting or highlighting recognised text in the viewer | Needs word positions and a text layer in the PDF |
| Handwriting, tables, right-to-left scripts | Tesseract reads them poorly |
| Changing the stored PDF | The original stays as uploaded |
| Page previews, export or compression in C# | Separate jobs. Add them only when each has its own need |

## 3. Why a separate C# worker

OCR keeps a CPU core busy for a long time. Inside the API it would slow every request, so it needs its own process.

That process could be written in Node.js or Python too. C# is a **choice, not a requirement**: RabbitMQ and PDFium have
good free .NET libraries, and .NET 10 is supported until November 2028. The cost is a third language to maintain. The
messages in section 5 are plain JSON, so the worker can be rewritten without changing the API.

## 4. How it works

```mermaid
flowchart LR
  API["NestJS API"] -- "ocr_jobs" --> W["di_pdf_ocr<br/>(C#)"]
  W -- "presigned URL" --> S3[("S3")]
  W -- "ocr_results" --> API
  API --> M[("MongoDB<br/>recognised text")]
  API --> ES[("Elasticsearch")]
```

1. A PDF is uploaded, or created by a merge. The API publishes a job to the durable `ocr_jobs` queue.
2. The worker downloads the PDF and checks each page for text. A page that already has text is skipped, so a normal
   PDF finishes at once and a PDF with only some scanned pages works too.
3. Each page without text is rendered to an image and read by Tesseract.
4. The worker publishes the text to `ocr_results`. The API stores it and re-indexes the file.

**The text is stored in MongoDB, not only in Elasticsearch.** Today page text exists only in the index and is extracted
again on every `file.content` message, so a re-index would erase the OCR result and require doing it all again.

## 5. Messages

NestJS wraps messages as `{ pattern, data }`. The worker reads that envelope and writes the same one.

**`ocr_jobs`**, pattern `ocr.requested`:

```json
{ "jobId": "…", "fileId": "…", "url": "<presigned S3 URL>", "attempt": 1 }
```

**`ocr_results`**, pattern `ocr.finished`:

```json
{
  "jobId": "…",
  "fileId": "…",
  "status": "done",
  "pages": [{ "page": 1, "text": "…", "confidence": 87 }],
  "skippedPages": 0
}
```

| Status | Meaning |
|---|---|
| `done` | Scanned pages were read. `pages` holds only those pages |
| `not_needed` | Every page already has text |
| `no_text` | There are scanned pages, but nothing readable on them |
| `failed` | Gave up. `reason` is `encrypted`, `damaged`, `too_large`, `timeout`, `url_expired` or `error` |

**Rules**

| # | Rule |
|---|---|
| O1 | The URL is valid for 24 hours and an unread job expires after the same time. A daily task queues files still `pending` after 24 hours again, so a worker that was off for days catches up |
| O2 | One job at a time (`prefetch` 1). A job is acknowledged only after its result was published |
| O3 | `error`, `timeout` and `url_expired` are tried 3 times in all, each retry with a new URL. `encrypted`, `damaged` and `too_large` are final. After the last try the file is marked `failed` and the job goes to `ocr_jobs.dead` |
| O4 | A result may arrive twice, late, or for a deleted file. The API writes by `fileId`, ignores a `jobId` that is no longer current, and ignores files that no longer exist |
| O5 | Pages with a mean confidence under 50 are dropped: wrong words in search are worse than none. The number is a first guess, set from the sample in section 9 |
| O6 | Publishing a job never makes an upload fail, like `SearchIndexQueue` today |

**Limits per file**

| Limit | Value | Why |
|---|---|---|
| Download | 5 MB | The storage limit, so also the largest merged file |
| Pages read | 50 | Keeps one file from blocking the queue. The rest are counted in `skippedPages` |
| Characters per page | 20,000 | Same as the search index |
| Rendering | 300 DPI, at most 25 megapixels | A page can declare a huge size and fill the memory |
| Time | 60 s per page, 15 minutes per file | Tesseract is stopped when it runs over |

## 6. Backend changes

New module `module/ocr`, off by default behind `OCR_ENABLED`, like `SEARCH_ENABLED`.

**Collection `ocr_texts`**, one row per file:

| Field | Meaning |
|---|---|
| `fileId` | Unique |
| `jobId`, `attempt`, `requestedAt` | The current job |
| `status` | `pending`, `done`, `not_needed`, `no_text`, `failed` |
| `reason` | Set when `failed` |
| `pages[]` | `{ page, text }` for the recognised pages |

| Where | Change |
|---|---|
| `PdfFilesService.storePdf` | Publishes a job next to the `file.content` message |
| `PdfFilesService.deleteFile` | Deletes the row with the file's other data |
| `SearchIndexer.indexContent` | Adds the recognised pages to those `extractPdfText` found. A page's own text wins |
| `TextStatus` | New value `ocr`: the file is searchable thanks to OCR |
| Result consumer | Checks the message's shape, stores it, then publishes `file.content` |
| `scripts/ocr-backfill.ts` | Queues existing files, a few at a time |

OCR text follows the file's access rules because it is only used through the search index, which already filters by
reader. It is never logged.

## 7. What the user sees

| Case | Search result says |
|---|---|
| Waiting, or OCR off | As today: "Only the name was searched: this PDF is a scan" |
| Read | Matches with page and snippet as for any PDF, plus "Text recognised from a scan, may contain mistakes" |
| Nothing readable, or failed | As today |

Texts are in English and Vietnamese. There is no progress bar and no notification.

## 8. The worker (`di_pdf_ocr/`)

```text
di_pdf_ocr/
├── DiPdf.Ocr.sln
├── Dockerfile
├── src/DiPdf.Ocr/
│   ├── Program.cs          Host and settings
│   ├── JobConsumer.cs      Queue, acknowledgements, results
│   ├── PdfPages.cs         Which pages need OCR; rendering
│   ├── OcrEngine.cs        Runs Tesseract with a time limit
│   └── Messages.cs         The JSON of section 5
└── tests/DiPdf.Ocr.Tests/
```

| Part | Licence | For |
|---|---|---|
| .NET 10 (LTS) | MIT | A `BackgroundService` |
| `RabbitMQ.Client` 7 | Apache-2.0 / MPL-2.0 | Queues |
| `PdfPig` | Apache-2.0 | Finding pages that already have text |
| `PDFtoImage` | MIT | Rendering pages with PDFium |
| Tesseract 5 with `vie` and `eng` data | Apache-2.0 | OCR. Installed in the Docker image and run as a command, so a stuck page can be stopped |

Avoided: iText (AGPL or paid) and current MassTransit versions (commercial licence).

| Setting | Meaning |
|---|---|
| `RABBITMQ_URL` | Same broker as the API. Best with a user that can reach only the OCR queues |
| `OCR_LANGUAGES` | Default `vie+eng` |

## 9. Hosting, cost and risks

The software is free. **Running it is the open problem**: the worker must be on to do anything, needs a full CPU core
while it reads, and has no web address that could wake it up.

| Where | Cost | Fits |
|---|---|---|
| Docker Compose on a developer's computer, as an optional profile | None | Phase 1. O1 lets jobs wait until it is on |
| The always-on VM in the README roadmap | The VM | Production, with a CPU limit so the API stays responsive |
| A free web host | None | Poor fit: these usually stop idle apps and limit CPU |

| Risk | Answer |
|---|---|
| A hostile PDF attacks PDFium or Tesseract | The container runs as a non-root user with a read-only file system, memory and CPU limits, and no database or S3 credentials |
| A presigned URL sits in a queue for up to 24 hours | It opens one file. It is never logged, and the broker needs a password and isn't public. The local `guest` account is for development only |
| Forged results on the queue | The broker user is the protection. The API still checks shape, `jobId` and limits |
| Poor accuracy on phone photos or stamps | O5 drops weak pages, and the result says that text may contain mistakes |
| A large backfill delays new uploads | The backfill waits while the queue has jobs |

## 10. Phases

| Phase | Contents | Depends on |
|---|---|---|
| **0. Trial** | Count the scans (section 1). Read 20 sample scans with the worker from the command line; measure accuracy and time per page | — |
| **1. Search** | Queues, `ocr_texts`, search, local Docker profile, backfill | 0, and `SEARCH_ENABLED` |
| **2. Assistants** | `GET /pdf-files/:id/text` returns the recognised pages, and the MCP server uses them for pages without text | 1, and phase 1 of the MCP server |
| **3. Production** | Runs on the always-on VM | The VM |

Build the MCP prototype first: it is smaller, needs no hosting and shows whether people want to ask about their
documents at all.

## 11. Tests

| Layer | Tests |
|---|---|
| Worker | Text, scanned, mixed, Vietnamese, encrypted, damaged and oversized PDFs; time limits; every status; a result published before the acknowledgement |
| Backend | O1, O3, O4 and O6; a re-index keeps the OCR text; deleting a file deletes its row; a malformed result is rejected |
| Contract | The same JSON samples are read by both test suites, so the two languages can't drift apart |
| CI | New `ocr-ci.yml` for changes in `di_pdf_ocr/`: format check, `dotnet test`, image build |

## 12. Acceptance checklist (phase 1)

- [ ] A scanned Vietnamese contract is found by a phrase on its second page, with and without accents.
- [ ] A PDF with one scanned page among normal ones is searchable on all of them.
- [ ] Uploading takes as long as before.
- [ ] With the worker off, uploads and search work as today; the scans are read once it is back.
- [ ] Running `search-reindex.ts` keeps the recognised text.
- [ ] A deleted file leaves no recognised text behind.
- [ ] Someone who loses access to a file can't find it by its recognised text.

## 13. Open questions

| # | Question | Blocks | Suggested answer |
|---|---|---|---|
| 1 | How many stored files are scans? | Everything | Count them first (phase 0) |
| 2 | Raise the 1 MB upload limit? | Usefulness | Decide after question 1. It affects storage cost and the 5 MB quota |
| 3 | Is C# worth a third language? | Phase 1 | Yes if learning or showing .NET is a goal. Otherwise Node.js or Python does the same job |
| 4 | When will the always-on VM exist? | Phase 3 | Run locally until then |
