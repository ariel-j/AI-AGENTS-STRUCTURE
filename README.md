# AI Agent Team (Global Source of Truth)

This repository is the canonical source for your global Copilot team setup.

## Layout

- `agents/`: global custom agents (`*.agent.md`)
- `prompts/`: reusable prompts (`*.prompt.md`: `/plan`, `/grill`, `/finish`) and global instructions
- `instructions/`: always-on global instructions (`*.instructions.md`)
- `skills/`: on-demand skills (`<name>/SKILL.md`) — see `AGENTS.md` section 6
- `hooks/`: safety and quality hooks loaded from `~/.copilot/hooks`
- `scripts/install-global.sh`: installs symlinks to global paths with backups
- `scripts/validate.sh`: validates structure and required files
- `memory/`: bug patterns, regression blacklist, workflow summary (source of truth: `agents/team-workflow.agent.md`)

## Current Global Targets

| Global location | Repo source | Used by |
|---|---|---|
| `~/.copilot/agents` | `agents/` | VS Code, JetBrains, Copilot CLI |
| `~/.copilot/skills` | `skills/` | VS Code, JetBrains, Copilot CLI |
| `~/.copilot/instructions` | `instructions/` | VS Code, JetBrains |
| `~/.copilot/prompts` | `prompts/` | JetBrains, Copilot CLI |
| `~/.copilot/hooks` | `hooks/` | VS Code (via `chat.hookFilesLocations`) |
| `~/.config/Code/User/prompts` | `prompts/` | VS Code |
| `~/.config/Code/User/settings.json` | `settings.json` | VS Code |
| `~/.config/Code/User/mcp.json` | `mcp.json` | VS Code |
| `~/.config/github-copilot/intellij/mcp.json` | `mcp.json` | JetBrains |

This repo is the single source of truth: every target above is a symlink. Edit here only.
No `~/.config/Code/User/agents` link: VS Code already reads `~/.copilot/agents`, a second link lists every agent twice.
`install-global.sh` backs up anything it replaces to `~/.copilot-backups/<timestamp>/`; snapshots also live in `backups/`.

## Bootstrap

```bash
cd ~/Documents/ai-agent-team
chmod +x scripts/install-global.sh scripts/validate.sh
./scripts/validate.sh
./scripts/install-global.sh
```

## Update Workflow

```bash
cd ~/Documents/ai-agent-team
./scripts/validate.sh
git add .
git commit -m "Update agents/prompts/hooks"
git push
```

## Notes

- Keep `*.agent.md` only in `agents/`.
- Keep `*.prompt.md` only in `prompts/`.
- Skill folder name must equal its `name` frontmatter; `validate.sh` checks it.
- Restart VS Code window after large updates if changes do not appear immediately.
