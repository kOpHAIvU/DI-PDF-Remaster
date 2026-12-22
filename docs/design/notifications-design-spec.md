# Notifications design spec (bell, dropdown, Notifications page, settings, emails)

Design spec for the notification centre in `di_pdf_viewer` and the action emails in `di_pdf_backend/src/mail`: what
each looks like, which components and tokens it uses, every state, and every string. It is written to be read by people
**and by coding agents**: when you build or change one of these parts, follow this file, and update it in the same PR
if the design changes.

| | |
|---|---|
| **Status** | Built: bell, dropdown, phone drawer, toast, `/notifications`, settings, unsubscribe page, @mention picker and every email. Section 13 lists what still differs |
| **Wireframe** | "Notifications wireframe" design canvas (claude.ai artifact `M1D1hJQYCGKtSYqFwgiFMH`, owner's account): 1 · Bell + dropdown, 2 · Dropdown states, 3 · /notifications page, 4 · Notification settings, 5 · Phone, 6 · Emails. Boards 1–5 have a Dark tweak; 1, 3 and 4 are clickable in Play |
| **Plan, behaviour and API** | [notifications-and-email.md](../notifications-and-email.md) (requirements R1–R18, events, data, phasing) |
| **Builds on** | `components/Header`, `components/AccountMenu`, the Dashboard shell and sidebar, `mail/templates/invite.hbs` |
| **Design rules** | `.claude/skills/ui-ux-design`, `web-design-guidelines`, `i18n` |
| **dsys version** | 0.5.1 (the `di_pdf_viewer/dsys` submodule on `develop`) |

**Which source wins.** Code is what ships, this spec is the agreed design, the canvas is the sketch it came from.
If code and spec disagree, treat it as a bug in one of them and fix it in the same PR. If the canvas disagrees with
this spec, this spec wins (section 11 lists the known differences).

---

## 1. Quick reference

| Part | File(s) | Board |
|---|---|---|
| Bell button + badge | `src/components/NotificationBell/index.tsx` (new), mounted in `components/Header` before the greeting | 1 |
| Dropdown | `src/components/NotificationBell/NotificationPopover.tsx` (new) | 1, 2 |
| One notification row | `src/components/NotificationItem/index.tsx` (new), shared by the dropdown, the page and the phone sheet | 1, 3, 5 |
| Toast on arrival | `src/contexts/NotificationsContext.tsx` (one socket for the session) + dsys `toaster`; body in `NotificationItem/NotificationToast.tsx` | 5 |
| Notifications page | `src/views/Notifications/index.tsx` (new), route `/notifications` | 3 |
| Settings page | `src/views/NotificationSettings/index.tsx` (new), route `/settings/notifications` | 4 |
| Account menu entry | `components/AccountMenu`: "Notifications" item above Change password | 4 |
| Data | `src/services/notificationService.ts`, `src/hooks/useNotificationList.ts`, `src/contexts/NotificationsContext.tsx`, `src/constants/notifications.ts`, `src/utils/notifications.ts` | – |
| List body and states | `src/components/NotificationList/index.tsx`, shared by the dropdown, the drawer and the page | 2, 3 |
| Emails | `di_pdf_backend/src/mail/templates/*.hbs`: `mention`, `invite` (rebuilt), `access-changed`, `summary`, `trash-expiring`, `security-sign-in`, plus a shared `partials/layout.hbs` | 6 |

## 2. Design principles

1. **Say who did what to which file.** Every row and email reads actor → action → file, with the actor's avatar, so
   it can be understood without opening anything.
2. **One click to the place it's about.** A row opens the file, the note on its page, Trash or Change password. No
   intermediate screen.
3. **Quiet by default.** Grouped activity, unread highlight instead of colour-coded types, a toast only when the
   dropdown is closed and the notification isn't about the file on screen.
4. **One primary action per view.** Dropdown: none (rows are the action); page: none (Mark all as read is `outline`);
   settings: Save changes; each email: one button.
5. **dsys only.** Components from `@vulh/dsys`, semantic tokens, Font Awesome via `<Icon />`, sentence case.

## 3. Components and tokens

| Element | dsys | Variant / tokens |
|---|---|---|
| Bell | `Button` + `Icon faBell` | `variant="ghost" size="icon-sm"`, `aria-label` with the count; `bg-accent` while open |
| Unread badge | `Badge` | `variant="destructive"`, absolutely placed top-right, `ring-2 ring-card`; "9+" above 9 |
| Dropdown | `Popover` (`PopoverContent align="end" className="w-[400px] p-0"`) | `bg-popover`, `shadow` from dsys overlay |
| Filter tabs | `Tabs`, `TabsList`, `TabsTrigger` | Unread tab carries a `Badge` (default variant) with the count |
| List | `ScrollArea` | max height 432px in the dropdown |
| Row | `Item`, `ItemMedia`, `ItemContent`, `ItemTitle`, `ItemDescription`, `ItemActions` | Unread: `bg-accent/55`, 8px `bg-primary` dot; hover `bg-muted` |
| Avatar | `Avatar`, `AvatarImage` (`user.avatar`), `AvatarFallback` (initials) | System rows: `bg-warning` (Trash) or `bg-info` (security) with an icon |
| Quote of a mention | `Text size="sm"` in `bg-muted rounded-md px-2.5 py-1.5` | |
| Day group label | `Text size="xs" weight="medium"` | `text-muted-foreground` |
| Row menu | `DropdownMenu` | Remove is `variant="destructive"` |
| File filter | `NativeSelect` | |
| Empty | `Empty` | Bell icon |
| Loading | `Skeleton` | 4 rows: circle + 2–3 lines |
| Error | `Alert variant="destructive"` + `Button variant="outline" size="sm"` | |
| Settings switches | `Switch` | Locked row: `disabled` + `FieldDescription` "Always on…" |
| Email frequency | `RadioGroup`, `RadioGroupItem`, `Label` | |
| Summary time | `NativeSelect` | |
| Skip-when-open | `Checkbox` + `Label` + description | |
| Phone sheet | `Drawer` | Below `md` the bell opens the drawer instead of the popover |
| Toast | `toaster` | Avatar + one line + "View" |

No new token or component is needed.

## 4. Bell and dropdown (board 1)

- Bell sits in the header between search and "Hi, {name}", on every signed-in page, phones included.
- Badge shows the unread count (cap "9+"), hidden at 0. `aria-label`: "Notifications, 3 unread".
- Dropdown, top to bottom: title "Notifications" + `ghost` "Mark all as read" (disabled at 0 unread) · tabs All /
  Unread (count) / Mentions · groups Today and Earlier · footer: `ghost` "Settings" (left), `outline` "View all
  notifications" (right).
- Shows the latest 20. Clicking a row marks it read, closes the dropdown and navigates (plan section 7).
- Esc closes and returns focus to the bell.

## 5. Dropdown states (board 2)

| State | Look |
|---|---|
| Loading (first open only) | Header with Mark all disabled, tabs bar, 4 skeleton rows |
| Empty (never had one) | `Empty`: "No notifications yet" + description; footer keeps Settings |
| Empty for a tab | "You're all caught up" + "New activity on your files will show up here." |
| Error | `Alert` "Couldn't load notifications" + "Try again"; live socket events still add rows |

## 6. Notifications page (board 3)

- Title "Notifications", description "Activity on your files and files shared with you, kept for 90 days."
- Header actions: `outline` "Mark all as read", `ghost` icon link to settings.
- Toolbar: tabs All / Unread / Mentions / Sharing / File activity; `NativeSelect` "File" filter.
- List in a bordered card, grouped Today / Yesterday / Earlier this week / by date. Row adds an inline `outline sm`
  action where one exists (Reply, Open, Review) and a "⋯" menu: Mark as read/unread, Mute this file, Remove
  notification.
- Footer: "Showing {n} of {total}" and `outline` "Load more" (cursor pagination, 20 per page).

## 7. Settings page (board 4)

- Back link "← Notifications", title "Notification settings".
- Card "What to notify me about": header columns In app / Email; sections Sharing, Mentions and annotations, Files,
  Account and security; one row per event type (plan section 6) with two switches. Security row is disabled with
  "Always on, to keep your account safe".
- Card "Email delivery": "Emails go to {email}" line, `RadioGroup` (As it happens / Daily summary / Weekly summary /
  Only urgent emails), "Send the summary at" time select with the time zone, `Checkbox` "Don't email me about a file I
  have open".
- Footer: `ghost` Cancel, primary Save changes. Success toast "Notification settings saved". Leaving with unsaved
  changes asks with `AlertDialog`.

## 8. Phone (board 5)

- Same bell in the header; below `md` it opens a `Drawer` from the bottom (max 85% height) with the same header, tabs
  and rows, and a footer with `outline` Settings and primary "View all notifications" (44px tall).
- Toasts sit at the bottom, full width minus 12px, with "View".

## 9. Emails (board 6)

All emails share `partials/layout.hbs`, built from the current `invite.hbs`: dsys dark tokens as hex (background
`#0a0a0a`, card `#171717`, muted `#262626`, border `rgba(255,255,255,0.1)`, text `#fafafa` / `#a1a1a1`, primary
`#7c86ff`), 560px max width, Montserrat with Arial fallback, logo + "DI-PDF / Document Interface" header, one primary
button, a fallback link, and a footer that says why the email was sent and links to settings and unsubscribe.

| Email | Headline | Avatar | Button |
|---|---|---|---|
| Mention | "{actor} mentioned you in a note" + quote of the note | Actor | Open the note |
| File shared | "{actor} invited you to {access} a document" + access label + optional message | Actor | Open in DI-PDF |
| Access changed | "{actor} changed your access" + old → new access | Actor | Open in DI-PDF (none when removed) |
| Daily / weekly summary | "Here's what happened since {time}", grouped by file, up to 10 files then "and {n} more" | Small avatar per line | View all notifications |
| Trash expiring | "{n} files will be deleted permanently on {date}" + file list | Trash icon tile | Review Trash |
| Security sign-in | "Someone signed in to your account" + device, method, time | Shield icon tile | Change password |

Avatars: the user's `avatar` image (Google photo) when set, else a 40px circle of initials on a colour chosen from the
person's id (chart colours as hex: `#7c86ff`, `#00bc7d`, `#fcbb00`, `#ff6467`). Build them as table cells, not SVG;
icon tiles are PNG attachments with a `cid`, like the logo. Every email has a plain-text part.

## 10. Copy

Keys live under `notifications.*` in `public/i18n/translation-{en,vi}.json`. Row text is built from the type and
payload with interpolation; actor and file names are bold through `<Trans>` components.

| Key | en | vi |
|---|---|---|
| `notifications.title` | Notifications | Thông báo |
| `notifications.bellLabel` | Notifications, {{count}} unread | Thông báo, {{count}} chưa đọc |
| `notifications.markAllRead` | Mark all as read | Đánh dấu tất cả là đã đọc |
| `notifications.viewAll` | View all notifications | Xem tất cả thông báo |
| `notifications.settings` | Settings | Cài đặt |
| `notifications.tabs.all` | All | Tất cả |
| `notifications.tabs.unread` | Unread | Chưa đọc |
| `notifications.tabs.mentions` | Mentions | Lượt nhắc |
| `notifications.tabs.sharing` | Sharing | Chia sẻ |
| `notifications.tabs.activity` | File activity | Hoạt động tệp |
| `notifications.groups.today` | Today | Hôm nay |
| `notifications.groups.yesterday` | Yesterday | Hôm qua |
| `notifications.groups.earlier` | Earlier | Trước đó |
| `notifications.types.mention` | <b>{{actor}}</b> mentioned you in <b>{{file}}</b> | <b>{{actor}}</b> đã nhắc đến bạn trong <b>{{file}}</b> |
| `notifications.types.shared` | <b>{{actor}}</b> shared <b>{{file}}</b> with you ({{access}}) | <b>{{actor}}</b> đã chia sẻ <b>{{file}}</b> với bạn ({{access}}) |
| `notifications.types.accessChanged` | <b>{{actor}}</b> changed your access to {{access}} on <b>{{file}}</b> | <b>{{actor}}</b> đã đổi quyền của bạn thành {{access}} trên <b>{{file}}</b> |
| `notifications.types.accessRemoved` | <b>{{actor}}</b> removed your access to <b>{{file}}</b> | <b>{{actor}}</b> đã xoá quyền truy cập của bạn vào <b>{{file}}</b> |
| `notifications.types.activity_one` | <b>{{actor}}</b> added an annotation to <b>{{file}}</b> | <b>{{actor}}</b> đã thêm một chú thích vào <b>{{file}}</b> |
| `notifications.types.activity_other` | <b>{{actor}}</b> added {{count}} annotations to <b>{{file}}</b> | <b>{{actor}}</b> đã thêm {{count}} chú thích vào <b>{{file}}</b> |
| `notifications.types.andOthers` | {{actor}} and {{count}} others | {{actor}} và {{count}} người khác |
| `notifications.types.firstOpen` | <b>{{actor}}</b> opened <b>{{file}}</b> | <b>{{actor}}</b> đã mở <b>{{file}}</b> |
| `notifications.types.trashExpiring` | {{count}} files in Trash will be deleted permanently in {{days}} days | {{count}} tệp trong Thùng rác sẽ bị xoá vĩnh viễn sau {{days}} ngày |
| `notifications.types.signIn` | New sign-in to your account from {{device}} | Đăng nhập mới vào tài khoản của bạn từ {{device}} |
| `notifications.empty.title` | No notifications yet | Chưa có thông báo nào |
| `notifications.empty.description` | When someone shares a file with you, mentions you or edits a file you own, you'll see it here. | Khi ai đó chia sẻ tệp với bạn, nhắc đến bạn hoặc chỉnh sửa tệp của bạn, bạn sẽ thấy ở đây. |
| `notifications.caughtUp.title` | You're all caught up | Bạn đã xem hết |
| `notifications.caughtUp.description` | New activity on your files will show up here. | Hoạt động mới trên tệp của bạn sẽ hiện ở đây. |
| `notifications.error.title` | Couldn't load notifications | Không tải được thông báo |
| `notifications.error.description` | Check your connection and try again. | Kiểm tra kết nối rồi thử lại. |
| `notifications.retry` | Try again | Thử lại |
| `notifications.page.description` | Activity on your files and files shared with you, kept for 90 days. | Hoạt động trên tệp của bạn và tệp được chia sẻ với bạn, lưu trong 90 ngày. |
| `notifications.page.showing` | Showing {{shown}} of {{total}} | Đang hiển thị {{shown}} / {{total}} |
| `notifications.page.loadMore` | Load more | Tải thêm |
| `notifications.menu.markRead` | Mark as read | Đánh dấu là đã đọc |
| `notifications.menu.markUnread` | Mark as unread | Đánh dấu là chưa đọc |
| `notifications.menu.mute` | Mute this file | Tắt thông báo tệp này |
| `notifications.menu.remove` | Remove notification | Xoá thông báo |
| `notifications.toast.view` | View | Xem |
| `notifications.prefs.title` | Notification settings | Cài đặt thông báo |
| `notifications.prefs.what` | What to notify me about | Thông báo cho tôi về |
| `notifications.prefs.inApp` | In app | Trong ứng dụng |
| `notifications.prefs.email` | Email | Email |
| `notifications.prefs.alwaysOn` | Always on, to keep your account safe | Luôn bật để giữ an toàn cho tài khoản |
| `notifications.prefs.delivery` | Email delivery | Gửi email |
| `notifications.prefs.instant` | As it happens | Ngay khi có |
| `notifications.prefs.daily` | Daily summary | Tóm tắt hằng ngày |
| `notifications.prefs.weekly` | Weekly summary | Tóm tắt hằng tuần |
| `notifications.prefs.urgentOnly` | Only urgent emails | Chỉ email quan trọng |
| `notifications.prefs.skipOpen` | Don't email me about a file I have open | Không gửi email về tệp tôi đang mở |
| `notifications.prefs.saved` | Notification settings saved | Đã lưu cài đặt thông báo |

Email subjects and bodies use the same strings, rendered server-side in the recipient's language (new `language` field
on the user, defaulting to the language of their last session).

