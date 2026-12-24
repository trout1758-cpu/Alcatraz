'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const RIG = require('../../web/games/settlers/js/rig.js');

const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0);
const len = (a) => Math.hypot(...a);
const near = (a, b, e = 1e-6, m = '') => assert.ok(Math.abs(a - b) < e, `${m} ${a} != ${b}`);
const W = 1400, H = 875; // the Tab S8+ in CSS pixels
const [SOUTH, WEST, NORTH, EAST] = [0, 1, 2, 3];
const EDGE = ['south', 'west', 'north', 'east'];
const TOWARD = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // screen direction (y down) to each edge
const LATER = 1e6;

// a world point in pixels on the screen, worked out separately from the rig's own math
function px(v, p) {
  const c = RIG.place(v), f = sub(c.look, c.pos).map((x) => x / v.dist);
  const r = [f[1] * c.up[2] - f[2] * c.up[1], f[2] * c.up[0] - f[0] * c.up[2], f[0] * c.up[1] - f[1] * c.up[0]];
  const d = sub(p, c.pos), z = dot(d, f), t = Math.tan(19 * Math.PI / 180);
  return [W / 2 + (dot(d, r) / z / t) * H / 2, H / 2 - (dot(d, c.up) / z / t) * H / 2];
}
const tiltOf = (v) => { const c = RIG.place(v), d = sub(c.pos, c.look); return Math.atan2(Math.hypot(d[0], d[2]), d[1]) * 180 / Math.PI; };
function rig(edge = SOUTH, tilted = false) {
  const r = RIG.createRig();
  r.fit({ w: W, h: H });
  r.setEdge(edge, 0);
  if (tilted) r.flip(0);
  r.view(LATER);
  return r;
}
// "up toward the sky" on the screen
const skyward = (v) => { const a = px(v, v.look), b = px(v, [v.look[0], v.look[1] + 0.5, v.look[2]]); const d = [b[0] - a[0], b[1] - a[1]]; return d.map((x) => x / len(d)); };

test('the camera is a proper one: right, up and forward are square to each other', () => {
  for (const edge of TOWARD.keys()) for (const spin of [0, 0.7, -2.4]) {
    const v = { look: [1, 0, 2], spin, dist: 6, tilt: RIG.lean(edge, 40) }, c = RIG.place(v), f = sub(c.look, c.pos).map((x) => x / 6);
    near(len(c.up), 1); near(len(c.right), 1); near(dot(c.up, c.right), 0); near(dot(c.up, f), 0); near(dot(c.right, f), 0); near(len(sub(c.pos, c.look)), 6);
  }
});

test('tilted: the sky is away from the turn player\'s screen edge, for every edge and however the board is turned', () => {
  for (const edge of TOWARD.keys()) for (const turns of [0, 1, -3, 7]) {
    const r = rig(edge, true);
    for (let i = 0; i < Math.abs(turns); i++) r.orbit(Math.sign(turns) * 97, Math.sign(turns) * 61, 700, 400);
    const sky = skyward(r.view(LATER));
    near(sky[0], -TOWARD[edge][0], 1e-6, EDGE[edge]); near(sky[1], -TOWARD[edge][1], 1e-6, EDGE[edge]);
  }
});

// Nathan's examples: dragging to the player's own right sends the camera clockwise round the
// board (seen from above) and the near side of the board goes with the finger
test('tilted: a drag to the player\'s right takes the camera clockwise, near side with the finger', () => {
  const RIGHT = { [WEST]: [0, 60], [EAST]: [0, -60], [SOUTH]: [60, 0], [NORTH]: [-60, 0] }; // west: toward south; east: toward north
  for (const edge of TOWARD.keys()) {
    const r = rig(edge, true), a = r.view(LATER);
    const at = (v) => { const c = RIG.place(v); return Math.atan2(c.pos[2], c.pos[0]); }; // clockwise from above is positive
    const nearSide = [r.side(edge)[0] * 1.5, 0, r.side(edge)[1] * 1.5], p = px(a, nearSide);
    r.orbit(...RIGHT[edge], 700, 400);
    const b = r.view(LATER), q = px(b, nearSide);
    assert.ok(Math.sin(at(b) - at(a)) > 0.05, `${EDGE[edge]} clockwise`);
    assert.ok(dot([q[0] - p[0], q[1] - p[1]], RIGHT[edge]) > 0, `${EDGE[edge]} follows the finger`);
    near(tiltOf(b), tiltOf(a)); near(b.dist, a.dist);
  }
});

