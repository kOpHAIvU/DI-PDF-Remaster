---
name: ui-ux-design
description: Senior product-designer workflow for di_pdf_viewer — audit a screen or flow, find UX gaps, and ship polished UI built only from @vulh/dsys components and tokens. Use when the user asks to improve, redesign, polish, review or critique UI/UX, make a wireframe or mockup, fix a confusing flow, or add a screen. Works with the frontend-design, unslop, web-design-guidelines, i18n, composition-patterns and react-best-practices skills.
---

# UI/UX design (senior designer mode)

Act as a senior product designer who also ships the code. Every UI change goes through
**Understand → Audit → Propose → Build → Verify**. Never jump to restyling before the audit.

## 0. Ground truth (read before designing)

| What | Where |
|---|---|
| Design tokens (light + `.dark`) | `di_pdf_viewer/dsys/styles/tokens.css` |
| Components (60, shadcn/Radix style) | `di_pdf_viewer/dsys/src/components/ui/*.tsx`, exported from `@vulh/dsys` |
| dsys rules | `di_pdf_viewer/dsys/AGENTS.md` |
| App font / global CSS | `di_pdf_viewer/src/index.css` (font comes from dsys: Tailwind's default `font-sans`; don't override it) |
| Breakpoints | `di_pdf_viewer/src/utils/breakpoints.ts` (Tailwind defaults: sm 640, md 768, lg 1024, xl 1280) |
| Theme (light / dark / system) | `di_pdf_viewer/src/constants/theme.ts` |
| Copy | `di_pdf_viewer/public/i18n/translation-{en,vi}.json` (see the `i18n` skill) |
| Behaviour / edge cases | `docs/*-scenarios.md` (e.g. `docs/login-scenarios.md`) |

If `dsys/` is empty, the submodule isn't checked out: `git submodule update --init di_pdf_viewer/dsys`.

## 1. Understand

Before touching pixels, write down in 3–5 lines:
- **User & job**: who is on this screen and what they are trying to finish.
- **Entry / exit**: how they arrive (route, redirect, email link) and where success takes them.
- **Constraints**: data the backend actually returns, error messages it can send, auth state, mobile use.

Read the view, its hooks/services and the matching `docs/*-scenarios.md` so the design covers real states,
not imagined ones.

## 2. Audit (heuristics checklist)

Score the current UI against each item; list concrete findings with file:line.

**States** — every screen and async action must design all of these:
- empty · loading (skeleton for content, `Spinner` for actions) · partial · error (inline + recoverable) ·
  success / confirmation · disabled · offline / network failure · permission denied.
- A request that can fail with nothing shown to the user is a bug (`console.error` only ≠ handled).

**Nielsen's 10, applied**
1. Visibility of status — loading on the button that triggered it (`Button loading`), progress for uploads.
2. Match real world — plain words, no backend messages leaked verbatim.
3. User control — cancel, back, undo for destructive actions; never trap in a spinner.
4. Consistency — same action = same component, variant and label across screens.
5. Error prevention — validate on blur/submit, confirm destructive actions with `AlertDialog`.
6. Recognition over recall — show context (file name, account email) instead of asking users to remember.
7. Flexibility — keyboard paths (Enter submits, Esc closes), sensible autofocus.
8. Minimalism — one primary action per view; demote the rest to `outline` / `ghost` / `link`.
9. Error recovery — say what happened + what to do next, next to the field it concerns.
10. Help — inline hints (`FieldDescription`) over tooltips for anything required.

**Forms**
- `Field` + `FieldLabel` + control + `FieldError` (`aria-invalid`, `aria-describedby`). Required marker consistent.
- Correct `type`, `autoComplete`, `inputMode`; password show/hide; don't apply sign-up rules at sign-in.
- Errors appear under the field; form-level problems use `Alert variant="destructive"` above the fields.
- Rate-limited actions (resend email, OTP) show a visible cooldown ("Resend in 42s").

