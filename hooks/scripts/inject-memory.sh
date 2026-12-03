#!/usr/bin/env bash
# inject-memory.sh — SessionStart hook
# Injects bug patterns and regression blacklist into every new session.
set -euo pipefail

# Resolve symlinks (~/.copilot/hooks -> repo/hooks) so this finds the repo's memory/ folder.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
MEMORY_DIR="$SCRIPT_DIR/../../memory"
BUG_PATTERNS="$MEMORY_DIR/bug-patterns.md"
REGRESSION="$MEMORY_DIR/regression-blacklist.md"

# Build context from memory files
CONTEXT=""

if [[ -f "$BUG_PATTERNS" ]]; then
  # Extract just the entries section (skip headers/instructions)
  ENTRIES=$(sed -n '/^## Entries/,/^## /{ /^## Entries/d; /^## /d; p; }' "$BUG_PATTERNS" | grep -v "^$" | grep -v "(template)" | head -20)
  if [[ -n "$ENTRIES" ]]; then
    CONTEXT+="KNOWN BUG PATTERNS (avoid repeating these):\n$ENTRIES\n\n"
  fi
fi

if [[ -f "$REGRESSION" ]]; then
  ENTRIES=$(sed -n '/^## Entries/,/^## /{ /^## Entries/d; /^## /d; p; }' "$REGRESSION" | grep -v "^$" | grep -v "(template)" | head -20)
  if [[ -n "$ENTRIES" ]]; then
    CONTEXT+="REGRESSION BLACKLIST (never break these):\n$ENTRIES\n\n"
  fi
fi

if [[ -z "$CONTEXT" ]]; then
  echo '{}'
  exit 0
fi

# Escape for JSON
CONTEXT_JSON=$(echo -e "$CONTEXT" | jq -Rs .)

cat <<EOF
{
  "hookSpecificOutput": {
    "hookEventName": "SessionStart",
    "additionalContext": $CONTEXT_JSON
  }
}
EOF
exit 0