## 11. Accessibility

- Bell `aria-label` includes the count; badge is `aria-hidden`. Arrival is announced through the toaster's
  `role="status"`, never by moving focus.
- Tabs use `role="tablist"` from dsys; arrow keys move between tabs.
- Each row is one focusable button whose name includes "Unread:" when unread; colour is never the only unread signal
  (dot + bold background + label).
- Switches have `aria-label` "{event}, in app" / "{event}, email".
- Hit targets ≥ 32px in the dropdown, 44px on phones.
- Check contrast in both themes when building, especially `text-muted-foreground` meta lines on the unread `bg-accent/55` background (must reach 4.5:1).

## 12. Known differences from the canvas

| Canvas | Spec |
|---|---|
| Icons are inline SVG | Font Awesome via `<Icon />` (`faBell`, `faSliders`, `faTrash`, `faShieldHalved`, `faCheckDouble`, `faEllipsis`) |
| Colours are inline CSS variables copied from dsys | Tailwind semantic classes (`bg-accent`, `text-muted-foreground`…) |
| Rows and controls are hand-drawn | dsys components as in section 3 |
| Settings "Account menu › Notifications" entry is described, not drawn | Add the item to `AccountMenu` |
| Email icon tiles are SVG | PNG attachments with `cid` |

## 13. Differences from this spec

