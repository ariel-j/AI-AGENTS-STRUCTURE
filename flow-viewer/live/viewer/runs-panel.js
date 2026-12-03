(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.AFVRuns = api;
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';

  function normalizeRuns(value) {
    return Array.isArray(value) ? value.filter((run) => run && typeof run.session === 'string') : [];
  }

  // "repo · agent · start time" so sessions from several IDE windows and repos can be told apart
  function sessionLabel(session, meta) {
    const m = meta || {};
    const d = new Date(m.startedAt);
    const when = isNaN(d) ? null : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const parts = [m.repo, m.rootAgent || (m.repo || when ? 'chat' : null), when].filter(Boolean);
    return (parts.length ? parts.join(' · ') + ' · ' : 'Session ') + String(session).slice(0, 8);
  }

  function runView(run, selectedSession) {
    return {
      session: run.session,
      label: sessionLabel(run.session, run),
      isRunning: !run.endedAt,
      isSelected: run.session === selectedSession,
      credits: run.credits == null ? null : run.credits + ' credits',
    };
  }

  return { normalizeRuns, runView, sessionLabel };
});
