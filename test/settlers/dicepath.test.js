'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const DP = require('../../web/games/settlers/js/dicepath.js');

const NORMAL = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const last = (d) => d.keys[d.keys.length - 1];

test('dice start off the thrower\'s edge and end on the board', () => {
  for (let edge = 0; edge < 4; edge++) {
    const p = DP.make({ edge, power: 0.6, angle: 0.3, faces: [3, 4], seed: 7 });
    for (const d of p) {
      const s = d.keys[0].pos, e = last(d).pos;
      assert.ok(s[0] * NORMAL[edge][0] + s[2] * NORMAL[edge][1] > 5, `edge ${edge}`);
      assert.ok(Math.hypot(e[0], e[2]) < 4.2);
      assert.ok(s[1] > e[1]);
    }
  }
});

test('the final rotation shows the rolled faces', () => {
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
    const p = DP.make({ edge: (a + b) % 4, power: 0.5, angle: 0, faces: [a, b], seed: a * 7 + b });
    assert.equal(DP.faceUp(last(p[0]).quat), a);
    assert.equal(DP.faceUp(last(p[1]).quat), b);
  }
});

test('the two dice never end on top of each other', () => {
  for (let s = 1; s < 60; s++) {
    const p = DP.make({ edge: s % 4, power: (s % 10) / 10, angle: ((s % 7) - 3) / 3, faces: [1, 2], seed: s });
    const a = last(p[0]).pos, b = last(p[1]).pos;
    assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) >= 0.45);
  }
});

test('harder throws travel further', () => {
  const soft = DP.make({ edge: 0, power: 0.1, angle: 0, faces: [1, 1], seed: 3 });
  const hard = DP.make({ edge: 0, power: 0.7, angle: 0, faces: [1, 1], seed: 3 });
  const dist = (d) => Math.hypot(last(d).pos[0] - d.keys[0].pos[0], last(d).pos[2] - d.keys[0].pos[2]);
  assert.ok(dist(hard[0]) > dist(soft[0]));
});

test('quaternions stay unit length all the way', () => {
  const p = DP.make({ edge: 2, power: 0.9, angle: -0.5, faces: [6, 5], seed: 11 });
  for (const k of p[0].keys) assert.ok(Math.abs(Math.hypot(...k.quat) - 1) < 1e-6);
});

test('dice can come in from any direction (the side of the screen the thrower sits on)', () => {
  const from = [0.6, -0.8];
  const p = DP.make({ edge: 0, from, power: 0.6, angle: 0, faces: [2, 5], seed: 3 });
  for (const d of p) {
    const s = d.keys[0].pos;
    assert.ok(s[0] * from[0] + s[2] * from[1] > 5);
  }
});
