# di_pdf_ocr

A C# (.NET 10) background worker that makes scanned PDFs searchable. It reads jobs from RabbitMQ, downloads the PDF
from a presigned URL, reads the pages that have no text with Tesseract (Vietnamese and English), and sends the text
back. It has no database or S3 credentials.

- What and why: [docs/design/ocr-worker-spec.md](../docs/design/ocr-worker-spec.md)
- How: [docs/design/ocr-worker-design.md](../docs/design/ocr-worker-design.md)
- Messages: [contract/](./contract/README.md), read by the tests of both the worker and the API

## Run it locally

```bash
npm run infra:ocr                       # from the repo root: the usual containers plus this worker
# in di_pdf_backend/.env
OCR_ENABLED=true
SEARCH_ENABLED=true
```

Uploads are then queued for OCR. With the worker off, jobs wait in `ocr_jobs` for up to a day, and a daily task
queues files still waiting again. To queue files uploaded before OCR was on: `npm run ocr:backfill` in `di_pdf_backend`.

## Phase 0 trial

Reads local PDFs and prints the status, time and confidence of every scanned page, then the text:

```bash
docker build -t di_pdf_ocr .
docker run --rm -v "$PWD/samples:/samples:ro" di_pdf_ocr read /samples/contract.pdf /samples/invoice.pdf
```

`samples/` is git-ignored, so real documents stay out of the repository.

## Develop

```bash
dotnet test                              # Tesseract tests are skipped unless tesseract and its vie data are installed
docker build --target test .             # every test, with Tesseract
dotnet format                            # CI runs dotnet format --verify-no-changes
```

| Setting | Default | Meaning |
|---|---|---|
| `RABBITMQ_URL` | `amqp://guest:guest@localhost:5672` | Same broker as the API. In production, a user that can reach only the OCR queues |
| `OCR_LANGUAGES` | `vie+eng` | Tesseract languages |
| `TESSERACT_PATH` | `tesseract` | The Tesseract command |

| File | Does |
|---|---|
| `Program.cs` | Host and settings; `read` runs the trial |
| `JobConsumer.cs` | Queue, acknowledgements, results (one job at a time, acknowledged after its result is confirmed) |
| `FileReader.cs` | One PDF to one result: which pages, limits, confidence |
| `PdfPages.cs` | Which pages need OCR (PdfPig); rendering (PDFium) |
| `OcrEngine.cs`, `TesseractTsv.cs` | Runs Tesseract with a time limit and reads its output |
| `Downloader.cs` | The presigned URL, at most 5 MB. The URL is never logged |
| `Messages.cs`, `Queues.cs`, `Limits.cs` | The JSON, queue options and limits of the design |
