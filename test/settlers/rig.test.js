'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const RIG = require('../../web/games/settlers/js/rig.js');

const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0);
const NORMAL = [[0, 0, 1], [-1, 0, 0], [0, 0, -1], [1, 0, 0]];

test('table view looks straight down, with the active edge at the bottom of the screen', () => {
  for (let e = 0; e < 4; e++) {
    const v = RIG.target({ level: 0, edge: e });
    assert.ok(Math.abs(v.pos[0] - v.look[0]) < 1e-9 && Math.abs(v.pos[2] - v.look[2]) < 1e-9);
    assert.ok(v.pos[1] > 8);
    // screen "up" points away from the active player
    assert.ok(dot(v.up, NORMAL[e]) < -0.99);
  }
});

test('board view tilts and sits on the active player\'s side', () => {
  for (let e = 0; e < 4; e++) {
    const v = RIG.target({ level: 1, edge: e });
    const d = sub(v.pos, v.look);
    assert.ok(dot(d, NORMAL[e]) > 2, `edge ${e}`);
    const tilt = Math.atan2(Math.hypot(d[0], d[2]), d[1]) * 180 / Math.PI;
    assert.ok(tilt > 35 && tilt < 45, `tilt ${tilt}`);
    assert.deepEqual(v.up, [0, 1, 0]);
  }
});

test('a twist turns the board view toward another side', () => {
  const v = RIG.target({ level: 1, edge: 0, twist: Math.PI / 2 });
  assert.ok(dot(sub(v.pos, v.look), NORMAL[3]) > 2 || dot(sub(v.pos, v.look), NORMAL[1]) > 2);
});

test('close-up is lower and closer, looking at the pan point', () => {
  const v = RIG.target({ level: 2, edge: 0, pan: [1, -2] });
  assert.deepEqual([v.look[0], v.look[2]], [1, -2]);
  assert.ok(Math.hypot(...sub(v.pos, v.look)) < 5);
});

function gest() {
  const clock = { t: 0 };
  return { clock, g: RIG.createGestures({ now: () => clock.t }) };
}

test('a short still touch is a tap; a 20 px move is a drag', () => {
  const { clock, g } = gest();
  g.down(1, 100, 100); clock.t = 120;
  assert.deepEqual(g.up(1, 103, 101), [{ t: 'tap', x: 103, y: 101 }]);
  clock.t = 1000;
  g.down(1, 100, 100);
  const out = g.move(1, 120, 100);
  assert.deepEqual(out, [{ t: 'pan', dx: 20, dy: 0 }]);
  clock.t = 1100;
  assert.deepEqual(g.up(1, 120, 100), []);
});

test('a long press is not a tap', () => {
  const { clock, g } = gest();
  g.down(1, 10, 10); clock.t = 700;
  assert.deepEqual(g.up(1, 10, 10), []);
});

test('two fingers apart are a zoom, turning them is a twist, and no tap follows', () => {
  const { clock, g } = gest();
  g.down(1, 100, 100); g.down(2, 200, 100);
  const out = g.move(2, 300, 100);
  const z = out.find((a) => a.t === 'zoom');
  assert.ok(Math.abs(z.scale - 2) < 1e-9);
  const out2 = g.move(2, 100, 300);
  assert.ok(out2.find((a) => a.t === 'twist'));
  clock.t = 100;
  assert.deepEqual(g.up(2, 100, 300), []);
  assert.deepEqual(g.up(1, 100, 100), []);
});

test('double tap within 300 ms', () => {
  const { clock, g } = gest();
  g.down(1, 50, 50); clock.t = 80; g.up(1, 50, 50);
  clock.t = 250; g.down(1, 55, 52); clock.t = 320;
  const out = g.up(1, 55, 52);
  assert.deepEqual(out.map((a) => a.t), ['tap', 'doubletap']);
  clock.t = 2000; g.down(1, 55, 52); clock.t = 2050;
  assert.deepEqual(g.up(1, 55, 52).map((a) => a.t), ['tap']);
});

test('taps during a fly are ignored', () => {
  assert.equal(RIG.busy(1000, 900), true);
  assert.equal(RIG.busy(1000, 1001), false);
});
