---
name: commit-push
description: "Commit, pull rebase, and push in DI-PDF-Remaster. Use when: (1) user asks to commit and push, (2) user runs /commit-push."
---

# Commit Push

1. **Branch check**: if the current branch is `develop` or `production`, create a branch from `develop` first (`feat/…`, `fix/…`, `refactor/…`, `chore/…`, `docs/…`). Never push straight to `develop` or `production`.
2. **Commit**: follow the `commit` skill (logical grouping, `Type (Area): Subject` messages).
3. **Pull rebase**: `git pull --rebase` when the branch has an upstream. On conflicts: stop, show them, and do not abort or push.
4. **Push**: `git push`. If there is no upstream: `git push -u origin <branch>`. Never force-push unless the user explicitly asks.
5. **PR** (only if asked): `gh pr create --base develop`. Title uses the same `Type (Area): Subject` style; the body lists what changed per app (Backend / Frontend) and how it was tested.

If the `di_pdf_viewer/dsys` submodule has unpushed commits, push the submodule first, or the parent repo will point at a commit nobody else can fetch.

If any step fails, stop and report.
