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
  assert.deepEqual(out, [{ t: 'pan', dx: 20, dy: 0, x: 120, y: 100 }]);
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

// screen position (pixels, y down) of a world point under a straight-down camera
function screenOf(v, p) {
  const f = sub(v.look, v.pos); const n = Math.hypot(...f); const fw = f.map((x) => x / n);
  const u = v.up;
  const r = [fw[1] * u[2] - fw[2] * u[1], fw[2] * u[0] - fw[0] * u[2], fw[0] * u[1] - fw[1] * u[0]];
  return [dot(p, r), -dot(p, u)];
}

test('in the table view, dragging clockwise around the middle turns the island clockwise on screen', () => {
  const cx = 500, cy = 400;
  // a quarter turn clockwise on screen (y down): right of centre to below centre
  const da = RIG.ringAngle(cx, cy, 800, 400, 500, 700);
  assert.ok(Math.abs(da - Math.PI / 2) < 1e-9);
  const before = RIG.target({ level: 0, edge: 0, twist: 0 });
  const after = RIG.target({ level: 0, edge: 0, twist: RIG.ringTwist(da) });
  const p = [3, 0, 0];
  const a0 = Math.atan2(screenOf(before, p)[1], screenOf(before, p)[0]);
  const a1 = Math.atan2(screenOf(after, p)[1], screenOf(after, p)[0]);
  let turned = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
  assert.ok(Math.abs(turned - Math.PI / 2) < 1e-6, `turned ${turned}`);
});

test('a drag right over the middle of the screen does not spin the island', () => {
  assert.equal(RIG.ringAngle(500, 400, 505, 402, 520, 395), 0);
});

test('orbit view looks at the focus point, at the asked tilt, kept between 20 and 80 degrees', () => {
  const v = RIG.target({ level: 2, edge: 0, pan: [1, -2], lookY: 0.3, tilt: 30 });
  assert.deepEqual(v.look, [1, 0.3, -2]);
  const d = sub(v.pos, v.look);
  const tilt = Math.atan2(Math.hypot(d[0], d[2]), d[1]) * 180 / Math.PI;
  assert.ok(Math.abs(tilt - 30) < 1e-6);
  const low = RIG.target({ level: 2, edge: 0, tilt: 5 });
  const dl = sub(low.pos, low.look);
  assert.ok(Math.abs(Math.atan2(Math.hypot(dl[0], dl[2]), dl[1]) * 180 / Math.PI - 20) < 1e-6);
  assert.ok(RIG.clampTilt(95) === 80 && RIG.clampTilt(10) === 20);
});
