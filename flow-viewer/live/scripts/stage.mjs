#!/usr/bin/env node
// Stage marker. Agents run one of:
//   node scripts/stage.mjs <node-id> start|end|fail [TASK-ID]
//   node scripts/stage.mjs gate <gate-id> open|pass|reject
//   node scripts/stage.mjs loop <TASK-ID> <round>
// Several markers may be chained with && in one command.
// It does nothing by itself: the marker shows up in the session log (or hook stream) and the viewer adapter
// turns it into a stage change. One path only, so replaying an old events.jsonl shows the same stages.
console.log('stage ' + process.argv.slice(2).join(' '));
