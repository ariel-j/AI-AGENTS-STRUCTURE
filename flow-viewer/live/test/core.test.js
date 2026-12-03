'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { validateFlow, layoutFlow, agentNodes } = require('../core/flow.js');
const { fold, summary, initialState, apply } = require('../core/reducer.js');
const { buildPilot, buildRunA, buildDemo, walkFlow } = require('../core/sim.js');

const flow = JSON.parse(fs.readFileSync(path.join(__dirname, '../flows/be-agentic-v2.flow.json'), 'utf8'));
const SERVER_START_TIMEOUT_MS = 5000;
const SERVER_POLL_INTERVAL_MS = 100;
const SERVER_REQUEST_TIMEOUT_MS = 500;

async function waitForServer(getHealth) {
  const deadline = Date.now() + SERVER_START_TIMEOUT_MS;
  do {
    try {
      const response = await getHealth();
      if (response.status === 200) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, SERVER_POLL_INTERVAL_MS));
  } while (Date.now() < deadline);
  throw new Error(`Server health check timed out after ${SERVER_START_TIMEOUT_MS} ms`);
}

test('flow file is valid', () => {
  assert.deepStrictEqual(validateFlow(flow), []);
  const an = agentNodes(flow);
  assert.deepStrictEqual(an.pm, ['preflight', 'grill', 'plan', 'close']);
});

test('layout places every node and every edge', () => {
  const l = layoutFlow(flow);
  flow.nodes.forEach((n) => assert.ok(l.pos[n.id], 'no position for ' + n.id));
  assert.strictEqual(l.edges.length, flow.edges.length);
  assert.ok(l.groups.length === 1, 'task group should be drawn');
  const ids = Object.keys(l.pos);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = l.pos[ids[i]], b = l.pos[ids[j]];
    const overlap = Math.abs(a.cx - b.cx) < (a.w + b.w) / 2 && Math.abs(a.cy - b.cy) < (a.h + b.h) / 2;
    assert.ok(!overlap, 'overlap ' + ids[i] + ' / ' + ids[j]);
  }
});

test('pilot: 406 credits, no loops, G2 passes before code', () => {
  const ev = buildPilot();
  const s = fold(flow, ev);
  const sum = summary(s);
  assert.ok(Math.abs(sum.credits - 406) < 0.01, 'credits ' + sum.credits);
  assert.strictEqual(sum.loops, 0);
  assert.strictEqual(s.gates.G2.status, 'approved');
  assert.ok(s.credits.atGate.G2 > 0 && s.credits.atGate.G2 < sum.credits);
  assert.strictEqual(s.counters.unknown, 0);
  assert.ok(s.ended && /unproven/.test(s.ended.result));
});

test('run A: 1493 credits, 74% before G2, pm compacts 4 times, 9 grilling rounds', () => {
  const s = fold(flow, buildRunA());
  const sum = summary(s);
  assert.ok(Math.abs(sum.credits - 1493) < 0.5, 'credits ' + sum.credits);
  assert.ok(Math.abs(sum.preCodePct - 0.74) < 0.01, 'preCode ' + sum.preCodePct);
  assert.ok(s.agents.pm.compactions === 4, 'compactions ' + s.agents.pm.compactions);
  assert.ok(sum.denied >= 2);
  assert.strictEqual(sum.asks, 9);
  assert.strictEqual(s.counters.unknown, 0);
});

test('demo: parallel tasks run at the same time, loops counted', () => {
  const ev = buildDemo();
  let maxActive = 0;
  const s = initialState(flow);
  ev.forEach((e) => {
    apply(s, e);
    Object.keys(s.nodes).forEach((id) => { maxActive = Math.max(maxActive, s.nodes[id].active.length); });
  });
  assert.ok(maxActive >= 2, 'two tasks should share a stage at once, max=' + maxActive);
  assert.strictEqual(s.counters.loops, 1);
  assert.strictEqual(s.counters.unknown, 0);
  assert.ok(s.agents.advisor.starts >= 1);
});

test('fold up to a time is a prefix of the full fold (scrubbing is safe)', () => {
  const ev = buildDemo();
  const mid = ev[Math.floor(ev.length / 2)].t;
  const part = fold(flow, ev, mid);
  const full = fold(flow, ev);
  assert.ok(part.counters.events < full.counters.events);
  assert.ok(part.credits.total < full.credits.total);
});

test('generic walker works on any valid flow', () => {
  const ev = walkFlow(flow, 3);
  const s = fold(flow, ev);
  assert.ok(s.ended);
  assert.strictEqual(s.counters.unknown, 0);
});

test('a tiny custom flow also works (modularity)', () => {
  const mini = {
    id: 'mini', title: 'mini', meta: { preCodeGate: 'GA' },
    agents: [{ id: 'a', label: 'A', family: 'claude', window: 1000 }, { id: 'b', label: 'B', family: 'gpt', window: 1000 }],
    nodes: [{ id: 'x', label: 'X', agent: 'a' }, { id: 'GA', type: 'gate', gate: 'GA', label: 'GA' }, { id: 'y', label: 'Y', agent: 'b' }],
    edges: [{ from: 'x', to: 'GA' }, { from: 'GA', to: 'y' }],
  };
  assert.deepStrictEqual(validateFlow(mini), []);
  assert.ok(layoutFlow(mini).pos.y);
  const s = fold(mini, walkFlow(mini, 1));
  assert.ok(s.ended);
  assert.strictEqual(s.counters.unknown, 0);
});

