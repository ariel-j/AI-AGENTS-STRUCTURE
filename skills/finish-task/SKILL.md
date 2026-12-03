---
name: finish-task
description: 'How to finish a task: verify the approved plan was implemented fully and correctly, nothing missed, nothing extra, tests and lint pass, no leftovers, docs updated, then a short final report of edits and why. Use when: "done", "finish", "wrap up", "are we done", before handing off, before review, before PR.'
---

# Finish Task

"Done" means verified, not "I wrote it".

## Step 1 — Plan vs Reality

Walk the approved plan step by step against the actual diff (`git diff`, change log).

| Plan step | Status | Evidence |
|-----------|--------|----------|
| 1 ... | done / partial / skipped | file + test name |

- Every step: done, or explained.
- Every changed file: belongs to a plan step, or is a reported deviation.
- Nothing extra slipped in (unrelated refactors, formatting churn).

## Step 2 — Verify

Run, don't assume:
- [ ] Build passes
- [ ] Tests pass (new + existing affected ones)
- [ ] Lint / format clean (see `linting`)
- [ ] New behavior covered by at least one test that fails without the change
- [ ] Manual check of the main path when there is UI or CLI output

If something fails: fix it, or report it clearly. Never claim done with red checks.

## Step 3 — Leftovers

- [ ] No debug prints, commented-out code, stray TODOs
- [ ] No temp/scratch files, test artifacts, local config left behind
- [ ] No secrets or credentials in the diff
- [ ] Background processes stopped

## Step 4 — Docs

- [ ] `NOTES.md` / README updated where behavior changed
- [ ] Public API doc comments match the code
- [ ] Config / env var changes documented

## Step 5 — Final Report

Short. Format:

```md
## Done — <task>
Plan: <N>/<N> steps done

Edits (after approval):
| File | Change | Why |
|------|--------|-----|

Deviations from plan:
- <what> — why

Verified: build ✓ tests ✓ (X passed) lint ✓
Not done / follow-ups:
- <item>
```

No narration. No repeating the plan. Only what changed, why, and what is left.

## Checklist

- [ ] Every plan step accounted for
- [ ] Every changed file justified
- [ ] Build, tests, lint actually run and green
- [ ] Leftovers removed
- [ ] Docs updated
- [ ] Final report delivered