test('tilted: a drag toward the player looks more from above, away looks lower, within limits', () => {
  for (const edge of TOWARD.keys()) {
    const r = rig(edge, true), t = TOWARD[edge].map((x) => x * 50), was = tiltOf(r.view(LATER));
    r.orbit(...t, 700, 400);
    assert.ok(tiltOf(r.view(LATER)) < was);
    for (let i = 0; i < 40; i++) r.orbit(...t, 700, 400);
    near(tiltOf(r.view(LATER)), 20);
    for (let i = 0; i < 80; i++) r.orbit(-t[0], -t[1], 700, 400);
    near(tiltOf(r.view(LATER)), 75);
  }
});

test('eagle\'s eye: one finger turns the board, the spot under it goes along', () => {
  const r = rig(), p = [3, 0, 0], a = px(r.view(0), p);
  const ang = 0.3, x = W / 2 + Math.cos(ang) * (a[0] - W / 2), y = H / 2 + Math.sin(ang) * (a[0] - W / 2);
  r.orbit(x - a[0], y - a[1], x, y);
  const b = px(r.view(0), p);
  near(b[0], x, 1e-6); near(b[1], y, 1e-6);
});

test('two fingers pull the board along in both views, on every edge: the spot under them stays under them', () => {
  for (const edge of TOWARD.keys()) for (const tilted of [false, true]) {
    const r = rig(edge, tilted);
    r.orbit(130, 45, 900, 600);
    const v = r.view(LATER), p = [0.6, 0, 0.4], a = px(v, p);
    r.pan(a[0], a[1], a[0] + 45, a[1] - 30, LATER);
    const b = px(r.view(LATER), p);
    near(b[0], a[0] + 45, 0.01, `${EDGE[edge]} ${tilted}`); near(b[1], a[1] - 30, 0.01);
    near(r.view(LATER).dist, v.dist); near(tiltOf(r.view(LATER)), tiltOf(v));
  }
});

test('a pan near the horizon neither jumps nor stops', () => {
  const r = rig(SOUTH, true);
  for (let i = 0; i < 40; i++) r.orbit(0, -50, 700, 400);
  r.pan(700, 5, 700, 15, LATER);
  const f = r.state.focus;
  assert.ok(f[1] < -0.01 && f[1] > -2, `${f}`);
});

test('zoom keeps to each view\'s limits and holds the spot between the fingers', () => {
  const e = rig();
  near(e.view(0).dist, 15.5);
  e.zoom(1.2, 900, 300, 0);
  e.zoom(100, W / 2, H / 2, 0);
  const across = 2 * e.view(0).dist * Math.tan(19 * Math.PI / 180) / Math.sqrt(3);
  assert.ok(across >= 2 && across <= 3, `${across} tiles across the short side`);
  e.zoom(0.01, W / 2, H / 2, 0); near(e.view(0).dist, 15.5);
  const t = rig(WEST, true);
  near(t.view(LATER).dist, 9.5);
  const p = [0.8, 0, -0.5], a = px(t.view(LATER), p);
  t.zoom(1.4, a[0], a[1], LATER);
  const b = px(t.view(LATER), p);
  near(a[0], b[0], 1e-6); near(a[1], b[1], 1e-6);
  t.zoom(100, 700, 400, LATER); near(t.view(LATER).dist, 1.8);
  t.zoom(0.01, 700, 400, LATER); near(t.view(LATER).dist, 9.5);
});

test('close in, the lowest view stays above the mountains, and zooming out gives the lean back', () => {
  const r = rig(EAST, true), high = (v) => RIG.place(v).pos[1];
  for (let i = 0; i < 40; i++) r.orbit(50, 0, 700, 400);
  for (let i = 0; i < 80; i++) r.orbit(-50, 0, 700, 400);
  near(tiltOf(r.view(LATER)), 75);
  r.zoom(100, W / 2, H / 2, LATER);
  assert.ok(high(r.view(LATER)) > 0.92 && tiltOf(r.view(LATER)) > 50);
  r.zoom(0.01, W / 2, H / 2, LATER); near(tiltOf(r.view(LATER)), 75);
});

test('a double tap keeps the middle, and the zoom where both views have it', () => {
  const r = rig(NORTH);
  r.fit({ scale: 1.4 }); // on the bigger islands the two ranges overlap
  r.zoom(100, W / 2, H / 2, 0);
  r.zoom(1 / 1.1, W / 2, H / 2, 0);
  r.pan(700, 400, 760, 420, 0);
  const a = r.view(0);
  r.flip(0);
  const b = r.view(LATER);
  assert.deepEqual(b.look, a.look); near(b.dist, a.dist); near(b.spin, a.spin); near(tiltOf(b), 40);
  r.zoom(100, W / 2, H / 2, LATER);
  const c = r.view(LATER);
  r.flip(LATER);
  const d = r.view(2 * LATER);
  assert.deepEqual(d.look, c.look); near(tiltOf(d), 0, 1e-4); near(d.dist, r.range()[0]);
  // from all the way out, to all the way out
  const o = rig(); o.flip(0); near(o.view(LATER).dist, 9.5);
});

