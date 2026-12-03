---
name: code-review
description: 'One shared code review checklist, severity scale, and verdict format for all three review gates (Tester, Code Reviewer, Architect). Use when: reviewing a PR, reviewing a diff, "review this", "LGTM?", review gate, self-review before handoff.'
---

# Code Review

Same checklist and format for every gate, so verdicts are comparable.

## Input

Review the diff (`git diff <base>...HEAD`), not whole files. Open full files only for context.
Know first: what the change should do (plan / PR description) and its risk level.

## Severity

| Level | Meaning | Blocks merge |
|-------|---------|--------------|
| CRITICAL | bug, security hole, data loss, outage risk | yes |
| MAJOR | logic error, missing error handling, missing tests, perf problem | yes |
| MINOR | edge case, unclear naming, small missing test | recommended |
| SUGGESTION | preference, alternative | no |

## Passes

| # | Pass | Look for |
|---|------|----------|
| 1 | Correctness | logic, edge cases, null, off-by-one, async misuse |
| 2 | Security | injection, authz gaps, secrets, unvalidated input, data exposure |
| 3 | Tests | present, meaningful, fail without the change (see `writing-tests`) |
| 4 | Errors + logs | failures handled, structured logs, no secrets (see `code-writing`) |
| 5 | Performance | N+1, blocking calls, needless allocations, hot loops |
| 6 | Readability | names, one-job functions, noise, comments policy (see `code-writing`) |
| 7 | Consistency | follows codebase patterns and language skill |
| 8 | Contracts | public API / schema / config backward compatible (see `api-design`) |
| 9 | Scope | matches the approved plan; no unrelated changes |

## Gate Focus

| Gate | Primary passes | Extra |
|------|----------------|-------|
| Tester | 3, 1 | tests run green; coverage of new behavior; E2E for user-facing flows |
| Code Reviewer | 1, 4, 5, 6, 7 | line-level |
| Architect | 2, 8, 9, 7 | patterns, boundaries, ADR needed? (`adr`) |

## Rules

- Every finding has a concrete fix (code or exact instruction).
- Separate required (CRITICAL/MAJOR) from optional.
- Style issues a linter can catch → fix the linter config, don't comment.
- Don't redesign the feature inside a review; open a separate discussion.
- Name at least one thing done well.

## Report Format

```md
## Review — <gate> — <PR/branch>
Verdict: APPROVE | APPROVE WITH CHANGES | REQUEST CHANGES

| # | Sev | File:line | Issue | Fix |
|---|-----|-----------|-------|-----|
| 1 | MAJOR | src/a.ts:42 | ... | ... |

Good: <1-2 specific things>
Required before merge:
- [ ] #1
```

## Checklist

- [ ] Read the plan / PR description first
- [ ] All 9 passes done (gate focus deeper)
- [ ] Every finding has severity + fix
- [ ] Clear verdict
