'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, CPU } = require('./helpers.js');
const TABLE = require('../../web/games/westbound/js/table.js');

function table(o = {}) {
  let t = 1000;
  const got = {}, events = [];
  const T = TABLE.create({ send: (p, m) => { (got[p] = got[p] || []).push(m); }, emit: (e) => events.push(e), now: () => t, seed: 9, first: () => 0, tv: () => !!o.tv });
  T.setOption('start', 'choose');
  const last = (p) => got[p][got[p].length - 1];
  const tick = (ms) => { t += ms; T.tick(); };
  // everyone's setup, tapped on the board and confirmed on the phone
  function setup() {
    while (T.state.phase === 'setup') {
      const p = T.pending, pad = T.padsOfSeat(p.seat)[0];
      if (pad === undefined) { tick(3000); continue; }
      assert.ok(T.tap(p.kind === 'city' ? 'vertex' : 'edge', p.spots[0]));
      T.message(pad, { t: 'confirm' });
    }
  }
  return { T, got, events, last, tick, setup };
}
const join = (T, n) => { for (let i = 1; i <= n; i++) T.join({ pad: i, phone: `p${i}`, name: `N${i}` }); };

test('two phones and a computer play through the start, and only see their own cards', () => {
  const { T, last, setup } = table();
  join(T, 2);
  T.addCpu();
  assert.ok(T.start());
  setup();
  assert.equal(T.state.phase, 'roll');
  assert.equal(last(1).view.seat, 0);
  assert.deepEqual(last(1).view.hand, T.state.seats[0].hand);
  assert.ok(!JSON.stringify(last(1).view).includes('"deck"'));
});

test('the suggested start: straight to the first roll, and only real options are taken', () => {
  const { T } = table();
  join(T, 2);
  assert.ok(!T.setOption('start', 'anywhere') && !T.setOption('constructor', 'x'));
  assert.ok(T.setOption('start', 'first'));
  T.start();
  assert.equal(T.state.phase, 'roll');
  assert.equal(RULES.unitsOf(T.state, 1).length, 1);
});

test('moving a train: picked on the phone, its corner tapped, the price shown, then confirmed', () => {
  const { T, last, setup, tick } = table();
  join(T, 2);
  T.start();
  setup();
  T.message(1, { t: 'throw', power: 0.5, angle: 0 });
  assert.equal(last(1).rolling, true); // the roll stays a secret until the dice land
  tick(5000);
  T.state.phase = 'main';
  T.state.owed = {};
  const u = RULES.unitsOf(T.state, 0, 'train')[0];
  T.message(1, { t: 'want', piece: 'move', unit: 999 });
  T.state.seats[0].hand.coal = 0;
  T.message(1, { t: 'want', piece: 'move', unit: u.id });
  assert.equal(last(1).t, 'oops');
  T.state.seats[0].hand.coal = 2;
  T.message(2, { t: 'want', piece: 'move', unit: u.id }); // not theirs, not their turn
  assert.equal(T.pending, null);
  T.message(1, { t: 'want', piece: 'move', unit: u.id });
  assert.equal(last(1).pending.piece, 'move');
  assert.equal(last(1).pending.ready, false);
  const to = T.pending.spots[0];
  T.tap('vertex', to);
  assert.equal(last(1).pending.cost.fuel, 1);
  T.message(1, { t: 'confirm' });
  assert.equal(T.state.units.find((x) => x.id === u.id).at, to);
});

test('on a TV a piece goes down with Place alone', () => {
  const { T } = table({ tv: true });
  join(T, 2);
  T.start();
  const a = T.placements()[0];
  assert.equal(a.shape, 'vertex');
  assert.ok(!T.place(1, a.ids[0]));
  assert.ok(T.place(0, a.ids[0]));
  assert.equal(T.placements()[0].seat, 1);
  assert.equal(Object.keys(T.state.cities).length, 1);
});

test('after a turn a phone may build, and one that does nothing is passed over', () => {
  const { T, last, setup, tick } = table();
  join(T, 2);
  T.start();
  setup();
  T.state.phase = 'main';
  Object.assign(T.state.seats[1].hand, { wood: 1, ore: 1 });
  T.message(1, { t: 'act', a: { t: 'endTurn' } });
  assert.equal(T.state.phase, 'extra');
  assert.equal(T.viewer(), null);
  assert.equal(last(2).view.options.build.rail, true);
  T.message(2, { t: 'want', piece: 'rail' });
  assert.equal(T.pending.seat, 1);
  tick(100);
  tick(29000);
  assert.equal(T.state.phase, 'extra');
  tick(2000);
  assert.equal(T.state.phase, 'roll');
  assert.equal(T.state.turn, 1);
});

test('a dropped phone gets its hand back, and a saved game carries on', () => {
  const { T, last, setup } = table();
  join(T, 2);
  T.start();
  setup();
  T.leave(1);
  T.join({ pad: 7, phone: 'p1', name: 'N1' });
  assert.deepEqual(last(7).view.hand, T.state.seats[0].hand);
  const R = TABLE.restore(T.snapshot(), { send() {}, emit() {}, now: () => 0, seed: 1 });
  assert.deepEqual(R.state, T.state);
});

test('computers play whole games through the referee', () => {
  const { T, tick, events } = table();
  for (let i = 0; i < 4; i++) T.addCpu();
  T.setOption('goods', 'quick');
  T.start();
  for (let i = 0; i < 6000 && T.state.phase !== 'over'; i++) tick(4000);
  assert.equal(T.state.phase, 'over');
  assert.ok(events.some((e) => e.t === 'over'));
  assert.ok(CPU);
});
