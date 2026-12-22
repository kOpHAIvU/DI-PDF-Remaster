# OCR worker for scanned PDFs (spec)

| | |
|---|---|
| **Status** | Phase 1 built, 2026-12-22, off by default (`OCR_ENABLED`). The phase 0 trial has not been run: the worker's `read` command is ready for it ([di_pdf_ocr/README.md](../../di_pdf_ocr/README.md)) |
| **How it is built** | [ocr-worker-design.md](./ocr-worker-design.md) |
| **Builds on** | [../find-and-organize-documents.md](../find-and-organize-documents.md) (search), the planned MCP server (reads the text in phase 2) |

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
messages in [design, section 2](./ocr-worker-design.md) are plain JSON, so the worker can be rewritten without changing the API.

## 4. What the user sees

| Case | Search result says |
|---|---|
| Waiting, or OCR off | As today: "Only the name was searched: this PDF is a scan" |
| Read | Matches with page and snippet as for any PDF, plus "Text recognised from a scan, may contain mistakes" |
| Nothing readable, or failed | As today |

Texts are in English and Vietnamese. There is no progress bar and no notification.

## 5. Hosting, cost and risks

The software is free. **Running it is the open problem**: the worker must be on to do anything, needs a full CPU core
while it reads, and has no web address that could wake it up.

| Where | Cost | Fits |
|---|---|---|
| Docker Compose on a developer's computer, as an optional profile | None | Phase 1. Jobs wait until it is on |
| The always-on VM in the README roadmap | The VM | Production, with a CPU limit so the API stays responsive |
| A free web host | None | Poor fit: these usually stop idle apps and limit CPU |

| Risk | Answer |
|---|---|
| A hostile PDF attacks PDFium or Tesseract | The container runs as a non-root user with a read-only file system, memory and CPU limits, and no database or S3 credentials |
| A presigned URL sits in a queue for up to 24 hours | It opens one file. It is never logged, and the broker needs a password and isn't public. The local `guest` account is for development only |
| Forged results on the queue | The broker user is the protection. The API still checks shape, `jobId` and limits |
| Poor accuracy on phone photos or stamps | Pages read with low confidence are dropped, and the result says that text may contain mistakes |
| A large backfill delays new uploads | The backfill waits while the queue has jobs |

## 6. Phases

| Phase | Contents | Depends on |
|---|---|---|
| **0. Trial** | Count the scans (section 1). Read 20 sample scans with the worker from the command line; measure accuracy and time per page | — |
| **1. Search** | Queues, `ocr_texts`, search, local Docker profile, backfill | 0, and `SEARCH_ENABLED` |
| **2. Assistants** | `GET /pdf-files/:id/text` returns the recognised pages, and the MCP server uses them for pages without text | 1, and phase 1 of the MCP server |
| **3. Production** | Runs on the always-on VM | The VM |

Build the MCP prototype first: it is smaller, needs no hosting and shows whether people want to ask about their
documents at all.

## 7. Acceptance checklist (phase 1)

- [ ] A scanned Vietnamese contract is found by a phrase on its second page, with and without accents.
- [ ] A PDF with one scanned page among normal ones is searchable on all of them.
- [ ] Uploading takes as long as before.
- [ ] With the worker off, uploads and search work as today; the scans are read once it is back.
- [ ] Running `search-reindex.ts` keeps the recognised text.
- [ ] A deleted file leaves no recognised text behind.
- [ ] Someone who loses access to a file can't find it by its recognised text.

## 8. Open questions

| # | Question | Blocks | Suggested answer |
|---|---|---|---|
| 1 | How many stored files are scans? | Everything | Count them first (phase 0) |
| 2 | Raise the 1 MB upload limit? | Usefulness | Decide after question 1. It affects storage cost and the 5 MB quota |
| 3 | Is C# worth a third language? | Phase 1 | Yes if learning or showing .NET is a goal. Otherwise Node.js or Python does the same job |
| 4 | When will the always-on VM exist? | Phase 3 | Run locally until then |
