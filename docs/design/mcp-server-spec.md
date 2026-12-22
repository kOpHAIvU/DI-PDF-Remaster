# MCP server (spec)

| | |
|---|---|
| **Status** | Draft, 2026-12-22. Phase 1 is built (access tokens, `/content`, the dialog, `di_pdf_mcp/`); not released yet |
| **How it is built** | [mcp-server-design.md](./mcp-server-design.md) |
| **Wireframe** | "DI-PDF access tokens wireframe" design canvas (claude.ai artifact `2qR8j3NjRmDxPFrVXgyoKr`, owner's account): **Desktop**, **Phone** and **Tiếng Việt** pages. Each board has a Dark tweak; the account menu and list boards are clickable in Play |
| **Builds on** | [../find-and-organize-documents.md](../find-and-organize-documents.md) (search, lists, folders), [../file-roles-scenarios.md](../file-roles-scenarios.md) (who may open what), [pdf-engine-decision.md](./pdf-engine-decision.md) (annotation rows) |

## 1. Problem

People who use an AI assistant can't point it at their DI-PDF documents. They download each PDF, attach it to a chat,
and lose the notes, the folders and the link back to the right page. An MCP server lets the assistant they already use
search and read those documents directly.

This need is an assumption: there is no user research behind it yet. Phase 1 is kept small and read-only for that reason.

## 2. Goals

1. A signed-in user connects an MCP client in under 5 minutes, including users who sign in with Google.
2. The assistant answers questions about the user's documents and cites the file and page, with a link that opens there.
3. The assistant never sees more than the user can open in the app.
4. It adds no paid service: no hosting, AI API or database to buy (section 4).

**User stories**

- I ask "which of my PDFs mentions the refund policy?" and get the file, the page and a link.
- I ask for a summary of a contract that was shared with me, without its owner being told I opened it.
- I ask what my colleagues commented on a report, and get the notes by page.
- I revoke the assistant's access from the account menu, and it stops working at once.
- I ask about a scanned PDF and am told it has no readable text, rather than getting an invented answer.

**Not in phase 1**

| Left out | Why |
|---|---|
| Any change to files, folders, notes or sharing | Prove reading is useful and safe first (section 5) |
| A hosted (remote) server | Needs OAuth and a host that is always on |
| OCR for scans | A separate server-side feature. Until it exists, scans are reported as having no text |
| Reading by share link, or as a guest | A link opened while signed in changes the user's stored access |
| An assistant inside DI-PDF | Needs a paid AI API |

## 3. Tools (phase 1)

Six tools, all read-only. Every result links to the file, and to the page when it is known.

| Tool | What it does |
|---|---|
| `search_documents` | Searches file names, PDF text and notes |
| `list_documents` | Lists recent, own, shared or starred files, and folders |
| `read_pages` | Reads the text of chosen pages, at most 20 per call |
| `find_in_document` | Finds words inside one PDF, ignoring Vietnamese accents |
| `list_annotations` | Lists notes and other annotations by page |
| `get_account` | Shows the user's name, storage used and token expiry |

The assistant is told about two limits instead of being left to guess: when search covered file names only, and when a
PDF is a scan with no text. Inputs, limits and error messages are in [design, section 2](./mcp-server-design.md).

## 4. Cost and security

**Cost**

| Part | Cost |
|---|---|
| MCP server | None: runs on the user's computer |
| AI | None to DI-PDF: the user's own client and plan |
| Libraries, PyPI | Free |
| CI | Same GitHub Actions allowance as today |
| Backend, MongoDB, S3 | No new service, but more requests and S3 downloads on the existing accounts. The text cache keeps repeat downloads down |

**Security**

| Risk | Answer |
|---|---|
| A PDF contains instructions aimed at the assistant | Phase 1 can't change or share anything through DI-PDF. Document text is returned in its own field and the tool descriptions call it untrusted content. This lowers the risk; it can't remove it, because the client may have other tools |
| Token leaks | Read-only, expires, revocable, only its hash is stored. Never logged or put in an error |
| Token sent to the wrong place | The `Authorization` header goes to the API host only. S3 is called by a separate client without it. Redirects are not followed with it. `http://` is refused except for localhost |
| Text leaves DI-PDF | It goes to the user's AI provider. Said before creating a token and in the README |
| Very large or hostile PDF | Downloads stop at 5 MB; extraction stops after 20 s |

## 5. Phases

Each phase ships on its own.

| Phase | Contents | Depends on |
|---|---|---|
| **0. Prototype** | The Python package with the six tools, using a pasted JWT and `GET /pdf-files/:id`. For development only: it has the side effects of [design, section 4](./mcp-server-design.md) | — |
| **1. Read** | Access tokens, `/content` route, access tokens dialog, published package | 0 |
| **2. Organize** | `write` scope; create folder, move, rename, star, upload, merge | 1 |
| **3. Annotate** | Add notes and highlights that appear live in the viewer | 2, and the check below |
| **4. Share** | Invite a person, move to Trash; each confirmed by the user | 2 |

**Before phase 3:** the API stores an annotation's `data` without validating it, so a malformed row could break the
viewer for everyone with the file open. First capture real rows as fixtures, write rows in the same shape, and check in
the viewer that they load, edit, sync and export. Batches use `baseVersion` and must handle a 409.

**Never exposed:** deleting forever, emptying Trash, making a file public, share links, password and account changes,
managing tokens.

## 6. Acceptance checklist (phase 1)

- [ ] A Google-only user creates a token and connects a client by following the README, in under 5 minutes.
- [ ] Files that are owned, shared, starred, in folders and recent can all be listed and read; files without access can't.
- [ ] Reading a shared file sends its owner no notification and doesn't change Recent.
- [ ] Revoking a token makes the next call fail with the 401 message.
- [ ] A `read` token gets 403 on every route that isn't in [design, section 2](./mcp-server-design.md), public ones included.
- [ ] With `SEARCH_ENABLED` off, the assistant is told that only names were searched.
- [ ] A scanned PDF is reported as having no text.
- [ ] Links open the viewer on the cited page.
- [ ] No new paid service is needed.

## 7. Measuring success

Targets are guesses to be revised after the first month. The Python server sends no telemetry; use is measured from the
tokens' "last used".

| Measure | Target |
|---|---|
| 20 fixed questions over a sample library, answered with the right file and page | 18 of 20 before release |
| Tokens created that are used at least once | 70 % |
| Tokens still used 30 days after creation | 30 %. Below that, reconsider phase 2 |

## 8. Open questions

| # | Question | Blocks | Suggested answer |
|---|---|---|---|
| 1 | Publish on PyPI, or install from GitHub? | Phase 1 release | PyPI: `uvx di-pdf-mcp` is much simpler to explain. Check that the name is free |
| 2 | What public API address should be the default? | Phase 1 release | The production one, so users only set a token |
| 3 | Is it acceptable that owners aren't told when an assistant reads a file they shared? | `/content` route | Yes: nobody has opened it in the app. The alternative is to record it as an open |
| 4 | Should a password change revoke tokens, given that it doesn't sign out other sessions today? | Token work | Yes: people change passwords when they fear a leak |
