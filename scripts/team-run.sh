#!/usr/bin/env bash
# Runs a team task with the orchestrator as the main chat. When the orchestrator stops with "HANDOFF <path>"
# (context reached 50%), a fresh run continues from that file, so no run carries an old context.
#   scripts/team-run.sh "<task text with TASK-ID>"
# Extra copilot flags go in TEAM_RUN_FLAGS. Never commits or pushes.
set -uo pipefail
prompt="${1:?usage: scripts/team-run.sh \"<task>\"}"
max_runs=5 # ponytail: fixed cap so a handoff loop cannot run forever; raise it for long sprints
for run in $(seq 1 "$max_runs"); do
  echo "== team-run: run $run" >&2
  out=$(copilot --agent team-orchestrator --disable-builtin-mcps --allow-all-tools \
    --deny-tool 'shell(git push)' --deny-tool 'shell(git commit)' --deny-tool 'shell(git reset)' \
    ${TEAM_RUN_FLAGS:-} -p "$prompt" 2>&1 | tee /dev/stderr)
  handoff=$(grep -oE 'HANDOFF [^ ]+\.md' <<<"$out" | tail -1 | cut -d' ' -f2)
  [ -z "$handoff" ] && exit 0
  [ -f "$handoff" ] || { echo "team-run: handoff file $handoff is missing" >&2; exit 1; }
  prompt="Continue from handoff $handoff. Read it first, then go on with its Next step."
done
echo "team-run: stopped after $max_runs runs; continue with: scripts/team-run.sh \"$prompt\"" >&2
exit 1
