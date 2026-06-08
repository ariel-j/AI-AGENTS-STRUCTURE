# AI Agent Team (Global Source of Truth)

This repository is the canonical source for your global Copilot team setup.

## Layout

- `agents/`: global custom agents (`*.agent.md`)
- `prompts/`: reusable prompts (`*.prompt.md`)
- `hooks/`: safety and quality hooks loaded from `~/.copilot/hooks`
- `scripts/install-global.sh`: installs symlinks to global paths with backups
- `scripts/validate.sh`: validates structure and required files
- `memory/`: optional workflow memory docs for this repo

## Current Global Targets

- `~/.config/Code/User/agents` -> `agents/`
- `~/.config/Code/User/prompts` -> `prompts/`
- `~/.copilot/hooks` -> `hooks/`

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
- Restart VS Code window after large updates if changes do not appear immediately.
