'use strict';
const test = require('node:test');
const assert = require('node:assert');
const EDGES = require('../../web/games/settlers/js/edges.js');

const W = 1000, H = 600;

test('points sit on their edge, facing the person sitting there', () => {
  assert.deepStrictEqual(EDGES.point(0, 0.5, W, H), { x: 500, y: 600, rot: 0 });
  assert.deepStrictEqual(EDGES.point(1, 0.5, W, H), { x: 0, y: 300, rot: 90 });
  assert.deepStrictEqual(EDGES.point(2, 0.5, W, H), { x: 500, y: 0, rot: 180 });
  assert.deepStrictEqual(EDGES.point(3, 0.5, W, H), { x: 1000, y: 300, rot: -90 });
});

test('pos runs clockwise seen from above', () => {
  assert.ok(EDGES.point(0, 0.2, W, H).x > EDGES.point(0, 0.8, W, H).x); // bottom: right to left
  assert.ok(EDGES.point(1, 0.2, W, H).y > EDGES.point(1, 0.8, W, H).y); // left: bottom to top
  assert.ok(EDGES.point(2, 0.2, W, H).x < EDGES.point(2, 0.8, W, H).x); // top: left to right
  assert.ok(EDGES.point(3, 0.2, W, H).y < EDGES.point(3, 0.8, W, H).y); // right: top to bottom
});

test('people on the same edge are spread out in their order', () => {
  const out = EDGES.spread([{ seat: 0, edge: 0, pos: 0.5 }, { seat: 1, edge: 0, pos: 0.5 }, { seat: 2, edge: 1, pos: 0.9 }, { seat: 3, edge: 0, pos: 0.1 }]);
  assert.deepStrictEqual(out, { 3: { edge: 0, pos: 0.25 }, 0: { edge: 0, pos: 0.5 }, 1: { edge: 0, pos: 0.75 }, 2: { edge: 1, pos: 0.5 } });
});

test('a drop goes to the nearest edge, at that spot along it', () => {
  assert.deepStrictEqual(EDGES.nearest(500, 590, W, H), { edge: 0, pos: 0.5 });
  assert.deepStrictEqual(EDGES.nearest(10, 150, W, H), { edge: 1, pos: 0.75 });
  assert.deepStrictEqual(EDGES.nearest(250, 5, W, H), { edge: 2, pos: 0.25 });
  assert.deepStrictEqual(EDGES.nearest(995, 450, W, H), { edge: 3, pos: 0.75 });
});
