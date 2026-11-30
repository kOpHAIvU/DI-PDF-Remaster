# Sign-up Scenarios

This document lists every way a user can create a DI-PDF account and every result each step can produce, as the code behaves today. Logging in afterwards, including the activation link that signs the user in, is covered in [login-scenarios.md](./login-scenarios.md).

There are two ways to get an account: the **sign-up form** (an email/password account that has to be activated by email) and **Google OAuth** (created already active on first login, see login B1). This document covers the sign-up form, the verification email and the resend button.

**Source files**

| Area | Files |
|---|---|
| Backend | `di_pdf_backend/src/auth/auth.controller.ts`, `auth.service.ts` (`sendLink`), `auth.constants.ts`, `dto/create-auth.dto.ts`, `module/user/user.service.ts` (`handleRegister`, `handleActiveAccount`), `mail/email.module.ts`, `mail/email.consumer.ts`, `mail/templates/register.hbs` |
| Frontend | `di_pdf_viewer/src/views/SignUp`, `views/Active`, `constants/auth.ts`, `hooks/useCountdown.ts`, `services/authService.ts`, `utils/validation.ts` |

**Email delivery:** the backend never sends mail from the request. It publishes `send_activation_email` to the RabbitMQ queue `send_email`, and `EmailConsumer` (same process, connected as a microservice in `main.ts`) renders `register.hbs` and sends it through Gmail SMTP (`MAIL_USER` / `MAIL_PASSWORD`). If RabbitMQ is down, registration still succeeds but no email arrives.

**Activation link format:** `${FE_URI}/auth/activate?codeId=<uuid>`. The code is valid for **10 minutes** from registration.

---

## Flow

```
SignUp form ─▶ checks in browser ─▶ POST /auth/register ─▶ UserService.handleRegister
      ─▶ inactive user { codeId, codeExpired: +10 min, lastEmailSentAt: now } ─▶ emit send_activation_email
      ─▶ "Verify your email" dialog (resend locked 60 s) ─▶ user clicks the link ─▶ /auth/activate?codeId=…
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
| A8 | Email fails the server regex | 401 `Invalid gmail format` | **Nothing.** Only `console.error` |
| A9 | Email already registered (email **or** Google account) | 400 `Gmail has been used.` | `validation.gmailUsed` under email |
| A10 | Network error or server down | `fetch` throws | **Nothing.** Only `console.error` |
| A11 | Success | `{ message: 'Success' }`. A `DEFAULT` account is created with `isActive: false`, a new `codeId`, `codeExpired` = now + 10 min, `lastEmailSentAt` = now, `usedStorage: 0`. The activation email is queued | The **Verify your email** dialog opens with the address, and the resend button counts down from 60 s |

The server does **not** check password strength. Only the browser does (A5).

---

## B. Resending the verification email (`POST /auth/send-link`)

The dialog's **Resend link** button re-sends the same form payload (`fullName`, `gmail`, `password`) to `/auth/send-link`. Only `gmail` is used, but the DTO requires all three.

The 60 s cooldown is enforced on the **server** (`RESEND_COOLDOWN_SECONDS` in `auth.constants.ts`). The browser copy in `constants/auth.ts` only drives the countdown label. The slot is claimed with one atomic `findOneAndUpdate` on `lastEmailSentAt`, so double clicks or two tabs can't send two emails.

| # | Case | Backend reply | What the user sees |
|---|---|---|---|
| B1 | Clicked during the countdown | Not possible: the button is disabled and shows `signUp.resendLinkIn` (`Resend in {{seconds}}s`) | — |
| B2 | Email isn't registered | 401 `Account does not exist.` | Nothing. Only `console.error` |
| B3 | Account is a Google account | 401 `This is a google login account.` | Nothing. Only `console.error` |
| B4 | The 10-minute code has expired | 401 `The code has expired.` | Nothing. Only `console.error` (see known issue 1) |
| B5 | Less than 60 s since the last email (page reloaded, another tab, direct API call) | **429** `Please wait before requesting another verification link.` with `retryAfter` (seconds) | The countdown restarts from the server's `retryAfter`, so the label matches the real wait |
| B6 | Allowed | `{ message: 'Success' }`, `lastEmailSentAt` = now, email queued with the **same** `codeId` | The countdown restarts at 60 s |

Resending does **not** extend `codeExpired`. Every email carries the code created at registration.

---

## C. Opening the activation link

Covered in detail in [login-scenarios.md](./login-scenarios.md), section C. In short:

| # | Case | Result |
|---|---|---|
| C1 | Valid, within 10 min | Account activated, signed in for 30 min, sent Home |
| C2 | Unknown or already used code | Sent to Sign Up with no message |
| C3 | Expired code | **The account is deleted**, then sent to Sign Up. The email can now be registered again |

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
| 1 | Once the 10-minute code expires, resend is refused and registering again says `Gmail has been used.`. The user is stuck until they open the expired link (which deletes the account) | `auth.service.ts` → `sendLink`, `user.service.ts` → `handleRegister` | B4, A9, C3 |
| 2 | Resend never issues a new code or extends the expiry, so after 10 minutes resending is pointless | `sendLink` | B6 |
| 3 | Server errors other than `Gmail has been used.` and 429 show nothing to the user | `views/SignUp/index.tsx` → `submit` | A8, A10, B2–B4 |
| 4 | `POST /user` is public and creates an account without activation | `module/user/user.controller.ts` | D2 |
| 5 | Resend for an account that is already active passes every check and sends an email with `codeId=null` | `sendLink` (doesn't check `isActive`) | — |
| 6 | Password strength is only checked in the browser | `handleRegister` | A5 |
