'use strict';
// The 5-6 player expansion: the big island, the bigger bank and deck, and the
// special build phase between turns.
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, RULES, ok, setup, give, empty, rigDice } = require('./helpers.js');
const CPU = require('../../web/games/settlers/js/cpu.js');

const big = (opts = {}) => RULES.newGame(Object.assign({ seats: 6, layout: 'beginner', tokens: 'spiral', seed: 1, expansions: { fiveSix: true } }, opts));
const GB = BOARD.graph('big');

// seat 0's turn, dice rolled, every hand empty
function bigMain(opts) {
  const s = setup(big(opts));
  rigDice(s, 2);
  ok(s, 0, { t: 'roll' });
  for (let i = 0; i < s.seats.length; i++) empty(s, i);
  return s;
}

test('the big island: 30 hexes in rows of 3-4-5-6-5-4-3, 11 harbors', () => {
  assert.equal(GB.hexes.length, 30);
  const rows = {};
  for (const h of GB.hexes) rows[h.r] = (rows[h.r] || 0) + 1;
  assert.deepEqual([-3, -2, -1, 0, 1, 2, 3].map((r) => rows[r]), [3, 4, 5, 6, 5, 4, 3]);
  assert.equal(GB.harborSpots.length, 11);
  // every harbor on the coast, and no two sharing a corner
  const corners = GB.harborSpots.flatMap((h) => h.vertices);
  assert.equal(new Set(corners).size, corners.length);
  for (const h of GB.harborSpots) assert.ok(GB.edges[h.edge].coastal);
  // the island sits around (0, 0)
  const mx = GB.hexes.reduce((n, h) => n + h.x, 0) / 30, my = GB.hexes.reduce((n, h) => n + h.y, 0) / 30;
  assert.ok(Math.abs(mx) < 1e-9 && Math.abs(my) < 1e-9);
  // ids go round the outside first, and each next hex touches the one before
  for (let i = 1; i < 16; i++) assert.ok(GB.hexes[i].neighbors.includes(i - 1), `hex ${i}`);
  // the base island is unchanged
  assert.equal(BOARD.graph('base'), BOARD.GRAPH);
  assert.equal(BOARD.GRAPH.hexes.length, 19);
});

test('a big island has the extra tiles, numbers and harbors, with 6s and 8s apart', () => {
  for (let seed = 1; seed <= 40; seed++) {
    for (const o of [{ layout: 'random', tokens: 'random' }, { layout: 'random', tokens: 'spiral' }, { layout: 'beginner', tokens: 'spiral' }]) {
      const L = BOARD.makeLayout(Object.assign({ size: 'big' }, o), BOARD.rng(seed));
      const count = (xs, x) => xs.filter((y) => y === x).length;
      assert.deepEqual(['forest', 'pasture', 'fields', 'hills', 'mountains', 'desert'].map((t) => count(L.terrain, t)), [6, 6, 6, 5, 5, 2]);
      assert.equal(L.tokens.filter((t) => t).length, 28);
      assert.deepEqual([2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map((t) => count(L.tokens, t)), [2, 3, 3, 3, 3, 3, 3, 3, 3, 2]);
      L.terrain.forEach((t, h) => assert.equal(t === 'desert', L.tokens[h] === 0));
      assert.equal(L.harbors.length, 11);
      assert.equal(count(L.harbors, 'any'), 5);
      assert.equal(count(L.harbors, 'wool'), 2);
      assert.equal(L.terrain[L.robber], 'desert');
      for (const h of GB.hexes) {
        const red = (x) => L.tokens[x] === 6 || L.tokens[x] === 8;
        if (red(h.id)) assert.ok(!h.neighbors.some(red), `seed ${seed} ${JSON.stringify(o)}`);
      }
    }
  }
});

test('5-6 players: 24 of each card in the bank and 34 development cards', () => {
  const s = big();
  for (const r of RULES.RES) assert.equal(s.bank[r], 24);
  assert.equal(s.deck.length, 34);
  assert.equal(s.deck.filter((c) => c === 'knight').length, 20);
  assert.equal(s.board.size, 'big');
  const plain = RULES.newGame({ seats: 4, layout: 'beginner', tokens: 'spiral', seed: 1 });
  assert.equal(plain.deck.length, 25);
  assert.equal(plain.board.size, 'base');
  assert.equal(plain.expansions.fiveSix, false);
});

test('the setup round snakes through all six players', () => {
  const s = big();
  const order = [];
  while (s.phase === 'setup') {
    const seat = RULES.setupSeat(s);
    if (s.setup.step === 'settlement') order.push(seat);
    if (s.setup.step === 'settlement') ok(s, seat, { t: 'placeSettlement', v: RULES.spots(s, seat, 'settlement')[0] });
    else ok(s, seat, { t: 'placeRoad', e: RULES.spots(s, seat, 'road')[0] });
  }
  assert.deepEqual(order, [0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0]);
  assert.equal(s.phase, 'roll');
});

test('after a turn everyone else gets a special build, in turn order, then the next turn', () => {
  const s = bigMain();
  const r = ok(s, 0, { t: 'endTurn' });
  assert.equal(s.phase, 'special');
  assert.deepEqual(r.events, [{ t: 'special', seat: 1 }]);
  assert.equal(RULES.actor(s), 1);
  const builders = [];
  while (s.phase === 'special') { builders.push(s.special.seat); ok(s, s.special.seat, { t: 'passBuild' }); }
  assert.deepEqual(builders, [1, 2, 3, 4, 5]);
  assert.equal(s.phase, 'roll');
  assert.equal(s.turn, 1);
});

test('special builders may build and buy cards, but not trade, play cards or go out of turn', () => {
  const s = bigMain();
  ok(s, 0, { t: 'endTurn' });
  // seat 1 builds a road and buys a card
  give(s, 1, { wood: 1, brick: 1, wool: 1, grain: 1, ore: 1 });
  const v = RULES.view(s, 1);
  assert.equal(v.mine, true);
  assert.equal(v.special, true);
  assert.equal(v.options.buildable.road, true);
  assert.equal(v.options.passBuild, true);
  assert.equal(v.options.trade, false);
  assert.equal(v.options.endTurn, false);
  assert.deepEqual(v.options.playable, []);
  const road = RULES.spots(s, 1, 'road')[0];
  ok(s, 1, { t: 'build', piece: 'road', at: road });
  assert.equal(s.roads[road], 1);
  ok(s, 1, { t: 'buyDev' });
  assert.equal(s.seats[1].newDevs.length, 1);
  assert.equal(RULES.apply(s, 1, { t: 'bankTrade', give: 'wood', get: 'ore' }).ok, false);
  assert.equal(RULES.apply(s, 1, { t: 'offer', give: { wood: 1 }, get: { ore: 1 }, to: [2] }).ok, false);
  // nobody else builds now, not even the player whose turn just ended
  give(s, 0, { wood: 1, brick: 1 });
  give(s, 2, { wood: 1, brick: 1 });
  assert.equal(RULES.apply(s, 0, { t: 'build', piece: 'road', at: RULES.spots(s, 0, 'road')[0] }).ok, false);
  assert.equal(RULES.apply(s, 2, { t: 'build', piece: 'road', at: RULES.spots(s, 2, 'road')[0] }).ok, false);
  assert.equal(RULES.apply(s, 0, { t: 'endTurn' }).ok, false);
  assert.equal(RULES.apply(s, 2, { t: 'passBuild' }).ok, false);
  assert.equal(RULES.view(s, 0).mine, false);
  // the card bought in the special build can be played from seat 1's own turn
  ok(s, 1, { t: 'passBuild' });
  assert.equal(s.seats[1].devs.length, 1);
});

test('a special build that reaches 10 points waits for its own turn to win', () => {
  const s = bigMain();
  ok(s, 0, { t: 'endTurn' });
  ok(s, 1, { t: 'passBuild' });
  // seat 2 is one point short (2 settlements + 7 hidden points); a city makes 10
  const p = s.seats[2];
  p.newDevs = [];
  p.devs = Array(7).fill('victoryPoint').concat(p.devs);
  for (let i = 0; i < 7; i++) s.deck.pop();
  assert.equal(RULES.score(s, 2, { hidden: true }), 9);
  give(s, 2, { grain: 2, ore: 3 });
  ok(s, 2, { t: 'build', piece: 'city', at: RULES.spots(s, 2, 'city')[0] });
  assert.ok(RULES.score(s, 2, { hidden: true }) >= 10);
  assert.equal(s.phase, 'special');
  assert.equal(s.winner, null);
  while (s.phase === 'special') ok(s, s.special.seat, { t: 'passBuild' });
  // seat 1 plays its turn; seat 2 wins the moment its own turn comes round
  rigDice(s, 2);
  ok(s, 1, { t: 'roll' });
  ok(s, 1, { t: 'endTurn' });
  while (s.phase === 'special') ok(s, s.special.seat, { t: 'passBuild' });
  assert.equal(s.turn, 2);
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 2);
});

