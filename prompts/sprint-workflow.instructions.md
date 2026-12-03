---
description: "Global sprint execution rules for all coding tasks. Full process in the team-workflow agent."
applyTo: "**"
---

# Sprint Workflow (Global)

Full process: `agents/team-workflow.agent.md` in the ai-agent-team repo. Per-task flow: `workflow.instructions.md`.

- Non-trivial work: keep an explicit task list with statuses (`Backlog / In Progress / Blocked / Done`).
- Keep acceptance criteria visible; mark verified / unverified.
- Record blockers, carry-over items, and discovered bugs.
- Repo has `docs/sprints/`: update the active sprint file and `TRACKER.md` before and after work, with a validation snapshot (lint, typecheck, build, tests).
- Branch: `<agent-name>-<feature-slug>`. Merge only after Tester + Code Reviewer + Architect approve. Only Ariel merges.
- Context ≥ 50% (`node scripts/ctx-check.mjs` says HANDOFF NOW) → `handoff`: save to `handoffs/<TASK-ID>-<role>-<n>.md`, stop, restart fresh from that file.
- Close every item with the `finish-task` skill: implementation, verification, and docs status stated explicitly.
