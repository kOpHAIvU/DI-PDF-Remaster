# OCR worker for scanned PDFs (technical design)

| | |
|---|---|
| **Status** | Phase 1 built, 2026-12-22. Choices made while building it are in section 6 |
| **What and why** | [ocr-worker-spec.md](./ocr-worker-spec.md): goals, why C#, hosting, phases, open questions |
| **Builds on** | [../find-and-organize-documents.md](../find-and-organize-documents.md) (search index and its queue), [../notifications-and-email.md](../notifications-and-email.md) (retries and dead-letter queue) |
| **New code** | `di_pdf_ocr/` (C#, .NET 10), one module and one collection in `di_pdf_backend`, one text in `di_pdf_viewer` |

## 1. How it works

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

## 2. Messages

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
| O5 | Pages with a mean confidence under 50 are dropped: wrong words in search are worse than none. The number is a first guess, set from the sample in [spec, section 5](./ocr-worker-spec.md) |
| O6 | Publishing a job never makes an upload fail, like `SearchIndexQueue` today |

**Limits per file**

| Limit | Value | Why |
|---|---|---|
| Download | 5 MB | The storage limit, so also the largest merged file |
| Pages read | 50 | Keeps one file from blocking the queue. The rest are counted in `skippedPages` |
| Characters per page | 20,000 | Same as the search index |
| Rendering | 300 DPI, at most 25 megapixels | A page can declare a huge size and fill the memory |
| Time | 60 s per page, 15 minutes per file | Tesseract is stopped when it runs over |

## 3. Backend changes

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

## 4. The worker (`di_pdf_ocr/`)

```text
di_pdf_ocr/
├── DiPdf.Ocr.sln
├── Dockerfile
├── contract/               JSON samples of section 2, read by both test suites
├── src/DiPdf.Ocr/
│   ├── Program.cs          Host and settings; `read <file.pdf>` runs the phase 0 trial
│   ├── JobConsumer.cs      Queue, acknowledgements, results
│   ├── FileReader.cs       One PDF to one result: pages, limits, confidence
│   ├── PdfPages.cs         Which pages need OCR; rendering
│   ├── OcrEngine.cs        Runs Tesseract with a time limit (TesseractTsv.cs reads its output)
│   ├── Downloader.cs       The presigned URL, at most 5 MB
│   └── Messages.cs         The JSON of section 2 (Queues.cs, Limits.cs: its options and limits)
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

## 5. Tests

| Layer | Tests |
|---|---|
| Worker | Text, scanned, mixed, Vietnamese, encrypted, damaged and oversized PDFs; time limits; every status; a result published before the acknowledgement |
| Backend | O1, O3, O4 and O6; a re-index keeps the OCR text; deleting a file deletes its row; a malformed result is rejected |
| Contract | The same JSON samples are read by both test suites, so the two languages can't drift apart |
| CI | New `ocr-ci.yml` for changes in `di_pdf_ocr/`: format check, `dotnet test`, image build |

## 6. Choices made while building it

| Question the design left open | Answer |
|---|---|
| When is `textStatus` `ocr`? | When at least one recognised page was added to the index. A mixed PDF whose scanned page was read is `ocr` too, so its results say the text may contain mistakes |
| Who retries? | The API: only it can make a new URL. The worker reports `failed` with a reason, and the API queues a new job with the next attempt or parks the old one in `ocr_jobs.dead` (without its URL) |
| A job that comes back unanswered (the worker stopped or crashed on it) | The worker reports `failed`, `error` instead of reading it again, so a PDF that crashes PDFium can't loop forever. The API's 3 attempts bound it |
| A result for a row that is no longer `pending` | Ignored, like one for an old `jobId`. A duplicate can't turn `done` into `failed` |
| A page that runs over 60 s | Tesseract is killed, the page is counted in `skippedPages`, and the other pages are kept. Only the 15-minute file limit gives `timeout` |
| The daily requeue | 03:30, files `pending` for over a day. It keeps the attempt number: a job that was never read is not a failed try |
| Queue options | `ocr_jobs` has `x-message-ttl` 86 400 000 as a 32-bit int on both sides (amqplib sends that type, and RabbitMQ refuses a different one). `ocr_results` has none |
| Local broker access | The worker container uses `guest`, which RabbitMQ allows only from localhost unless `loopback_users` is emptied. `docker-compose.yml` does that for development only |
| Running tests | `dotnet test` skips the Tesseract tests when it isn't installed; `docker build --target test` runs them all, and CI does that |

