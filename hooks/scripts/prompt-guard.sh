#!/usr/bin/env bash
# prompt-guard.sh — UserPromptSubmit hook
# Merged "smart gate": block junk prompts, skip trivial ones, nudge substantial
# ones with a locally-optimized rewrite via Ollama. Degrades gracefully.
#
# Output contract (UserPromptSubmit supports common fields ONLY):
#   {"continue":false,"stopReason":"..."}  -> block the prompt
#   {"systemMessage":"..."}                -> advisory note (prompt still runs)
#   {}                                     -> allow, silent
set -euo pipefail

# ─────────────────────────────────────────────────────────────────────────────
# CONFIG — tune behaviour here, no need to touch logic below
# ─────────────────────────────────────────────────────────────────────────────
ENFORCE_REQUIRED_MODES=true  # hard-block prompts missing required mode markers
REQUIRED_MODE_A="caveman"
REQUIRED_MODE_B="ponytail"
# Accept these as equivalents for REQUIRED_MODE_B in case naming differs.
REQUIRED_MODE_B_ALIASES='ponytail|prompt-reinterpret|reinterpret|re-interpret'

MIN_WORDS=2                 # below this => block as too vague (Stage 1)
NUDGE_MIN_WORDS=6           # below this => skip LLM, allow silently (Stage 2)
OLLAMA_URL="http://localhost:11434/api/generate"
MODEL="qwen2.5-coder:7b"
OLLAMA_TIMEOUT=8            # seconds; on timeout we allow silently
MAX_NUDGE_CHARS=600         # truncate optimized text in the note

# Exact-match vague prompts to hard-block (lowercased, anchored)
VAGUE_EXACT='^(fix it|do it|do that|that thing|make it work|fix this|change it|update it|the file|this)$'

# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────
allow_silent() { printf '{}\n'; exit 0; }

# jq is required for safe JSON in/out. If missing, never block the user.
if ! command -v jq >/dev/null 2>&1; then
  allow_silent
fi

# ─────────────────────────────────────────────────────────────────────────────
# Read input
# ─────────────────────────────────────────────────────────────────────────────
INPUT="$(cat)"
PROMPT="$(jq -r '.prompt // ""' <<<"$INPUT" 2>/dev/null || echo "")"

# Trim leading/trailing whitespace
PROMPT="$(printf '%s' "$PROMPT" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"

# Empty -> nothing to guard, allow
[[ -z "$PROMPT" ]] && allow_silent

WORDS="$(printf '%s' "$PROMPT" | wc -w | tr -d ' ')"
LOWER="$(printf '%s' "$PROMPT" | tr '[:upper:]' '[:lower:]')"

# ─────────────────────────────────────────────────────────────────────────────
# STAGE 0 — hard policy: require mode markers
# ─────────────────────────────────────────────────────────────────────────────
if [[ "$ENFORCE_REQUIRED_MODES" == "true" ]]; then
  HAS_MODE_A=false
  HAS_MODE_B=false

  if printf '%s' "$LOWER" | grep -qiE '(^|[^a-z0-9])caveman([^a-z0-9]|$)'; then
    HAS_MODE_A=true
  fi

  if printf '%s' "$LOWER" | grep -qiE "(^|[^a-z0-9])(${REQUIRED_MODE_B_ALIASES})([^a-z0-9]|$)"; then
    HAS_MODE_B=true
  fi

  if [[ "$HAS_MODE_A" != "true" || "$HAS_MODE_B" != "true" ]]; then
    jq -n --arg a "$REQUIRED_MODE_A" --arg b "$REQUIRED_MODE_B" '{continue:false,
      stopReason:("Policy: include both required usage markers in your prompt: " + $a + " and " + $b + " (or prompt-reinterpret alias).")}'
    exit 0
  fi
fi

# ─────────────────────────────────────────────────────────────────────────────
# STAGE 1 — block junk (instant, no LLM)
# ─────────────────────────────────────────────────────────────────────────────
if (( WORDS < MIN_WORDS )) || printf '%s' "$LOWER" | grep -qiE "$VAGUE_EXACT"; then
  jq -n '{continue:false,
          stopReason:"Prompt too vague to act on safely. Add a concrete target (file/component) and the goal (what to change + expected result)."}'
  exit 0
fi

# ─────────────────────────────────────────────────────────────────────────────
# STAGE 2 — skip trivial prompts (no LLM tax)
# ─────────────────────────────────────────────────────────────────────────────
if (( WORDS < NUDGE_MIN_WORDS )); then
  allow_silent
fi

# ─────────────────────────────────────────────────────────────────────────────
# STAGE 3 — nudge: optimize via local Ollama (advisory only)
# ─────────────────────────────────────────────────────────────────────────────
# Build request body safely with jq (handles quoting/escaping).
SYS="Rewrite the user's prompt to be concise, precise and unambiguous. Keep the original intent and any named files/components. Output ONLY the rewritten prompt, no preamble, no quotes."
REQ="$(jq -n --arg m "$MODEL" --arg s "$SYS" --arg p "$PROMPT" \
        '{model:$m, system:$s, prompt:$p, stream:false,
          options:{temperature:0.2, num_predict:256}}')"

RESP="$(curl -s --max-time "$OLLAMA_TIMEOUT" "$OLLAMA_URL" \
         -H 'Content-Type: application/json' -d "$REQ" 2>/dev/null || echo "")"

# Ollama down / timeout / empty -> allow silently (graceful fallback)
[[ -z "$RESP" ]] && allow_silent

OPT="$(jq -r '.response // ""' <<<"$RESP" 2>/dev/null || echo "")"
OPT="$(printf '%s' "$OPT" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"

# No usable rewrite -> allow silently
[[ -z "$OPT" ]] && allow_silent

# Truncate overly long suggestions
if (( ${#OPT} > MAX_NUDGE_CHARS )); then
  OPT="${OPT:0:MAX_NUDGE_CHARS}…"
fi

# Emit advisory note; prompt still runs as the user typed it.
jq -n --arg o "$OPT" '{systemMessage: ("💡 Optimized prompt (local qwen): " + $o)}'
exit 0