What the build changes, and why.

| Spec | Built | Why |
|---|---|---|
| Row menu "Mute this file" on every row | Only on mention, activity and first-open rows; the item says Unmute when the file is muted | Mute doesn't silence sharing, Trash or security, so offering it there would mislead |
| Emails `mention.hbs`, `access-changed.hbs`, `trash-expiring.hbs`, `security-sign-in.hbs`, rebuilt `invite.hbs` | One `notification.hbs` (+ `summary.hbs`), filled per type by `mail/notification-email.ts` | One template to keep in step with the layout |
| Trash and shield icon tiles | Emoji in a coloured cell | Shows without loading remote images |
| Leaving settings with unsaved changes asks with `AlertDialog` | The Back link asks with `AlertDialog`; closing the tab uses the browser's prompt; sidebar links leave without asking | The App Router has no hook to stop a navigation |
| Inline row action (Reply, Open, Review) | Left out | For sharing rows it would repeat the row's own click |
| Row as `ItemMedia` / `ItemContent` inside the button | Spans with the same layout | A `<button>` may only hold phrasing content |
| Email footer links to settings and unsubscribe | Links to `/notifications` | Settings and unsubscribe are phase 2 |
| `notifications.types.andOthers` | `_one` / `_other` plural keys; also `formerUser`, `unreadLabel`, `untitledFile`, `access.*`, `groups.thisWeek`, `page.file`, `page.allFiles`, `menu.label` | Needed by the rows and the page |
