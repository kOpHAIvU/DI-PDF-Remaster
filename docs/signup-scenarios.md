# Sign-up Scenarios

This document lists every way a user can create a DI-PDF account and every result each step can produce, as the code behaves today. Logging in afterwards, including the activation link that signs the user in, is covered in [login-scenarios.md](./login-scenarios.md).

There are two ways to get an account: the **sign-up form** (an email/password account that has to be activated by email) and **Google OAuth** (created already active on first login, see login B1). This document covers the sign-up form, the verification email and the resend button.

**Source files**

| Area | Files |
|---|---|
| Backend | `di_pdf_backend/src/auth/auth.controller.ts`, `auth.service.ts` (`sendLink`, `resendActivation`), `auth.constants.ts`, `dto/create-auth.dto.ts`, `dto/send-link.dto.ts`, `dto/resend-activation.dto.ts`, `module/user/user.service.ts` (`handleRegister`, `handleActiveAccount`), `mail/email.module.ts`, `mail/email.consumer.ts`, `mail/templates/register.hbs` |
| Frontend | `di_pdf_viewer/src/views/SignUp`, `views/VerifyEmail`, `views/Active`, `utils/pendingActivation.ts`, `utils/email.ts`, `components/ResendActivation`, `constants/auth.ts`, `hooks/useCountdown.ts`, `services/authService.ts`, `utils/validation.ts` |

**Email delivery:** the backend never sends mail from the request. It publishes `send_activation_email` to the RabbitMQ queue `send_email`, and `EmailConsumer` (same process, connected as a microservice in `main.ts`) renders `register.hbs` and sends it through Gmail SMTP (`MAIL_USER` / `MAIL_PASSWORD`). If RabbitMQ is down, registration still succeeds but no email arrives.

**Activation link format:** `${FE_URI}/auth/activate?codeId=<uuid>`. The code is valid for **10 minutes** from the last email (registration or a resend).

---

## Flow

```
SignUp form ─▶ checks in browser ─▶ POST /auth/register ─▶ UserService.handleRegister
      ─▶ inactive user { codeId, codeExpired: +10 min, lastEmailSentAt: now } ─▶ emit send_activation_email
      ─▶ /auth/verify-email "Check your email" page (masked address, Resend) ─▶ user clicks the link ─▶ /auth/activate?codeId=…
      ─▶ POST /auth/verify-code ─▶ account active + signed in (login section C)
```

---

## A. The sign-up form (`views/SignUp`)

Fields: **full name**, **email**, **password**, **confirm password**, and a **terms of service / privacy policy** checkbox.

### Checks in the browser

These run before any request is sent. All errors are shown under their field at once.

| # | Input | Result |
|---|---|---|
| A1 | Terms checkbox not ticked | The submit button is disabled. Pressing Enter does nothing |
| A2 | Full name empty or only spaces | `validation.required` under full name |
| A3 | Email empty | `validation.required` under email |
| A4 | Email isn't shaped like `local@domain.tld` | `validation.invalidEmail` |
| A5 | Password under 8 characters, or missing an uppercase letter, a lowercase letter, a digit or a symbol from `!@#$%^&*(),.?":{}\|<>` | `validation.invalidPassword` |
| A6 | Confirm password differs | `validation.passwordMismatch` |

### Checks on the server (`POST /auth/register`, `@Public`)

| # | Case | Backend reply | What the user sees |
|---|---|---|---|
| A7 | `gmail`, `fullName` or `password` empty (only reachable through the API) | 400 from `CreateAuthDto` | n/a |
| A8 | Email fails the server regex | 401 `Invalid gmail format` | Alert `signUp.failedTitle` / `signUp.failed` above the fields |
| A9 | Email already registered (email **or** Google account) | 400 `Gmail has been used.` | `validation.gmailUsed` under email |
| A10 | Network error or server down | `fetch` throws | Alert `signUp.failedTitle` ("Couldn't create your account") / `signUp.failed` ("Check your connection and try again") above the fields |
| A11 | Success | `{ message: 'Success', data: { gmail } }` (only the address: never the user document, which holds the code). A `DEFAULT` account is created with `isActive: false`, a new `codeId`, `codeExpired` = now + 10 min, `lastEmailSentAt` = now, `usedStorage: 0`. The activation email is queued | The browser stores `{ gmail, sentAt }` in session storage and goes to **`/auth/verify-email`**: "Check your email" with the masked address (`h*****@gmail.com`), **Resend activation email** counting down from 60 s, "Use a different email" and "Back to sign in" |

