---
name: nestjs-backend
description: Conventions for di_pdf_backend (NestJS + Mongoose + Redis + RabbitMQ + S3 + Socket.io). Use when adding or changing a module, controller, service, DTO, Mongoose schema, guard, the socket gateway, caching, email queue, S3 storage, or file-permission logic in di_pdf_backend.
---

# NestJS backend (`di_pdf_backend`)

All paths are under `di_pdf_backend/`. The `@/…` alias maps to `src/…` (`tsconfig.json` paths).

## Layout

| Path | Role |
|---|---|
| `src/main.ts` | Bootstrap: global `ResponseInterceptor`, global `ValidationPipe`, Redis + RabbitMQ microservice transports |
| `src/app.module.ts` | Root module; registers `JwtAuthGuard` as the global `APP_GUARD` |
| `src/auth/` | Local + JWT + Google OAuth strategies (`passport/`), `auth.constants.ts` |
| `src/module/<feature>/` | Feature modules: `pdf-files`, `annotations`, `user`, `recent-document` |
| `src/module/<feature>/dto/` | `class-validator` DTOs |
| `src/module/<feature>/schemas/` | Mongoose `@Schema` classes and their enums |
| `src/common/` | `decorator/customize.ts` (`@Public()`), `Interceptor/`, `gateway/`, `redis/`, `dto/` (pagination), `helpers/` |
| `src/aws/` | `AwsService`: S3 upload, get, pre-signed URLs |
| `src/mail/` | `EmailQueue` (publisher), `EmailConsumer` (RabbitMQ, retries + dead-letter), `EmailRenderer` + Handlebars templates (`templates/*.hbs`, `*.txt.hbs`, every file in `partials/`); `notification-email.ts` + `email-copy.ts` build the notification and summary emails in English or Vietnamese |

A new feature module mirrors the existing ones:

```
src/module/<feature>/
  <feature>.module.ts
  <feature>.controller.ts
  <feature>.service.ts
  <feature>.controller.spec.ts
  <feature>.service.spec.ts
  dto/create-<feature>.dto.ts
  dto/update-<feature>.dto.ts      // PartialType(Create…Dto) from @nestjs/mapped-types
  schemas/<feature>.schema.ts
```

Register it in `app.module.ts`. Use `forwardRef(() => OtherModule)` only for real cycles (pdf-files ↔ user ↔
annotations already have them); don't add new cycles.

## Request pipeline

- **Auth is on by default.** Every route needs a valid JWT unless it has `@Public()`. Public routes may still see
  `req.user` as undefined: use `req?.user?._id`.
- `req.user` is `{ _id, username }` (from `JwtStrategy.validate`); `_id` is the user id **as a string**.
- **Responses are wrapped** by `ResponseInterceptor` into `{ statusCode, message: 'Success', data }`. Return the
  plain value from the controller; never wrap it yourself. The frontend's `apiRequest` unwraps `data`.
- **Validation:** `ValidationPipe({ transform, whitelist, forbidNonWhitelisted })`. Every body/query field must be
  declared on a DTO with a `class-validator` decorator, or the request is rejected. Use `@IsMongoId()` for ids,
  `@IsEnum(AccessLevel)` for access, `@IsOptional()` for optional fields.

## Controllers and services

- Controllers stay thin: read params/body/`req.user._id`, call one service method, return its result.
- Business rules, permission checks and DB access live in the service.
- Inject models with `@InjectModel(Model.name) private readonly model: Model<ModelDocument>`.
- Validate ids with `Types.ObjectId.isValid(id)` before querying.
- Compare ObjectIds as strings: `file.ownerId.toString() === userId.toString()` (an ObjectId never `===` a string).

## Errors

Throw Nest HTTP exceptions from services, with the status that matches the cause:

| Situation | Exception |
|---|---|
| Bad input | `BadRequestException` |
| Not logged in / bad token | `UnauthorizedException` |
| Logged in but not allowed | `ForbiddenException` |
| Missing resource | `NotFoundException` |

Older code throws `BadRequestException` for everything. Messages are part of the API: the viewer matches some of
them (`PDF_ERROR` in `di_pdf_viewer/src/services/pdfService.ts`, e.g. `'File id not found'`). When you change a
message or a status, update the frontend in the same change.

## File permissions

`PdfFile` (`module/pdf-files/schemas/pdf-file.schema.ts`) holds `ownerId`, `isPublic`, `sharedWith[]`
(`{ userId, access }`) and `sharedLink[]` (`{ access, token }`). `AccessLevel` is `View`, `Edit`, `Guest`,
`Remove`; the owner is reported as `'Owner'`.

- Resolve the caller's access in one place and reuse it. Don't re-implement the owner/shared/link checks per method.
- Every write (annotations, sharing, public toggle, delete) checks access on the server: only Owner/Edit may write
  annotations, only the Owner may change sharing.
- Keep the access strings identical to `ACCESS` in `di_pdf_viewer/src/services/types.ts`.

## Real-time gateway

`src/common/gateway/gateway.module.ts` (`GateWayModule`, Socket.io): `joinPdfRoom({ pdfId, shared })` joins a room
after the same role check as the HTTP routes. Clients only listen. After `PUT /annotations/:pdfId/batch` saves at least
one op, `AnnotationsService` calls `PdfCollabGateway.emitAnnotationsChanged`, which sends `annotations:changed
{ pdfId, ops, by }` to the room except socket `by` (the `X-Socket-Id` header). Annotations are one row each, with a
version; a stale `baseVersion` answers that op with `status: 409` and the current row. Event names and payloads must
match `di_pdf_viewer/src/views/PdfViewer/hooks/useAnnotationCollab.ts` and `src/services/types.ts`.

## Infrastructure

- **Redis** (`common/redis/redis.module.ts`, ioredis client): cache with an explicit TTL,
  `set(key, value, 'EX', seconds)`. Annotations and pre-signed URLs are cached this way. Invalidate the key when
  the underlying data changes.
- **RabbitMQ**: emails are queued with `EmailQueue.send(EMAIL_PATTERN.X, job)` (typed per pattern in `mail/email.types.ts`)
  and handled in `mail/email.consumer.ts`. A job carries only what its template shows, never a user document.
  Notifications go through `NotificationsService.notify()` (`module/notifications`), which also queues their emails.
  Never send mail inline in a request.
- **S3** via `AwsService`. Store the object key (`storagePath`), hand out pre-signed URLs, and never log the full
  pre-signed URL (the query string is the credential).
- Config comes from `ConfigService` / `.env` (see `.env.example`). Add new keys to `.env.example` without values.

## Tests

Jest specs sit next to the code (`*.spec.ts`); e2e lives in `test/` (`npm run test:e2e`). Provide mocks for
injected models (`getModelToken(Model.name)`), Redis and other services in `Test.createTestingModule`.

```bash
cd di_pdf_backend
npm test -- pdf-files       # one area
npm run lint
```

## Logging

Use Nest's `Logger` (`private readonly logger = new Logger(MyService.name)`) instead of `console.log`
(`no-console` warns). Never log JWTs, passwords, share-link tokens or pre-signed URLs.
