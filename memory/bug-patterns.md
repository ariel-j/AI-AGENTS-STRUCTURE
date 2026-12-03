# Bug Patterns (Never Again)

- Record recurring bugs with: trigger, root cause, prevention check, test added.
- Before implementation, scan this file for related patterns.
- After fixing a bug, add one short bullet with prevention action.

## How to Use

- Agents: read this file at session start (injected by SessionStart hook).
- After every bug fix, add one entry below.
- Before implementing, ctrl+F for the area you're working in.

## Entries

- (template) [date] [area]: Trigger -> Root cause -> Prevention -> Test
- [2026-06-03] [global-agents]: Duplicate .agent.md files in prompts/ folder -> VS Code loaded them as both agents and prompts, doubling token cost -> Prevention: only .prompt.md in prompts/, .agent.md in agents/ -> Verified by listing both folders
- [2026-06-03] [global-agents]: Model routing was advisory-only (markdown text) -> Agents used whatever model was in picker -> Prevention: YAML `model:` field enforces model per agent -> Verified by checking frontmatter
