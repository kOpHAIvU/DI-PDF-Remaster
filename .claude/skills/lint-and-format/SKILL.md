---
name: lint-and-format
description: ESLint 9 + Prettier workflow for both DI-PDF-Remaster apps (di_pdf_backend and di_pdf_viewer). Use when linting, formatting, fixing eslint errors, ordering imports, or when the user asks about code style or a Biome migration.
---

# Lint and format

Both apps use **ESLint 9 flat config** (`eslint.config.mjs`, ported from the Lumin platform configs) with
`eslint-plugin-prettier`, so Prettier problems show up as lint errors. Prettier settings are identical in both
apps: `printWidth: 120`, single quotes, semicolons, `trailingComma: "all"`, 2-space indent.

Run commands **inside the app folder** you changed:

| App | Lint | Fix | Format |
|---|---|---|---|
| `di_pdf_backend` | `npm run lint` | `npm run lint:fix` | `npm run format` |
| `di_pdf_viewer` | `npm run lint` | `npm run lint:fix` | `npm run format` |

## Before finishing code changes

Lint the files you touched: `npx eslint <files>` from the app folder (faster than the full run). Do not run a
repo-wide `lint:fix` or `format` unless asked: it rewrites unrelated files and bloats the diff.

## Import order (both apps, `import/order` = error)

Groups, separated by a blank line and alphabetized case-insensitively:

1. External packages and Node builtins
2. App aliases: `~/…` in the viewer, `@/…` in the backend
3. Relative imports (`./`, `../`)

```ts
import { useEffect } from 'react';
import { useParams } from 'next/navigation';

import { Loading } from '~/components/Loading';
import { useTranslation } from '~/hooks/useTranslation';

import { usePdfZoom } from './hooks/usePdfZoom';
```

## Rules agents trip on

Both apps:

- `unused-imports/no-unused-imports` and `unused-imports/no-unused-vars` are **errors**. Prefix intentionally unused args with `_`.
- `@typescript-eslint/no-shadow`: error.
- `@typescript-eslint/no-explicit-any` and `[type-safety]` casts (`as unknown as`, `as never`): error. See the `type-safety` skill.
- `import/no-extraneous-dependencies`: import only packages listed in that app's `package.json`.

Frontend (`di_pdf_viewer`):

- `sonarjs/cognitive-complexity`: error above 36. Split the component or move logic into a hook.
- `react-hooks/*` recommended rules: keep dependency arrays complete; don't silence them.
- `no-console`: only `console.warn` / `console.error` are allowed.
- `import/no-unresolved`: error. `@vulh/dsys` resolves through the `dsys` submodule alias, so run `git submodule update --init` if it fails.
- `jsx-a11y/no-noninteractive-element-interactions`: error for keyboard/mouse-down handlers on non-interactive elements.
- Un-awaited promises: write `void doThing()`. `sonarjs/void-use` is off for exactly this.

Backend (`di_pdf_backend`, type-checked rules):

- `@typescript-eslint/no-floating-promises`: warn. `await` or `void` every promise.
- `@typescript-eslint/no-empty-function`: error except constructors.
- `no-console`: warn. Prefer Nest's `Logger`.
- `**/*.js` is ignored; `*.spec.ts` relaxes `unbound-method` and unsafe-call rules.

## Biome

Do **not** migrate to Biome unless the user asks. This is not the Lumin monorepo, so `@luminpdf/biome-config`
does not exist here. If asked: keep width 120 and the same quote/semicolon style, dry-run first, and never run
`biome check --write` without confirmation.
