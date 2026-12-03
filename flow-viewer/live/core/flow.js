/*
 * Flow port: a flow is plain data (agents, nodes, edges, groups). Nothing in the viewer
 * knows about be-agentic; swap the flow file to show another workflow.
 * Also: validation and a serpentine layered layout (no dependencies).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.AFV = root.AFV || {}; Object.assign(root.AFV, factory()); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function validateFlow(flow) {
    const errors = [];
    if (!flow || typeof flow !== 'object') return ['flow is not an object'];
    const ids = new Set();
    (flow.nodes || []).forEach((n) => {
      if (!n.id) errors.push('node without id');
      else if (ids.has(n.id)) errors.push('duplicate node id ' + n.id);
      ids.add(n.id);
    });
    const agents = new Set((flow.agents || []).map((a) => a.id));
    (flow.nodes || []).forEach((n) => {
      if (n.agent && !agents.has(n.agent)) errors.push('node ' + n.id + ' uses unknown agent ' + n.agent);
      (n.agents || []).forEach((a) => { if (!agents.has(a)) errors.push('node ' + n.id + ' uses unknown agent ' + a); });
      if (n.near && !ids.has(n.near)) errors.push('node ' + n.id + ' is near unknown node ' + n.near);
    });
    (flow.edges || []).forEach((e) => {
      if (!ids.has(e.from)) errors.push('edge from unknown node ' + e.from);
      if (!ids.has(e.to)) errors.push('edge to unknown node ' + e.to);
    });
    (flow.groups || []).forEach((g) => (g.nodes || []).forEach((id) => {
      if (!ids.has(id)) errors.push('group ' + g.id + ' lists unknown node ' + id);
    }));
    return errors;
  }

  /** agent id -> list of node ids it owns (node.agent plus node.agents), in flow order */
  function agentNodes(flow) {
    const map = {};
    (flow.nodes || []).forEach((n) => {
      [n.agent].concat(n.agents || []).forEach((a) => { if (a) (map[a] = map[a] || []).push(n.id); });
    });
    return map;
  }

  const SIZE = { nodeW: 150, nodeH: 54, gateW: 84, gateH: 60, vGap: 18, margin: 34, rowPad: 70 };

  function layoutFlow(flow, opts) {
    const lay = flow.layout || {};
    const perRow = (opts && opts.perRow) || lay.perRow || 6;
    const colW = lay.colW || 190;
    const byId = {};
    (flow.nodes || []).forEach((n) => (byId[n.id] = n));
    const main = (flow.nodes || []).filter((n) => !n.near);
    const mainIds = new Set(main.map((n) => n.id));

    // longest-path layers over non-loop edges
    const succ = {}, indeg = {}, layer = {};
    main.forEach((n) => { succ[n.id] = []; indeg[n.id] = 0; layer[n.id] = 0; });
    (flow.edges || []).forEach((e) => {
      if (e.loop || e.planned || !mainIds.has(e.from) || !mainIds.has(e.to)) return;
      succ[e.from].push(e.to);
      indeg[e.to]++;
    });
    const queue = main.filter((n) => indeg[n.id] === 0).map((n) => n.id);
    const seen = new Set();
    while (queue.length) {
      const u = queue.shift();
      if (seen.has(u)) continue;
      seen.add(u);
      succ[u].forEach((v) => {
        layer[v] = Math.max(layer[v], layer[u] + 1);
        if (--indeg[v] === 0) queue.push(v);
      });
    }

    // serpentine placement into rows
    const cells = {};
    main.forEach((n) => {
      const L = layer[n.id];
      const row = Math.floor(L / perRow);
      let col = L % perRow;
      if (row % 2 === 1) col = perRow - 1 - col;
      n._row = row; n._col = col;
      (cells[row + ':' + col] = cells[row + ':' + col] || []).push(n.id);
    });
    const nearByAnchor = {};
    (flow.nodes || []).filter((n) => n.near).forEach((n) => {
      (nearByAnchor[n.near] = nearByAnchor[n.near] || []).push(n.id);
    });
    const rows = main.reduce((m, n) => Math.max(m, n._row), 0) + 1;
    const rowStack = new Array(rows).fill(1);
    Object.keys(cells).forEach((k) => {
      const r = +k.split(':')[0];
      let extra = 0;
      cells[k].forEach((id) => { extra += (nearByAnchor[id] || []).length; });
      rowStack[r] = Math.max(rowStack[r], cells[k].length + extra);
    });
    const rowTop = [];
    let y = SIZE.margin;
    for (let r = 0; r < rows; r++) {
      rowTop[r] = y;
      y += rowStack[r] * (SIZE.nodeH + SIZE.vGap) + SIZE.rowPad;
    }

    const pos = {};
    main.forEach((n) => {
      const stack = cells[n._row + ':' + n._col];
      const i = stack.indexOf(n.id);
      const isGate = n.type === 'gate';
      pos[n.id] = {
        cx: SIZE.margin + n._col * colW + colW / 2,
        cy: rowTop[n._row] + 34 + i * (SIZE.nodeH + SIZE.vGap) + SIZE.nodeH / 2,
        w: isGate ? SIZE.gateW : SIZE.nodeW,
        h: isGate ? SIZE.gateH : SIZE.nodeH,
        row: n._row,
      };
    });
    Object.keys(nearByAnchor).forEach((aid) => {
      nearByAnchor[aid].forEach((id, k) => {
        const a = pos[aid];
        if (!a) return;
        pos[id] = { cx: a.cx, cy: a.cy + (k + 1) * (SIZE.nodeH + SIZE.vGap) + 6, w: SIZE.nodeW, h: SIZE.nodeH, row: a.row };
      });
    });
    main.forEach((n) => { delete n._row; delete n._col; });

    const width = SIZE.margin * 2 + perRow * colW;
    const height = y + SIZE.margin - SIZE.rowPad + 30;

    const groups = (flow.groups || []).map((g) => {
      const ps = (g.nodes || []).map((id) => pos[id]).filter(Boolean);
      if (!ps.length || new Set(ps.map((p) => p.row)).size !== 1) return null;
      const x1 = Math.min(...ps.map((p) => p.cx - p.w / 2)) - 14;
      const x2 = Math.max(...ps.map((p) => p.cx + p.w / 2)) + 14;
      const y1 = Math.min(...ps.map((p) => p.cy - p.h / 2)) - 30;
      const y2 = Math.max(...ps.map((p) => p.cy + p.h / 2)) + 30;
      return { id: g.id, label: g.label, x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }).filter(Boolean);

    const edges = (flow.edges || []).map((e) => {
      const a = pos[e.from], b = pos[e.to];
      if (!a || !b) return null;
      return Object.assign({}, e, edgePath(a, b, !!e.loop));
    }).filter(Boolean);

    return { pos, edges, groups, width, height };
  }

  function edgePath(a, b, loop) {
    const dx = b.cx - a.cx, dy = b.cy - a.cy;
    if (loop) {
      const lift = 44 + Math.min(40, Math.abs(dx) / 8);
      const x1 = a.cx, y1 = a.cy - a.h / 2, x2 = b.cx, y2 = b.cy - b.h / 2;
      const up = Math.min(y1, y2) - lift;
      return { d: 'M' + x1 + ',' + y1 + ' C' + x1 + ',' + up + ' ' + x2 + ',' + up + ' ' + x2 + ',' + y2, lx: (x1 + x2) / 2, ly: up + lift * 0.28 };
    }
    let x1, y1, x2, y2;
    if (Math.abs(dy) > Math.abs(dx) * 0.6) {
      x1 = a.cx; x2 = b.cx;
      y1 = a.cy + (dy > 0 ? a.h / 2 : -a.h / 2);
      y2 = b.cy + (dy > 0 ? -b.h / 2 : b.h / 2);
      const my = (y1 + y2) / 2;
      return { d: 'M' + x1 + ',' + y1 + ' C' + x1 + ',' + my + ' ' + x2 + ',' + my + ' ' + x2 + ',' + y2, lx: (x1 + x2) / 2 + 6, ly: my };
    }
    y1 = a.cy; y2 = b.cy;
    x1 = a.cx + (dx > 0 ? a.w / 2 : -a.w / 2);
    x2 = b.cx + (dx > 0 ? -b.w / 2 : b.w / 2);
    const mx = (x1 + x2) / 2;
    return { d: 'M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2, lx: mx, ly: (y1 + y2) / 2 - 6 };
  }

  /**
   * Cross-model rule: flow.meta.crossModel is a list of [authorAgent, reviewerAgent] pairs that must be
   * different model families. Returns human-readable issues (empty = rule holds).
   */
  function crossModelIssues(flow) {
    const by = {};
    (flow.agents || []).forEach((a) => (by[a.id] = a));
    const out = [];
    ((flow.meta && flow.meta.crossModel) || []).forEach((p) => {
      const a = by[p[0]], b = by[p[1]];
      if (!a || !b) out.push('unknown agent in pair ' + p.join(' / '));
      else if (a.family && a.family === b.family) out.push(p[0] + ' and ' + p[1] + ' are both ' + a.family);
    });
    return out;
  }

  return { validateFlow, agentNodes, layoutFlow, crossModelIssues, LAYOUT_SIZE: SIZE };
});
