---
description: 'Core code rules for every code file. Full rules in the code-writing skill.'
applyTo: '**/*.{cs,csproj,cpp,cc,cxx,h,hpp,ts,tsx,js,jsx,mjs,cjs,py,go,java,kt,rs,sql,sh,ps1}'
---

# Code Writing (core)

Load the `code-writing` skill (`~/.copilot/skills/code-writing/SKILL.md`) plus the matching language skill for full rules.

- Simple, boring, easy to maintain. Follow existing codebase patterns.
- Names say what things are/do; follow the language naming convention; no magic numbers.
- One function = one job; early returns; no boolean flag params.
- Structured logs at boundaries with correct levels; never log secrets or PII.
- Remove noise: dead code, commented-out code, debug prints, unused imports, stray TODOs.
- Comments only for non-obvious *why*. Doc comments on public API only. Design "why" goes in the module's `NOTES.md`.
- Never swallow errors; validate input at trust boundaries.
- Every change ships with tests (`writing-tests` skill).