test('special builds skip removed players, and removing the builder moves on', () => {
  const s = bigMain();
  ok(s, -1, { t: 'removeSeat', seat: 2 });
  ok(s, 0, { t: 'endTurn' });
  ok(s, 1, { t: 'passBuild' });
  assert.equal(s.special.seat, 3);
  ok(s, -1, { t: 'removeSeat', seat: 3 });
  assert.equal(s.special.seat, 4);
  // the tablet can skip a special builder too
  ok(s, -1, { t: 'skipTurn', seat: 4 });
  assert.equal(s.special.seat, 5);
  ok(s, 5, { t: 'passBuild' });
  assert.equal(s.phase, 'roll');
  assert.equal(s.turn, 1);
});

test('skipping a whole turn with 5-6 players stops at the first special builder', () => {
  const s = setup(big());
  ok(s, -1, { t: 'skipTurn', seat: 0 });
  // the robber may have needed discards; otherwise seat 1 is up to special-build
  if (s.phase === 'discard') return;
  assert.equal(s.phase, 'special');
  assert.equal(s.special.seat, 1);
});

test('CPUs special-build what they are saving for, and pass otherwise', () => {
  const s = bigMain();
  ok(s, 0, { t: 'endTurn' });
  assert.deepEqual(CPU.next(s, 1), { t: 'passBuild' });
  assert.equal(CPU.next(s, 2), null);
  assert.equal(CPU.next(s, 0), null);
  give(s, 1, { grain: 2, ore: 3 });
  const a = CPU.next(s, 1);
  assert.equal(a.piece, 'city');
  ok(s, 1, a);
});

test('six CPUs play a whole game on the big island', () => {
  for (const seed of [3, 8]) {
    const s = big({ seed, layout: 'random', tokens: 'random' });
    let guard = 0;
    while (s.phase !== 'over' && guard++ < 40000) {
      const movers = Object.keys(s.owed).map(Number);
      if (!movers.length) movers.push(RULES.actor(s));
      let moved = false;
      for (const k of movers) {
        const a = CPU.next(s, k);
        if (!a) continue;
        ok(s, k, a);
        moved = true;
        break;
      }
      assert.ok(moved, `stuck in ${s.phase}`);
      for (const r of RULES.RES) assert.equal(s.bank[r] + s.seats.reduce((n, p) => n + p.hand[r], 0), 24);
    }
    assert.equal(s.phase, 'over', `seed ${seed}`);
  }
});
