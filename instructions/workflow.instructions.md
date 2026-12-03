---
description: 'Task workflow for every request: plan, approve, implement, finish. Points to the planning, finish-task, and handoff skills. Always on.'
applyTo: '**'
---

# Workflow

Every change follows: **plan → approve → implement → finish**.
Skills live in `~/.copilot/skills/<name>/SKILL.md`.

| Phase | Rule | Skill |
|-------|------|-------|
| Plan | Read the code, grill the user (numbered questions + recommended answers) until decisions are settled, then write a plan (steps, files, tests, risks). | `planning`, `grill-me` |
| Approve | No edits or side-effect commands before explicit approval. | `planning` |
| Implement | Track todos; keep a change log; alert before any plan change. | `planning`, `code-writing` |
| Finish | Verify plan vs diff, run build/tests/lint, remove leftovers, report edits + why. | `finish-task` |

- Tiny, obvious tasks: one-line intent → OK → do (no grilling).
- Read-only work (search, read, explain) needs no approval.
- Bugs → `debugging`. Reviews → `code-review`. Commits/PRs → `git-workflow`. Decisions → `adr`.
- Context ≥ 50% (`node scripts/ctx-check.mjs` says HANDOFF NOW) → `handoff`: save to `handoffs/<TASK-ID>-<role>-<n>.md`, stop, restart fresh from that file.
- Never push, merge, force, delete branches, or run destructive commands without explicit approval. Only Ariel merges.
- Team process (roles, votes, sprints, review gates): `agents/team-workflow.agent.md` in the ai-agent-team repo.
