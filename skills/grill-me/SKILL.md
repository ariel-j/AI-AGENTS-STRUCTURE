---
name: grill-me
description: 'Interview the user in rounds of numbered questions, each with a recommended answer, until every decision in a plan or idea is settled. Runs before every plan except tiny tasks. Use when: planning, "grill me", "stress-test this", "challenge my idea", "what am I missing", before writing a plan, unclear requirements.'
---

# Grill Me

Close the gap between what the user wants and what gets built, before planning.
Inspired by `mattpocock/skills` → `grilling`.

## When

| Task | Grill? |
|------|--------|
| Tiny (1 file, a few obvious lines) | no — one-line intent, go |
| Normal / large plan | yes — runs inside `planning`, before the plan is written |
| Any idea, decision, design | yes, on request (`/grill`) |

## Method

Map the work as a **decision tree**: each decision opens the decisions that depend on it.

1. Read the code / context first. Facts are your job: look them up (files, tools, docs), never ask the user for them.
2. Find the **frontier**: open decisions whose prerequisites are already settled.
3. Ask the whole frontier in one round. Skip questions that depend on an answer still open — they go in a later round.
4. Wait for answers. Update the tree, recompute the frontier, next round.
5. Stop when the frontier is empty, or the user says "enough" / "go".

Decisions are the user's. Never answer them silently.

## Round Format

```md
**Round N**

1. **<title>** — <question; options if any>
   → Recommended: <answer + one-line why>

2. **<title>** — <question>
   → Recommended: <answer>

Reply by number. "yes" = accept all recommendations.
```

- Word each question so "yes" accepts the recommendation.
- One decision per question. No compound questions.
- Push back when an answer conflicts with an earlier one, the code, or a team rule.
- Cover what usually bites: scope edges, inputs/limits, errors and failure modes, data/compatibility, security, tests, rollout, what is explicitly out of scope.

## Stopping Early

If the user says "enough" before the frontier is empty, list what is still open as explicit assumptions:

```md
Assumptions (not confirmed):
- A1 <open decision> → assuming <recommended answer>
```

These go into the plan under "Risks / open questions".

## Output

When done, show the decisions log and ask for confirmation before `planning` writes the plan:

```md
**Decisions**
| # | Decision | Answer | Source |
|---|----------|--------|--------|
| D1 | ... | ... | user / recommended / assumption |

Shared understanding reached? (yes / no)
```

## Checklist

- [ ] Context read; facts looked up, not asked
- [ ] Questions asked in frontier rounds, numbered, each with a recommendation
- [ ] Conflicts pushed back on
- [ ] Stopped at empty frontier or user "enough" (assumptions listed)
- [ ] Decisions log confirmed before planning
