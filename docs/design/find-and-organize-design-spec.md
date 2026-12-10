# Find and organize documents design spec (sidebar, folders, search, Trash)

Design spec for the Dashboard's navigation, folders, Starred, Trash and search screens in `di_pdf_viewer`: what each
screen looks like, which components and tokens it uses, every state, and every string. It is written to be read by
people **and by coding agents**: when you build or change one of these screens, follow this file, and update it in
the same PR if the design changes.

| | |
|---|---|
| **Status** | Built: phase 1 (sidebar, folders, Starred, Trash) and phase 2 (search), behaviour spec section 12. Phase 3 (tags) not built. Where the build differs from the first draft, this file was updated to match (see the notes marked **Built:**) |
| **Wireframe** | "Find and organize documents: wireframe" design canvas (claude.ai artifact `AisHPzjfEkZx5HqM6ku4j6`, owner's account), artboards 1–6 |
| **Behaviour, API and Elasticsearch** | [find-and-organize-documents.md](../find-and-organize-documents.md) (data model, endpoints, index, sync, access rules, scenarios S1–S18) |
| **Builds on** | [recent-documents-redesign.md](../recent-documents-redesign.md) (cards, list rows, selection bar, actions menu), share dialog in [viewer-redesign-spec.md](./viewer-redesign-spec.md) 6.6 |
| **Design rules** | `.claude/skills/ui-ux-design`, `unslop` (polish mode), `web-design-guidelines` |

**Which source wins.** Code is what ships, this spec is the agreed design, the canvas is the sketch it came from.
If code and spec disagree, treat it as a bug in one of them and fix it in the same PR. If the canvas disagrees with
this spec, this spec wins (section 12 lists the known differences).

---

## 1. Quick reference

| Route | View | Shell | Wireframe board |
|---|---|---|---|
| `/` | `src/views/DashBoard` (Recent, unchanged content) | `DashBoardLayout` + sidebar | 1 (sidebar only) |
| `/files`, `/files/<folderId>` | `src/views/Files` | `DashBoardLayout` + sidebar | 1 · My documents |
| `/shared` | `src/views/Shared` | same | Not drawn: My documents without folders, owner shown on cards |
| `/starred` | `src/views/Starred` | same | Not drawn: same grid, every card starred |
| `/trash` | `src/views/Trash` | same | 4 · Trash |
| `/search?q=…` | `src/views/Search` | same | 3 · Search results (tweak `state`: results / no results) |
| Header search palette | `src/components/GlobalSearch` | Popover under the header box | 2 · Search box |
| Move to… | `src/components/MoveDialog` (New / Rename folder: `src/components/FolderNameDialog`) | `Dialog` | 5 · Move dialog |
| Phone | all of the above below `md` | Bottom bar + `Sheet` | 6 · Phone |

Routes go in `src/constants/routes.ts` (`ROUTES.FILES`, `ROUTES.SHARED`, `ROUTES.STARRED`, `ROUTES.TRASH`,
`ROUTES.SEARCH`). Shared constants (new `src/constants/organize.ts`, mirrored in the backend):

| Constant | Value | Used for |
|---|---|---|
| `MAX_FOLDER_DEPTH` | 2 | Move dialog disables deeper targets; New folder hidden inside a sub-folder (depth 2) |
| `SIDEBAR_FOLDER_FILES` | 20 | Files listed under an expanded folder in the sidebar before "View all N files" |
| `FOLDER_NAME_MAX` | 100 | New / rename folder field |
| `TRASH_RETENTION_DAYS` | 30 | Trash notice and "Deleted for good in" column |
| `UNDO_TOAST_MS` | 8000 | Undo after Move to Trash |
| `SUGGEST_DEBOUNCE_MS` / `SUGGEST_MIN_CHARS` | 200 / 2 | Search palette |
| `RECENT_SEARCHES_MAX` | 5 | Palette's Recent searches (`localStorage`, per user) |

## 2. Design principles

1. **Same cards everywhere.** My documents, Shared, Starred and Search results reuse the Recent grid card and list row.
   Only the extra parts are new: star button, folder path, match snippets.
2. **Folders before files**, both sorted by the page's sort. Folders are compact rows of cards (56 px), not previews.
3. **The search box is one place: the header.** On the results page the header box shows the current query and the
   palette opens with it, so refining starts from what you typed. Below `md` the header only has an icon, so the
   results page shows its own editable query field there (the bottom bar's Search opens that page). Never two search
   fields on screen at once. Filters live in the results page's side panel.
4. **Every drag has a menu.** Anything that can be dragged (file to folder) is also in the actions menu and the
   selection bar (**Move to…**), so keyboard and touch users can do it.
5. **Undo beats confirm** for reversible actions (Move to Trash, Move). `AlertDialog` only for what can't be undone
   (Delete forever, Empty trash).
6. **dsys only.** Components from `@vulh/dsys`, semantic tokens, Font Awesome via `<Icon />`, sentence case, weights
   400–600, one primary action per view (as in the sign-in spec, section 2). On Recent and My documents that is **New**
   in the page header. Empty states and nested forms use `outline`. Secondary destructive actions use `Button variant="destructive-outline"` (dsys 0.5.0),
   not `outline` with a `text-destructive` class.

## 3. Tokens

The canvas uses hex values; the app uses these tokens instead.

| Canvas value | Token / class | Where |
|---|---|---|
| `#4f39f6` | `bg-primary`, `text-primary` | New button, Upload, Move here, Restore, selected tag chip |
| `#eef0fe` / `#372aac` | `bg-sidebar-accent` / `text-sidebar-accent-foreground` (sidebar), `bg-accent` / `text-accent-foreground` (elsewhere) | Active nav item, active folder, selected tab, match-kind badge, selection bar |
| `#fafafa` | `bg-sidebar` | Sidebar |
| `#e5e5e5` | `border` | Card, chip, table and field borders |
| `#737373` / `#525252` | `text-muted-foreground` | Counts, paths, meta lines |
| `#f5f5f5` | `bg-muted` | Preview area, file-type placeholder |
| `#fef3c7` (`<mark>`) | `bg-warning/25 text-foreground`, `rounded-sm px-0.5` | Highlighted search term |
| Star `#f59e0b` | `text-warning` (filled `faStar` solid) / `text-muted-foreground` (`faStar` regular) | Star button |
| `#c10007` | `text-destructive`; `Button variant="destructive-outline"` for buttons | Delete forever, Empty trash, Move to Trash, ≤ 3 days left |
| `#171717` toast | dsys `toaster` (no override) | Undo toast |

Dark mode works through the same tokens; nothing in these screens needs a new token.

## 4. Shell: header and sidebar

**Header** (`src/components/Header`, 60 px, unchanged height): logo · search box · language · account. The search box
is an `InputGroup` (40 px, `max-w-xl`, `flex-1`) with `faMagnifyingGlass`, placeholder `search.placeholder` and a
`Kbd` "Ctrl K" (`⌘ K` on macOS) on the right. Clicking it or pressing the shortcut opens the palette (section 6.2).
Below `md` the box becomes an icon button (`aria-label` = `search.open`) that opens the palette full screen.

**Sidebar** (dsys `SidebarProvider` + `Sidebar`, `collapsible="offcanvas"`, 256 px; content in `SidebarInset`):

| Part | Component | Content |
|---|---|---|
| Group 1 | `SidebarMenu` / `SidebarMenuButton` + `SidebarMenuBadge` | Recent (`faClock`), My documents (`faFolder`), Shared with me (`faUserGroup`), Starred (`faStar`), Trash (`faTrashCan`). Badge: count from `GET /library/counts`, none for Recent, hidden at 0, "999+" past 999; screen readers hear it with the label ("Trash, 3 items", `nav.itemCount`) |
| Group 2 | `SidebarGroupLabel` "Folders" + `SidebarGroupAction` (`faPlus`, `aria-label` = `folder.new`) | Folder tree, 2 levels at most: folder rows have no selected state; there is no chevron. Each folder row has a `SidebarMenuAction` `⋮` (`faEllipsis`, `showOnHover`: on hover or focus from `md`, always on phones) opening the same `FolderActionsMenu` as the cards (Open, Rename, Move to…, Colour, Move to Trash), to the right of the sidebar. Clicking one opens the folder page and expands it; clicking the folder already shown collapses or re-expands it; going to another folder collapses every folder not on its path. The link carries `aria-expanded`. `SidebarMenuSub` per level, `Collapsible` for folders with sub-folders **or files**, 32 px rows, indent 18 px per level. Expanding a folder lists its sub-folders, then its own files (`SidebarMenuSubButton`, `faFilePdf`, name truncated with the full name as `title`, sorted by name), loaded on first open from `GET /folders/:id/contents?sort=name&order=asc&limit=20` and again after any library change; `SidebarMenuSkeleton` while loading. Past 20 files a last row "View all N files" opens the folder. A file row opens the viewer and is `isActive` on its page; dropping on a file row does nothing |
| `SidebarFooter` | `StorageUsage` (existing) | Moves here from the page header |

The sidebar has no New button: creating lives in My documents' header (5.1). Active item: `isActive` on `SidebarMenuButton` (route match). Dropping a card on a folder row highlights it with
`bg-sidebar-accent ring-2 ring-ring/50`.

**Toggle:** `SidebarTrigger` (`nav.toggleSidebar`) at the left of the app header on every width: it collapses the sidebar
off-canvas on desktop and opens it as a `Sheet` on phones. Collapsed on desktop, an 8 px strip at the window's left edge slides the sidebar back in over the page (with a shadow) on hover; it slides away when the pointer leaves it. The toggle pins it open again. **Viewer (`/file/:id`):** signed-in users get the same sidebar
beside the viewer, full window height, with the toggle at the left of the viewer header; guests on a share link get no
sidebar.

Below `md`: the sidebar opens from `SidebarTrigger` in the header as a `Sheet`; a bottom bar (4 items: Recent, My documents,
Search, Trash; 56 px; labels 11 px) replaces it for the main destinations (board 6). Shared and Starred stay in the
`Sheet`.

## 5. Shared parts

### 5.1 Page header

`Breadcrumb` (My documents › Finance › 2026 Reports; `BreadcrumbEllipsis` with a menu past 3 levels) · `Heading` level 1
`size="xl"` · `Badge variant="secondary"` "3 folders · 8 files" · right: **New**, then the grid/list toggle at the far right (`NewMenu`:
default `Button`, `lg`, 40 px, `text-base`, with a ripple, `animate-cta-ripple` in `index.css`: a primary ring spreads every 3 s, paused on
hover, focus and while open, off for reduced motion). It opens Upload file, Import from Google Drive and New folder
(disabled in a sub-folder), all into the folder shown. Recent's header has the same **New**, which
uploads and creates folders at the top of My documents. On Shared,
Starred and Trash, no breadcrumb and only the actions that apply.

### 5.2 Toolbar

`ListToolbar`, the same on Recent, My documents, Shared and Starred. Filter chips (`Button variant="outline" size="sm"`
with `rounded-full`, each opens a `DropdownMenu` with radio items): Modified (My documents, Shared) and Owner (Starred).
**Built:** no Type chip, since every file is a PDF. Right side: a sort menu (field) and a direction button. The
grid/list `ToggleGroup` (`ViewToggle`) is not in the toolbar: it sits at the right of the page title on every list
page, because it switches the whole page (folders included) and stays there when a folder has no documents. Recent's API only sorts by last opened, so there the field is a label and only the
direction changes (`RecentToolbar` is gone). Starred has no sort (most recently starred first). A chip with a value
shows it ("Owner: Me") and an `×` (`aria-label` = `filters.clearOne`).

### 5.3 Folder card

`Card`-styled `Link` (56 px, `rounded-lg border px-3.5`): `FolderIcon` (24 px; 28 px in list rows) in the folder's
colour, name (`font-medium`, truncate), count (`text-xs text-muted-foreground`, "5 files"), `⋮` menu: Open, Rename,
Move to…, Colour (submenu, radio items), Move to Trash. Colours are dsys tokens so they work in light and dark:
Default `text-primary`, Teal `text-chart-2`, Amber `text-chart-3`, Rose `text-chart-4`, Grey `text-muted-foreground`
(stored as `color` on the folder, `PATCH /folders/:id { color }`). The sidebar tree shows the same colour.
Grid: `repeat(auto-fill, minmax(200px, 1fr))`, gap 12. In list view the Folders section is a compact list instead
(`FolderList`: one 56 px row each with icon, name, file count and the same `⋮` menu, in its own `Card`), still above
the Documents table. Folders never sit under the table's columns: access, sharing, last opened and size describe files
only. Rows are drop targets like the cards.

### 5.4 File card additions

On top of the Recent card: a star `Button variant="ghost" size="icon-sm"` at the preview's top right
(`bg-background/80`), `aria-pressed`, label `star.add` / `star.remove` (with the file name, so a list of stars is
not a list of identical "Add to Starred" buttons); tags (phase 3) as `Badge variant="secondary"`
under the meta line. The actions menu gains Move to…, Star / Unstar, Move to Trash (owner) or Remove from my list
(others). Cards are draggable (`draggable`, `aria-describedby` pointing at a visually hidden hint "Press M to move").

### 5.5 Selection bar

The existing `SelectionBar` gains **Move to…** (owners only) and **Move to Trash** (replaces Delete).

## 6. Screens

### 6.1 My documents (`/files`, board 1)

Page header (5.1), toolbar (5.2), "Folders" `Heading level={2} size="sm"` + folder grid, "Files" + file grid or list,
infinite scroll as Recent.

| State | Shows |
|---|---|
| Loading | 3 folder skeletons (56 px) + 8 card skeletons |
| Empty root | `Empty`: `faFolderOpen`, `files.empty.title`, `files.empty.description`, actions Upload and New folder (both `outline`: the header's New is the primary) |
| Empty folder | `Empty`: `folder.empty.title`, drop-zone hint, Upload |
| Dragging a file over the page | Existing full-page drop overlay, text `dashboard.dropToUploadHere` with the folder name |
| Folder not found / trashed | `Empty`: `folder.notFound`, button Back to My documents |
| Error | `Alert variant="destructive"` with Try again |

New folder: `Dialog` with one `Field` (label `folder.name`, default "Untitled folder" selected), Create (default) and
Cancel. Errors under the field: `folder.nameTaken`, `folder.nameInvalid` ("/" or empty), `folder.tooDeep`. Rename
uses the same dialog with Rename.

### 6.2 Search palette (board 2)

A `Popover` anchored under the header box (width = box, max 640), containing a `Command`:

| Group | Content | Row |
|---|---|---|
| (input) | `CommandInput`, focused, Esc closes | |
| Files | up to 5 name matches | `faFileLines`, name with `<mark>` on the matched prefix, location on the right (`My documents / Finance` or `Shared by …`) |
| Folders | up to 3 | `faFolder`, name, file count |
| Recent searches | up to 5, only when input < 2 chars | `faClockRotateLeft`, the query |
| (last row, always) | `CommandItem` "Search “{{q}}” in file text and notes" | `CommandShortcut` "Enter" |

Enter on a file or folder opens it; Enter elsewhere goes to `/search?q=`. While loading: the groups keep their last
rows and a `Spinner` sits in the input's right. On error: one muted row `search.suggestError`, and the last row still
works. Screen readers: results count announced with `role="status"` ("5 suggestions").

### 6.3 Search results (`/search`, board 3)

Two columns: filter panel (256 px, `border-r`) and results.

**Filter panel** (`aside`, `aria-label` = `search.filters`), each group a `fieldset` + `legend`
(`text-xs font-semibold text-muted-foreground`):

| Group | Control | Options |
|---|---|---|
| Search in | `Checkbox` × 3 | File and folder names · Text inside PDFs · Annotations and notes (all on) |
| Owner | `RadioGroup` with counts | Anyone · Owned by me · Shared with me |
| Modified | `Select` | Any time · Last 7 days · Last 30 days · This year |
| Location | `Select` (folder tree, indented) | Everywhere · each folder |
| Tags (phase 3) | toggle `Badge`s | the user's tags |
| | `Checkbox` | Starred only |

Every change updates the URL and refetches; no Apply button.

**Results:** `Heading` level 1 "23 results for “budget”" · active-filter summary with Clear filters (`link`) · sort
`Select` (Best match, Last modified, Name). `Tabs` (All · Names · Text · Notes, with counts) switch the `in` filter.
Each result is an `li` in an `ol` (16 px vertical padding, `border-t`):

- 52 × 68 thumbnail (preview image or placeholder), link on the name (`font-medium`, name highlight), access `Badge`
  (outline).
- Meta line: folder path or "Shared with me · Owned by …", `text-xs text-muted-foreground`.
- Up to 2 match lines: a `Badge variant="secondary"` with the kind ("Page 3", "Note · Le Vu") and the snippet
  (`text-sm`, 1.5 line height, `<mark>` highlights). The whole line links to `/file/<id>?page=<n>&q=<q>`.

Highlights are rendered by `Highlighted` (split on `<mark>` / `</mark>`, render text nodes and `<mark>` elements only).

| State | Shows |
|---|---|
| Loading first page | Title skeleton + 5 result skeletons (thumbnail, 2 lines) |
| Loading more | `Spinner` row "Loading more…" at the end |
| No results (board 3, tweak) | `Empty`: magnifier, `search.noResults.title`, "Did you mean <link>?" when given, Clear filters (outline) |
| Degraded | `Alert` (default variant, `faCircleInfo`) above the results: `search.degraded` |
| Scanned PDF hit by name only | Meta line adds `search.scanned` |
| Error | `Alert variant="destructive"` `search.error` + Try again |
| 1 000+ | Title says "1,000+ results"; the list stops at 1 000 with `search.refine` |

### 6.4 Trash (`/trash`, board 4)

`Heading` "Trash" · **Empty trash** (`destructive-outline`) on the right · `Alert` (default, `faCircleInfo`)
`trash.notice` · table (list view only; no grid): checkbox, Name (folders show "(folder, 6 files)"), Was in, Deleted,
Deleted for good in (`text-destructive` at ≤ 3 days), Size. Selecting rows shows the selection bar with **Restore**
(default) and **Delete forever** (`destructive-outline`). Row `⋮`: Restore, Delete forever.

| Action | Feedback |
|---|---|
| Move to Trash (anywhere) | Toast `trash.moved` with **Undo** (8 s) |
| Restore | Toast `trash.restored` with **Open folder**; or `trash.restoredToRoot` when the folder is gone |
| Delete forever | `AlertDialog`: `trash.deleteForever.title`, description with the count, **Delete forever** (destructive) |
| Empty trash | `AlertDialog`: `trash.empty.title`, **Empty trash** (destructive) |
| Empty | `Empty`: `faTrashCan`, `trash.emptyState` |

### 6.5 Move dialog (board 5)

`Dialog` (max-w 560): title "Move 2 files" / "Move “Finance”", description = the names (truncated after 2, "and 3
more"). Body: a `ScrollArea` (max 320 px) folder tree as a `RadioGroup`-like list (`role="tree"`, arrow keys move,
Right/Left expand/collapse), current location labelled "(current)" and disabled, invalid targets (itself, its
descendants, anything that would end up past depth 2 — e.g. any sub-folder as the target of a folder) disabled with a `Tooltip` why. Last row: "+ New folder here" turns into an inline
`Input` with a **Create** button (`outline`, so **Move here** stays the dialog's only primary). Footer: Cancel (`outline`), **Move here** (default, disabled until a valid target). On success: toast
`move.done` with **Undo** and **Open folder**.

### 6.6 Phone (board 6)

Below `md`: palette opens full screen (input + close button, 44 px targets); results page shows its editable query
field (principle 3), hides the filter panel and
shows a horizontal row of chips (Filters · n, then the tabs as chips) that scrolls sideways; Filters opens a `Drawer`
with the same groups and a **Show 23 results** button. Snippets wrap; thumbnails are hidden. Bottom bar as in section 4.

## 7. Copy

All keys in `public/i18n/translation-{en,vi}.json` (`i18n` skill). New namespaces: `nav`, `folder`, `files`, `star`,
`move`, `trash`, `search`, `filters`.

| Key | English | Tiếng Việt |
|---|---|---|
| `nav.recent` | Recent | Gần đây |
| `nav.myFiles` | My documents | Tài liệu của tôi |
| `nav.sharedWithMe` | Shared with me | Được chia sẻ với tôi |
| `nav.starred` | Starred | Có gắn sao |
| `nav.trash` | Trash | Thùng rác |
| `nav.new` | New | Mới |
| `nav.folders` | Folders | Thư mục |
| `folder.new` | New folder | Thư mục mới |
| `folder.name` | Folder name | Tên thư mục |
| `folder.untitled` | Untitled folder | Thư mục chưa đặt tên |
| `folder.viewAllFiles` | View all {{count}} files | Xem tất cả {{count}} tệp |
| `folder.filesFailed` | Couldn't load the files | Không tải được danh sách tệp |
| `folder.nameTaken` | A folder named “{{name}}” is already here | Đã có thư mục tên “{{name}}” ở đây |
| `folder.nameInvalid` | Use a name without “/” | Tên không được chứa “/” |
| `folder.tooDeep` | Folders can be nested up to {{max}} levels | Chỉ lồng thư mục tối đa {{max}} cấp |
| `folder.count` | {{folders}} folders · {{files}} files | {{folders}} thư mục · {{files}} tệp |
| `folder.empty.title` | This folder is empty | Thư mục này trống |
| `folder.notFound` | This folder doesn’t exist or was moved to Trash | Thư mục không tồn tại hoặc đã bị chuyển vào thùng rác |
| `files.empty.title` | No documents yet | Chưa có tài liệu nào |
| `files.empty.description` | Upload a PDF or create a folder to get started. | Tải lên một tệp PDF hoặc tạo thư mục để bắt đầu. |
| `star.add` | Star {{name}} | Gắn sao {{name}} |
| `star.remove` | Remove star from {{name}} | Bỏ gắn sao {{name}} |
| `move.title` | Move {{count}} files | Di chuyển {{count}} tệp |
| `move.here` | Move here | Chuyển đến đây |
| `move.current` | (current) | (hiện tại) |
| `move.newFolderHere` | New folder here | Thư mục mới tại đây |
| `move.done` | Moved to “{{folder}}” | Đã chuyển đến “{{folder}}” |
| `trash.notice` | Items are deleted for good {{days}} days after you move them here. Files in Trash still count toward your storage, and nobody you shared them with can open them. | Mục trong thùng rác sẽ bị xoá vĩnh viễn sau {{days}} ngày. Tệp trong thùng rác vẫn tính vào dung lượng của bạn và người được chia sẻ không thể mở chúng. |
| `trash.moved` | “{{name}}” moved to Trash | Đã chuyển “{{name}}” vào thùng rác |
| `trash.restored` | “{{name}}” restored | Đã khôi phục “{{name}}” |
| `trash.restoredToRoot` | “{{name}}” restored to My documents because its folder is gone | Đã khôi phục “{{name}}” vào Tài liệu của tôi vì thư mục cũ không còn |
| `trash.deleteForever.title` | Delete {{count}} items forever? | Xoá vĩnh viễn {{count}} mục? |
| `trash.deleteForever.description` | You can’t undo this. | Không thể hoàn tác thao tác này. |
| `trash.empty.title` | Empty trash? | Dọn sạch thùng rác? |
| `trash.emptyState` | Trash is empty | Thùng rác trống |
| `trash.daysLeft` | {{count}} days | {{count}} ngày |
| `search.placeholder` | Search file names, text and notes | Tìm tên tệp, nội dung và ghi chú |
| `search.open` | Search | Tìm kiếm |
| `search.inText` | Search “{{q}}” in file text and notes | Tìm “{{q}}” trong nội dung và ghi chú |
| `search.recent` | Recent searches | Tìm kiếm gần đây |
| `search.results` | {{count}} results for “{{q}}” | {{count}} kết quả cho “{{q}}” |
| `search.page` | Page {{page}} | Trang {{page}} |
| `search.note` | Note by {{author}} · page {{page}} | Ghi chú của {{author}} · trang {{page}} |
| `search.noResults.title` | No results for “{{q}}” | Không có kết quả cho “{{q}}” |
| `search.didYouMeanPrefix` | Did you mean (then the term as a link, then "?") | Có phải bạn muốn tìm |
| `search.degraded` | Only file names were searched. Full-text search is temporarily unavailable. | Chỉ tìm theo tên tệp. Tìm kiếm toàn văn tạm thời không khả dụng. |
| `search.scanned` | Only the name was searched: this PDF is a scan | Chỉ tìm theo tên: PDF này là bản quét |
| `search.refine` | Showing the first 1,000. Add a filter to narrow it down. | Đang hiện 1.000 kết quả đầu. Thêm bộ lọc để thu hẹp. |
| `search.suggestError` | Suggestions aren’t available right now | Hiện không thể gợi ý |
| `search.error` | Search didn’t work. Try again. | Không tìm được. Hãy thử lại. |
| `search.filters` | Filters | Bộ lọc |
| `filters.searchIn` | Search in | Tìm trong |
| `filters.owner` | Owner | Chủ sở hữu |
| `filters.modified` | Modified | Ngày sửa |
| `filters.location` | Location | Vị trí |
| `filters.starredOnly` | Starred only | Chỉ mục có gắn sao |
| `filters.clear` | Clear filters | Xoá bộ lọc |
| `common.undo` | Undo | Hoàn tác |

## 8. Accessibility

- Sidebar is a `nav` (`aria-label` = `nav.label`); active item has `aria-current="page"`.
- Palette follows the `Command` (cmdk) combobox pattern; `Ctrl K` is registered once in the layout and ignored inside
  inputs, the viewer and open dialogs.
- Star, `⋮`, filter-clear and folder-add buttons are icon-only: each has a translated `aria-label`; the star has
  `aria-pressed`.
- `<mark>` is not announced by screen readers on its own; result links get an `aria-label` with the plain name, and
  each snippet is plain text with the badge text first.
- Drag and drop always has the Move dialog equivalent; the Move tree is keyboard-operable (section 6.5).
- Toasts with Undo stay 8 s and pause on hover / focus; Undo is reachable with Tab.
- Contrast: highlight (`bg-warning/25` on `background` with `foreground` text) and every muted text pass 4.5:1 in
  light and dark.

## 9. Motion

Sidebar `Sheet` and `Drawer` use dsys defaults. Folder tree expand: `Collapsible` height, 150 ms ease-out. Drop target
highlight: no animation. All of it off under `motion-reduce`.

## 10. Acceptance criteria

- [ ] 1440, 1024, 768 and 390 wide: no horizontal page scroll; sidebar → `Sheet` + bottom bar below `md`.
- [ ] Every state in section 6 is reachable and matches its copy, in light and dark, English and Vietnamese
      (Vietnamese strings are longer: chips and badges wrap, nothing truncates mid-word except file names).
- [ ] Keyboard only: open search with `Ctrl K`, pick a suggestion, run a full search, change every filter, open a
      text match on the right page; create, rename and move a folder; Trash and Undo; restore.
- [ ] Filters and tab survive reload and Back (URL state).
- [ ] No HTML from the API is rendered except `<mark>` through `Highlighted`.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.

## 11. Backend contract

Everything these screens call is in [find-and-organize-documents.md](../find-and-organize-documents.md), section 7
(endpoints) and section 6 (`SearchResponse`, highlights, `didYouMean`, `degraded`). The screens rely on: list
endpoints returning the Recent item shape plus `folderId` and `starred`; `counts` for tabs and the Owner filter;
escaped highlights with `<mark>` only; `409 FOLDER_NAME_TAKEN`, `400 FOLDER_CYCLE`, `400 FOLDER_TOO_DEEP` codes for
the folder dialog's field errors.

## 12. Canvas

The canvas is a **wireframe**: plain HTML with hex colours and inline stroke icons, not real dsys components. Use it
for layout and states; this file for components, tokens and copy.

| Canvas artboard | Spec |
|---|---|
| 1 · My documents: folders + sidebar (interactive: nav items, stars) | Sections 4, 5, 6.1 |
| 2 · Search box: suggestions while typing | Section 6.2 |
| 3 · Search results (tweak `state`: results / no results) | Section 6.3 |
| 4 · Trash | Section 6.4 |
| 5 · Move to folder dialog | Section 6.5 |
| 6 · Phone: search results | Sections 4 (bottom bar), 6.6 |

Known differences (this spec wins):

1. Canvas colours and icons are hex and hand-drawn SVG; the app uses section 3's tokens and Font Awesome.
2. Board 1's **New** button is a plain button; the app's opens a menu (Upload file, Import from Google Drive, New
   folder).
3. Board 1's sidebar has no Folders "+" action; the app has one (section 4).
4. Board 3 uses plain chips for the Names / Text / Notes counts; the app uses `Tabs`.
5. Board 3 shows tag filters, and board 1 tags on cards: these are phase 3.
6. Board 4's toast is drawn inline under the table; the app uses the dsys `toaster`.
7. Not drawn: Shared with me, Starred, empty states, loading skeletons, New folder dialog, delete-forever
   confirmation. Follow section 6.
