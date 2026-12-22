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

// a corner where seat k could put a settlement, after laying roads out to one (test
// arrangement: the roads are put down directly, as it isn't seat k's turn)
function settleSpot(s, k) {
  const lay = (e) => { s.roads[e] = k; s.seats[k].pieces.road--; };
  const lift = (e) => { delete s.roads[e]; s.seats[k].pieces.road++; };
  for (const e of RULES.spots(s, k, 'road')) {
    lay(e);
    if (RULES.spots(s, k, 'settlement').length) break;
    const f = RULES.spots(s, k, 'road').find((x) => { lay(x); const okay = RULES.spots(s, k, 'settlement').length > 0; if (!okay) lift(x); return okay; });
    if (f !== undefined) break;
    lift(e);
  }
  return RULES.spots(s, k, 'settlement')[0];
}

test('after a turn the window opens only for those who can build, all at once', () => {
  const s = bigMain();
  give(s, 2, { grain: 2, ore: 3 });          // a city
  give(s, 4, { wool: 1, grain: 1, ore: 1 }); // a card
  give(s, 5, { wood: 1, brick: 1 });         // only a road: not in the window
  const r = ok(s, 0, { t: 'endTurn' });
  assert.equal(s.phase, 'special');
  assert.deepEqual(r.events, [{ t: 'window', seats: [2, 4] }]);
  assert.equal(RULES.actor(s), null);
  assert.deepEqual(RULES.acting(s), [2, 4]);
  assert.equal(RULES.view(s, 2).mine, true);
  assert.deepEqual(RULES.view(s, 2).window, [2, 4]);
  assert.equal(RULES.view(s, 5).mine, false);
  assert.equal(RULES.view(s, 0).mine, false);
  // either may go first
  ok(s, 4, { t: 'buyDev' });
  assert.deepEqual(s.special.open, [2]);     // seat 4 can't build anything more
  ok(s, 2, { t: 'build', piece: 'city', at: RULES.spots(s, 2, 'city')[0] });
  assert.equal(s.phase, 'roll');             // nobody left: the next turn
  assert.equal(s.turn, 1);
  assert.equal(s.seats[4].devs.length, 1);   // playable from seat 4's own turn
});

test('nobody able to build: no window, straight on to the next turn', () => {
  const s = bigMain();
  give(s, 3, { wood: 1, brick: 1 });
  const r = ok(s, 0, { t: 'endTurn' });
  assert.deepEqual(r.events, [{ t: 'turn', seat: 1 }]);
  assert.equal(s.phase, 'roll');
});

test('in the window: settlements, cities and cards, but no roads, trades, cards played or the player whose turn ended', () => {
  const s = bigMain();
  const corner = settleSpot(s, 1);
  empty(s, 1);
  give(s, 1, { wood: 2, brick: 2, wool: 2, grain: 2, ore: 1 });
  give(s, 0, { wood: 1, brick: 1, wool: 1, grain: 1 });
  ok(s, 0, { t: 'endTurn' });
  assert.ok(s.special.open.includes(1));
  assert.ok(!s.special.open.includes(0));
  const v = RULES.view(s, 1);
  assert.equal(v.options.buildable.road, false);
  assert.match(v.options.buildWhy.road, /own turn/);
  assert.equal(v.options.buildable.settlement, true);
  assert.equal(v.options.trade, false);
  assert.equal(v.options.endTurn, false);
  assert.equal(v.options.passBuild, true);
  assert.deepEqual(v.options.playable, []);
  assert.match(RULES.apply(s, 1, { t: 'build', piece: 'road', at: RULES.spots(s, 1, 'road')[0] }).why, /own turn/);
  assert.equal(RULES.apply(s, 1, { t: 'bankTrade', give: 'wood', get: 'ore' }).ok, false);
  assert.equal(RULES.apply(s, 0, { t: 'build', piece: 'settlement', at: corner }).ok, false);
  ok(s, 1, { t: 'build', piece: 'settlement', at: corner });
  ok(s, 1, { t: 'buyDev' });
  // nothing more seat 1 can build, and nobody else was in the window: next turn
  assert.equal(s.phase, 'roll');
  assert.ok(s.seats[1].devs.length >= 1);
});

test('Done, and the clock running out, end the window', () => {
  const s = bigMain();
  give(s, 2, { grain: 2, ore: 3 });
  give(s, 3, { grain: 2, ore: 3 });
  ok(s, 0, { t: 'endTurn' });
  ok(s, 2, { t: 'passBuild' });
  assert.deepEqual(s.special.open, [3]);
  assert.equal(RULES.apply(s, 2, { t: 'passBuild' }).ok, false);
  assert.equal(RULES.apply(s, 3, { t: 'closeWindow' }).ok, false); // only the tablet
  ok(s, -1, { t: 'closeWindow' });
  assert.equal(s.phase, 'roll');
  assert.equal(s.turn, 1);
  assert.equal(RULES.apply(s, -1, { t: 'closeWindow' }).ok, false);
});

test('a window build that reaches 10 points waits for its own turn to win', () => {
  const s = bigMain();
  // seat 2 is one point short (2 settlements + 7 hidden points); a city makes 10
  const p = s.seats[2];
  p.newDevs = [];
  p.devs = Array(7).fill('victoryPoint').concat(p.devs);
  for (let i = 0; i < 7; i++) s.deck.pop();
  give(s, 2, { grain: 4, ore: 6 });
  ok(s, 0, { t: 'endTurn' });
  ok(s, 2, { t: 'build', piece: 'city', at: RULES.spots(s, 2, 'city')[0] });
  assert.equal(RULES.score(s, 2, { hidden: true }), 10);
  assert.equal(s.phase, 'special');
  assert.equal(s.winner, null);
  ok(s, -1, { t: 'closeWindow' });
  // seat 1 plays its turn; seat 2 wins the moment its own turn comes round
  rigDice(s, 2);
  ok(s, 1, { t: 'roll' });
  empty(s, 1);
  ok(s, 1, { t: 'endTurn' });
  if (s.phase === 'special') ok(s, -1, { t: 'closeWindow' });
  assert.equal(s.turn, 2);
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 2);
});

test('removing or skipping someone in the window takes them out of it', () => {
  const s = bigMain();
  for (const k of [2, 3, 4]) give(s, k, { grain: 2, ore: 3 });
  ok(s, 0, { t: 'endTurn' });
  ok(s, -1, { t: 'removeSeat', seat: 3 });
  assert.deepEqual(s.special.open, [2, 4]);
  ok(s, -1, { t: 'skipTurn', seat: 2 });
  assert.deepEqual(s.special.open, [4]);
  ok(s, -1, { t: 'removeSeat', seat: 4 });
  assert.equal(s.phase, 'roll');
  assert.equal(s.turn, 1);
});

test('CPUs build in the window what they can, and pass otherwise', () => {
  const s = bigMain();
  give(s, 1, { grain: 2, ore: 3 });
  give(s, 2, { wool: 1, grain: 1, ore: 1 });
  ok(s, 0, { t: 'endTurn' });
  assert.equal(CPU.next(s, 0), null);
  assert.equal(CPU.next(s, 3), null);
  const a = CPU.next(s, 1);
  assert.equal(a.piece, 'city');
  ok(s, 1, a);
  assert.ok(['buyDev', 'passBuild'].includes(CPU.next(s, 2).t));
});

test('six CPUs play a whole game on the big island', () => {
  for (const seed of [3, 8]) {
    const s = big({ seed, layout: 'random', tokens: 'random' });
    let guard = 0;
    while (s.phase !== 'over' && guard++ < 40000) {
      const movers = RULES.acting(s);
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
