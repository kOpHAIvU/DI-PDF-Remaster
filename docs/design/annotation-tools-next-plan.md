# Annotation tools: next steps (plan)

| | |
|---|---|
| **Status** | Implemented, 2026-12-10: phases 1–4 on `feat/annotation-review-merge` |
| **Builds on** | [viewer-redesign-spec.md](./viewer-redesign-spec.md) (section 11 tool rail, 16 future), [pdf-engine-decision.md](./pdf-engine-decision.md), [../viewer-and-annotations.md](../viewer-and-annotations.md) |

## 1. Where things stand

The idea that started this plan ("the toolbar has 5 shapes and free text in `constants/annotationTools.ts`, Apryse
WebViewer already has the tools") describes the viewer **before** PR #30–#31. WebViewer has been replaced by EmbedPDF,
`annotationTools.ts` is gone, and known issue 5 is closed. Today, for Owner and Edit:

| Idea item | State | Where |
|---|---|---|
| Highlight, underline, strikeout (plus squiggly) | **Done** | Tool rail → Highlight (H U K G) |
| Sticky notes | **Done** (one text per note, no replies) | Note (N), `NotePopover` |
| Freehand ink, highlighter pen, eraser | **Done** | Draw (F E) |
| Signature: draw, type, upload, place | **Done** (saved in `localStorage`, up to 4) | Sign (S), `SignatureDialog` |
| Stamps Approved / Reviewed / Draft / Rejected / Confidential, ✓ ✗, image | **Done** | Stamp (Q I) |
| **Date stamp** | Missing | — |
| Undo / redo | Keys only (Ctrl Z / Y) and the delete toast; **no buttons** | `engine.undo/redo/canUndo/canRedo` exist, unused by UI |
| **Annotation list panel** (jump to each, filter by author) | Missing | — |

Open known issues that touch the same area: **13** (Bring to front / Send to back is not saved) and **14** (ink strokes
within 1 s are not joined, no "Copy text" on a markup's menu, no "no text on this page" pill).

So the real work is: **an annotations panel**, **undo / redo buttons**, **a date stamp**, and closing issues 13–14.

## 2. Goals and non-goals

**Goals**

1. Anyone who can open a file (Viewer and Guest too) can see every annotation in one list, filter it by author, type
   and text, and jump to one.
2. Editors can undo and redo without knowing the shortcut, on desktop and phone.
3. A date stamp ("APPROVED · 10 DEC 2026" style) in the Stamp panel.
4. Close known issues 13 and 14.
5. **Document history**: editors see who changed what and when, preview the annotations as they were at any save, and
   restore one annotation or the whole set to that point.

**Non-goals** (stay in spec section 16): comment threads / replies / mentions / resolve, locking annotations to their
author, server-side saved signatures, certified digital signatures, redaction, measurement, form fields.

## 3. Phases

| Phase | Scope | Size | Depends on |
|---|---|---|---|
| **1. Quick wins** | Undo / redo buttons, date stamp, issue 14 items | S (2–3 days) | — |
| **2. Annotations panel** | Facade additions, panel UI, filters, jump, live updates | M (5–7 days) | — |
| **3. Persist drawing order** | Issue 13: an `order` per row on the backend | S (1–2 days) | — |
| **4. Document history** | Revisions log, History tab, preview, restore | M–L (backend 3 days, frontend 5 days) | Phase 2 (shares the panel) |

Phases 1 and 3 can ship on their own; phase 2 is the headline feature; phase 4 reuses phase 2's panel. Suggested PR
order: 1 → 2 → 3 → 4 (backend) → 4 (frontend), one PR each.

---

## 4. Phase 1: quick wins

### 4.1 Undo / redo buttons

- **Engine facade** (`src/lib/pdf-engine/types.ts`): add an event `history: { canUndo: boolean; canRedo: boolean }`,
  emitted by `createEngine.ts` after every history change (EmbedPDF history plugin's change callback). Today the app
  can call `canUndo()` but has no way to know when to re-read it.
- **Hook** `hooks/useHistoryState.ts`: subscribes to `history`, returns `{ canUndo, canRedo, undo, redo }`; cleanup in
  the effect's return (pdf-viewer rule).
- **UI**: two icon buttons (`faRotateLeft`, `faRotateRight`) in a new last group of `ToolRail`, tooltips
  "Undo Ctrl Z" / "Redo Ctrl Y" (⌘ on a Mac, as the shortcuts dialog). Disabled when the stack is empty. Hidden for
  View / Guest (the rail already is). On phones they sit at the end of the tool strip.
- Undo/redo of loads, 409 merges and remote changes stays impossible (they add no undo step), so the buttons only
  touch the user's own actions, as the keys do.
- **i18n**: reuse `viewer.undo`; add `viewer.redo` (en "Redo", vi "Làm lại").

### 4.2 Date stamp

- Stamp panel gets a **Date** row under the presets: a toggle "Add date" that appends today's date to the chosen
  preset (APPROVED · 10 DEC 2026), plus a standalone "Date" stamp (just the date and the signed-in user's name).
- The stamp is drawn to a canvas like the other presets (same code path as `STAMP_PRESETS`, same 600 px downsize,
  same `placeImage`), so nothing changes on the engine or backend.
- Stamp text is document content and stays English and uppercase (spec 11.8); the date uses a fixed English format
  `DD MMM YYYY` so a Vietnamese and an English user produce the same stamp. Only the panel labels are translated.
- Constants (`DATE_STAMP_FORMAT`, colours) go in `components/constants.ts` (no inline definitions rule).

### 4.3 Known issue 14

- **Join ink strokes** drawn within 1 s (`INK_JOIN_MS = 1000`) into one Ink annotation (spec 11.5): in
  `createEngine.ts`, when a new ink annotation is created on the same page within the window, append its paths to
  the previous one and delete the new one, as one undo step.
- **Copy text** on a markup's menu (`useMenuItems.ts`): reads the text under the markup's quads. Needs facade
  `getTextOf(id): Promise<string>`.
- **"No text on this page" pill**: when a Highlight tool is active and the page under the pointer has no text layer,
  `ToolStatusPill` says so. Needs facade `pageHasText(page): Promise<boolean>` (cache per page).

---

## 5. Phase 2: annotations panel

### 5.1 User stories

- As a reviewer I open a 40-page contract and see the 12 annotations on it, without scrolling page by page.
- As an owner I filter to one colleague's notes and go through them in order.
- As a viewer (read-only) I can still read the list and jump to each note.
- When a collaborator adds a note, it appears in my list without a reload.

### 5.2 Engine facade (only `src/lib/pdf-engine/` changes)

| Addition | Why |
|---|---|
| `list(): AnnotationInfo[]` | The panel's data. Sorted by page, then top to bottom |
| `AnnotationInfo.modified: string \| null` (ISO) and `rect: { x, y, w, h }` in page points | "2 h ago" and sort order. **Verify** EmbedPDF 3.6 fills `modified`/`created` on its annotation objects; if not, write `modified` ourselves on create/update |
| `AnnotationInfo.excerpt: string \| null` | Note / free text contents, or the marked-up text for highlight/underline/strikeout (via `getTextOf`, phase 1), cut to 140 chars |
| `focus(id)` | Goes to the page, scrolls the annotation into the centre, selects it. Works in read-only mode (selection is allowed there, A5) |
| event `annotations: undefined` | Fired after `load`, `apply` (remote, 409) **and** local changes. The existing `change` event leaves out loads and remote rows on purpose (saving), so the panel cannot use it |

Keep the facade in app terms (ids, 1-based pages, hex colours); no EmbedPDF types leak out.

### 5.3 Data in the app

- `hooks/useAnnotationList.ts`: subscribes to `annotations`, re-reads `engine.list()` (throttled 150 ms; remote batches
  can bring many rows), and derives the filtered list with `useMemo`.
- Filters state: `{ authors: string[]; kinds: KindGroup[]; query: string }`, kept for the session only.
- Kind groups (for the filter and icons): **Notes**, **Text markup** (highlight, underline, strikeout, squiggly),
  **Drawings** (ink, highlighter pen), **Shapes**, **Text boxes**, **Signatures and stamps**.
- **Author** today is the free text name the client writes (`author` prop = full name). Filtering by name is enough for
  phase 2. Two users with the same name would merge; to fix that later the backend can return `createdBy` (user id)
  per row; out of scope now.

### 5.4 UI

- **One Review panel for both features.** A single header button, **Review** (ghost, panel icon), opens a 360 px panel
  with dsys `Tabs`: **Annotations** (with its count) | **History**. It reopens on the last tab used. Key **`C`**
  (free in `keymap.ts`; add it to `ShortcutsDialog/constants.ts` too). Viewers see the Annotations tab only.
- **Visual hierarchy** (the wireframe's rule): file name 16/600 → active tab 14/600 with a 2 px primary underline →
  row text 14/400 in `foreground` → meta 12/400 `muted-foreground`. One filled primary button per screen: Share in
  the header; while previewing a version, Restore takes that place and Share drops to `outline`. Everything else in
  the header is ghost or icon-only. The document sits on a darker desk colour so the page leads.
- **Layout**: docked on the right from `lg` (the document area shrinks, zoom fit modes recompute); a dsys `Sheet`
  from the right on `md`; a bottom `Drawer` on phones with the same tabs. The docked panel is not a floating
  surface, so principle 2 ("one floating surface at a time") still holds for menus, editor and tool panels; the phone
  drawer *is* a floating surface and closes the others.
- **Annotations tab** (dsys `Input`, `Button`, `DropdownMenu` with radio items, `Item`, `Empty`):
  1. Search ("Search") and a **Filter** button. Filter opens a menu with Type (All types, Highlights and underlines,
     Notes, Shapes, Drawings, Stamps and signatures, each with its count) and Author (Everyone, You, then names). The
     button shows how many filters are on.
  2. List grouped under "Page n" headings with the page's count. Row: a 32 px tile with the kind's icon in the
     annotation's colour, the excerpt as the main line (up to 2 lines), then "Highlight · Gia Bao · 14:05" in 12 px.
     A collaborator's annotation that arrived since the panel opened adds "· New" in primary. The ⋯ button sits at
     the row's end. The selected row uses `accent` with `accent-foreground` meta (muted text fails contrast there).
  3. Empty states: "No annotations yet" with what to do, and "No annotations match" with **Clear filters**.
- **Sync with the page**: click / Enter on a row → `engine.focus(id)` (page changes, annotation selected with the
  focus ring); selecting on the page selects and scrolls to its row and switches to the Annotations tab; a note also
  opens `NotePopover` (read-only for viewers). Collaborators' changes (`annotations:changed`) update the list and
  count in place. The header line reads "Saved · synced with Gia Bao" with presence avatars (spec 6.2).
- Editors' ⋯ menu repeats the annotation menu (Edit style…, Duplicate, Delete) through `useMenuItems`. Delete keeps
  the undo toast.
- **Performance**: plain list up to 300 rows; above that, window the list (measure first, a 300-row list of simple
  items is usually fine without it).

### 5.5 Accessibility

- Panel is a `complementary` landmark labelled "Annotations"; the sheet/drawer variants are dialogs with focus trap.
- List is a `listbox`-style navigable list: ↑ ↓ move, Enter jumps, Delete deletes (editors), Esc returns focus to the
  header button.
- Count changes are announced politely ("3 annotations shown") after filtering, not on every remote change.
- Kind icons carry the kind name as accessible text; colour is never the only signal.

### 5.6 i18n (en / vi, namespace `viewer.annotationsPanel`)

`title`, `count_one/other`, `search`, `filterType`, `filterAuthor`, `everyone`, `page`, `empty`, `emptyEditor`,
`noMatch`, `clearFilters`, `kinds.{note,markup,drawing,shape,text,stamp}`, `shown_one/other`. Follow the `i18n` skill
(plurals with `_one` / `_other`; Vietnamese has one form but keep both keys).

---

## 6. Phase 3: persist drawing order (known issue 13)

- **Backend** (`di_pdf_backend/src/module/annotations`): add `order: number` to the schema (default = creation time
  in ms, so old rows keep a stable order), accept it in the batch DTO, return it in `GET` and in `annotations:changed`.
  No migration needed beyond the default.
- **Engine**: `serialize` writes the annotation's z-index into `order`; `load` and `apply` sort each page's rows by
  `order` before importing. `reorder(id, 'front'|'back')` reports the changed annotation so it is saved.
- Conflicts follow the normal 409 path (the row carries its version).

---

## 7. Phase 4: document history

### 7.1 What exists today

Nothing to build on: `annotations.service.ts` overwrites each row in place (`$set`, `$inc: { version: 1 }`) and a
delete only sets `deletedAt`, so earlier versions of an annotation are gone after every save. The row's `updatedBy`
is the last editor only. History therefore needs an append-only log on the backend.

### 7.2 User stories

- As an owner I see that Gia Bao deleted my note yesterday, and I restore it.
- As a reviewer I look at the document as it was before this morning's edits, then go back to the current state.
- As an editor I undo a colleague's bad batch of edits in one step ("Restore this version"), and can undo that too.

### 7.3 Backend (`di_pdf_backend/src/module/annotations`)

- **New collection `annotation_revisions`**, one document per applied op, written in `applyOp` after a successful
  upsert or delete (same request, never for a 409):

  | Field | Notes |
  |---|---|
  | `pdfId`, `annotationId`, `version` | `version` = the row's new version |
  | `type` | `create` (base 0), `update`, `delete`, `restore` |
  | `page`, `data`, `resources` | Snapshot after the op (`data: null` for a delete). Images stay by hash, so a revision is small |
  | `userId`, `userName` | Name copied at write time (`fullName`), so renames don't rewrite history |
  | `batchId` | One id per `PUT /batch` request: all ops of one save share it |
  | `createdAt` | Index `{ pdfId: 1, createdAt: -1 }` |

- **Retention:** 90 days (`HISTORY_RETENTION_DAYS`, TTL index on `createdAt`) and at most 5 000 revisions per file;
  the oldest go first. A resource hash still named by a kept revision is never deleted from S3.
- **Endpoints** (all `@RequireFileRole(FileRole.EDIT)`; viewers and guests get 403, since history shows deleted
  content):
  - `GET /annotations/:pdfId/history?cursor=&limit=30`: entries newest first. The server groups consecutive batches
    by the same user within 10 minutes (`HISTORY_GROUP_MS`) into one entry: `{ id, userId, userName, from, to,
    counts: { created, updated, deleted, restored }, kinds, pages, batchIds }`.
  - `GET /annotations/:pdfId/history/:entryId/state`: every annotation as it was right after that entry (the latest
    revision of each `annotationId` at or before `to`, without deletes), plus the ids that entry changed.
  - `POST /annotations/:pdfId/history/restore`: `{ entryId }` restores the whole set to that point, or
    `{ revisionId }` restores one annotation. The server works out the ops against the current rows (no
    `baseVersion` from the client, so no conflict), applies them as one batch with `type: restore`, emits
    `annotations:changed`, and answers the new entry. A restore is itself in history, so it can be restored away.
- Also emit `history:changed { pdfId }` to the room after each batch, so an open History tab can refresh.

### 7.4 Engine facade

- `preview(rows: StoredAnnotation[], changedIds: string[])`: shows those rows instead of the current ones,
  read-only, with changed annotations outlined; `endPreview()` puts the current rows back. Neither adds an undo step
  or a `change` event.
- While previewing, the app holds autosave (nothing local can change) and queues collaborators' changes, applying
  them on `endPreview()`.

### 7.5 UI

- **Entry point:** the History tab of the Review panel (5.4). No second header button. Owner and Edit only.
- **History tab:** a timeline grouped under "Today", "Yesterday", then dates. An entry: avatar on a thin connecting
  line, the person ("You" for yourself) in 14/600, the time range on the right, a plain summary ("Added highlight,
  deleted note") and change chips ("+ highlight" in success, "− note" in destructive tints). The newest entry is marked
  "Current" in success text. Load more at the end (cursor).
- **Preview:** clicking an entry previews it and expands it to list its changes; each deleted annotation that is not
  back has **Restore**. A bar over the document says "Viewing the version from 10 Dec, 14:12" with "Saved by Gia Bao ·
  read-only · outlined marks show what changed", **Back to current** (ghost) and **Restore this version** (primary).
  The tool rail is disabled and Share drops to `outline`. Added annotations get a success outline, deleted ones a
  dashed destructive outline. Clicking the Current entry or Back to current (or Esc) ends the preview.
- **Restore:** "Restore this version" opens an `AlertDialog`: "Restore the version from 10 Dec, 14:12? Annotations go
  back to how they were then, for everyone with the file open. This is saved as a new step in History, so you can undo
  it." → **Keep current** / **Restore version**. After it, and after restoring one annotation: the preview ends, a new
  entry by "You" tops the timeline, the Annotations tab and the page update, and a toast ("Version from 10 Dec, 14:12
  restored", "Note restored") offers **Undo**.
- **One annotation:** an expanded entry lists its changes ("Deleted note on page 2"); a deleted item has
  **Restore**, which brings back just that annotation.
- **Errors:** load failure shows an inline `Alert` with Retry; a restore failure keeps the preview open with a toast.

### 7.6 i18n (namespace `viewer.history`)

`tab`, `current`, `today`, `yesterday`, `summary.{created,updated,deleted,restored}_one/other` with kind names,
`viewing`, `restoreVersion`, `backToCurrent`, `confirmTitle`, `confirmBody`, `restored`, `restoreOne`, `loadMore`,
`empty` ("No changes yet"), `loadFailed`.

---

## 8. Testing

| Layer | Tests |
|---|---|
| Facade | Unit tests with a fake engine for `list`, `focus`, the `annotations` and `history` events (fires on load/apply/local, not twice per change) |
| Hooks | `useAnnotationList` filtering (author, kind, query, combined), throttling of remote bursts; `useHistoryState` |
| Components | Testing Library by role/label: panel opens from button and `C`, filters, empty states, row click calls `focus`, viewer has no ⋯ menu, undo/redo disabled states |
| Backend (phase 3) | `annotations.service.spec.ts`: `order` saved, returned, defaulted for old rows |
| Backend (phase 4) | A revision per applied op and none per 409; grouping; state at an entry; restore of a set and of one deleted annotation; 403 for View; retention |
| Frontend (phase 4) | History tab hidden for viewers; preview holds autosave and queues remote changes; restore confirm, toast Undo |
| Manual | Two browsers: remote add shows in the other's list; 409 merge updates the row; phone drawer; Vietnamese strings fit |

## 9. Docs to update with each PR

- `docs/viewer-and-annotations.md`: new section for the panel, undo/redo buttons in D, date stamp, close issues 13/14.
- `docs/design/viewer-redesign-spec.md`: status line; move "page thumbnails panel" thought next to the annotations
  panel (same docked slot later).
- `.claude/skills/pdf-viewer/SKILL.md`: new facade methods/events and files.
- `ShortcutsDialog/constants.ts`: `C`.

## 10. Acceptance checklist

- [ ] Undo / redo buttons enable and disable with the history, match Ctrl Z / Ctrl Y, hidden for viewers.
- [ ] Date stamp places with today's date in the fixed English format; saved and reloaded like other stamps.
- [ ] Ink strokes within 1 s join; "Copy text" on a markup; "no text on this page" pill.
- [ ] Panel lists every annotation for all roles, grouped by page, live with collaborators' changes.
- [ ] Filters by author, type and text combine; Clear filters resets; counts are right.
- [ ] Clicking a row (or Enter) goes to the page, centres and selects the annotation; notes open their popover.
- [ ] Selecting on the page highlights the row.
- [ ] Keyboard and screen reader flow per 5.5; en and vi strings.
- [ ] Bring to front / Send to back survive a reload (phase 3).
- [ ] History lists each save grouped by person and 10 minutes; preview shows the old state read-only (phase 4).
- [ ] Restore of a version and of one deleted annotation reach collaborators and can themselves be undone (phase 4).

## 11. Risks and open questions

1. **EmbedPDF timestamps**: confirm `modified`/`created` are populated in 3.6; otherwise we stamp them ourselves.
2. **Author identity** is a display name; same-name users merge in the filter. Acceptable now, fix with `createdBy`.
3. **Docked panel width** on 1024–1280 px screens with the tool rail on the left: check fit-width still reads well;
   fall back to the overlay sheet below 1280 px if not.
4. **Key `C`**: fine as a bare key (Ctrl C copy is separate), but confirm no clash with text selection habits.
5. **Comment threads** are the natural next step after the panel (spec 16); the panel's row layout should leave room
   for a reply count, but no backend work for threads is in this plan.
6. **History storage:** 90 days and 5 000 revisions per file are guesses; check typical batch counts first.
   History starts empty when phase 4 ships: changes made before it are not recorded.
7. **Who sees history:** this plan says Owner and Edit. If viewers should see it too, deleted annotations become
   visible to them; decide with the file-roles rules.
