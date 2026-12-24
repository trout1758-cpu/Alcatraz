// Settlers on a TV: aiming a piece from a phone, putting it down, and the view that turns the
// board instead of the camera.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const AIM = require('../../web/games/settlers/js/aim.js');
const RIG = require('../../web/games/settlers/js/rig.js');
const EDGES = require('../../web/games/settlers/js/edges.js');
const TABLE = require('../../web/games/settlers/js/table.js');
const RULES = require('../../web/games/settlers/js/rules.js');
const BOARD = require('../../web/games/settlers/js/board.js');
const { give } = require('./helpers.js');

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const LATER = 1e6;

// ---- aiming ----
const SPOTS = [[0, 0], [1, 0], [2, 0], [0, 1], [5, 0]].map((p, id) => ({ id, p }));
const flat = (p) => p; // seen from straight above

test('the piece starts on the spot closest to where it should', () => {
  assert.equal(AIM.create(SPOTS, [1.2, 0.1]).id, 1);
  assert.equal(AIM.create(SPOTS, [40, 0]).id, 4);
});
test('sliding takes the piece from spot to spot, and it does not flutter halfway', () => {
  const a = AIM.create(SPOTS, [0, 0]);
  assert.equal(a.move([0.52, 0]), 0);
  assert.equal(a.move([0.7, 0]), 1);
  assert.equal(a.move([0.48, 0]), 1);
  assert.equal(a.move([0.2, 0]), 0);
});
test('the point never strays far off the spots, so turning back works at once', () => {
  const a = AIM.create(SPOTS, [0, 0]);
  a.move([400, 0]);
  assert.equal(a.id, 4);
  assert.ok(a.point[0] < 6);
});
test('a flick hops to the next spot that way, however far, and nowhere if there is none', () => {
  const a = AIM.create(SPOTS, [0, 0]);
  assert.equal(a.flick(flat, 30, 4), 1);
  assert.equal(a.flick(flat, 30, 0), 2);
  assert.equal(a.flick(flat, 30, 0), 4);
  assert.equal(a.flick(flat, 30, 0), 4);
  assert.equal(a.flick(flat, -30, 0), 2);
  assert.equal(a.flick(flat, 0, -30), 2);
});
test('a flick that already carried the piece over does not hop once more', () => {
  const a = AIM.create(SPOTS, [0, 0]);
  a.move([1, 0]);
  assert.equal(a.flick(flat, 30, 0), 1);
  assert.equal(a.flick(flat, 30, 0), 2);
});
test('from any corner of the island, flicks reach every other corner', () => {
  const spots = BOARD.GRAPH.vertices.map((v) => ({ id: v.id, p: [v.x, v.y] }));
  const seen = new Set([0]), todo = [0];
  while (todo.length) {
    const from = todo.pop();
    for (let k = 0; k < 12; k++) {
      const id = AIM.create(spots, spots[from].p).flick(flat, Math.cos((k * Math.PI) / 6), Math.sin((k * Math.PI) / 6));
      if (!seen.has(id)) { seen.add(id); todo.push(id); }
    }
  }
  assert.equal(seen.size, spots.length);
});

