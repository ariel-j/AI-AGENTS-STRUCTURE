#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

bad_agents_in_prompts="$(find "$REPO_DIR/prompts" -type f -name "*.agent.md" -print || true)"
bad_prompts_in_agents="$(find "$REPO_DIR/agents" -type f -name "*.prompt.md" -print || true)"

if [[ -n "$bad_agents_in_prompts" ]]; then
  echo "Error: .agent.md files found in prompts/:"
  echo "$bad_agents_in_prompts"
  exit 1
fi

if [[ -n "$bad_prompts_in_agents" ]]; then
  echo "Error: .prompt.md files found in agents/:"
  echo "$bad_prompts_in_agents"
  exit 1
fi

required=(
  "$REPO_DIR/hooks/safety-policy.json"
  "$REPO_DIR/hooks/post-edit-quality.json"
  "$REPO_DIR/hooks/session-context.json"
)

for f in "${required[@]}"; do
  if [[ ! -f "$f" ]]; then
    echo "Error: missing required file: $f"
    exit 1
  fi
done

echo "Validation passed."
