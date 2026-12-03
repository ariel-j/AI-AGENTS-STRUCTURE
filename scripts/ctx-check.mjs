#!/usr/bin/env node
// Prints the calling agent's context use, read from Copilot's own session log.
//   node scripts/ctx-check.mjs [--window 200000] [--limit 0.5] [--file <events.jsonl>]
// The caller is found by its own tool call (the latest command that ran ctx-check), so a subagent sees its
// own context, not the main chat's. At or over the limit it prints HANDOFF NOW. Never fails.
// ponytail: the window is not in the log, so it is a flag (default 200k, same as the flow viewer).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const WINDOW = Number(opt('window', 200000));
const LIMIT = Number(opt('limit', 0.5));

export function check(text) {
  const lines = text.split('\n');
  let caller; // undefined = not found, null = main chat, string = subagent id
  for (let i = lines.length - 1; i >= 0 && caller === undefined; i--) {
    let o; try { o = JSON.parse(lines[i]); } catch { continue; }
    if (o.type === 'tool.execution_start' && /ctx-check/.test(JSON.stringify(o.data && o.data.arguments || ''))) caller = o.agentId || null;
  }
  if (caller === undefined) caller = null;
  for (let i = lines.length - 1; i >= 0; i--) {
    let o; try { o = JSON.parse(lines[i]); } catch { continue; }
    if (o.type === 'session.usage_record' && (o.agentId || null) === caller && o.data && o.data.usage && typeof o.data.usage.inputTokens === 'number') {
      return { tokens: o.data.usage.inputTokens, who: caller ? 'subagent' : 'main chat' };
    }
  }
  return null;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const sid = process.env.COPILOT_AGENT_SESSION_ID;
  const file = opt('file', sid && path.join(process.env.COPILOT_HOME || path.join(os.homedir(), '.copilot'), 'session-state', sid, 'events.jsonl'));
  let r = null;
  try { r = check(fs.readFileSync(file, 'utf8')); } catch { /* no log: say so below */ }
  if (!r) console.log('context: unknown (no Copilot session log found)');
  else {
    const pct = r.tokens / WINDOW;
    console.log('context ' + r.who + ': ' + Math.round(pct * 100) + '% (' + Math.round(r.tokens / 1000) + 'k of ' + Math.round(WINDOW / 1000) + 'k)' +
      (pct >= LIMIT ? ' HANDOFF NOW: write the handoff file (handoff skill), then stop and reply "HANDOFF <path>"' : ' ok'));
  }
}
