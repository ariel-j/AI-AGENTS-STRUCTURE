#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VSCODE_USER_DIR="$HOME/.config/Code/User"
COPILOT_DIR="$HOME/.copilot"
JETBRAINS_COPILOT_DIR="$HOME/.config/github-copilot/intellij"
BACKUP_DIR="$HOME/.copilot-backups/$(date +%Y%m%d-%H%M%S)"

mkdir -p "$VSCODE_USER_DIR" "$COPILOT_DIR" "$BACKUP_DIR"
backup_if_exists() {
  local target="$1"
  local name
  local parent
  parent="$(basename "$(dirname "$target")")"
  name="${parent#.}-$(basename "$target")"
  if [[ -e "$target" || -L "$target" ]]; then
    mv "$target" "$BACKUP_DIR/$name"
    echo "Backed up $target -> $BACKUP_DIR/$name"
  fi
}

# VS Code reads user agents from ~/.copilot/agents; a second link here lists every agent twice.
backup_if_exists "$VSCODE_USER_DIR/agents"

# target in repo -> global location (JetBrains Copilot, Copilot CLI and VS Code read ~/.copilot)
links=(
  "prompts|$VSCODE_USER_DIR/prompts"
  "weekly-reports|$VSCODE_USER_DIR/weekly-reports"
  "mcp.json|$VSCODE_USER_DIR/mcp.json"
  "settings.json|$VSCODE_USER_DIR/settings.json"
  "scripts/weekly-ai-upgrade.sh|$VSCODE_USER_DIR/scripts/weekly-ai-upgrade.sh"
  "mcp.json|$JETBRAINS_COPILOT_DIR/mcp.json"
  "agents|$COPILOT_DIR/agents"
  "skills|$COPILOT_DIR/skills"
  "instructions|$COPILOT_DIR/instructions"
  "prompts|$COPILOT_DIR/prompts"
  "hooks|$COPILOT_DIR/hooks"
)

for link in "${links[@]}"; do
  source_path="$REPO_DIR/${link%%|*}"
  target_path="${link##*|}"
  [[ "$(readlink "$target_path" || true)" == "$source_path" ]] && continue
  backup_if_exists "$target_path"
  mkdir -p "$(dirname "$target_path")"
  ln -s "$source_path" "$target_path"
done

rmdir "$BACKUP_DIR" 2>/dev/null || true
echo "Installed global AI team from: $REPO_DIR"
echo "Backup location: $BACKUP_DIR"
