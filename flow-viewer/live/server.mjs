#!/usr/bin/env node
/*
 * Local live-view server. No dependencies, binds to 127.0.0.1 only.
 *   node server.mjs                       tail ~/.copilot/session-state/<id>/events.jsonl and serve the viewer
 *   node server.mjs --no-watch            hook mode: only accept POST /api/event (use scripts/hook-forward.mjs)
 *   node server.mjs --replay              also replay existing session files from the start
 *   node server.mjs --flow <id>           default stream for /api/events without ?flow= (events are mapped for every flow in flows/)
 *   node server.mjs --port 4981 --watch <dir>
 *   node server.mjs --repo <be-agentic root>   also follow the workflow event files of the newest feature folder
 *                                              (docs/agent-workflow/<year>/<feature>/events.jsonl, runs/R<n>/events.jsonl, .local/validator.jsonl)
 *   node server.mjs --feature <text>           follow the feature folder whose path contains <text> (default: the newest one)
 *   node server.mjs --no-workflow              do not follow workflow event files
 * Pick ONE source (watcher OR hooks), otherwise every event arrives twice.
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf('--' + name); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : dflt; };
const PORT = Number(opt('port', 4981));
const HOST = '127.0.0.1';
const WATCH = opt('no-watch', false) ? null : path.resolve(String(opt('watch', path.join(process.env.COPILOT_HOME || path.join(os.homedir(), '.copilot'), 'session-state'))));
const REPLAY = !!opt('replay', false);
const REPO = path.resolve(String(opt('repo', process.env.MICAD_WORKFLOW_ROOT || process.cwd())));
const FEATURE = opt('feature', null);
const WORKFLOW = !opt('no-workflow', false) && fs.existsSync(path.join(REPO, 'docs', 'agent-workflow'));

// flows
const flowsDir = path.join(root, 'flows');
const flows = {};
for (const f of fs.readdirSync(flowsDir).filter((x) => x.endsWith('.flow.json'))) {
  const j = JSON.parse(fs.readFileSync(path.join(flowsDir, f), 'utf8'));
  flows[j.id] = j;
}
const flowIds = Object.keys(flows);
const optFlow = String(opt('flow', ''));
// the default stream (no ?flow=): --flow, else the be-agentic flow when its workflow files exist, else our task flow
const DEFAULT_FLOW = Object.hasOwn(flows, optFlow) ? optFlow : WORKFLOW && flows['micad-merged'] ? 'micad-merged' : flows['team-task'] ? 'team-task' : flowIds[0];
const { createCopilotAdapter } = require('./adapters/copilot-jsonl.js');
const { listRuns } = require('./core/runs.js');
const adapters = new Map(); // per flow and session, because adapters keep per-session state
const adapterFor = (fid, sid) => { const k = fid + '|' + sid; if (!adapters.has(k)) adapters.set(k, createCopilotAdapter(flows[fid])); return adapters.get(k); };

// event hub: every raw line is mapped once per flow; clients subscribe to one flow
const HISTORY_MAX = 50000; // ponytail: ~200 B/event, ~10 MB per flow; a replay of a full sprint plus other chats fits. Upgrade: per-session history.
const history = {}; flowIds.forEach((id) => { history[id] = []; });
const clients = new Map(); // res -> flow id
function broadcast(fid, ev) {
  const h = history[fid];
  h.push(ev);
  if (h.length > HISTORY_MAX) h.splice(0, h.length - HISTORY_MAX);
  const line = 'data: ' + JSON.stringify(ev) + '\n\n';
  for (const [res, f] of clients) if (f === fid) res.write(line);
}
function ingest(sid, raw) {
  for (const fid of flowIds) for (const ev of adapterFor(fid, sid).push(raw)) broadcast(fid, Object.assign({ session: sid }, ev));
}

// watcher
const offsets = new Map(); // file -> { off, rest }
function scan() {
  if (!WATCH) return;
  let dirs = [];
  try { dirs = fs.readdirSync(WATCH, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch (e) { return; }
  const horizon = Date.now() - 6 * 3600 * 1000;
  for (const d of dirs) {
    const file = path.join(WATCH, d.name, 'events.jsonl');
    let stat; try { stat = fs.statSync(file); } catch (e) { continue; }
    if (!offsets.has(file)) {
      if (!REPLAY && stat.mtimeMs < horizon) continue;
      const fresh = Date.now() - stat.birthtimeMs < 30000;
      offsets.set(file, { off: REPLAY || fresh ? 0 : stat.size, rest: '' });
    }
    const st = offsets.get(file);
    if (stat.size < st.off) { st.off = 0; st.rest = ''; } // truncated or rotated
    if (stat.size === st.off) continue;
    const fd = fs.openSync(file, 'r');
    try {
      const len = stat.size - st.off;
      const buf = Buffer.alloc(Math.min(len, 4 * 1024 * 1024));
      const n = fs.readSync(fd, buf, 0, buf.length, st.off);
      st.off += n;
      const text = st.rest + buf.toString('utf8', 0, n);
      const lines = text.split('\n');
      st.rest = lines.pop();
      for (const l of lines) if (l.trim()) ingest(d.name, l);
    } finally { fs.closeSync(fd); }
  }
}
if (WATCH) { scan(); setInterval(scan, 1000); }

// workflow event files of the active feature: one shared adapter, because stage and node state spans the files
const WF_SESSION = 'workflow';
const wfOffsets = new Map();
let wfFeature = null;
const wfRoot = path.join(REPO, 'docs', 'agent-workflow');
function wfFiles() {
  const feats = new Map(); // feature folder -> { files, mtime }
  const walk = (dir, depth) => {
    let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const d of ents) {
      if (d.name.startsWith('.') || d.name === 'node_modules' || d.name === 'agents' || d.name === 'changelogs') continue;
      const p = path.join(dir, d.name);
      if (d.isDirectory() && depth < 6) walk(p, depth + 1);
      else if (d.isFile() && d.name === 'events.jsonl') {
        const feat = p.split(path.sep + 'runs' + path.sep)[0].replace(/[\\/]events\.jsonl$/, '');
        const e = feats.get(feat) || { files: [], mtime: 0 };
        let m = 0; try { m = fs.statSync(p).mtimeMs; } catch (er) { /* gone */ }
        e.files.push(p); e.mtime = Math.max(e.mtime, m); feats.set(feat, e);
      }
    }
  };
  walk(wfRoot, 0);
  return feats;
}
function scanWorkflow() {
  if (!WORKFLOW) return;
  const feats = wfFeatures = wfFiles();
  let pick = null;
  for (const [f, e] of feats) {
    if (FEATURE && !f.includes(String(FEATURE))) continue;
    if (!pick || e.mtime > pick.e.mtime) pick = { f, e };
  }
  if (!pick) return;
  if (pick.f !== wfFeature) {
    // a different feature became the newest: start the view over
    wfFeature = pick.f; wfOffsets.clear();
    for (const k of [...adapters.keys()]) if (k.endsWith('|' + WF_SESSION)) adapters.delete(k);
    const reset = { type: 'server.reset', feature: path.relative(REPO, pick.f).split(path.sep).join('/') };
    for (const fid of flowIds) { history[fid].length = 0; broadcast(fid, reset); }
  }
  const files = pick.e.files.slice();
  const val = path.join(wfRoot, '.local', 'validator.jsonl');
  if (fs.existsSync(val)) files.push(val);
  for (const file of files) {
    let stat; try { stat = fs.statSync(file); } catch (e) { continue; }
    const st = wfOffsets.get(file) || { off: 0, rest: '' };
    wfOffsets.set(file, st);
    if (stat.size < st.off) { st.off = 0; st.rest = ''; }
    if (stat.size === st.off) continue;
    const fd = fs.openSync(file, 'r');
    try {
      const buf = Buffer.alloc(Math.min(stat.size - st.off, 4 * 1024 * 1024));
      const n = fs.readSync(fd, buf, 0, buf.length, st.off);
      st.off += n;
      const lines = (st.rest + buf.toString('utf8', 0, n)).split('\n');
      st.rest = lines.pop();
      for (const l of lines) if (l.trim()) ingest(WF_SESSION, l);
    } finally { fs.closeSync(fd); }
  }
}
let wfFeatures = new Map();
if (WORKFLOW) { scanWorkflow(); setInterval(scanWorkflow, 1000); }

