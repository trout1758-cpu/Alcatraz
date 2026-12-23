'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const BOARD = require('../../web/games/settlers/js/board.js');
const RULES = require('../../web/games/settlers/js/rules.js');
const MARCH = require('../../web/games/settlers/js/march.js');
const RIG = require('../../web/games/settlers/js/rig.js');

const joined = (g, verts, edges) => edges.forEach((e, i) => assert.deepEqual([...g.edges[e].v].sort(), [verts[i], verts[i + 1]].sort(), 'each edge joins its two corners'));

test('the army marches from its own building to the robber and lines up round him', () => {
  for (const ex of [{}, { fiveSix: true }, { seafarers: true }]) {
    for (let seed = 1; seed <= 25; seed++) {
      const s = RULES.newGame({ seats: 4, layout: 'random', tokens: 'random', seed, expansions: ex });
      const g = BOARD.graph(s.board.size), r = (() => { let q = seed * 7919; return () => (q = (q * 9301 + 49297) % 233280) / 233280; })();
      const land = g.hexes.filter((h) => BOARD.isLand(s.board.terrain[h.id]));
      s.board.robber = land[Math.floor(r() * land.length)].id;
      const buildings = {}, roads = {};
      const corners = [...new Set(land.flatMap((h) => h.vertices))];
      for (let i = 0; i < 14; i++) {
        const v = corners[Math.floor(r() * corners.length)];
        if (buildings[v] || g.vertices[v].adj.some((w) => buildings[w])) continue;
        buildings[v] = { seat: i % 4, kind: 'settlement' };
        roads[g.vertices[v].edges[0]] = i % 4;
      }
      const n = 3 + (seed % 6), way = MARCH.route(g, s.board, { seat: 0, buildings, roads, n });
      assert.equal(buildings[way.from].seat, 0);
      joined(g, way.verts, way.edges);
      const rim = g.hexes[s.board.robber].vertices;
      assert.ok(rim.includes(way.verts[way.verts.length - 1]));
      assert.ok(way.slots.length >= 1 && way.slots.length <= n);
      const stand = way.slots.map((q) => {
        joined(g, q.verts, q.edges);
        const a = g.vertices[q.verts[q.verts.length - 2]], b = g.vertices[q.verts[q.verts.length - 1]];
        const p = { x: a.x + (b.x - a.x) * q.along, y: a.y + (b.y - a.y) * q.along };
        for (const v of rim) if (buildings[v]) assert.ok(Math.hypot(g.vertices[v].x - p.x, g.vertices[v].y - p.y) > 0.25, 'nobody stands in a building');
        return p;
      });
      stand.forEach((p, i) => stand.slice(i + 1).forEach((q) => assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 0.2, 'room for each')));
    }
  }
});

test('no building, no march', () => {
  const s = RULES.newGame({ seats: 3, layout: 'beginner', tokens: 'spiral', seed: 1 });
  assert.equal(MARCH.route(BOARD.graph('base'), s.board, { seat: 0, buildings: {}, roads: {}, n: 3 }), null);
});

test('a camera sweep passes through its views without stopping or swinging past them', () => {
  const view = (x, spin, dist) => ({ look: [x, 0, 0], spin, dist, tilt: [0, 40] });
  const keys = [{ at: 0, view: view(0, 3, 10) }, { at: 1, view: view(1, -3, 5) }, { at: 3, view: view(4, -2.5, 4) }];
  for (const k of keys) { const v = RIG.sweep(keys, k.at); assert.ok(Math.abs(v.look[0] - k.view.look[0]) < 1e-9 && Math.abs(v.dist - k.view.dist) < 1e-9); }
  assert.ok(RIG.sweep(keys, 1.01).look[0] - RIG.sweep(keys, 0.99).look[0] > 0.01, 'still moving in the middle');
  let last = -1;
  for (let t = 0; t <= 3; t += 0.05) {
    const v = RIG.sweep(keys, t);
    assert.ok(v.look[0] >= last && v.look[0] <= 4 && v.dist >= 4 - 1e-9 && v.dist <= 10);
    assert.ok(v.spin >= 3 - 1e-9 && v.spin <= 2 * Math.PI - 2.5 + 1e-9, 'turns the short way');
    last = v.look[0];
  }
});
