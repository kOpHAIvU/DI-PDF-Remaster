# Notifications and action emails (plan and behaviour spec)

Plan for telling people when something happens to their files: an in-app notification centre (bell, dropdown,
Notifications page, settings) and an email for each action that matters. The look, components and copy are in
[design/notifications-design-spec.md](./design/notifications-design-spec.md).

| | |
|---|---|
| **Status** | All three phases (R1–R18) built. Section 10 lists where each part lives and what differs from this plan |
| **Wireframe** | "Notifications wireframe" design canvas (claude.ai artifact `M1D1hJQYCGKtSYqFwgiFMH`, owner's account), artboards 1–6 |
| **Replaces** | The `send_invitation` email (`mail/templates/invite.hbs`), which becomes the "File shared with you" email |
| **Builds on** | `mail/` (RabbitMQ `send_email` queue + `EmailConsumer`), `common/gateway` (Socket.io, JWT on connect), `@nestjs/schedule` (already used by Trash), file permissions in `module/pdf-files` |

---

## 1. Problem

The only way to learn that something changed is to open the file. Today the backend sends three emails: account
activation, password reset and a share invite. There is nothing in the app:

- Someone shares a file with you: you get one email, and nothing in the app says so (Shared with me just grows).
- Your access is changed or removed: nobody tells you. You find out when the file stops opening.
- Collaborators annotate a file you own: you see it only if you have it open at that moment (the per-file socket room).
- Files in Trash are deleted for good after 30 days without warning.
- There is no way to choose what you hear about, or to turn emails off.

The current email pipeline also has gaps (section 8) that would lose or leak data once it carries more traffic.

## 2. Goals

1. A person learns about activity on their files within seconds while signed in, and by email when they are not.
2. They can see everything from the last 90 days in one place and act on it in one click (open the file, the note,
   Trash).
3. They choose, per kind of activity, whether it reaches them in the app, by email, both or neither.
4. Busy files don't flood anyone: repeated activity is grouped, and low-priority email goes into a daily or weekly
   summary.
5. No email is lost when RabbitMQ or the mail server restarts, and no email payload carries more user data than the
   template needs.

## 3. Non-goals

| Not in this plan | Why |
|---|---|
| Browser push or mobile push | Needs a service worker and push keys; revisit once in-app and email prove useful |
| Comment threads and replies | The viewer has annotation notes, not threads. Mentions work on notes; threads are their own plan |
| Slack, Teams or webhook delivery | No integrations exist yet |
| Notifying people who aren't DI-PDF users | Share-by-email to non-users stays as it is |
| Per-file notification settings beyond "Mute this file" | One switch per file covers the common case |

## 4. User stories

**Collaborator**
- As someone a file was shared with, I want to see it in the app as well as by email, so that I can open it from
  wherever I am.
- As someone mentioned in a note, I want to be told right away and land on that note, so that I can answer it.
- As someone whose access changed, I want to know what changed and who did it, so that I'm not surprised when I can't
  edit.

**Owner**
- As a file owner, I want to know when people annotate or first open a file I shared, without one alert per
  annotation.
- As someone with files in Trash, I want a warning before they're deleted for good.

**Everyone**
- As a busy person, I want low-priority activity in one daily email instead of many.
- As someone who doesn't want email, I want to turn it off per kind of activity, and unsubscribe from a link in the
  email without signing in.
- As a Vietnamese speaker, I want notifications and emails in Tiếng Việt.
- As an account owner, I want a security email when someone signs in or my password changes, which I can't turn off.

## 5. Requirements

### Phase 1: pipeline fixes and the notification centre

| # | Requirement |
|---|---|
| R1 | Email pipeline hardening (section 8): durable queue, manual ack, retries with backoff, a dead-letter queue, the RabbitMQ URL from config, minimal payloads, one shared send helper |
| R2 | `notifications` module: Mongoose `Notification` schema, `NotificationService.notify(type, recipients, payload)` as the only way features raise one |
| R3 | Each signed-in socket joins `user:<id>` on connect (the gateway already reads `userId` from the JWT); new notifications are pushed as `notification:new`, read changes as `notification:read` |
| R4 | REST: list (paginated, filters), unread count, mark one read or unread, mark all read, remove one |
| R5 | Bell with unread badge in the header, dropdown with All / Unread / Mentions, toast for new ones (board 1, 2, 5) |
| R6 | `/notifications` page with tabs, a file filter, day groups, per-row actions and Load more (board 3) |
| R7 | Events: file shared with you, access changed, access removed (section 6) |
| R8 | The share email is rebuilt from `invite.hbs` with the new layout and an avatar (board 6, email 2) |

### Phase 2: settings, email per action, unsubscribe

| # | Requirement |
|---|---|
| R9 | `NotificationPreference` per user: in-app and email switch per type, email frequency, "don't email me about a file I have open" (board 4) |
| R10 | Settings page at `/settings/notifications`, linked from the dropdown, the Notifications page and the account menu |
| R11 | Emails: access changed or removed, Trash expiring, security sign-in and password change (board 6, emails 3, 5, 6) |
| R12 | Signed one-click unsubscribe link in every email (no sign-in), plus a `List-Unsubscribe` header |
| R13 | Events: Trash expiring (2 days before the 30-day purge), new sign-in, password changed |

### Phase 3: activity, mentions, summaries

| # | Requirement |
|---|---|
| R14 | Annotation activity on files you own, grouped per file per actor per hour ("Linh Tran and 2 others added 12 annotations") |
| R15 | First open of a file you shared, once per person |
| R16 | @mentions in annotation notes: a people picker in the note editor limited to people with access, a `mention` notification and an immediate email (board 6, email 1) |
| R17 | Daily and weekly summary email from a scheduled job (board 6, email 4) |
| R18 | Mute this file |

## 6. Events

Who gets each event, and the default for a new account. Nobody is notified about their own action.

| Type | Raised by | Recipient | In app | Email | Email timing |
|---|---|---|---|---|---|
| `file.shared` | `PdfFilesService` add permission | The person added | on | on | Right away |
| `file.access_changed` | Permission updated | That person | on | on | Right away |
| `file.access_removed` | Permission removed | That person | on | on | Right away |
| `annotation.mention` | Annotation saved with a new mention | Each person mentioned who can open the file | on | on | Right away |
| `annotation.activity` | Annotations created by others (grouped) | File owner | on | off | Summary |
| `file.first_open` | Someone opens a shared file for the first time | File owner | on | off | Summary |
| `trash.expiring` | Daily job, 2 days before the purge | Owner of the trashed files (one per run) | on | on | Right away |
| `security.sign_in` | Sign-in from a new device or method | The account | on | always | Right away |
| `security.password_changed` | Password change or reset | The account | on | always | Right away |

"Right away" emails respect the email switch; "Summary" ones go into the summary when frequency is daily or weekly,
or out right away when it is "As it happens". Security emails ignore every setting.

## 7. Behaviour

### Delivery

1. A feature calls `notify()`. The service drops the actor from the recipients, checks each recipient can still open
   the file, applies their preferences, then saves one `Notification` per recipient.
2. If a matching unread notification exists in its grouping window (R14), it is updated instead (count, actors,
   `updatedAt`) and re-pushed.
3. The gateway emits `notification:new` to `user:<id>`. The client updates the badge and shows a toast only if the
   dropdown is closed and the notification isn't about the file on screen.
4. Email: if the type is on for email and the frequency says right away, a minimal job goes onto `send_email`. If the
   recipient has the file open (their socket is in the file's room) and "don't email me about a file I have open" is on,
   the email is skipped.
5. Summary job (`@Cron`, every hour): for each user whose chosen hour it is (their time zone), collect unread, un-emailed
   notifications since the last summary; send nothing if there are none; mark them `emailedAt`.

### Reading

- Opening a notification marks it read and navigates: file → `/file/:id`, mention → the page with the note open,
  Trash → `/trash`, security → account menu › Change password.
- Mark all as read applies to the current filter.
- Notifications expire after 90 days (TTL index), matching annotation history.
- If the file is gone or access was removed, the row stays but opening it shows the no-permission screen.

### Edge cases

| Case | Behaviour |
|---|---|
| Recipient lost access before delivery | Not delivered |
| File moved to Trash | Existing notifications stay; new activity on it raises none |
| Actor deletes their account | Name shown as "A former user", initials avatar |
| Socket disconnected | Client refetches unread count on reconnect |
| Email bounces or fails after retries | Message lands in the dead-letter queue; the notification is still in the app |
| User has both tabs open | Read state syncs through `notification:read` |

## 8. Email pipeline fixes (R1)

Found in `di_pdf_backend/src/mail` and its callers:

| Problem | Where | Fix |
|---|---|---|
| The `send_email` queue is `durable: false` and messages are auto-acked, so a restart or a failed send loses the email | `main.ts` consumer options, `mail/email.module.ts` | Same as the search index queue: `durable: true`, `noAck: false`, ack after `sendMail` succeeds; 3 retries with backoff, then a dead-letter queue |
| The publisher's RabbitMQ URL is hard-coded to `amqp://localhost:5672` (the consumer already uses `rabbitMqUrl(config)`) | `mail/email.module.ts` | Register the client with `rabbitMqUrl(config)`, as `search-queue.module.ts` does |
| `send_invitation` puts the whole `user` and `owner` documents on the queue, including the password hash and reset fields | `pdf-files.service.ts` (`this.client.emit('send_invitation', …)`) | Send only ids, names, email address, avatar URL, file name and link |
| Each handler repeats the logo attachment and `sendMail` setup | `mail/email.consumer.ts` | One `sendTemplate(to, subject, template, context)` helper |
| HTML only | templates | Add a plain-text part to each email |

## 9. Data and API

### Collections

`notifications`

| Field | Type | Notes |
|---|---|---|
| `recipient` | ObjectId → User | Indexed with `createdAt` |
| `type` | string enum (section 6) | |
| `actors` | ObjectId[] → User | First is shown; the count makes "and 2 others" |
| `fileId` | ObjectId → PdfFile, optional | |
| `payload` | object | Type-specific: `access`, `page`, `annotationId`, `count`, `fileName` at the time |
| `readAt` | Date or null | |
| `emailedAt` | Date or null | Set when an email or summary includes it |
| `createdAt`, `updatedAt` | Date | TTL 90 days on `createdAt` |

The server stores the type and payload, never finished sentences; the client builds the text with i18n.

`notificationPreferences` (one per user, created with defaults on first read)

| Field | Type |
|---|---|
| `user` | ObjectId, unique |
| `channels` | `{ [type]: { inApp: boolean, email: boolean } }` |
| `emailFrequency` | `instant` \| `daily` \| `weekly` \| `urgent_only` |
| `summaryHour`, `timeZone` | number, IANA string |
| `skipEmailWhenOpen` | boolean |
| `mutedFiles` | ObjectId[] |

### Endpoints

| Method | Path | Notes |
|---|---|---|
| GET | `/notifications?filter=all\|unread\|mentions\|sharing\|activity&fileId=&cursor=` | 20 per page, newest first |
| GET | `/notifications/unread-count` | |
| PATCH | `/notifications/:id` | `{ read: boolean }` |
| POST | `/notifications/read-all` | Same filter params as the list |
| DELETE | `/notifications/:id` | |
| GET / PUT | `/notifications/preferences` | |
| POST | `/notifications/files/:id/mute` and DELETE to unmute | |
| GET | `/notifications/unsubscribe?token=` | Signed token (user, type); no auth; shows a confirmation page |

Socket events on `user:<id>`: `notification:new`, `notification:read`, `notification:count`.

## 10. Phasing and estimate

| Phase | Scope | Size |
|---|---|---|
| 1 | R1–R8: pipeline fixes, module, gateway room, bell, dropdown, page, sharing events and email | ~1.5 weeks |
| 2 | R9–R13: preferences, settings page, remaining emails, unsubscribe | ~1 week |
| 3 | R14–R18: grouping, first open, mentions (needs the note editor picker), summaries, mute | ~1.5 weeks |

R1 ships first and alone: it fixes a data leak and lost emails regardless of the rest.

### Phase 1 as built

| Item | Where | Notes |
|---|---|---|
| R1 email pipeline | `di_pdf_backend/src/mail` | Durable queue `email_jobs` (new name: RabbitMQ refuses to redeclare the old non-durable `send_email`, which can be deleted), manual acks, 3 retries after 2 s, 10 s and 30 s, then `email_jobs.dead`. `EmailQueue.send()` is the one publisher, typed per pattern; `EmailRenderer` renders every template with a plain-text part (`*.txt.hbs`) |
| R2–R4 | `di_pdf_backend/src/module/notifications` | `NotificationsService.notify()`; REST as in section 9, plus `GET /notifications/files` (files for the page's file filter) |
| R3 | `common/gateway` | Sockets with a valid JWT join `user:<id>` on connect; `emitToUser()` |
| R5, R6 | `di_pdf_viewer`: `NotificationBell`, `NotificationList`, `NotificationItem`, `views/Notifications`, `contexts/NotificationsContext` | One socket per signed-in session (dashboard and viewer) |
| R7 | `PdfFilesService` | Shared, access changed (only when it really changed), access removed (including everyone removed when a file is made private) |
| R8 | `mail/templates/notification.hbs` + `partials/layout.hbs`, `partials/avatar.hbs` | Avatar photo or initials (see phases 2 and 3 for the one generic template) |

### Phases 2 and 3 as built

| Item | Where | Notes |
|---|---|---|
| R9 preferences | `notifications/notification-preferences.service.ts`, `schemas/notification-preference.schema.ts` | One document per person, created with the defaults of section 6 on first read. `GET`/`PUT /notifications/preferences`. Security types are locked on and ignored on save |
| R10 settings page | `di_pdf_viewer/src/views/NotificationSettings`, route `/settings/notifications` | Linked from the dropdown footer, the page header and the account menu. Unsaved changes: `AlertDialog` for the Back link, the browser's prompt on close |
| R11 emails | `mail/notification-email.ts`, `mail/email-copy.ts`, `templates/notification.hbs`, `templates/summary.hbs` | Every notification type has an email, in English or Vietnamese |
| R12 unsubscribe | `common/helpers/unsubscribe-token.ts`, `POST /notifications/unsubscribe` (public), viewer `/unsubscribe` | HMAC-signed token (user + type, or `summary`, or `all`) with `UNSUBSCRIBE_SECRET` (falls back to `JWT_SECRET`). `List-Unsubscribe` + one-click POST when `API_PUBLIC_URL` is set. The page changes nothing until its button is pressed, because mail scanners open links |
| R13 Trash and security | `notification-jobs.service.ts` (daily 09:00 cron), `security-notifier.service.ts` | Trash: one notification per owner for files the purge deletes in 2 days. Sign-in: a hash of browser, OS and method is kept on the user (`knownDevices`, last 20); a new one is reported, the very first sign-in of an account isn't. Password changed: from Change password and the reset link |
| R14 grouping | `NotificationsService.deliver` with `group: true` | Annotation activity adds to the recipient's unread row about the same file from the last hour (count added, latest actor first, up to 10 actors); the viewer moves the updated row to the top |
| R15 first open | `PdfFilesService.getPdf` → `NotificationsService.recordOpen` | `FileOpen` collection, unique per file and person |
| R16 mentions | `notifications/mentions.ts`, `AnnotationsService.notifyAnnotations`, `GET /pdf-files/:id/people`, viewer `MentionTextarea` | The note picker writes "@Full Name"; the server matches it against the owner and invited people, and tells only people newly mentioned (an edit doesn't repeat it) |
| R17 summaries | `NotificationJobsService.sendSummaries` (hourly cron) | At the person's hour in their time zone (Mondays for weekly). Unread, not-emailed activity and first opens since the last summary, grouped by file (10 files, 5 lines each) |
| R18 mute | `POST`/`DELETE /notifications/files/:id/mute`, row menu | Mutes mentions, activity and first opens about that file; sharing, Trash and security still come |

**Different from this plan, on purpose:**

- One `notification` email template, filled per type by `buildNotificationEmail`, instead of one file per email.
  Same look and content, a single place to change it.
- Email icon tiles (Trash, shield) are an emoji in a coloured cell, not an image, so they show without loading
  remote images.
- The email language and time zone live on the notification preferences, not the user: the viewer sends them with
  `PUT /notifications/locale` on each session (the time zone only until one is picked in the settings).
- Grouping (R14) is per file and hour across actors, as the dropdown sentence "Linh and 2 others added 5 annotations"
  needs.
- Rows with "In app" off but email on are saved with `inApp: false`, so the summary can still find them; the app never
  lists or counts them.

## 11. Success metrics

| Metric | Target after phase 2 |
|---|---|
| Shared files opened within 24 hours of sharing | +30% against the 4 weeks before |
| Notifications opened (clicked) / delivered | ≥ 25% |
| Users who turn email off for every type | < 10% |
| Emails lost (dead-letter without a successful retry) | 0 in normal operation |

## 12. Testing

- Backend unit: `notify()` drops the actor, checks access, applies preferences, groups within the window; summary job
  sends nothing when empty; unsubscribe token rejects tampering.
- Backend integration: a share creates one notification, one socket event and one email job with no sensitive
  fields.
- Frontend: badge and list update on `notification:new`; every state on board 2; keyboard (Tab, Enter, Esc) in the
  dropdown; en and vi; 375 / 768 / 1280 widths; light and dark.
- Email: render each template in a test, and check Gmail and Outlook by hand before release.

## 13. Open questions

1. Should owners get a notification when someone opens a file through a public link (no account)?
2. Do we keep "Can edit" users notified about annotation activity, or only owners?
3. Summary time zone: from the browser on first visit, or a setting?