const merged = JSON.parse(fs.readFileSync(path.join(__dirname, '../flows/micad-merged.flow.json'), 'utf8'));
const { crossModelIssues } = require('../core/flow.js');
const { buildDemoMerged } = require('../core/sim.js');

test('merged flow: valid, laid out, cross-model rule holds', () => {
  assert.deepStrictEqual(validateFlow(merged), []);
  assert.deepStrictEqual(crossModelIssues(merged), []);
  const l = layoutFlow(merged);
  merged.nodes.forEach((n) => assert.ok(l.pos[n.id], 'no position for ' + n.id));
  const bad = JSON.parse(JSON.stringify(merged));
  bad.agents.find((a) => a.id === 'backend-architect').family = 'claude';
  assert.strictEqual(crossModelIssues(bad).length, 1);
});

test('merged demo: 4 gates, pm-grill asks, resets not compactions, memory saves per layer, one warning', () => {
  const s = fold(merged, buildDemoMerged());
  const sum = summary(s);
  ['G1', 'G1d', 'G2', 'G3'].forEach((g) => assert.strictEqual(s.gates[g].status, 'approved', g));
  assert.strictEqual(sum.compactions, 0);
  assert.ok(sum.resets >= 2, 'resets ' + sum.resets);
  assert.strictEqual(sum.warns, 1);
  assert.strictEqual(sum.denied, 0);
  assert.strictEqual(s.counters.unknown, 0);
  assert.strictEqual(sum.loops, 1);
  assert.ok(sum.asks >= 3, 'pm-grill rounds ' + sum.asks);
  assert.ok(sum.memWrites >= 20, 'memory saves ' + sum.memWrites);
  ['requirements', 'design', 'run', 'task', 'lessons', 'repo-facts', 'topology'].forEach((l) => assert.ok(s.memory[l] && s.memory[l].writes > 0, 'layer ' + l));
  assert.ok(!s.memory.procedures, 'procedures layer is human-only, agents never write it');
  assert.ok(s.agents['pm-grill'].starts >= 1);
  assert.ok(s.credits.atGate.G2 > 0 && s.credits.atGate.G2 < sum.credits);
});

test('generic walk works on the merged flow', () => {
  const s = fold(merged, walkFlow(merged, 5));
  assert.strictEqual(s.counters.unknown, 0);
  assert.ok(s.ended);
});

test('adapter: an edit tool call on a memory-layer path becomes a memory event; other paths and shell calls do not', () => {
  const { createCopilotAdapter } = require('../adapters/copilot-jsonl.js');
  const ad = createCopilotAdapter(merged);
  const hook = (tool, args) => ad.push({ type: 'hook.preToolUse', timestamp: '2026-11-19T10:00:00Z', data: { toolName: tool, toolArgs: args } });
  const a = hook('edit', { path: 'docs/agent-workflow/2026/f/runs/R1/execute.md' });
  assert.deepStrictEqual(a.map((e) => e.type), ['tool', 'memory']);
  assert.strictEqual(a[1].layer, 'run');
  assert.deepStrictEqual(hook('edit', { path: 'src/main/java/A.java' }).map((e) => e.type), ['tool']);
  assert.deepStrictEqual(hook('bash', { command: 'echo x > execute.md' }).map((e) => e.type), ['tool']);
  assert.strictEqual(hook('create', { path: 'docs/x/agents/T3.md' })[1].layer, 'task');
  assert.strictEqual(hook('edit', { path: '.github/agents/copilot-instructions-pm.agent.md' })[1].layer, 'procedures');
});

test('adapter: real Copilot CLI 1.0.11x event shapes (from a probe of a real run)', () => {
  const { createCopilotAdapter } = require('../adapters/copilot-jsonl.js');
  const ad = createCopilotAdapter(flow);
  const T = '2026-11-18T07:12:5';
  const E = (type, data, extra) => Object.assign({ type, data, timestamp: T + '1.000Z' }, extra || {});
  let out = [];
  const go = (e) => { out = out.concat(ad.push(e)); };
  go(E('session.start', { sessionId: '00972c9f-7217' }));
  go(E('subagent.selected', { agentName: 'pm', agentDisplayName: 'pm', tools: [] }));
  go(E('assistant.message', { content: '[Stage 1/8 · pm] Stories for work item 75025 · next: 2 (pm)', toolRequests: [] }));
  go(E('tool.execution_start', { toolCallId: 'c1', toolName: 'bash', arguments: { command: 'node scripts/preflight.mjs' } }));
  go(E('permission.requested', { requestId: 'r1', permissionRequest: { kind: 'shell', toolCallId: 'c1', fullCommandText: 'node scripts/preflight.mjs' } }));
  go(E('permission.completed', { requestId: 'r1', toolCallId: 'c1', result: { kind: 'approved' }, decisionSource: 'human_response' }));
  go(E('session.usage_record', { usage: { model: 'claude-opus-5.5', inputTokens: 40902, accounting: { usageId: 'u1' }, copilotUsage: { totalNanoAiu: 5e9 } } }));
  go(E('session.usage_record', { usage: { model: 'claude-opus-5.5', inputTokens: 40902, accounting: { usageId: 'u1' }, copilotUsage: { totalNanoAiu: 5e9 } } }));
  go(E('session.compaction_start', { tokenLimit: 200000, currentTokens: 160000 }));
  go(E('session.compaction_complete', { success: true, tokenLimit: 200000, preCompactionTokens: 160000, postCompactionTokens: 31000 }));
  go(E('model.turn_started', { model: 'gpt-5.4-nano' }));
  go(E('tool.execution_complete', { toolCallId: 'c1', success: true, result: { content: 'ok' } }));
  const types = out.map((e) => e.type);
  assert.strictEqual(types.filter((x) => x === 'compaction').length, 1, 'one compaction, not two');
  assert.strictEqual(out.find((e) => e.type === 'compaction').after, 31000);
  assert.strictEqual(out.filter((e) => e.type === 'usage' && e.attrib).length, 1, 'duplicate usage record is dropped');
  assert.ok(out.some((e) => e.type === 'node.enter' && e.node === 'grill'), 'stage marker maps to a node');
  assert.deepStrictEqual(out.filter((e) => e.type === 'permission').map((e) => e.state), ['requested', 'approved']);
  const s = fold(flow, out.concat([{ t: out[out.length - 1].t + 1, type: 'run.end', result: 'x' }]));
  assert.strictEqual(summary(s).prompts, 1);
  assert.strictEqual(summary(s).compactions, 1);
  assert.strictEqual(s.agents.pm.window, 200000);
  assert.strictEqual(s.counters.unknown, 0);
  assert.ok(Object.keys(ad.stats().unmapped).length === 0, 'noise types are ignored, not unmapped: ' + Object.keys(ad.stats().unmapped));
});

