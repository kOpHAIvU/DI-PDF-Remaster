---
name: resolve-pr-comments
description: "Resolve PR review comments end-to-end: read feedback, apply code fixes, commit, push, then reply to and resolve GitHub review threads via GraphQL. Use when: (1) user says 'resolve PR comments', (2) 'address review feedback', (3) reviewer or bot comments (greptile, coderabbit, cursor) need to be acted on and marked resolved."
---

# Resolve PR Comments

Adapted from the Lumin platform skill. Triage a PR's open review threads, fix the code, then close the loop with replies and thread resolution.

## 1. Identify the PR

From a URL, parse `owner`, `repo` and the number. Otherwise use the current branch (this repo's remote is `kOpHAIvU/DI-PDF-Remaster`):

```bash
gh pr view --json number,headRefName,baseRefName,url
```

## 2. Fetch open review threads (source of truth)

REST `/pulls/:n/comments` does **not** expose `isResolved`. Use GraphQL:

```bash
gh api graphql -f query='query { repository(owner: "OWNER", name: "REPO") { pullRequest(number: N) {
  reviewThreads(first: 50) { nodes {
    id isResolved isOutdated
    comments(first: 20) { nodes { id databaseId author { login } body path line } }
  } }
} } }'
```

Keep `isResolved == false`. A thread's `id` (`PRRT_...`) is for resolving. Each comment's `databaseId` is for replying.

## 2b. Check bot summary comments (required even if no threads are open)

Bots such as `greptile-apps[bot]` and `coderabbitai[bot]` post PR-level **issue comments** with a `Confidence Score: N/5` and a `Comments Outside Diff` section that never appear in `reviewThreads`:

```bash
gh api repos/OWNER/REPO/issues/N/comments \
  | jq -r '.[] | select(.user.login | test("greptile|coderabbit|cursor|codium")) | "=== \(.user.login) ===\n\(.body)\n"'
```

A score below 5/5 or any outside-diff finding counts as an open comment.

## 3. Categorize each thread

- **Action required**: a bug, correctness or security problem. Fix the code.
- **Acknowledge only**: a nit you accept but won't apply, or something already addressed. Reply and explain.
- **Disagree**: reply with your reasoning and leave the thread open for the human reviewer.

Bots hallucinate. Check every claim against the code before you act on it.

Never log secrets. S3 pre-signed URLs (`@aws-sdk/s3-request-presigner`) carry the credential in the query string, so log `origin + pathname` only. JWTs, Google OAuth tokens, share-link tokens (`sharedLink.token`) and `.env` values must not reach logs.

## 4. Apply fixes

Read the referenced file, confirm the bug is real, and make the minimal fix. Then run the relevant tests:

- Backend (`cd di_pdf_backend`): `npm test -- <pattern>` (Jest) and `npm run lint`
- Frontend (`cd di_pdf_viewer`): `CI=true npm test -- --watchAll=false <pattern>` and `npm run lint`

Only run the app you touched.

## 5. Commit and push

Follow the `commit` skill. Reference the feedback:

```
Fix (Backend): <what changed>

- Addresses <reviewer/bot> review on PR #N
```

Push, then note the new SHA. Every reply cites it, and it must already exist on the remote.

## 6. Reply

Per thread (distinct fixes):

```bash
gh api repos/OWNER/REPO/pulls/N/comments -X POST \
  -f body="Fixed in <SHA>. <one-sentence summary>." \
  -F in_reply_to=<FIRST_COMMENT_DATABASE_ID>
```

Or, when one fix covers several threads, post a single summary: `gh pr comment N --body "Addressed in <SHA>: ..."`.

## 7. Resolve

```bash
for id in PRRT_xxx PRRT_yyy; do
  gh api graphql -f query='mutation($id:ID!) { resolveReviewThread(input:{threadId:$id}) { thread { id isResolved } } }' -f id="$id"
done
```

## 8. Verify

Re-run the step 2 query, confirm that the targeted threads show `isResolved: true`, and report the final state.

## Pitfalls

- `in_reply_to` takes the comment's REST `databaseId`. It does not take the GraphQL node ID or the thread ID.
- `resolveReviewThread` takes the thread node ID (`PRRT_...`).
- Don't resolve threads you didn't address, and don't resolve any thread before the fix is pushed.
