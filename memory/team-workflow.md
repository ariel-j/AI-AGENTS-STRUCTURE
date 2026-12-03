# Team Workflow — Summary

> Source of truth: [`agents/team-workflow.agent.md`](../agents/team-workflow.agent.md).
> This file is a quick summary only. Change rules there, not here.

## Per Task

`planning` → approve → tests first → implement (`code-writing` + language skill) → `finish-task`.
Context ≥ 50% (`node scripts/ctx-check.mjs`): `handoff` to `handoffs/<TASK-ID>-<role>-<n>.md`, then restart fresh from it. Skills: `skills/<name>/SKILL.md` (installed to `~/.copilot/skills`).

## Sprint

- 2 weeks (1 week solo MVP); 15-20 tasks; no task > 3 days.
- Phases: Intake → Planning + vote → Task breakdown → Expert consultation → Sprint planning → Implementation → 3-gate review → PR → Regression sweep → Retro.
- Task states: `Backlog → Sprint Planned → In Progress → In Review → PR Ready → Merged → Done`.

## Review Gates (before PR)

Tester → Code Reviewer → Architect. Same checklist and verdict format: `code-review` skill.

- Max 3 rework rounds per task; then Architect decides, then Ariel.
- Cross-model: author and reviewer use different model families (implementers Claude; Tester, Code Reviewer, Security GPT).

## Live Progress

Flow viewer: `node flow-viewer/live/server.mjs` → http://localhost:4981/ (tabs: Sprint, Task).
Mark stages: `node flow-viewer/live/scripts/stage.mjs <node> start|end|fail [TASK-ID]`, `... gate <gate> open|pass|reject`, `... loop <TASK-ID> <n>`.
Node and gate ids: "Live Progress" in `agents/team-workflow.agent.md`.

## Votes

- Threshold: 5 effective votes. Architect = 3. Below 5 → Ariel decides.
- Architect veto is binding; only Ariel overrides. Record outcomes with the `adr` skill.

## Branches & Merge

- Branch: `<agent-name>-<feature-slug>`. Never commit on `main` / `dev`. Details: `git-workflow` skill.
- Only Ariel merges (squash for features).

## Needs Explicit Ariel Approval

Push, create/merge PR, file work items, delete data, destructive commands (`rm -rf`, `git reset --hard`, `DROP TABLE`, `terraform destroy`).
