'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, G, game, ok, setup, total, conserved } = require('./helpers.js');

test('a new game starts in setup with full bank, deck and pieces', () => {
  const s = game({ seats: 3 });
  assert.equal(s.seats.length, 3);
  assert.equal(s.phase, 'setup');
  assert.deepEqual(s.bank, { wood: 19, brick: 19, wool: 19, grain: 19, ore: 19 });
  assert.equal(s.deck.length, 25);
  assert.deepEqual(s.seats[0].pieces, { road: 15, settlement: 5, city: 4 });
  assert.doesNotThrow(() => JSON.stringify(s));
});

test('setup goes 0,1,2,3 then 3,2,1,0, settlement then road', () => {
  const s = game();
  const seen = [];
  while (s.phase === 'setup') {
    const seat = RULES.setupSeat(s);
    seen.push(seat);
    ok(s, seat, { t: 'placeSettlement', v: RULES.spots(s, seat, 'settlement')[0] });
    assert.equal(RULES.setupSeat(s), seat);
    ok(s, seat, { t: 'placeRoad', e: RULES.spots(s, seat, 'road')[0] });
  }
  assert.deepEqual(seen, [0, 1, 2, 3, 3, 2, 1, 0]);
  assert.equal(s.phase, 'roll');
  assert.equal(s.turn, 0);
  for (const p of s.seats) assert.deepEqual(p.pieces, { road: 13, settlement: 3, city: 4 });
});

test('the distance rule blocks corners next to a building', () => {
  const s = game();
  const v = 20;
  ok(s, 0, { t: 'placeSettlement', v });
  ok(s, 0, { t: 'placeRoad', e: G.vertices[v].edges[0] });
  const free = RULES.spots(s, 1, 'settlement');
  assert.ok(!free.includes(v));
  for (const a of G.vertices[v].adj) assert.ok(!free.includes(a));
  const r = RULES.apply(s, 1, { t: 'placeSettlement', v: G.vertices[v].adj[0] });
  assert.equal(r.ok, false);
  assert.match(r.why, /\w/);
});

test('a setup road must touch the settlement just placed', () => {
  const s = game();
  ok(s, 0, { t: 'placeSettlement', v: 20 });
  const far = G.edges.find((e) => !e.v.includes(20)).id;
  assert.equal(RULES.apply(s, 0, { t: 'placeRoad', e: far }).ok, false);
  assert.deepEqual([...RULES.spots(s, 0, 'road')].sort(), [...G.vertices[20].edges].sort());
});

test('only the second settlement pays out, one card per touching resource hex', () => {
  const s = setup(game());
  conserved(s);
  for (let seat = 0; seat < 4; seat++) {
    const second = Object.entries(s.buildings).filter(([, b]) => b.seat === seat).map(([v]) => +v)[1];
    const expect = G.vertices[second].hexes.filter((h) => s.board.terrain[h] !== 'desert').length;
    assert.equal(total(s.seats[seat].hand), expect, `seat ${seat}`);
  }
});

test('wrong seat or wrong phase is refused with a reason and changes nothing', () => {
  const s = game();
  const before = JSON.stringify(s);
  for (const [seat, a] of [[1, { t: 'placeSettlement', v: 0 }], [0, { t: 'placeRoad', e: 0 }], [0, { t: 'roll' }], [0, { t: 'nonsense' }], [0, null]]) {
    const r = RULES.apply(s, seat, a);
    assert.equal(r.ok, false);
    assert.equal(typeof r.why, 'string');
  }
  assert.equal(JSON.stringify(s), before);
});

test('the view names who is acting, in setup and after', () => {
  const s = RULES.newGame({ seats: 3, layout: 'beginner', tokens: 'spiral', seed: 2 });
  assert.equal(RULES.view(s, 1).actor, 0);
  RULES.apply(s, 0, { t: 'placeSettlement', v: RULES.spots(s, 0, 'settlement')[0] });
  RULES.apply(s, 0, { t: 'placeRoad', e: RULES.spots(s, 0, 'road')[0] });
  assert.equal(RULES.view(s, 0).actor, 1);
});