test('adapter: subagent ids, tasks, permission kinds (shapes from the second probe)', () => {
  const { createCopilotAdapter } = require('../adapters/copilot-jsonl.js');
  const ad = createCopilotAdapter(flow);
  const E = (type, data, extra) => Object.assign({ type, data, timestamp: '2026-11-18T08:00:00.000Z' }, extra || {});
  let out = [];
  const go = (e) => { out = out.concat(ad.push(e)); };
  go(E('subagent.selected', { agentName: 'pm' }));
  go(E('tool.execution_start', { toolCallId: 'tk1', toolName: 'task', arguments: { agent_type: 'developer', prompt: 'Implement. Record: docs/x/agents/T1.md' } }));
  go(E('subagent.selected', { agentName: 'developer' }, { agentId: 'A1' }));
  go(E('subagent.started', { toolCallId: 'tk1', agentName: 'developer' }, { agentId: 'A1' }));
  go(E('tool.execution_start', { toolCallId: 'c9', toolName: 'edit', arguments: { path: 'src/A.java' } }, { agentId: 'A1' }));
  go(E('tool.execution_start', { toolCallId: 'c10', toolName: 'view', arguments: { path: 'plan.md' } }));
  go(E('permission.requested', { requestId: 'r2', permissionRequest: { kind: 'write', toolCallId: 'c9', fullCommandText: 'edit src/A.java' } }));
  go(E('permission.completed', { requestId: 'r2', toolCallId: 'c9', result: { kind: 'denied-no-approval-rule-and-could-not-request-from-user' }, decisionSource: 'unattended_fallback' }));
  go(E('permission.completed', { requestId: 'r3', toolCallId: 'c10', result: { kind: 'approved-read-only-for-session', directories: ['/x'] }, decisionSource: 'human_response' }));
  go(E('tool.execution_complete', { toolCallId: 'c10', success: false, result: { message: 'Denied by preToolUse hook: Blocked by the guard (pm): read-only shell', code: 'denied' } }));
  go(E('subagent.completed', { toolCallId: 'tk1', agentName: 'developer', totalToolCalls: 41, totalTokens: 82000, durationMs: 180000, model: 'claude-sonnet-5.5' }, { agentId: 'A1' }));
  const edit = out.find((e) => e.type === 'tool' && e.tool === 'edit');
  assert.strictEqual(edit.agent, 'developer'); assert.strictEqual(edit.task, 'T1');
  const view = out.find((e) => e.type === 'tool' && e.tool === 'view');
  assert.strictEqual(view.agent, 'pm'); assert.strictEqual(view.task, undefined);
  assert.strictEqual(out.filter((e) => e.type === 'agent.start' && e.agent === 'pm').length, 1, 'a subagent selection must not change the root agent');
  assert.deepStrictEqual(out.filter((e) => e.type === 'permission').map((e) => e.state), ['requested', 'denied', 'approved']);
  assert.ok(out.some((e) => e.type === 'tool' && e.status === 'denied' && /Blocked by the guard/.test(e.summary)));
  const s = fold(flow, out.concat([{ t: out[out.length - 1].t + 1, type: 'run.end', result: 'x' }]));
  assert.strictEqual(summary(s).permDenied, 1);
  assert.strictEqual(summary(s).denied, 1);
});

/* ---- workflow event files (scripts/workflow-state.mjs + validator.mjs), shapes from the real helper ---- */
const fsx = require('node:fs');
const pathx = require('node:path');
const FIX = (n) => fsx.readFileSync(pathx.join(__dirname, 'fixtures', n), 'utf8');
const A = require('../adapters/copilot-jsonl.js');
const mergedFlow = () => JSON.parse(fsx.readFileSync(pathx.join(__dirname, '..', 'flows', 'micad-merged.flow.json'), 'utf8'));