The server does **not** check password strength. Only the browser does (A5).

---

## B. Resending the verification email

Two endpoints send the activation email again. Both are `@Public`, share the server's 60 s cooldown (`RESEND_COOLDOWN_SECONDS` in `auth.constants.ts`, claimed with one atomic `findOneAndUpdate` on `lastEmailSentAt`, so double clicks or two tabs can't send two emails), keep the **same** `codeId`, and restart `codeExpired` at now + 10 min. The browser copy in `constants/auth.ts` only drives the countdown label (`components/ResendActivation`).

- **`POST /auth/send-link { gmail }`**: the **Resend activation email** button on `/auth/verify-email`. It starts in its 60 s cooldown (sign-up just sent the first email); a 429 syncs it to the server's remaining time.
  Sign-in uses it too: signing in to an unactivated account (right password) shows **Resend activation email**, so someone who left the page or lost the email can get back into the activation flow.
- **`POST /auth/resend-activation { codeId }`**: the expired-link screen on `/auth/activate`. The page never sends on its own, because mail scanners open links.

| # | Case | Backend reply | What the user sees |
|---|---|---|---|
| B1 | Clicked during the countdown | Not possible: the button is disabled and shows `Resend in {{seconds}}s` (`activate.resendIn`) | — |
| B2 | send-link: email isn't registered | 401 `Account does not exist.` | Nothing (only `console.error`) |
| B3 | send-link: Google account | 401 `This is a google login account.` | Nothing (only `console.error`) |
| B4 | send-link: account already active | 400 `Account is already active.` | Nothing (only `console.error`) |
| B5 | resend-activation: unknown code, or account already active | 400 `Invalid or expired activation code.` | The "link isn't valid" screen |
| B6 | Less than 60 s since the last email | **429** `Please wait before requesting another verification link.` with `retryAfter` (seconds) | The countdown restarts from the server's `retryAfter` |
| B7 | Network error or 5xx | `fetch` throws | Destructive alert `activate.resendFailed`, the button stays enabled |
| B8 | Allowed | `{ gmail }`, `lastEmailSentAt` = now, `codeExpired` = now + 10 min, email queued | Activate page: success alert `activate.sent`. Both: the button shows `Resend in {{seconds}}s` for 60 s |

---

## C. Opening the activation link

Covered in detail in [login-scenarios.md](./login-scenarios.md), section C. Current behaviour of `/auth/activate`:

| # | Case | Result |
|---|---|---|
| C1 | Valid, within 10 min | Account activated (the `codeId` is kept), signed in for 30 min, sent to the dashboard with the toast "Your account is activated. Welcome to DI-PDF" |
| C1b | Same link opened again after activating | `{ alreadyActive: true }`, no token: sent to the dashboard with **no toast**. Signed in only if this browser still has the session |
| C2 | Unknown code | 400 → "This activation link isn't valid" with **Sign in** and **Create an account** |
| C3 | Expired code | **410 Gone** with `{ gmail }`; the account is kept → "This activation link has expired", naming the address, with **Resend activation email** (B) |
| C4 | No `codeId` or `token` | The "link isn't valid" screen (no endless spinner) |
| C6 | Network error or 5xx | "We couldn't check your link" with **Try again** |

---

## D. Other ways an account can be created

| # | Route | Result |
|---|---|---|
| D1 | Google OAuth, new email | `GMAIL` account, already active. See login B1 |
| D2 | `POST /user` (`@Public`, `UserController.create`) | Creates a user with just `gmail`, `fullName` and a hashed password. **No activation, no email, no format check.** The schema defaults apply. Not used by the frontend (known issue 4) |

---

## Known issues

| # | Issue | Where | Scenarios |
|---|---|---|---|
| 3 | Sign-up server errors other than `Gmail has been used.` show nothing to the user | `views/SignUp/index.tsx` → `submit` | A8, A10, B2–B4 |
| 4 | `POST /user` is public and creates an account without activation | `module/user/user.controller.ts` | D2 |
| 6 | Password strength is only checked in the browser | `handleRegister` | A5 |
