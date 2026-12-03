---
name: code-writing
description: 'Rules for writing simple, readable, easy-to-maintain code in any language: naming, naming conventions, one-job functions, structured logs, removing noise, comments policy, error handling, and tests. Use when: writing code, implementing a feature, fixing a bug, refactoring, reviewing code quality, "clean code", "naming", "logging", "comments".'
---

# Code Writing

Code is read 10x more than written. Optimize for the next reader.

## Core Rules

- Simple beats clever. Boring code is good code.
- Smallest change that solves the task. No speculative features (YAGNI).
- Follow the patterns already in the codebase before inventing new ones.
- Use the standard library and existing dependencies before adding new ones.
- Load the language skill too: `csharp`, `dotnet`, `cpp`, `typescript`, `react`, `angular`.

## Naming

Names replace comments. If a name needs a comment, rename it.

| Kind | Rule | Good | Bad |
|------|------|------|-----|
| Function | verb + noun, says exactly what it does | `fetchUserById`, `calculateMonthlyTax` | `process`, `handle`, `doStuff` |
| Variable | what the value represents | `activeUserCount`, `orderTotalAfterDiscount` | `n`, `temp`, `data`, `obj` |
| Boolean | `is` / `has` / `can` / `should` prefix | `isExpired`, `hasAccess` | `flag`, `status`, `check` |
| Collection | plural noun | `pendingOrders` | `orderList`, `arr` |
| Constant | named meaning, no magic numbers | `MAX_LOGIN_ATTEMPTS = 3` | `if (count > 3)` |
| Class / type | noun, specific | `InvoiceCalculator` | `Manager`, `Helper`, `Utils` |

- One concept = one word across the codebase (`fetch` everywhere, not `fetch`/`get`/`load` mixed).
- No abbreviations except universal ones (`id`, `url`, `http`).
- Single letters only for short loop indexes.

### Naming Conventions by Language

| Language | Types | Functions / methods | Variables | Constants | Private fields | Files |
|----------|-------|---------------------|-----------|-----------|----------------|-------|
| C# | `PascalCase` | `PascalCase` (+`Async`) | `camelCase` | `PascalCase` | `_camelCase` | `PascalCase.cs` |
| TypeScript | `PascalCase` | `camelCase` | `camelCase` | `UPPER_SNAKE` | `camelCase` / `#x` | `kebab-case.ts` |
| C++ | `PascalCase` | `snake_case` | `snake_case` | `kPascalCase` | `snake_case_` | `snake_case.cpp` |
| Python | `PascalCase` | `snake_case` | `snake_case` | `UPPER_SNAKE` | `_snake_case` | `snake_case.py` |
| SQL | `snake_case` tables | — | `snake_case` columns | — | — | — |

Existing project conventions win over this table.

## Functions

- One function = one job. If the description needs "and", split it.
- Short: fits on one screen; extract named sub-steps.
- Max ~3-4 parameters; more → pass an object.
- Pure where possible; push I/O and mutation to the edges.
- Early return over nested `if`.
- No boolean flag parameters that switch behavior → two functions.

```ts
// Bad: two jobs, flag param
function saveUser(user: User, sendEmail: boolean) { ... }

// Good
function saveUser(user: User) { ... }
function sendWelcomeEmail(user: User) { ... }
```

## Logging

Structured logs (key/value or message templates), never string concatenation.

| Level | When |
|-------|------|
| ERROR | operation failed; include what failed + key inputs (ids, not payloads) |
| WARN | unexpected but handled (retry, fallback, degraded) |
| INFO | business events and state transitions (`order.created`, request summary) |
| DEBUG | branch decisions, intermediate values; off in production |

- Log at boundaries: request in/out, external calls, job start/end.
- Include correlation/trace id.
- Never log secrets, tokens, passwords, or PII.
- Log once per error: where it is handled, not at every layer it passes through.

## Remove Noise

Delete before delivering:
- dead code, commented-out code, unused imports/variables/params
- debug prints (`console.log`, `Console.WriteLine`, `printf`)
- `TODO` without a ticket reference
- duplicate logic → extract once (after the 2nd real copy, not before)
- comments that restate the code

## Comments Policy

Code explains *what*. Comments explain only *why*, and only when not obvious.

| Where | What goes there |
|-------|-----------------|
| Names + structure | everything about *what* the code does |
| Doc comments (`///`, JSDoc, Doxygen) | **public API only**: purpose, params, returns, throws |
| `NOTES.md` per module/folder | the *why*: design decisions, workarounds, spec/regulation refs, gotchas, ticket/ADR links |
| Inline comment | rare: a non-obvious *why* at the exact line. Prefer a pointer: `// see NOTES.md#retry-policy` |

`NOTES.md` template:

```md
# <module> notes
## Purpose
One line.
## Decisions
- <decision> — why. (ADR-00X if exists)
## Gotchas
- <non-obvious behavior> — where: `file.ts` → `functionName`
```

Update `NOTES.md` in the same change that changes the behavior it describes.

## Error Handling

- Never swallow errors. Handle, or let them bubble with context.
- Catch specific errors, not the base type.
- Expected errors → handled result; programming errors → fail loudly; external errors → retry/fallback with limits.
- Validate input at trust boundaries (API, public functions, file/user input).
- Error messages say what failed and for which id.

## Security Basics

- No hard-coded secrets; use env vars or a secrets manager.
- Parameterized queries only.
- Validate and encode external input.
- Least privilege.

## Tests

Every change ships with tests. See `writing-tests`.

## Checklist

- [ ] Names say what things are/do; no magic numbers
- [ ] Each function does one thing
- [ ] Language naming conventions followed
- [ ] Structured logs at boundaries, correct levels, no secrets/PII
- [ ] No dead code, debug prints, unused imports, stray TODOs
- [ ] Doc comments on public API only; "why" in `NOTES.md`
- [ ] Errors handled, not swallowed; input validated at boundaries
- [ ] Tests added and passing
