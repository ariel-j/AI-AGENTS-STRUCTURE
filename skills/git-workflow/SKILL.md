---
name: git-workflow
description: 'Git conventions for the team: branch naming, conventional commit messages, small focused commits and PRs, PR description template, safe operations. Use when: creating a branch, committing, "commit message", opening a PR, PR description, rebasing, merging, git cleanup.'
---

# Git Workflow

Small, focused, readable history. Ariel is the only one who merges.

## Branches

- Format: `<agent-name>-<feature-slug>` → `backend-expert-add-loan-rpc`.
- One feature or fix per branch.
- Never commit to `main` or `dev` directly.
- Branch from the latest target branch; keep it short-lived.

## Commits

Conventional Commits:

```
<type>(<scope>): <imperative summary, max ~70 chars>

<why, not what — optional, wrap at 72>

Refs: #123
```

| Type | For |
|------|-----|
| `feat` | new behavior |
| `fix` | bug fix |
| `refactor` | no behavior change |
| `test` | tests only |
| `docs` | docs only |
| `chore` / `ci` / `build` | tooling |
| `perf` | performance |

- One logical change per commit; tests in the same commit as the code.
- Code compiles and tests pass at every commit.
- No secrets, generated files, or local config.
- Breaking change → `feat!:` and a `BREAKING CHANGE:` footer.

## Pull Requests

- Small: aim < 400 changed lines. Split larger work into stacked PRs.
- Title: `<type>(<scope>): <summary> [<agent-name> #<work-item>]`.
- Multiple agents contributing → one branch and PR per agent.
- Description template:

```md
## What
<1-3 bullets>
## Why
<problem / ticket>
## How
<key decisions; link ADR if any>
## Tests
<what was added; how to verify>
## Risk / rollback
<risk level; how to revert>
```

- Three gates approve before merge (see `code-review`).
- Squash-merge by Ariel.

## Safe Operations

| Allowed without asking | Needs explicit approval |
|------------------------|-------------------------|
| `status`, `diff`, `log`, `blame`, `branch`, `switch -c` | `push` |
| `add`, `commit` on own feature branch (when asked to commit) | `push --force` / `--force-with-lease` |
| `stash` | `reset --hard`, `clean -fd`, `rebase` of shared branches |
| | deleting branches, tags; rewriting history |

- Use `git --no-pager` in scripts.
- Prefer `--force-with-lease` over `--force` when force is approved.

## Checklist

- [ ] Branch name follows format
- [ ] Commits conventional, focused, green
- [ ] No secrets / generated files
- [ ] PR small, description filled
- [ ] No push / force / history rewrite without approval
