#!/usr/bin/env bash
# post-edit-check.sh — PostToolUse hook
# After file edits, checks for lint errors and feeds them back as context.
set -euo pipefail

INPUT=$(cat)

TOOL_NAME=$(echo "$INPUT" | jq -r '.tool_name // ""')

# Only run after file-editing tools
if [[ "$TOOL_NAME" != *"edit"* && "$TOOL_NAME" != *"create_file"* && "$TOOL_NAME" != *"replace"* && "$TOOL_NAME" != *"write"* ]]; then
  echo '{}'
  exit 0
fi

# Try to extract the file path from tool input
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.filePath // .tool_input.file_path // .tool_input.path // ""')

if [[ -z "$FILE_PATH" || ! -f "$FILE_PATH" ]]; then
  echo '{}'
  exit 0
fi

# Determine file type and run appropriate checker
EXT="${FILE_PATH##*.}"
LINT_OUTPUT=""

case "$EXT" in
  ts|tsx|js|jsx)
    if command -v npx &>/dev/null && [[ -f "$(dirname "$FILE_PATH")/node_modules/.bin/eslint" || -f "./node_modules/.bin/eslint" ]]; then
      LINT_OUTPUT=$(npx eslint "$FILE_PATH" --format compact 2>&1 | tail -10) || true
    fi
    ;;
  py)
    if command -v ruff &>/dev/null; then
      LINT_OUTPUT=$(ruff check "$FILE_PATH" 2>&1 | tail -10) || true
    elif command -v flake8 &>/dev/null; then
      LINT_OUTPUT=$(flake8 "$FILE_PATH" 2>&1 | tail -10) || true
    fi
    ;;
  cs)
    # C# — skip for now, dotnet build is too slow for a hook
    echo '{}'
    exit 0
    ;;
esac

if [[ -z "$LINT_OUTPUT" || "$LINT_OUTPUT" == *"0 problems"* || "$LINT_OUTPUT" == *"All checks passed"* ]]; then
  echo '{}'
  exit 0
fi

# Feed lint errors back as context
LINT_JSON=$(echo "$LINT_OUTPUT" | jq -Rs .)

cat <<EOF
{
  "hookSpecificOutput": {
    "hookEventName": "PostToolUse",
    "additionalContext": "⚠️ Lint issues detected in the file you just edited ($FILE_PATH):\n$LINT_OUTPUT\nPlease fix these before continuing."
  }
}
EOF
exit 0
