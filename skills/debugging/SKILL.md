---
name: debugging
description: 'Systematic debugging: reproduce, isolate, find the root cause, fix, add a regression test. No blind patches. Use when: bug, error, exception, crash, "not working", "why does", failing test, unexpected behavior, regression, production issue investigation.'
---

# Debugging

Find the cause before touching the code. A fix without a cause is a guess.

## Steps

| # | Step | Output |
|---|------|--------|
| 1 | Reproduce | exact steps / command / input that fails, every time |
| 2 | Capture | full error, stack trace, logs, versions, environment |
| 3 | Narrow | smallest input + smallest code path that still fails |
| 4 | Hypothesize | 1-3 ranked causes, each with how to prove/disprove it |
| 5 | Prove | evidence for the root cause (log, debugger, failing test) |
| 6 | Fix | smallest change at the root cause |
| 7 | Regression test | test that failed before the fix, passes after |
| 8 | Sweep | same pattern elsewhere? (`grep`) — report, fix if in scope |

Skip no steps. If step 1 fails (cannot reproduce) → gather more data, don't fix.

## Techniques

| Situation | Technique |
|-----------|-----------|
| Worked before | `git bisect` / `git log -p -- <file>` |
| Large input fails | binary-search the input |
| Large code path | binary-search with logs or breakpoints |
| Intermittent | loop the test 50x; check timing, shared state, order (see `flaky-tests`) |
| Only in prod | compare config, data, versions, env vars; read logs/traces first |
| Wrong value | trace the value backward from where it's wrong to where it's set |
| Exception | read the full stack trace bottom-up; first frame in our code |

## Rules

- Read the actual error message fully before anything else.
- Change one thing at a time; revert experiments that didn't help.
- Fix the cause, not the symptom (no `try/catch` to hide it, no `null` checks to dodge it, no retries to mask it).
- Temporary debug logs are removed before finishing.
- If the fix is outside the approved plan → `planning` change alert.
- Record the root cause: commit message, and `memory/bug-patterns.md` if it's a repeatable pattern.

## Report Format

```md
Bug: <one line>
Repro: <steps>
Root cause: <what and where — file + function>
Fix: <what changed>
Test: <test name>
Same pattern elsewhere: <none / list>
```

## Checklist

- [ ] Reproduced reliably
- [ ] Root cause proven with evidence
- [ ] Fix at the root, minimal
- [ ] Regression test fails before, passes after
- [ ] Debug code removed
- [ ] Similar occurrences checked
