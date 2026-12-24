'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, G, main, ok, give, empty, rigDice } = require('./helpers.js');
const RECAP = require('../../web/games/settlers/js/recap.js');
const TABLE = require('../../web/games/settlers/js/table.js');

// a game of CPUs, played to the end on a fake clock
function played(seats, seed, expansions = {}, reload = false) {
  const clock = { t: 0 }, seen = [];
  const deps = { send: () => {}, emit: (e) => { if (e.t === 'rules') seen.push(...e.events); }, now: () => clock.t, seed, first: () => 0 };
  let T = TABLE.create(deps);
  for (let i = 0; i < seats; i++) T.addCpu();
  for (const id of Object.keys(expansions)) T.setExpansion(id, true);
  assert.equal(T.start(), true);
  for (let i = 0; i < 60000 && T.state.phase !== 'over'; i++) {
    clock.t += 2500;
    T.tick();
    if (reload && i % 50 === 0 && !T.veil) T = TABLE.restore(T.snapshot(), deps);
  }
  assert.equal(T.state.phase, 'over');
  return { T, seen, d: RECAP.read(T.log, T.state) };
}

function check({ T, seen, d }) {
  const s = T.state;
  assert.equal(d.points.length, s.turnNo + 1);
  assert.ok(d.points.every((p) => p && p.length === s.seats.length));
  // the lines end on the final scores
  assert.deepEqual(d.points[s.turnNo], RULES.badges(s).map((b) => b.vp));
  // every roll and theft is counted once
  assert.equal(d.rolls.reduce((n, r) => n + r.n, 0), seen.filter((e) => e.t === 'dice').length);
  assert.equal(d.stolen.reduce((n, r) => n + r.n, 0), seen.filter((e) => e.t === 'steal').length);
  // a few awards, all different, and everyone has one
  assert.equal(new Set(d.awards.filter((a) => a.title !== 'Good sport').map((a) => a.title)).size, d.awards.filter((a) => a.title !== 'Good sport').length);
  for (const k of d.seats) assert.ok(d.awards.some((a) => a.seat === k), `seat ${k} has no award`);
  assert.ok(d.awards.length <= 6);
  assert.ok(!/undefined|NaN/.test(JSON.stringify(d)));
}

test('a whole game: points, rolls, thefts and awards add up', () => { for (const seed of [3, 8]) check(played(4, seed)); });
test('two players, and six', () => { check(played(2, 4)); check(played(6, 4)); });
test('with expansions', () => {
  check(played(3, 5, { cities: true }));
  check(played(4, 6, { seafarers: true, fishermen: true, rivers: true }));
});
test('a reload in the middle of the game loses nothing', () => {
  const a = played(3, 9), b = played(3, 9, {}, true);
  check(a);
  check(b);
});

test('a game saved before there was a recap still ends, without one', () => {
  const clock = { t: 0 };
  const deps = { send: () => {}, emit: () => {}, now: () => clock.t, seed: 2 };
  const T = TABLE.create(deps);
  T.addCpu(); T.addCpu();
  T.start();
  const old = JSON.parse(T.snapshot());
  delete old.log;
  const U = TABLE.restore(JSON.stringify(old), deps);
  for (let i = 0; i < 200; i++) { clock.t += 2500; U.tick(); }
  assert.equal(U.log, null);
  assert.ok(U.state.turnNo > 1);
});

test('the robber: what he steals, and what he keeps from being paid', () => {
  const s = main(), log = RECAP.create(4);
  const note = (seat, a) => RECAP.note(log, s, ok(s, seat, a).events);
  const [v, b] = Object.entries(s.buildings).find(([x, y]) => y.seat === 1 && G.vertices[x].hexes.some((h) => s.board.tokens[h] && s.board.tokens[h] !== 7));
  assert.equal(b.kind, 'settlement');
  const hex = G.vertices[v].hexes.find((h) => s.board.tokens[h]);
  for (let k = 0; k < 4; k++) empty(s, k);
  give(s, 1, { ore: 1 });
  s.phase = 'robber';
  note(0, { t: 'moveRobber', hex });
  note(0, { t: 'steal', victim: 1, pick: 0 });
  assert.equal(log.stolen[1][0], 1);
  assert.equal(log.n[0].stole, 1);
  s.phase = 'roll';
  rigDice(s, s.board.tokens[hex]);
  note(0, { t: 'roll' });
  assert.equal(log.rolls[s.board.tokens[hex]], 1);
  assert.ok(log.n[1].blocked >= 1);
});

test('a dry spell ends when the dice pay, and a removed player is left out', () => {
  const s = main(), log = RECAP.create(4);
  const roll = (gains) => RECAP.note(log, s, [{ t: 'dice', seat: 0, dice: [1, 1], gains }]);
  roll({}); roll({}); roll({}); roll({ 0: { wool: 2 } }); roll({});
  assert.equal(log.n[0].driest, 3);
  assert.equal(log.n[0].wool, 2);
  ok(s, -1, { t: 'removeSeat', seat: 2 });
  s.winner = 0;
  const d = RECAP.read(log, s);
  assert.deepEqual(d.seats, [0, 1, 3]);
  assert.ok(!d.awards.some((a) => a.seat === 2));
});
