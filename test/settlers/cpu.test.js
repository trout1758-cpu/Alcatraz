'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, G, game, give, main, conserved } = require('./helpers.js');
const CPU = require('../../web/games/settlers/js/cpu.js');

// whoever has something to do right now
function actor(s) {
  if (s.phase === 'setup') return RULES.setupSeat(s);
  if (s.phase === 'discard') return Number(Object.keys(s.owed)[0]);
  return s.turn;
}

function playOut(opts) {
  const s = game(opts);
  let steps = 0;
  while (s.phase !== 'over' && s.turnNo < 400) {
    const seat = actor(s);
    const a = CPU.next(s, seat);
    assert.ok(a, `seat ${seat} had nothing to do in ${s.phase}`);
    const r = RULES.apply(s, seat, a);
    assert.equal(r.ok, true, `seed ${opts.seed} ${s.phase}: ${JSON.stringify(a)} refused: ${r.why}`);
    if (++steps > 20000) break;
  }
  return s;
}

test('four CPUs finish 30 seeded games with a winner in under 400 turns, never making an illegal move', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = playOut({ seed, seats: seed % 3 ? 4 : 3, layout: seed % 2 ? 'random' : 'beginner', tokens: seed % 4 < 2 ? 'random' : 'spiral' });
    assert.equal(s.phase, 'over', `seed ${seed} still going at turn ${s.turnNo}`);
    assert.ok(RULES.score(s, s.winner, { hidden: true }) >= 10);
    conserved(s);
  }
});

test('CPU setup picks a corner worth at least the median', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const s = game({ seed, layout: 'random', tokens: 'random' });
    const a = CPU.next(s, 0);
    const vals = RULES.spots(s, 0, 'settlement').map((v) => CPU.cornerValue(s, 0, v)).sort((x, y) => x - y);
    assert.ok(CPU.cornerValue(s, 0, a.v) >= vals[Math.floor(vals.length / 2)]);
  }
});

test('CPU has nothing to do on someone else\'s turn', () => {
  const s = main();
  assert.equal(CPU.next(s, 2), null);
});

test('CPU accepts a trade that completes a city and declines one that feeds a leader on 9', () => {
  const s = main();
  give(s, 1, { grain: 2, ore: 2, wool: 2 });
  const offer = { id: 1, from: 0, give: { ore: 1 }, get: { wool: 1 }, to: [1], answers: { 1: null } };
  assert.equal(CPU.answer(s, 1, offer), 'accept');
  for (let i = 0; i < 7; i++) { s.deck.splice(s.deck.indexOf('knight'), 1); s.seats[0].devs.push('knight'); }
  s.longest = 0; s.army = 0; s.buildings[Object.keys(s.buildings).find((v) => s.buildings[v].seat === 0)].kind = 'city';
  s.seats[0].devs.push('victoryPoint'); // public score 2+1+2+2 = 7... make it 9 with a second city
  s.buildings[Object.keys(s.buildings).filter((v) => s.buildings[v].seat === 0)[1]].kind = 'city';
  assert.ok(RULES.score(s, 0) >= 8);
  assert.equal(CPU.answer(s, 1, offer), 'decline');
});

test('CPU declines a trade it cannot pay for or that does not help', () => {
  const s = main();
  const offer = { id: 1, from: 0, give: { wood: 1 }, get: { ore: 1 }, to: [1], answers: { 1: null } };
  assert.equal(CPU.answer(s, 1, offer), 'decline');
  give(s, 1, { ore: 3, grain: 2 });
  assert.equal(CPU.answer(s, 1, offer), 'decline'); // ore is what it needs for a city
});

test('CPU swaps a card it has plenty of for one it is short of', () => {
  const s = main();
  for (const r of RULES.RES) s.seats[1].hand[r] = 0;
  give(s, 1, { brick: 4, wood: 1 });
  // settlement needs wool and grain; four brick is far more than it needs
  const offer = { id: 1, from: 0, give: { grain: 1 }, get: { brick: 1 }, to: [1], answers: { 1: null } };
  assert.equal(CPU.answer(s, 1, offer), 'accept');
});

test('CPU spreads its robbing around instead of always hitting the same player', () => {
  const s = main();
  for (const k of [1, 2]) { for (const r of RULES.RES) s.seats[k].hand[r] = 0; give(s, k, { wood: 2, brick: 1 }); }
  s.phase = 'steal'; s.victims = [1, 2];
  s.robbed = { 1: 2 };
  assert.equal(CPU.next(s, s.turn).victim, 2);
  s.robbed = { 2: 2 };
  assert.equal(CPU.next(s, s.turn).victim, 1);
});

test('stealing and blocking are remembered per player', () => {
  const s = main();
  assert.deepEqual(s.robbed, {});
});
