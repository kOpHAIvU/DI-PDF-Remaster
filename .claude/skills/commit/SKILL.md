---
name: commit
description: "Create a git commit in DI-PDF-Remaster's `Type (Area): Subject` style. Use when: (1) user asks to commit, (2) user runs /commit, (3) user wants a commit message written for staged or unstaged changes."
---

# Commit

Create git commit(s) for DI-PDF-Remaster (a monorepo with `di_pdf_backend` and `di_pdf_viewer`). The repo has no
commitlint, so this skill is the source of truth for the message format.

## Steps

1. Run `git diff --cached --stat` to check what is staged.
2. **If nothing is staged**, run `git status --short` and `git diff`:
   - Do not commit `.env*`, secrets, `node_modules`, `build/`, `dist/` or `coverage/`
   - Do not stage changes inside the `di_pdf_viewer/dsys` submodule unless the user asks (a submodule pointer bump is its own commit)
   - Group changes by logical concern **and by app**: backend and frontend changes go in separate commits unless they only make sense together
   - Stage with `git add <files>` then commit
3. **If files are already staged**, commit only those.
4. Read the staged diffs and write the message from the change, not from filenames.

## Format

```
Type (Area): Subject

- Optional bullet 1
- Optional bullet 2
```

Examples from this repo's history:

```
Feat (Backend): Add a 60s cooldown to resending the verification link
Feat (Frontend): Show a countdown before the verification link can be resent
Refactor (Frontend): Merge locales, extract services, hooks and shared components
Chore (Backend): Remove unused Lumin keys from .env.example
Docs: Add login scenarios
```

| Type | When |
|------|------|
| `Feat` | New capability |
| `Fix` | Bug fix |
| `Refactor` | No behavior change |
| `Chore` | Maintenance, deps, config, cleanup |
| `Build` | Tooling, bundler, lint config, new build deps |
| `Docs` | Documentation only |
| `Test` | Tests only |
| `Perf` | Performance |
| `Security` | Security fix |

Area:

- `(Backend)`: only `di_pdf_backend` changed
- `(Frontend)`: only `di_pdf_viewer` changed
- No area (`Docs: …`, `Chore: …`) for repo-root changes such as `docs/`, `README.md`, `.claude/`, or a change that genuinely spans both apps

## Rules

- Type and every word of the area are capitalized; subject starts with a capital letter, imperative mood, no trailing period
- Header max ~72 characters
- Never `--no-verify` unless the user asks
- Never amend unless the user asks and the commit is unpushed and authored in this session
- Never auto-stage untracked files that look like secrets
- Do not use conventional-commit lowercase (`feat(viewer):`) or emoji prefixes

## Command

On PowerShell, pass the message with a single-quoted here-string. On Git Bash, a HEREDOC is fine:

```bash
git commit -m "$(cat <<'EOF'
Fix (Backend): Return 403 instead of 400 when a user has no access

- Optional bullet

EOF
)"
```

After committing, run `git status`.