// ---- the view ----
function rig(w = 1920, h = 1080) {
  const r = RIG.createRig();
  r.fit({ w, h });
  r.setTv(true, 0);
  r.reset();
  return r;
}
test('a turn on a TV turns the board: that side comes to the bottom, and the lean stays', () => {
  for (const tilted of [true, false]) for (let k = 0; k < 6; k++) {
    const r = rig(), angle = (k * Math.PI) / 3;
    if (!tilted) r.flip(0);
    const before = r.view(LATER);
    r.turnTo(angle, LATER);
    const v = r.view(2 * LATER), [x, z] = r.side(0);
    assert.deepEqual(v.tilt, before.tilt);
    near(v.dist, before.dist);
    const was = RIG.side(0, 0);
    near(x, was[0] * Math.cos(angle) - was[1] * Math.sin(angle));
    near(z, was[0] * Math.sin(angle) + was[1] * Math.cos(angle));
  }
});
test('a board turned by hand keeps that on the next turn, and coming round again undoes nothing', () => {
  const r = rig();
  r.orbit(120, 0, 900, 500);
  const spin = r.state.spin;
  r.turnTo(2, 0); r.turnTo(4, 0); r.turnTo(0, 0);
  near(Math.cos(r.state.spin - spin), 1);
});
test('back on a tablet the board lies as it did', () => {
  const r = rig();
  r.turnTo(2, 0);
  r.setTv(false, 0);
  near(Math.cos(r.state.spin), 1);
  assert.equal(r.state.edge, 0);
});
test('the whole island is on screen when a game starts on a TV, whoever it is turned to', () => {
  for (const [w, h] of [[1920, 1080], [960, 540], [1024, 768]]) for (let k = 0; k < 6; k++) {
    const r = rig(w, h);
    r.turnTo((k * Math.PI) / 3, 0);
    for (const v of BOARD.GRAPH.vertices) {
      const [x, y] = r.screen([v.x, v.y]);
      assert.ok(x > 0 && x < w && y > 0 && y < h, `${w}x${h} turned ${k}: ${x}, ${y}`);
    }
  }
});
test('a spot off the screen is brought into view, and one in view moves nothing', () => {
  const r = rig();
  r.state.dist = 4;
  assert.equal(r.show([0, 0], 0), 0);
  assert.ok(r.show([3, -2], 0) > 0);
  const [x, y] = r.screen([3, -2]);
  assert.ok(x > 0 && x < 1920 && y > 0 && y < 1080, `${x}, ${y}`);
});
test('moving along the screen and looking where that is agree', () => {
  const r = rig(), p = [0.5, 0.3], [x, y] = r.screen(p), [x2, y2] = r.screen(r.along(p, 60, -40));
  near(x2 - x, 60, 1e-3); near(y2 - y, -40, 1e-3);
});
test('seeing the whole island for the building time gives the view back afterwards', () => {
  const r = rig();
  r.state.dist = 5; r.state.focus = [1, 1];
  r.wide(true, 0);
  assert.deepEqual(r.state.focus, [0, 0]);
  r.wide(true, 0);
  r.wide(false, 0);
  assert.deepEqual(r.state.focus, [1, 1]);
  near(r.state.dist, 5);
});

// ---- the names down the sides ----
test('the names stand in turn order, and a dropped one lands in the place it was dropped at', () => {
  for (let n = 2; n <= 6; n++) {
    const seats = [...Array(n).keys()], c = EDGES.columns(seats, 1920, 1080);
    for (const k of seats) assert.equal(EDGES.slot(c[k].x, c[k].y, n, 1920, 1080), k);
  }
});

// ---- the referee ----
function table(n = 2, expansions = {}, tv = true) {
  const sent = [];
  let t = 1000;
  const T = TABLE.create({ send: (pad, m) => sent.push([pad, m]), emit() {}, now: () => t, seed: 5, first: () => 0, tv: () => tv });
  for (let k = 1; k <= n; k++) T.join({ pad: k, phone: `p${k}`, name: `P${k}` });
  for (const [id, on] of Object.entries(expansions)) T.setExpansion(id, on);
  return { T, sent, wait: (ms) => { t += ms; T.tick(); }, lastTo: (pad) => sent.filter(([p]) => p === pad).pop()[1] };
}
const mine = (T, seat) => T.placements().find((p) => p.seat === seat);
// place whatever is waiting to be placed until the setup is over
function setup(T) { while (T.state.phase === 'setup') { const [p] = T.placements(); assert.ok(T.place(p.seat, p.ids[0])); } }

