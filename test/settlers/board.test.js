// Run with: node --test test/settlers/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const BOARD = require('../../web/games/settlers/js/board.js');

const G = BOARD.GRAPH;

test('the board has 19 hexes, 54 corners and 72 edges', () => {
  assert.equal(G.hexes.length, 19);
  assert.equal(G.vertices.length, 54);
  assert.equal(G.edges.length, 72);
  for (const h of G.hexes) assert.equal(new Set(h.vertices).size, 6);
});

test('hexes are numbered in spiral order from the top-left, centre last', () => {
  assert.deepEqual([G.hexes[0].q, G.hexes[0].r], [0, -2]);
  assert.deepEqual([G.hexes[18].q, G.hexes[18].r], [0, 0]);
  assert.equal(G.hexes[18].neighbors.length, 6);
  assert.equal(G.hexes[0].neighbors.length, 3);
});

test('every corner touches 1-3 hexes and has 2-3 neighbours', () => {
  for (const v of G.vertices) {
    assert.ok(v.hexes.length >= 1 && v.hexes.length <= 3);
    assert.ok(v.adj.length >= 2 && v.adj.length <= 3);
    assert.equal(v.adj.length, v.edges.length);
    for (const a of v.adj) assert.ok(G.vertices[a].adj.includes(v.id));
  }
});

test('the coast is 30 edges in a closed loop', () => {
  assert.equal(G.coast.length, 30);
  assert.equal(G.edges.filter((e) => e.coastal).length, 30);
  for (let i = 0; i < 30; i++) {
    const a = G.edges[G.coast[i]].v, b = G.edges[G.coast[(i + 1) % 30]].v;
    assert.ok(a.some((x) => b.includes(x)), `coast ${i} and ${i + 1} don't touch`);
  }
});

test('9 harbor spots on distinct coastal edges with no shared corners', () => {
  assert.equal(G.harborSpots.length, 9);
  const corners = G.harborSpots.flatMap((h) => h.vertices);
  assert.equal(new Set(corners).size, 18);
  for (const h of G.harborSpots) {
    assert.ok(G.edges[h.edge].coastal);
    assert.deepEqual([...h.vertices].sort(), [...G.edges[h.edge].v].sort());
  }
});

test('rng with the same seed repeats; state() resumes the sequence', () => {
  const a = BOARD.rng(42), b = BOARD.rng(42);
  const xs = Array.from({ length: 5 }, () => a.next());
  assert.deepEqual(xs, Array.from({ length: 5 }, () => b.next()));
  assert.ok(xs.every((x) => x >= 0 && x < 1));
  const c = BOARD.rng(a.state());
  assert.equal(c.next(), a.next());
  for (let i = 0; i < 100; i++) { const n = a.int(6); assert.ok(Number.isInteger(n) && n >= 0 && n < 6); }
});

// ---- island layouts -----------------------------------------------------------
const count = (xs) => xs.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {});
const SPIRAL = [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11];
const OPTS = [
  { layout: 'random', tokens: 'random' }, { layout: 'random', tokens: 'spiral' },
  { layout: 'beginner', tokens: 'random' }, { layout: 'beginner', tokens: 'spiral' },
];

test('layouts have the right terrain and token counts', () => {
  for (const o of OPTS) {
    for (let s = 1; s <= 50; s++) {
      const L = BOARD.makeLayout(o, BOARD.rng(s));
      assert.deepEqual(count(L.terrain), { forest: 4, pasture: 4, fields: 4, hills: 3, mountains: 3, desert: 1 });
      const d = L.terrain.indexOf('desert');
      assert.equal(L.tokens[d], 0);
      assert.equal(L.robber, d);
      assert.deepEqual(L.tokens.filter((t) => t).sort((a, b) => a - b), [...SPIRAL].sort((a, b) => a - b));
    }
  }
});

test('spiral tokens follow the standard order, skipping the desert', () => {
  for (let s = 1; s <= 20; s++) {
    const L = BOARD.makeLayout({ layout: 'random', tokens: 'spiral' }, BOARD.rng(s));
    assert.deepEqual(L.tokens.filter((t) => t), SPIRAL);
  }
});

test('random tokens never put 6s and 8s on neighbouring hexes', () => {
  const red = (t) => t === 6 || t === 8;
  for (let s = 1; s <= 200; s++) {
    const L = BOARD.makeLayout({ layout: 'random', tokens: 'random' }, BOARD.rng(s));
    for (const h of G.hexes) if (red(L.tokens[h.id])) for (const n of h.neighbors) assert.ok(!red(L.tokens[n]), `seed ${s}`);
  }
});

test('the beginner layout is the same every time', () => {
  const a = BOARD.makeLayout({ layout: 'beginner', tokens: 'spiral' }, BOARD.rng(1));
  const b = BOARD.makeLayout({ layout: 'beginner', tokens: 'spiral' }, BOARD.rng(999));
  assert.deepEqual(a, b);
});

test('random layouts differ between seeds', () => {
  const a = BOARD.makeLayout({ layout: 'random', tokens: 'random' }, BOARD.rng(1));
  const b = BOARD.makeLayout({ layout: 'random', tokens: 'random' }, BOARD.rng(2));
  assert.notDeepEqual(a, b);
});

test('harbors are 4 generic + one of each resource', () => {
  for (const o of OPTS) {
    const L = BOARD.makeLayout(o, BOARD.rng(7));
    assert.deepEqual(count(L.harbors), { any: 4, wood: 1, brick: 1, wool: 1, grain: 1, ore: 1 });
  }
  assert.equal(BOARD.RESOURCE_OF.hills, 'brick');
  assert.equal(BOARD.RESOURCE_OF.desert, null);
});
