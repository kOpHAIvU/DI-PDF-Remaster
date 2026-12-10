---
name: product-review
description: Product-owner review of di_pdf_viewer screens and flows before they ship — checks that each view has one clear primary action, that the same job works the same way on every page, that every entry point leads somewhere usable (phones included), and that numbers, labels and empty states tell the truth. Use when the user asks for a product, PO or UX review of a feature, asks whether a screen "feels like a product", or before opening a PR that adds or changes Dashboard pages. Pairs with ui-ux-design (which owns the visual and accessibility audit and the build rules).
---

# Product review (product-owner mode)

Review the feature as the person who owns its outcome, not as its author. The question for every screen is:
**can a user who has never seen it finish their job without guessing?** Read the code and the spec
(`docs/*.md`); walk each flow from every way in. Report findings, then fix them unless the user only asked
for the review.

## 1. Map the feature before judging it

Write down, briefly:
- **Jobs**: the 3–5 things users come to do (e.g. "find a file I half remember", "tidy files into folders").
- **Entry points**: every way into each screen: sidebar, bottom bar (phones), header, links in toasts,
  empty-state buttons, deep links (`?q=`, `?page=`), redirects.
- **Shell**: what is visible on every page (header, sidebar, bottom bar). Page-level controls must be judged
  together with the shell, not alone.

## 2. Checklist

### One primary action per view
- Count filled (`Button` default / `destructive`) buttons visible at once, **shell included**, at desktop and
  phone widths. More than one is a finding.
- The shell's primary (the sidebar's **New**) is the view's primary on desktop. Page headers repeat it only
  where the shell hides it (phones: `md:hidden`).
- Empty states, inline forms inside dialogs and secondary panels use `outline` / `ghost`.
- A dialog has exactly one primary: its confirm button. Nested "create" forms inside it are `outline`.

### Same job, same control
- One component per job across pages: the same sort/filter toolbar on every list, the same row menu,
  the same selection bar. A page with its own variant is a finding unless the spec says why.
- Same label for the same action everywhere (check `translation-en.json` for near-duplicates such as
  "Upload file" vs "From local file"). Sentence case, no Title Case.
- Destructive styling comes from a dsys variant (`destructive`, `destructive-outline`), never from
  `className` colour overrides.

### Every entry point leads somewhere usable
- Follow each entry point at phone width. A page that needs input (a query, a selection) must let the user
  give it **on that page**: e.g. the search page has its own editable query field.
- Deep links restore state (filters in the URL, `?page=` opens that page) and survive reload and Back.
- Actions that hide things (Trash, Move, Unstar) offer Undo or a link to where the item went.

### Shell actions fit the page
- Hide shell actions that make no sense on a page (e.g. **New** on Trash and Search: you can't upload into
  Trash, and New on Search has no folder context). Keep navigation, hide creation.

### Numbers and states tell the truth
- Counts come from the server total, not `rows.length` of a paged list; adjust for optimistic removals.
- Zero is not a label: "Filters" not "Filters (0)".
- Every list has loading (skeleton), empty (with the next step), error (with Try again) and partial states.
- Limited modes say so (e.g. search without Elasticsearch: "only file names are searched").

### Copy
- Says what happened and what to do next; no backend messages verbatim; en **and** vi keys for every string
  (`i18n` skill); unused keys removed.

## 3. Report

```
## Product review: <feature>
**Jobs:** …   **Entry points checked:** desktop ✅ phone ✅ deep links ✅
### Major
- [file:line] What the user hits → why it matters → fix
### Minor
- …
### Decisions needed
- Trade-offs the owner must choose (with a recommendation)
```

Then fix, following `ui-ux-design` §4 (dsys only, tokens only, `t()` for text) and the project rules
(`no-inline-definitions`, `i18n`, `lint-and-format`). A missing dsys variant is added in `dsys` (its
`add-component`/`release` rules: version bump + CHANGELOG), not faked with `className`.

## 4. Verify

- Recount primary buttons per view at 375 / 768 / 1280.
- Walk each entry point again on a phone width.
- `npm run lint`, `npm run typecheck`, `npm test` in `di_pdf_viewer`.
