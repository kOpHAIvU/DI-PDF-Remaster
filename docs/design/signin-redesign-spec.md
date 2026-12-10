# Auth screens design spec (sign in, sign up, password, activation)

Design spec for every authentication screen in `di_pdf_viewer`: what each screen looks like, which components and
tokens it uses, every state, and every string. It is written to be read by people **and by coding agents**: when you
change one of these screens, follow this file, and update it in the same PR if the design changes.

| | |
|---|---|
| **Status** | Implemented (PR #21) on `@vulh/dsys` 0.3.2 |
| **Wireframe** | "DI-PDF Login Flow Wireframe" design canvas (claude.ai artifact `4ZDQjQ2SrMrXD7LdF2VnuW`, owner's account) |
| **Behaviour and edge cases** | [login-scenarios.md](../login-scenarios.md), [signup-scenarios.md](../signup-scenarios.md) |
| **Design rules** | `.claude/skills/ui-ux-design`, `unslop` (polish mode), `web-design-guidelines` |

**Which source wins.** Code is what ships, this spec is the agreed design, the canvas is the sketch it came from.
If code and spec disagree, treat it as a bug in one of them and fix it in the same PR. If the canvas disagrees with
this spec, this spec wins (section 12 lists the known differences).

---

## 1. Quick reference

| Route | View | Shell | Wireframe board(s) |
|---|---|---|---|
| `/auth/signin` | `src/views/SignIn` | `AuthLayout` (split) | Main · Sign in (desktop, laptop, tablet, phone); states 2, 3, 7, 9, 10 |
| `/auth/signup` | `src/views/SignUp` | `AuthLayout` (split) | Sign up reuses the sign-in shell |
| `/auth/verify-email` | `src/views/VerifyEmail` | Full-page message, no split | "Check your email" after sign-up (section 6.2) |
| `/auth/forgot-password` | `src/views/ForgotPassword` | `AuthLayout` (split) | 12 · Forgot password |
| `/auth/reset-password` | `src/views/ResetPassword` | `AuthLayout` (split) | Not drawn; same pattern as Forgot password |
| `/auth/activate` | `src/views/Active` | Full-page message, no split | 6 · Loading, 11 · Link expired or invalid |
| Activation email | `di_pdf_backend/src/mail/templates/register.hbs` | Email | 8 · Registration email |

Routes come from `src/constants/routes.ts` (`ROUTES.AUTH.*`). Shared timing constants (`src/constants/auth.ts`,
mirrored in the backend's `auth.constants.ts`):

| Constant | Value | Used for |
|---|---|---|
| `RESEND_COOLDOWN_SECONDS` | 60 | Resend activation email, resend reset link |
| `ACTIVATION_LINK_MINUTES` | 10 | Activation link lifetime, shown in copy as `{{minutes}}` |
| `RESET_LINK_MINUTES` | 30 | Password reset link lifetime |

## 2. Design principles

These came out of the `unslop` review of the wireframe; keep them when adding or changing auth screens.

1. **One bright element.** The document preview is the only rich, colourful thing on the page. Everything else is
   quiet: dsys neutrals, one indigo accent.
2. **dsys only.** Components from `@vulh/dsys`, colours from semantic tokens, icons from Font Awesome via `<Icon />`.
   No raw hex in app code, no Tailwind palette colours, no inline SVG icons. Exception: the preview's paper is
   `bg-white` / `text-neutral-900` in both themes because it represents a printed page.
3. **Sentence case** everywhere: "Sign in", "Sign up", "Back to sign in". No uppercase tracked labels (the "or"
   divider is lowercase).
4. **Weights 400 to 600.** Page titles are 500; dsys `Heading` defaults to semibold/bold with tight tracking, so auth
   titles override it (`font-medium tracking-normal`).
5. **No trailing period on short strings** (titles, labels, buttons, alert titles). Full sentences in descriptions
   keep their period.
6. **Errors say what to do next**, next to where they apply. Field problems under the field; form-level problems in
   an `Alert` above the fields.
7. **One primary action per screen.** Secondary actions are `outline`; tertiary are `link`.
8. **Loading lives on the button that started it** (`Button loading`), never a full-card overlay.

## 3. Tokens

All values are dsys 0.3.2 (`dsys/styles/tokens.css`). Light and dark are switched by the `.dark` class.

| Role | Tailwind class | Light | Dark |
|---|---|---|---|
| Page background | `bg-background` | `oklch(1 0 0)` | `oklch(0.145 0 0)` |
| Text | `text-foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` |
| Secondary text | `text-muted-foreground` | `oklch(0.556 0 0)` | `oklch(0.708 0 0)` |
| Preview panel, icon tiles | `bg-muted` | `oklch(0.97 0 0)` | `oklch(0.269 0 0)` |
| Cards (comment card) | `bg-card` | `oklch(1 0 0)` | `oklch(0.205 0 0)` |
| Borders, inputs | `border`, `border-input` | `oklch(0.922 0 0)` | `oklch(1 0 0 / 10%)`, inputs `15%` |
| Primary (buttons, links, pin) | `bg-primary`, `text-primary` | `oklch(0.511 0.262 276.966)` (indigo) | `oklch(0.673 0.182 276.935)` |
| Error | `text-destructive`, `Alert variant="destructive"` | `oklch(0.577 0.245 27.325)` | `oklch(0.704 0.191 22.216)` |
| Warning (Google cancelled) | `Alert variant="warning"` | `oklch(0.769 0.188 70.08)` | `oklch(0.828 0.189 84.429)` |
| Success (link sent) | `Alert variant="success"` | `oklch(0.627 0.194 149.214)` | `oklch(0.723 0.219 149.579)` |
| Highlight in the preview | `bg-warning/40` | warning at 40 % | warning at 40 % |
| Second collaborator | `bg-chart-2` | `oklch(0.6 0.118 184.704)` | `oklch(0.696 0.17 162.48)` |
| Radius | `rounded-md` controls, `rounded-lg` alerts and dialogs, `rounded-xl` cards, `rounded-2xl` preview panel | `--radius` = 10 px | same |

## 4. Typography

Font: Montserrat (`next/font`, `--font-sans`). Sizes in px.

| Element | Component | Size / line height | Weight |
|---|---|---|---|
| Page title | `AuthHeading` → `Heading level={1}` | 26 / 32 below `md`, 30 / 36 from `md` | 500 |
| Subtitle | `AuthHeading` → `Text variant="muted"` | 15 | 400 |
| Message title (activation) | `AuthMessage` → `Heading level={1}` | 18 | 500 |
| Brand | `BrandLink` | 18 (`text-lg`) | 600 |
| Labels, links, buttons | dsys `FieldLabel`, `Button` | 14 | 500 |
| Inputs | dsys `InputGroupInput` | 14 from `lg`, 16 below `lg` (stops iOS zoom) | 400 |
| Field errors | `FieldError` | 12 | 400 |
| Alert title / text | `AlertTitle` / `AlertDescription` | 14 | 500 / 400 |
| Counters ("Resend in 42s") | any | inherit, `tabular-nums` | — |

## 5. The split shell (`AuthLayout`)

Used by sign in, sign up, forgot password and reset password (`src/app/auth/(form)/layout.tsx`).
Signed-in users are redirected Home.

**Layout: preview on the left, form column on the right.**

| Width | Columns | Form column padding | Form max width | Preview |
|---|---|---|---|---|
| `xl` ≥ 1280 | `grid-cols-[1fr_600px]` | 40 × 64 (`xl:px-16 xl:py-10`) | 400, left aligned in the column, vertically centred | Full size |
| `lg` 1024–1279 | `grid-cols-[1fr_440px]` | 32 × 40 (`lg:px-10`) | 360 | Scaled to 80 % |
| `md` 768–1023 | one column | 32 × 48 (`md:px-12 md:py-8`) | 400, centred horizontally and vertically | Hidden |
| < 768 | one column | 24 (`p-6`) | full width; the footer line ("Don't have an account?") is pushed to the bottom (`max-md:mt-auto`) | Hidden |

- **Brand row:** `BrandLink` (logo 28 px + "DI-PDF") at the top of the form column at every width. Links Home.
- **Touch sizes below `lg`:** buttons and input groups are 44 px tall (`max-lg:h-11`), input text 16 px
  (`max-lg:text-base`). From `lg` they are the dsys defaults (button `lg` 40 px, input 36 px).
- The page scrolls inside the shell (`h-full overflow-y-auto`) because the app shell sets `overflow: hidden` on `body`.

### 5.1 The preview (`src/components/AuthPreview`)

Decorative "what DI-PDF does" panel. Static: no data, no animation, no links.

- **Container:** `<aside aria-hidden="true" inert>` with `m-4 mr-0 rounded-2xl border bg-muted`, content centred.
  `hidden lg:flex`, so it does not exist below 1024 px. It is first in the DOM but `inert`, so tab order is unchanged.
- **Stack** (416 px wide at `lg`, 460 px from `xl`; from 1440 px shifted left by 144 px so page + comment card stay centred):
  1. File row: `faFilePdf` + "Service agreement Q3.pdf" (`text-sm font-medium`), "Page 2 of 6" right
     (`text-muted-foreground tabular-nums`).
  2. The page: 460 × 560, white paper, `rounded-sm`, soft shadow, text 11.5 / 1.7 near-black. Content: "4. Payment
     terms" with clauses 4.1–4.3, "5. Term and termination" with 5.1–5.2, then four grey text lines.
     At `lg` the 520 × 560 group is scaled to 80 % (`scale-[0.8] origin-top-left`) inside a 416 × 448 box.
  3. Share row: three 32 px `Avatar`s overlapping (`-space-x-1`, `ring-2 ring-background`): VL `bg-primary`,
     GB `bg-chart-2`, AN `bg-muted`; then "Shared with 3 people · Can edit" (`text-sm text-muted-foreground`).
- **Moments on the page:**
  - Highlight on clause 4.2 "Payment is due within 15 days of the invoice date." (`<mark>` with `bg-warning/40`).
  - Comment: a 14 px `bg-primary` pin at the end of the highlight, a 1 px `bg-primary/50` connector, and a 240 px
    comment card (`rounded-xl border bg-card p-3 shadow`): 24 px avatar "VL", "Vu Le", "2 min" muted, text
    "Can we move this to 30 days?". Below 1440 px the card overlaps the page's right edge, under the highlight;
    from 1440 px it sits beside the page with a horizontal connector.
  - Cursor: `faArrowPointer` in `text-chart-2` with a "Gia Bao" label (`bg-chart-2 text-white`, 10 px) on clause 5.1.
- Sample content lives in `AuthPreview/constants.ts`; only the file name, page counter, comment and share line are
  translated (`authPreview.*`). None of it is real data.

## 6. Screens

Every form screen is: `AuthHeading` → (Google button → "or" divider, sign in / sign up only) → alerts → fields →
primary button → footer link. Vertical gap 20 px (`gap-5`).

### 6.1 Sign in (`/auth/signin`)

**Content, top to bottom**

1. `AuthHeading`: "Sign in" / "Pick up where your team left off" (`common.signIn`, `signIn.subtitle`).
2. `GoogleAuthButton`: outline, large, Google logo + "Continue with Google". Disabled while submitting.
3. `OrDivider`: "or", lowercase, on `bg-background`.
4. Alerts (at most one; see states).
5. Email: `FormField id="email"`, `type="email"`, `inputmode="email"`, `autocomplete="email"`, no spellcheck or
   auto-capitalise, placeholder "name@example.com".
6. Password: `FormField id="password" isPassword`, `autocomplete="current-password"`, placeholder "Enter your
   password", show/hide toggle. The label row has a "Forgot password?" link on the right (`labelAction`) to
   `/auth/forgot-password`.
7. Submit: `Button size="lg"` "Sign in", `mt-1`.
8. Footer: "Don't have an account?" + link button "Sign up".

**States**

| State | Trigger | What shows | Copy keys |
|---|---|---|---|
| Default | — | As above | — |
| Email empty / invalid | Submit | Field error under email, field turns destructive | `validation.required`, `validation.invalidEmail` |
| Password empty | Submit | Field error under password. **No strength rule at sign-in** | `validation.passwordRequired` |
| Submitting | Request in flight | Submit button `loading` with "Signing in…"; Google button disabled; fields stay visible | `signIn.submitting` |
| Wrong email or password | 401 `Email or password is incorrect.` from `/auth/login` (same reply for an unknown email) | Destructive alert, title + text + "reset your password" link | `signIn.invalidCredentialsTitle`, `signIn.invalidCredentials`, `signIn.resetPasswordLink` |
| Network / server down | `fetch` throws | Destructive alert | `signIn.networkErrorTitle`, `signIn.networkError` |
| Account not activated | 401 "Account isn't active yet." (only after the right password) | Warning alert above the fields, then `ResendActivation` (`variant="outline"`): "Resend activation email" sends `POST /auth/send-link { gmail }` with the typed email, then "New link sent. Check your inbox." and "Resend in {{seconds}}s" for 60 s (a 429 syncs to the server). The user's way back into the activation flow from inside the app | `signIn.inactiveTitle`, `signIn.inactive`, `activate.resend`, `activate.resendIn`, `activate.sent` |
| Email belongs to a Google account | 401 "This is a google login account." | Destructive alert, no title | `signIn.googleAccountError` |
| Email uses a password (Google tried) | `?error=default-account` (backend: `This account has a password.`) | Destructive alert, no title | `signIn.defaultAccountError` |
| Google cancelled or failed | `?error=google-failed` | **Warning** alert, title + text | `signIn.googleFailedTitle`, `signIn.googleFailed` |
| Success | 200 | Token saved, go Home | — |

### 6.2 Sign up (`/auth/signup`) and "Check your email" (`/auth/verify-email`)

**Form, top to bottom:** heading → Google button → "or" → Full name → Email → Password (sign-up strength rule
applies here) → Confirm password → terms checkbox ("I accept all **Terms of Service** and **Privacy Policy**",
`Field orientation="horizontal"`) → "Create account" (`Button size="lg"`, disabled until the box is ticked) →
footer "Already have an account? Sign in". Copy keys: `signUp.fullName`, `signUp.confirmPassword` ("Confirm
password"), `signUp.createAccount`.

| State | Trigger | What shows | Copy keys |
|---|---|---|---|
| Field errors | Submit | Under each field at once | `validation.required`, `validation.invalidEmail`, `validation.invalidPassword`, `validation.passwordMismatch` |
| Email taken | 400 `Gmail has been used.` | Field error under email | `validation.gmailUsed` |
| Submitting | Request in flight | "Create account" `loading`; Google button disabled | — |
| Request failed | Network, 5xx or any other server error | Destructive alert above the fields, title + text | `signUp.failedTitle`, `signUp.failed` |
| Success | 200 `{ gmail }` | Save `{ gmail, sentAt }` in session storage (`utils/pendingActivation.ts`) and go to `/auth/verify-email` | — |

**"Check your email" page** (`src/views/VerifyEmail`, `src/app/auth/verify-email`): a full-page `AuthMessage`
like `/auth/activate`, not a dialog.

- Icon `faEnvelope`; title "Check your email"; description "We sent an activation link to {{email}}. It works for
  {{minutes}} minutes." (`verifyEmail.title`, `verifyEmail.description`).
- **The address is masked**: first letter, five stars, then the domain (`maskEmail` in `utils/email.ts`:
  `hoangle293vu@gmail.com` → `h*****@gmail.com`). Five stars whatever the length, so the mask doesn't reveal it.
- Actions: `ResendActivation` (primary "Resend activation email"; it **starts in its 60 s cooldown** because sign-up
  just sent the first email, then `POST /auth/send-link` with the full address from session storage, a 429 syncs
  the countdown), link "Use a different email" (`verifyEmail.wrongEmail`, to sign up), link "Back to sign in".
- Opened with nothing in session storage (another tab, a bookmark): redirect to sign up.
- The full address only lives in session storage, never in the URL, so it stays out of history and logs but
  survives a reload.

### 6.3 Forgot password (`/auth/forgot-password`)

1. Heading: "Reset your password" / "Enter the email you signed up with. We'll send you a link to set a new password."
2. After sending: success alert (`Alert variant="success" role="status"`) "Check your inbox" / "If an account uses
   this email, a reset link is on its way. It works for {{minutes}} minutes." The wording never confirms whether an
   account exists.
3. Email field.
4. Primary button "Send reset link"; after sending it reads "Resend in {{seconds}}s" (`tabular-nums`, disabled) for
   60 s.
5. Link button "Back to sign in", centred.
6. Failure: destructive alert "Could not send the link. Please try again."

Reached from the "Forgot password?" link on sign in and from the wrong-credentials alert.

### 6.4 Reset password (`/auth/reset-password?token=…`)

Heading "Choose a new password" → New password → Confirm new password (sign-up strength rule) → "Reset password"
(`Button size="lg"`, `loading` while sending).

- Success: toast "Password changed. Sign in with your new password." and go to sign in.
- Invalid or expired token: the form is replaced by `AuthHeading` "This link doesn't work" / "Reset links work once
  and expire after 30 minutes. Request a new one." and a primary "Request a new link" (to forgot password).
- Other failure: toast "Could not reset the password. Please try again."

### 6.5 Activation (`/auth/activate`)

Not in the split shell: a centred message (`AuthMessage` = dsys `Empty` with a 40 px muted icon tile, an 18 px
title, a muted description and actions underneath).

| State | When | Title / description keys | Actions |
|---|---|---|---|
| Loading | Checking `codeId` or saving `token` | Spinner + "Loading" | — |
| Activated | First click on a valid code | — | Token saved, toast "Your account is activated. Welcome to DI-PDF" (`activate.success`), go Home (dashboard) |
| Already active | The same link opened again after activating | — | Go Home with **no toast and no new token**: the link never works as a login link. Signed in if this browser still has the session, otherwise the dashboard as a guest |
| Google | `?token=…` from the Google redirect | — | Token saved, go Home |
| Expired | Code expired (the account is kept) | `activate.expiredTitle`, `activate.expiredDescription` with the masked address (`…NoEmail` if unknown) | `ResendActivation`: primary "Resend activation email" → "Resend in {{seconds}}s"; success "New link sent. Check your inbox."; "Back to sign in" link |
| Invalid / already used | Unknown code | `activate.invalidTitle`, `activate.invalidDescription` | Primary "Sign in", link "Create an account" |
| Missing parameters | No `codeId` or `token` | `activate.invalidTitle` | Same as invalid (never an endless spinner) |
| Network failure | Request failed (5xx or no response) | `activate.failedTitle`, `activate.failedDescription` | Primary "Try again" (reload), link "Back to sign in" |

### 6.6 Activation email (`register.hbs`)

Dark email (colours are the dsys dark tokens converted to hex, because email clients don't support `oklch`).
Logo + "DI-PDF" / "Document Interface"; card with title "Activate your DI-PDF account" (22 px, 600), "Hello
**{{name}}**,", one paragraph, primary button "Activate account" (`#7c86ff` on `#0a0a0a` text), an accent note "This
link expires in 10 minutes". No resend line: an expired link opens `/auth/activate`, whose expired screen resends.
Footer: "If you did not register for a DI-PDF account, you can ignore this email."

## 7. Copy

All strings live in `public/i18n/translation-{en,vi}.json`; never hard-code user-visible text. Namespaces used by
these screens: `common`, `placeholder`, `validation`, `signIn`, `signUp`, `authPreview`, `verifyEmail`,
`forgotPassword`, `resetPassword`, `activate`. Section 6 names the key for every string.

Writing rules for new strings: sentence case; say what happened and what to do next; no exclamation marks; no
trailing period on titles, labels and buttons; durations and counters come from the constants in section 1, never
typed into the string. Vietnamese strings run about 20 % longer: check that buttons and alerts still fit.

## 8. Accessibility

- One `h1` per screen (the page or message title). The preview is `aria-hidden` and `inert`.
- Every input has a visible label (`FormField`), `aria-invalid` and `aria-describedby` pointing at its error.
- Alerts use `role="alert"` (errors) or `role="status"` (success, countdowns).
- Tab order on sign in: brand link → Google → email → Forgot password → password → show password → Sign in → Sign up.
- Focus rings are the dsys default (`focus-visible:ring-[3px] ring-ring/50`); never remove them.
- Touch targets ≥ 44 px below `lg`.
- Contrast: dsys token pairs pass 4.5 : 1 in both themes. The `bg-warning/40` highlight is on white paper with
  near-black text in both themes.

## 9. Motion

None beyond dsys defaults: button spinner, toast. The preview is static. Counters update once a second
with no animation. Respect `prefers-reduced-motion` in anything new.

## 10. Acceptance criteria

- [ ] 1440 × 900: preview left, form column 600 px right; page, comment card beside the page, cursor and share row
      all visible, nothing clipped.
- [ ] 1024 × 768: split remains, preview at 80 %, comment card overlaps the page edge.
- [ ] 768 and 390 wide: no preview; form centred (tablet) or full width with the footer at the bottom (phone);
      controls 44 px tall; inputs 16 px text.
- [ ] No horizontal scroll from 320 px up.
- [ ] Every state in section 6 is reachable and matches its copy, in light and dark, in English and Vietnamese.
- [ ] Keyboard-only: sign in, sign up, "Check your email", forgot password and resend all work; the preview never
      takes focus.
- [ ] Signed-in users opening any `(form)` route are redirected Home.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.

## 11. Backend contract

What the screens above rely on from `di_pdf_backend` (all done in PR #21):

- **One generic 401** (`INVALID_CREDENTIALS_MESSAGE`, "Email or password is incorrect.") for an unknown email and a
  wrong password, and "not active yet" only after the right password, so `/auth/login` never reveals whether an
  account exists.
- **Google redirects:** `UnauthorizedRedirectFilter` sends `?error=default-account` only when the email has a
  password account (`PASSWORD_ACCOUNT_MESSAGE`, kept by `GoogleAuthGuard.handleRequest`), and `?error=google-failed`
  for a cancel or any other failure.
- **Activation:** `POST /auth/verify-code` answers `{ access_token }` the first time and `{ alreadyActive: true }`
  (no token) when the account is already active; the `codeId` is kept after activation so a second click is
  recognised. An expired link answers 410 with the account's `gmail` and keeps the account;
  `POST /auth/resend-activation { codeId }` and `POST /auth/send-link { gmail }` share the 60 s cooldown (429 +
  `retryAfter`).

## 12. Canvas

The canvas is built from **real `@vulh/dsys` 0.3.2 components** (a browser build of the dsys source with the Font
Awesome icons, on the canvas's own React), so component visuals match the app. Its screens reuse three canvas
components: `SignInForm` (one `state` per sign-in state), `SignUpForm` and `AuthPreview`. Every screen has a light /
dark Theme tweak, and the prototype links, countdowns and toast work in Play.

| Canvas screen | Spec |
|---|---|
| Main · Sign in: desktop 1440, laptop 1024, tablet 768, phone 390 | Section 5 (shell, breakpoints, preview) and 6.1 |
| Main · Sign up (desktop) | Section 6.2 |
| 1 default, 2 field errors, 3 submitting | Section 6.1 |
| 4 Home (also: activation link opened again, no toast) | Section 6.5, "Already active" |
| 5 Google consent (external placeholder) | Not designed here |
| 6 `/auth/activate` loading | Section 6.5 |
| 7 `?error=default-account`, 10 `?error=google-failed` | Section 6.1 |
| 8 Activation email | Section 6.6 (hand-written: email clients can't run components) |
| 9 Wrong credentials / network | Section 6.1 |
| 11 Activation expired, invalid, failed | Section 6.5 |
| 12 Forgot password | Section 6.3 |
| 13 Check your email (`/auth/verify-email`, masked address) | Section 6.2 |
| 14 Dashboard after the first activation (success toast) | Section 6.5, "Activated" |
| 15 Sign in, account not activated (resend) | Section 6.1, "Account not activated" |
| E · Future: options B and C | Section 13 |

Known differences, where this spec and the code win:

- The state screens (1–3, 7, 9–12, 15) show the form column on its own; in the app it sits in the split shell.
- No reset-password screen (section 6.4).
- The preview's contract text and the sample names are illustration only.

## 13. Future consideration (not planned)

Kept on the canvas in section E:

- **Option B:** centred card with three product facts underneath. Cheaper, but leaves wide screens empty.
- **Option C:** "Sign in / Sign up" tabs (dsys `Tabs`) in one card. Could be added later at the top of the form column.
