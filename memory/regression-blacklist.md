# Regression Blacklist

Purpose: list behaviors that must never regress.

## Rules

- Every listed item needs at least one test assertion or manual check step.
- If a regression appears, add root cause and guardrail.

## How to Use

- Agents: read this file at session start (injected by SessionStart hook).
- If a regression appears, add root cause + guardrail immediately.
- Every entry must have a verification step (test or manual check).

## Entries

- (template) [area] [expected behavior] [guardrail]
- [global-workflow] Architect and code-reviewer agents must NOT edit files -> `tools:` restricted to read-only set in YAML frontmatter
- [global-workflow] Only Ariel merges -> No agent has git push auto-approved; `git push` requires manual terminal approval
- [global-workflow] Destructive commands (rm, git reset --hard, docker prune) must be blocked -> PreToolUse hook in ~/.copilot/hooks/safety-policy.json
- [global-workflow] Every session must load bug-patterns + regression-blacklist -> SessionStart hook injects memory context
