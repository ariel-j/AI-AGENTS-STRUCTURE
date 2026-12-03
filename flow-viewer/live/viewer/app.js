/* Renderer + controls. Reads only canonical state from AFV.fold/apply; knows nothing about be-agentic. */
(function () {
  'use strict';
  const A = window.AFV;
  const Runs = window.AFVRuns;
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);
  const DEMO = !!window.AFV_DEMO;
  const THR = { ctxWarn: 0.5, ctxDanger: 0.8 };

  const flows = Object.assign({}, A.FLOWS || {});
  let flow = null, layout = null, state = null;
  let events = [], idx = 0, vnow = 0;
  let mode = 'sim';           // sim | file | live
  let playing = true, speed = 30, lastFrame = 0, dirty = true, lastPaint = 0;
  let lastPulseSeq = 0, feedSig = '', agentFilter = null, es = null;
  let curBucket = 0;
  function bucket() {
    const w = window.innerWidth, full = (flow && flow.layout && flow.layout.perRow) || 6;
    return w < 560 ? Math.min(2, full) : w < 900 ? Math.min(4, full) : full;
  }
  const els = { nodes: {}, edges: [], chips: {}, avatars: {}, cards: {}, runs: {} };

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, cls, text, parent) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  const fmtT = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    return (hh ? hh + ':' + String(mm).padStart(2, '0') : String(mm)) + ':' + String(ss).padStart(2, '0');
  };
  const famOf = (agentId) => { const a = (flow.agents || []).find((x) => x.id === agentId); return a ? a.family || 'sys' : 'sys'; };
  const agentDef = (id) => (flow.agents || []).find((x) => x.id === id) || { id, label: id, family: 'sys' };

  /* ------------------------------------------------------------ static build */
  function buildStatic() {
    curBucket = bucket();
    layout = A.layoutFlow(flow, { perRow: curBucket });
    $('flowSvg').style.minWidth = curBucket < ((flow.layout && flow.layout.perRow) || 6) ? '0' : '';
    Object.assign(THR, flow.thresholds || {});
    $('flowTitle').textContent = flow.title || flow.id;
    document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flow === flow.id)));
    const chipRow = $('chips'); chipRow.innerHTML = '';
    ((flow.meta && flow.meta.chips) || []).forEach((c) => { const sp = h('span', 'chip ' + (c.tone || ''), c.text, chipRow); if (c.title) sp.title = c.title; });
    const xm = A.crossModelIssues ? A.crossModelIssues(flow) : [];
    if (xm.length) h('span', 'chip bad', 'cross-model broken: ' + xm[0], chipRow);
    const svg = $('flowSvg');
    svg.innerHTML = '';
    svg.setAttribute('viewBox', '0 0 ' + layout.width + ' ' + layout.height);
    const defs = el('defs', {}, svg);
    const mk = el('marker', { id: 'arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'currentColor', style: 'color:var(--idle)' }, mk);
    const gG = el('g', {}, svg), gE = el('g', {}, svg), gN = el('g', {}, svg), gA = el('g', { id: 'avatars' }, svg);
    layout.groups.forEach((g) => {
      el('rect', { class: 'grp', x: g.x, y: g.y, width: g.w, height: g.h, rx: 14 }, gG);
      const t = el('text', { class: 'grpLabel', x: g.x + 12, y: g.y + 16 }, gG); t.textContent = g.label;
    });
    els.edges = layout.edges.map((e) => {
      const p = el('path', { class: 'edge' + (e.loop ? ' loop' : '') + (e.planned ? ' planned' : '') + (e.optional ? ' optional' : ''), d: e.d, 'marker-end': 'url(#arr)' }, gE);
      if (e.label) { const t = el('text', { class: 'edgeLabel', x: e.lx, y: e.ly }, gE); t.textContent = e.label; }
      return { from: e.from, to: e.to, path: p };
    });
    els.nodes = {}; els.chips = {};
    (flow.nodes || []).forEach((n) => {
      const p = layout.pos[n.id]; if (!p) return;
      const g = el('g', { class: 'node st-idle fam-' + famOf(n.agent) + (n.planned ? ' planned' : '') + (n.open ? ' open' : '') + (n.optional ? ' optional' : ''), transform: 'translate(' + p.cx + ',' + p.cy + ')' }, gN);
      if (n.type === 'gate') el('polygon', { class: 'shape', points: [0, -p.h / 2, p.w / 2, 0, 0, p.h / 2, -p.w / 2, 0].join(',') }, g);
      else el('rect', { class: 'shape', x: -p.w / 2, y: -p.h / 2, width: p.w, height: p.h, rx: n.type === 'human' ? 26 : 10 }, g);
      el('circle', { class: 'dot', cx: -p.w / 2 + 10, cy: -p.h / 2 + 10, r: 4 }, g);
      const sub = n.sub || (n.agent ? agentDef(n.agent).label : '');
      const t1 = el('text', { class: 't1', x: 0, y: n.type === 'gate' ? 0 : -3 }, g); t1.textContent = n.label;
      if (n.type !== 'gate' || sub) { const t2 = el('text', { class: 't2', x: 0, y: n.type === 'gate' ? 13 : 13 }, g); t2.textContent = sub; }
      const runs = el('text', { class: 'runs', x: p.w / 2 - 6, y: p.h / 2 - 5 }, g);
      const chips = el('g', { transform: 'translate(0,' + (p.h / 2 + 12) + ')' }, g);
      els.nodes[n.id] = { g, runs, chips, n, p };
    });
    els.avatars = {}; els.avLayer = gA;
    buildAgents();
    $('feed').innerHTML = ''; feedSig = '';
  }

  function buildAgents() {
    const box = $('agents'); box.innerHTML = ''; els.cards = {};
    (flow.agents || []).forEach((a) => {
      if (a.kind === 'human') return;
      const c = h('div', 'card fam-' + (a.family || 'sys') + (a.planned ? ' planned' : '') + (a.open ? ' open' : ''), null, box);
      const r1 = h('div', 'row1', null, c);
      h('span', 'sdot', null, r1);
      h('span', 'nm', a.label || a.id, r1);
      h('span', 'md', (a.model || '') + (a.planned ? ' (planned)' : '') + (a.open ? ' (open)' : ''), r1);
      const now = h('div', 'now', 'idle', c);
      const ctx = h('div', 'ctx', null, c); h('i', null, null, ctx);
      const meta = h('div', 'meta', null, c);
      const m1 = h('span', 'mono', '', meta), m2 = h('span', 'mono', '', meta);
      c.onclick = () => { agentFilter = agentFilter === a.id ? null : a.id; feedSig = ''; paintCards(); paintFeed(); };
      els.cards[a.id] = { c, dot: c.querySelector('.sdot'), now, ctx, bar: ctx.firstChild, m1, m2 };
    });
  }

  /* ------------------------------------------------------------ painting */
  function ensureAvatar(key, agentId, label) {
    if (els.avatars[key]) return els.avatars[key];
    const ad = agentDef(agentId);
    const g = el('g', { class: 'av fam-' + (ad.family || 'sys'), transform: 'translate(0,0)' }, els.avLayer);
    const bob = el('g', { class: 'bob' }, g);
    el('line', { class: 'ant', x1: 0, y1: -9, x2: 0, y2: -15 }, bob);
    el('circle', { class: 'antDot', cx: 0, cy: -16, r: 2 }, bob);
    el('rect', { class: 'head', x: -11, y: -9, width: 22, height: 18, rx: 5 }, bob);
    el('circle', { class: 'eye', cx: -4, cy: -1, r: 2.2 }, bob);
    el('circle', { class: 'eye', cx: 4, cy: -1, r: 2.2 }, bob);
    if (ad.kind === 'worker') el('path', { class: 'hat', d: 'M-11,-9 Q0,-21 11,-9 Z' }, bob);
    const b = el('text', { class: 'bubble', x: 15, y: -12 }, bob); b.textContent = '?';
    const lb = el('text', { class: 'avlabel', x: 0, y: 23 }, g); lb.textContent = label;
    els.avatars[key] = { g, seen: false };
    return els.avatars[key];
  }

  function paintFlow() {
    // nodes
    Object.keys(els.nodes).forEach((id) => {
      const o = els.nodes[id], ns = state.nodes[id]; if (!ns) return;
      o.g.setAttribute('class', 'node st-' + ns.status + ' fam-' + famOf(o.n.agent) + (o.n.planned ? ' planned' : '') + (o.n.open ? ' open' : '') + (o.n.optional ? ' optional' : ''));
      o.runs.textContent = ns.runs > 1 ? '×' + ns.runs : '';
      const sig = ns.active.join(',');
      if (o.chipSig !== sig) {
        o.chipSig = sig; o.chips.innerHTML = '';
        ns.active.slice(0, 4).forEach((t, i) => {
          const c = el('g', { class: 'chip', transform: 'translate(' + (i * 30 - (Math.min(ns.active.length, 4) - 1) * 15) + ',0)' }, o.chips);
          el('rect', { x: -13, y: -8, width: 26, height: 15, rx: 7 }, c);
          const tx = el('text', { x: 0, y: 3 }, c); tx.textContent = t;
        });
      }
    });
    // avatars: one per running agent instance
    const live = {};
    Object.keys(state.agents).forEach((aid) => {
      const a = state.agents[aid];
      Object.keys(a.runs).forEach((k) => {
        const r = a.runs[k];
        if (!r.node || !els.nodes[r.node]) return;
        if (r.status !== 'working' && r.status !== 'waiting') return;
        (live[r.node] = live[r.node] || []).push({ key: aid + '|' + k, aid, r });
      });
    });
    Object.keys(els.avatars).forEach((k) => { els.avatars[k].seen = false; });
    Object.keys(live).forEach((nodeId) => {
      const o = els.nodes[nodeId];
      live[nodeId].forEach((it, i) => {
        const label = agentDef(it.aid).label + (it.r.task ? ' ' + it.r.task : '');
        const av = ensureAvatar(it.key, it.aid, label);
        av.seen = true;
        const x = o.p.cx + o.p.w / 2 - 14 - i * 34, y = o.p.cy - o.p.h / 2 - 8;
        av.g.setAttribute('transform', 'translate(' + x + ',' + y + ')');
        av.g.setAttribute('class', 'av show ' + it.r.status + ' fam-' + famOf(it.aid));
      });
    });
    Object.keys(els.avatars).forEach((k) => {
      const av = els.avatars[k];
      if (!av.seen) av.g.setAttribute('class', av.g.getAttribute('class').replace(/\bshow\b|\bworking\b|\bwaiting\b/g, '').trim());
    });
    // pulses
    if (state.pulseSeq > lastPulseSeq) {
      state.pulses.filter((p) => p.seq > lastPulseSeq).slice(-4).forEach((p) => {
        els.edges.filter((e) => e.from === p.from && e.to === p.to).forEach((e) => {
          e.path.classList.add('pulse');
          setTimeout(() => e.path.classList.remove('pulse'), 1400);
        });
      });
    }
    lastPulseSeq = state.pulseSeq;
    // banner
    const b = $('banner');
    const openGate = Object.keys(state.gates).find((g) => state.gates[g].status === 'open');
    const human = ((flow.agents || []).find((a) => a.kind === 'human') || {}).label || 'the developer';
    if (state.pending) { b.hidden = false; b.className = 'banner ask'; b.textContent = state.pending.agent + ' asks ' + human + ': ' + state.pending.question; }
    else if (openGate) { b.hidden = false; b.className = 'banner'; b.textContent = openGate + ' is open: waiting for ' + human + ' to approve'; }
    else b.hidden = true;
  }

  function paintCards() {
    Object.keys(els.cards).forEach((id) => {
      const o = els.cards[id], a = state.agents[id]; if (!a) return;
      o.dot.className = 'sdot ' + a.status;
      const live = Object.keys(a.runs).map((k) => a.runs[k]).filter((r) => r.status === 'working' || r.status === 'waiting');
      const txt = live.length ? live.map((r) => (r.task ? r.task + ': ' : '') + (r.tool || r.status)).join('  |  ') : (a.starts ? 'idle' : 'not started');
      o.now.textContent = txt; o.now.title = txt;
      const pct = Math.min(1, a.ctxPct || 0);
      o.bar.style.width = (pct * 100).toFixed(1) + '%';
      o.ctx.className = 'ctx' + (pct >= THR.ctxDanger ? ' danger' : pct >= THR.ctxWarn ? ' warn' : '');
      o.m1.textContent = 'ctx ' + Math.round(pct * 100) + '%' + (a.compactions ? '  ⟲' + a.compactions : '') + (a.resets ? '  ↻' + a.resets : '') + '  peak ' + Math.round((a.ctxPeak || 0) * 100) + '%';
      o.m2.textContent = a.credits.toFixed(0) + ' cr · ' + a.tools + ' calls';
      o.c.classList.toggle('sel', agentFilter === id);
    });
  }

  function paintStats() {
    const s = A.summary(state);
    const total = s.credits;
    const parts = [
      ['elapsed', fmtT(s.elapsedMs), ''],
      ['credits', total.toFixed(0), ''],
      ['before ' + ((flow.meta && flow.meta.preCodeGate) || 'code'), total ? Math.round(s.preCodePct * 100) + '%' : '–', s.preCodePct > 0.5 ? 'hot' : ''],
      ['tool calls', s.tools, ''], ['review loops', s.loops, ''],
      ((flow.meta && flow.meta.validator) ? ['validator warnings', s.warns, s.warns ? 'hot' : ''] : ['guard denials', s.denied, s.denied ? 'hot' : '']),
      ['compactions', s.compactions, s.compactions ? 'hot' : ''], ['fresh resets', s.resets, ''], ['questions', s.asks, ''], ['permission prompts', s.prompts, s.prompts > 10 ? 'hot' : ''], ['permission refusals', s.permDenied, s.permDenied ? 'hot' : ''],
    ];
    $('stats').innerHTML = '';
    parts.forEach((p) => { const sp = h('span', p[2], p[0], $('stats')); h('b', null, String(p[1]), sp); });
    const row = $('creditsRow'); row.innerHTML = '';
    h('span', null, 'Credits at gates:', row);
    const gates = (flow.nodes || []).filter((n) => n.type === 'gate').map((n) => n.gate);
    gates.forEach((g) => {
      const v = state.credits.atGate[g];
      h('span', 'chipc' + (v === undefined ? ' off' : ''), g + ' ' + (v === undefined ? '–' : Math.round(v)), row);
    });
    if (total > 0) {
      const bar = h('div', 'bar', null, row);
      const pre = Math.max(0, Math.min(100, (s.preCode / total) * 100));
      const i1 = h('i', 'pre', null, bar); i1.style.width = pre + '%'; i1.title = 'before ' + ((flow.meta && flow.meta.preCodeGate) || 'code');
      const i2 = h('i', 'post', null, bar); i2.style.width = (100 - pre) + '%';
    }
  }

  function paintFeed() {
    const mode2 = $('feedSel').value;
    const key = (f) => ['gate', 'warn', 'bad', 'milestone', 'ask', 'mem'].indexOf(f.level) >= 0;
    const list = state.feed.filter((f) => (!agentFilter || f.agent === agentFilter) && (mode2 === 'all' || key(f))).slice(-120).reverse();
    const sig = list.length + ':' + (list[0] ? list[0].t + list[0].text : '') + agentFilter + mode2;
    if (sig === feedSig) return; feedSig = sig;
    const ul = $('feed'); ul.innerHTML = '';
    list.forEach((f) => {
      const li = h('li', f.level + ' fam-' + famOf(f.agent), null, ul);
      h('span', 'tm mono', fmtT(f.t - (state.t0 || 0)), li);
      h('span', 'ag', f.agent ? agentDef(f.agent).label + (f.task ? ' ' + f.task : '') : '', li);
      h('span', 'tx', f.text, li);
    });
    $('feedAgent').textContent = agentFilter ? 'filtered: ' + agentFilter + ' (click card again to clear)' : '';
  }

  function paintScrub() {
    const last = events.length ? events[events.length - 1].t : 0;
    const t0 = events.length ? events[0].t : 0;
    $('tNow').textContent = fmtT(state.t - (state.t0 || 0));
    $('tEnd').textContent = mode === 'live' ? 'live' : fmtT(last - t0);
    const sc = $('scrub');
    sc.disabled = mode === 'live';
    if (document.activeElement !== sc) sc.value = last > t0 ? Math.round(((vnow - t0) / (last - t0)) * 1000) : 0;
  }

  const memSeen = {};
  function paintMem() {
    const layers = ((flow.meta || {}).memory || {}).layers || [];
    const wrap = $('memWrap');
    if (!layers.length) { wrap.hidden = true; return; }
    wrap.hidden = false;
    const ids = layers.map((l) => l.id);
    Object.keys(state.memory || {}).forEach((id) => { if (ids.indexOf(id) < 0) layers.push({ id, label: id, type: 'other', owner: '', files: '' }); });
    const g = $('memGrid'); g.innerHTML = '';
    let total = 0;
    layers.forEach((l) => {
      const m = (state.memory || {})[l.id];
      total += m ? m.writes : 0;
      const row = h('div', 'mrow' + (m ? ' used' : '') + (l.open ? ' open' : ''), null, g);
      row.title = (l.files || '') + (l.owner ? '  ·  owner: ' + l.owner : '');
      h('span', 'mt ' + (l.type || ''), l.type || '', row);
      h('span', 'ml', l.label, row);
      h('span', 'mo', l.owner || '', row);
      h('span', 'mw mono', m ? '×' + m.writes : '–', row);
      h('span', 'mlast', m ? (agentDef(m.lastAgent).label + ' · ' + (m.lastFile || m.lastAction) + ' · ' + fmtT(m.lastT - (state.t0 || 0))) : '', row);
      const prev = memSeen[l.id] || 0;
      if (m && m.writes > prev) { row.classList.add('hit'); setTimeout(() => row.classList.remove('hit'), 1600); }
      memSeen[l.id] = m ? m.writes : 0;
    });
    $('memNote').textContent = total ? total + ' saves so far' : 'nothing saved yet';
  }
  function paintAll() { paintFlow(); paintCards(); paintStats(); paintMem(); paintFeed(); paintScrub(); dirty = false; }

  /* ------------------------------------------------------------ playback */
  function reset(keepEvents) {
    if (!keepEvents) events = [];
    idx = 0; vnow = events.length ? events[0].t : 0;
    state = A.fold(flow, []);
    lastPulseSeq = 0; feedSig = '';
    Object.keys(els.avatars).forEach((k) => els.avatars[k].g.remove()); els.avatars = {};
    dirty = true;
  }
  function seek(t) {
    state = A.fold(flow, events, t);
    idx = events.findIndex((e) => e.t > t); if (idx < 0) idx = events.length;
    vnow = t;
    lastPulseSeq = state.pulseSeq; feedSig = '';
    dirty = true;
  }
  function frame(ts) {
    const dt = lastFrame ? Math.min(100, ts - lastFrame) : 0; lastFrame = ts;
    if (playing && mode !== 'live' && events.length) {
      vnow += dt * speed;
      let n = 0;
      while (idx < events.length && events[idx].t <= vnow) { A.apply(state, events[idx]); idx++; n++; }
      if (n) dirty = true;
      if (idx >= events.length) { vnow = events[events.length - 1].t; if (playing) { setPlaying(false); setPill('finished', 'ok'); } }
    }
    if (dirty || ts - lastPaint > 500) { lastPaint = ts; paintAll(); }
    requestAnimationFrame(frame);
  }
  function setPlaying(p) { playing = p; $('playBtn').textContent = p ? 'Pause' : 'Play'; }
  function setPill(text, cls) { const p = $('pill'); p.textContent = text; p.className = 'pill ' + (cls || ''); }

  /* ------------------------------------------------------------ sources */
  function startSim() {
    stopLive();
    mode = 'sim';
    const id = $('scSel').value;
    const sc = A.SCENARIOS.find((s) => s.id === id) || A.SCENARIOS[0];
    events = sc.build(flow);
    reset(true);
    setPlaying(true); setPill('simulator: ' + sc.id, '');
  }
  function startFile(text, name) {
    stopLive();
    const res = Array.isArray(text) ? A.parseEventsTexts(text, flow) : A.parseEventsText(text, flow);
    if (!res.events.length) { setPill('no usable events in ' + name, 'bad'); return; }
    mode = 'file'; events = res.events; reset(true); setPlaying(true);
    const un = Object.keys(res.stats.unmapped).length;
    setPill(name + ': ' + res.stats.mapped + '/' + res.stats.lines + ' lines mapped' + (un ? ', ' + un + ' unknown types' : ''), un ? 'warn' : 'ok');
    if (un) console.info('Unmapped event types', res.stats.unmapped, res.stats.samples);
  }
  // live events of every session, from every IDE window and repo; the Session and Repo pickers decide which fold in.
  // Team runs (root agent = the flow's rootAgent) are listed first, plain chats under "Other chats".
  let liveRaw = [], seenSessions = new Set(), orchSet = new Set(), sessMeta = {}, lastRuns = [], sesTimer = null;
  const rootAgent = () => (flow.meta && flow.meta.rootAgent) || null;
  const meta = (s) => (sessMeta[s] = sessMeta[s] || {});
  const repoOk = (s) => { const r = $('repoSel').value; return r === 'all' || !s || (sessMeta[s] || {}).repo === r; };
  const startOf = (s) => String((sessMeta[s] || {}).startedAt || '');
  const newestOrch = () => Array.from(orchSet).filter(repoOk).sort((a, b) => startOf(b).localeCompare(startOf(a)))[0] || null;
  const liveWanted = (ev) => {
    if (!ev.session) return true;
    if (!repoOk(ev.session)) return false;
    const v = $('sesSel').value;
    if (v === 'any') return true;
    if (v === 'all') return orchSet.has(ev.session);
    return ev.session === (v === 'newest' ? newestOrch() : v);
  };
  function liveRebuild() {
    events = []; reset(true);
    liveRaw.forEach((e) => { if (liveWanted(e)) { events.push(e); A.apply(state, e); } });
    idx = events.length; vnow = state.t; dirty = true;
  }
  function paintSessions() {
    const sel = $('sesSel'), keep = sel.value;
    Array.from(sel.children).slice(3).forEach((o) => o.remove());
    const group = (label, list) => {
      if (!list.length) return;
      const g = h('optgroup', null, null, sel); g.label = label;
      list.sort((a, b) => startOf(b).localeCompare(startOf(a))).forEach((s) => { h('option', null, Runs.sessionLabel(s, sessMeta[s]), g).value = s; });
    };
    group('Team runs', Array.from(orchSet).filter(repoOk));
    group('Other chats', Array.from(seenSessions).filter((s) => !orchSet.has(s) && repoOk(s)));
    sel.value = keep;
    if (sel.value !== keep) sel.value = 'newest';
  }
  function paintRepos() {
    const sel = $('repoSel'), keep = sel.value;
    const repos = Array.from(new Set(Object.keys(sessMeta).map((s) => sessMeta[s].repo).filter(Boolean))).sort();
    if (repos.join('|') === Array.from(sel.options).slice(1).map((o) => o.value).join('|')) return;
    Array.from(sel.options).slice(1).forEach((o) => o.remove());
    repos.forEach((r) => { h('option', null, r, sel).value = r; });
    sel.value = repos.includes(keep) ? keep : 'all';
  }
  // many sessions can show up in one burst (replay): repaint the pickers once it settles
  function sessionsChanged() { clearTimeout(sesTimer); sesTimer = setTimeout(() => { paintRepos(); paintSessions(); }, 200); }
  function startLive() {
    stopLive();
    mode = 'live'; events = []; reset(true); setPlaying(true);
    liveRaw = []; seenSessions = new Set(); orchSet = new Set();
    const sel = $('sesSel'); paintSessions();
    const ROOT = rootAgent();
    const isOrch = (e) => !(flow.meta && flow.meta.otherAgent) || e.agent === ROOT; // flows without otherAgent list every session
    const adapter = A.createCopilotAdapter(flow);
    // the server maps every event once per flow; subscribe to the one on screen
    es = new EventSource('/api/events?flow=' + encodeURIComponent(flow.id));
    es.onopen = () => setPill('live: connected', 'ok');
    es.onerror = () => setPill('live: reconnecting…', 'warn');
    es.onmessage = (m) => {
      let ev; try { ev = JSON.parse(m.data); } catch (e) { return; }
      if (ev.type === 'server.reset') { liveRaw = []; events = []; reset(true); setPlaying(true); setPill('live: ' + (ev.feature || 'new feature'), 'ok'); return; }
      adapter.push(ev).forEach((e) => {
        liveRaw.push(e);
        const s = e.session;
        if (s) {
          let changed = !seenSessions.has(s);
          seenSessions.add(s);
          if (e.type === 'run.start') {
            const mt = meta(s);
            if (e.repo && !mt.repo) mt.repo = e.repo;
            if (!mt.startedAt) mt.startedAt = new Date(e.t).toISOString();
            changed = true;
          }
          if (isOrch(e) && !orchSet.has(s)) {
            orchSet.add(s);
            if (e.agent === ROOT) meta(s).rootAgent = ROOT;
            sessionsChanged();
            // a new team run: Newest / All fold it in from its first event
            if (sel.value === 'newest' || sel.value === 'all') { liveRebuild(); return; }
          }
          if (changed) sessionsChanged();
        }
        if (liveWanted(e)) { events.push(e); A.apply(state, e); }
      });
      idx = events.length; vnow = state.t; dirty = true;
    };
  }
  function stopLive() { if (es) { es.close(); es = null; } }

  /* ------------------------------------------------------------ runs panel */
  // orchestrator runs from GET /api/runs (which also returns every session's repo for labels and the Repo filter);
  // picking one follows it through the Session picker
  function selectRun(session) {
    if (mode !== 'live') { $('srcSel').value = 'live'; startLive(); }
    seenSessions.add(session);
    if ((sessMeta[session] || {}).rootAgent === rootAgent()) orchSet.add(session);
    paintSessions();
    $('sesSel').value = session;
    liveRebuild();
    document.querySelectorAll('#runsList button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.session === session)));
  }
  function fmtTime(iso) { const d = new Date(iso); return isNaN(d) ? '—' : d.toLocaleString(); }
  function paintRuns(all) {
    const runs = all.filter((r) => r.rootAgent && r.rootAgent === rootAgent() && repoOk(r.session));
    const list = $('runsList'); list.innerHTML = '';
    if (!runs.length) { $('runsMsg').textContent = 'No orchestrator runs found' + ($('repoSel').value === 'all' ? ' yet.' : ' for this repo.'); return; }
    $('runsMsg').textContent = runs.length + (runs.length === 1 ? ' run' : ' runs') + ' found.';
    runs.forEach((r) => {
      const view = Runs.runView(r, $('sesSel').value);
      const b = h('button', 'run', null, h('li', null, null, list));
      b.type = 'button'; b.dataset.session = view.session;
      b.setAttribute('aria-pressed', String(view.isSelected));
      h('span', 'mono', view.label, b);
      h('span', 'mute', fmtTime(r.startedAt) + (view.isRunning ? ' · running' : ''), b);
      if (view.credits != null) h('span', 'mute', view.credits, b);
      b.onclick = () => selectRun(view.session);
    });
  }
  function loadRuns() {
    $('runsMsg').textContent = 'Loading runs…';
    fetch('/api/runs?all=1')
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((runs) => {
        lastRuns = Runs.normalizeRuns(runs);
        lastRuns.forEach((r) => { const mt = meta(r.session); ['repo', 'startedAt', 'rootAgent'].forEach((k) => { if (r[k]) mt[k] = r[k]; }); });
        paintRepos(); paintSessions(); paintRuns(lastRuns);
        if (mode === 'live') liveRebuild(); // start times now known: Newest may point at another run
      })
      .catch((err) => {
        console.warn('runs fetch failed', err);
        $('runsList').innerHTML = '';
        $('runsMsg').textContent = 'Could not load runs. Check the local server and try Refresh.';
      });
  }

  /* ------------------------------------------------------------ wiring */
  function setFlow(f) {
    const errs = A.validateFlow(f);
    if (errs.length) { setPill('flow invalid: ' + errs[0], 'bad'); console.warn(errs); return false; }
    flow = f; flows[f.id] = f;
    buildStatic(); fillSelects(); reset(false);
    return true;
  }
  function fillSelects() {
    const fs = $('flowSel'); fs.innerHTML = '';
    Object.keys(flows).forEach((id) => { const o = h('option', null, flows[id].title || id, fs); o.value = id; });
    fs.value = flow.id;
    const ss = $('scSel'); ss.innerHTML = '';
    A.SCENARIOS.filter((s) => s.flow === '*' || s.flow === flow.id).forEach((s) => { const o = h('option', null, s.label, ss); o.value = s.id; });
  }
  function init() {
    const ids = Object.keys(flows);
    if (!ids.length) { setPill('no flow loaded', 'bad'); return; }
    flow = flows['team-task'] || flows['micad-merged'] || flows[ids[0]];
    buildStatic(); fillSelects(); reset(false);
    if (DEMO || location.protocol === 'file:' || !/^https?:$/.test(location.protocol)) $('liveOpt').remove();
    const restart = () => { if (mode === 'live') startLive(); else { $('srcSel').value = 'sim'; startSim(); } };
    document.querySelectorAll('#tabs button').forEach((b) => {
      if (!flows[b.dataset.flow]) { b.remove(); return; }
      b.onclick = () => { if (flows[b.dataset.flow] !== flow && setFlow(flows[b.dataset.flow])) restart(); };
    });
    $('srcSel').onchange = (e) => {
      const v = e.target.value;
      if (v === 'sim') startSim();
      else if (v === 'file') $('evFile').click();
      else if (v === 'live') startLive();
    };
    $('scSel').onchange = () => { $('srcSel').value = 'sim'; startSim(); };
    $('sesSel').onchange = () => { if (mode === 'live') liveRebuild(); };
    $('repoSel').onchange = () => { paintSessions(); paintRuns(lastRuns); if (mode === 'live') liveRebuild(); };
    $('flowSel').onchange = (e) => { if (setFlow(flows[e.target.value])) restart(); };
    $('playBtn').onclick = () => { if (!playing && idx >= events.length) seek(events.length ? events[0].t : 0); setPlaying(!playing); };
    $('restartBtn').onclick = () => { if (mode === 'sim') startSim(); else { seek(events.length ? events[0].t : 0); setPlaying(true); } };
    $('spdSel').onchange = (e) => { speed = +e.target.value; };
    $('feedSel').onchange = () => { feedSig = ''; dirty = true; };
    $('scrub').oninput = (e) => {
      if (!events.length) return;
      const t0 = events[0].t, t1 = events[events.length - 1].t;
      seek(t0 + (t1 - t0) * (+e.target.value / 1000));
    };
    $('evFile').onchange = (e) => {
      const fl = Array.from(e.target.files || []); if (!fl.length) return;
      Promise.all(fl.map((f) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsText(f); })))
        .then((texts) => startFile(fl.length > 1 ? texts : texts[0], fl.length > 1 ? fl.length + ' files' : fl[0].name));
      e.target.value = '';
    };
    $('flowFileBtn').onclick = () => $('flowFile').click();
    $('flowFile').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => { try { if (setFlow(JSON.parse(String(r.result)))) startSim(); } catch (err) { setPill('flow file is not valid JSON', 'bad'); } };
      r.readAsText(f); e.target.value = '';
    };
    window.addEventListener('resize', () => { if (bucket() !== curBucket) { const keep = state; buildStatic(); fillSelects(); state = keep; lastPulseSeq = state ? state.pulseSeq : 0; dirty = true; } });
    speed = +$('spdSel').value;
    if ($('liveOpt')) { $('runsRefresh').onclick = loadRuns; loadRuns(); } else $('runsWrap').hidden = true;
    if ($('liveOpt')) { $('srcSel').value = 'live'; startLive(); } else startSim();
    requestAnimationFrame(frame);
    window.AFVApp = { get state() { return state; }, get events() { return events; }, seek, startSim, setFlow, setPlaying, setSpeed: (v) => { speed = v; } };
  }
  init();
})();