// http
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const ALLOWED = ['/viewer/', '/core/', '/adapters/', '/flows/'];
const hostOk = (req) => { const h = String(req.headers.host || ''); return h === HOST + ':' + PORT || h === 'localhost:' + PORT; };

http.createServer((req, res) => {
  if (!hostOk(req)) { res.writeHead(403); return res.end('forbidden host'); }
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/') { res.writeHead(302, { Location: '/viewer/index.html' }); return res.end(); }
  if (url.pathname === '/api/events') {
    const q = url.searchParams.get('flow');
    const fid = q && Object.hasOwn(flows, q) ? q : DEFAULT_FLOW;
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': hello\n\n');
    for (const ev of history[fid]) res.write('data: ' + JSON.stringify(ev) + '\n\n');
    clients.set(res, fid);
    const ka = setInterval(() => res.write(': ka\n\n'), 15000);
    req.on('close', () => { clearInterval(ka); clients.delete(res); });
    return;
  }
  if (url.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true }));
  }
  if (url.pathname === '/api/runs') {
    // only the --watch folder is read; nothing from the request selects a path
    const started = Date.now();
    try {
      const runs = WATCH ? listRuns(WATCH, { all: url.searchParams.get('all') === '1' }) : [];
      console.log(JSON.stringify({ level: 'info', msg: 'runs listed', count: runs.length, durationMs: Date.now() - started }));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(runs));
    } catch (e) {
      console.error(JSON.stringify({ level: 'error', msg: 'runs listing failed', error: e.message }));
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'runs unavailable' }));
    }
  }
  if (url.pathname === '/api/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    const events = {}; flowIds.forEach((id) => { events[id] = history[id].length; });
    return res.end(JSON.stringify({ flow: DEFAULT_FLOW, flows: flowIds, watching: WATCH, workflow: WORKFLOW ? path.relative(REPO, wfFeature || '') || null : null, features: WORKFLOW ? wfFeatures.size : 0, events, clients: clients.size, files: offsets.size + wfOffsets.size }));
  }
  if (url.pathname === '/api/event' && req.method === 'POST') {
    const origin = req.headers.origin;
    if (origin && origin !== 'http://' + req.headers.host) { res.writeHead(403); return res.end(); }
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 65536) req.destroy(); });
    req.on('end', () => {
      try {
        const j = JSON.parse(body);
        (Array.isArray(j) ? j : [j]).forEach((x) => ingest(String(x.session || x.sessionId || 'hook'), x));
        res.writeHead(204); res.end();
      } catch (e) { res.writeHead(400); res.end('bad json'); }
    });
    return;
  }
  const p = path.normalize(url.pathname);
  if (!ALLOWED.some((a) => p.startsWith(a)) || p.includes('..')) { res.writeHead(404); return res.end('not found'); }
  const file = path.join(root, p);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(PORT, HOST, () => {
  console.log('Agent flow live view: http://localhost:' + PORT + '/   (flows: ' + flowIds.join(', ') + '; default ' + DEFAULT_FLOW + ')');
  if (WORKFLOW) console.log('Following workflow events under ' + wfRoot + (FEATURE ? ' (feature: ' + FEATURE + ')' : ' (newest feature folder)'));
  console.log(WATCH ? 'Watching ' + WATCH + (REPLAY ? ' (replaying existing sessions)' : '') : 'Hook mode: POST events to /api/event');
});