test('workflow adapter: sample run (feature + run events) maps every line and drives every box', () => {
  const flow = mergedFlow();
  const res = A.parseEventsTexts([FIX('sample-feature-events.jsonl'), FIX('sample-run-R1-events.jsonl')], flow);
  assert.equal(res.stats.lines, 98);
  assert.equal(res.stats.mapped, 98, JSON.stringify(res.stats.unmapped));
  const s = fold(flow, res.events);
  for (const n of ['preflight', 'scope', 'design', 'plan', 'setup', 'tw', 'dev', 'ver', 'rev', 'merge', 'scheck', 'pr', 'live', 'close', 'advisor']) {
    assert.equal(s.nodes[n].status, 'done', n);
  }
  for (const g of ['G1', 'G1d', 'G2', 'G3']) assert.equal(s.gates[g].status, 'approved', g);
  assert.equal(s.nodes.dev.runs, 3, 'blocked, advised pass and the first start');
  assert.equal(s.nodes.flowmap.status, 'idle');
  assert.deepEqual(Object.keys(s.tasks).sort(), ['T1', 'T2', 'T3']);
  assert.ok(Object.values(s.tasks).every((t) => t.status === 'done'));
  assert.equal(s.counters.asks, 12);
  assert.equal(s.counters.resets, 2);
  assert.equal(s.counters.warns, 3);
  assert.equal(s.memory.requirements.writes, 12);
  assert.equal(s.memory['repo-facts'].writes, 1);
  assert.equal(s.memory.lessons.writes, 1);
  assert.ok(s.ended, 'run closed');
});

test('workflow adapter: red tests failing is expected, a failing verify is a loop, stage 7 ends under another role', () => {
  const flow = mergedFlow();
  const L = (o) => JSON.stringify(Object.assign({ v: 1, ts: '2026-11-19T10:00:00.000Z', source: 'workflow-state' }, o));
  const lines = [
    L({ type: 'run', status: 'start', run: 'R1', detail: '1 tasks' }),
    L({ type: 'stage', status: 'start', stage: 5, role: 'tester', task: 'T1' }),
    L({ type: 'result', status: 'fail', task: 'T1', stage: 'red', actor: 'tester' }),
    L({ type: 'stage', status: 'end', stage: 5, role: 'tester', task: 'T1' }),
    L({ type: 'stage', status: 'start', stage: 7, role: 'test-verifier', task: 'T1' }),
    L({ type: 'result', status: 'fail', task: 'T1', stage: 'verify', actor: 'test-verifier' }),
    L({ type: 'stage', status: 'end', stage: 7, role: 'backend-architect', task: 'T1' }),
  ];
  const ev = A.parseEventsText(lines.join('\n'), flow).events;
  const s = fold(flow, ev);
  assert.equal(s.nodes.tw.status, 'done', 'red fail is by design');
  assert.equal(s.nodes.ver.status, 'failed');
  assert.equal(s.counters.loops, 1);
  assert.equal(s.nodes.ver.active.length, 0, 'stage end closed the verifier box');
});

test('workflow adapter: lines without v:1 and source are not taken for workflow events', () => {
  const flow = mergedFlow();
  const a = A.createCopilotAdapter(flow);
  assert.deepEqual(a.push(JSON.stringify({ type: 'stage', status: 'start', stage: 5, role: 'tester' })), []);
  assert.equal(A.isWorkflowLine({ v: 1, source: 'workflow-state', type: 'stage' }), true);
  assert.equal(A.isWorkflowLine({ v: 1, source: 'other', type: 'stage' }), false);
});

test('server: follows the newest feature folder, replays it from the start, resets when another becomes newest', async () => {
  const { spawn } = require('node:child_process');
  const http = require('node:http');
  const os = require('node:os');
  const tmp = fsx.mkdtempSync(pathx.join(os.tmpdir(), 'afv-'));
  const mk = (feat, files) => { for (const [rel, txt] of Object.entries(files)) { const p = pathx.join(tmp, 'docs/agent-workflow/2026', feat, rel); fsx.mkdirSync(pathx.dirname(p), { recursive: true }); fsx.writeFileSync(p, txt); } };
  mk('f1', { 'events.jsonl': FIX('sample-feature-events.jsonl'), 'runs/R1/events.jsonl': FIX('sample-run-R1-events.jsonl') });
  const port = 4990 + Math.floor(Math.random() * 500);
  const srv = spawn(process.execPath, [pathx.join(__dirname, '..', 'server.mjs'), '--no-watch', '--repo', tmp, '--port', String(port)], { stdio: 'ignore' });
  const sse = (ms) => new Promise((ok) => {
    let buf = '';
    const req = http.get({ host: '127.0.0.1', port, path: '/api/events' }, (res) => { res.on('data', (c) => { buf += c; }); });
    req.on('error', () => ok(buf));
    setTimeout(() => { req.destroy(); ok(buf); }, ms);
  });
  const status = () => new Promise((ok, no) => http.get({ host: '127.0.0.1', port, path: '/api/status' }, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => ok(JSON.parse(b))); }).on('error', no));
  try {
    await new Promise((r) => setTimeout(r, 1200));
    const first = await sse(500);
    const evs = first.split('\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6)));
    assert.equal(evs[0].type, 'server.reset');
    assert.ok(evs.some((e) => e.type === 'gate.pass' && e.gate === 'G3'));
    assert.ok(evs.some((e) => e.type === 'run.end'));
    assert.equal((await status()).features, 1);
    // a second, newer feature takes over and the stream starts over
    await new Promise((r) => setTimeout(r, 1100));
    mk('f2', { 'events.jsonl': FIX('sample-feature-events.jsonl').split('\n').slice(0, 3).join('\n') + '\n' });
    await new Promise((r) => setTimeout(r, 2500));
    const second = await sse(500);
    const e2 = second.split('\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6)));
    assert.equal(e2[0].type, 'server.reset');
    assert.match(e2[0].feature, /f2$/);
    assert.ok(!e2.some((e) => e.type === 'gate.pass'), 'f1 history is gone');
    // path traversal and a foreign Host header are refused
    const bad = await new Promise((ok) => http.get({ host: '127.0.0.1', port, path: '/viewer/../server.mjs' }, (r) => ok(r.statusCode)));
    assert.equal(bad, 404);
    const host = await new Promise((ok) => http.get({ host: '127.0.0.1', port, path: '/api/status', headers: { Host: 'evil.example' } }, (r) => ok(r.statusCode)));
    assert.equal(host, 403);
  } finally { srv.kill(); fsx.rmSync(tmp, { recursive: true, force: true }); }
});

