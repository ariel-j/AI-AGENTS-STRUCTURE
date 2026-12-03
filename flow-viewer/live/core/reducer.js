/*
 * State port: a pure fold over canonical events. No DOM, no I/O.
 * The same code runs in the browser (live, replay, simulator) and in node (tests).
 *
 * Canonical event = { t: ms, type, ...fields }. Types:
 *   run.start {title, workItem}        run.end {result}
 *   node.enter {node, agent?, task?}   node.exit {node, task?, ok}
 *   agent.start {agent, node?, task?}  agent.end {agent, task?}   agent.wait {agent, task?, reason}
 *   tool {agent, task?, tool, summary, status: ok|denied|error}
 *   usage {agent, task?, credits?, ctxTokens?}   (credits = delta, ctxTokens = absolute)
 *   compaction {agent, task?, after?, reset?}  (reset:true = planned fresh context at a checkpoint, not a compaction)
 *   permission {agent, state: requested|approved|denied, kind?, summary?, reason?, source?}  (CLI asked the developer to approve a tool call)
 *   usage extras: window (real context limit), attrib (credits attributed to the agent without adding to the total)
 *   memory {agent, task?, layer, file?, action?}  (an agent saved to one of the flow's memory layers; action: write|refresh|correct)
 *   tool.status: ok | error | denied | warn
 *   gate.open {gate}  gate.pass {gate}  gate.reject {gate}
 *   ask {agent, question}  answer {agent}
 *   loop {task, n, node?}  task {task, status}  note {text, level?}
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.AFV = root.AFV || {}; Object.assign(root.AFV, factory()); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FEED_MAX = 400;
  const keyOf = (task) => task || '-';

  function initialState(flow) {
    const s = {
      flowId: flow.id,
      title: '',
      t0: null,
      t: 0,
      ended: null,
      nodes: {},
      agents: {},
      tasks: {},
      gates: {},
      credits: { total: 0, preCode: 0, byAgent: {}, atGate: {} },
      counters: { events: 0, unknown: 0, tools: 0, denied: 0, errors: 0, asks: 0, loops: 0, compactions: 0, resets: 0, warns: 0, prompts: 0, permDenied: 0 },
      feed: [],
      memory: {},
      pulseSeq: 0,
      pulses: [],
      lastNode: {},
      pending: null,
      codeStarted: false,
      _flow: flow,
    };
    (flow.nodes || []).forEach((n) => { s.nodes[n.id] = { status: 'idle', runs: 0, active: [], lastT: 0 }; });
    (flow.agents || []).forEach((a) => {
      s.agents[a.id] = { status: 'idle', runs: {}, starts: 0, tools: 0, credits: 0, compactions: 0, resets: 0, ctxPct: 0, ctxPeak: 0, window: a.window || 0 };
    });
    return s;
  }

  function getAgent(s, id) {
    if (!s.agents[id]) s.agents[id] = { status: 'idle', runs: {}, starts: 0, tools: 0, credits: 0, compactions: 0, resets: 0, ctxPct: 0, ctxPeak: 0, window: 200000, adhoc: true };
    return s.agents[id];
  }
  function getRun(a, task) {
    const k = keyOf(task);
    if (!a.runs[k]) a.runs[k] = { task: task || null, node: null, status: 'idle', tool: '', since: 0, ctx: 0 };
    return a.runs[k];
  }
  function recompute(a) {
    let st = 'idle', pct = 0;
    Object.keys(a.runs).forEach((k) => {
      const r = a.runs[k];
      if (r.status === 'waiting') st = 'waiting';
      else if (r.status === 'working' && st !== 'waiting') st = 'working';
      else if (r.status === 'done' && st === 'idle') st = 'done';
      if (a.window) pct = Math.max(pct, r.ctx / a.window);
    });
    a.status = st;
    a.ctxPct = pct;
    a.ctxPeak = Math.max(a.ctxPeak, pct);
  }
  function releaseGate(s, flow, gate) {
    const gn = (flow.nodes || []).find((x) => x.gate === gate);
    if (!gn) return;
    Object.keys(s.agents).forEach((id) => {
      const a = s.agents[id];
      Object.keys(a.runs).forEach((k) => {
        const r = a.runs[k];
        if (r.node === gn.id && r.status === 'waiting') { r.status = 'idle'; r.tool = ''; }
      });
      recompute(a);
    });
  }
  function say(s, ev, text, level) {
    s.feed.push({ t: ev.t, type: ev.type, agent: ev.agent || null, task: ev.task || null, text, level: level || 'info' });
    if (s.feed.length > FEED_MAX) s.feed.splice(0, s.feed.length - FEED_MAX);
  }
  function fmtCredits(n) { return (Math.round(n * 10) / 10).toString(); }

  /** Mutates and returns state. */
  function apply(s, ev) {
    if (s.t0 === null) s.t0 = ev.t;
    s.t = Math.max(s.t, ev.t);
    s.counters.events++;
    const flow = s._flow;
    switch (ev.type) {
      case 'run.start':
        s.title = ev.title || s.title;
        say(s, ev, 'Run started' + (ev.workItem ? ' on work item ' + ev.workItem : ''), 'milestone');
        break;
      case 'run.end':
        s.ended = { result: ev.result || 'done', t: ev.t };
        say(s, ev, 'Run ended: ' + (ev.result || 'done'), 'milestone');
        break;
      case 'node.enter': {
        const n = s.nodes[ev.node];
        if (!n) { s.counters.unknown++; break; }
        const lk = keyOf(ev.task);
        const cands = [s.lastNode[lk], s.lastNode['-']].concat(Object.keys(s.lastNode).map((k) => s.lastNode[k]));
        const from = cands.find((c) => c && c !== ev.node && (flow.edges || []).some((e) => e.from === c && e.to === ev.node));
        if (from) {
          s.pulseSeq++;
          s.pulses.push({ from, to: ev.node, seq: s.pulseSeq });
          if (s.pulses.length > 30) s.pulses.shift();
        }
        s.lastNode[lk] = ev.node;
        n.runs++;
        n.lastT = ev.t;
        if (ev.task && n.active.indexOf(ev.task) < 0) n.active.push(ev.task);
        n.status = 'active';
        if (ev.agent) {
          const a = getAgent(s, ev.agent);
          const r = getRun(a, ev.task);
          r.node = ev.node; r.status = 'working'; r.since = ev.t;
          recompute(a);
        }
        break;
      }
      case 'node.exit': {
        const n = s.nodes[ev.node];
        if (!n) { s.counters.unknown++; break; }
        if (ev.task) n.active = n.active.filter((t) => t !== ev.task);
        if (!n.active.length) n.status = ev.ok === false ? 'failed' : 'done';
        if (ev.ok === false) say(s, ev, 'Stage ' + ev.node + ' failed' + (ev.task ? ' (' + ev.task + ')' : ''), 'bad');
        // whoever was working on this stage is done with it
        Object.keys(s.agents).forEach((id) => {
          const a = s.agents[id];
          Object.keys(a.runs).forEach((k) => { const r = a.runs[k]; if (r.node === ev.node && r.status === 'working' && (!ev.task || r.task === ev.task)) { r.status = 'done'; r.tool = ''; } });
          recompute(a);
        });
        break;
      }
      case 'agent.start': {
        const a = getAgent(s, ev.agent);
        const r = getRun(a, ev.task);
        r.status = 'working'; r.since = ev.t; r.tool = '';
        if (ev.node) r.node = ev.node;
        a.starts++;
        recompute(a);
        say(s, ev, ev.agent + (ev.task ? ' [' + ev.task + ']' : '') + ' starts', 'info');
        break;
      }
      case 'agent.end': {
        const a = getAgent(s, ev.agent);
        // a subagent end carries no task: it ends every run the agent had open (marker runs are keyed by task)
        const runs = ev.task ? [getRun(a, ev.task)] : Object.keys(a.runs).map((k) => a.runs[k]).filter((r) => r.status !== 'idle');
        if (!runs.length) runs.push(getRun(a));
        runs.forEach((r) => { r.status = 'done'; r.tool = ''; });
        recompute(a);
        break;
      }
      case 'agent.wait': {
        const a = getAgent(s, ev.agent);
        const r = getRun(a, ev.task);
        r.status = 'waiting'; r.tool = ev.reason || 'waiting';
        if (ev.gate) { const gn = (flow.nodes || []).find((x) => x.gate === ev.gate); if (gn) r.node = gn.id; }
        recompute(a);
        break;
      }
      case 'tool': {
        const a = getAgent(s, ev.agent);
        const r = getRun(a, ev.task);
        if (r.status === 'idle' || r.status === 'done') r.status = 'working';
        r.tool = (ev.tool || 'tool') + (ev.summary ? ': ' + ev.summary : '');
        a.tools++;
        s.counters.tools++;
        if (ev.status === 'denied') {
          s.counters.denied++;
          say(s, ev, 'guard denied ' + (ev.tool || 'tool') + (ev.summary ? ': ' + ev.summary : ''), 'bad');
        } else if (ev.status === 'warn') {
          s.counters.warns++;
          say(s, ev, 'validator warning on ' + (ev.tool || 'tool') + (ev.summary ? ': ' + ev.summary : ''), 'warn');
        } else if (ev.status === 'error') {
          s.counters.errors++;
          say(s, ev, (ev.tool || 'tool') + ' failed' + (ev.summary ? ': ' + ev.summary : ''), 'warn');
        } else {
          say(s, ev, (ev.tool || 'tool') + (ev.summary ? ': ' + ev.summary : ''), 'tool');
        }
        recompute(a);
        break;
      }
      case 'usage': {
        const a = getAgent(s, ev.agent);
        const r = getRun(a, ev.task);
        if (typeof ev.credits === 'number') {
          s.credits.total += ev.credits;
          a.credits += ev.credits;
          s.credits.byAgent[ev.agent] = (s.credits.byAgent[ev.agent] || 0) + ev.credits;
          if (!s.codeStarted) s.credits.preCode += ev.credits;
        }
        if (typeof ev.attrib === 'number') { a.credits += ev.attrib; s.credits.byAgent[ev.agent] = (s.credits.byAgent[ev.agent] || 0) + ev.attrib; }
        if (typeof ev.window === 'number' && ev.window > 0) a.window = ev.window;
        if (typeof ev.ctxTokens === 'number') r.ctx = ev.ctxTokens;
        recompute(a);
        break;
      }
      case 'permission': {
        const a = getAgent(s, ev.agent);
        const r = getRun(a, ev.task);
        if (ev.state === 'requested') {
          s.counters.prompts++;
          if (r.status === 'working') { r.status = 'waiting'; r.tool = 'permission prompt'; }
          say(s, ev, 'permission prompt' + (ev.kind ? ' (' + ev.kind + ')' : '') + (ev.summary ? ': ' + ev.summary : ''), 'warn');
        } else {
          if (r.status === 'waiting' && r.tool === 'permission prompt') { r.status = 'working'; r.tool = ''; }
          if (ev.state === 'denied') {
            s.counters.permDenied++;
            say(s, ev, 'permission refused' + (ev.source ? ' (' + ev.source + ')' : '') + (ev.reason ? ': ' + String(ev.reason).replace(/-/g, ' ') : ''), 'bad');
          }
        }
        break;
      }
      case 'compaction': {
        const a = getAgent(s, ev.agent);
        const r = getRun(a, ev.task);
        const before = r.ctx;
        r.ctx = typeof ev.after === 'number' ? ev.after : Math.round(r.ctx * 0.15);
        if (ev.reset) {
          a.resets++; s.counters.resets++;
          recompute(a);
          say(s, ev, ev.agent + ' fresh context at checkpoint (' + Math.round(before / 1000) + 'k → ' + Math.round(r.ctx / 1000) + 'k)', 'info');
          break;
        }
        a.compactions++;
        s.counters.compactions++;
        recompute(a);
        say(s, ev, ev.agent + ' context compacted (' + Math.round(before / 1000) + 'k → ' + Math.round(r.ctx / 1000) + 'k)', 'warn');
        break;
      }
      case 'gate.open': {
        s.gates[ev.gate] = Object.assign(s.gates[ev.gate] || {}, { status: 'open', openedAt: ev.t });
        const n = (flow.nodes || []).find((x) => x.gate === ev.gate);
        if (n && s.nodes[n.id]) {
          s.nodes[n.id].status = 'waiting';
          const from = s.lastNode['-'];
          if (from && from !== n.id && (flow.edges || []).some((e) => e.from === from && e.to === n.id)) {
            s.pulseSeq++; s.pulses.push({ from, to: n.id, seq: s.pulseSeq });
          }
          s.lastNode['-'] = n.id;
        }
        say(s, ev, ev.gate + ' open: waiting for ' + (((flow.agents || []).find((a) => a.kind === 'human') || {}).label || 'the developer'), 'gate');
        break;
      }
      case 'gate.pass': {
        s.gates[ev.gate] = Object.assign(s.gates[ev.gate] || {}, { status: 'approved', at: ev.t });
        s.credits.atGate[ev.gate] = s.credits.total;
        const n = (flow.nodes || []).find((x) => x.gate === ev.gate);
        if (n && s.nodes[n.id]) s.nodes[n.id].status = 'done';
        if (flow.meta && flow.meta.preCodeGate === ev.gate) s.codeStarted = true;
        releaseGate(s, flow, ev.gate);
        say(s, ev, ev.gate + ' approved (' + fmtCredits(s.credits.total) + ' credits so far)', 'gate');
        break;
      }
      case 'gate.reject': {
        s.gates[ev.gate] = Object.assign(s.gates[ev.gate] || {}, { status: 'rejected', at: ev.t });
        const n = (flow.nodes || []).find((x) => x.gate === ev.gate);
        if (n && s.nodes[n.id]) s.nodes[n.id].status = 'failed';
        releaseGate(s, flow, ev.gate);
        say(s, ev, ev.gate + ' sent back for rework', 'warn');
        break;
      }
      case 'ask': {
        s.pending = { agent: ev.agent, question: ev.question || '', t: ev.t };
        s.counters.asks++;
        const a = getAgent(s, ev.agent);
        const r = getRun(a, ev.task);
        r.status = 'waiting'; r.tool = 'asking the developer';
        recompute(a);
        say(s, ev, ev.agent + ' asks: ' + (ev.question || '…'), 'ask');
        break;
      }
      case 'answer': {
        s.pending = null;
        const a = getAgent(s, ev.agent);
        const r = getRun(a, ev.task);
        r.status = 'working'; r.tool = '';
        recompute(a);
        say(s, ev, 'developer answers ' + ev.agent, 'ask');
        break;
      }
      case 'loop': {
        s.tasks[ev.task] = Object.assign(s.tasks[ev.task] || { status: 'running' }, { loops: ev.n });
        s.counters.loops++;
        say(s, ev, ev.task + ' review loop ' + ev.n, 'warn');
        const cap = flow.meta && flow.meta.loopCap;
        if (cap && ev.n > cap) say(s, ev, ev.task + ' passed the loop cap (' + cap + '): escalate to Architect, then Ariel', 'warn');
        break;
      }
      case 'task': {
        s.tasks[ev.task] = Object.assign(s.tasks[ev.task] || { loops: 0 }, { status: ev.status });
        say(s, ev, ev.task + ' ' + ev.status, 'milestone');
        break;
      }
      case 'memory': {
        const id = ev.layer || 'unknown';
        const m = s.memory[id] || (s.memory[id] = { writes: 0, lastT: 0, lastAgent: null, lastFile: '', lastAction: '' });
        m.writes++; m.lastT = ev.t; m.lastAgent = ev.agent || null; m.lastFile = ev.file || ''; m.lastAction = ev.action || 'write';
        s.counters.memWrites = (s.counters.memWrites || 0) + 1;
        const lay = (((flow.meta || {}).memory || {}).layers || []).find((l) => l.id === id);
        say(s, ev, 'saved to memory layer: ' + (lay ? lay.label : id) + (ev.file ? ' (' + ev.file + ')' : '') + (ev.action && ev.action !== 'write' ? ' [' + ev.action + ']' : '') + (lay && lay.humanOnly && ev.agent !== 'human' ? ' (human-only layer!)' : ''), lay && lay.humanOnly && ev.agent !== 'human' ? 'warn' : 'mem');
        break;
      }
      case 'note':
        say(s, ev, ev.text || '', ev.level || 'info');
        break;
      default:
        s.counters.unknown++;
    }
    return s;
  }

  function fold(flow, events, upToT) {
    const s = initialState(flow);
    for (let i = 0; i < events.length; i++) {
      if (upToT !== undefined && events[i].t > upToT) break;
      apply(s, events[i]);
    }
    return s;
  }

  function summary(s) {
    const total = s.credits.total;
    return {
      elapsedMs: s.t0 === null ? 0 : s.t - s.t0,
      credits: total,
      preCode: s.credits.preCode,
      preCodePct: total > 0 ? s.credits.preCode / total : 0,
      tools: s.counters.tools,
      denied: s.counters.denied,
      loops: s.counters.loops,
      compactions: s.counters.compactions,
      resets: s.counters.resets,
      memWrites: s.counters.memWrites || 0,
      prompts: s.counters.prompts,
      permDenied: s.counters.permDenied,
      warns: s.counters.warns,
      asks: s.counters.asks,
    };
  }

  return { initialState, apply, fold, summary };
});
