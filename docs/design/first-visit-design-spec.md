# First-visit design spec (guest home, empty Recent, returning Recent)

Design spec for the three screens a person meets at `/` in `di_pdf_viewer`: what each looks like, which components and
tokens it uses, every state, and every string. It is written to be read by people **and by coding agents**: when you
build or change one of these screens, follow this file, and update it in the same PR if the design changes.

| | |
|---|---|
| **Status** | Phase 1 (R1–R6) built. Phases 2 and 3 proposed |
| **Wireframe** | "First visit: guest home and recent page wireframe" design canvas (claude.ai artifact `P94HZtYj3PQWVi84B7vhcX`, owner's account): 1 · Guest home, 2 · Recent is empty, 3 · Recent with files. Each has a Dark tweak and Play links between them |
| **Plan, behaviour and API** | [first-visit-experience.md](../first-visit-experience.md) (requirements R1–R14, scenarios, phasing, metrics) |
| **Builds on** | [find-and-organize-design-spec.md](./find-and-organize-design-spec.md) (shell, sidebar, cards, `NewMenu`), [signin-redesign-spec.md](./signin-redesign-spec.md) (`AuthPreview`) |
| **Design rules** | `.claude/skills/ui-ux-design`, `unslop` (polish mode), `web-design-guidelines` |

**Which source wins.** Code is what ships, this spec is the agreed design, the canvas is the sketch it came from.
If code and spec disagree, treat it as a bug in one of them and fix it in the same PR. If the canvas disagrees with
this spec, this spec wins (section 9 lists the known differences).

---

## 1. Quick reference

| Part | File(s) | Board |
|---|---|---|
| Guest home (replaces `GuestDashboard`) | `src/components/GuestHome/` (new): `index.tsx`, `GuestDemo.tsx`, `SearchShowcase.tsx`, `FeatureGrid.tsx`, `SharedLinkField.tsx`, `constants.ts`, `types.ts` | 1 |
| Demo page | `src/components/AuthPreview` (existing), new optional prop `tool` | 1 |
| Get set up checklist | `src/views/DashBoard/components/SetupChecklist.tsx` (new), `hooks/useOnboarding.ts` (new) | 2 |
| Empty Recent (replaces `DocsEmpty` on Recent only) | `src/views/DashBoard/components/RecentEmpty.tsx` (new): drop zone + sample card | 2 |
| Continue card | `src/views/DashBoard/components/ContinueCard.tsx` (new) | 3 |
| Starred list | `src/views/DashBoard/components/StarredList.tsx` (new) | 3 |
| Tips bar | `src/views/DashBoard/components/TipsBar.tsx` (new), tips in `constants.ts` | 3 |
| Recent page | `src/views/DashBoard/index.tsx` (`RecentPage` arranges the parts above) | 2, 3 |

`DocsEmpty` stays for My documents and folders; only Recent gets `RecentEmpty`.

## 2. Design principles

1. **Show the product, don't describe it.** The guest home leads with the real viewer look (the `AuthPreview` page)
   and a working demo, then the search palette as it looks in the app.
2. **Name where each feature lives.** Feature tiles and tips end with where to find it ("Sidebar › Trash", "Ctrl K"),
   so the home page teaches the app's layout.
3. **One primary action per view**, as in the other specs: guest home = Create a free account; Recent = **New**
   (existing). Everything else on these screens is `outline`, `ghost` or `link`.
4. **Onboarding gets out of the way.** The checklist and tips can be hidden for good, and neither returns once hidden.
5. **dsys only.** Components from `@vulh/dsys`, semantic tokens, Font Awesome via `<Icon />`, sentence case, weights
   400–600.

## 3. Tokens

The canvas uses hex values; the app uses these tokens instead. No new token is needed.

| Canvas value | Token / class | Where |
|---|---|---|
| `#4f39f6` | `bg-primary`, `text-primary` | Create a free account, closing band, progress fill |
| `#eef2ff` / `#312c85` | `bg-accent` / `text-accent-foreground` | Selected demo tool, tips bar, last palette row |
| `#f5f5f5` | `bg-muted` | Demo page backdrop, shared-link band, card previews |
| `#737373` | `text-muted-foreground` | Body copy, meta lines, "where" lines |
| `#e5e5e5` | `border` | Cards, drop zone (`border-2 border-dashed`) |
| `#fde68a` (demo highlight) | `bg-warning/40` | Highlighted clause in the demo |
| `#fef3c7` (`<mark>`) | `bg-warning/25 text-foreground` (as in search) | Matched words in the search showcase |
| `#008236` | `bg-success` | Done step, "notes since you left" dot |
| Star `#d97706` | `text-warning` | Starred list |
| `#0d9488` (Bao's cursor, GB avatar) | `bg-chart-2` (as `AuthPreview` already does) | Demo collaborator |

The demo page itself stays white in dark mode (it is paper), as `AuthPreview` does today.

## 4. Guest home (board 1)

Layout: existing signed-out `Header`, then a centred column `max-w-6xl px-6`. Sections top to bottom, `gap` between
sections 64 px (`py-16`), 40 px below the hero.

| Section | Content | Components |
|---|---|---|
| Hero (two columns from `lg`, stacked below) | Left: `Heading` level 1 (`text-4xl lg:text-5xl font-semibold`), lead `Text` (`text-lg text-muted-foreground`, `max-w-prose`), buttons **Create a free account** (default, `lg`) and **Sign in** (`outline`, `lg`), limits line (`text-sm text-muted-foreground`). Right: demo card | `Heading`, `Text`, `Button` |
| Demo card | `Card`: toolbar row ("Try it:", `ToggleGroup type="single"` with Highlight, Note, Draw, Sign; collaborator `Avatar`s LV, GB, AN at the right), `AuthPreview` page on `bg-muted`, hint line (`role="status"`) under a `Separator` | `Card`, `ToggleGroup`, `Avatar`, `AuthPreview` |
| Shared link band | `bg-muted rounded-xl p-4`: `Field` with `FieldLabel` "Someone sent you a link?", `Input`, **Open** (`outline`), `FieldError` under it | `Field`, `Input`, `Button` |
| Search showcase (two columns from `lg`) | Left: `Heading` level 2 + paragraph. Right: a static copy of the search palette (input row with `Kbd` Ctrl K, Files group with two rows, one snippet, last row "Search … in file text and notes" on `bg-accent`). Decorative: `aria-hidden` with a visually hidden sentence describing it | `Card`, `Kbd` |
| Feature tiles | `Heading` level 2, grid `grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-4`, six `Card`s: title (`font-semibold`), body (`text-sm text-muted-foreground`), "where" line (`text-xs text-muted-foreground`) | `Card` |
| Closing band | `bg-primary text-primary-foreground rounded-2xl p-10`: title, sub-line, **Create a free account** (`secondary` on primary) | `Button` |

**Demo states** (`tool` prop on `AuthPreview`; default `note`):

| Tool | Shown on the page | Hint (en) |
|---|---|---|
| Highlight | Clause 4.2 highlighted | Highlight text, then underline, strike out or squiggle it. |
| Note | Clause 4.2 highlighted + Vu Le's comment ("Can we make this 30 days?") | Notes show up for everyone on the file as they are added. |
| Draw | Red ellipse around clause 4.3 | Shapes, arrows and freehand pen, with undo. |
| Sign | "Minh Tran" signature on the signature line | Draw, type or upload a signature, or add an Approved stamp. |

Every hint ends with " Nothing here is saved." Changing tool swaps the overlay with a 150 ms opacity fade
(`motion-reduce:transition-none`).

## 5. Recent is empty (board 2)

Inside the signed-in shell (header with search, sidebar, storage footer: unchanged). Page header: `Heading` "Welcome,
{{firstName}}" in place of "Recent" while the list is empty, then **New** and the view toggle as today.

**Checklist** (`SetupChecklist`): `Card`, header row = `Heading` level 2 `size="md"` "Get set up", "{{done}} of 5
done", `Progress` (120 px, `aria-label`), **Hide** (`ghost`, `sm`) at the right. Body: a grid
`grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-2.5` of `Item`s (`variant="outline"`):

| Step | Title | Description | Button (`outline`, `sm`) |
|---|---|---|---|
| 1 | Upload your first PDF | From your computer or Google Drive, or drop it here. | Upload file |
| 2 | Mark up a page | Highlight a line, leave a note, place a signature. | Open the sample |
| 3 | Make a folder | Group files by client or project. Drag files onto it. | New folder |
| 4 | Search inside your files | Ctrl K finds words in the text and notes, not just names. | Try search |
| 5 | Share a file | Invite people to edit or view, or copy a link. | How sharing works |

Step marker: 24 px circle, number in `text-muted-foreground` on `border-2`; done = `bg-success text-white` with
`faCheck`, title `text-muted-foreground line-through`, button hidden. The list is `<ol>`; each done step carries
`sr-only` "Done". When all 5 are done the card body becomes one line "You're all set." with **Close**.

**Drop zone and sample** (`RecentEmpty`), a row that wraps below `lg`:
- Drop zone (`flex-[3]`): `border-2 border-dashed rounded-xl py-8`, `EmptyMedia variant="icon"` with
  `faArrowUpFromBracket`, title "Drop a PDF anywhere on this page", line "Up to 1 MB, no password. It goes to the top
  of My documents.", **Upload file** and **Import from Google Drive** (`outline`). The whole page stays the drop
  target (`useFileDrop`, `DropOverlay`), as today.
- Sample card (`flex-[2]`, P1): `Card` with a 120 px `bg-muted` preview, "No PDF at hand? Open the sample", "A short
  guide to practise highlights, notes and signatures. Doesn't use your storage.", **Open the sample** (`outline`).

## 6. Recent with files (board 3)

Above the existing `ListToolbar` and grid, in this order:

1. **Row** (wraps below `lg`): Continue card (`flex-[3]`) and Starred list (`flex-[2]`). Either hides on its own
   (plan R-2, R-3); the other then takes the row.
   - `ContinueCard`: `Card` row, 104×132 `DocumentPreview`, then "Continue where you left off" (`text-sm
     text-muted-foreground`), file name (`text-lg font-semibold`, truncate with `title`), "{{folder}} · page {{page}} of
     {{pages}} · opened {{time}}" (`LastOpened` wording), and in P2 the "notes since you left" line with a success dot.
     **Resume on page {{page}}** (`outline`). The whole card is not a link: only the button and the file name are.
   - `StarredList`: `Card`, header "Starred" + `Button variant="link"` "See all {{count}}", then up to 3 `Item`s
     (`size="sm"`): filled `faStar` in `text-warning`, name (truncate), `LastOpened` short date.
2. **Tips bar** (`TipsBar`): `Alert` with `bg-accent text-accent-foreground border-0`, "Tip" in `font-semibold`, the
   tip, **Next tip** and **Don't show tips** (`ghost`, `sm`). `role="status"` so a new tip is read out.
3. The existing toolbar and grid, unchanged ([recent-documents-redesign.md](../recent-documents-redesign.md),
   find-and-organize spec 5.2–5.4). P2 adds a presence pill at the bottom-left of a card preview: `Badge
   variant="outline"` on `bg-card`, success dot, "{{name}} is viewing".

## 7. Copy

All strings go in `translation-en.json` and `translation-vi.json`. Vietnamese below is a first draft for review (plan,
open question 4).

| Key | en | vi |
|---|---|---|
| `guestHome.title` | Read, mark up and find every PDF in one place. | Đọc, chú thích và tìm mọi tệp PDF ở cùng một nơi. |
| `guestHome.lead` | Highlight, comment and sign with your team in real time. Keep files in folders, and search the words inside them, not just their names. | Đánh dấu, bình luận và ký cùng nhóm theo thời gian thực. Sắp xếp tệp vào thư mục và tìm theo nội dung bên trong, không chỉ theo tên. |
| `guestHome.createAccount` | Create a free account | Tạo tài khoản miễn phí |
| `guestHome.limits` | Free: 5 MB of storage, PDFs up to 1 MB. English and Tiếng Việt, light and dark. | Miễn phí: 5 MB lưu trữ, mỗi PDF tối đa 1 MB. Có tiếng Anh và tiếng Việt, giao diện sáng và tối. |
| `guestHome.demo.label` | Try it: | Thử ngay: |
| `guestHome.demo.notSaved` | Nothing here is saved. | Không có gì ở đây được lưu. |
| `guestHome.sharedLink.label` | Someone sent you a link? | Có người gửi bạn đường dẫn? |
| `guestHome.sharedLink.placeholder` | Paste the link to a shared PDF | Dán đường dẫn tới tệp PDF được chia sẻ |
| `guestHome.sharedLink.open` | Open | Mở |
| `guestHome.sharedLink.invalid` | This isn't a DI-PDF file link. | Đây không phải đường dẫn tệp DI-PDF. |
| `guestHome.search.title` | Find the PDF from one sentence you remember | Tìm tệp PDF chỉ từ một câu bạn còn nhớ |
| `guestHome.features.title` | What you get with an account | Những gì bạn có khi tạo tài khoản |
| `guestHome.cta.title` | Upload your first PDF in under a minute. | Tải lên tệp PDF đầu tiên trong chưa đầy một phút. |
| `onboarding.title` | Get set up | Bắt đầu |
| `onboarding.progress` | {{done}} of 5 done | Đã xong {{done}}/5 |
| `onboarding.hide` | Hide | Ẩn |
| `onboarding.allSet` | You're all set. | Bạn đã sẵn sàng. |
| `onboarding.welcome` | Welcome, {{name}} | Chào mừng, {{name}} |
| `recent.continue.label` | Continue where you left off | Tiếp tục từ chỗ bạn đã dừng |
| `recent.continue.resume` | Resume on page {{page}} | Tiếp tục ở trang {{page}} |
| `recent.starred.seeAll` | See all {{count}} | Xem tất cả {{count}} |
| `tips.label` / `tips.next` / `tips.hide` | Tip / Next tip / Don't show tips | Mẹo / Mẹo tiếp theo / Không hiện mẹo nữa |

Feature tiles, demo hints, checklist steps and tips use the English text in sections 4–6 and the canvas; their
Vietnamese goes in the same PR as the code.

## 8. Accessibility

- Demo tools are a `ToggleGroup` (one tab stop, arrow keys, `aria-pressed`); the page change is announced by the hint
  line (`role="status"`). The decorative `AuthPreview` stays `aria-hidden`, as on the sign-in page.
- The search showcase is a picture of the palette, not a control: `aria-hidden`, with an `sr-only` sentence.
- Checklist: `<ol>`, `Progress` with `aria-label="Setup progress"` and `aria-valuetext` "2 of 5 done".
- Shared-link field: `aria-invalid` and `aria-describedby` to the `FieldError`; Enter submits.
- Contrast: every text/background pair above uses existing token pairs already checked in both themes; the white demo
  page keeps `#404040` body text (10:1).
- Touch targets: hero buttons 44 px; checklist and card buttons 32–36 px with 8 px between them (≥ 24 px rule).

## 9. Known differences from the canvas

| Canvas | This spec | Why |
|---|---|---|
| Glyph icons, hex colours, `+ New` text | Font Awesome icons, tokens, the real `NewMenu` | Canvas is a sketch |
| Checklist buttons tick the step on click | Steps tick when the action actually happens (plan E2–E6) | A click alone isn't the action |
| Demo page drawn from scratch | `AuthPreview` with a `tool` prop | Same page as sign-in; one source |
| Feature tiles without icons | Each tile gets a Font Awesome icon in an `EmptyMedia variant="icon"`-sized box | Added in build |
| No phone boards | Sections wrap at `lg`, sidebar becomes the `Sheet` and bottom bar (existing) | Phone pass after review |