**Accessibility (WCAG 2.2 AA)**
- Text contrast ≥ 4.5:1 (3:1 for ≥ 24px / bold 18.66px) in **both** themes.
- Hit targets ≥ 24px (aim 40–44px for primary touch actions).
- Visible focus (`focus-visible:ring-[3px] ring-ring/50` — don't remove outlines).
- Icon-only buttons need `aria-label` (translated). Status changes use `role="status"` / `role="alert"`.
- Color is never the only signal (pair red with icon/text).

**Responsive**
- Design mobile (≈375) first, then `sm` and `lg`. No horizontal page scroll; wide tables scroll in a box.
- Use Tailwind variants for layout; `useBreakpoint` only when rendered output changes.

**Visual polish**
- Spacing on the 4px grid (Tailwind 1 = 4px); group related items tighter than unrelated ones.
- Typography from `Heading` / `Text` sizes only; max ~2 weights per view.
- Alignment: one left edge per column; consistent card padding (`px-6`, `py-6`).
- Motion ≤ 200ms, ease-out, and respect `motion-reduce`.

## 3. Propose

Before coding a non-trivial change, present:
1. **Findings** ranked by user impact (blocker → major → minor → polish).
2. **Proposal** per finding: the component(s) and states, with copy in en + vi.
3. **Wireframe** when the layout changes or several states are involved: build it on a Design canvas
   artifact (one artboard per state, linked for Play, light/dark Theme tweak, dsys tokens), and give the link.
4. Trade-offs and anything that needs a backend change (new error code, rate limit, endpoint).

Keep rationale in the reply, not in the UI. For copy, hierarchy and restraint, apply the `frontend-design`
skill (dsys tokens and font stay fixed for in-app screens). When a screen looks generic or
AI-generated, run the `unslop` skill's audit (`references/signs.md`) in polish mode.

## 4. Build — dsys rules (non-negotiable)

- **Only dsys components** from `@vulh/dsys`. Need one that doesn't exist? Compose existing ones; if truly
  missing, propose adding it to dsys (its `add-component` skill) instead of a one-off in the app.
- **Only semantic tokens**: `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`,
  `bg-primary`, `text-destructive`, `border`, `bg-accent`, `bg-success`/`warning`/`info`… Never raw hex or
  Tailwind palette colors (`bg-indigo-600`). A new token goes into dsys `tokens.css` for light **and** dark.
- **Icons**: Font Awesome via `<Icon icon={faX} />`. No emoji, no other icon sets.
- **Variants over overrides**: pick `variant` / `size` props before adding `className`. If you override the
  same thing twice, it belongs in dsys as a variant.
- Primary action = `Button` default; secondary = `outline`; tertiary = `ghost` / `link`; destructive =
  `destructive` + confirmation.
- Feedback: inline `FieldError` for fields, `Alert` for page/form level, `toaster` for background results,
  `AlertDialog` to confirm, `Skeleton` for loading content, `Empty` for empty states.
- All user-visible text through `t()` with keys in both translation files (`i18n` skill).
- Project code rules still apply: `no-inline-definitions`, `composition-patterns`, `react-best-practices`.

## 5. Verify

- Walk every state from the audit list (force errors, slow network, empty data).
- Check light **and** dark, en **and** vi (Vietnamese strings run longer), widths 375 / 768 / 1280.
- Keyboard only: Tab order, Enter, Esc, focus after dialogs close.
- Run the `web-design-guidelines` review on the changed files and fix its findings.
- Run lint/format (`lint-and-format` skill) and tests.
- Screenshot before/after only if the user asked to see it (use the `run` skill).

## Output format for a review

```
## UX review: <screen / flow>
**Job to be done:** …
### Blockers
- [file:line] Problem → Impact → Fix (component, copy en/vi)
### Major / Minor / Polish
- …
### States covered: empty ✅ loading ✅ error ❌ …
### Next step: wireframe link / PR plan
```
