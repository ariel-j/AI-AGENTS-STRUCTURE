---
name: adr
description: 'Architecture Decision Record template and rules: when to write one, numbering, status lifecycle, where to store, how to supersede. Use when: architecture decision, technology choice, "why did we choose", design trade-off, Architect veto or vote outcome, changing an established pattern.'
---

# ADR — Architecture Decision Record

One short file per significant decision, so "why" is never lost.

## When to Write One

- Choosing a technology, framework, database, or protocol
- Changing an established pattern or module boundary
- Public API / data contract decisions
- Security or compliance trade-offs
- Any team vote outcome or Architect veto

Not for: small implementation choices (use `NOTES.md`, see `code-writing`).

## Where

- `docs/adr/NNNN-kebab-title.md` (e.g. `0007-use-postgres-for-ledger.md`)
- Numbers are sequential and never reused.
- Link the ADR from related `NOTES.md` and the PR description.

## Status Lifecycle

`Proposed` → `Accepted` | `Rejected` → later maybe `Deprecated` | `Superseded by ADR-NNNN`

ADRs are immutable once accepted; change = new ADR that supersedes the old one.

## Template

```md
# ADR-NNNN: <decision as a short title>

Status: Proposed | Accepted | Rejected | Superseded by ADR-XXXX
Date: YYYY-MM-DD
Deciders: <roles / names>

## Context
<problem, forces, constraints — facts only, 3-8 bullets>

## Options
| Option | Pros | Cons |
|--------|------|------|
| A | ... | ... |
| B | ... | ... |

## Decision
<chosen option, one paragraph max>

## Consequences
- Positive: ...
- Negative / risks: ...
- Follow-ups: ...

## Vote (if any)
<role: for/against> — total effective votes: N
```

## Checklist

- [ ] Decision is significant (not a `NOTES.md` item)
- [ ] At least 2 options compared
- [ ] Consequences include the negatives
- [ ] Status and date set; number unique
- [ ] Linked from PR and relevant `NOTES.md`
