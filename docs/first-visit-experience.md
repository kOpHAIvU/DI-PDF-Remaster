# First-visit experience (plan and behaviour spec)

Plan for what people see the first time they reach `/`: the guest home (signed out), Recent when it is empty (first
sign-in), and Recent for someone coming back. The look, components and copy are in
[design/first-visit-design-spec.md](./design/first-visit-design-spec.md).

| | |
|---|---|
| **Status** | Phase 1 (R1–R6) built. Phases 2 and 3 proposed |
| **Wireframe** | "First visit: guest home and recent page wireframe" design canvas (claude.ai artifact `P94HZtYj3PQWVi84B7vhcX`, owner's account), artboards 1–3 |
| **Replaces** | `components/GuestDashboard` (A1 of [upload-and-dashboard.md](./upload-and-dashboard.md)) and `components/DocsEmpty` on Recent |
| **Builds on** | [find-and-organize-documents.md](./find-and-organize-documents.md) (sidebar, folders, Starred, Trash, search), [recent-documents-redesign.md](./recent-documents-redesign.md) (cards), the sign-in preview (`components/AuthPreview`) |

---

## 1. Problem

A signed-out visitor at `/` sees one icon and one line, "Please sign in to experience more features...". Nothing says
what DI-PDF does, there is nothing to try, and the only way forward is a sign-in form for a product they haven't seen.
After signing up, Recent is an empty state with an Upload button, so annotations, signatures, sharing, folders,
Starred, Trash and full-text search all stay hidden until someone finds them alone. People who don't find value in the
first minute tend not to come back.

## 2. Goals

1. A visitor understands what the app does and sees the main features without signing in.
2. More visitors who land on `/` create an account (target in section 9).
3. A new user opens a PDF in the viewer during their first session, with their own file or the sample.
4. People use the features that `develop` already ships (search inside PDFs, folders, Starred, Trash) in their first
   week.
5. A returning user gets back to the file they were reading in one click.

## 3. Non-goals

| Not in this plan | Why |
|---|---|
| A separate marketing site or landing route | `/` already is the landing page for signed-out visitors; one page is enough for now |
| Uploading or annotating without an account | Files, storage and annotations are tied to a user. The guest demo saves nothing |
| Product tours with pop-overs on every control | High cost and easy to dismiss. The checklist and tips cover discovery |
| Changing storage or file-size limits | Pricing question, separate from onboarding |
| Phone-specific layouts beyond what the shell already does | Same pages stack at phone width; a phone pass comes after review (section 10) |

## 4. User stories

**Signed-out visitor**
- As a visitor who found the app by link, I want to see what it does and try a tool, so that I know it's worth signing
  up.
- As a visitor who received a share link by chat, I want to paste it on the home page, so that I can open the file
  without hunting for the original message.
- As a Vietnamese speaker, I want the home page in Tiếng Việt, so that I can judge the product in my language.

**New user (signed in, no files)**
- As a new user without a PDF at hand, I want a sample document, so that I can try the tools right away.
- As a new user, I want a short list of first steps, so that I know what the app can do and what to try next.
- As a new user who has finished or skipped those steps, I want to hide the list for good.

**Returning user**
- As someone who reads long PDFs, I want to resume on the page where I stopped, so that I don't scroll to find it.
- As someone who works with others, I want to see that a file changed since I last opened it, so that I open the right
  one first.
- As a regular user, I want to reach my starred files from Recent, so that I don't switch pages for them.

## 5. Requirements

### P0: must ship

| ID | Requirement | Acceptance criteria |
|---|---|---|
| R1 | **Guest home** replaces `GuestDashboard` at `/` for signed-out visitors: hero with sign-up and sign-in, the interactive demo, a search showcase, six feature tiles, a closing call to action | Given a signed-out visitor at `/`, then they see the guest home, not the old empty state. "Create a free account" goes to `/auth/signup`, "Sign in" to `/auth/signin`. No request needs a session |
| R2 | **Interactive demo** on the guest home: four tools (Highlight, Note, Draw, Sign) applied to the `AuthPreview` sample page | Clicking a tool shows its result and updates the hint line (`role="status"`). Nothing is sent to the server or stored. Works by keyboard (`aria-pressed`) |
| R3 | **Open a shared link** field on the guest home | Given a pasted `…/file/<id>?shared=<token>` from this app's origin, Open goes to that path. Any other text shows an inline error under the field and navigates nowhere |
| R4 | **Get set up checklist** on Recent while the user has no files: Upload, Mark up a page, Make a folder, Search inside your files, Share a file | Each step's button runs the existing action (`library.openFilePicker`, open the sample or a file, `library.openNewFolder(null)`, open `GlobalSearch`, open the share help). A step is done when the user has done it (section 6). "Hide" hides it for good on every device |
| R5 | **Drop zone** in place of `DocsEmpty` on an empty Recent, with Upload file and Import from Google Drive | Uses `useFileDrop` and `library` pickers as today; same limits and errors as [upload-and-dashboard.md](./upload-and-dashboard.md) |
| R6 | Every new string in `translation-en.json` and `translation-vi.json`; light and dark through dsys tokens | `npm run lint` and i18n key check pass; both themes checked at 375, 768 and 1280 px |

### P1: fast follow

| ID | Requirement | Acceptance criteria |
|---|---|---|
| R7 | **Sample document** ("Welcome to DI-PDF", 3 pages) created for each new account | Shows in Recent with the Owner badge, counts as 0 bytes of storage, can be moved to Trash like any file and isn't created again |
| R8 | **Continue where you left off** card above Recent's grid: the last opened file, its folder, the page reached, Resume | Resume opens `/file/<id>?page=<n>` (already handled by `useInitialPage`). Hidden when Recent is empty or the last file is gone or in Trash |
| R9 | **Starred** list next to the Continue card: up to 3 starred files and "See all N" to `/starred` | Uses `GET /pdf-files/starred?limit=3`. Hidden when nothing is starred |
| R10 | **Tips bar** on Recent: one tip at a time (search in text, move with M or drag, Trash keeps 30 days, `?` for shortcuts), Next tip and Don't show tips | Dismissal is remembered for the user; a tip shown 3 times stops showing |
| R11 | **Analytics events** for the metrics in section 9 | Events fire once per action, carry no file names or text, and are listed in section 9 |

### P2: later (design so these stay possible)

| ID | Requirement |
|---|---|
| R12 | "Lan added 3 notes since you left" on the Continue card: annotations by others since the user's `openedAt` |
| R13 | "Lan is viewing" on Recent cards, from the collaboration socket's presence |
| R14 | Drop a PDF on the guest home and keep it in IndexedDB (`utils/indexedDB.ts`) until sign-up, then upload it |

## 6. Behaviour

### Guest home (`/`, signed out)

| # | Situation | Result |
|---|---|---|
| G1 | Visitor opens `/` | Guest home. Header unchanged (theme, language, Sign in, Sign up) |
| G2 | Clicks a demo tool | Sample page updates; hint line reads the tool's sentence plus "Nothing here is saved." |
| G3 | Pastes a valid share link, Open | Goes to `/file/<id>?shared=<token>`; the viewer applies its usual access rules |
| G4 | Pastes anything else | Inline error "This isn't a DI-PDF file link." under the field; focus stays in the field |
| G5 | Already signed in and opens `/` | Recent, as today |
| G6 | Switches language or theme | The page re-renders in that language or theme, as the header does today |

### Empty Recent (signed in, Recent has no entries)

| # | Situation | Result |
|---|---|---|
| E1 | First sign-in | Checklist (0 of 5), drop zone, sample card (when R7 ships; before that, no sample card and step 2 opens the file picker) |
| E2 | Uploads a file | Step 1 done; Recent now has a file, so the page switches to the returning layout and the checklist stays above the grid until hidden or complete |
| E3 | Opens any file in the viewer | Step 2 done |
| E4 | Creates a folder | Step 3 done |
| E5 | Runs a search (palette or `/search`) | Step 4 done |
| E6 | Shares a file (invite or link) | Step 5 done |
| E7 | All 5 done | Checklist shows "You're all set" for this visit, then never again |
| E8 | Clicks Hide | Checklist hidden for good (stored on the user, R4) |

### Returning Recent

| # | Situation | Result |
|---|---|---|
| R-1 | Has files | Continue card and Starred list (when shipped), then the tips bar, then the existing toolbar and grid |
| R-2 | Last opened file was moved to Trash or lost access | Continue card shows the next most recent file it can open, or hides |
| R-3 | No starred files | Starred list hidden; Continue card takes the full width |

## 7. Data and API

What exists on `develop` and what is new:

| Need | Today | Change |
|---|---|---|
| Recent list, open time | `GET /recent-document`, `POST /recent-document` on open | — |
| Open at a page | Viewer reads `?page=` (`useInitialPage`) | — |
| Starred files | `GET /pdf-files/starred` | — |
| Checklist progress and hidden flag | — | **New** `onboarding` object on the user: `{ steps: { upload, markup, folder, search, share }: ISO date \| null, hiddenAt: ISO date \| null }`. `GET /user/profile` returns it; new `PATCH /user/onboarding` sets `hiddenAt`. Steps are set by the backend when the matching action succeeds (upload, annotation save, folder create, search, share), so they stay true across devices |
| Tips dismissed | — | **New** `tipsHiddenAt` on the same object |
| Last page per file | — | **New** `lastPage` on the Recent entry, written by the viewer on page change (debounced, 2 s) through a new `PATCH /recent-document/:fileId` (`POST /recent-document` keeps recording the open) |
| Sample document | — | **New** seeded on account activation from a bundled PDF; `isSample: true` on the file so storage skips it |
| Notes since last visit (P2) | — | Count of annotations by others with `createdAt > openedAt`, added to the Recent item |

## 8. Edge cases

- **Google sign-up** lands on Recent like email sign-up; the checklist shows the same way.
- **User deletes the sample**: it isn't created again; step 2 then opens the file picker.
- **Shared-only user** (someone who only opens files others shared): Recent isn't empty, so no checklist; tips still
  show.
- **Search is down** (Elasticsearch unavailable): "Try search" still opens the palette, which already falls back to
  names only.
- **Slow network**: checklist and Continue card render skeletons the size of the final blocks, so the grid doesn't
  jump.

## 9. Success metrics

There is no analytics today (R11 adds it). Measured over the 4 weeks after release, compared with the 4 weeks before
where a baseline exists:

| Metric | Event(s) | Target |
|---|---|---|
| Visitor → sign-up | `guest_home_viewed`, `signup_completed` | +30 % relative |
| Demo used | `guest_demo_tool_clicked` | 40 % of guest home views |
| Opened a PDF in the first session | `viewer_opened` within 30 min of `signup_completed` | 60 % of new users |
| Checklist completion | `onboarding_step_done`, `onboarding_hidden` | 35 % finish 3 of 5 in week one |
| Week-one return | Any signed-in visit 2–7 days after sign-up | +20 % relative |
| Resume used | `continue_card_clicked` | 25 % of returning sessions |

## 10. Phasing

| Phase | Scope | Backend |
|---|---|---|
| 1 | R1–R6: guest home, checklist (client-side progress first, from what the API already returns: files, folders), drop zone | None |
| 2 | R7–R11: sample document, Continue card, Starred list, tips, analytics, server-stored checklist | Section 7 rows marked **New** |
| 3 | R12–R14: notes since last visit, live presence on cards, guest upload | Recent item count, socket presence on the Dashboard |

### Phase 1 as built

- **Guest home** (`src/components/GuestHome`) replaces `GuestDashboard` at `/` and on every library route a signed-out visitor opens. The demo is hidden below the `sm` breakpoint, where the 416 px sample page does not fit.
- **Shared-link field** accepts a full link on this site or a bare `/file/<id>` path, keeps only the `shared` token and refuses anything else (`src/utils/sharedLink.ts`).
- **Checklist progress** is read from data the app already has: files owned (step 1), folders (3), recent searches (4) and an owned file whose sharing is not private (5). Step 2 is saved in `localStorage` (`di-pdf:onboarding:<userId>`) when an annotation autosave succeeds. Hide is also saved there, so both are per browser until the server-stored checklist in phase 2.
- Step 2's action opens the latest file and step 5's opens the share dialog for the latest file you own; with no such file, the step has no button. Step 4 opens the search palette, whose open state now lives in `LibraryContext`.
- Someone who already did every step never sees the card; it shows the "all set" line only to someone who finishes the last step while it is on screen.

## 11. Open questions

| Question | Who | Blocking |
|---|---|---|
| Which analytics tool (self-hosted or a service), and is a consent banner needed for it? | Product, legal | Phase 2 |
| Bundle the sample PDF in the backend image, or put it in S3 once and copy it? | Engineering | Phase 2 |
| Should the guest home stay at `/`, or move to its own route so `/` can redirect signed-in users without a flash? | Engineering | No |
| Vietnamese copy review by a native speaker before release | Design | Phase 1 release |
