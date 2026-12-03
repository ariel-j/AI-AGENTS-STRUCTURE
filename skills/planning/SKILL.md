---
name: planning
description: 'How to plan any task before doing it: plan template, approval gate, no edits without approval, alerting on plan changes, progress tracking, change log during work, and the final summary of edits made after approval and why. Use when: starting a task, "plan", "lets plan", "how should we do", multi-step work, before editing files, when scope changes mid-task.'
---

# Planning

No plan, no edits. The approved plan is a contract.

## When

| Task size | Plan |
|-----------|------|
| Tiny (1 file, obvious, < ~10 lines) | One-line intent → "OK?" → do it |
| Normal | Full plan below |
| Large / multi-agent | Full plan + task breakdown (T-01..) + milestones; see `agents/team-workflow.agent.md` |

Read-only work (searching, reading, explaining) needs no approval.

## Step 1 — Understand

- Restate the goal in one line.
- Read the relevant code first. Do not plan from guesses.

## Step 1b — Grill

Run `grill-me` (skip for tiny tasks): rounds of numbered questions with recommended answers until no decision is open or the user says "enough".
The confirmed decisions log feeds the plan; unconfirmed assumptions go under "Risks / open questions".

## Step 2 — Write the Plan

Template:

```md
# Plan — <task>
Goal: <one line>
In scope: <bullets>
Out of scope: <bullets>

| # | Step | Files | Done when |
|---|------|-------|-----------|
| 1 | ... | path/a.ts | test X passes |

Tests: <what proves it works>
Risks / open questions: <bullets>
Decisions needed: D1 ..., D2 ...
```

Rules:
- Steps are small and concrete. One step = one verifiable outcome.
- List every file to be created, changed, or deleted.
- Deletions and destructive commands listed explicitly.
- Tests are part of the plan, not an afterthought.
- Large plans: save to a file (session folder or `docs/plans/`), show a short version in chat.

## Step 3 — Approval Gate

- Present the plan. Wait for an explicit "yes".
- **No file edits, no commands with side effects, before approval.**
- "Just go ahead" = approval for the stated plan only.

## Step 4 — Track Progress

- Turn steps into a todo list (`pending → in_progress → done / blocked`).
- One step `in_progress` at a time per worker.
- Mark done immediately, not in batches.
- Keep a change log while working:

```md
| # | File | Change | Plan step | Why |
|---|------|--------|-----------|-----|
| 1 | src/a.ts | added validateEmail | 2 | input check |
```

## Step 5 — Plan Changes

Any deviation from the approved plan → stop and alert before doing it:

```md
PLAN CHANGE
What:   <old step> → <new step>
Why:    <reason / what was found>
Impact: <files, time, risk>
Approve? (yes / no)
```

- Small, obviously-safe deviation (typo, renamed helper): note it in the change log and report it at the end.
- Anything touching scope, files not in the plan, deletions, APIs, or data: needs approval first.

## Step 6 — Close

Run `finish-task`. It produces the final summary:
- what was done, per plan step
- every edit made after approval, with why
- deviations from the plan, with why
- follow-ups not done

## Checklist

- [ ] Goal restated; code read before planning
- [ ] Plan lists steps, files, tests, risks, deletions
- [ ] Explicit approval received before any edit
- [ ] Todos tracked; change log kept
- [ ] Every deviation alerted or logged
- [ ] `finish-task` run at the end