test('a new turn glides straight to the new edge: same middle, zoom and spin, no corner on the way', () => {
  for (const from of TOWARD.keys()) for (const to of TOWARD.keys()) {
    const r = rig(from, true);
    r.orbit(210, 0, 700, 400); r.orbit(0, 90, 700, 400);
    r.zoom(1.5, 800, 300, LATER);
    const a = r.view(LATER), ms = r.setEdge(to, LATER);
    if (from === to) { assert.equal(ms, 0); assert.deepEqual(r.view(LATER + 100), a); continue; }
    let jump = 0, last = RIG.place(a).pos;
    const end = RIG.lean(to, tiltOf(a)), way = [end[0] - a.tilt[0], end[1] - a.tilt[1]];
    let done = 0;
    for (let k = 0; k <= 200; k++) {
      const v = r.view(LATER + (ms * k) / 200), p = RIG.place(v).pos;
      near(v.dist, a.dist); near(v.spin, a.spin); near(len(sub(v.look, a.look)), 0);
      // on the straight line between the two leans, always going forward
      const d = [v.tilt[0] - a.tilt[0], v.tilt[1] - a.tilt[1]];
      near(d[0] * way[1] - d[1] * way[0], 0, 1e-6);
      const along = (d[0] * way[0] + d[1] * way[1]) / (way[0] ** 2 + way[1] ** 2);
      assert.ok(k === 0 || k === 200 || along > done, `keeps moving at ${k}`); done = along;
      // only the opposite edge is reached over the top
      if ((from + to) % 2) assert.ok(tiltOf(v) > tiltOf(a) * 0.7, `${tiltOf(v)}`);
      jump = Math.max(jump, len(sub(p, last))); last = p;
    }
    assert.ok(jump < 0.25, `no jump (${jump})`);
    const b = r.view(LATER + ms + 1), sky = skyward(b);
    near(sky[0], -TOWARD[to][0]); near(sky[1], -TOWARD[to][1]); near(tiltOf(b), tiltOf(a));
  }
});

test('a new turn in the eagle\'s eye view moves nothing, and the next tilt is toward that player', () => {
  const r = rig(SOUTH), a = r.view(0);
  assert.equal(r.setEdge(EAST, 0), 0);
  assert.deepEqual(r.view(10), a);
  r.flip(10);
  near(skyward(r.view(LATER))[0], -1);
});

test('turns that change again mid-glide, and fingers during a glide, never jump', () => {
  const r = rig(SOUTH, true);
  r.setEdge(WEST, LATER);
  let last = RIG.place(r.view(LATER)).pos;
  for (let t = 0; t < 2500; t += 5) {
    if (t === 300) r.setEdge(NORTH, LATER + t);
    if (t > 350 && t < 800) { r.orbit(2, 1, 700, 400); r.pan(700, 400, 702, 401, LATER + t); r.zoom(1.002, 700, 400, LATER + t); }
    const p = RIG.place(r.view(LATER + t)).pos;
    assert.ok(len(sub(p, last)) < 0.4, `at ${t}: ${len(sub(p, last))}`);
    last = p;
  }
  near(skyward(r.view(2 * LATER))[1], 1);
});

test('a new game resets the view; a bigger island all the way out stays all the way out', () => {
  const r = rig(EAST, true);
  r.orbit(100, 100, 700, 400); r.pan(700, 400, 800, 400, LATER);
  r.reset();
  assert.deepEqual(r.view(LATER), { look: [0, 0, 0], spin: 0, dist: 15.5, tilt: [0, 0] });
  r.fit({ scale: 1.3 });
  near(r.view(LATER).dist, 15.5 * 1.3);
});

