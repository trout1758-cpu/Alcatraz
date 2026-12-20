'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, G, game, ok, setup, give, total, conserved, main, rigDice } = require('./helpers.js');

test('view shows your own hand but only counts for others', () => {
  const s = main();
  give(s, 1, { ore: 2, wool: 1 });
  give(s, 0, { wood: 1, brick: 1 });
  const v = RULES.view(s, 1);
  assert.deepEqual(v.hand, s.seats[1].hand);
  assert.equal(v.mine, false);
  assert.ok(!JSON.stringify(v).includes('"hand":{"wood":1'));
  const me = RULES.view(s, 0);
  assert.equal(me.mine, true);
  assert.equal(me.options.buildable.road, true);
  assert.equal(me.options.buildable.city, false);
  assert.equal(me.options.endTurn, true);
  assert.equal(me.options.roll, false);
  const b = RULES.badges(s);
  assert.equal(b[1].cards, 3);
  assert.equal(b[0].vp, 2);
  assert.equal(b.length, 4);
});

test('table actions are only for the tablet', () => {
  const s = main();
  assert.equal(RULES.apply(s, 1, { t: 'removeSeat', seat: 2 }).ok, false);
  assert.equal(RULES.apply(s, -1, { t: 'roll' }).ok, false);
});

test('removing the player whose turn it is passes the turn', () => {
  const s = main();
  give(s, 0, { wood: 3 });
  const mineBefore = Object.values(s.buildings).filter((b) => b.seat === 0).length;
  ok(s, -1, { t: 'removeSeat', seat: 0 });
  assert.equal(s.turn, 1);
  assert.equal(s.phase, 'roll');
  assert.equal(total(s.seats[0].hand), 0);
  assert.equal(Object.values(s.buildings).filter((b) => b.seat === 0).length, mineBefore); // pieces stay
  conserved(s);
  // they are skipped from now on
  for (let k = 0; k < 3; k++) { s.phase = 'main'; ok(s, s.turn, { t: 'endTurn' }); assert.notEqual(s.turn, 0); }
  assert.equal(RULES.apply(s, 0, { t: 'roll' }).ok, false);
});

test('removing a player who owes a discard lets the 7 continue', () => {
  const s = main();
  give(s, 2, { wood: 9 });
  rigDice(s, 7);
  s.phase = 'roll';
  ok(s, 0, { t: 'roll' });
  assert.equal(s.phase, 'discard');
  ok(s, -1, { t: 'removeSeat', seat: 2 });
  assert.equal(s.phase, 'robber');
});

test('removing a player during setup skips their placements', () => {
  const s = game();
  ok(s, -1, { t: 'removeSeat', seat: 1 });
  const seen = [];
  while (s.phase === 'setup') {
    const seat = RULES.setupSeat(s);
    seen.push(seat);
    ok(s, seat, { t: 'placeSettlement', v: RULES.spots(s, seat, 'settlement')[0] });
    ok(s, seat, { t: 'placeRoad', e: RULES.spots(s, seat, 'road')[0] });
  }
  assert.deepEqual(seen, [0, 2, 3, 3, 2, 0]);
});

test('auto-discard removes exactly the owed number', () => {
  const s = main();
  give(s, 3, { wood: 5, ore: 6 });
  rigDice(s, 7);
  s.phase = 'roll';
  ok(s, 0, { t: 'roll' });
  ok(s, -1, { t: 'autoDiscard', seat: 3 });
  assert.equal(total(s.seats[3].hand), 6);
  assert.equal(s.phase, 'robber');
  assert.equal(RULES.apply(s, -1, { t: 'autoDiscard', seat: 3 }).ok, false);
  conserved(s);
});

test("skip turn always ends in the next player's roll", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const s = setup(game({ seed, layout: 'random', tokens: 'random' }));
    for (let i = 0; i < 12 && s.phase !== 'over'; i++) {
      const who = s.turn;
      give(s, (who + 1) % 4, { wood: Math.min(2, s.bank.wood) });
      ok(s, -1, { t: 'skipTurn', seat: who });
      while (s.phase === 'discard') { ok(s, -1, { t: 'autoDiscard', seat: Number(Object.keys(s.owed)[0]) }); if (s.phase !== 'discard') ok(s, -1, { t: 'skipTurn', seat: who }); }
      if (s.phase !== 'over') { assert.equal(s.phase, 'roll'); assert.equal(s.turn, (who + 1) % 4); }
      conserved(s);
    }
  }
});