// ---------------------------------------------------------------- our team flows (team-task, team-sprint)
const teamFlow = (id) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'flows', id + '.flow.json'), 'utf8'));
const toolLine = (cmd, extra) => JSON.stringify(Object.assign({ type: 'tool.execution_start', timestamp: '2026-11-23T10:00:00Z', data: { toolName: 'bash', toolCallId: 'c' + Math.random(), arguments: { command: cmd } } }, extra || {}));

test('team flows: valid, cross-model holds, no overlaps, generic walk maps every event', () => {
  for (const id of ['team-task', 'team-sprint']) {
    const f = teamFlow(id);
    assert.deepStrictEqual(validateFlow(f), [], id);
    assert.deepStrictEqual(crossModelIssues(f), [], id);
    const l = layoutFlow(f);
    assert.strictEqual(l.groups.length, 1, id + ' group must sit on one row');
    const ids = Object.keys(l.pos);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = l.pos[ids[i]], b = l.pos[ids[j]];
      assert.ok(!(Math.abs(a.cx - b.cx) < (a.w + b.w) / 2 && Math.abs(a.cy - b.cy) < (a.h + b.h) / 2), id + ' overlap ' + ids[i] + ' / ' + ids[j]);
    }
    const s = fold(f, walkFlow(f, 3));
    assert.strictEqual(s.counters.unknown, 0, id);
    assert.ok(s.ended, id);
  }
  // every implementing role lands on the implement node
  assert.ok(agentNodes(teamFlow('team-task'))['frontend-expert'].includes('t-impl'));
});

test('team adapter: chained markers, gates and loops; main chat credits the node owner; other flow ignores', () => {
  const task = A.createCopilotAdapter(teamFlow('team-task'));
  const out = task.push(toolLine('node stage.mjs t-impl end TASK-1-01 && node stage.mjs t-check start TASK-1-01 && node stage.mjs gate T-plan pass && node stage.mjs loop TASK-1-01 2'));
  const enter = out.find((e) => e.type === 'node.enter');
  assert.deepStrictEqual([enter.node, enter.agent, enter.task], ['t-check', 'backend-expert', 'TASK-1-01'], 'root chat runs the marker, owner gets credit');
  assert.ok(out.some((e) => e.type === 'node.exit' && e.node === 't-impl'));
  assert.ok(out.some((e) => e.type === 'gate.pass' && e.gate === 'T-plan'));
  assert.ok(out.some((e) => e.type === 'loop' && e.task === 'TASK-1-01' && e.n === 2));
  assert.deepStrictEqual(out.filter((e) => e.type !== 'tool').map((e) => e.type), ['node.exit', 'node.enter', 'gate.pass', 'loop'], 'events keep the command order');
  // a subagent that owns the node keeps the credit
  const own = task.push(toolLine('node stage.mjs t-impl start', { data: { toolName: 'bash', agentName: 'frontend-expert', arguments: { command: 'node stage.mjs t-impl start' } } }));
  assert.strictEqual(own.find((e) => e.type === 'node.enter').agent, 'frontend-expert');
  const sprint = A.createCopilotAdapter(teamFlow('team-sprint'));
  const sOut = sprint.push(toolLine('node stage.mjs t-check start && node stage.mjs gate T-plan pass'));
  assert.ok(!sOut.some((e) => /^(node|gate)\./.test(e.type)), 'sprint tab ignores task markers');
  // marker text inside a file edit is an example, not a stage change
  const edit = task.push(JSON.stringify({ type: 'tool.execution_start', timestamp: '2026-11-23T10:00:01Z', data: { toolName: 'edit', toolCallId: 'e1', arguments: { path: 'agents/team-workflow.agent.md', new_str: 'node stage.mjs t-pr start' } } }));
  assert.ok(!edit.some((e) => e.type === 'node.enter'));
});

test('team reducer: passing the review loop cap warns to escalate', () => {
  const f = teamFlow('team-task');
  const s = fold(f, [{ t: 1, type: 'loop', task: 'T1', n: 3 }, { t: 2, type: 'loop', task: 'T1', n: 4 }]);
  const warns = s.feed.filter((x) => /loop cap/.test(x.text));
  assert.strictEqual(warns.length, 1);
});

