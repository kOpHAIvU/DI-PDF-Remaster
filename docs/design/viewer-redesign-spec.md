# PDF viewer design spec (annotation tools, right-click menus, style editor, save status)

Design spec for the PDF viewer page (`/file/<id>`) in `di_pdf_viewer`: what each part looks like, which components and
tokens it uses, every state, and every string. It is written to be read by people **and by coding agents**: when you
change the viewer, follow this file, and update it in the same PR if the design changes.

| | |
|---|---|
| **Status** | Proposed, not implemented. Section 5 describes the viewer as built today; sections 6–10 are the changes. New tools ship in two phases (section 10.1) |
| **Wireframe** | "PDF Viewer & Annotations wireframe" design canvas (claude.ai artifact `3a8cv6ErSu6j342CLxsAXk`, owner's account): page **As built** and page **Proposed** |
| **Behaviour and edge cases** | [viewer-and-annotations.md](../viewer-and-annotations.md), [file-roles-scenarios.md](../file-roles-scenarios.md), [collaboration-and-caching.md](../collaboration-and-caching.md) |
| **Design rules** | `.claude/skills/ui-ux-design`, `unslop` (polish mode), `web-design-guidelines` |

**Which source wins.** Code is what ships, this spec is the agreed design, the canvas is the sketch it came from.
If code and spec disagree, treat it as a bug in one of them and fix it in the same PR. If the canvas disagrees with
this spec, this spec wins (section 14 lists the known differences).

---

## 1. Quick reference

| Part | File(s) | Wireframe board(s) |
|---|---|---|
| Page shell | `src/views/PdfViewer/index.tsx` | As built: Owner · default |
| Viewer header (Back, name, Save, Download, Share) | `components/ViewerHeader.tsx` | All boards; save status on Proposed boards 1–3 |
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
| `DOWNLOAD_WARNING_MS` | 1 000 | Download-failure toast | **5 000** (section 8.3) |
| `POPUP_SIZE` | 300 × 200 | Clamping the style popup | **Remove**: the popover measures itself (section 7) |
| `POPUP_OFFSET` | 50 | Popup offset from the click | **Remove** |
| `ZOOM_LEVELS` | 50, 75, 90, 100, 125, 150, 200 | Zoom select and steps | Keep |
| `LONG_PRESS_MS` | — | **New**, 500: long-press opens the phone sheet | Add |
| `MAX_STAMP_IMAGE_BYTES` | — | **New**, 1 MB: largest image for an image stamp or an uploaded signature | Add (frontend and backend) |
| `MAX_SAVED_SIGNATURES` | — | **New**, 3: signatures kept per browser | Add |

## 2. Design principles

1. **One floating surface at a time.** A menu, the style editor and a toolbar panel never show together. Opening
   one closes the others.
2. **Edit where the thing is.** The style editor is anchored to the annotation it edits, never to the place the
   pointer happened to be.
3. **Quiet status, loud failure.** Routine autosave is a small muted line in the header; only a failure is red and
   offers a way out.
4. **Same action, same place.** Every action in a menu also exists elsewhere (toolbar, header, shortcut); menus are a
   shortcut, never the only path.
5. **dsys only.** Components from `@vulh/dsys`, colours from semantic tokens, icons from Font Awesome via
   `<Icon />`. Exception: the PDF page and annotation colours are document content, not UI.
6. **Sentence case**, no trailing period on titles, labels, buttons and menu items.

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
| Phone sheet backdrop | `bg-overlay` | `oklch(0 0 0 / 50%)` | `oklch(0 0 0 / 70%)` |
| Document area | WebViewer theme (`UI.setTheme`) | WebViewer light | WebViewer dark |
| Radius | `rounded-md` controls and menus, `rounded-xl` cards and viewer frame | `--radius` = 10 px | same |

## 4. Typography

Montserrat (`--font-sans`). Sizes in px.

| Element | Component | Size / line height | Weight |
|---|---|---|---|
| File name | `Heading level={1}` | 18 / 28 (`md`), 16 / 24 on phones (`sm`) | 600 |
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

## 6. Right-click menus

Replaces nothing: WebViewer's own context menu stays disabled (`contextMenuPopup`), and today the app shows no menu
at all.

### 6.1 Logic

1. Listen to `contextmenu` on WebViewer's document (inside its iframe / shadow root, not a React wrapper:
   events from inside WebViewer may not reach the app's DOM). Always `preventDefault()` on the page area so the
   browser menu does not show.
2. Find the target with `annotationManager.getAnnotationByMouseEvent(event)`.
3. Close any open toolbar panel and style editor (principle 1).
4. **On an annotation, Owner / Edit:** select it (`annotationManager.selectAnnotation`), then open the annotation
   menu (6.2) at the pointer.
5. **On an annotation, View / Guest:** treat it as the page (6.4): no edit actions.
6. **On empty page area:** keep the current selection cleared and open the page menu (6.3 for Owner / Edit, 6.4 for
   View / Guest). Remember the click point in page coordinates for "Add text here" / "Add shape".
7. **Position:** a dsys `DropdownMenu` (controlled `open`) whose trigger is a zero-size element placed at the
   pointer's window coordinates (`position: fixed`). Radix keeps it on screen (flips and shifts) and handles focus,
   arrow keys, type-ahead and Esc. `side="bottom" align="start"`, `collisionPadding={8}`.
8. **Close:** Esc, a click outside, choosing an item, scroll or zoom of the document, or a document change from a
   collaborator that deletes the target. Focus returns to the viewer.
9. Right-click outside the page (grey document area, toolbar, header): browser default, no app menu.
10. The menu is never shown while a tool is drawing (pointer down); right-click during a drag cancels the drag.

### 6.2 Annotation menu (Owner / Edit)

| Item | Icon | Shortcut | Action |
|---|---|---|---|
| Edit style… | `faPalette` | — | Opens the anchored style editor (section 7) for this annotation. For a note: **Open note** (`faNoteSticky` (regular)) opens the note popover (10.6) instead |
| Copy text | `faCopy` | — | Text markups only (10.4): copies the text under the markup |
| Duplicate | `faClone` | Ctrl D | Copy offset by 10 pt down-right, selected after creation |
| Copy | `faCopy` | Ctrl C | Copies the annotation (XFDF) to an app clipboard |
| — separator — | | | |
| Bring to front | `faAnglesUp` | — | `annotationManager.bringToFront` |
| Send to back | `faAnglesDown` | — | `annotationManager.bringToBack` |
| — separator — | | | |
| Delete | `faTrashCan` | Del | `DropdownMenuItem variant="destructive"`; deletes and shows the undo toast (8.4) |

All changes go through the normal `annotationChanged` path, so they broadcast and autosave like any edit.

### 6.3 Page menu (Owner / Edit)

| Item | Icon | Shortcut | Action |
|---|---|---|---|
| Add note here | `faNoteSticky` (regular) | N | Places a note at the click point and opens its popover (10.6) |
| Add text here | `faTextHeight` | — | Creates a free-text annotation at the click point with the Type panel's current style, then starts editing its text |
| Add shape ▸ | `faShapes` | — | `DropdownMenuSub`: Rectangle, Ellipse, Polygon, Line, Arrow (icons as `SHAPE_TOOLS`). Switches to that tool with the Shape panel's current style; the next drag draws it |
| Add signature here | `faSignature` | — | Places the most recent saved signature at the click point; with none saved, opens the signature dialog (10.7) first |
| Paste | `faPaste` | Ctrl V | Disabled while the app clipboard is empty; pastes at the click point |
| — separator — | | | |
| Zoom in | `faMagnifyingGlassPlus` | Ctrl + | Same as the zoom bar |
| Zoom out | `faMagnifyingGlassMinus` | Ctrl − | Same as the zoom bar |
| — separator — | | | |
| Download | `faDownload` | — | Same as the header button |

### 6.4 Page menu (View / Guest)

Copy text (`faCopy`, Ctrl C, disabled with no text selection) · separator · Zoom in · Zoom out · separator · Download.

### 6.5 Phones: long-press sheet

Below `sm`, a touch long-press (`LONG_PRESS_MS` = 500, cancelled by moving more than 10 px) on an annotation
opens a dsys `Drawer` from the bottom instead of a menu:

- Handle, then `DrawerHeader`: title = annotation type ("Rectangle", "Text"), description "{{type}} · page
  {{page}}".
- Rows: ghost buttons, 44 px (`h-11`), 16 px text, icon 18 px: Edit style, Duplicate, Bring to front, Send to back,
  Delete (destructive).
- `DrawerFooter`: outline "Cancel".
- Long-press on empty page: the sheet shows the page items from 6.3 / 6.4 instead.
- "Edit style" closes the sheet and opens the style editor docked to the bottom (section 7.3).

## 7. Style editor (selected annotation)

Today `ShapePop` / `TextPop` open at the last **left-click** point minus 50 px, clamped with a fixed 300 × 200 size,
so they can open in the wrong place after a right-click or keyboard selection and run off the bottom (the real
heights are about 260 px and 370 px). They also open over a shape the moment it is drawn.

### 7.1 When it opens

- Single click on an annotation with the Pan / select tool, or "Edit style…" from a menu.
- **Not** right after drawing: a newly created annotation is selected without opening the editor.
- Never together with a toolbar panel or a menu.

### 7.2 Desktop and tablet (`sm` and up)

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

### 7.3 Phones (below `sm`)

Keep the docked position (`fixed inset-x-2 bottom-2 max-h-[60vh] overflow-y-auto`) and add the same header row with
the close button, so it can be dismissed without tapping the document.

## 8. Feedback and status

### 8.1 Save status (replaces the "On saving" toast)

A `SaveStatus` line in the viewer header, left of Save (Owner / Edit only; hidden below `sm`, where the Save
button's icon carries the state).

| State | When | Shows | Role |
|---|---|---|---|
| Saved | Nothing pending after a save or on load | `faCircleCheck` + "All changes saved", muted | `status` |
| Unsaved | Local change, autosave not yet run | "Unsaved changes", muted | `status` |
| Saving | `POST /annotations` in flight | spinning `faSpinner` + "Saving…", muted | `status` |
| Failed | Save rejected or network error | `faTriangleExclamation` + "Couldn't save" + link button "Retry", destructive | `alert` |

- Autosave keeps retrying every 10 s while Failed; Retry saves at once.
- A 403 (access revoked) shows "You no longer have edit access" and stops retrying (copy in section 11).
- The bottom-right `OnSave` toast is removed.

### 8.2 Leaving with unsaved work

- `beforeunload` warning while the state is Unsaved, Saving or Failed.
- On `pagehide` / `visibilitychange` to hidden: send the pending XFDF with `fetch(…, { keepalive: true })`.

### 8.3 Download failure

Own toast instead of `UploadWarning`: destructive `StatusToast`, title "Couldn't download the file", description as
today (`viewer.downloadFailed`), close button, visible 5 s (`DOWNLOAD_WARNING_MS`).

### 8.4 Delete with undo

After Delete (menu, Del key or the style editor), a dsys `toaster` toast "Annotation deleted" with action "Undo"
(5 s). Undo restores it (same as Ctrl+Z).

### 8.5 Read-only badge

View / Guest: `Badge variant="secondary"` with `faEye` + "View only" right after the file name, so the missing
Save and toolbar are explained.

## 9. Other changes

| # | Change | Why |
|---|---|---|
| 9.1 | Delete / Backspace delete the selected annotation (add to `ALLOWED_HOTKEYS` handling) | Today the key does nothing |
| 9.2 | New free-text default opacity 100 % (frame fill keeps its own colour) | At 50 % the text itself is faded |
| 9.3 | The active tool is always visible and Select returns to Pan: done by the tool rail (section 10.2) | Closing a panel leaves the tool on with no sign |
| 9.4 | Font size: presets 8–72 pt plus a number input (1–512) instead of 513 entries including `0pt` | Hard to use, `0pt` is invalid |
| 9.5 | Swatch `aria-label`s are colour names ("No colour", "Black", "Red", "Blue", "Teal", "Yellow", "Light blue", "White") | Screen readers read `rgba(...)` today |

## 10. Annotation tools

Adds highlight, freehand drawing, notes, signatures and stamps (known issue 5 in
[viewer-and-annotations.md](../viewer-and-annotations.md)), and replaces the bottom-right Shape / Type toolbar with a
tool rail that has room for them.

### 10.1 Scope and phases

| Tool | WebViewer tool(s) | Phase |
|---|---|---|
| Select | `Pan` (as today), `AnnotationEdit` when an annotation is clicked | 1 |
| Highlight (text markup) | `AnnotationCreateTextHighlight`, `…TextUnderline`, `…TextStrikeout`, `…TextSquiggly` | 1 |
| Draw | `AnnotationCreateFreeHand`, `AnnotationCreateFreeHandHighlight`, `AnnotationEraserTool` | 1 |
| Shape | as today (Rectangle, Ellipse, Polygon, Line, Arrow) | — |
| Text | as today (`AnnotationCreateFreeText`) | — |
| Note | `AnnotationCreateSticky` | 1 |
| Sign | `AnnotationCreateSignature` (ink or image, from the app's own dialog) | 1 |
| Stamp | `AnnotationCreateRubberStamp`, `AnnotationCreateStamp` (image) | 2 |

Not planned: redaction, measurement and form fields (separately licensed WebViewer features), comment threads
(section 15).

### 10.2 Tool rail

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
- Shortcuts are WebViewer's defaults, added to `ALLOWED_HOTKEYS`: P select (Pan), Esc back to Select, H highlight,
  U underline, K strikeout, G squiggly, F draw, E eraser, R / O / L / A shapes (as today), T text, N note, S sign,
  I stamp. Check each against the installed WebViewer version's `UI.hotkeys.Keys`.
- One floating surface at a time (principle 1): opening a panel closes menus and the style editor, and the other way
  round.

### 10.3 Common rules for new annotations

- New annotations get `Author` = the signed-in user's full name (guests cannot edit, so there is always one).
- Styles chosen in a panel apply to the next annotation (`setStyles`) and are remembered for the session.
- Every create, change and delete goes through `annotationChanged`, so it broadcasts and autosaves as today.
- After creating, the tool stays on (draw several highlights in a row); the new annotation is not opened in the style
  editor (section 7.1).

### 10.4 Highlight (text markup)

- **Panel:** "Markup" `SegmentedToggle` of icons: Highlight (`faHighlighter`), Underline (`faUnderline`),
  Strikeout (`faStrikethrough`), Squiggly (`faWaveSquare`); "Colour" swatches (7 opaque `COLORS`); "Opacity"
  slider; a muted `xs` hint "Drag over text to mark it. Scanned pages have no text to select."
- **Defaults:** Highlight yellow 100 % (WebViewer draws highlights with multiply blending, so text stays readable),
  Underline blue, Strikeout red, Squiggly red.
- **Use:** drag across text. Pages with no text layer: the pill reads "This page has no text to select" and nothing
  is created.
- **Style editor:** colour, opacity, Delete. Annotation menu adds "Copy text".

### 10.5 Draw

- **Panel:** "Draw" `SegmentedToggle` of icons: Pen (`faPen`), Highlighter pen (`faHighlighter`), Eraser
  (`faEraser`); "Thickness" slider 1–20 px; "Colour" swatches (7 opaque); "Opacity" slider. Eraser hides colour and
  opacity and shows only thickness.
- **Defaults:** Pen black 3 px 100 %; Highlighter pen yellow 12 px 50 %.
- **Use:** each stroke is one annotation; strokes drawn without lifting the tool for 1 s join one ink annotation
  (WebViewer default). The eraser removes whole strokes it crosses, only on annotations the user may edit.
- **Style editor:** colour, thickness, opacity, Delete.

### 10.6 Note

- **Use:** click places a 24 px note icon (`AnnotationCreateSticky`) and opens the **note popover** anchored to the
  icon (`side="right"`, flips left): author avatar 24 px, name, "Just now · page {{page}}", a "More note actions"
  ghost button (`faEllipsis`: Delete); a `Textarea` labelled "Note" with placeholder "Write a note…" and autofocus;
  "Colour" swatches; footer outline "Cancel" and primary "Save note".
- Cancel on a brand-new empty note deletes it. Save with empty text is disabled.
- Clicking a note icon opens the popover read-only for viewers (no editing, no footer) and editable for editors.
- **Collaboration:** the note's text is the annotation's `Contents`, so it syncs like any annotation. Replies are
  section 15.

### 10.7 Sign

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

### 10.8 Stamp (phase 2)

- **Panel:** "Stamps" grid, 2 columns of 40 px buttons: Approved, Reviewed, Draft, Rejected, Confidential (stamp text
  is document content, in English, uppercase), and one button with check and cross marks; "Image": outline
  "Upload image" (`faUpload`), hint "PNG or JPG, up to 1 MB." Choosing one arms placement like a signature.
- **Style editor:** opacity, Delete.

### 10.9 Backend contract

- **Request size.** The whole document's XFDF is sent on every save (`POST /annotations`) and broadcast over
  Socket.io. Ink strokes, signatures and image stamps make it much larger: raise the JSON body limit for that route
  (Nest's default is 100 KB) to 5 MB and the gateway's `maxHttpBufferSize` (Socket.io default 1 MB) to match, and
  answer 413 above it. The save status (8.1) shows "Couldn't save" for a 413 with "This document has too many large
  annotations".
- **Images** (signatures, stamps) are embedded in the XFDF as base64. The frontend rejects files over
  `MAX_STAMP_IMAGE_BYTES` and downsizes images to at most 600 px on the long side before embedding.
- **Author:** the backend does not check annotation authorship; any editor can change or delete any annotation,
  signatures included (as today for shapes). Section 15 covers locking.

## 11. Copy

New keys in `public/i18n/translation-{en,vi}.json` (namespace `viewer`, `annotation`, `popup`):

| Key | English | Vietnamese |
|---|---|---|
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

Existing keys reused: `common.delete`, `common.download`, `common.close`, `common.cancel`, `viewer.zoomIn`,
`viewer.zoomOut`, `viewer.downloadFailed`, `annotation.shapes.*`. Removed after the change: `popup.saving` (if no
other screen uses it).

Shortcut labels (`Ctrl D`, `Ctrl C`, `Ctrl V`, `Del`, `Ctrl +`, `Ctrl −`) are not translated; show `⌘` instead of
`Ctrl` on macOS.

## 12. Accessibility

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
  keyboard (Tab through annotations is WebViewer's default).
- The signature dialog's Type tab is the keyboard path for signing.
- Disabled menu items stay in the list (and are announced as disabled), so the menu shape does not change.
- Colours are never the only signal: Failed has an icon and text, the destructive item has its own label.

## 13. Acceptance criteria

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
- [ ] A document with several signatures and long ink strokes still saves (no 413 under 5 MB); a 413 shows the
      "too many large annotations" status.
- [ ] Light and dark, English and Vietnamese, at 1440, 768 and 390 px.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.

## 14. Canvas

Hand-built with dsys 0.3.2 tokens, Montserrat and Font Awesome 6.7.2 paths, matching the component classes. It is
not built from the dsys components themselves. Every board has a dark-theme tweak, and the As built boards a role
tweak (Owner / Edit / View / Guest).

| Canvas board | Spec |
|---|---|
| As built · Owner · default (interactive) | Section 5 |
| As built · Shape panel + ShapePop | Section 5, 7 (today's behaviour) |
| As built · Edit · Type panel + TextPop + saving | Section 5, 8.1 (today's toast) |
| As built · View / Guest | Section 5 |
| As built · A1 · Loading | [viewer-and-annotations.md](../viewer-and-annotations.md) A1 |
| As built · Phone · docked ShapePop | Section 5, 7.3 |
| Proposed · Right-click an annotation | Section 6.2, 8.1 (Saved) |
| Proposed · Right-click empty page | Section 6.3, 8.1 (Saving) |
| Proposed · Edit style: anchored popover + save failed | Section 7.2, 8.1 (Failed) |
| Proposed · Right-click as View / Guest | Section 6.4, 8.5 |
| Proposed · Phone long-press sheet | Section 6.5 |
| Proposed · Tool rail + Highlight | Section 10.2, 10.4 |
| Proposed · Draw | Section 10.5 (Saving status) |
| Proposed · Note | Section 10.6 |
| Proposed · Sign: create a signature (dialog) | Section 10.7 |
| Proposed · Sign: saved signatures + placing | Section 10.7 |
| Proposed · Stamp (phase 2) | Section 10.8 |
| Proposed · Phone tool strip + Highlight | Section 10.2 (phones), 10.4 |

Known differences, where this spec and the code win:

- The As built style popups sit at one fixed sample point, not at the real click point.
- Proposed boards are static pictures of one moment; the menus do not open from a real right-click in Play.
- The "Unsaved changes" state, the undo toast, the download toast's new title, the active-tool highlight and the
  font-size control (sections 8.3, 8.4, 9) are not drawn.
- The document area's grey is an approximation of WebViewer's theme.
- Tool boards show one tool each; tooltips, the Type and Upload signature tabs, the eraser and the read-only note
  popover are not drawn.
- The five right-click and style-editor boards still show the old bottom-right Shape / Type toolbar; the tool rail
  (10.2) replaces it everywhere.
- File name, page count, user name and page content are placeholders.

## 15. Future consideration (not planned)

- Comment threads: replies under a note, resolve, mentions.
- Locking an annotation to its author (signatures above all), which needs the backend to check authorship.
- Callout, cloud and polyline shapes; measurement and redaction (licensed WebViewer features).
- Keeping saved signatures on the server so they follow the user between browsers.
- Saving only changed annotations instead of the whole XFDF, to fix last-write-wins (known issue 4).
