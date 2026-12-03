#!/usr/bin/env node
// Shows what is in a real Copilot CLI events.jsonl and how much of it the adapter understands.
//   node scripts/probe-events.mjs ~/.copilot/session-state/<id>/events.jsonl [flow-id]
// Paste the output (it contains tool arguments, so check it first) to fix the adapter mapping.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2];
if (!file) { console.error('usage: probe-events.mjs <events.jsonl> [flow-id]'); process.exit(1); }
const flowFiles = fs.readdirSync(path.join(root, 'flows')).filter((f) => f.endsWith('.flow.json'));
const flows = flowFiles.map((f) => JSON.parse(fs.readFileSync(path.join(root, 'flows', f), 'utf8')));
const flow = flows.find((f) => f.id === process.argv[3]) || flows[0];
const { createCopilotAdapter } = require('../adapters/copilot-jsonl.js');

const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
const hist = {}, sample = {}, keys = {}, topKeys = {};
const withAgentId = {}, idMap = {}, failed = [], refused = [];
let hookFail = 0;
const ad = createCopilotAdapter(flow);
let bad = 0;
for (const l of lines) {
  let o; try { o = JSON.parse(l); } catch (e) { bad++; continue; }
  const t = String(o.type || o.event || '(no type)');
  hist[t] = (hist[t] || 0) + 1;
  if (!sample[t]) { sample[t] = o; keys[t] = Object.keys(o.data || o); topKeys[t] = Object.keys(o).filter((k) => k !== 'data'); }
  if (o.agentId) withAgentId[t] = (withAgentId[t] || 0) + 1;
  if (/^subagent\.(started|selected)/.test(t) && o.data) idMap[(o.agentId || '(none)') + ' <- ' + (o.data.agentName || '?')] = (idMap[(o.agentId || '(none)') + ' <- ' + (o.data.agentName || '?')] || 0) + 1;
  if (t === 'tool.execution_complete' && o.data && o.data.success === false && failed.length < 3) failed.push({ toolCallId: o.data.toolCallId, agentId: o.agentId || null, result: JSON.stringify(o.data.result || o.data.error || '').slice(0, 300) });
  if (t === 'permission.completed' && o.data && o.data.result && o.data.result.kind !== 'approved' && refused.length < 3) refused.push({ result: o.data.result, decisionSource: o.data.decisionSource });
  if (t === 'hook.end' && o.data && o.data.success === false) hookFail++;
  ad.push(o);
}
const st = ad.stats();
console.log('lines:', lines.length, 'unparsable:', bad, 'mapped:', st.mapped, 'ignored (noise):', Object.values(st.ignored || {}).reduce((a, b) => a + b, 0), 'unmapped types:', Object.keys(st.unmapped).length);
console.log('\n== raw event types (count, top-level or data keys) ==');
Object.keys(hist).sort((a, b) => hist[b] - hist[a]).forEach((t) => {
  console.log(String(hist[t]).padStart(6), t.padEnd(34), (st.unmapped[t] ? 'UNMAPPED  ' : (st.ignored && st.ignored[t] ? 'ignored   ' : 'ok        ')) + 'top:[' + (topKeys[t] || []).join(',') + '] data:' + keys[t].join(','));
});
console.log('\n== one truncated sample per UNMAPPED type ==');
Object.keys(st.unmapped).forEach((t) => console.log(t, JSON.stringify(sample[t]).slice(0, 400)));

console.log('\n== which events carry a top-level agentId (type: count) ==');
console.log(JSON.stringify(withAgentId));
console.log('\n== agentId <- agentName pairs from subagent.started / selected ==');
console.log(JSON.stringify(idMap, null, 1));
console.log('\n== failed tool results (first 3, truncated; check for secrets) ==');
console.log(JSON.stringify(failed, null, 1));
console.log('\n== permission requests that were not approved (first 3) ==');
console.log(JSON.stringify(refused, null, 1));
console.log('\nhook.end with success:false =', hookFail);
