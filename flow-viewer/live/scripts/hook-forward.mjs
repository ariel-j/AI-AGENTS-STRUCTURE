#!/usr/bin/env node
// Copilot CLI hook command: forwards the hook's stdin JSON to the local live-view server.
// Usage in .github/hooks/*.json or ~/.copilot/hooks/*.json:  node /path/to/scripts/hook-forward.mjs preToolUse
// Never fails and never prints: the agent must not be slowed down or blocked by the viewer.
import http from 'node:http';

const event = process.argv[2] || 'unknown';
const port = Number(process.env.AFV_PORT || 4981);
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { input += c; });
const done = () => process.exit(0);
setTimeout(done, 600).unref();
process.stdin.on('end', () => {
  let data = {};
  try { data = JSON.parse(input || '{}'); } catch (e) { data = { raw: input.slice(0, 500) }; }
  const body = JSON.stringify({ type: 'hook.' + event, data, session: data.sessionId || data.session_id || 'hook', timestamp: new Date().toISOString() });
  const req = http.request({ host: '127.0.0.1', port, path: '/api/event', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }, timeout: 300 }, (res) => { res.resume(); res.on('end', done); });
  req.on('error', done); req.on('timeout', () => { req.destroy(); done(); });
  req.end(body);
});
