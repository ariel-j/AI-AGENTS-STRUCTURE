#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VSCODE_USER_DIR="$HOME/.config/Code/User"
COPILOT_DIR="$HOME/.copilot"
BACKUP_DIR="$HOME/.copilot-backups/$(date +%Y%m%d-%H%M%S)"

mkdir -p "$VSCODE_USER_DIR" "$COPILOT_DIR" "$BACKUP_DIR"

backup_if_exists() {
  local target="$1"
  local name
  name="$(basename "$target")"
  if [[ -e "$target" || -L "$target" ]]; then
    mv "$target" "$BACKUP_DIR/$name"
    echo "Backed up $target -> $BACKUP_DIR/$name"
  fi
}

backup_if_exists "$VSCODE_USER_DIR/agents"
backup_if_exists "$VSCODE_USER_DIR/prompts"
backup_if_exists "$VSCODE_USER_DIR/weekly-reports"
backup_if_exists "$VSCODE_USER_DIR/mcp.json"
backup_if_exists "$VSCODE_USER_DIR/scripts"
backup_if_exists "$COPILOT_DIR/hooks"

ln -s "$REPO_DIR/agents" "$VSCODE_USER_DIR/agents"
ln -s "$REPO_DIR/prompts" "$VSCODE_USER_DIR/prompts"
ln -s "$REPO_DIR/weekly-reports" "$VSCODE_USER_DIR/weekly-reports"
ln -s "$REPO_DIR/mcp.json" "$VSCODE_USER_DIR/mcp.json"
ln -s "$REPO_DIR/scripts/weekly-ai-upgrade.sh" "$VSCODE_USER_DIR/scripts/weekly-ai-upgrade.sh"
ln -s "$REPO_DIR/hooks" "$COPILOT_DIR/hooks"

echo "Installed global AI team from: $REPO_DIR"
echo "Backup location: $BACKUP_DIR"