test('skip turn works during setup too', () => {
  const s = game();
  while (s.phase === 'setup') ok(s, -1, { t: 'skipTurn', seat: RULES.setupSeat(s) });
  assert.equal(s.phase, 'roll');
  assert.equal(Object.keys(s.buildings).length, 8);
});

// a simple scripted player: always the first legal thing
function step(s) {
  if (s.phase === 'setup') {
    const seat = RULES.setupSeat(s);
    return s.setup.step === 'settlement' ? [seat, { t: 'placeSettlement', v: RULES.spots(s, seat, 'settlement')[0] }]
      : [seat, { t: 'placeRoad', e: RULES.spots(s, seat, 'road')[0] }];
  }
  const me = s.turn;
  if (s.phase === 'discard') return [-1, { t: 'autoDiscard', seat: Number(Object.keys(s.owed)[0]) }];
  if (s.phase === 'roll') return [me, { t: 'roll' }];
  if (s.phase === 'robber') return [me, { t: 'moveRobber', hex: (s.board.robber + 7) % 19 }];
  if (s.phase === 'steal') return [me, { t: 'steal', victim: s.victims[0], pick: 3 }];
  const v = RULES.view(s, me);
  if (v.options.buildable.city) return [me, { t: 'build', piece: 'city', at: RULES.spots(s, me, 'city')[0] }];
  if (v.options.buildable.settlement) return [me, { t: 'build', piece: 'settlement', at: RULES.spots(s, me, 'settlement')[0] }];
  if (v.options.buildable.road) return [me, { t: 'build', piece: 'road', at: RULES.spots(s, me, 'road')[0] }];
  if (v.options.buyDev) return [me, { t: 'buyDev' }];
  return [me, { t: 'endTurn' }];
}

test('resume at every phase: a JSON copy makes the same moves as the original', () => {
  const s = game({ seed: 11, layout: 'random', tokens: 'random' });
  const phases = new Set();
  for (let i = 0; i < 600 && s.phase !== 'over'; i++) {
    phases.add(s.phase);
    const copy = JSON.parse(JSON.stringify(s));
    const [seat, a] = step(s);
    const r1 = RULES.apply(s, seat, a);
    const r2 = RULES.apply(copy, seat, a);
    assert.equal(r1.ok, true, `${JSON.stringify(a)}: ${r1.why}`);
    assert.deepEqual(r2, r1);
    assert.equal(JSON.stringify(copy), JSON.stringify(s));
    conserved(s);
  }
  for (const p of ['setup', 'roll', 'main', 'robber']) assert.ok(phases.has(p), p);
});

// ---- review fixes ---------------------------------------------------------------
test('a seat that is not a whole number is refused, not thrown', () => {
  const s = main();
  assert.equal(RULES.apply(s, 1.5, { t: 'roll' }).ok, false);
  assert.equal(RULES.apply(s, '0', { t: 'roll' }).ok, false);
  assert.equal(RULES.apply(s, -1, { t: 'removeSeat', seat: 0.5 }).ok, false);
  give(s, 0, { wood: 1 });
  assert.equal(RULES.apply(s, 0, { t: 'offer', give: { wood: 1 }, get: { ore: 1 }, to: ['1'] }).ok, false);
});

test('skipping a turn never discards for players who are there', () => {
  const s = main();
  s.phase = 'roll';
  give(s, 2, { wood: 9 });
  rigDice(s, 7);
  ok(s, -1, { t: 'skipTurn', seat: 0 });
  assert.equal(s.phase, 'discard');
  assert.equal(total(s.seats[2].hand), 9);
  ok(s, 2, { t: 'discard', cards: { wood: 4 } });
  ok(s, -1, { t: 'skipTurn', seat: 0 });
  assert.equal(s.phase, 'roll');
  assert.equal(s.turn, 1);
});

test('badges reveal secret victory points once the game is over', () => {
  const s = RULES.newGame({ seats: 3, layout: 'beginner', tokens: 'spiral', seed: 4 });
  s.seats[1].devs.push('victoryPoint', 'victoryPoint');
  assert.equal(RULES.badges(s)[1].vp, 0);
  s.phase = 'over';
  assert.equal(RULES.badges(s)[1].vp, 2);
});
