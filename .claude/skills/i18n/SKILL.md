---
name: i18n
description: i18next workflow for di_pdf_viewer (English + Vietnamese). Use when adding or changing any user-visible text, translation JSON keys, pluralization, or the language switcher.
---

# i18n

Languages: `en` (default and fallback) and `vi`, defined in `src/constants/language.ts` (`LANGUAGES`,
`LANGUAGE_OPTIONS`, `DEFAULT_LANGUAGE`, `LANGUAGE_STORAGE_KEY`). All paths below are under `di_pdf_viewer/`.

## Files that must stay in sync

| File | Role |
|------|------|
| `public/i18n/translation-en.json` | English strings |
| `public/i18n/translation-vi.json` | Vietnamese strings, **same keys** |
| `src/constants/language.ts` | Supported languages and storage key |
| `src/localization/index.ts` | `initI18n()` (called once from `src/app/providers.tsx`) and `changeLanguage()` |
| `src/localization/loadTranslation.ts` | Fetches the JSON from `/i18n/` |
| `src/utils/language.ts` | Picks the language: stored choice → browser language → English |
| `src/hooks/useTranslation.ts` | App-wide hook, single `translation` namespace |

Never add a key to only one JSON file. Never hardcode user-visible English (or Vietnamese) in components,
toasts, popups, `aria-label`s or `placeholder`s.

## Usage

Import the app hook, not `react-i18next` directly:

```tsx
import { useTranslation } from '~/hooks/useTranslation';

const { t } = useTranslation();
<span>{t('dashboard.recentDocuments')}</span>
t('dashboard.totalDocuments', { count: totalDocs })
```

Keys are dotted paths in one `translation` namespace. Top-level groups today: `app`, `common`, `placeholder`,
`validation`, `header`, `guestDashboard`, `dashboard`, `viewer`, `sharing`, `annotation`, `popup`, `signIn`,
`signUp`, `notFound`. Add new keys under the closest existing group before creating a new one; reuse `common.*`
for generic words (Cancel, Save, …).

## Plurals and interpolation

Use i18next `_one` / `_other` suffixes and pass `count`. Vietnamese has no plural form, but still provide both
keys so lookups never fall back to English. Interpolate values (`{{name}}`) instead of concatenating strings.

## Switching language

Call `changeLanguage(lang)` from `~/localization`. It loads the bundle if needed, stores the choice in
`localStorage` and switches i18next. Do not add URL prefixes or extra routers for language.

## Backend messages

Error messages from `di_pdf_backend` are English strings. Do not show `error.message` to the user directly; map
known errors (for example `PDF_ERROR` in `src/services/pdfService.ts`) to translated keys.

## Checklist

1. Add the key to **both** JSON files, in the same position, with valid JSON (no trailing commas).
2. Use `t('group.key')` in the component.
3. Check both languages render: switch language in the header.
