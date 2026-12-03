#!/usr/bin/env bash
# safety-check.sh — PreToolUse hook
# Blocks destructive terminal commands. Returns JSON to deny or allow.
set -euo pipefail

# Read JSON input from stdin
INPUT=$(cat)

TOOL_NAME=$(echo "$INPUT" | jq -r '.tool_name // ""')

# Only check terminal/shell tool invocations
if [[ "$TOOL_NAME" != *"terminal"* && "$TOOL_NAME" != *"shell"* && "$TOOL_NAME" != *"bash"* && "$TOOL_NAME" != *"run_in_terminal"* ]]; then
  # Not a terminal tool — allow
  echo '{}'
  exit 0
fi

# Extract the command being run
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command // .tool_input.input // ""')

# Destructive patterns to block
BLOCKED_PATTERNS=(
  '^rm\b'
  '^rmdir\b'
  '^unlink\b'
  'rm\s+-rf'
  '^git\s+clean\b'
  '^git\s+reset\s+--hard'
  '^git\s+checkout\s+--\s+'
  '^git\s+push\s+.*--force'
  '^docker\s+system\s+prune'
  '^docker\s+rm\b'
  '^docker\s+rmi\b'
  '^kubectl\s+delete\b'
  '^kubectl\s+drain\b'
  '^helm\s+uninstall\b'
  '^terraform\s+destroy'
  '^terraform\s+apply'
  'DROP\s+TABLE'
  'DROP\s+DATABASE'
  'TRUNCATE\s+'
)

for pattern in "${BLOCKED_PATTERNS[@]}"; do
  if echo "$COMMAND" | grep -qiE "$pattern"; then
    cat <<EOF
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Safety policy: destructive command blocked ('$pattern' matched). Ask Ariel for manual approval.",
    "additionalContext": "This command matches a destructive pattern in the global safety policy. If you need to run it, ask the user to execute it manually."
  }
}
EOF
    exit 0
  fi
done

# Allow everything else
echo '{}'
exit 0