test('setup on a TV: the settlement goes down, then its road, with no Confirm', () => {
  const { T, lastTo } = table();
  T.start();
  const p = T.placements()[0], pad = T.padsOfSeat(p.seat)[0];
  assert.deepEqual([p.kind, p.step, p.shape], ['setup', 1, 'vertex']);
  assert.equal(lastTo(pad).tv, true);
  assert.equal(lastTo(pad).pending.nth, 1);
  assert.ok(T.place(p.seat, p.ids[3]));
  assert.equal(lastTo(pad).pending.nth, 2);
  assert.equal(Object.keys(T.state.buildings).length, 0, 'nothing is built before the road is chosen');
  const q = mine(T, p.seat);
  assert.deepEqual([q.step, q.shape, q.first], [2, 'edge', p.ids[3]]);
  // Back gives the settlement another try
  T.message(pad, { t: 'cancel', step: 1 });
  assert.equal(mine(T, p.seat).step, 1);
  T.place(p.seat, p.ids[4]);
  T.place(p.seat, mine(T, p.seat).ids[0]);
  assert.deepEqual(Object.keys(T.state.buildings), [String(p.ids[4])]);
  assert.equal(Object.keys(T.state.roads).length, 1);
  assert.notEqual(T.placements()[0].seat, p.seat);
});
test('only the player placing can put a piece down, and only where it may go', () => {
  const { T } = table();
  T.start();
  const p = T.placements()[0], other = 1 - p.seat;
  assert.equal(T.place(other, p.ids[0]), false);
  assert.equal(T.place(p.seat, 9999), false);
});
test('building on your turn: place() pays and builds at once', () => {
  const { T } = table();
  T.start();
  setup(T);
  const seat = T.state.turn, pad = T.padsOfSeat(seat)[0];
  T.state.phase = 'main';
  give(T.state, seat, { wood: 1, brick: 1 });
  T.message(pad, { t: 'want', piece: 'road' });
  const roads = Object.keys(T.state.roads).length;
  assert.ok(T.place(seat, mine(T, seat).ids[0]));
  assert.equal(Object.keys(T.state.roads).length, roads + 1);
  assert.equal(mine(T, seat), undefined);
});
test('the view belongs to the player whose turn it is', () => {
  const { T } = table();
  assert.equal(T.viewer(), null);
  T.start();
  assert.equal(T.viewer(), RULES.actor(T.state));
  setup(T);
  assert.equal(T.viewer(), T.state.turn);
});
test('on a tablet the phones are not told of a TV', () => {
  const { T, lastTo } = table(2, {}, false);
  T.start();
  assert.equal(lastTo(1).tv, false);
});
test('a name moved in the list changes the turn order and nothing else', () => {
  const { T } = table(4);
  const SEATS = require('../../web/games/settlers/js/seats.js');
  const names = () => SEATS.order(T.seats).map((e) => e.name);
  const [a, b, c, d] = names();
  T.reorder(T.seats.list.find((e) => e.name === d).seat, 0);
  assert.deepEqual(names(), [d, a, b, c]);
  T.reorder(T.seats.list.find((e) => e.name === a).seat, 3);
  assert.deepEqual(names(), [d, b, c, a]);
  T.start();
  assert.deepEqual(T.seats.list.map((e) => e.name), [d, b, c, a]);
});
test('building between turns: several people place at the same time', () => {
  const { T, wait } = table(5);
  T.start();
  setup(T);
  const by = T.state.turn, others = [0, 1, 2, 3, 4].filter((k) => k !== by).slice(0, 2);
  T.state.phase = 'main'; T.state.rolled = true;
  for (const k of others) give(T.state, k, { grain: 2, ore: 3 });
  T.message(T.padsOfSeat(by)[0], { t: 'act', a: { t: 'endTurn' } });
  assert.equal(T.state.phase, 'special');
  for (const k of others) T.message(T.padsOfSeat(k)[0], { t: 'want', piece: 'city' });
  wait(0);
  assert.equal(T.placements().length, 2);
  // someone still steering keeps the window open a little longer
  T.aiming(others[1]);
  T.place(others[0], mine(T, others[0]).ids[0]);
  wait(11000);
  assert.equal(T.state.phase, 'special');
  T.place(others[1], mine(T, others[1]).ids[0]);
  assert.equal(Object.values(T.state.buildings).filter((b) => b.kind === 'city').length, 2);
});
test('every kind of piece Cities & Knights picks on the board can be placed from a phone', () => {
  const { T } = table(2, { cities: true });
  T.start();
  setup(T);
  assert.equal(Object.values(T.state.buildings).filter((b) => b.kind === 'city').length, 2);
  const seat = T.state.turn, pad = T.padsOfSeat(seat)[0];
  T.state.phase = 'main';
  give(T.state, seat, { wool: 3, ore: 3, grain: 3 });
  T.message(pad, { t: 'want', piece: 'knight' });
  assert.ok(T.place(seat, mine(T, seat).ids[0]));
  T.message(pad, { t: 'want', piece: 'activate' });
  assert.ok(T.place(seat, mine(T, seat).ids[0]));
  assert.ok(Object.values(T.state.men).some((m) => m.seat === seat && m.active));
});
