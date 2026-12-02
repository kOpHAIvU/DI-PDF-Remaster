# Login Scenarios

This document lists every way a user can log in to DI-PDF and every result each one can produce, as the code behaves today.

There are three ways in: **email and password**, **Google OAuth**, and the **email activation link**. Session and route behaviour after login is covered in section D, and forgot / reset / change password in section E. Creating an account (the sign-up form, the activation email and its resend cooldown) is covered in [signup-scenarios.md](./signup-scenarios.md).

**Source files**

| Area | Files |
|---|---|
| Backend | `di_pdf_backend/src/auth/auth.controller.ts`, `auth.service.ts`, `passport/*`, `di_pdf_backend/src/module/user/user.service.ts` (`handleActiveAccount`) |
| Frontend | `di_pdf_viewer/src/views/SignIn`, `views/Active`, `layout/AuthLayout`, `contexts/AuthContext.tsx`, `services/authService.ts`, `utils/authToken.ts`, `utils/validation.ts` |

**Token storage:** the frontend keeps the JWT in the `DITokens` cookie (`utils/authToken.ts`) and sends it as `Authorization: Bearer <token>`. How long the JWT itself lasts is set by `JWT_ACCESS_TOKEN_EXPIRED`.

---

## A. Email and password (`POST /auth/login`)

```
SignIn form ─▶ check in browser ─▶ POST /auth/login ─▶ AuthService.login ─▶ { access_token }
                                                                              │
                                     setToken(token, 10 days) ◀───────────────┘ ─▶ Home
```

### Checks in the browser (`utils/validation.ts`)

These run before any request is sent.

| # | Input | Result |
|---|---|---|
| A1 | Email is empty | `validation.required` under the email field |
| A2 | Email isn't shaped like `local@domain.tld` | `validation.invalidEmail` under the email field |
| A3 | Password is empty | `validation.passwordRequired`, and no request is sent. Sign-in has **no strength rule** (that belongs to sign-up) |

### Checks on the server (`AuthService.login`, run in this order)

| # | Case | Backend reply | What the user sees |
|---|---|---|---|
| A4 | Email isn't registered | 401 `Email or password is incorrect.` (the same reply as A7, so the answer never reveals whether an account exists) | Alert `signIn.invalidCredentialsTitle` / `signIn.invalidCredentials` with a "reset your password" link |
| A5 | The account was created with Google (`accountType === 'GMAIL'`) | 401 `This is a google login account.` | Alert `signIn.googleAccountError` ("continue with Google") |
| A7 | Wrong password | 401 `Email or password is incorrect.` | Same alert as A4 |
| A6 | Right password, but the account isn't activated (`isActive === false`). Checked **after** the password, so only someone who knows it learns this | 401 `Account isn't active yet.` | Warning alert "This account isn't activated yet" with an outline **Resend activation email** button (`POST /auth/send-link` with the typed email, then a 60 s countdown). The resend can't leak anything: only someone who knows the password gets here |
| A8 | `gmail` or `password` empty (only reachable by calling the API directly) | 400 from `LoginDto` validation | n/a |
| A9 | Network error or server down | The `fetch` call throws (or a 5xx) | Alert `signIn.networkErrorTitle` / `signIn.networkError` |
| A10 | Success | `{ message: 'Success', data: { access_token } }` | Token saved for **10 days**, then sent to Home |

---

## B. Google OAuth (`GET /auth/google/callback`)

```
"Continue with Google" ─▶ /auth/google/callback (no code yet) ─▶ Google consent screen
        ─▶ /auth/google/callback?code=… ─▶ GoogleStrategy.validate ─▶ AuthService.validateGoogleUser
        ─▶ redirect FE /auth/activate?token=<jwt> ─▶ Active page ─▶ setToken(token, 30 min) ─▶ Home
