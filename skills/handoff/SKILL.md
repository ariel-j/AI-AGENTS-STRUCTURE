---
name: handoff
description: 'Template for a compact handoff summary when context reaches 50%, when switching agents, or when pausing work, so a fresh conversation can continue without re-reading everything. Use when: "handoff", "summarize for a new chat", context getting long, switching agent, pausing a task, end of session.'
---

# Handoff

A new conversation must be able to continue from this summary alone.

## When

- Context ≥ 50%: `node scripts/ctx-check.mjs` prints `HANDOFF NOW` (it reads your own context from the Copilot log).
- Passing work to another agent.
- Pausing a task mid-way.

## Rules

- Facts only; no narration of how we got here.
- Exact paths, commands, branch names, ids.
- Decisions with their reason (one line each).
- What is verified vs assumed — say which.
- Max ~40 lines. Link files instead of pasting them.
- Save to `handoffs/<TASK-ID>-<role>-<n>.md` (gitignored), then stop and reply `HANDOFF <path>`.

## Template

```md
# Handoff — <task> — <date>

## Goal
<one line>

## State
Branch: <name>   Plan: <path>   Step: <n>/<N>

## Done
- <step> — <files> — verified: <test/command>

## In progress
- <step> — what's left

## Next
1. <concrete next action>
2. ...

## Decisions
- <decision> — why

## Open questions / blockers
- ...

## Key files
- <path> — <role>

## Commands
- build: `...`   test: `...`   lint: `...`
```

## Resume

A fresh agent starts with: "Continue from handoff <path>" (the orchestrator restarts a subagent; `scripts/team-run.sh` restarts the orchestrator). First action: read the plan + handoff, confirm the next step, then continue under `planning` rules.

## Checklist

- [ ] Goal, state, done, next filled
- [ ] Decisions with reasons
- [ ] Verified vs assumed marked
- [ ] Paths and commands exact
- [ ] Saved and path shown
