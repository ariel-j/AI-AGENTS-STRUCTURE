# Global AI Agent Rules & Governance (Gem-Team & Copilot)

This document merges the custom Refua sprint workflow rules with the Awesome Copilot conventions. It governs how all agents, skills, hooks, and workflows are structured, implemented, and reviewed.

---

## 1. The Core Team & Activation Map

Our multi-agent team comprises 14 specialist personas. When a task starts, ownership is assigned according to the primary role, and reviews are mandated by secondary roles:

| Task Type | Primary Role | Required Review Roles |
|---|---|---|
| **Architecture / System Design** | Architect (3 votes) | Code Reviewer, Tester |
| **Backend / API / Business Logic** | Backend | Code Reviewer, Tester, Architect |
| **Frontend / UI / UX** | Frontend | Tester, Code Reviewer, Architect |
| **Infra / CI/CD / Networking** | DevOps | Security, Code Reviewer, Architect |
| **Security Hardening** | Security | Pentester, Code Reviewer, Architect |
| **Offensive Testing / Auditing** | Pentester | Security, Architect |
| **DB Schema / Queries / Migrations** | DB Expert | Backend, Architect |
| **Data / Observability / Dashboards** | Data Engineer | SRE, Architect |
| **Reliability / SLOs / Incidents** | SRE | DevOps, Architect |
| **AI / ML / Prompt Systems** | ML/AI Engineer | Code Reviewer, Architect |
| **Documentation / Runbooks** | Tech Writer | Architect |
| **Test Strategy / Automation** | Tester | Architect |

*Conflict Rule:* If role owners disagree, the team votes (voting threshold is **5 effective votes**; Architect veto applies for architectural violations).

---

## 2. Branch & Git Policy

All implementation work must run on a dedicated branch per agent.
* **Format:** `<agent-name>-<feature-slug>`
* *Examples:* `backend-expert-add-loan-rpc`, `frontend-expert-dashboard-recharts`
* **Rule:** Never commit directly on `main` or `dev` branches. One feature/fix per branch.

---

## 3. Sprint Planning & Execution Loop

Full process (phases, votes, templates): [`agents/team-workflow.agent.md`](agents/team-workflow.agent.md) — the governance source of truth.

* **Per task:** `planning` → approve → implement → `finish-task` (skills).
* **No code without tests and structured logs.**
* **Three-gate review before PR:** Tester → Code Reviewer → Architect (`code-review` skill).
* **Ariel is the sole merge authority.**

---

## 4. Awesome Copilot Resource Conventions

Ensure any custom agents, instructions, skills, or hooks added to this team follow these formatting guidelines:

### Agent Files (`*.agent.md`)
* Must contain frontmatter with a single-quoted `description`, `name`, `model` (strongly recommended), and `tools` array.
* File name must be lowercase with hyphens.

### Instruction Files (`*.instructions.md`)
* Must have a `description` field (wrapped in single quotes) and `applyTo` field specifying target file patterns (e.g. `'**.js, **.ts'`).
* Global instructions live in `instructions/` — symlinked to `~/.copilot/instructions/` by `install-global.sh`.

### Agent Skills (`skills/*/SKILL.md`)
* Folder name must match the skill `name` field in the frontmatter.
* Contains a single-quoted `description` (10-1024 chars).
* Supporting assets (scripts, templates) go inside subfolders: `scripts/`, `references/`, `resources/`, or `examples/`.

### Hook Folders (`hooks/*/`)
* Must contain a `README.md` file with `name` and `description` frontmatter.
* Must include a `hooks.json` specifying hook triggers (e.g., `SessionStart`, `PreToolUse`, `PostToolUse`, `UserPromptSubmit`).

---

## 5. Token-Saving Agents & Modes

These agents and instructions reduce token consumption and improve prompt quality.

| Name | File | Type | Purpose |
|---|---|---|---|
| **Caveman Mode** | `agents/caveman-mode.agent.md` | Agent | Terse, minimal-word responses. 50–70% fewer tokens. Activate when you want fast, no-fluff output. |
| **Ponytail** | `agents/ponytail.agent.md` | Agent | Lazy senior dev mode. YAGNI-first, minimum viable code, no unsolicited abstractions. Source: DietrichGebert/ponytail. |
| **Prompt Optimizer** | `agents/prompt-optimizer.agent.md` | Agent | Rewrites prompts for clarity, precision, and token efficiency before execution. |
| **Talking** | `instructions/talking.instructions.md` | Instruction | Global `applyTo: '**'` — short, direct answers; numbered questions; push back plainly. |
| **Code Writing (core)** | `instructions/code-writing.instructions.md` | Instruction | `applyTo` code files — core code rules; full rules in the `code-writing` skill. |
| **Workflow** | `instructions/workflow.instructions.md` | Instruction | Global `applyTo: '**'` — plan → approve → implement → finish; points to skills. |
| **Ponytail Instructions** | `instructions/ponytail.instructions.md` | Instruction | Global `applyTo: '**'` instruction — enforces lazy-senior-dev minimal code discipline. |
| **Prompt Reinterpret** | `prompts/prompt-reinterpret.instructions.md` | Global Instruction | Silently optimizes every user prompt before execution. Auto-runs on all requests. |
| **Sprint Workflow** | `prompts/sprint-workflow.instructions.md` | Global Instruction | Sprint task tracking; links to `agents/team-workflow.agent.md`. |
| **Repo Instructions** | `.github/copilot-instructions.md` | Repo Instruction | Always-on: team governance + ponytail + talking defaults. Loaded by Copilot on every chat in this repo. |

### When to Use Each

- **Normal work**: `talking` + `workflow` + `sprint-workflow` + `prompt-reinterpret` always active (global instructions)
- **Want even fewer words**: switch to `@Caveman Mode` agent
- **Want minimum code**: switch to `@Ponytail` agent or load `ponytail.instructions.md`
- **Refining a prompt**: use `@Prompt Optimizer` agent before sending complex requests
- **Context ≥ 50%** (`node scripts/ctx-check.mjs`): use the `handoff` skill, save to `handoffs/`, restart fresh from the file; `@Prompt Optimizer` can compress it further

---

## 6. Skills

Location: `skills/<name>/SKILL.md`, linked to `~/.copilot/skills/` by `install-global.sh`. Loaded on demand when the task matches the skill description. Each agent lists its skills in a `## Skills` section.

| Group | Skills |
|---|---|
| **Workflow** | `planning`, `grill-me`, `finish-task`, `handoff`, `daily-workflow`, `git-workflow`, `adr` |
| **Code** | `code-writing`, `refactoring`, `debugging`, `code-review` |
| **Writing** | `writing` |
| **Backend** | `csharp`, `dotnet`, `cpp`, `api-design` |
| **Frontend** | `typescript`, `react`, `angular`, `accessibility`, `frontend-design`, `ui-ux-pro-max` |
| **Testing** | `writing-tests`, `unit-testing-frameworks`, `integration-testing`, `e2e-testing`, `playwright`, `pairwise-testing`, `performance-testing`, `flaky-tests`, `linting` |
| **Architecture** | `senior-architect`, `adr`, `api-design` |

Rule: always-on behavior → instruction file; on-demand know-how → skill.