test('server: maps events once per flow and streams the flow asked for', async () => {
  const { spawn } = require('node:child_process');
  const http = require('node:http');
  const os = require('node:os');
  const tmp = fsx.mkdtempSync(pathx.join(os.tmpdir(), 'afv-team-'));
  const port = 5500 + Math.floor(Math.random() * 400);
  const srv = spawn(process.execPath, [pathx.join(__dirname, '..', 'server.mjs'), '--no-watch', '--repo', tmp, '--port', String(port)], { stdio: 'ignore' });
  const get = (p, headers) => new Promise((ok, no) => {
    const req = http.get({ host: '127.0.0.1', port, path: p, headers }, (r) => { let body = ''; r.on('data', (c) => { body += c; }); r.on('end', () => ok({ status: r.statusCode, body })); });
    req.setTimeout(SERVER_REQUEST_TIMEOUT_MS, () => req.destroy(new Error('Server request timed out')));
    req.on('error', no);
  });
  const sse = (p) => new Promise((ok) => { let buf = ''; const req = http.get({ host: '127.0.0.1', port, path: p }, (res) => res.on('data', (c) => { buf += c; })); req.on('error', () => ok([])); setTimeout(() => { req.destroy(); ok(buf.split('\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6)))); }, 400); });
  try {
    await waitForServer(() => get('/api/health', { Host: `127.0.0.1:${port}` }));
    const body = toolLine('node stage.mjs t-impl start TASK-1-01 && node stage.mjs s-impl start TASK-1-01');
    await new Promise((ok, no) => { const req = http.request({ host: '127.0.0.1', port, path: '/api/event', method: 'POST', headers: { 'Content-Type': 'application/json' } }, (r) => { r.resume(); r.on('end', ok); }); req.on('error', no); req.end(body); });
    const st = JSON.parse((await get('/api/status')).body);
    assert.strictEqual(st.flow, 'team-task');
    assert.ok(st.flows.includes('team-sprint'));
    const t = await sse('/api/events?flow=team-task');
    const s = await sse('/api/events?flow=team-sprint');
    const d = await sse('/api/events');
    assert.ok(t.some((e) => e.node === 't-impl') && !t.some((e) => e.node === 's-impl'));
    assert.ok(s.some((e) => e.node === 's-impl') && !s.some((e) => e.node === 't-impl'));
    assert.deepStrictEqual(d, t, 'no ?flow= streams the default flow');
    // prototype keys fall back to the default flow instead of crashing the server
    assert.deepStrictEqual(await sse('/api/events?flow=constructor'), t);
    assert.strictEqual(JSON.parse((await get('/api/status')).body).flow, 'team-task', 'server still up');
  } finally { srv.kill(); fsx.rmSync(tmp, { recursive: true, force: true }); }
});

test('server: returns health JSON after host validation', async () => {
  const { spawn } = require('node:child_process');
  const http = require('node:http');
  const os = require('node:os');
  const tmp = fsx.mkdtempSync(pathx.join(os.tmpdir(), 'afv-health-'));
  const port = 5900 + Math.floor(Math.random() * 400);
  const srv = spawn(process.execPath, [pathx.join(__dirname, '..', 'server.mjs'), '--no-watch', '--repo', tmp, '--port', String(port)], { stdio: 'ignore' });
  const get = (headers) => new Promise((ok, no) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/api/health', headers }, (r) => { let body = ''; r.on('data', (chunk) => { body += chunk; }); r.on('end', () => ok({ status: r.statusCode, contentType: r.headers['content-type'], body })); });
    req.setTimeout(SERVER_REQUEST_TIMEOUT_MS, () => req.destroy(new Error('Server request timed out')));
    req.on('error', no);
  });
  try {
    await waitForServer(() => get({ Host: `127.0.0.1:${port}` }));
    const response = await get();

    assert.strictEqual(response.status, 200);
    assert.match(response.contentType, /^application\/json(?:;|$)/);
    assert.deepStrictEqual(JSON.parse(response.body), { ok: true });
    assert.strictEqual((await get({ Host: 'evil.example' })).status, 403);
  } finally { srv.kill(); fsx.rmSync(tmp, { recursive: true, force: true }); }
});

const writeSessionEvents = (watchDir, session, events) => {
  const sessionDir = pathx.join(watchDir, session);
  fsx.mkdirSync(sessionDir, { recursive: true });
  fsx.writeFileSync(pathx.join(sessionDir, 'events.jsonl'), events.map((event) => JSON.stringify(event)).join('\n') + '\n');
};

const runEvents = (rootAgent, credits, ended = true) => [
  { type: 'session.start', timestamp: '2026-11-23T10:00:00.000Z', data: { sessionId: 'ignored-request-path' } },
  { type: 'subagent.selected', timestamp: '2026-11-23T10:00:01.000Z', data: { agentName: rootAgent } },
  { type: 'session.usage_record', timestamp: '2026-11-23T10:04:00.000Z', data: { usage: { copilotUsage: { totalNanoAiu: credits * 1e9 } } } },
].concat(ended ? [{ type: 'session.shutdown', timestamp: '2026-11-23T10:05:00.000Z', data: {} }] : []);

test('runs: an active session without a terminal event has endedAt null', () => {
  const { summarizeSession } = require('../core/runs.js');

  const run = summarizeSession('live', runEvents('team-orchestrator', 1, false));

  assert.strictEqual(run.startedAt, '2026-11-23T10:00:00.000Z');
  assert.strictEqual(run.endedAt, null);
});

test('runs: a completed session takes endedAt from its terminal event', () => {
  const { summarizeSession } = require('../core/runs.js');

  const run = summarizeSession('done', runEvents('team-orchestrator', 1).concat([{ type: 'session.usage_checkpoint', timestamp: '2026-11-23T10:06:00.000Z', data: {} }]));

  assert.strictEqual(run.endedAt, '2026-11-23T10:05:00.000Z');
});

test('runs: a session resumed after its end is active again', () => {
  const { summarizeSession } = require('../core/runs.js');

  const run = summarizeSession('resumed', runEvents('team-orchestrator', 1).concat([{ type: 'session.resume', timestamp: '2026-11-23T11:00:00.000Z', data: {} }]));

  assert.strictEqual(run.endedAt, null);
});

test('runs: filters out sessions whose root agent is not team-orchestrator', () => {
  const os = require('node:os');
  const watchDir = fsx.mkdtempSync(pathx.join(os.tmpdir(), 'afv-runs-filter-'));
  try {
    writeSessionEvents(watchDir, 'orchestrated-session', runEvents('team-orchestrator', 2.5));
    writeSessionEvents(watchDir, 'ordinary-session', runEvents('other-chat', 9));
    const { listRuns } = require('../core/runs.js');

    const runs = listRuns(watchDir);

    assert.deepStrictEqual(runs.map((run) => run.session), ['orchestrated-session']);
    assert.deepStrictEqual(listRuns(watchDir, { all: true }).map((run) => run.session).sort(), ['orchestrated-session', 'ordinary-session'], 'all: every session');
  } finally { fsx.rmSync(watchDir, { recursive: true, force: true }); }
});

test('runs: returns the session summary fields from the watched folder', () => {
  const os = require('node:os');
  const watchDir = fsx.mkdtempSync(pathx.join(os.tmpdir(), 'afv-runs-shape-'));
  try {
    writeSessionEvents(watchDir, 'session-123', runEvents('team-orchestrator', 2.5));
    const { listRuns } = require('../core/runs.js');

    const runs = listRuns(watchDir);

    assert.deepStrictEqual(runs, [{
      session: 'session-123',
      startedAt: '2026-11-23T10:00:00.000Z',
      endedAt: '2026-11-23T10:05:00.000Z',
      credits: 2.5,
      rootAgent: 'team-orchestrator',
      repo: null,
    }]);
  } finally { fsx.rmSync(watchDir, { recursive: true, force: true }); }
});

test('server: returns runs only after the same host validation as health', async () => {
  const { spawn } = require('node:child_process');
  const http = require('node:http');
  const os = require('node:os');
  const watchDir = fsx.mkdtempSync(pathx.join(os.tmpdir(), 'afv-runs-host-'));
  writeSessionEvents(watchDir, 'session-123', runEvents('team-orchestrator', 1));
  const port = 6300 + Math.floor(Math.random() * 400);
  const srv = spawn(process.execPath, [pathx.join(__dirname, '..', 'server.mjs'), '--watch', watchDir, '--no-workflow', '--port', String(port)], { stdio: 'ignore' });
  const get = (requestPath, headers) => new Promise((ok, no) => {
    const req = http.get({ host: '127.0.0.1', port, path: requestPath, headers }, (r) => { let body = ''; r.on('data', (chunk) => { body += chunk; }); r.on('end', () => ok({ status: r.statusCode, body })); });
    req.setTimeout(SERVER_REQUEST_TIMEOUT_MS, () => req.destroy(new Error('Server request timed out')));
    req.on('error', no);
  });
  try {
    await waitForServer(() => get('/api/health', { Host: `127.0.0.1:${port}` }));

    const response = await get('/api/runs', { Host: `127.0.0.1:${port}` });
    assert.strictEqual(response.status, 200);
    assert.deepStrictEqual(JSON.parse(response.body), [{
      session: 'session-123',
      startedAt: '2026-11-23T10:00:00.000Z',
      endedAt: '2026-11-23T10:05:00.000Z',
      credits: 1,
      rootAgent: 'team-orchestrator',
      repo: null,
    }]);
    assert.strictEqual((await get('/api/runs', { Host: 'evil.example' })).status, 403);
  } finally { srv.kill(); fsx.rmSync(watchDir, { recursive: true, force: true }); }
});

test('flow viewer CI workflow runs both required suites for relevant pull requests', () => {
  const workflowPath = pathx.join(__dirname, '..', '..', '..', '.github', 'workflows', 'flow-viewer-tests.yml');

  assert.ok(fsx.existsSync(workflowPath), 'missing .github/workflows/flow-viewer-tests.yml');
  const workflow = fsx.readFileSync(workflowPath, 'utf8');
  assert.match(workflow, /pull_request\s*:/);
  assert.match(workflow, /paths\s*:/);
  assert.match(workflow, /['"]flow-viewer\/live\/\*\*['"]/);
  assert.match(workflow, /['"]scripts\/ctx-check\*['"]/);
  assert.match(workflow, /cd flow-viewer\/live && node --test test\/core\.test\.js/);
  assert.match(workflow, /node --test scripts\/ctx-check\.test\.mjs/);
});

test('runs panel: normalizes responses and formats selection state', () => {
  const { normalizeRuns, runView } = require('../viewer/runs-panel.js');
  const runs = normalizeRuns([
    { session: 'session-123456789', startedAt: '2026-11-23T10:00:00.000Z', credits: 2.5 },
    null,
    { startedAt: '2026-11-23T11:00:00.000Z' },
  ]);

  assert.deepStrictEqual(runs.map((run) => run.session), ['session-123456789']);
  const view = runView(runs[0], 'session-123456789');
  assert.match(view.label, /^chat · .+ · session-$/, 'label: agent + local start time + id');
  assert.deepStrictEqual(Object.assign(view, { label: 'x' }), {
    session: 'session-123456789',
    label: 'x',
    isRunning: true,
    isSelected: true,
    credits: '2.5 credits',
  });
  assert.deepStrictEqual(normalizeRuns({ error: 'unavailable' }), []);
});

test('team adapter: a built-in subagent named after a role gets that role, its node and its own context', () => {
  const f = teamFlow('team-task');
  const ad = A.createCopilotAdapter(f);
  const id = 'sub-1';
  const lines = [
    { type: 'subagent.selected', timestamp: '2026-11-23T09:59:59Z', data: { agentName: 'team-orchestrator', tools: ['bash', 'task'] } },
    { type: 'subagent.started', agentId: id, timestamp: '2026-11-23T10:00:00Z', data: { toolCallId: 'c1', agentName: 'general-purpose', agentDisplayName: 'tester-expert', model: 'gpt-5.6-sol' } },
    { type: 'session.usage_record', agentId: id, timestamp: '2026-11-23T10:00:01Z', data: { usage: { model: 'gpt-5.6-sol', inputTokens: 30000 } } },
    { type: 'session.usage_record', timestamp: '2026-11-23T10:00:02Z', data: { usage: { model: 'claude-opus-5.5', inputTokens: 90000 } } },
  ];
  const evs = lines.flatMap((l) => ad.push(JSON.stringify(l)));
  const s = fold(f, evs);
  assert.ok(evs.some((e) => e.type === 'node.enter' && e.node === 't-tests' && e.agent === 'tester-expert'));
  assert.strictEqual(s.agents['tester-expert'].ctxPeak, 30000 / 200000, 'subagent context is its own');
  assert.strictEqual(s.agents['team-orchestrator'].ctxPeak, 90000 / 200000, 'main chat context stays separate');
});

test('team reducer: an agent that finished a marked stage is no longer shown as working', () => {
  const f = teamFlow('team-task');
  const s = fold(f, [
    { t: 1, type: 'node.enter', node: 't-tests', agent: 'tester-expert', task: 'TASK-1' },
    { t: 2, type: 'agent.end', agent: 'tester-expert' },
    { t: 3, type: 'node.enter', node: 't-impl', agent: 'backend-expert', task: 'TASK-1' },
    { t: 4, type: 'node.exit', node: 't-impl', task: 'TASK-1', ok: true },
  ]);
  assert.strictEqual(s.agents['tester-expert'].status, 'done');
  assert.strictEqual(s.agents['backend-expert'].status, 'done');
});

test('team adapter: a chat that never selected the orchestrator is "other-chat"; PM owns intake', () => {
  const f = teamFlow('team-task');
  const usage = JSON.stringify({ type: 'session.usage_record', timestamp: '2026-11-23T10:00:01Z', data: { usage: { inputTokens: 50000 } } });
  const plain = A.createCopilotAdapter(f);
  const s1 = fold(f, plain.push(usage));
  assert.strictEqual(s1.agents['other-chat'].ctxPeak, 50000 / 200000);
  assert.strictEqual(s1.agents['team-orchestrator'].ctxPeak, 0, 'a plain chat never shows as the orchestrator');
  const orch = A.createCopilotAdapter(f);
  orch.push(JSON.stringify({ type: 'subagent.selected', timestamp: '2026-11-23T10:00:00Z', data: { agentName: 'team-orchestrator' } }));
  assert.strictEqual(fold(f, orch.push(usage)).agents['team-orchestrator'].ctxPeak, 50000 / 200000);
  const enter = orch.push(toolLine('node stage.mjs t-intake start TASK-1')).find((e) => e.type === 'node.enter');
  assert.deepStrictEqual([enter.node, enter.agent], ['t-intake', 'project-manager']);
  for (const [node, owner] of [['t-aplan', 'project-architect'], ['t-accept', 'project-manager']]) {
    const e = orch.push(toolLine('node stage.mjs ' + node + ' start TASK-1')).find((x) => x.type === 'node.enter');
    assert.deepStrictEqual([e.node, e.agent], [node, owner], node + ' belongs to ' + owner);
  }
  const sprint = A.createCopilotAdapter(teamFlow('team-sprint'));
  const sa = sprint.push(toolLine('node stage.mjs s-accept start TASK-1')).find((x) => x.type === 'node.enter');
  assert.strictEqual(sa && sa.agent, 'project-manager');
  const sl = sprint.push(toolLine('node stage.mjs s-impl start SPRINT-RH-1 && node stage.mjs loop SPRINT-RH-1 2'));
  assert.strictEqual(sl.find((x) => x.type === 'node.enter').task, 'SPRINT-RH-1', 'task ids need not start with T');
  assert.ok(sl.some((x) => x.type === 'loop' && x.task === 'SPRINT-RH-1' && x.n === 2));
});

test('sessions: repo, root agent and start time label sessions from several IDE windows', () => {
  const { repoOfContext } = A;
  assert.strictEqual(repoOfContext({ repository: 'ariel-j/AI-AGENTS-STRUCTURE', cwd: '/x/y' }), 'AI-AGENTS-STRUCTURE');
  assert.strictEqual(repoOfContext({ cwd: '/home/u/Documents/dagger/common_W/' }), 'common_W');
  assert.strictEqual(repoOfContext({ cwd: '/home/u/.copilot/chats/30418b50' }), 'chat');
  assert.strictEqual(repoOfContext(undefined), null);
  const start = { type: 'session.start', timestamp: '2026-11-23T10:00:00.000Z', data: { sessionId: 's1', context: { cwd: '/w/dagger', repository: 'me/dagger' } } };
  const ev = A.createCopilotAdapter(teamFlow('team-task')).push(JSON.stringify(start)).find((e) => e.type === 'run.start');
  assert.strictEqual(ev.repo, 'dagger', 'live run.start carries the repo');
  assert.strictEqual(require('../core/runs.js').summarizeSession('s1', [start]).repo, 'dagger', '/api/runs carries the repo');
  const R = require('../viewer/runs-panel.js');
  const label = R.sessionLabel('441b9979-aaaa', { repo: 'dagger', rootAgent: 'team-orchestrator', startedAt: '2026-11-23T10:00:00Z' });
  assert.match(label, /^dagger · team-orchestrator · .+ · 441b9979$/);
  assert.strictEqual(R.sessionLabel('5e0494ba-x', { repo: 'dagger' }), 'dagger · chat · 5e0494ba', 'a plain chat');
  assert.strictEqual(R.sessionLabel('abcdef12-x'), 'Session abcdef12', 'no metadata yet');
});