```

The button in `components/AuthForm` links straight to `/auth/google/callback`, not to `/auth/google/login`. With no `code` in the URL, `GoogleAuthGuard` starts the Google redirect itself.

| # | Case | Result |
|---|---|---|
| B1 | Email is new | A `GMAIL` account is created, already active, with `usedStorage: 0`. The browser goes to `/auth/activate?token=…`, the token is saved for **30 minutes**, then Home |
| B2 | Email already belongs to a Google account | Same as B1, but no account is created |
| B3 | Email belongs to an email/password account | `validateGoogleUser` throws `This account has a password.`, the strategy passes it to `done(null, false, { message })`, `GoogleAuthGuard` turns it into a 401 with that message, and `UnauthorizedRedirectFilter` sends the browser to `/auth/signin?error=default-account`. Alert `signIn.defaultAccountError` ("sign in with email and password") |
| B4 | User cancels on Google's consent screen | Passport fails with another message, so the filter sends the browser to `?error=google-failed`. Warning alert `signIn.googleFailedTitle` / `signIn.googleFailed` ("try again, or use your email and password") |
| B5 | Google returns an error, or the OAuth config is wrong or missing | Same as B4 (`?error=google-failed`) |

---

## C. Activation link (`/auth/activate?codeId=…` → `POST /auth/verify-code`)

The registration email links here. A successful activation also signs the user in.

| # | Case | Result |
|---|---|---|
| C1 | Valid code that hasn't expired | `isActive` is set to true and `codeExpired` cleared (`codeId` is kept), a token is returned and saved for **30 minutes**, then the dashboard with the toast "Your account is activated. Welcome to DI-PDF" |
| C1b | The same link opened again after activating | `{ alreadyActive: true }` and no token, so an old email never signs anyone in; the dashboard, no toast |
| C2 | Code doesn't exist | 400 `Invalid or expired activation code.` "This activation link isn't valid" screen with **Sign in** and **Create an account** |
| C3 | Code expired | The account is **kept**; 410 `Activation code has expired.` with the account's `gmail`. "This activation link has expired" screen with **Resend activation email** (60 s cooldown) |
| C4 | `/auth/activate` opened with neither `token` nor `codeId` | Same screen as C2 (no endless spinner) |
| C5 | Network failure or 5xx | "We couldn't check your link" screen with **Try again** |

Every screen and its copy: [design/signin-redesign-spec.md](./design/signin-redesign-spec.md) section 6.5.

---

## D. Session and route behaviour

| # | Case | Result |
|---|---|---|
| D1 | A signed-in user opens `/auth/signin` or `/auth/signup` | `AuthLayout` sends them Home |
| D2 | Token is expired or invalid when `AuthProvider` loads the profile | `getProfile` fails with an `ApiError`, `removeToken()` runs, and the user becomes a guest |
| D3 | Network error while the profile loads | The token is kept |
| D4 | Login or logout in another tab | Picked up the next time this window gets focus (`subscribeToken`) |
| D5 | The cookie (10 days or 30 minutes) and the JWT (`JWT_ACCESS_TOKEN_EXPIRED`) expire at different times | Whichever expires first ends the session; when the JWT expires first, D2 handles it |
| D6 | Logout | `removeToken()` and `clearCache()` |
| D7 | Guest opens Home or a file page | Allowed. Every route is public and `privateRouteDefinitions` is empty |
| D8 | Public backend route called with a bad or missing token | `JwtAuthGuard` lets the request through with `req.user` undefined |

---

## E. Passwords: forgot, reset and change

Only email/password accounts have a password. Google accounts are refused (change) or silently skipped (forgot).
The strength rule is the same everywhere: 8+ characters with an uppercase letter, a lowercase letter, a digit and a
symbol. The server checks it too (`STRONG_PASSWORD_PATTERN` in `auth.constants.ts`), so it can't be skipped by
calling the API.

**Source files:** `di_pdf_backend/src/auth/auth.service.ts` (`forgotPassword`, `resetPassword`, `changePassword`),
`auth/dto/{forgot,reset,change}-password.dto.ts`, `mail/templates/reset-password.hbs`,
`di_pdf_viewer/src/views/ForgotPassword`, `views/ResetPassword`, `components/ChangePasswordDialog`.

### Forgot password (`/auth/forgot-password` → `POST /auth/forgot-password { gmail }`, `@Public`)

Reached from **Forgot password?** under the sign-in password field.

| # | Case | Result |
|---|---|---|
| E1 | Email empty or malformed | Browser: `validation.required` / `validation.invalidEmail`. Server: 400 from `ForgotPasswordDto` (`@IsEmail`) |
| E2 | Active email/password account, no reset email in the last 60 s | A random 32-byte token is created. Only its **SHA-256** is stored (`resetTokenHash`), valid for **30 min**. The email `send_reset_password_email` links to `${FE_URI}/auth/reset-password?token=<token>` |
| E3 | Unknown email, Google account, inactive account, or within 60 s of the last reset email | Nothing is sent and nothing changes |
| E4 | Any of E2/E3 | The API always answers `{ sent: true }` and the page always shows "Check your email", so it can't be used to find out which emails have accounts. **Send again** unlocks after 60 s |

The cooldown slot and the new token are claimed in one atomic update, so double clicks can't send two emails. A new
request replaces the previous token, so only the latest link works.

### Reset password (`/auth/reset-password?token=…` → `POST /auth/reset-password { token, newPassword }`, `@Public`)

| # | Case | Result |
|---|---|---|
| E5 | Page opened without `token` | "This link doesn't work" with **Request a new link** |
| E6 | Weak password or confirmation differs | Browser field errors. Server: 400 from `ResetPasswordDto` |
| E7 | Token unknown, already used or older than 30 min | 400 `Invalid or expired reset link.`, the page switches to "This link doesn't work" |
| E8 | Valid | The password is replaced and the token cleared **in the same update**, so it works once. Toast `resetPassword.success`, then Sign In |

Resetting doesn't sign the user in and doesn't end sessions that are already signed in (known issue 9).

### Change password (user menu → **Change password** → `POST /auth/change-password`, signed in)

The menu item only shows for accounts whose `accountType` isn't `GMAIL`.

| # | Case | Result |
|---|---|---|
| E9 | Current password empty, new one weak, or confirmation differs | Field errors in the dialog. Server: 400 from `ChangePasswordDto` |
| E10 | Current password wrong | 400 `Current password is incorrect.` → `changePassword.wrongCurrent` under the current-password field |
| E11 | New password equals the current one | 400 `The new password must be different from the current one.` → error under the new-password field |
| E12 | Google account (API called directly) | 400 `This is a google login account.` |
| E13 | Success | New bcrypt hash stored, any pending reset link cancelled. Toast `changePassword.success`, dialog closes. The user stays signed in |
| E14 | Other errors | Toast `changePassword.failed`, dialog stays open |

---

## Known issues

| # | Issue | Where | Scenarios |
|---|---|---|---|
| 1 | Session lengths differ by login method: 10 days for email/password, 30 minutes for Google and activation | `SignIn` (`SESSION_DAYS`), `Active` (`ACTIVATION_SESSION_MS`) | A10, B1, C1 |
| 2 | The JWT is passed in the URL query string, and `googleCallback` logs the full `req` and the token | `auth.controller.ts` | B1, B2 |
| 3 | `LocalStrategy`, `LocalAuthGuard` and `AuthService.validateUser` aren't used by any route | `auth/passport/local.*` | n/a |
| 4 | Changing or resetting the password doesn't end other sessions: a JWT issued before the change keeps working until it expires (`JWT_ACCESS_TOKEN_EXPIRED`) | `auth/passport/jwt.strategy.ts` | E8, E13 |
