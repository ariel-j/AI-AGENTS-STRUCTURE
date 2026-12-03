/*
 * Run list (Node only): one summary per Copilot session folder under the watched session-state dir
 * whose root agent is the team orchestrator (or every session with { all: true }). Read-only.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { repoOfContext } = require('../adapters/copilot-jsonl.js');

const ROOT_AGENT = 'team-orchestrator';
const NANO_PER_CREDIT = 1e9;

function parseLines(text) {
  const events = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { events.push(JSON.parse(line)); } catch (e) { /* partial or corrupt line: skip */ }
  }
  return events;
}

// the checkpoint carries the session total; without one, sum the per-call usage records (deduplicated)
function creditsOf(events) {
  let checkpointNano = null, recordNano = 0;
  const seen = new Set();
  for (const ev of events) {
    const data = ev.data || {};
    if (/usage_checkpoint/.test(ev.type)) {
      const nano = Number(data.totalNanoAiu);
      if (!isNaN(nano)) checkpointNano = Math.max(checkpointNano || 0, nano);
    } else if (/^session\.usage_record/.test(ev.type)) {
      const usage = data.usage || {};
      const id = usage.accounting && usage.accounting.usageId;
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      const nano = Number(usage.copilotUsage && usage.copilotUsage.totalNanoAiu);
      if (!isNaN(nano)) recordNano += nano;
    }
  }
  return (checkpointNano != null ? checkpointNano : recordNano) / NANO_PER_CREDIT;
}

// a root selection has no top-level agentId (a subagent selection has one)
function rootAgentOf(events) {
  const sel = events.find((ev) => /^subagent\.selected/.test(ev.type) && !ev.agentId);
  return sel && sel.data ? String(sel.data.agentName || sel.data.agent || sel.data.name || '') || null : null;
}

// same terminal signals the copilot-jsonl adapter maps to run.end; a later (re)start reopens the run
const TERMINAL = /^session\.(end|shutdown|stopped|task_complete)/;
const RESTART = /^session\.(start|created|resume)/;

// null while the session is still active: the last event time alone cannot tell "running" from "done"
function endedAtOf(events) {
  let endedAt = null;
  for (const ev of events) {
    if (TERMINAL.test(ev.type)) endedAt = ev.timestamp || null;
    else if (RESTART.test(ev.type)) endedAt = null;
  }
  return endedAt;
}

function summarizeSession(session, events) {
  const stamps = events.map((ev) => ev.timestamp).filter(Boolean);
  const start = events.find((ev) => /^session\.(start|created)/.test(ev.type));
  return {
    session,
    startedAt: stamps[0] || null,
    endedAt: endedAtOf(events),
    credits: creditsOf(events),
    rootAgent: rootAgentOf(events),
    repo: repoOfContext(start && start.data && start.data.context),
  };
}

// all: every session (for picker labels and the repo filter), not only orchestrator runs
function listRuns(watchDir, { all = false } = {}) {
  let dirs;
  try { dirs = fs.readdirSync(watchDir, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch (e) { return []; }
  const runs = [];
  for (const d of dirs) {
    let text;
    try { text = fs.readFileSync(path.join(watchDir, d.name, 'events.jsonl'), 'utf8'); } catch (e) { continue; }
    const run = summarizeSession(d.name, parseLines(text));
    if (all || run.rootAgent === ROOT_AGENT) runs.push(run);
  }
  return runs.sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
}

module.exports = { listRuns, summarizeSession, ROOT_AGENT };