test('board rotation off: the board straightens, one finger pans in both views, nothing turns it', () => {
  for (const edge of TOWARD.keys()) for (const tilted of [false, true]) {
    const r = rig(edge, tilted);
    r.drag(150, 60, 900, 600, LATER);
    assert.ok(r.view(LATER).spin !== 0);
    assert.ok(r.setTurns(false, LATER) > 0);
    let v = r.view(2 * LATER);
    near(v.spin, 0); near(tiltOf(v), tilted ? 40 : 0, 1e-4);
    const p = [0.6, 0, 0.4], a = px(v, p);
    r.drag(50, -35, a[0] + 50, a[1] - 35, 2 * LATER);
    v = r.view(2 * LATER);
    const b = px(v, p);
    near(b[0], a[0] + 50, 0.01); near(b[1], a[1] - 35, 0.01);
    near(v.spin, 0); near(tiltOf(v), tilted ? 40 : 0, 1e-4);
    r.two(600, 400, 640, 410, 1, 2 * LATER);
    assert.deepEqual(r.view(2 * LATER), v, 'two fingers only zoom');
    r.two(640, 410, 640, 410, 1.2, 2 * LATER);
    assert.ok(r.view(2 * LATER).dist < v.dist);
    // turns and double taps carry on; switched back on, the finger turns it again
    r.flip(2 * LATER); assert.equal(r.state.tilted, !tilted);
    r.setTurns(true, 3 * LATER);
    r.drag(150, 60, 900, 600, 3 * LATER);
    assert.ok(r.view(3 * LATER).spin !== 0);
  }
});

// ---- touches ------------------------------------------------------------------------------
function gest() {
  const clock = { t: 0 };
  return { clock, g: RIG.createGestures({ now: () => clock.t }) };
}

test('a short still touch is a tap, once no second one can follow', () => {
  const { clock, g } = gest();
  g.down(1, 100, 100); clock.t = 120;
  assert.deepEqual(g.up(1, 103, 101), []);
  clock.t = 300; assert.deepEqual(g.poll(), []);
  clock.t = 420; assert.deepEqual(g.poll(), [{ t: 'tap', x: 103, y: 101 }]);
  assert.deepEqual(g.poll(), []);
});

test('a double tap is only a double tap: it never also picks what is under it', () => {
  const { clock, g } = gest();
  const out = [];
  out.push(...g.down(1, 50, 50)); clock.t = 80; out.push(...g.up(1, 50, 50));
  clock.t = 250; out.push(...g.down(1, 55, 52)); clock.t = 400; out.push(...g.poll(), ...g.up(1, 55, 52));
  clock.t = 2000; out.push(...g.poll());
  assert.deepEqual(out, [{ t: 'doubletap', x: 55, y: 52 }]);
});

test('two quick taps in different places are two taps', () => {
  const { clock, g } = gest();
  g.down(1, 50, 50); clock.t = 60; g.up(1, 50, 50);
  clock.t = 150; assert.deepEqual(g.down(1, 400, 50), [{ t: 'tap', x: 50, y: 50 }]);
  clock.t = 200; g.up(1, 400, 50); clock.t = 600;
  assert.deepEqual(g.poll(), [{ t: 'tap', x: 400, y: 50 }]);
});

test('one finger drags, a long press does nothing', () => {
  const { clock, g } = gest();
  g.down(1, 100, 100);
  assert.deepEqual(g.move(1, 105, 100), []);
  assert.deepEqual(g.move(1, 120, 100), [{ t: 'drag', dx: 20, dy: 0, x: 120, y: 100 }]);
  assert.deepEqual(g.move(1, 125, 103), [{ t: 'drag', dx: 5, dy: 3, x: 125, y: 103 }]);
  assert.deepEqual(g.up(1, 125, 103), []);
  g.down(1, 10, 10); clock.t = 700; assert.deepEqual(g.up(1, 10, 10), []);
  clock.t = 2000; assert.deepEqual(g.poll(), []);
});

test('two fingers moving together only pan; spreading them zooms too; neither ends in a tap', () => {
  const { clock, g } = gest();
  g.down(1, 100, 100); g.down(2, 180, 100);
  let x = 140, scale = 1;
  for (let i = 1; i <= 10; i++) for (const id of [1, 2]) {
    const wobble = id === 2 ? (i % 2) * 8 : 0;
    for (const a of g.move(id, (id === 1 ? 100 : 180) + i * 10 + wobble, 100)) { x += a.x - a.x0; scale *= a.scale; }
  }
  near(x, 240); assert.equal(scale, 1);
  let z = 1;
  for (let i = 1; i <= 20; i++) for (const a of g.move(2, 280 + i * 10, 100)) z *= a.scale;
  assert.ok(z > 1.8 && z < 3, `${z}`);
  clock.t = 100;
  assert.deepEqual(g.up(2, 480, 100), []);
  assert.deepEqual(g.move(1, 260, 100), [], 'the finger left behind does not turn the board');
  assert.deepEqual(g.up(1, 260, 100), []);
  clock.t = 1000; assert.deepEqual(g.poll(), []);
});
