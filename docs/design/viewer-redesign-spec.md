# PDF viewer design spec (right-click menus, style editor, save status)

Design spec for the PDF viewer page (`/file/<id>`) in `di_pdf_viewer`: what each part looks like, which components and
tokens it uses, every state, and every string. It is written to be read by people **and by coding agents**: when you
change the viewer, follow this file, and update it in the same PR if the design changes.

| | |
|---|---|
| **Status** | Proposed, not implemented. Section 5 describes the viewer as built today; sections 6–9 are the changes |
| **Wireframe** | "PDF Viewer & Annotations wireframe" design canvas (claude.ai artifact `3a8cv6ErSu6j342CLxsAXk`, owner's account): page **As built** and page **Proposed** |
| **Behaviour and edge cases** | [viewer-and-annotations.md](../viewer-and-annotations.md), [file-roles-scenarios.md](../file-roles-scenarios.md), [collaboration-and-caching.md](../collaboration-and-caching.md) |
| **Design rules** | `.claude/skills/ui-ux-design`, `unslop` (polish mode), `web-design-guidelines` |

**Which source wins.** Code is what ships, this spec is the agreed design, the canvas is the sketch it came from.
If code and spec disagree, treat it as a bug in one of them and fix it in the same PR. If the canvas disagrees with
this spec, this spec wins (section 13 lists the known differences).

---

## 1. Quick reference

| Part | File(s) | Wireframe board(s) |
|---|---|---|
| Page shell | `src/views/PdfViewer/index.tsx` | As built: Owner · default |
| Viewer header (Back, name, Save, Download, Share) | `components/ViewerHeader.tsx` | All boards; save status on Proposed boards 1–3 |
| Zoom and page bar | `components/ViewerControls.tsx` | All boards |
| Shape / Type toolbar and panels | `components/AnnotationToolbar.tsx`, `components/DropDown/{Shape,Text}` | As built: Shape panel, Type panel |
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
| Edit style… | `faPalette` | — | Opens the anchored style editor (section 7) for this annotation |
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
| Add text here | `faTextHeight` | — | Creates a free-text annotation at the click point with the Type panel's current style, then starts editing its text |
| Add shape ▸ | `faShapes` | — | `DropdownMenuSub`: Rectangle, Ellipse, Polygon, Line, Arrow (icons as `SHAPE_TOOLS`). Switches to that tool with the Shape panel's current style; the next drag draws it |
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
- A 403 (access revoked) shows "You no longer have edit access" and stops retrying (copy in section 10).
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
| 9.3 | Highlight the active tool in the toolbar and add a "Select" (`faArrowPointer`) item that returns to Pan | Closing a panel leaves the tool on with no sign |
| 9.4 | Font size: presets 8–72 pt plus a number input (1–512) instead of 513 entries including `0pt` | Hard to use, `0pt` is invalid |
| 9.5 | Swatch `aria-label`s are colour names ("No colour", "Black", "Red", "Blue", "Teal", "Yellow", "Light blue", "White") | Screen readers read `rgba(...)` today |

## 10. Copy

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
| `annotation.select` | Select | Chọn |
| `annotation.colors.*` | No colour, Black, Red, Blue, Teal, Yellow, Light blue, White | Không màu, Đen, Đỏ, Xanh dương, Xanh mòng két, Vàng, Xanh nhạt, Trắng |

Existing keys reused: `common.delete`, `common.download`, `common.close`, `common.cancel`, `viewer.zoomIn`,
`viewer.zoomOut`, `viewer.downloadFailed`, `annotation.shapes.*`. Removed after the change: `popup.saving` (if no
other screen uses it).

Shortcut labels (`Ctrl D`, `Ctrl C`, `Ctrl V`, `Del`, `Ctrl +`, `Ctrl −`) are not translated; show `⌘` instead of
`Ctrl` on macOS.

## 11. Accessibility

- Menus are dsys `DropdownMenu` (`role="menu"`, `menuitem`, arrow keys, type-ahead, Esc). Open them from the
  keyboard with Shift+F10 or the Menu key while an annotation is selected; the menu then anchors to the annotation's
  top-left corner.
- The style editor is a `Popover` (`role="dialog"`, `aria-label` = its title). Focus moves to its first control on
  open and back to the viewer on close.
- Save status uses `role="status"`; the Failed state `role="alert"` so it is announced once.
- Phone rows and sheet buttons are 44 px tall.
- Disabled menu items stay in the list (and are announced as disabled), so the menu shape does not change.
- Colours are never the only signal: Failed has an icon and text, the destructive item has its own label.

## 12. Acceptance criteria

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
- [ ] Light and dark, English and Vietnamese, at 1440, 768 and 390 px.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.

## 13. Canvas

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

Known differences, where this spec and the code win:

- The As built style popups sit at one fixed sample point, not at the real click point.
- Proposed boards are static pictures of one moment; the menus do not open from a real right-click in Play.
- The "Unsaved changes" state, the undo toast, the download toast's new title, the active-tool highlight and the
  font-size control (sections 8.3, 8.4, 9) are not drawn.
- The document area's grey is an approximation of WebViewer's theme.
- File name, page count, user name and page content are placeholders.

## 14. Future consideration (not planned)

- Comments and replies on annotations (WebViewer's comment button stays hidden today).
- Highlight, ink, sticky note and signature tools ([viewer-and-annotations.md](../viewer-and-annotations.md) known
  issue 5); they would join "Add shape ▸" as their own menu items.
- Saving only changed annotations instead of the whole XFDF, to fix last-write-wins (known issue 4).
