---
name: no-inline-definitions
description: Project rule for DI-PDF-Remaster — never define a type, interface, enum or constant inside a backend module/service/controller/gateway file, a frontend component file, or a frontend service file; put them in a sibling types/constants file. Use whenever writing or editing code in di_pdf_backend or di_pdf_viewer, before adding any `type`, `interface`, `enum` or top-level `const`.
---

# No types or constants inside module, service and component files

Files that hold logic (a Nest module, service, controller or gateway; a React component; a frontend
service) contain **only that logic**. Every top-level `type`, `interface`, `enum` and value `const`
they need lives in a sibling file and is imported. This is enforced by ESLint (`no-restricted-syntax`)
in both apps, so code that breaks it fails `npm run lint`.

## Which files the rule covers

| App | Files |
|---|---|
| `di_pdf_backend` | `src/**/*.service.ts`, `*.module.ts`, `*.controller.ts`, `*.gateway.ts`, `src/main.ts` |
| `di_pdf_viewer` | every `.tsx` under `src/components/`, `src/views/`, `src/layout/`, `src/app/` (except `src/app/layout.tsx`, whose `metadata` and `next/font` loader are Next.js conventions) and `src/services/*.ts` (except `types.ts` / `constants.ts`) |

Not covered: hooks, contexts, utils, DTOs, schemas, config files, and the vendored `dsys/` package.

## What is not allowed at the top level of those files

- `type X = …`, `interface X {}`, `enum X {}`, exported or not
- `const X = <value>`: strings, numbers, objects, arrays, `as const` maps, computed values such as
  `Array.from(…)`

## What is still allowed

- Functions and components: `function Foo()`, `const foo = () => …`, `const Bar = memo(…)` / `forwardRef(…)` / `lazy(…)`
- The service object itself in a frontend service file: `export const pdfService = { … }` (the name ends in `Service`)
- Classes, and anything *inside* a function or class body

## Where things go

| Defined in | Types go to | Constants go to |
|---|---|---|
| Backend `foo.service.ts` / `foo.module.ts` / … | `foo.types.ts` in the same folder | `foo.constants.ts` in the same folder (e.g. `auth/auth.constants.ts`) |
| Frontend component `components/Foo/index.tsx` | `components/Foo/types.ts` | `components/Foo/constants.ts` |
| Frontend component in a shared folder (`pages/X/components/*.tsx`) | `pages/X/components/types.ts` | `pages/X/components/constants.ts` |
| Frontend page `pages/X/index.tsx` | `pages/X/types.ts` | `pages/X/constants.ts` |
| Frontend `services/*.ts` | `services/types.ts` | `services/constants.ts` |

Constants that are shared app-wide belong in `di_pdf_viewer/src/constants/` (frontend) or the closest
shared folder (backend), not in a component's own `constants.ts`.

Component props interfaces count too: `interface FooProps` goes in the folder's `types.ts`.

## Checklist when editing

1. Before adding a `type` / `interface` / `enum` / value `const` to a covered file, add it to the sibling
   file instead (create it if missing) and import it.
2. If you touch a covered file that still has one, move it out in the same change.
3. Run the lint in the app you changed: `npm run lint` (frontend: `di_pdf_viewer`, backend: `di_pdf_backend`).
   Messages that start with `[no-inline-definitions]` point to this skill.
