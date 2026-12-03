/*
 * Source adapter: GitHub Copilot CLI session log (~/.copilot/session-state/<id>/events.jsonl) -> canonical events.
 *
 * STATUS: the raw field names below are ASSUMED. Known from be-agentic: the file has `session.usage_checkpoint`
 * (with totalNanoAiu), `subagent.selected`, per-agent ids and tool calls. Everything else is a best guess.
 * To fix the mapping quickly, run:   node scripts/probe-events.mjs <events.jsonl>
 * It prints every raw event type with one sample, and how many lines this adapter could map.
 * Unmapped types are never silently dropped: the viewer shows "mapped / unmapped" counts.
 *
 * Stage markers (recommended, reliable): an agent runs `node scripts/stage.mjs <node> start|end|fail [T1]`
 * or prints `[stage: <node> T1]`. The adapter turns those into node.enter / node.exit for the flow.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.AFV = root.AFV || {}; Object.assign(root.AFV, factory()); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CANONICAL = new Set(['run.start', 'run.end', 'node.enter', 'node.exit', 'agent.start', 'agent.end', 'agent.wait', 'tool', 'usage',
    'compaction', 'gate.open', 'gate.pass', 'gate.reject', 'ask', 'answer', 'loop', 'task', 'note', 'memory', 'permission']);

  /* Types seen in real logs that carry no workflow information (telemetry, prompts, classifier side-calls). Counted, not shown. */
  const IGNORED = /^(model\.|assistant\.turn_|hook\.(start|end)$|system\.message|system\.notification|skill\.context_delivered|skill\.invoked_ref|instruction\.|session\.(model_change|info|mode_notice|permissions_changed|usage_record$)|subagent\.configured|session\.compaction_start)/;

  function isCanonical(obj) { return obj && typeof obj.type === 'string' && CANONICAL.has(obj.type) && typeof obj.t === 'number'; }

  function brief(args) {
    if (args == null) return '';
    if (typeof args === 'string') return args.slice(0, 70);
    const v = args.command || args.cmd || args.path || args.file_path || args.pattern || args.query || args.url || args.description || '';
    return String(v).replace(/\s+/g, ' ').slice(0, 70);
  }
  function pick(o, keys) { for (const k of keys) if (o && o[k] != null) return o[k]; return undefined; }
  // short repo name for a session.start `context`: GitHub repo, else the folder; a VS Code chat outside a repo is "chat"
  function repoOfContext(ctx) {
    if (!ctx) return null;
    if (ctx.repository) return String(ctx.repository).split('/').pop();
    const dir = String(ctx.gitRoot || ctx.cwd || '');
    if (!dir || /[\\/]\.copilot[\\/]chats[\\/]/.test(dir)) return dir ? 'chat' : null;
    return dir.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || null;
  }


  /*
   * Workflow event lines written by scripts/workflow-state.mjs and .github/hooks/validator.mjs:
   * { v:1, ts:<ISO>, source:'workflow-state'|'validator', type, status, ... }  ->  canonical events.
   * Nodes are mapped by node id (explicit `node`, else flow.meta.workflowStages[stage][role], else the result stage via
   * flow.meta.resultNodes), never by stage number alone: our stages 1-9 group some viewer boxes.
   */
  const WF_SOURCES = /^(workflow-state|validator)$/;
  function isWorkflowLine(o) { return !!o && o.v === 1 && WF_SOURCES.test(String(o.source || '')) && typeof o.type === 'string'; }
  const stripRole = (r) => String(r || '').replace(/^copilot-instructions-/, '');

  function createWorkflowAdapter(flow) {
    const meta = flow.meta || {};
    const known = new Set((flow.nodes || []).map((n) => n.id));
    const stageMap = meta.workflowStages || {};
    const resultNodes = meta.resultNodes || { red: 'tw', implement: 'dev', verify: 'ver', review: 'rev', story: 'scheck' };
    const layers = ((meta.memory || {}).layers || []).map((l) => ({ id: l.id, res: (l.paths || []).map((x) => new RegExp(x, 'i')) }));
    const KIND_LAYER = { decision: 'requirements', fact: 'repo-facts', lesson: 'lessons' };
    const st = { active: {}, loops: {}, lastRole: null, lines: 0, mapped: 0, unmapped: {} };
    const key = (node, task) => node + '|' + (task || '-');

    function stageNode(n, role, explicit) {
      if (explicit && known.has(explicit)) return explicit;
      const m = stageMap[String(n)];
      const node = typeof m === 'string' ? m : (m && m[role]) || null;
      return node && known.has(node) ? node : null;
    }
    function enter(out, ts, node, agent, task, stage) {
      const k = key(node, task);
      if (st.active[k]) return;
      st.active[k] = { node, agent, task: task || null, stage: stage == null ? null : Number(stage) };
      out.push({ t: ts, type: 'node.enter', node, agent, task: task || undefined });
      out.push({ t: ts, type: 'agent.start', agent, node, task: task || undefined });
    }
    function exit(out, ts, k, ok) {
      const a = st.active[k];
      if (!a) return;
      delete st.active[k];
      out.push({ t: ts, type: 'node.exit', node: a.node, task: a.task || undefined, ok });
      out.push({ t: ts, type: 'agent.end', agent: a.agent, task: a.task || undefined });
    }
    function layerFor(kind, ref) {
      const hit = layers.find((l) => l.res.some((re) => re.test(ref)));
      return hit ? hit.id : (KIND_LAYER[kind] || 'unknown');
    }

    function push(raw) {
      st.lines++;
      const ts = Date.parse(raw.ts) || Date.now();
      const out = [];
      const type = raw.type, status = raw.status;
      const task = raw.task || undefined;
      if (type === 'run') {
        if (status === 'start') {
          out.push({ t: ts, type: 'run.start', title: String(raw.run || 'run') + (raw.detail ? ' · ' + raw.detail : '') });
          if (known.has('setup')) enter(out, ts, 'setup', 'team-lead', null, null); // run init: worktrees and ledger, until the first task starts
        } else {
          Object.keys(st.active).forEach((k) => exit(out, ts, k, true));
          out.push({ t: ts, type: 'run.end', result: 'run ' + (raw.run || '') + ' closed' });
        }
      } else if (type === 'stage') {
        const role = stripRole(raw.role), n = raw.stage;
        const node = stageNode(n, role, raw.node);
        st.lastRole = role;
        if (status === 'start') {
          if (Number(n) >= 5) exit(out, ts, key('setup', null), true);
          if (Number(n) === 9) exit(out, ts, key('live', null), true); // the developer's live test is over when closeout starts
          if (node) enter(out, ts, node, role, task, n);
          else out.push({ t: ts, type: 'note', text: 'stage ' + n + ' (' + role + ') has no node in this flow', level: 'warn' });
        } else {
          // end: close the resolved node and everything else still open in this stage (stage 7 ends under another role than it began)
          const ks = Object.keys(st.active).filter((k) => st.active[k].stage === Number(n) && (!task || st.active[k].task === task || !st.active[k].task));
          if (node && st.active[key(node, task)] && ks.indexOf(key(node, task)) < 0) ks.push(key(node, task));
          ks.forEach((k) => exit(out, ts, k, true));
        }
      } else if (type === 'result') {
        const actor = stripRole(raw.actor), stage = raw.stage;
        const node = resultNodes[stage];
        const ok = status === 'pass' || (stage === 'red' && status === 'fail'); // red tests must fail first
        if (node && known.has(node)) {
          enter(out, ts, node, actor, task, null);
          exit(out, ts, key(node, task), ok);
        } else {
          out.push({ t: ts, type: 'note', agent: actor, task, text: (task || '') + ' ' + stage + ': ' + status + ' (' + actor + ')', level: ok ? 'info' : 'warn' });
        }
        if (!ok && node) out.push({ t: ts, type: 'note', agent: actor, task, text: (task || '') + ' ' + stage + ' ' + status, level: status === 'unproven' ? 'warn' : 'bad' });
        if (stage === 'verify' && status === 'fail') { st.loops[task] = (st.loops[task] || 0) + 1; out.push({ t: ts, type: 'loop', task, n: st.loops[task] }); }
      } else if (type === 'task') {
        out.push({ t: ts, type: 'task', task, status });
        if (status === 'in_progress') exit(out, ts, key('setup', null), true);
        if (status === 'rework') { st.loops[task] = (st.loops[task] || 0) + 1; out.push({ t: ts, type: 'loop', task, n: st.loops[task] }); }
        if (status === 'stuck' || status === 'blocked') out.push({ t: ts, type: 'note', task, text: task + ' ' + status + (raw.detail ? ': ' + raw.detail : ''), level: 'warn' });
      } else if (type === 'consult') {
        const k = key('advisor', task);
        if (status === 'start') { if (known.has('advisor')) enter(out, ts, 'advisor', 'advisor', task, null); }
        else exit(out, ts, k, true);
        out.push({ t: ts, type: 'note', agent: 'advisor', task, text: 'advisor consult ' + status + ' for ' + task + (raw.detail ? ' (' + raw.detail + ')' : ''), level: 'info' });
      } else if (type === 'gate') {
        const actor = stripRole(raw.actor) || 'pm', gate = raw.gate;
        if (status === 'presented') { out.push({ t: ts, type: 'gate.open', gate }); out.push({ t: ts, type: 'agent.wait', agent: actor, gate, reason: 'waiting for the developer at ' + gate }); }
        else if (status === 'approved' || status === 'sealed' || status === 'rebound') {
          out.push({ t: ts, type: 'gate.pass', gate });
          if (gate === 'G3' && status === 'approved' && known.has('live')) enter(out, ts, 'live', 'human', null, null); // the developer runs the live test next
          if (status !== 'approved') out.push({ t: ts, type: 'note', text: gate + ' ' + status + (raw.detail ? ': ' + raw.detail : ''), level: 'info' });
        } else out.push({ t: ts, type: 'gate.reject', gate });
      } else if (type === 'question') {
        const actor = stripRole(raw.actor) || 'pm-grill';
        if (status === 'open') out.push({ t: ts, type: 'ask', agent: actor, question: raw.id + (raw.group ? ' (' + raw.group + ')' : '') });
        else out.push({ t: ts, type: 'answer', agent: actor });
      } else if (type === 'memory') {
        const ref = String(raw.detail || '');
        out.push({ t: ts, type: 'memory', agent: stripRole(raw.actor) || 'pm', layer: layerFor(raw.kind, ref), file: ref.split(/[\\/]/).slice(-2).join('/').slice(0, 60), action: 'write' });
      } else if (type === 'reset') {
        out.push({ t: ts, type: 'compaction', agent: stripRole(raw.role), reset: true });
      } else if (type === 'verify') {
        out.push({ t: ts, type: 'note', text: 'plan hash check ' + status + (raw.detail ? ': ' + raw.detail : ''), level: status === 'fail' ? 'bad' : 'info' });
      } else if (type === 'tool' && raw.source === 'validator') {
        const agent = stripRole(raw.agent) || st.lastRole || 'pm';
        out.push({ t: ts, type: 'tool', agent, task, tool: raw.tool || 'tool', summary: raw.check + (raw.detail ? ': ' + raw.detail : '') + (raw.path ? ' (' + String(raw.path).split(/[\\/]/).slice(-2).join('/') + ')' : ''), status: 'warn' });
      }
      if (out.length || (type === 'stage' && status === 'end')) st.mapped++; else st.unmapped[type + '.' + status] = (st.unmapped[type + '.' + status] || 0) + 1;
      return out;
    }
    return { push, stats: () => ({ lines: st.lines, mapped: st.mapped, unmapped: st.unmapped }) };
  }

  function createAdapter(flow) {
    const wfAdapter = createWorkflowAdapter(flow);
    const agents = {};
    (flow.agents || []).forEach((a) => { agents[a.id] = a; agents[(a.label || a.id).toLowerCase()] = a; });
    const nodesOf = {};
    (flow.nodes || []).forEach((n) => [n.agent].concat(n.agents || []).forEach((a) => { if (a) (nodesOf[a] = nodesOf[a] || []).push(n.id); }));
    const known = new Set((flow.nodes || []).map((n) => n.id));
    const nodeById = {}; (flow.nodes || []).forEach((n) => (nodeById[n.id] = n));
    const gates = new Set((flow.nodes || []).filter((n) => n.gate).map((n) => n.gate));
    const ROOT = (flow.meta && flow.meta.rootAgent) || 'pm';
    // a chat that never selected ROOT as its agent (e.g. a plain VS Code chat) is not the orchestrator
    const OTHER = (flow.meta && flow.meta.otherAgent) || ROOT;
    // markers count only when a shell runs them, so editing a doc that shows marker examples moves nothing
    const SHELL_TOOL = /bash|shell|powershell|terminal|command|exec/i;
    // memory layers: an edit/create tool call whose path matches a layer's regex counts as a save to that layer.
    // Writes made through a shell (redirects, sed -i) are not seen here; a state helper that emits `memory` events covers those.
    const layers = (((flow.meta || {}).memory || {}).layers || []).map((l) => ({ id: l.id, res: (l.paths || []).map((x) => new RegExp(x, 'i')) }));
    const WRITE_TOOL = /edit|create|write|apply_patch|str_replace|insert/i;
    function memEvents(tool, args, summary, agent, ts) {
      if (!layers.length || !WRITE_TOOL.test(tool)) return [];
      const target = String((args && (args.path || args.file_path || args.filePath)) || summary || '');
      const hit = layers.find((l) => l.res.some((re) => re.test(target)));
      return hit ? [{ t: ts, type: 'memory', agent, layer: hit.id, file: target.split(/[\\/]/).slice(-2).join('/').slice(0, 60), action: 'write' }] : [];
    }

    const st = { lastNano: 0, started: false, curNode: {}, root: null, pendingAsk: null, lines: 0, mapped: 0, unmapped: {}, samples: {}, ignored: {},
      byAgentId: {}, toolAgent: {}, seenUsage: {}, window: 0, taskOfCall: {}, taskOfAgentId: {} };
    const stageNodes = ((flow.meta || {}).stageNodes) || {};

    function agentId(raw) {
      if (!raw) return null;
      const k = String(raw).toLowerCase().replace(/^.*[:/]/, '').replace(/\.agent(\.md)?$/, '');
      return agents[k] ? agents[k].id : k;
    }
    function nodeFor(agent, explicit) {
      if (explicit && known.has(explicit)) return explicit;
      if (st.curNode[agent]) return st.curNode[agent];
      const list = nodesOf[agent] || [];
      return list[0] || null;
    }
    function stageMarkers(text, ev, ts, agent) {
      const res = [];
      if (typeof text !== 'string') return res;
      const nodeEv = (node, act, task) => {
        if (!known.has(node)) return;
        // the main chat often runs markers for a role it plays: credit the node's owner
        const who = (nodesOf[agent] || []).includes(node) ? agent : (nodeById[node].agent || agent);
        if (act === 'start') { st.curNode[who] = node; res.push({ t: ts, type: 'node.enter', node, agent: who, task }); }
        else res.push({ t: ts, type: 'node.exit', node, task, ok: act !== 'fail' });
      };
      // every marker in the text, in order:  <node> start|end|fail [task]  |  gate <id> open|pass|reject  |  loop <task> <n>
      const re = /stage\.mjs\s+(?:gate\s+([\w-]+)\s+(open|pass|reject)\b|loop\s+([A-Z][\w-]*)\s+(\d+)|([\w-]+)\s+(start|end|fail)(?:\s+([A-Z][\w-]*))?)/g;
      let nodeMarkers = 0;
      for (const g of text.matchAll(re)) {
        if (g[1]) { if (gates.has(g[1])) res.push({ t: ts, type: 'gate.' + g[2], gate: g[1] }); }
        else if (g[3]) res.push({ t: ts, type: 'loop', task: g[3], n: Number(g[4]) });
        else { nodeMarkers++; nodeEv(g[5], g[6], g[7]); }
      }
      const m = /\[stage:\s*([\w-]+)(?:\s+([A-Z][\w-]*))?\]/.exec(text);
      if (m && !nodeMarkers) nodeEv(m[1], 'start', m[2]);
      return res;
    }

    /** returns an array of canonical events for one raw line (object or JSON string) */
    function push(line) {
      st.lines++;
      let raw = line;
      if (typeof line === 'string') { try { raw = JSON.parse(line); } catch (e) { return []; } }
      if (isCanonical(raw)) { st.mapped++; return [raw]; }
      if (isWorkflowLine(raw)) { const before = wfAdapter.stats().mapped; const w = wfAdapter.push(raw); if (wfAdapter.stats().mapped > before) st.mapped++; else { const k = 'workflow.' + raw.type + '.' + raw.status; st.unmapped[k] = (st.unmapped[k] || 0) + 1; if (!st.samples[k]) st.samples[k] = raw; } return w; }
      const type = String(raw.type || raw.event || raw.kind || '');
      const data = raw.data || raw.payload || raw;
      const ts = Date.parse(raw.timestamp || data.timestamp || '') || (typeof raw.ts === 'number' ? raw.ts : Date.now());
      const out = [];
      // events inside a subagent carry a top-level agentId; subagent.started/selected tell us whose it is
      // a built-in subagent (general-purpose, task...) started with name "backend-expert" counts as that role
      const disp = agentId(data.agentDisplayName);
      const named = (disp && agents[disp] ? disp : null) || agentId(pick(data, ['agentName', 'agentType', 'agent_type', 'agent', 'name']));
      if (named && raw.agentId && /^subagent\.(started|selected|start)/.test(type)) st.byAgentId[raw.agentId] = named;
      const agent = named || (raw.agentId && st.byAgentId[raw.agentId]) || st.root || OTHER;

      if (/^hook\./i.test(type)) {
        /* wrapper posted by scripts/hook-forward.mjs: { type: 'hook.<event>', data: <hook stdin payload> } (field names ASSUMED) */
        const he = type.slice(5).toLowerCase();
        const hAgent = agentId(pick(data, ['agentType', 'agent_type'])) || st.root || OTHER;
        const tool = String(pick(data, ['toolName', 'tool_name']) || 'tool');
        const args = pick(data, ['toolArgs', 'tool_args', 'tool_input', 'arguments']);
        if (he === 'sessionstart') out.push({ t: ts, type: 'run.start', title: 'Copilot CLI session' });
        else if (he === 'sessionend') out.push({ t: ts, type: 'run.end', result: 'session ended' });
        else if (he === 'subagentstart') { const n = nodeFor(hAgent); if (n) out.push({ t: ts, type: 'node.enter', node: n, agent: hAgent }); out.push({ t: ts, type: 'agent.start', agent: hAgent, node: n }); }
        else if (he === 'subagentstop') { const n = nodeFor(hAgent); out.push({ t: ts, type: 'agent.end', agent: hAgent }); if (n) out.push({ t: ts, type: 'node.exit', node: n, ok: true }); }
        else if (he === 'pretooluse') {
          if (SHELL_TOOL.test(tool)) stageMarkers(typeof args === 'string' ? args : JSON.stringify(args || ''), raw, ts, hAgent).forEach((e) => out.push(e));
          if (tool === 'ask_user') out.push({ t: ts, type: 'ask', agent: hAgent, question: String((args && (args.question || args.message)) || 'question').slice(0, 120) });
          else { out.push({ t: ts, type: 'tool', agent: hAgent, tool, summary: brief(args), status: 'ok' }); memEvents(tool, args, brief(args), hAgent, ts).forEach((e) => out.push(e)); }
        } else if (he === 'posttoolusefailure' || he === 'erroroccurred') out.push({ t: ts, type: 'tool', agent: hAgent, tool, summary: 'failed', status: 'error' });
        else if (he === 'userpromptsubmitted') { if (st.pendingAsk) { out.push({ t: ts, type: 'answer', agent: st.pendingAsk }); st.pendingAsk = null; } }
      } else if (/^session\.(start|created)/.test(type)) {
        st.started = true;
        out.push({ t: ts, type: 'run.start', title: 'Copilot CLI session ' + String(pick(data, ['sessionId', 'id']) || '').slice(0, 8), repo: repoOfContext(data.context) || undefined });
      } else if (/^session\.(end|shutdown|stopped)/.test(type)) {
        out.push({ t: ts, type: 'run.end', result: 'session ended' });
      } else if (/^subagent\.selected/.test(type)) {
        // a root selection has no top-level agentId; a subagent selection has one and is reported by subagent.started
        if (!raw.agentId) {
          st.root = agentId(pick(data, ['agentName', 'agent', 'name'])) || st.root;
          out.push({ t: ts, type: 'agent.start', agent: st.root, node: nodeFor(st.root) });
        }
      } else if (/^subagent\.(started|start|spawn)/.test(type)) {
        if (raw.agentId && data.toolCallId && st.taskOfCall[data.toolCallId]) st.taskOfAgentId[raw.agentId] = st.taskOfCall[data.toolCallId];
        const n = nodeFor(agent);
        if (n) out.push({ t: ts, type: 'node.enter', node: n, agent });
        out.push({ t: ts, type: 'agent.start', agent, node: n });
      } else if (/^subagent\.(completed|ended|stopped|failed|end)/.test(type)) {
        const n = nodeFor(agent);
        out.push({ t: ts, type: 'agent.end', agent });
        if (n) out.push({ t: ts, type: 'node.exit', node: n, ok: !/failed/.test(type) });
        if (data.totalToolCalls != null) out.push({ t: ts, type: 'note', agent, text: agent + ' finished: ' + data.totalToolCalls + ' tool calls, ' + Math.round((data.totalTokens || 0) / 1000) + 'k tokens, ' + Math.round((data.durationMs || 0) / 1000) + ' s' + (data.model ? ' (' + data.model + ')' : ''), level: 'info' });
      } else if (/tool\.(execution_start|call|started|use)|^tool_use|assistant\.tool/.test(type)) {
        const tool = String(pick(data, ['toolName', 'tool_name', 'tool', 'name']) || 'tool');
        const args = pick(data, ['arguments', 'args', 'input', 'toolArgs', 'tool_input']);
        const summary = brief(args);
        const text = typeof args === 'string' ? args : JSON.stringify(args || '');
        if (data.toolCallId) st.toolAgent[data.toolCallId] = agent;
        if (/^task$/i.test(tool) && data.toolCallId) { const mt = /agents[\\/](T\d+)\.md/.exec(text) || /\b(T\d+)\b/.exec(text); if (mt) st.taskOfCall[data.toolCallId] = mt[1]; }
        if (SHELL_TOOL.test(tool)) stageMarkers(text, raw, ts, agent).forEach((e) => out.push(e));
        if (tool === 'ask_user') {
          st.pendingAsk = agent;
          out.push({ t: ts, type: 'ask', agent, question: String((args && (args.question || args.message)) || 'question').slice(0, 120) });
        } else {
          out.push({ t: ts, type: 'tool', agent, tool, summary, status: 'ok' });
          memEvents(tool, args, summary, agent, ts).forEach((e) => out.push(e));
        }
      } else if (/tool\.(execution_complete|result|completed|failed)/.test(type)) {
        const res = JSON.stringify(pick(data, ['result', 'output', 'error', 'content']) || '');
        const denied = /Denied by preToolUse hook|denied by|permission denied/i.test(res) && data.success === false;
        const failed = data.success === false || /failed/.test(type) || !!data.error;
        const who = (data.toolCallId && st.toolAgent[data.toolCallId]) || agent;
        if (denied || failed) out.push({ t: ts, type: 'tool', agent: who, tool: String(pick(data, ['toolName', 'name']) || 'tool'), summary: denied ? (res.match(/hook: ([^"\\]{0,80})/) || [, 'denied'])[1] : (res.slice(0, 70) || 'failed'), status: denied ? 'denied' : 'error' });
      } else if (/usage_checkpoint/.test(type)) {
        const nano = Number(pick(data, ['totalNanoAiu', 'totalNanoAIU', 'nanoAiu']));
        if (!isNaN(nano)) {
          const credits = nano / 1e9, delta = Math.max(0, credits - st.lastNano);
          st.lastNano = credits;
          const ctx = Number(pick(data, ['contextTokens', 'currentContextTokens', 'inputTokens']));
          out.push({ t: ts, type: 'usage', agent, credits: delta, ctxTokens: isNaN(ctx) ? undefined : ctx });
        }
      } else if (/^session\.compaction_complete/.test(type)) {
        if (data.success !== false) {
          if (data.tokenLimit) st.window = Number(data.tokenLimit);
          out.push({ t: ts, type: 'usage', agent, window: st.window || undefined });
          out.push({ t: ts, type: 'compaction', agent, after: typeof data.postCompactionTokens === 'number' ? data.postCompactionTokens : undefined });
        }
      } else if (/^session\.usage_record/.test(type)) {
        // per model call: context size now = input tokens of this call; credits are attribution only (the checkpoint stays the total)
        const u = data.usage || {};
        const id = (u.accounting && u.accounting.usageId) || null;
        if (!id || !st.seenUsage[id]) {
          if (id) st.seenUsage[id] = 1;
          const nano = Number(u.copilotUsage && u.copilotUsage.totalNanoAiu);
          out.push({ t: ts, type: 'usage', agent, ctxTokens: typeof u.inputTokens === 'number' ? u.inputTokens : undefined, attrib: !isNaN(nano) ? nano / 1e9 : undefined, model: u.modelDisplayName || u.model });
        }
      } else if (/^permission\.requested/.test(type)) {
        const pr = data.permissionRequest || {};
        const who = (pr.toolCallId && st.toolAgent[pr.toolCallId]) || agent;
        out.push({ t: ts, type: 'permission', agent: who, state: 'requested', kind: pr.kind || 'tool', summary: String(pr.fullCommandText || pr.intention || pr.path || pr.kind || '').replace(/\s+/g, ' ').slice(0, 80), id: data.requestId });
        st.permAgent = st.permAgent || {}; st.permAgent[data.requestId] = who;
      } else if (/^permission\.completed/.test(type)) {
        const who = (st.permAgent && st.permAgent[data.requestId]) || (data.toolCallId && st.toolAgent[data.toolCallId]) || agent;
        const kind = data.result && data.result.kind;
        out.push({ t: ts, type: 'permission', agent: who, state: /^approved/.test(String(kind)) ? 'approved' : 'denied', reason: String(kind || ''), source: data.decisionSource, id: data.requestId });
      } else if (/^session\.permission_recovery/.test(type)) {
        const at = (data.attempts || []);
        const last = at[at.length - 1] || {};
        out.push({ t: ts, type: 'note', text: 'permission blocked (' + (data.reason || '?') + (last.permissionKind ? ', ' + last.permissionKind : '') + '), recovery ' + (data.status || '') + ' attempt ' + at.length + '/' + (data.maxAttempts || '?') + ', then: ' + (data.onBlocked || '?'), level: 'warn' });
      } else if (/^human_response\.recorded/.test(type)) {
        const asker = st.pendingAsk || agent;
        out.push({ t: ts, type: 'answer', agent: asker }); st.pendingAsk = null;
      } else if (/^session\.task_complete/.test(type)) {
        const first = String(data.summary || '').split('\n')[0].slice(0, 160);
        out.push({ t: ts, type: 'run.end', result: (data.success === false ? 'blocked: ' : '') + (first || data.outcome || 'task complete') });
      } else if (/^session\.warning/.test(type)) {
        out.push({ t: ts, type: 'note', text: String(data.message || data.warningType || 'warning').slice(0, 160), level: 'warn' });
      } else if (/^abort$/.test(type)) {
        out.push({ t: ts, type: 'note', text: 'run aborted (' + (data.reason || 'unknown') + ')', level: 'warn' });
      } else if (/^session\.mode_changed/.test(type)) {
        out.push({ t: ts, type: 'note', text: 'mode: ' + data.previousMode + ' → ' + data.newMode, level: 'info' });
      } else if (/^session\.resume/.test(type)) {
        out.push({ t: ts, type: 'note', text: 'session resumed', level: 'info' });
      } else if (/^skill\.invoked$/.test(type)) {
        out.push({ t: ts, type: 'note', text: agent + ' loaded skill ' + (data.name || ''), level: 'info' });
      } else if (/^assistant\.message/.test(type)) {
        // agents print "[Stage 4/8 · developer] ..." and "[Done · pm] ..." : use them as stage markers when the flow maps stage numbers to nodes
        const m = /^\s*\[Stage\s+(\d+)\s*\/\s*\d+\s*·\s*([\w-]+)\]/.exec(String(data.content || ''));
        const d = /^\s*\[Done\s*·\s*([\w-]+)\]/.exec(String(data.content || ''));
        if (m && stageNodes[m[1]] && known.has(stageNodes[m[1]])) {
          const who = agentId(m[2]) || agent, node = stageNodes[m[1]];
          if (st.curNode[who] && st.curNode[who] !== node) out.push({ t: ts, type: 'node.exit', node: st.curNode[who], ok: true });
          if (st.curNode[who] !== node) out.push({ t: ts, type: 'node.enter', node, agent: who });
          st.curNode[who] = node;
        } else if (d) {
          const who = agentId(d[1]) || agent;
          if (st.curNode[who]) { out.push({ t: ts, type: 'node.exit', node: st.curNode[who], ok: true }); st.curNode[who] = null; }
        }
      } else if (/^user\.message|user_message|userPromptSubmitted/.test(type)) {
        if (st.pendingAsk) { out.push({ t: ts, type: 'answer', agent: st.pendingAsk }); st.pendingAsk = null; }
        else out.push({ t: ts, type: 'note', text: 'developer prompt', level: 'info' });
      }

      const taskNow = raw.agentId && st.taskOfAgentId[raw.agentId];
      if (taskNow) out.forEach((e) => { if (e.task === undefined && !/^(run\.|permission$)/.test(e.type)) e.task = taskNow; });
      if (out.length) { st.mapped++; return out.filter((e) => e.agent !== null); }
      if (IGNORED.test(type) || /^assistant\.message/.test(type) || /^tool\.execution_complete/.test(type)) { st.ignored[type] = (st.ignored[type] || 0) + 1; return []; }
      st.unmapped[type || '(no type)'] = (st.unmapped[type || '(no type)'] || 0) + 1;
      if (!st.samples[type]) st.samples[type] = raw;
      return [];
    }

    return { push, stats: () => ({ lines: st.lines, mapped: st.mapped, ignored: st.ignored, unmapped: st.unmapped, samples: st.samples }) };
  }

  /** Parse a whole text file (canonical jsonl, raw Copilot events.jsonl, or a JSON array) */
  function parseEventsText(text, flow) {
    const adapter = createAdapter(flow);
    const events = [];
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    let objs;
    if (lines.length === 1 && lines[0].trim()[0] === '[') {
      try { objs = JSON.parse(lines[0]); } catch (e) { objs = []; }
    } else objs = lines;
    objs.forEach((l) => adapter.push(l).forEach((e) => events.push(e)));
    events.sort((a, b) => a.t - b.t);
    return { events, stats: adapter.stats() };
  }

  /** Several files of one run (feature events, run events, validator log, Copilot log): one shared adapter, lines merged by time. */
  function parseEventsTexts(texts, flow) {
    const adapter = createAdapter(flow);
    const items = [];
    texts.forEach((text, fi) => {
      String(text).split(/\r?\n/).forEach((l, li) => {
        if (!l.trim()) return;
        let o; try { o = JSON.parse(l); } catch (e) { return; }
        const d = o && (o.ts || o.timestamp || (o.data && o.data.timestamp));
        const t = typeof d === 'number' ? d : (Date.parse(d) || 0);
        items.push({ t, fi, li, l });
      });
    });
    items.sort((a, b) => a.t - b.t || a.fi - b.fi || a.li - b.li);
    const events = [];
    items.forEach((it) => adapter.push(it.l).forEach((e) => events.push(e)));
    events.sort((a, b) => a.t - b.t);
    return { events, stats: adapter.stats() };
  }

  return { createCopilotAdapter: createAdapter, createWorkflowAdapter, isWorkflowLine, parseEventsText, parseEventsTexts, isCanonicalEvent: isCanonical, repoOfContext };
});
