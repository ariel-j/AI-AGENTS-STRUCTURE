/*
 * Source adapter: the simulator. Produces canonical events with virtual timestamps (ms of run time).
 * Scenarios are timelines built from the numbers measured in real runs (63108 pilot, 75025 run A).
 * A generic walker can simulate ANY flow file, so a new workflow can be previewed before it exists for real.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.AFV = root.AFV || {}; Object.assign(root.AFV, factory()); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LONG = { pm: true, 'team-lead': true };
  const WINDOW = 200000;
  const COMPACT_AT = 0.83;

  function Sim() { this.ev = []; this.ctx = {}; }
  Sim.prototype.e = function (t, type, obj) {
    this.ev.push(Object.assign({ t: Math.round(t * 1000), type }, obj || {}));
    return this;
  };
  Sim.prototype.key = function (agent, task) { return LONG[agent] ? agent : agent + ':' + (task || '-'); };

  /**
   * One stage run. steps: ['t', tool, summary, status?] | ['q', question, waitSecs] | ['x'] (forced compaction)
   * returns end time in seconds.
   */
  Sim.prototype.node = function (t0, o) {
    const agent = o.agent, task = o.task, node = o.node;
    const key = this.key(agent, task);
    if (o.start !== undefined && (!LONG[agent] || this.ctx[key] === undefined)) this.ctx[key] = o.start;
    if (this.ctx[key] === undefined) this.ctx[key] = 12000;
    const steps = o.steps || [];
    const nTools = Math.max(1, steps.filter((s) => s[0] === 't').length);
    const dt = o.dt || (o.secs || 60) / Math.max(1, steps.length);
    const growth = o.growth === undefined ? 2200 : o.growth;
    let t = t0;
    if (node) this.e(t, 'node.enter', { node, agent, task });
    this.e(t, 'agent.start', { agent, node, task });
    steps.forEach((s) => {
      if (s[0] === 't') {
        t += dt;
        this.e(t, 'tool', { agent, task, tool: s[1], summary: s[2], status: s[3] || 'ok' });
        this.ctx[key] += growth;
        const u = { agent, task, ctxTokens: Math.round(this.ctx[key]) };
        if (o.credits) u.credits = o.credits / nTools;
        this.e(t + 0.01, 'usage', u);
        if (this.ctx[key] > WINDOW * COMPACT_AT) {
          const after = 26000 + Math.round(Math.random() * 0);
          this.e(t + 0.02, 'compaction', { agent, task, after });
          this.ctx[key] = after;
        }
      } else if (s[0] === 'q') {
        t += dt;
        this.e(t, 'ask', { agent, task, question: s[1] });
        this.e(t, 'agent.wait', { agent, task, reason: 'asking the developer' });
        t += s[2];
        this.e(t, 'answer', { agent, task });
      } else if (s[0] === 'x') {
        this.e(t, 'compaction', { agent, task, after: 26000 });
        this.ctx[key] = 26000;
      }
    });
    t += 0.5;
    this.e(t, 'agent.end', { agent, task });
    if (node) this.e(t, 'node.exit', { node, task, ok: o.ok !== false });
    return t;
  };

  Sim.prototype.gate = function (t0, gate, waitSecs, o) {
    o = o || {};
    this.e(t0, 'gate.open', { gate });
    if (o.waiter) this.e(t0, 'agent.wait', { agent: o.waiter, reason: gate + ' approval', gate });
    const t1 = t0 + waitSecs;
    this.e(t1, o.reject ? 'gate.reject' : 'gate.pass', { gate });
    return t1;
  };

  function rep(n, kind, tool, summary) {
    const out = [];
    for (let i = 0; i < n; i++) out.push([kind, tool, summary]);
    return out;
  }
  function finish(sim) {
    const evs = sim.ev.slice().sort((a, b) => a.t - b.t);
    return evs;
  }

  /* ---------- scenario: pilot 63108 (406 credits, 0 review loops, live test unproven) ---------- */
  function pilot() {
    const s = new Sim();
    s.e(0, 'run.start', { title: 'Bug 63108 (pilot, 1 repo, 1 task)', workItem: 63108 });
    let t = s.node(0, { agent: 'pm', node: 'preflight', start: 30000, secs: 14, credits: 6, growth: 1500,
      steps: [['t', 'bash', 'preflight.mjs: token'], ['t', 'bash', 'Azure REST reachable'], ['t', 'bash', 'ssh to both hosts']] });
    t = s.node(t, { agent: 'pm', node: 'grill', secs: 150, credits: 95, growth: 2600, steps: [
      ['t', 'bash', 'GET work item 63108'], ['t', 'bash', 'rg INDEX.md'], ['t', 'view', 'GLOSSARY.md'],
      ['q', 'Which service owns the ballistic filter?', 50],
      ['t', 'bash', 'rg ballistic'], ['t', 'view', 'service contract'],
      ['q', 'What if no sensor reports a track?', 40],
      ['t', 'skill', 'grill-with-docs'], ['t', 'edit', 'stories.md']] });
    t = s.gate(t, 'G1', 55, { waiter: 'pm' });
    t = s.node(t, { agent: 'pm', node: 'plan', secs: 90, credits: 45, growth: 2400, steps: [
      ['t', 'skill', 'write-plan'], ['t', 'edit', 'plan.md'], ['t', 'bash', 'check-coverage.mjs']] });
    t = s.gate(t, 'G2', 40, { waiter: 'pm' });
    t = s.node(t, { agent: 'team-lead', node: 'setup', start: 22000, secs: 40, credits: 14, growth: 2200, steps: [
      ['t', 'bash', 'git worktree add story'], ['t', 'bash', 'git worktree add T1'], ['t', 'edit', 'agents/T1.md']] });
    s.e(t, 'task', { task: 'T1', status: 'running' });
    t = s.node(t, { agent: 'test-writer', node: 'tw', task: 'T1', start: 10000, secs: 110, credits: 30, steps: [
      ['t', 'view', 'plan.md T1'], ['t', 'edit', 'BallisticFilterTest.java'], ['t', 'bash', 'mvn -q test (red)']] });
    t = s.node(t, { agent: 'developer', node: 'dev', task: 'T1', start: 16000, secs: 280, credits: 60, growth: 2500, steps: [
      ['t', 'view', 'BallisticFilter.java'], ['t', 'edit', 'BallisticFilter.java'], ['t', 'bash', 'mvn -q test'],
      ['t', 'edit', 'BallisticFilter.java'], ['t', 'bash', 'mvn -q test (green)']] });
    t = s.node(t, { agent: 'verifier', node: 'ver', task: 'T1', start: 9000, secs: 80, credits: 6, steps: [
      ['t', 'bash', 'mvn -T 1C clean verify'], ['t', 'bash', 'JaCoCo gates']] });
    t = s.node(t, { agent: 'tester', node: 'tst', task: 'T1', start: 9000, secs: 130, credits: 14, steps: [
      ['t', 'view', 'tests'], ['t', 'edit', 'agents/T1.md'], ['t', 'bash', 'module tests']] });
    t = s.node(t, { agent: 'reviewer', node: 'rev', task: 'T1', start: 14000, secs: 140, credits: 55, steps: [
      ['t', 'bash', 'git diff'], ['t', 'view', 'BallisticFilter.java'], ['t', 'view', 'contracts']] });
    t = s.node(t, { agent: 'team-lead', node: 'merge', secs: 40, credits: 10, steps: [
      ['t', 'bash', 'git commit T1'], ['t', 'bash', 'git merge --no-ff'], ['t', 'bash', 'mvn verify']] });
    s.e(t, 'task', { task: 'T1', status: 'merged' });
    t = s.node(t, { agent: 'reviewer', node: 'scheck', start: 14000, secs: 80, credits: 28, steps: [
      ['t', 'view', 'stories.md'], ['t', 'bash', 'check-coverage.mjs'], ['t', 'edit', 'story-check.md']] });
    t = s.node(t, { agent: 'team-lead', node: 'pr', secs: 80, credits: 25, steps: [
      ['t', 'bash', 'changelog'], ['t', 'bash', 'git push story branch'], ['t', 'bash', 'POST draft PR'], ['t', 'bash', 'extract-metrics']] });
    t = s.gate(t, 'G3', 120, { waiter: 'pm' });
    s.e(t, 'node.enter', { node: 'live', agent: 'human' });
    s.e(t, 'agent.start', { agent: 'human', node: 'live' });
    t += 420;
    s.e(t, 'note', { text: 'Live test: the device sends no class, result unproven', level: 'warn' });
    s.e(t, 'agent.end', { agent: 'human' });
    s.e(t, 'node.exit', { node: 'live', ok: true });
    t = s.node(t, { agent: 'pm', node: 'close', secs: 60, credits: 18, steps: [
      ['t', 'skill', 'close-task'], ['t', 'edit', 'INDEX.md'], ['q', 'Metrics scores for this run?', 20]] });
    s.e(t, 'run.end', { result: 'unproven (draft PR open)' });
    return finish(s);
  }

  /* ---------- scenario: run A 75025 (1493 credits, 74 percent before G2, pm compacted 4x, stopped at T1) ---------- */
  function runA() {
    const s = new Sim();
    s.e(0, 'run.start', { title: 'Feature 75025 run A (8 stories, 48 criteria, 6 repos)', workItem: 75025 });
    let t = s.node(0, { agent: 'pm', node: 'preflight', start: 36000, secs: 20, credits: 8, growth: 1800,
      steps: [['t', 'bash', 'preflight.mjs'], ['t', 'bash', 'Azure REST'], ['t', 'bash', 'ssh hosts']] });
    const grillSteps = [];
    const qs = ['Which approach: new topic or extend the old one?', 'Who consumes this message?', 'QoS and retained?', 'Rollout order?',
      'Out of scope?', 'Edge case: sensor timeout?', 'Policy sync in scope?', 'Which repos?', 'Naming per GLOSSARY?'];
    qs.forEach((q, i) => {
      for (let k = 0; k < 11; k++) grillSteps.push(['t', k % 3 === 0 ? 'rg' : 'curl', k % 3 === 0 ? 'symbol search' : 'Azure REST GET file']);
      grillSteps.push(['q', q, 80 + i * 6]);
    });
    t = s.node(t, { agent: 'pm', node: 'grill', secs: 1500, credits: 637, growth: 4400, steps: grillSteps });
    t = s.gate(t, 'G1', 120, { waiter: 'pm', reject: true });
    const fix = [];
    for (let i = 0; i < 22; i++) fix.push(['t', i % 2 ? 'edit' : 'curl', i % 2 ? 'stories.md' : 'Azure REST GET']);
    t = s.node(t, { agent: 'pm', node: 'grill', secs: 520, credits: 334, growth: 4400, steps: fix });
    t = s.gate(t, 'G1', 150, { waiter: 'pm' });
    t = s.node(t, { agent: 'pm', node: 'plan', secs: 420, credits: 128, growth: 4400, steps: [
      ...rep(10, 't', 'view', 'task block'), ['t', 'skill', 'write-plan'], ['t', 'bash', 'check-coverage.mjs'], ...rep(6, 't', 'edit', 'plan.md')] });
    t = s.gate(t, 'G2', 90, { waiter: 'pm' });
    t = s.node(t, { agent: 'team-lead', node: 'setup', start: 22000, secs: 90, credits: 40, growth: 2600, steps: [
      ['t', 'bash', 'git worktree add'], ['t', 'bash', 'git clone repo', 'denied'], ['t', 'bash', 'git worktree add T1'], ['t', 'edit', 'agents/T1.md']] });
    s.e(t, 'task', { task: 'T1', status: 'running' });
    t = s.node(t, { agent: 'test-writer', node: 'tw', task: 'T1', start: 10000, secs: 110, credits: 110, steps: [
      ['t', 'view', 'plan.md'], ['t', 'edit', 'src/test/…', 'ok'], ['t', 'bash', 'mvn -q test']] });
    s.e(t, 'node.enter', { node: 'dev', agent: 'developer', task: 'T1' });
    s.e(t, 'agent.start', { agent: 'developer', node: 'dev', task: 'T1' });
    s.e(t + 4, 'tool', { agent: 'developer', task: 'T1', tool: 'edit', summary: 'src/test/ProbeTest.java', status: 'denied' });
    s.e(t + 9, 'tool', { agent: 'developer', task: 'T1', tool: 'bash', summary: 'path built from a shell variable', status: 'denied' });
    s.e(t + 12, 'tool', { agent: 'developer', task: 'T1', tool: 'view', summary: 'OSF plugin skill (unreachable)', status: 'error' });
    s.e(t + 12.5, 'usage', { agent: 'developer', task: 'T1', credits: 160, ctxTokens: 38000 });
    s.e(t + 16, 'agent.end', { agent: 'developer', task: 'T1' });
    s.e(t + 16, 'node.exit', { node: 'dev', task: 'T1', ok: false });
    s.e(t + 16, 'usage', { agent: 'pm', credits: 76, ctxTokens: 70000 });
    s.e(t + 18, 'note', { text: 'Stopped at T1: guard binding, test routing, plugin access (I-38 to I-41)', level: 'bad' });
    s.e(t + 20, 'run.end', { result: 'stopped at T1' });
    return finish(s);
  }

  /* ---------- scenario: demo with parallel tasks, review loop, advisor, question relay ---------- */
  function demo() {
    const s = new Sim();
    s.e(0, 'run.start', { title: 'Demo: 2 parallel tasks, review loop, advisor, relay', workItem: 'demo' });
    let t = s.node(0, { agent: 'pm', node: 'preflight', start: 30000, secs: 10, credits: 5, growth: 1500, steps: [['t', 'bash', 'preflight.mjs'], ['t', 'bash', 'ssh hosts']] });
    t = s.node(t, { agent: 'pm', node: 'grill', secs: 120, credits: 70, growth: 2600, steps: [
      ['t', 'bash', 'GET work item'], ['t', 'bash', 'rg consumers'], ['q', 'Which repos are in scope?', 40], ['t', 'edit', 'stories.md']] });
    t = s.gate(t, 'G1', 40, { waiter: 'pm' });
    t = s.node(t, { agent: 'pm', node: 'plan', secs: 60, credits: 30, growth: 2600, steps: [['t', 'skill', 'write-plan'], ['t', 'edit', 'plan.md'], ['t', 'bash', 'check-coverage.mjs']] });
    t = s.gate(t, 'G2', 30, { waiter: 'pm' });
    t = s.node(t, { agent: 'team-lead', node: 'setup', start: 22000, secs: 30, credits: 12, steps: [['t', 'bash', 'git worktree add story'], ['t', 'bash', 'git worktree add T1, T2']] });
    s.e(t, 'task', { task: 'T1', status: 'running' });
    s.e(t + 4, 'task', { task: 'T2', status: 'running' });

    // T1: review loop once
    let a = s.node(t, { agent: 'test-writer', node: 'tw', task: 'T1', start: 10000, secs: 60, credits: 18, steps: [['t', 'edit', 'ATest.java'], ['t', 'bash', 'mvn test (red)']] });
    a = s.node(a, { agent: 'developer', node: 'dev', task: 'T1', start: 16000, secs: 120, credits: 30, steps: [['t', 'edit', 'A.java'], ['t', 'bash', 'mvn test'], ['t', 'edit', 'A.java']] });
    a = s.node(a, { agent: 'verifier', node: 'ver', task: 'T1', start: 9000, secs: 40, credits: 4, steps: [['t', 'bash', 'mvn clean verify']] });
    a = s.node(a, { agent: 'tester', node: 'tst', task: 'T1', start: 9000, secs: 60, credits: 8, steps: [['t', 'edit', 'extra test'], ['t', 'bash', 'mvn test']] });
    a = s.node(a, { agent: 'reviewer', node: 'rev', task: 'T1', start: 14000, secs: 70, credits: 30, steps: [['t', 'bash', 'git diff'], ['t', 'view', 'A.java']] });
    s.e(a, 'loop', { task: 'T1', n: 1 });
    a = s.node(a, { agent: 'developer', node: 'dev', task: 'T1', start: 20000, secs: 70, credits: 18, steps: [['t', 'edit', 'A.java (review fixes)'], ['t', 'bash', 'mvn test']] });
    a = s.node(a, { agent: 'verifier', node: 'ver', task: 'T1', start: 9000, secs: 40, credits: 4, steps: [['t', 'bash', 'mvn clean verify']] });
    a = s.node(a, { agent: 'tester', node: 'tst', task: 'T1', start: 9000, secs: 40, credits: 6, steps: [['t', 'bash', 'mvn test']] });
    a = s.node(a, { agent: 'reviewer', node: 'rev', task: 'T1', start: 14000, secs: 50, credits: 20, steps: [['t', 'bash', 'git diff']] });
    s.e(a, 'task', { task: 'T1', status: 'reviewed' });

    // T2: developer stuck, advisor consulted, gates fail once
    let b = s.node(t + 4, { agent: 'test-writer', node: 'tw', task: 'T2', start: 10000, secs: 70, credits: 20, steps: [['t', 'edit', 'BTest.java'], ['t', 'bash', 'mvn test (red)']] });
    b = s.node(b, { agent: 'developer', node: 'dev', task: 'T2', start: 16000, secs: 90, credits: 24, steps: [['t', 'edit', 'B.java'], ['t', 'bash', 'mvn test', 'error'], ['t', 'edit', 'B.java']] });
    b = s.node(b, { agent: 'advisor', node: 'advisor', task: 'T2', start: 12000, secs: 45, credits: 22, steps: [['t', 'view', 'stuck entry'], ['t', 'view', 'B.java'], ['t', 'edit', 'advice']] });
    b = s.node(b, { agent: 'developer', node: 'dev', task: 'T2', start: 22000, secs: 60, credits: 16, steps: [['t', 'edit', 'B.java'], ['t', 'bash', 'mvn test']] });
    b = s.node(b, { agent: 'verifier', node: 'ver', task: 'T2', start: 9000, secs: 40, credits: 4, steps: [['t', 'bash', 'mvn clean verify', 'error']], ok: false });
    b = s.node(b, { agent: 'developer', node: 'dev', task: 'T2', start: 22000, secs: 40, credits: 10, steps: [['t', 'edit', 'B.java'], ['t', 'bash', 'mvn test']] });
    b = s.node(b, { agent: 'verifier', node: 'ver', task: 'T2', start: 9000, secs: 40, credits: 4, steps: [['t', 'bash', 'mvn clean verify']] });
    b = s.node(b, { agent: 'tester', node: 'tst', task: 'T2', start: 9000, secs: 50, credits: 7, steps: [['t', 'bash', 'mvn test']] });
    b = s.node(b, { agent: 'reviewer', node: 'rev', task: 'T2', start: 14000, secs: 60, credits: 24, steps: [['t', 'bash', 'git diff']] });
    s.e(b, 'task', { task: 'T2', status: 'reviewed' });

    t = Math.max(a, b);
    t = s.node(t, { agent: 'team-lead', node: 'merge', secs: 50, credits: 12, steps: [
      ['t', 'bash', 'git merge T1'], ['q', 'Merge conflict in config: keep which value?', 35], ['t', 'bash', 'git merge T2'], ['t', 'bash', 'mvn verify']] });
    t = s.node(t, { agent: 'reviewer', node: 'scheck', start: 14000, secs: 50, credits: 18, steps: [['t', 'view', 'stories.md'], ['t', 'bash', 'check-coverage.mjs']] });
    t = s.node(t, { agent: 'team-lead', node: 'pr', secs: 40, credits: 14, steps: [['t', 'bash', 'git push story branch'], ['t', 'bash', 'POST draft PR']] });
    t = s.gate(t, 'G3', 60, { waiter: 'pm' });
    s.e(t, 'node.enter', { node: 'live', agent: 'human' });
    s.e(t, 'agent.start', { agent: 'human', node: 'live' });
    t += 150;
    s.e(t, 'agent.end', { agent: 'human' });
    s.e(t, 'node.exit', { node: 'live', ok: true });
    t = s.node(t, { agent: 'pm', node: 'close', secs: 30, credits: 10, steps: [['t', 'skill', 'close-task'], ['t', 'edit', 'INDEX.md']] });
    s.e(t, 'run.end', { result: 'pass' });
    return finish(s);
  }


  /* ---------- scenario: merged design (his gates + tiers, your plan + context), cross-model, warn-only validator ---------- */
  function demoMerged() {
    const s = new Sim();
    const reset = (t, agent, after) => { s.e(t, 'compaction', { agent, after, reset: true }); s.ctx[agent] = after; };
    const mem = (t, agent, layer, file, action, task) => s.e(t, 'memory', { agent, layer, file, action: action || 'write', task });
    s.e(0, 'run.start', { title: 'Merged design demo: pm-grill, 4 gates, fresh windows, cross-model, memory saves', workItem: 'demo' });
    let t = s.node(0, { agent: 'pm', node: 'preflight', start: 24000, secs: 10, credits: 4, growth: 1200, steps: [['t', 'bash', 'launch + preflight'], ['t', 'bash', 'validator registered (warn-only)']] });
    // pm-grill: its own window; 10+ questions asked in grouped rounds, each answer saved to the decision queue at once
    t = s.node(t, { agent: 'pm-grill', node: 'scope', start: 20000, secs: 190, credits: 60, growth: 2800, steps: [
      ['t', 'bash', 'GET work item'], ['t', 'rg', 'flow registry'],
      ['q', 'Round 1: scope and repos (4 questions)', 45], ['t', 'edit', 'decisions.md'],
      ['q', 'Round 2: behavior and edge cases (4 questions)', 40], ['t', 'edit', 'decisions.md'],
      ['q', 'Round 3: tests and live check (3 questions)', 35], ['t', 'edit', 'plan.md (Pass 1)']] });
    mem(t - 150, 'pm-grill', 'requirements', 'decisions.md');
    mem(t - 95, 'pm-grill', 'requirements', 'decisions.md');
    mem(t - 40, 'pm-grill', 'requirements', 'decisions.md');
    mem(t - 1, 'pm-grill', 'requirements', 'plan.md');
    t = s.gate(t, 'G1', 35, { waiter: 'pm-grill' });
    t = s.node(t, { agent: 'design', node: 'design', start: 15000, secs: 140, credits: 46, growth: 2800, steps: [
      ['t', 'view', 'flow + contracts'], ['t', 'rg', 'consumers'], ['t', 'edit', 'design.md'], ['t', 'edit', 'entity-model.md']] });
    mem(t - 40, 'design', 'design', 'design.md');
    mem(t - 8, 'design', 'design', 'entity-model.md');
    t = s.gate(t, 'G1d', 40, { waiter: 'pm' });
    t = s.node(t, { agent: 'pm', node: 'plan', start: 24000, secs: 80, credits: 30, growth: 2600, steps: [
      ['t', 'view', 'design.md'], ['t', 'edit', 'plan.md (tasks, tiers)'], ['t', 'bash', 'check-coverage.mjs'], ['t', 'bash', 'workflow-state seal']] });
    mem(t - 30, 'pm', 'requirements', 'plan.md');
    t = s.gate(t, 'G2', 30, { waiter: 'pm' });
    s.e(t, 'note', { text: 'plan.md sealed (hash recorded in approvals/G2.json)', level: 'info' });
    mem(t, 'pm', 'run', 'approvals/G2.json');
    t = s.node(t, { agent: 'team-lead', node: 'setup', start: 20000, secs: 30, credits: 10, steps: [['t', 'bash', 'create execute.md'], ['t', 'bash', 'git worktree add T1, T2']] });
    mem(t - 8, 'team-lead', 'run', 'execute.md');
    s.e(t, 'task', { task: 'T1', status: 'running' });
    s.e(t + 4, 'task', { task: 'T2', status: 'running' });

    // T1: clean pass with one review rework, one validator warning
    let a = s.node(t, { agent: 'tester', node: 'tw', task: 'T1', start: 11000, secs: 60, credits: 18, steps: [['t', 'edit', 'ATest.java'], ['t', 'bash', 'mvn test (red)']] });
    mem(a - 4, 'tester', 'task', 'agents/T1.md', 'write', 'T1');
    a = s.node(a, { agent: 'developer', node: 'dev', task: 'T1', start: 15000, secs: 110, credits: 28, steps: [
      ['t', 'edit', 'A.java'], ['t', 'edit', 'ATest.java (protected test path)', 'warn'], ['t', 'bash', 'mvn test'], ['t', 'edit', 'A.java']] });
    mem(a - 3, 'developer', 'task', 'agents/T1.md', 'write', 'T1');
    a = s.node(a, { agent: 'test-verifier', node: 'ver', task: 'T1', start: 9000, secs: 40, credits: 4, steps: [['t', 'bash', 'mvn clean verify']] });
    mem(a - 2, 'test-verifier', 'task', 'agents/T1.md', 'write', 'T1');
    a = s.node(a, { agent: 'backend-architect', node: 'rev', task: 'T1', start: 14000, secs: 70, credits: 30, steps: [['t', 'bash', 'git diff'], ['t', 'view', 'A.java']] });
    mem(a - 2, 'backend-architect', 'task', 'agents/T1.md', 'write', 'T1');
    s.e(a, 'loop', { task: 'T1', n: 1 });
    a = s.node(a, { agent: 'developer', node: 'dev', task: 'T1', start: 19000, secs: 60, credits: 15, steps: [['t', 'edit', 'A.java (review fixes)'], ['t', 'bash', 'mvn test']] });
    a = s.node(a, { agent: 'test-verifier', node: 'ver', task: 'T1', start: 9000, secs: 40, credits: 4, steps: [['t', 'bash', 'mvn clean verify']] });
    a = s.node(a, { agent: 'backend-architect', node: 'rev', task: 'T1', start: 14000, secs: 45, credits: 18, steps: [['t', 'bash', 'git diff']] });
    mem(a, 'team-lead', 'run', 'execute.md', 'write', 'T1');
    s.e(a, 'task', { task: 'T1', status: 'reviewed' });

    // T2: developer stuck once, advisor from another family, then clean
    let b = s.node(t + 4, { agent: 'tester', node: 'tw', task: 'T2', start: 11000, secs: 70, credits: 20, steps: [['t', 'edit', 'BTest.java'], ['t', 'bash', 'mvn test (red)']] });
    mem(b - 4, 'tester', 'task', 'agents/T2.md', 'write', 'T2');
    b = s.node(b, { agent: 'developer', node: 'dev', task: 'T2', start: 15000, secs: 90, credits: 24, steps: [['t', 'edit', 'B.java'], ['t', 'bash', 'mvn test', 'error'], ['t', 'edit', 'B.java']] });
    mem(b - 2, 'developer', 'run', 'execute.md (stuck entry)', 'write', 'T2');
    b = s.node(b, { agent: 'advisor', node: 'advisor', task: 'T2', start: 12000, secs: 45, credits: 22, steps: [['t', 'view', 'stuck entry'], ['t', 'view', 'B.java'], ['t', 'edit', 'advice']] });
    mem(b - 2, 'team-lead', 'run', 'execute.md (advice recorded)', 'write', 'T2');
    b = s.node(b, { agent: 'developer', node: 'dev', task: 'T2', start: 21000, secs: 60, credits: 16, steps: [['t', 'edit', 'B.java'], ['t', 'bash', 'mvn test']] });
    b = s.node(b, { agent: 'test-verifier', node: 'ver', task: 'T2', start: 9000, secs: 40, credits: 4, steps: [['t', 'bash', 'mvn clean verify']] });
    b = s.node(b, { agent: 'backend-architect', node: 'rev', task: 'T2', start: 14000, secs: 60, credits: 24, steps: [['t', 'bash', 'git diff']] });
    mem(b - 2, 'backend-architect', 'task', 'agents/T2.md', 'write', 'T2');
    s.e(b, 'task', { task: 'T2', status: 'reviewed' });

    t = Math.max(a, b);
    reset(t, 'team-lead', 21000);
    t = s.node(t, { agent: 'team-lead', node: 'merge', secs: 45, credits: 11, steps: [['t', 'bash', 'git merge T1'], ['t', 'bash', 'git merge T2'], ['t', 'bash', 'mvn verify']] });
    mem(t - 2, 'team-lead', 'run', 'execute.md (merge order, SHAs)');
    t = s.node(t, { agent: 'backend-architect', node: 'scheck', start: 14000, secs: 50, credits: 18, steps: [['t', 'view', 'plan.md criteria'], ['t', 'bash', 'check-coverage.mjs']] });
    mem(t - 2, 'backend-architect', 'task', 'agents/story-check.md');
    t = s.node(t, { agent: 'team-lead', node: 'pr', secs: 30, credits: 9, steps: [['t', 'edit', 'pr-text.md'], ['t', 'bash', 'Azure REST: create draft PR (approved in the CLI prompt)']] });
    mem(t - 1, 'team-lead', 'run', 'execute.md (PR id and link)');
    t = s.gate(t, 'G3', 60, { waiter: 'pm' });
    s.e(t, 'node.enter', { node: 'live', agent: 'human' });
    s.e(t, 'agent.start', { agent: 'human', node: 'live' });
    t += 150;
    s.e(t, 'agent.end', { agent: 'human' });
    s.e(t, 'node.exit', { node: 'live', ok: true });
    reset(t, 'pm', 22000);
    t = s.node(t, { agent: 'pm', node: 'close', secs: 40, credits: 12, steps: [['t', 'skill', 'closeout'], ['t', 'edit', 'post-mortem.md'], ['t', 'edit', 'INDEX.md']] });
    mem(t - 20, 'pm', 'lessons', 'post-mortem.md');
    mem(t - 8, 'instruction-maintainer', 'repo-facts', 'micad-c2-gw.instructions.md', 'refresh');
    mem(t - 6, 'flow-tracker', 'topology', 'docs/flows/...flow.md', 'refresh');
    s.e(t, 'run.end', { result: 'pass' });
    return finish(s);
  }

  /* ---------- generic walker: simulates any flow file ---------- */
  function mulberry(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function walkFlow(flow, seed) {
    const rnd = mulberry(seed || 7);
    const s = new Sim();
    const nodes = {}; (flow.nodes || []).forEach((n) => (nodes[n.id] = n));
    const out = {}, inc = {};
    (flow.edges || []).forEach((e) => {
      if (e.planned || e.optional) return;
      (out[e.from] = out[e.from] || []).push(e);
      if (!e.loop) inc[e.to] = true;
    });
    const starts = (flow.nodes || []).filter((n) => !inc[n.id] && !n.near && !n.planned);
    let t = 0;
    s.e(0, 'run.start', { title: 'Simulated walk of ' + (flow.title || flow.id) });
    let cur = starts[0] && starts[0].id;
    const loopsTaken = {};
    let guard = 0;
    while (cur && guard++ < 80) {
      const n = nodes[cur];
      if (n.type === 'gate') {
        t = s.gate(t, n.gate || n.id, 20 + Math.round(rnd() * 40), { waiter: (flow.agents.find((a) => a.kind === 'main') || {}).id });
      } else if (n.type === 'human') {
        s.e(t, 'node.enter', { node: n.id, agent: n.agent });
        t += 60 + Math.round(rnd() * 60);
        s.e(t, 'node.exit', { node: n.id, ok: true });
      } else if (n.agent) {
        const steps = [];
        const k = 3 + Math.floor(rnd() * 4);
        for (let i = 0; i < k; i++) steps.push(['t', ['bash', 'view', 'edit', 'rg'][Math.floor(rnd() * 4)], n.label]);
        t = s.node(t, { agent: n.agent, node: n.id, secs: 30 + Math.round(rnd() * 90), credits: 5 + Math.round(rnd() * 30), steps });
      }
      const outs = out[cur] || [];
      const loop = outs.find((e) => e.loop && !loopsTaken[e.from + e.to] && rnd() < 0.5);
      let next;
      if (loop) { loopsTaken[loop.from + loop.to] = true; next = loop.to; s.e(t, 'loop', { task: 'T1', n: 1 }); }
      else { const fwd = outs.find((e) => !e.loop); next = fwd && fwd.to; }
      cur = next;
    }
    s.e(t + 1, 'run.end', { result: 'walk finished' });
    return finish(s);
  }

  const SCENARIOS = [
    { id: 'demo', label: 'Demo: parallel tasks, review loop, advisor, relay', flow: 'be-agentic-v2', build: demo },
    { id: 'pilot', label: 'Pilot 63108 (406 credits, 0 loops)', flow: 'be-agentic-v2', build: pilot },
    { id: 'runA', label: 'Run A 75025 (1493 credits, 74% before G2)', flow: 'be-agentic-v2', build: runA },
    { id: 'demoMerged', label: 'Merged design demo: pm-grill, gates, cross-model, advisor, memory saves', flow: 'micad-merged', build: demoMerged },
    { id: 'walk', label: 'Generic walk of the loaded flow', flow: '*', build: (flow) => walkFlow(flow, 11) },
  ];

  return { SCENARIOS, buildPilot: pilot, buildRunA: runA, buildDemo: demo, buildDemoMerged: demoMerged, walkFlow };
});
