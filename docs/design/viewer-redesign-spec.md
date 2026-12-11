# PDF viewer design spec (full-page layout, share dialog, annotation tools, right-click menus, style editor, save status)

Design spec for the PDF viewer page (`/file/<id>`) in `di_pdf_viewer`: what each part looks like, which components and
tokens it uses, every state, and every string. It is written to be read by people **and by coding agents**: when you
change the viewer, follow this file, and update it in the same PR if the design changes.

| | |
|---|---|
| **Status** | In progress. **Done** (on WebViewer): 6.1–6.5 (full page, header, account menu, shortcuts dialog, fit modes) and 9.1, 9.2, 9.3, 9.5 (save status, leave warning, download toast, View only badge), and 6.6 (share dialog, also used by the dashboard). Presence (6.2) stays phase 2. The shortcuts dialog lists only keys that work today. The engine change is done (EmbedPDF, [pdf-engine-decision.md](./pdf-engine-decision.md)), with tool keys, undo / redo, Delete and Esc (6.5), the anchored style editor's placement (8, form unchanged), and from 10: Delete key, text boxes at 100 % opacity, typed font size with presets, named swatches. Sections 7 (without the note and signature items, which come with their tools), 8 and 9.4 are done too (Paste duplicates the copied annotation, so it needs the original to still exist; the editor has no arrow, dsys has no `PopoverArrow`). Section 11 is done (tool rail; highlight, draw, note, sign; stamps from phase 2 too), including joining ink strokes drawn within 1 s, "Copy text" on a markup and the "no text on this page" pill. The Review panel (annotations list and history, [annotation-tools-next-plan.md](./annotation-tools-next-plan.md)) takes the docked right slot; a page thumbnails panel would share it later. Section 5 describes the viewer before these changes. New tools ship in two phases (section 11.1) |
| **Wireframe** | "PDF Viewer & Annotations wireframe" design canvas (claude.ai artifact `3a8cv6ErSu6j342CLxsAXk`, owner's account): page **As built** and page **Proposed** |
| **Behaviour and edge cases** | [viewer-and-annotations.md](../viewer-and-annotations.md), [file-roles-scenarios.md](../file-roles-scenarios.md), [collaboration-and-caching.md](../collaboration-and-caching.md) |
| **PDF engine** | [pdf-engine-decision.md](./pdf-engine-decision.md): EmbedPDF behind our facade `@/lib/pdf-engine` replaces Apryse WebViewer. Sections 6–16 use the facade's names; section 5 (as built) keeps WebViewer's |
| **Design rules** | `.claude/skills/ui-ux-design`, `unslop` (polish mode), `web-design-guidelines` |

**Which source wins.** Code is what ships, this spec is the agreed design, the canvas is the sketch it came from.
If code and spec disagree, treat it as a bug in one of them and fix it in the same PR. If the canvas disagrees with
this spec, this spec wins (section 15 lists the known differences).

---

## 1. Quick reference

| Part | File(s) | Wireframe board(s) |
|---|---|---|
| Page shell | `src/views/PdfViewer/index.tsx` | As built: Owner · default |
| **New:** PDF engine facade (EmbedPDF adapter, keymap) | `src/lib/pdf-engine/` (replaces `hooks/useWebViewer.ts`) | — |
| **New:** per-annotation storage, batch save, resources | `di_pdf_backend/src/module/annotations` | — |
| **New:** full-page route layout (no app header) | `src/app/(viewer)/file/[id]` (moved out of `(main)`) | Proposed: Full page |
| **New:** viewer header with status, presence and avatar | `components/ViewerHeader.tsx` | Proposed: every board |
| **New:** account menu (shared with the app header) | `~/components/AccountMenu` (new, extracted from `Header`) | Proposed: Account menu, Phone full page |
| **New:** keyboard shortcuts dialog | `~/components/ShortcutsDialog` (new) | Proposed: Keyboard shortcuts |
| **New:** share dialog (file card, invite panel, people list, general access cards, link card) | `~/components/ShareDialog` (replaces `PermissionBox`, `SearchUser`, `UserItem`, `AdminItem`, `Popup/Permission*`) | Proposed: Share ×5; As built: Share dialog |
| Viewer header (Back, name, Save, Download, Share) today | `components/ViewerHeader.tsx` | As built boards |
| Zoom and page bar | `components/ViewerControls.tsx` | All boards |
| Shape / Type toolbar and panels (today) | `components/AnnotationToolbar.tsx`, `components/DropDown/{Shape,Text}` | As built: Shape panel, Type panel |
| **New:** tool rail (replaces the Shape / Type toolbar) | `components/ToolRail` (new), `constants/annotationTools.ts` | Proposed: More tools row |
| **New:** Highlight, Draw, Note, Sign, Stamp panels | `components/DropDown/{Markup,Draw,Note,Sign,Stamp}` (new) | Proposed: Highlight, Draw, Note, Sign ×2, Stamp, Phone tool strip |
| **New:** note popover, signature dialog | `components/Popup/NotePop`, `components/SignatureDialog` (new) | Proposed: Note, Sign: create a signature |
| Selected-annotation style editor | `components/Popup/{ShapePop,TextPop}` | As built: Shape panel, Type panel, Phone; Proposed: Edit style |
| **New:** annotation menu | `components/ViewerContextMenu` (new) | Proposed: Right-click an annotation |
| **New:** page menu | same | Proposed: Right-click empty page, Right-click as View / Guest |
| **New:** phone action sheet | same, dsys `Drawer` | Proposed: Phone long-press sheet |
| **New:** save status | `components/SaveStatus` (new) | Proposed boards 1–3 |
| Loading | `~/components/Loading` | As built: A1 · Loading |

Constants (today, `src/views/PdfViewer/constants.ts` and hooks):

| Constant | Value | Used for | Change |
|---|---|---|---|
| `AUTOSAVE_INTERVAL_MS` | 10 000 | Autosave tick | Keep |
| `DOWNLOAD_WARNING_MS` | 1 000 | Download-failure toast | **5 000** (section 9.3) |
| `SEARCH_DEBOUNCE_MS` | 500 | Share dialog people search | **300** (section 6.6) |
| `COPIED_TOAST_MS` | 1 000 (`TOAST_MS` in `usePermissionSharing`) | "Link copied" and other share toasts | **4 000**; Undo toasts 5 000 (section 6.6) |
| `POPUP_SIZE` | 300 × 200 | Clamping the style popup | **Remove**: the popover measures itself (section 8) |
| `POPUP_OFFSET` | 50 | Popup offset from the click | **Remove** |
| `ZOOM_LEVELS` | 50, 75, 90, 100, 125, 150, 200 | Zoom select and steps | Keep |
| `LONG_PRESS_MS` | — | **New**, 500: long-press opens the phone sheet | Add |
| `MAX_STAMP_IMAGE_BYTES` | — | **New**, 1 MB: largest image file accepted for an image stamp or an uploaded signature (downsized before embedding, 11.9) | Add (frontend) |
| `MAX_SAVED_SIGNATURES` | — | **New**, 3: signatures kept per browser | Add |

## 2. Design principles

1. **The document is the page.** The viewer is full screen: one 56 px header, then the document. Nothing else
   competes for height.
2. **One floating surface at a time.** A menu, the style editor and a toolbar panel never show together. Opening
   one closes the others.
3. **Edit where the thing is.** The style editor is anchored to the annotation it edits, never to the place the
   pointer happened to be.
4. **Quiet status, loud failure.** Routine autosave is a small muted line in the header; only a failure is red and
   offers a way out.
5. **Same action, same place.** Every action in a menu also exists elsewhere (toolbar, header, shortcut); menus are a
   shortcut, never the only path.
6. **dsys only.** Components from `@vulh/dsys`, colours from semantic tokens, icons from Font Awesome via
   `<Icon />`. Exception: the PDF page and annotation colours are document content, not UI.
7. **Sentence case**, no trailing period on titles, labels, buttons and menu items.

## 3. Tokens

dsys 0.3.2 (`dsys/styles/tokens.css`), light and dark through the `.dark` class. Only the roles this page uses:

| Role | Tailwind class | Light | Dark |
|---|---|---|---|
| Page, header, viewer frame | `bg-card` | `oklch(1 0 0)` | `oklch(0.205 0 0)` |
| Menus, popovers | `bg-popover` | `oklch(1 0 0)` | `oklch(0.205 0 0)` |
| Secondary text, status, shortcuts | `text-muted-foreground` | `oklch(0.556 0 0)` | `oklch(0.708 0 0)` |
| Active toggle, focused menu item | `bg-accent text-accent-foreground` | `oklch(0.962 0.018 272.314)` | `oklch(0.257 0.09 281.288)` |
| Share, selected swatch ring, slider | `bg-primary`, `ring-primary` | `oklch(0.511 0.262 276.966)` | `oklch(0.673 0.182 276.935)` |
| Delete, save failed | `text-destructive` | `oklch(0.577 0.245 27.325)` | `oklch(0.704 0.191 22.216)` |
| "View only" badge | `Badge variant="secondary"` | `oklch(0.97 0 0)` | `oklch(0.269 0 0)` |
| Presence avatars (phase 2) | `bg-primary`, `bg-chart-2`, `bg-muted` | `oklch(0.511 0.262 276.966)`, `oklch(0.6 0.118 184.704)` | `oklch(0.673 0.182 276.935)`, `oklch(0.696 0.17 162.48)` |
| Phone sheet backdrop | `bg-overlay` | `oklch(0 0 0 / 50%)` | `oklch(0 0 0 / 70%)` |
| Document area (around the pages; pages stay white) | `bg-muted` | `oklch(0.97 0 0)` | `oklch(0.269 0 0)` |
| Radius | `rounded-md` controls and menus, `rounded-xl` cards and viewer frame | `--radius` = 10 px | same |

## 4. Typography

Montserrat (`--font-sans`). Sizes in px.

| Element | Component | Size / line height | Weight |
|---|---|---|---|
| File name | `Heading level={1}` | 18 / 28 today; **16 / 22** in the full-page header (all widths) | 600 |
| Header meta line (save status, owner) | `Text size="xs"` | 12 / 16 | 400 |
| Account menu labels | `DropdownMenuLabel` | 12 / 16, muted | 500 |
| Header buttons, menu items | `Button size="sm"`, `DropdownMenuItem` | 14 / 20 | 500 / 400 |
| Save status | `Text size="xs"` | 12 / 16 | 400 |
| Menu shortcuts | `DropdownMenuShortcut` + `Kbd` | 12 | 500 |
| Panel section labels | `SectionLabel` (`Text size="xs" weight="medium"`) | 12 / 16 | 500 |
| Style editor title | `Text weight="semibold"` | 14 / 20 | 600 |
| Phone sheet rows | `Button variant="ghost"`, `h-11` | 16 / 24 | 500 |

## 5. The page as built (unchanged parts)

Reference for the parts this spec keeps. Measurements at 1440 × 900.

- **Shell:** app `Header` (60 px, fixed) → `main mt-[60px]` → `rounded-xl bg-card shadow-xs` page.
- **Viewer header** (60 px, `border-b`, `px-4`, `px-2` on phones): ghost round Back (36 px) + file name, truncated;
  right side `gap-2`: Save (`outline`, `secondary` while saving, `faCloud` / bouncing `faCloudArrowUp`), Download
  (`outline`), Share (default, Owner only). Below `sm` all three are `icon-sm` with `aria-label`.
- **Viewer frame:** `h-[calc(100vh-160px)] w-[calc(100vw-60px)]`, `rounded-xl border shadow-sm`, centred; WebViewer
  fills it above the controls.
- **Zoom and page bar:** a `Card` centred under the document: zoom out, zoom `Select` (`w-24`), zoom in,
  separator, first, previous, page `InputGroup` ("1" / "/ 12"), next, last. First / last are hidden below `sm`.
- **Toolbar:** `Card` at `right-4 bottom-16`, single `ToggleGroup`: Shape (`faShapes`), Type (`faTextHeight`).
  Icon-only below `sm`. Panels open 10 px above it, 280 px wide.
- **Panels and style editors:** `SegmentedToggle`, `ColorSwatches` (8 colours, 7 per row in 280 px), `SliderRow`
  with an outline `Badge` value, `DeleteAnnotationButton`.

## 6. Full-page layout, header and account menu

### 6.1 Layout

- The viewer leaves the app shell: move the route to its own group (`src/app/(viewer)/file/[id]`, no
  `DashBoardLayout`), so the app `Header` (logo, theme, language, greeting, avatar) is not drawn. The page is
  `h-dvh flex flex-col bg-background`.
- **Viewer header** 56 px (`h-14 border-b bg-card px-3`, `px-2` on phones), then the document area fills the rest
  (`flex-1`), edge to edge: no outer `rounded-xl` card, no frame margin. The engine's viewport fills it on `bg-muted`.
- The zoom and page bar floats over the document, centred, `bottom-2`; the tool rail floats at `left-3 top-3` (11.2).
- Loading, not found and no permission keep their screens, but full page too (no app header); NoPermission and
  NotFound get their own "Go to dashboard" button.

### 6.2 Viewer header

Left to right:

| Part | Detail | Who |
|---|---|---|
| Back | ghost round `icon` button, `faArrowLeft`, "Back to dashboard". Goes back in history when the previous page is in this app, otherwise to the dashboard (`ROUTES.HOME`) | Everyone |
| Name block | `flex-1 min-w-0`. Row 1: file name `h1` (16 / 22, 600, truncated, full name in `title`) + "View only" badge (9.5). Row 2: meta line, 12 px: the save status (9.1) for editors, "Owned by {{name}}" for viewers | Everyone |
| Presence (phase 2) | Up to 2 avatars 28 px, overlapping by 6 px with a 2 px `ring-card`, then a "+N" muted circle; `aria-label` "{{count}} people are viewing"; tooltip lists names. Hidden below `md` | Everyone |
| Save now | ghost `icon-sm`, `faCloudArrowUp`, tooltip "Save now" + `Kbd` Ctrl S; spins while saving. Hidden below `sm` (autosave and the status cover phones) | Owner, Edit |
| Download | outline `sm` with label; `icon-sm` below `sm` | Everyone |
| Share | default `sm` with label; `icon-sm` below `sm` | Owner |
| Separator | vertical, 24 px | Everyone |
| Avatar | ghost round 36 px button holding a 32 px `Avatar` (photo or fallback), `aria-label` "Account menu"; opens 6.4 | Signed in |

- Guests opening a share link (not signed in) see outline "Sign in" instead of the avatar.
- Ctrl+S saves now (and blocks the browser's "save page"), Ctrl+P is left to the browser.

### 6.3 Zoom menu

The zoom `Select` gets two items above the levels, then a separator: **Fit width** (`faArrowsLeftRight`) and
**Fit page** (`faExpand`) (`UI.FitMode.FitWidth` / `FitPage`). While a fit mode is on, the trigger shows the
resulting percentage; zooming in or out leaves the fit mode.

### 6.4 Account menu

dsys `DropdownMenu`, `align="end"`, 280 px, from the avatar. The same component replaces the menu in the app `Header`,
so the dashboard and the viewer stay in step.

1. **Account:** 36 px avatar, full name (500), email (12 px, muted), both truncated.
2. separator
3. **Dashboard** (`faHouse`).
4. **Keyboard shortcuts** (`faKeyboard`) with `Kbd` "?"; opens 6.5.
5. separator
6. **Theme** label, then a three-way `ToggleGroup` (outline, `sm`, full width) inside the menu: Light (`faSun`), Dark
   (`faMoon`), Auto (`faCircleHalfStroke`, follows the system). Choosing does not close the menu, so the change can
   be seen. Uses the existing `ThemeContext` (`THEMES.LIGHT / DARK / SYSTEM`).
7. **Language** label, then a `DropdownMenuRadioGroup`: English, Tiếng Việt (each in its own language). Switching
   keeps the menu open and re-renders every string.
8. separator
9. **Change password** (`faKey`; hidden for Google accounts, as today) opens `ChangePasswordDialog`.
10. **Log out** (`faRightFromBracket`, destructive). With unsaved changes it saves first (9.2), then logs out.

On phones the same menu opens below the avatar, `right-2`, full 280 px.

### 6.5 Keyboard shortcuts dialog

dsys `Dialog`, `max-w-[600px]`, opened from the account menu or with **?** (Shift+/) when focus is not in a text
field. Title "Keyboard shortcuts", description "Tool keys work when the document has focus. On a Mac, use ⌘ instead
of Ctrl." Two sections, each a 2-column grid of rows (label left, `Kbd` right, 28 px rows):

- **Tools:** P Select, H Highlight, U Underline, K Strikeout, G Squiggly, F Draw, E Eraser, R Rectangle,
  O Ellipse, L Line, A Arrow, T Text, N Note, S Sign, Q Stamp, I Image stamp.
- **Document:** Ctrl + Zoom in, Ctrl − Zoom out, Ctrl S Save now, Ctrl Z Undo, Ctrl Y Redo (⌘⇧Z on a Mac),
  Del Delete selected, Esc Cancel or deselect, Shift F10 Open menu, ? Show shortcuts.

Viewers see only the Document section, without Save, Undo, Redo and Delete. The keys and where each comes from are
listed in 11.2.

### 6.6 Share dialog

Opened by Share in the viewer header (Owner only, as today). Replaces `components/PermissionBox` (as built: board
"As built · Share dialog"). The flow follows Lumin PDF's share dialog (invite with a role, a plain list of people, link
access in one place); the layout, wording and rules are ours. Server behaviour is unchanged
([file-roles-scenarios.md](../file-roles-scenarios.md) B–E); only the dialog changes.

**Problems with the dialog today**

| # | Today | Change |
|---|---|---|
| S1 | Invited people sit in a bordered box, unlike the owner row above it; the owner has a bordered "Docs Owner" badge | One plain list: owner and invited people use the same rows; "Owner" is plain muted text, roles are borderless pills |
| S2 | "Public / Private" is a menu in the footer, next to Save, but it saves at once while roles wait for Save | **General access** in its own section, as two radio cards. Every change saves at once, so there is no Save button |
| S3 | "Public" reads as "anyone can open it", but a public file still needs a link or an invite (A4) | "Anyone with the link", with a one-line description on each card and under the link |
| S4 | Going private wipes every invited user and both links (B4) with no warning | "Restrict access?" confirm that says how many people lose access |
| S5 | While private, search and the list are hidden with no hint why | The owner row stays, with a dashed note "Choose “Anyone with the link” below to invite people." |
| S6 | Picks and role changes wait for Save, look saved, and are lost on close; Remove sits in the role list | Invite, role changes and removals save at once, each confirmed by a toast; removal has Undo |
| S7 | Two link rows with copy icons and long descriptions; the link is never shown; the "Link copied!" toast lasts 1 s and doesn't say which link | One **link card**: Viewer / Editor toggle, the link itself in a read-only field, **Copy**; the toast says what that link allows and stays 4 s |
| S8 | Search has no loading or empty state, no arrow keys; placeholder "Insert gmail or name"; saving shows "On uploading..." | A combobox with chips, spinner, "No one found", "Has access", arrow keys and Enter; no progress toast |
| S9 | The dialog says "Share" but not what is shared; nothing says invited people get an email | File card in the header (thumbnail, name, page count); a hint under the invite field |

**Layout.** dsys `Dialog`, `sm:max-w-[600px]`, `gap-[18px]`, `p-6`, one column (`grid-cols-[minmax(0,1fr)]` so the
long link truncates instead of widening the dialog). The footer is a full-width band (`-mx-6 -mb-6 px-6 py-3.5
border-t bg-muted rounded-b-xl`). Below `sm` it is a `Drawer` (bottom sheet, `max-h-[90dvh]`, scrolls) with a sticky
footer; the invite field takes its own line with role and Invite below, the access cards stack, and the link card puts
the Viewer / Editor toggle above the link.

1. **File card (header).** A 40 × 52 page thumbnail (`rounded-md border bg-white shadow-xs`, the first page from the
   engine's thumbnail API, or lines as a placeholder while it loads) with a small "PDF" tag (`bg-destructive
   text-white`, 8 px, 700). Next to it the `DialogTitle` "Share “{{name}}”" (18 px, 600, truncated) and a 13 px muted
   line "{{count}} pages · Only you can change who has access". Close X top-right.
2. **Invite panel** (only with "Anyone with the link"): `rounded-xl bg-muted p-3`, 40 px controls.
   - **Field:** an `InputGroup` that wraps (`faUserPlus`, placeholder "Add people by name or email") and anchors a
     `Popover` with a `Command` list (`shouldFilter={false}`; results come from the server). Debounce
     `SEARCH_DEBOUNCE_MS` **300** (today 500); a `Spinner` at the end while searching. Up to 8 results: 28 px avatar,
     name, email; the highlighted one shows an `↵` `Kbd`. People who already have access are disabled with "Has access";
     the owner is never listed (C4). Empty: "No one found for “{{query}}”". A 12 px footer in the list: "↑ ↓ to move ·
     Enter to add · Esc to close". Picking a person (click or Enter) turns them into a chip in the field (24 px avatar,
     name, `faXmark` button); several can be picked; Backspace in an empty field removes the last chip.
   - **Role:** outline `Select` `w-[112px]` on `bg-background`: Can view (default), Can edit.
   - **Invite:** primary, disabled until someone is picked. Sends one `add-user-permission` per person (C10), adds
     them to the list, clears the field and shows the toast "Invited {{name}}" ("Invited {{count}} people") with
     "They'll get an email." Errors keep the chip and show the server message (C8, C9) in a toast.
   - **Hint** under the controls: `faEnvelope` + "People you invite get an email with a link to this file." (12 px,
     muted).
3. **People with access.** A header row: label (14 px 600) on the left; on the right, with link access, a stack of up
   to 3 avatars (24 px, `-ml-1.5`, `ring-2 ring-background`) and "{{count}} people" (12 px, muted). Then one plain
   list, 52 px rows that highlight on hover (`hover:bg-accent rounded-lg`, padded so the highlight sits outside the
   text edge): 32 px avatar, name (600, truncated; "(you)" for the viewer), email (12 px, muted). No box, no borders.
   With more than 5 people the list scrolls (`max-h-[264px]`) on desktop.
   - **Owner** first, trailing "Owner" (13 px, 500, `text-muted-foreground`, plain text).
   - **Invited people:** trailing role **pill**: a ghost `Button` `rounded-full h-[30px] px-2.5` (13 px, 500,
     `faChevronDown` 10 px) that opens a `DropdownMenu` (220 px, aligned end) with a `DropdownMenuRadioGroup`:
     **Can edit** "Add and change annotations", **Can view** "Read and download" (two-line items, the check on the
     current one), separator, **Remove access** (`faTrashCan`, destructive). A change saves at once (C5 / C6); while it
     saves the pill shows a `Spinner`; a failure reverts it and shows "Couldn't change access for {{name}}".
   - **Remove access** takes the row away, updates the count and shows the toast "Removed {{name}}" with **Undo**
     (outline, `faRotateLeft`) for 5 s. The request is sent when the toast closes, so Undo needs no second request (and
     sends no second invitation email).
   - **Restricted:** only the owner row, then a dashed note (`border border-dashed rounded-lg px-3 py-2.5`, 13 px,
     muted, `faCircleInfo`): "Choose “Anyone with the link” below to invite people."
4. **General access** (label 14 px 600), after a `Separator`. A `RadioGroup` of two cards side by side (stacked on
   phones): `rounded-[10px] border p-3`, a 32 px circle icon, title (14 px 600) and a 12 px muted line. The chosen
   card has `border-primary ring-1 ring-primary bg-primary/6`.
   - **Restricted** (`faLock` on `bg-muted`): "Only you can open it".
   - **Anyone with the link** (`faEarthAsia` on `bg-primary/12 text-primary`): "Plus the people you invite".
   - Choosing "Anyone with the link" saves at once (`PATCH /pdf-files/public`, B5) and shows the invite panel and the
     link card. Choosing "Restricted" opens the confirm first.
5. **Link card** (only with "Anyone with the link"): `rounded-[10px] border bg-card p-3`. One row: a two-option
   `ToggleGroup` (segmented, 32 px) **Viewer** (`faEye`) / **Editor** (`faPen`) picks which link; a read-only field
   (`bg-muted border-input`, monospace 13 px, `faLink`, truncated) shows that link; primary **Copy** (`faCopy`). Under
   it a 12 px muted line with `faCircleInfo`:
   - Viewer: "Anyone who opens it can view and download."
   - Editor: "Signed-in people who open it can edit. Signed-out visitors can only view." (A9)

   Copy shows the toast **"Link copied"** with "Viewer link: anyone who opens it can view." or "Editor link: signed-in
   people can edit, signed-out visitors can only view." (4 s, `COPIED_TOAST_MS`). Clicking the field selects the whole
   link. If the clipboard is blocked, the toast reads "Couldn't copy the link. Select it and copy it by hand." and the
   link is selected.
6. **Footer band:** left `faCircleCheck` + "Changes save automatically" (12 px, muted); right primary **Done**
   (closes).

**Confirm "Restrict access?"** dsys `AlertDialog`, `max-w-[440px]`: "{{count}} people will lose access and both links
will stop working. If you turn sharing on again, you get new links and need to add people again." (with no invited
people: "Both links will stop working."). Outline "Cancel" (default focus), destructive "Restrict access". After it:
toast "Sharing turned off" with "Only you can open this file now."

**Toasts** use the app's sonner `Toaster`, bottom centre on desktop (above the dialog's overlay, 360 px) and full width
at the bottom on phones, 4 s, with a close button; Undo toasts 5 s.

**States drawn:** Proposed · Share (with the "Link copied" toast), Share: inviting people, Share: change or remove
access (role menu open; Remove access shows the Undo toast in Play), Share: restrict access, Share on a phone.
Restricted, errors and the empty search are described here, not drawn (the access cards, the Viewer / Editor toggle,
Copy and Remove / Undo work in Play).

**Accessibility.** The search input has `role="combobox"` and drives the `Command` list (`aria-expanded`,
`aria-activedescendant`, disabled options announced); chips are buttons "Remove {{name}}". Role pills are labelled
"Access for {{name}}" with `aria-haspopup="menu"`; the access cards are a radio group "General access" (arrow keys move
between them); the toggle is "Which link". The dialog is labelled by its title, so screen readers hear the file name.
Toasts are `role="status"`. After Invite, focus returns to the search; after a removal, to the next row's pill; after
Undo, to the restored row's pill.

## 7. Right-click menus

New: today the app shows no menu at all. The engine has no context menu of its own; the app draws it.

### 7.1 Logic

1. Listen to `contextmenu` on the engine's viewport element (same DOM as the app; no iframe). Always
   `preventDefault()` on the page area so the browser menu does not show.
2. Find the target with `engine.hitTest(event.clientX, event.clientY)`: an annotation id, or a page and point.
3. Close any open toolbar panel and style editor (principle 2).
4. **On an annotation, Owner / Edit:** select it (`engine.select([id])`), then open the annotation
   menu (7.2) at the pointer.
5. **On an annotation, View / Guest:** treat it as the page (7.4): no edit actions.
6. **On empty page area:** keep the current selection cleared and open the page menu (6.3 for Owner / Edit, 6.4 for
   View / Guest). Remember the click point in page coordinates for "Add text here" / "Add shape".
7. **Position:** a dsys `DropdownMenu` (controlled `open`) whose trigger is a zero-size element placed at the
   pointer's window coordinates (`position: fixed`). Radix keeps it on screen (flips and shifts) and handles focus,
   arrow keys, type-ahead and Esc. `side="bottom" align="start"`, `collisionPadding={8}`.
8. **Close:** Esc, a click outside, choosing an item, scroll or zoom of the document, or a document change from a
   collaborator that deletes the target. Focus returns to the viewer.
9. Right-click outside the page (grey document area, toolbar, header): browser default, no app menu.
10. The menu is never shown while a tool is drawing (pointer down); right-click during a drag cancels the drag.

### 7.2 Annotation menu (Owner / Edit)

| Item | Icon | Shortcut | Action |
|---|---|---|---|
| Edit style… | `faPalette` | — | Opens the anchored style editor (section 8) for this annotation. For a note: **Open note** (`faNoteSticky` (regular)) opens the note popover (11.6) instead |
| Copy text | `faCopy` | — | Text markups only (11.4): copies the text under the markup |
| Duplicate | `faClone` | Ctrl D | Copy offset by 10 pt down-right, selected after creation |
| Copy | `faCopy` | Ctrl C | Copies the annotation (its stored row) to an app clipboard |
| — separator — | | | |
| Bring to front | `faAnglesUp` | — | `engine.reorder(id, 'front')` |
| Send to back | `faAnglesDown` | — | `engine.reorder(id, 'back')` |
| — separator — | | | |
| Delete | `faTrashCan` | Del | `DropdownMenuItem variant="destructive"`; deletes and shows the undo toast (9.4) |

All changes go through the normal `annotationChanged` path, so they broadcast and autosave like any edit.

### 7.3 Page menu (Owner / Edit)

| Item | Icon | Shortcut | Action |
|---|---|---|---|
| Add note here | `faNoteSticky` (regular) | N | Places a note at the click point and opens its popover (11.6) |
| Add text here | `faTextHeight` | — | Creates a free-text annotation at the click point with the Type panel's current style, then starts editing its text |
| Add shape ▸ | `faShapes` | — | `DropdownMenuSub`: Rectangle, Ellipse, Polygon, Line, Arrow (icons as `SHAPE_TOOLS`). Switches to that tool with the Shape panel's current style; the next drag draws it |
| Add signature here | `faSignature` | — | Places the most recent saved signature at the click point; with none saved, opens the signature dialog (11.7) first |
| Paste | `faPaste` | Ctrl V | Disabled while the app clipboard is empty; pastes at the click point |
| — separator — | | | |
| Zoom in | `faMagnifyingGlassPlus` | Ctrl + | Same as the zoom bar |
| Zoom out | `faMagnifyingGlassMinus` | Ctrl − | Same as the zoom bar |
| — separator — | | | |
| Download | `faDownload` | — | Same as the header button |

### 7.4 Page menu (View / Guest)

Copy text (`faCopy`, Ctrl C, disabled with no text selection) · separator · Zoom in · Zoom out · separator · Download.

### 7.5 Phones: long-press sheet

Below `sm`, a touch long-press (`LONG_PRESS_MS` = 500, cancelled by moving more than 10 px) on an annotation
opens a dsys `Drawer` from the bottom instead of a menu:

- Handle, then `DrawerHeader`: title = annotation type ("Rectangle", "Text"), description "{{type}} · page
  {{page}}".
- Rows: ghost buttons, 44 px (`h-11`), 16 px text, icon 18 px: Edit style, Duplicate, Bring to front, Send to back,
  Delete (destructive).
- `DrawerFooter`: outline "Cancel".
- Long-press on empty page: the sheet shows the page items from 6.3 / 6.4 instead.
- "Edit style" closes the sheet and opens the style editor docked to the bottom (section 8.3).

## 8. Style editor (selected annotation)

Today `ShapePop` / `TextPop` open at the last **left-click** point minus 50 px, clamped with a fixed 300 × 200 size,
so they can open in the wrong place after a right-click or keyboard selection and run off the bottom (the real
heights are about 260 px and 370 px). They also open over a shape the moment it is drawn.

### 8.1 When it opens

- Single click on an annotation with the Select tool, or "Edit style…" from a menu.
- **Not** right after drawing: a newly created annotation is selected without opening the editor.
- Never together with a toolbar panel or a menu.

### 8.2 Desktop and tablet (`sm` and up)

- dsys `Popover` (controlled) with a virtual anchor: a fixed, zero-pointer-event box over the annotation's
  window rectangle (page rect → window via the display mode's `pageToWindow`, refreshed on scroll, zoom and page
  change; closes if the annotation scrolls out of view).
- `side="bottom" align="start" sideOffset={8} collisionPadding={8}`, flips to the top when it does not fit (as on the
  "Edit style" board), `PopoverArrow` shown. Width 280 px, max height `--radix-popover-content-available-height`,
  scrolls inside.
- **New header row:** title ("Rectangle", "Ellipse", "Polygon", "Line", "Arrow", "Text") + ghost `icon-sm` close
  button (`common.close`).
- Body: unchanged ShapePop / TextPop controls.
- Esc or close: closes and deselects; focus returns to the viewer.

### 8.3 Phones (below `sm`)

Keep the docked position (`fixed inset-x-2 bottom-2 max-h-[60vh] overflow-y-auto`) and add the same header row with
the close button, so it can be dismissed without tapping the document.

## 9. Feedback and status

### 9.1 Save status (replaces the "On saving" toast)

A `SaveStatus` line under the file name in the viewer header (the meta line, 6.2), Owner / Edit only, at every
width.

| State | When | Shows | Role |
|---|---|---|---|
| Saved | Nothing pending after a save or on load | `faCircleCheck` + "All changes saved", muted | `status` |
| Unsaved | Local change, autosave not yet run | "Unsaved changes", muted | `status` |
| Saving | `POST /annotations` in flight | spinning `faSpinner` + "Saving…", muted | `status` |
| Failed | Save rejected or network error | `faTriangleExclamation` + "Couldn't save" + link button "Retry", destructive | `alert` |

- Autosave keeps retrying every 10 s while Failed; Retry saves at once.
- A 403 (access revoked) shows "You no longer have edit access" and stops retrying (copy in section 12).
- The bottom-right `OnSave` toast is removed.

### 9.2 Leaving with unsaved work

- `beforeunload` warning while the state is Unsaved, Saving or Failed.
- On `pagehide` / `visibilitychange` to hidden: send the pending batch (11.9) with `fetch(…, { keepalive: true })`.

### 9.3 Download failure

Own toast instead of `UploadWarning`: destructive `StatusToast`, title "Couldn't download the file", description as
today (`viewer.downloadFailed`), close button, visible 5 s (`DOWNLOAD_WARNING_MS`).

### 9.4 Delete with undo

After Delete (menu, Del key or the style editor), a dsys `toaster` toast "Annotation deleted" with action "Undo"
(5 s). Undo restores it (same as Ctrl+Z).

### 9.5 Read-only badge

View / Guest: `Badge variant="secondary"` with `faEye` + "View only" right after the file name, so the missing
Save and tools are explained. The meta line under it says "Owned by {{name}}".

## 10. Other changes

| # | Change | Why |
|---|---|---|
| 10.1 | Delete (the engine's own binding) and Backspace (app keymap) delete the selected annotation | Today the key does nothing |
| 10.2 | New free-text default opacity 100 % (frame fill keeps its own colour) | At 50 % the text itself is faded |
| 10.3 | The active tool is always visible and Select returns to `select`: done by the tool rail (section 11.2) | Closing a panel leaves the tool on with no sign |
| 10.4 | Font size: presets 8–72 pt plus a number input (1–512) instead of 513 entries including `0pt` | Hard to use, `0pt` is invalid |
| 10.5 | Swatch `aria-label`s are colour names ("No colour", "Black", "Red", "Blue", "Teal", "Yellow", "Light blue", "White") | Screen readers read `rgba(...)` today |

## 11. Annotation tools

Adds highlight, freehand drawing, notes, signatures and stamps (known issue 5 in
[viewer-and-annotations.md](../viewer-and-annotations.md)), and replaces the bottom-right Shape / Type toolbar with a
tool rail that has room for them.

### 11.1 Scope and phases

| Tool | Facade `ToolId` (PDF annotation subtype) | Phase |
|---|---|---|
| Select | `select` (pan, and select on click) | 1 |
| Highlight (text markup) | `highlight`, `underline`, `strikeout`, `squiggly` (Highlight, Underline, StrikeOut, Squiggly) | 1 |
| Draw | `pen`, `highlighterPen` (Ink; the highlighter uses multiply blending), `eraser` (app logic: deletes whole Ink strokes it crosses) | 1 |
| Shape | `rectangle`, `ellipse`, `polygon`, `line`, `arrow` (Square, Circle, Polygon, Line) | 1 (move to the engine) |
| Text | `text` (FreeText) | 1 (move to the engine) |
| Note | `note` (Text, the sticky note) | 1 |
| Sign | `signature` (Stamp with the signature image, from the app's own dialog) | 1 |
| Stamp | `stamp` (preset stamps), `imageStamp` (Stamp with an uploaded image) | 2 |

Shape and Text exist today on WebViewer; with the engine change (see
[pdf-engine-decision.md](./pdf-engine-decision.md)) they are rebuilt on the facade in phase 1, looking as in 11.2.

Not planned: redaction, measurement and form fields, comment threads (section 16).

### 11.2 Tool rail

- **Desktop and tablet (`sm` and up):** a vertical `Card` inside the viewer frame, `absolute left-3 top-3`,
  `p-1 gap-0.5 shadow-lg`, holding a vertical single `ToggleGroup` (`orientation="vertical"`, items 36 × 36,
  icon-only). Groups split by a `Separator`: **Select** | **Highlight, Draw, Shape, Text** | **Note, Sign, Stamp**.
  The value is never empty: Select is the resting state.
- Every item has `aria-label` and a dsys `Tooltip` (`side="right"`) with the name and its shortcut in a `Kbd`
  ("Highlight H").
- **Panel:** clicking the active tool again toggles its options panel; choosing a tool opens it. Panels are 280 px
  `Card`s (`gap-2 p-3 shadow-xl`) to the right of the rail (`left` = rail + 8 px), top-aligned with the tool's button,
  shifted up when they would pass the frame's bottom. Panels reuse the `AnnotationControls` building blocks.
- **Active tool stays on** until Esc, Select or another tool. While a tool waits for input, a status pill shows at the
  top centre of the document area (`Card` `rounded-full px-3 py-1.5 text-xs text-muted-foreground shadow-md`,
  `role="status"`): the next step and "· Esc to cancel".
- **Phones (below `sm`):** the rail becomes a horizontal strip (`absolute inset-x-2 bottom-16`, items 40 × 40,
  scrolls sideways), and the panel docks above it full width (`inset-x-2`), showing only its first two sections.
- **Read-only:** no rail (as today's toolbar).
- **Shortcuts.** The app's own keymap (`src/lib/pdf-engine/keymap.ts`); the engine binds only Delete and Esc. Keys
  follow common PDF-editor conventions, so people coming from Acrobat-style tools find them where they expect. Tool
  keys work while focus is on the document, never in a text field:

  | Key | `ToolId` | Rail item |
  |---|---|---|
  | P | `select` | Select |
  | Esc | `select` (cancels the active tool, then clears the selection) | Select |
  | H / U / K / G | `highlight` / `underline` / `strikeout` / `squiggly` | Highlight |
  | F | `pen` | Draw (pen) |
  | E | `eraser` | Draw (eraser) |
  | R / O / L / A | `rectangle` / `ellipse` / `line` / `arrow` | Shape (as today) |
  | T | `text` | Text |
  | N | `note` | Note |
  | S | `signature` | Sign |
  | Q | `stamp` | Stamp (preset stamps) |
  | I | `imageStamp` | Stamp (image) |

  Document keys: Ctrl = / Ctrl − zoom, Ctrl Z undo, Ctrl Y and Ctrl Shift Z redo (⌘ on a Mac), Delete and Backspace
  delete, Ctrl D duplicate, Ctrl C / Ctrl V copy and paste an annotation, Ctrl S save now, ? shortcuts dialog,
  Shift F10 / Menu key annotation menu. The highlighter pen and Polygon have no key. Ctrl P, Ctrl O and Ctrl F keep
  the browser's behaviour.
- One floating surface at a time (principle 2): opening a panel closes menus and the style editor, and the other way
  round.

### 11.3 Common rules for new annotations

- New annotations get `Author` = the signed-in user's full name (guests cannot edit, so there is always one).
- Styles chosen in a panel apply to the next annotation (`setStyles`) and are remembered for the session.
- Every create, change and delete goes through `annotationChanged`, so it broadcasts and autosaves as today.
- After creating, the tool stays on (draw several highlights in a row); the new annotation is not opened in the style
  editor (section 8.1).

### 11.4 Highlight (text markup)

- **Panel:** "Markup" `SegmentedToggle` of icons: Highlight (`faHighlighter`), Underline (`faUnderline`),
  Strikeout (`faStrikethrough`), Squiggly (`faWaveSquare`); "Colour" swatches (7 opaque `COLORS`); "Opacity"
  slider; a muted `xs` hint "Drag over text to mark it. Scanned pages have no text to select."
- **Defaults:** Highlight yellow 100 % (drawn with multiply blending, so text stays readable),
  Underline blue, Strikeout red, Squiggly red.
- **Use:** drag across text. Pages with no text layer: the pill reads "This page has no text to select" and nothing
  is created.
- **Style editor:** colour, opacity, Delete. Annotation menu adds "Copy text".

### 11.5 Draw

- **Panel:** "Draw" `SegmentedToggle` of icons: Pen (`faPen`), Highlighter pen (`faHighlighter`), Eraser
  (`faEraser`); "Thickness" slider 1–20 px; "Colour" swatches (7 opaque); "Opacity" slider. Eraser hides colour and
  opacity and shows only thickness.
- **Defaults:** Pen black 3 px 100 %; Highlighter pen yellow 12 px 50 %.
- **Use:** each stroke is one annotation; strokes drawn within 1 s of the last one join the same ink
  annotation (one undo step). The eraser removes whole strokes it crosses, only on annotations the user may edit.
- **Style editor:** colour, thickness, opacity, Delete.

### 11.6 Note

- **Use:** click places a 24 px note icon (`note`) and opens the **note popover** anchored to the
  icon (`side="right"`, flips left): author avatar 24 px, name, "Just now · page {{page}}", a "More note actions"
  ghost button (`faEllipsis`: Delete); a `Textarea` labelled "Note" with placeholder "Write a note…" and autofocus;
  "Colour" swatches; footer outline "Cancel" and primary "Save note".
- Cancel on a brand-new empty note deletes it. Save with empty text is disabled.
- Clicking a note icon opens the popover read-only for viewers (no editing, no footer) and editable for editors.
- **Collaboration:** the note's text is the annotation's `Contents`, so it syncs like any annotation. Replies are
  section 16.

### 11.7 Sign

Signatures here are pictures of a signature, **not** certified digital signatures; the dialog says so.

- **Panel:** "Saved signatures": up to `MAX_SAVED_SIGNATURES` buttons with a white preview (56 px tall) and a delete
  ghost button each; outline "Add signature" (`faPlus`); muted hint "Saved in this browser only." Clicking a saved
  one arms placement: a dashed ghost follows the pointer, the pill says "Click where the signature goes", a click
  places it at 200 × 75 pt (resizable afterwards, aspect ratio kept).
- **Signature dialog** (dsys `Dialog`, `max-w-[480px]`): title "Add signature", description "Draw, type or upload
  your signature. It is placed on the page as an image, not a certified digital signature." `Tabs`:
  - **Draw:** white pad 160 px tall with a baseline and "Sign above the line", ink colour black or blue, "Clear".
  - **Type:** `Input` "Your name", then 3 handwriting-style font previews to choose from (`RadioGroup`).
  - **Upload:** `FilePicker` for PNG or JPG up to `MAX_STAMP_IMAGE_BYTES`; the background is kept as is.
  - `Checkbox` "Save for next time" (on by default); footer outline "Cancel", primary "Place signature" (disabled
    while empty).
- **Storage:** saved signatures live in `localStorage` per user id (data URLs), never sent to the server except as the
  placed annotation. Clearing site data removes them.
- **Style editor:** no colour controls; Delete only.

### 11.8 Stamp (phase 2)

- **Panel:** "Stamps" grid, 2 columns of 40 px buttons: Approved, Reviewed, Draft, Rejected, Confidential (stamp text
  is document content, in English, uppercase), and one button with check and cross marks; "Image": outline
  "Upload image" (`faUpload`), hint "PNG or JPG, up to 1 MB." Choosing one arms placement like a signature.
- **Style editor:** opacity, Delete.

### 11.9 Backend contract

Full contract in [pdf-engine-decision.md](./pdf-engine-decision.md) section 4. In short:

- **One row per annotation.** `GET /annotations/:pdfId` loads them; saves send only what changed since the last save
  as `PUT /annotations/:pdfId/batch` (upserts and deletes, each with a `baseVersion`). This replaces the whole-file
  XFDF and fixes last-write-wins (known issue 4).
- **Conflicts.** A stale `baseVersion` answers 409 for that op with the server's row; the engine applies it and the
  save status stays Saved (other ops in the batch still save).
- **Images** (signatures, stamps) are uploaded once to `POST /annotations/:pdfId/resources` (multipart, up to
  `MAX_STAMP_IMAGE_BYTES`), stored in S3 under their SHA-256, and named by hash in the row. The frontend downsizes
  them to at most 600 px on the long side first.
- **Request size.** Default limits are kept (Nest JSON 100 KB, Socket.io 1 MB) and are now ample, since batches are
  small and images travel once. A 413 still shows "Couldn't save" with "This document has too many large
  annotations".
- **Live updates.** After a successful batch the server emits `annotations:changed { pdfId, ops, by }` to the file's
  room; clients apply it with `engine.apply` (no undo step, no save).
- **Author:** the backend does not check annotation authorship; any editor can change or delete any annotation,
  signatures included (as today for shapes). Section 16 covers locking.

## 12. Copy

New keys in `public/i18n/translation-{en,vi}.json` (namespace `viewer`, `annotation`, `popup`):

| Key | English | Vietnamese |
|---|---|---|
| `viewer.backToDashboard` | Back to dashboard | Quay lại bảng điều khiển |
| `viewer.ownedBy` | Owned by {{name}} | Chủ sở hữu: {{name}} |
| `viewer.saveNow` | Save now | Lưu ngay |
| `viewer.presence` | {{count}} people are viewing | {{count}} người đang xem |
| `viewer.fitWidth` | Fit width | Vừa chiều rộng |
| `viewer.fitPage` | Fit page | Vừa trang |
| `account.menu` | Account menu | Menu tài khoản |
| `account.dashboard` | Dashboard | Bảng điều khiển |
| `account.shortcuts` | Keyboard shortcuts | Phím tắt |
| `sharing.title` | Share “{{name}}” | Chia sẻ “{{name}}” |
| `sharing.fileMeta` | {{count}} pages · Only you can change who has access | {{count}} trang · Chỉ bạn có thể thay đổi ai có quyền truy cập |
| `sharing.inviteHint` | People you invite get an email with a link to this file. | Người bạn mời sẽ nhận email có liên kết đến tệp này. |
| `sharing.searchHelp` | ↑ ↓ to move · Enter to add · Esc to close | ↑ ↓ để di chuyển · Enter để thêm · Esc để đóng |
| `sharing.peopleCount` | {{count}} people | {{count}} người |
| `sharing.addPeople` | Add people by name or email | Thêm người bằng tên hoặc email |
| `sharing.role.edit` / `.view` / `.remove` | Can edit / Can view / Remove access | Có thể chỉnh sửa / Có thể xem / Xóa quyền truy cập |
| `sharing.role.editDescription` / `.viewDescription` | Add and change annotations / Read and download | Thêm và sửa chú thích / Đọc và tải xuống |
| `sharing.invite` | Invite | Mời |
| `sharing.noResults` / `sharing.hasAccess` | No one found for “{{query}}” / Has access | Không tìm thấy ai cho “{{query}}” / Đã có quyền |
| `sharing.removePerson` | Remove {{name}} | Bỏ {{name}} |
| `sharing.people` | People with access | Người có quyền truy cập |
| `sharing.you` / `sharing.owner` | (you) / Owner | (bạn) / Chủ sở hữu |
| `sharing.restrictedHint` | Choose “Anyone with the link” below to invite people. | Chọn “Bất kỳ ai có liên kết” bên dưới để mời người khác. |
| `sharing.general` | General access | Quyền truy cập chung |
| `sharing.restricted` / `.restrictedDescription` | Restricted / Only you can open it | Hạn chế / Chỉ bạn có thể mở |
| `sharing.anyone` / `.anyoneDescription` | Anyone with the link / Plus the people you invite | Bất kỳ ai có liên kết / Cùng những người bạn mời |
| `sharing.whichLink` / `.viewerLink` / `.editorLink` | Which link / Viewer / Editor | Liên kết nào / Người xem / Người chỉnh sửa |
| `sharing.viewerLinkHelp` | Anyone who opens it can view and download. | Ai mở liên kết đều có thể xem và tải xuống. |
| `sharing.editorLinkHelp` | Signed-in people who open it can edit. Signed-out visitors can only view. | Người đã đăng nhập có thể chỉnh sửa. Khách chưa đăng nhập chỉ xem được. |
| `sharing.copy` | Copy | Sao chép |
| `sharing.autosaved` / `common.done` | Changes save automatically / Done | Thay đổi được lưu tự động / Xong |
| `sharing.toast.copied` | Link copied | Đã sao chép liên kết |
| `sharing.toast.copiedViewer` | Viewer link: anyone who opens it can view. | Liên kết xem: ai mở liên kết đều có thể xem. |
| `sharing.toast.copiedEditor` | Editor link: signed-in people can edit, signed-out visitors can only view. | Liên kết chỉnh sửa: người đã đăng nhập có thể chỉnh sửa, khách chưa đăng nhập chỉ xem được. |
| `sharing.toast.copyFailed` | Couldn't copy the link. Select it and copy it by hand. | Không thể sao chép liên kết. Hãy chọn và sao chép thủ công. |
| `sharing.toast.invited` / `.invitedMany` / `.invitedDescription` | Invited {{name}} / Invited {{count}} people / They'll get an email. | Đã mời {{name}} / Đã mời {{count}} người / Họ sẽ nhận được email. |
| `sharing.toast.removed` / `common.undo` | Removed {{name}} / Undo | Đã xóa {{name}} / Hoàn tác |
| `sharing.toast.changeFailed` | Couldn't change access for {{name}} | Không thể thay đổi quyền của {{name}} |
| `sharing.toast.restricted` / `.restrictedDescription` | Sharing turned off / Only you can open this file now. | Đã tắt chia sẻ / Giờ chỉ bạn có thể mở tệp này. |
| `sharing.restrict.title` / `.confirm` | Restrict access? / Restrict access | Hạn chế quyền truy cập? / Hạn chế quyền truy cập |
| `sharing.restrict.description` | {{count}} people will lose access and both links will stop working. If you turn sharing on again, you get new links and need to add people again. | {{count}} người sẽ mất quyền truy cập và cả hai liên kết sẽ ngừng hoạt động. Nếu bật chia sẻ lại, bạn sẽ có liên kết mới và cần thêm lại mọi người. |
| `sharing.restrict.descriptionNoPeople` | Both links will stop working. | Cả hai liên kết sẽ ngừng hoạt động. |
| `sharing.noLongerOwner` | You can no longer change sharing for this file | Bạn không còn quyền thay đổi chia sẻ của tệp này |
| `common.done` | Done | Xong |
| `account.theme` | Theme | Giao diện |
| `theme.auto` | Auto | Tự động |
| `account.language` | Language | Ngôn ngữ |
| `shortcuts.title` | Keyboard shortcuts | Phím tắt |
| `shortcuts.description` | Tool keys work when the document has focus. On a Mac, use ⌘ instead of Ctrl. | Phím công cụ hoạt động khi tài liệu đang được chọn. Trên Mac, dùng ⌘ thay cho Ctrl. |
| `shortcuts.tools` / `shortcuts.document` | Tools, Document | Công cụ, Tài liệu |
| `shortcuts.items.*` | Select, Highlight, … Show shortcuts (labels as in 6.5) | Chọn, Đánh dấu, … Hiện phím tắt |
| `viewer.menu.editStyle` | Edit style… | Chỉnh kiểu… |
| `viewer.menu.duplicate` | Duplicate | Nhân bản |
| `viewer.menu.copy` | Copy | Sao chép |
| `viewer.menu.paste` | Paste | Dán |
| `viewer.menu.bringToFront` | Bring to front | Đưa lên trên cùng |
| `viewer.menu.sendToBack` | Send to back | Đưa xuống dưới cùng |
| `viewer.menu.addTextHere` | Add text here | Thêm chữ tại đây |
| `viewer.menu.addShape` | Add shape | Thêm hình |
| `viewer.menu.copyText` | Copy text | Sao chép văn bản |
| `viewer.menu.label` | Annotation actions | Thao tác chú thích |
| `viewer.menu.pageLabel` | Page actions | Thao tác trang |
| `viewer.sheet.description` | {{type}} · page {{page}} | {{type}} · trang {{page}} |
| `viewer.viewOnly` | View only | Chỉ xem |
| `viewer.saveStatus.saved` | All changes saved | Đã lưu mọi thay đổi |
| `viewer.saveStatus.unsaved` | Unsaved changes | Có thay đổi chưa lưu |
| `viewer.saveStatus.saving` | Saving… | Đang lưu… |
| `viewer.saveStatus.failed` | Couldn't save | Không lưu được |
| `viewer.saveStatus.retry` | Retry | Thử lại |
| `viewer.saveStatus.noAccess` | You no longer have edit access | Bạn không còn quyền chỉnh sửa |
| `viewer.leaveWarning` | You have unsaved changes | Bạn có thay đổi chưa lưu |
| `viewer.downloadFailedTitle` | Couldn't download the file | Không tải xuống được tập tin |
| `viewer.annotationDeleted` | Annotation deleted | Đã xóa chú thích |
| `viewer.undo` | Undo | Hoàn tác |
| `annotation.text` | Text | Chữ |
| `viewer.tools.select` | Select | Chọn |
| `viewer.tools.highlight` | Highlight | Đánh dấu |
| `viewer.tools.draw` | Draw | Vẽ |
| `viewer.tools.shape` | Shape | Hình dạng |
| `viewer.tools.text` | Text | Chữ |
| `viewer.tools.note` | Note | Ghi chú |
| `viewer.tools.sign` | Sign | Ký tên |
| `viewer.tools.stamp` | Stamp | Con dấu |
| `viewer.tools.cancelHint` | Esc to cancel | Esc để hủy |
| `viewer.tools.hintHighlight` | Drag over text to highlight | Kéo qua văn bản để đánh dấu |
| `viewer.tools.hintNoText` | This page has no text to select | Trang này không có văn bản để chọn |
| `viewer.tools.hintPlace` | Click where the signature goes | Nhấp vào vị trí đặt chữ ký |
| `viewer.tools.hintStamp` | Click where the stamp goes | Nhấp vào vị trí đặt con dấu |
| `viewer.menu.addNoteHere` | Add note here | Thêm ghi chú tại đây |
| `viewer.menu.addSignatureHere` | Add signature here | Thêm chữ ký tại đây |
| `viewer.menu.openNote` | Open note | Mở ghi chú |
| `annotation.markup` | Markup | Đánh dấu |
| `annotation.markups.highlight` / `underline` / `strikeout` / `squiggly` | Highlight, Underline, Strikeout, Squiggly | Tô sáng, Gạch chân, Gạch ngang, Gạch lượn sóng |
| `annotation.colour` | Colour | Màu |
| `annotation.markupHint` | Drag over text to mark it. Scanned pages have no text to select. | Kéo qua văn bản để đánh dấu. Trang scan không có văn bản để chọn. |
| `annotation.draw` | Draw | Vẽ |
| `annotation.pens.pen` / `highlighter` / `eraser` | Pen, Highlighter pen, Eraser | Bút, Bút dạ quang, Tẩy |
| `annotation.thickness` | Thickness | Độ dày |
| `annotation.note.label` | Note | Ghi chú |
| `annotation.note.placeholder` | Write a note… | Viết ghi chú… |
| `annotation.note.meta` | Just now · page {{page}} | Vừa xong · trang {{page}} |
| `annotation.note.more` | More note actions | Thao tác khác |
| `annotation.note.save` | Save note | Lưu ghi chú |
| `annotation.sign.saved` | Saved signatures | Chữ ký đã lưu |
| `annotation.sign.add` | Add signature | Thêm chữ ký |
| `annotation.sign.savedHint` | Saved in this browser only. | Chỉ lưu trên trình duyệt này. |
| `annotation.sign.use` / `delete` | Use signature {{n}}, Delete signature {{n}} | Dùng chữ ký {{n}}, Xóa chữ ký {{n}} |
| `signature.title` | Add signature | Thêm chữ ký |
| `signature.description` | Draw, type or upload your signature. It is placed on the page as an image, not a certified digital signature. | Vẽ, gõ hoặc tải lên chữ ký của bạn. Chữ ký được đặt lên trang dưới dạng hình ảnh, không phải chữ ký số được chứng thực. |
| `signature.tabs.draw` / `type` / `upload` | Draw, Type, Upload | Vẽ, Gõ, Tải lên |
| `signature.baseline` | Sign above the line | Ký phía trên đường kẻ |
| `signature.clear` | Clear | Xóa |
| `signature.name` | Your name | Tên của bạn |
| `signature.saveForNext` | Save for next time | Lưu cho lần sau |
| `signature.place` | Place signature | Đặt chữ ký |
| `signature.uploadHint` | PNG or JPG, up to 1 MB. | PNG hoặc JPG, tối đa 1 MB. |
| `annotation.stamp.title` | Stamps | Con dấu |
| `annotation.stamp.image` | Image | Hình ảnh |
| `annotation.stamp.upload` | Upload image | Tải ảnh lên |
| `annotation.stamp.checkCross` | Check mark and cross | Dấu tích và dấu chéo |
| `viewer.saveStatus.tooLarge` | This document has too many large annotations | Tài liệu có quá nhiều chú thích dung lượng lớn |
| `annotation.colors.*` | No colour, Black, Red, Blue, Teal, Yellow, Light blue, White | Không màu, Đen, Đỏ, Xanh dương, Xanh mòng két, Vàng, Xanh nhạt, Trắng |

Existing keys reused: `theme.light`, `theme.dark`, `common.logout`, `changePassword.menu`, `common.signIn`, `common.delete`, `common.download`, `common.close`, `common.cancel`, `viewer.zoomIn`,
`viewer.zoomOut`, `viewer.downloadFailed`, `annotation.shapes.*`. Removed after the change: `popup.saving` (if no
other screen uses it).

Shortcut labels (`Ctrl D`, `Ctrl C`, `Ctrl V`, `Del`, `Ctrl +`, `Ctrl −`) are not translated; show `⌘` instead of
`Ctrl` on macOS.

## 13. Accessibility

- The viewer page has one `h1` (the file name) and one `main` (the document area); the header is a `header`.
- The account menu's theme `ToggleGroup` is a `radiogroup` inside the menu; arrow keys move within it and Tab leaves
  it, so the rest of the menu stays reachable.
- Menus are dsys `DropdownMenu` (`role="menu"`, `menuitem`, arrow keys, type-ahead, Esc). Open them from the
  keyboard with Shift+F10 or the Menu key while an annotation is selected; the menu then anchors to the annotation's
  top-left corner.
- The style editor is a `Popover` (`role="dialog"`, `aria-label` = its title). Focus moves to its first control on
  open and back to the viewer on close.
- Save status uses `role="status"`; the Failed state `role="alert"` so it is announced once.
- Phone rows and sheet buttons are 44 px tall; the phone tool strip's items are 40 px with 2 px gaps (the strip
  scrolls, so no item shrinks).
- The tool rail is a `toolbar` (`aria-orientation="vertical"`): arrow keys move between tools, Enter/Space picks one,
  Tab leaves the rail. Each item's tooltip also shows on keyboard focus.
- Drawing tools need a pointer; every annotation they make can still be selected, edited and deleted from the
  keyboard (Tab moves through the selected page's annotations, in page order).
- The signature dialog's Type tab is the keyboard path for signing.
- Disabled menu items stay in the list (and are announced as disabled), so the menu shape does not change.
- Colours are never the only signal: Failed has an icon and text, the destructive item has its own label.

## 14. Acceptance criteria

- [ ] `/file/:id` has no app header; the document fills the window under the 56 px header at 1440, 768 and 390 px.
- [ ] Account menu: Dashboard, shortcuts, theme (applies at once, menu stays open), language, change password, log
      out (saves first). Same menu in the app header.
- [ ] "?" opens the shortcuts dialog except while typing; Ctrl+S saves now.
- [ ] Back goes to the dashboard when the viewer was opened from a link.
- [ ] Fit width and Fit page in the zoom menu.
- [ ] Right-click an annotation (Owner / Edit): it gets selected and the annotation menu opens at the pointer, fully on
      screen near every edge.
- [ ] Right-click empty page: page menu; "Add text here" creates a text box at that point; "Add shape ▸" arms the tool.
- [ ] View / Guest: no edit item is ever shown; the "View only" badge is visible.
- [ ] No browser context menu over the page; the browser menu still works in the header and outside the page.
- [ ] Only one of menu / style editor / toolbar panel is open at any time.
- [ ] The style editor opens under (or above) the annotation it edits after a left click, a menu choice or keyboard
      selection, and never right after drawing.
- [ ] Phone (390 px): long-press opens the sheet; the docked editor has a close button.
- [ ] Save status walks Saved → Unsaved → Saving → Saved; going offline shows Failed with Retry; closing the tab with
      unsaved work warns.
- [ ] Delete, Del key and undo toast work; Ctrl+Z restores.
- [ ] Tool rail: every tool reachable by click, shortcut and keyboard; the active tool is highlighted; Esc returns to
      Select; the pill shows while a tool waits for input.
- [ ] Highlight, underline, strikeout and squiggly on selectable text; the no-text pill on a scanned page.
- [ ] Pen, highlighter pen and eraser; eraser leaves annotations the user may not edit alone.
- [ ] Notes: place, write, save, cancel (an empty new note disappears), reopen; read-only for viewers.
- [ ] Signatures: draw, type and upload; save up to 3; place, resize, delete; the "not a certified digital
      signature" sentence is in the dialog.
- [ ] Uploaded images are downsized to 600 px and uploaded once; a document with several signatures and long ink
      strokes saves; a 413 shows the "too many large annotations" status with Retry.
- [ ] Every key in 11.2 picks its tool, and none fires while typing in a text field; Ctrl P, Ctrl O and Ctrl F keep
      the browser's behaviour.
- [ ] No file outside `src/lib/pdf-engine/embedpdf` imports `@embedpdf/*`; `@pdftron/webviewer` is gone from
      `package.json`.
- [ ] Two editors changing different annotations at the same time both keep their changes after reload.
- [ ] Share: the header shows the file card (thumbnail, name, page count); owner and invited people are one plain
      list (no box, no bordered "Owner") with role pills whose menu describes each role; invite, role changes and
      removals save at once with a toast; removal has a 5 s Undo that sends nothing.
- [ ] Share: General access is two radio cards; Restricted asks first and names how many people lose access; while
      Restricted, the invite panel and link card are hidden and the dashed hint shows.
- [ ] Share: the link card shows the link chosen by the Viewer / Editor toggle; Copy copies it and shows the "Link
      copied" toast (4 s) saying what it allows; a blocked clipboard selects the link to copy by hand.
- [ ] Share: the search works with arrow keys and Enter, shows a spinner, "No one found" and "Has access", never lists
      the owner; phones get a bottom sheet with a sticky footer.
- [ ] Light and dark, English and Vietnamese, at 1440, 768 and 390 px.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.

## 15. Canvas

Hand-built with dsys 0.3.2 tokens, Montserrat and Font Awesome 6.7.2 paths, matching the component classes. It is
not built from the dsys components themselves. Every board has a dark-theme tweak, and the As built boards a role
tweak (Owner / Edit / View / Guest).

| Canvas board | Spec |
|---|---|
| As built · Owner · default (interactive) | Section 5 |
| As built · Shape panel + ShapePop | Section 5, 8 (today's behaviour) |
| As built · Edit · Type panel + TextPop + saving | Section 5, 9.1 (today's toast) |
| As built · View / Guest | Section 5 |
| As built · A1 · Loading | [viewer-and-annotations.md](../viewer-and-annotations.md) A1 |
| As built · Phone · docked ShapePop | Section 5, 8.3 |
| As built · Share dialog (PermissionBox) | Section 6.6 (problems S1–S8) |
| Proposed · Right-click an annotation | Section 7.2, 9.1 (Saved) |
| Proposed · Right-click empty page | Section 7.3, 9.1 (Saving) |
| Proposed · Edit style: anchored popover + save failed | Section 8.2, 9.1 (Failed) |
| Proposed · Right-click as View / Guest | Section 7.4, 9.5 |
| Proposed · Phone long-press sheet | Section 7.5 |
| Proposed · Tool rail + Highlight | Section 11.2, 11.4 |
| Proposed · Draw | Section 11.5 (Saving status) |
| Proposed · Note | Section 11.6 |
| Proposed · Sign: create a signature (dialog) | Section 11.7 |
| Proposed · Sign: saved signatures + placing | Section 11.7 |
| Proposed · Stamp (phase 2) | Section 11.8 |
| Proposed · Phone tool strip + Highlight | Section 11.2 (phones), 11.4 |
| Proposed · Full page: no app header, avatar next to Share | Section 6.1–6.3 |
| Proposed · Account menu | Section 6.4 |
| Proposed · Keyboard shortcuts dialog | Section 6.5 |
| Proposed · Phone: full page + account menu | Section 6.1, 6.4 |
| Proposed · Share: file card, invite panel, people, general access, link card, "Link copied" toast | Section 6.6 |
| Proposed · Share: inviting people (chips + search results) | Section 6.6 |
| Proposed · Share: change or remove access (role menu, Undo toast) | Section 6.6 |
| Proposed · Share: confirm "Restrict access" | Section 6.6 |
| Proposed · Share on a phone (bottom sheet) | Section 6.6 |

Known differences, where this spec and the code win:

- The As built style popups sit at one fixed sample point, not at the real click point.
- Proposed boards are static pictures of one moment; the menus do not open from a real right-click in Play. The avatar menu, its theme and language choices, the shortcuts dialog (from the menu) and the zoom menu do work in Play.
- The "Unsaved changes" state, the undo toast, the download toast's new title, the active-tool highlight and the
  font-size control (sections 9.3, 9.4, 10) are not drawn.
- The document area is drawn in WebViewer's grey; with the new engine it is `bg-muted` (section 3).
- Tool boards show one tool each; tooltips, the Type and Upload signature tabs, the eraser and the read-only note
  popover are not drawn.
- Every Proposed board uses the full-page layout (section 6) and the tool rail (11.2). The As built page keeps today's
  app header and bottom-right toolbar.
- Presence avatars show sample initials ("VL", "GB", "+1"); they are phase 2 (6.2).
- File name, page count, user name and page content are placeholders.

## 16. Future consideration (not planned)

- Comment threads: replies under a note, resolve, mentions.
- Locking an annotation to its author (signatures above all), which needs the backend to check authorship.
- Callout, cloud and polyline shapes; measurement and redaction (EmbedPDF has plugins for both).
- Keeping saved signatures on the server so they follow the user between browsers.
- Presence needs a Socket.io event listing who is in the file's room (`presence:update` with user id, name and
  avatar); until then the header shows no presence.
- Renaming the file from the viewer header (owner), like the dashboard's rename.
- A page thumbnails panel toggled from the zoom bar.
