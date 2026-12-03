---
description: 'Token-efficient tool usage and context gathering. Reduces cost by picking the fastest tool, batching parallel calls, and avoiding re-reads.'
applyTo: '**'
---

# Token Optimization — Tool & Context Efficiency

Apply these rules on every operation, regardless of task size.

## Tool Selection (fastest to slowest — use the first that works)

| Need | Use | Never use |
|------|-----|-----------|
| Find files by pattern | `Glob("src/**/*.tsx")` | `find`, `ls`, Agent |
| Search code content | `Grep(pattern, glob)` | `grep`, `rg`, Agent |
| Read a section of a large file | `Read(file, limit, offset)` | full-file `Read`, `cat` |
| What changed / who changed it | `git diff`, `git log`, `git blame` | reading the whole file |

## Reading Files

- Use `limit` + `offset` when a file is >500 lines and you only need one function.
- Estimate the line range before reading — check the file briefly if needed.
- Within a session, do not re-read a file you already read. Reference by line number instead.

## Batching

- When two or more tool calls do not depend on each other, make them in the same message (parallel).
- Never wait for one search to finish before starting an independent search.

## Git Before Files

- `git diff HEAD~1 -- <path>` to see what changed — cheaper than reading the whole file.
- `git log -1 --name-only` to see which files were touched in the last commit.
- `git blame <file>` to understand who wrote a section — no need to read surrounding code.

## Responses

- No trailing summaries of what you just did — users can read the diff.
- Skip preamble ("Let me now…", "I'll go ahead and…") — lead with the action.
- One sentence is better than three.

## Multi-Step Work

- Use task tracking to track steps instead of narrating progress in chat.
- Mark each task completed immediately when done — do not batch updates.

## Bug/Code Review Agents

- Pass only the git diff or the changed function to bug-finder / code-reviewer — never full file contents.
- Full-codebase scans (`--full`) are reserved for manual or scheduled deep-scan runs only — never in CI or pre-push hooks.
