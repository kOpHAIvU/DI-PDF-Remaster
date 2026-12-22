# OCR message samples

The messages of [docs/design/ocr-worker-design.md](../../docs/design/ocr-worker-design.md), section 2, as they travel
on RabbitMQ: NestJS's `{ pattern, data }` envelope around the JSON. Both test suites read these files, so the C#
worker and the NestJS API can't drift apart:

- `di_pdf_ocr/tests/DiPdf.Ocr.Tests/ContractTests.cs`
- `di_pdf_backend/src/module/ocr/ocr-contract.spec.ts`

| File | Written by | Read by |
|---|---|---|
| `job.json` | API | worker |
| `result-*.json` | worker | API |
| `invalid-*.json` | — | API, which must reject it |
