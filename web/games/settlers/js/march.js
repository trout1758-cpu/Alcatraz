// Settlers — the way the largest army marches in its cutscene, as plain math (no three.js),
// so it can be tested: out of one of the player's own buildings, along the borders between
// the tiles, to the tile the robber is on, where the knights line up along its rim.
//   route(g, board, o) -> { from, verts, edges, slots } or null
//     g        BOARD.graph(...)      board  the state's board (terrain, robber)
//     o        { seat, buildings, roads, n }  n: how many knights
//     verts    the corners they pass, the building's first, the robber's tile's last
//     edges    the edge between each two of those
//     slots    one per knight: { verts, edges, along } the way on round the tile's rim from
//              the last corner, and how far along the last of those edges the knight stops
(function (root) {
  'use strict';
  const BOARD = root.BOARD || (typeof require === 'function' ? require('./board.js') : null);
  const GAP = 0.3;        // between two knights along the rim (an edge is 1 long)
  const CLEAR = 0.26;     // kept free next to a building

  function route(g, board, o) {
    const hex = g.hexes[board.robber];
    const land = (e) => g.edges[e].hexes.some((h) => BOARD.isLand(board.terrain[h]));
    const built = (v) => o.buildings[v] !== undefined;
    // the cheapest way from every corner to the robber's tile: round other buildings where
    // it can, and along the player's own roads rather than anyone else's
    const cost = new Map(), next = new Map(), done = new Set();
    for (const v of hex.vertices) cost.set(v, built(v) ? 8 : 0);
    for (;;) {
      let v = null;
      for (const [k, c] of cost) if (!done.has(k) && (v === null || c < cost.get(v))) v = k;
      if (v === null) break;
      done.add(v);
      const vx = g.vertices[v];
      vx.adj.forEach((w, i) => {
        const e = vx.edges[i];
        if (!land(e)) return;
        const r = o.roads[e];
        // (what stands on w is paid for by whoever passes through it, not by who starts there)
        const c = cost.get(v) + (v !== w && built(v) && !hex.vertices.includes(v) ? 8 : 0) + 1 + (r === undefined ? 0 : r === o.seat ? -0.4 : 1.5);
        if (!cost.has(w) || c < cost.get(w) - 1e-9) { if (!done.has(w)) { cost.set(w, c); next.set(w, { v, e }); } }
      });
    }
    const way = (v) => { const verts = [v], edges = []; while (next.has(v)) { const n = next.get(v); edges.push(n.e); verts.push(n.v); v = n.v; } return { from: verts[0], verts, edges }; };
    // three or four borders make a good march
    let best = null, score = 1e9;
    for (const [k, b] of Object.entries(o.buildings)) {
      if (b.seat !== o.seat || !cost.has(+k)) continue;
      const w = way(+k), s = Math.abs(w.edges.length - 3.5) * 1.5 + cost.get(+k) * 0.5;
      if (s < score) { score = s; best = w; }
    }
    if (!best) return null;

    // places along the rim, both ways from where they arrive, as far as the first building
    const at = hex.vertices.indexOf(best.verts[best.verts.length - 1]);
    const sides = [1, -1].map((dir) => {
      const out = [], verts = [hex.vertices[at]], edges = [];
      for (let i = 1; i <= 3 && out.length < o.n; i++) {
        const a = hex.vertices[(at + dir * (i - 1) + 12) % 6], b = hex.vertices[(at + dir * i + 12) % 6];
        edges.push(g.vertices[a].edges[g.vertices[a].adj.indexOf(b)]);
        verts.push(b);
        for (let s = (i - 1 ? Math.ceil((i - 1) / GAP - 0.5) + 0.5 : 0.5) * GAP; s < i; s += GAP) {
          const along = s - (i - 1);
          if ((built(a) && along < CLEAR) || (built(b) && along > 1 - CLEAR)) continue;
          out.push({ verts: verts.slice(), edges: edges.slice(), along });
        }
        if (built(b)) break;
      }
      return out;
    });
    const slots = [];
    for (let i = 0; slots.length < o.n && (sides[0][i] || sides[1][i]); i++) for (const s of sides) if (s[i] && slots.length < o.n) slots.push(s[i]);
    // whoever goes furthest leads, so nobody has to walk through anybody
    slots.sort((a, b) => b.edges.length + b.along - a.edges.length - a.along);
    return Object.assign(best, { slots });
  }

  const MARCH = { route, GAP };
  if (typeof module === 'object' && module.exports) module.exports = MARCH;
  else root.MARCH = MARCH;
})(this);
