---
name: type-safety
description: Project rule for DI-PDF-Remaster — no casts or annotations that switch TypeScript off (`as unknown as`, `as never`, `as any`, `any`, `@ts-ignore`, untyped `req`, unchecked `JSON.parse`). Use whenever writing or reviewing TypeScript in di_pdf_backend or di_pdf_viewer, when a type error tempts you to add a cast, or when wrapping a library's types.
---

# Don't switch the type checker off

A cast through `unknown` or `never` compiles whatever the value is. When the library or the API changes, the compiler
stays silent and the bug reaches the user. Fix the type instead.

## What to write instead

| Don't | Do |
|---|---|
| `x as unknown as Foo` | Find why the types differ. Usually the library exports the type: import it instead of copying it by hand |
| `fn(arg as never)` | Type `arg` where it is made: `const draft: AnnotationDraft = { … }`, or `as const` for a constant |
| `as any`, `: any`, `Promise<any>` | The real type, or `unknown` and narrow it |
| `@Request() req` | `req: AuthenticatedRequest`, or `PublicRequest` on `@Public()` routes (`@/common/types/request.types`) |
| `@Query() query: any` | A DTO, or `@Query('x') x: unknown` with a `typeof` check |
| `JSON.parse(text) as Foo` | `as Partial<Foo> \| null` or `unknown`, then check every field you use before returning `Foo` |
| `@ts-ignore`, `@ts-nocheck` | Fix the error. If a library's types are wrong, `@ts-expect-error -- <why>` on that one line |
| `value!` | Handle the missing case, or narrow with a check |
| No types for a package | Add its `@types/…` as a dev dependency |

## A plain `as` is fine when

- the value comes from outside the program (storage, network, a socket) **and** something checks it. Say what checks
  it in a comment. Example: `row.data as Annotation` in `createEngine.ts`, which the engine validates on import.
- TypeScript can't express what you know, such as `Object.keys(map) as ToolId[]`.

Cast once, at the boundary, into a typed variable. Don't repeat it at every use.

## Reading a union

Not every member has the field you want? Narrow with `'quadPoints' in item` or the discriminant (`item.subtype`).
To read several optional fields, declare a small interface with only those fields and pass the value without a cast, so
the compiler still checks that it fits (`ReadableAnnotation` in `createEngine.ts`).

## Tests

A partial test double may use `as unknown as T`. `any` is not allowed there either.

## What enforces it

- ESLint: `[type-safety]` messages (`no-restricted-syntax`) and `@typescript-eslint/no-explicit-any` are errors in both
  apps. Don't add an `eslint-disable` for them.
- `noImplicitAny` is on in both apps, so an untyped `req` doesn't compile.
- Not caught by lint: a plain `as` on unchecked data. Look for it in review:

```bash
grep -rnE "JSON\.parse\(.*\) as " di_pdf_backend/src di_pdf_viewer/src
```
