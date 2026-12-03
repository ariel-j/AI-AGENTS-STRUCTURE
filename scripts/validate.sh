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
  "$REPO_DIR/hooks/prompt-guard.json"
  "$REPO_DIR/instructions/talking.instructions.md"
  "$REPO_DIR/instructions/code-writing.instructions.md"
  "$REPO_DIR/instructions/workflow.instructions.md"
  "$REPO_DIR/instructions/ponytail.instructions.md"
  "$REPO_DIR/.github/copilot-instructions.md"
)

for f in "${required[@]}"; do
  if [[ ! -f "$f" ]]; then
    echo "Error: missing required file: $f"
    exit 1
  fi
done

# Skills: frontmatter present, name == folder, description 10-1024 chars.
frontmatter() { awk '{sub(/\r$/, "")} NR==1{if($0!="---")exit; next} $0=="---"{exit} {print}' "$1"; }

skill_errors=0
for skill_file in "$REPO_DIR"/skills/*/SKILL.md; do
  folder="$(basename "$(dirname "$skill_file")")"
  fm="$(frontmatter "$skill_file")"
  name="$(printf '%s\n' "$fm" | sed -n 's/^name:[[:space:]]*//p' | tr -d "\"'")"
  description="$(printf '%s\n' "$fm" | awk '
    /^description:/ { sub(/^description:[[:space:]]*/, ""); if ($0 ~ /^[>|]-?$/) { block=1; next } print; exit }
    block && /^[[:space:]]/ { sub(/^[[:space:]]+/, ""); printf "%s ", $0; next }
    block { exit }')"
  description="${description#[\'\"]}"; description="${description%[\'\"]}"
  if [[ "$name" != "$folder" ]]; then
    echo "Error: $skill_file name '$name' does not match folder '$folder'"; skill_errors=1
  fi
  if (( ${#description} < 10 || ${#description} > 1024 )); then
    echo "Error: $skill_file description length ${#description} (must be 10-1024)"; skill_errors=1
  fi
done

# Agents: every skill listed in a "## Skills" table must exist.
for agent_file in "$REPO_DIR"/agents/*.agent.md; do
  for skill in $(awk '/^## Skills/{s=1; next} s && /^(---|## )/{exit} s' "$agent_file" | sed -n 's/^| `\([a-z0-9-]*\)`.*/\1/p'); do
    if [[ ! -f "$REPO_DIR/skills/$skill/SKILL.md" ]]; then
      echo "Error: $agent_file references missing skill '$skill'"; skill_errors=1
    fi
  done
done

(( skill_errors == 0 )) || exit 1

echo "Validation passed."
