'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const SEATS = require('../../web/games/settlers/js/seats.js');

function lobby(n) {
  const t = SEATS.create();
  for (let i = 0; i < n; i++) assert.equal(SEATS.join(t, { phone: 'p' + i, name: 'P' + i }).kind, 'new');
  return t;
}

test('phones join the lobby with their own color and a place on an edge', () => {
  const t = lobby(3);
  assert.equal(t.list.length, 3);
  assert.equal(new Set(t.list.map((e) => e.color)).size, 3);
  for (const e of t.list) { assert.ok(e.edge >= 0 && e.edge < 4); assert.ok(e.online); assert.ok(!e.cpu); }
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(t)));
});

test('the same phone gets the same seat back', () => {
  const t = lobby(3);
  SEATS.start(t);
  const seat = t.list.find((e) => e.phone === 'p1').seat;
  SEATS.leave(t, 'p1');
  assert.equal(t.list.find((e) => e.phone === 'p1').online, false);
  assert.deepEqual(SEATS.join(t, { phone: 'p1', name: 'P1' }), { kind: 'seat', seat });
  assert.equal(t.list.find((e) => e.phone === 'p1').online, true);
});

test('an unknown phone mid-game is asked to pick from offline seats only', () => {
  const t = lobby(4);
  SEATS.start(t);
  assert.deepEqual(SEATS.join(t, { phone: 'new', name: 'X' }), { kind: 'watch' });
  SEATS.leave(t, 'p2');
  const s2 = t.list.find((e) => e.phone === 'p2').seat;
  assert.deepEqual(SEATS.join(t, { phone: 'new', name: 'X' }), { kind: 'ask', choices: [{ seat: s2, name: 'P2' }] });
  assert.equal(SEATS.claim(t, 'new', s2), true);
  assert.deepEqual(SEATS.join(t, { phone: 'new', name: 'X' }), { kind: 'seat', seat: s2 });
  assert.equal(t.list.filter((e) => e.phone === 'p2').length, 0); // the old phone id is dropped
});

test('claiming an online seat or a CPU seat is refused', () => {
  const t = lobby(3);
  SEATS.addCpu(t);
  SEATS.start(t);
  const cpu = t.list.find((e) => e.cpu).seat;
  assert.equal(SEATS.claim(t, 'new', t.list.find((e) => e.phone === 'p0').seat), false);
  assert.equal(SEATS.claim(t, 'new', cpu), false);
});

test('a phone that left in the lobby frees its seat', () => {
  const t = lobby(6);
  assert.equal(SEATS.join(t, { phone: 'late', name: 'L' }).kind, 'watch');
  SEATS.leave(t, 'p3');
  assert.equal(t.list.length, 5);
  assert.equal(SEATS.join(t, { phone: 'late', name: 'L' }).kind, 'new');
});

test('turn order follows the edges clockwise, then position along the edge', () => {
  const t = lobby(4);
  SEATS.move(t, t.list[0].seat, 2, 0.5);
  SEATS.move(t, t.list[1].seat, 0, 0.7);
  SEATS.move(t, t.list[2].seat, 0, 0.2);
  SEATS.move(t, t.list[3].seat, 1, 0.5);
  const phones = SEATS.order(t).map((e) => e.phone);
  assert.deepEqual(phones, ['p2', 'p1', 'p3', 'p0']);
  SEATS.start(t);
  assert.deepEqual(t.list.slice().sort((a, b) => a.seat - b.seat).map((e) => e.phone), ['p2', 'p1', 'p3', 'p0']);
});

test('a person can take back their seat from the CPU', () => {
  const t = lobby(3);
  SEATS.start(t);
  const seat = t.list.find((e) => e.phone === 'p1').seat;
  SEATS.leave(t, 'p1');
  SEATS.toCpu(t, seat);
  assert.equal(t.list.find((e) => e.seat === seat).auto, true);
  assert.deepEqual(SEATS.join(t, { phone: 'p1', name: 'P1' }), { kind: 'seat', seat });
  assert.equal(t.list.find((e) => e.seat === seat).auto, false);
});

test('CPU seats fill the lobby up to 6 and can be removed', () => {
  const t = lobby(2);
  for (let i = 0; i < 4; i++) SEATS.addCpu(t);
  assert.equal(SEATS.addCpu(t), false);
  assert.equal(t.list.filter((e) => e.cpu).length, 4);
  assert.equal(new Set(t.list.map((e) => e.color)).size, 6);
  SEATS.drop(t, t.list.find((e) => e.cpu).seat);
  assert.equal(t.list.length, 5);
});

// ---- review fixes ---------------------------------------------------------------
test('a removed seat is never offered or claimed', () => {
  const t = lobby(3);
  SEATS.start(t);
  SEATS.leave(t, 'p2');
  SEATS.remove(t, 2);
  assert.deepEqual(SEATS.join(t, { phone: 'new', name: 'X' }), { kind: 'watch' });
  assert.equal(SEATS.claim(t, 'new', 2), false);
});

test('a phone that already has a seat cannot claim another', () => {
  const t = lobby(3);
  SEATS.start(t);
  SEATS.leave(t, 'p2');
  assert.equal(SEATS.claim(t, 'p0', 2), false);
  assert.equal(SEATS.bySeat(t, 0).phone, 'p0');
  assert.equal(SEATS.claim(t, 'new', 2), true);
});

test('a join without a phone id is turned away', () => {
  const t = SEATS.create();
  assert.equal(SEATS.join(t, { name: 'X' }).kind, 'watch');
  assert.equal(t.list.length, 0);
});
