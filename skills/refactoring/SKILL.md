---
name: refactoring
description: 'Safe refactoring: tests first, behavior-preserving steps, small commits, no mixing refactors with features. Common refactorings and when to stop. Use when: "refactor", "clean up", "simplify", "extract", "rename", "split this", reducing duplication, improving structure without changing behavior.'
---

# Refactoring

Change structure, never behavior. Prove it with tests.

## Rules

- Tests green before you start. No tests → write characterization tests first.
- Refactor and feature work go in separate commits (ideally separate PRs).
- Tiny steps; run tests after each.
- Commit after each green step (`refactor(scope): ...`).
- Public API / schema / config unchanged unless the plan says otherwise (see `api-design`).
- Stop when the goal of the plan is met. No "while I'm here".
- Prefer IDE / tool refactorings (rename, extract, move) over manual edits.

## Steps

1. Define the goal: what gets easier after this? (readability, testability, removing duplication)
2. Lock behavior: run tests; add characterization tests for uncovered paths.
3. Apply one refactoring.
4. Run tests. Green → commit. Red → revert, take a smaller step.
5. Repeat until the goal is met.
6. `finish-task`.

## Common Refactorings

| Smell | Refactoring |
|-------|-------------|
| Long function | Extract function (named sub-steps) |
| Function does 2 things | Split function |
| Unclear name | Rename |
| Deep nesting | Guard clauses / early return |
| Boolean flag param | Split into two functions |
| Long parameter list | Introduce parameter object |
| Duplicate code (2+ real copies) | Extract shared function |
| Magic number | Named constant |
| Big class | Extract class by responsibility |
| `switch` on type repeated | Polymorphism / lookup table |
| Dead code | Delete |

## Characterization Test

Captures current behavior, even if it looks wrong:

```ts
it('formatPrice keeps current rounding (characterization)', () => {
  expect(formatPrice(10.005)).toBe('10.01');
});
```

If current behavior is a bug → report it; fix in a separate `fix:` change.

## Checklist

- [ ] Tests green before and after every step
- [ ] Characterization tests added where coverage was missing
- [ ] No behavior change; no public contract change
- [ ] Separate commits from feature work
- [ ] Stopped at the planned goal
