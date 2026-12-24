'use strict';
// Our Traders & Barbarians variants: fishermen, rivers, caravans, raids and harbormaster,
// alone and stacked with each other, Seafarers and 5-6 players.
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, RULES, G, ok, setup, give, empty, rigDice } = require('./helpers.js');
const CPU = require('../../web/games/settlers/js/cpu.js');
const TABLE = require('../../web/games/settlers/js/table.js');

// (Cities & Knights and Friendly Robber are played with all of these in cities.test.js)
const IDS = RULES.EXPANSIONS.map((x) => x.id).filter((x) => !['cities', 'friendly'].includes(x));
const VARIANTS = ['fishermen', 'rivers', 'caravans', 'raids', 'harbormaster'];
const pick = (...ids) => Object.fromEntries(ids.map((x) => [x, true]));
const game = (ex, opts = {}) => RULES.newGame(Object.assign({ seats: 4, layout: 'beginner', tokens: 'spiral', seed: 1, expansions: ex }, opts));

// seat 0's turn after a roll, on an empty board: no hands, buildings or roads
function bare(ex, opts) {
  const s = setup(game(ex, opts));
  rigDice(s, 6);
  ok(s, 0, { t: 'roll' });
  for (let i = 0; i < s.seats.length; i++) { empty(s, i); Object.assign(s.seats[i], { fish: 0, coins: 0, trophies: 0 }); }
  s.buildings = {}; s.roads = {}; s.raids = {}; s.baron = null; s.boot = null; s.gold = {}; s.phase = 'main';
  return s;
}
const refuse = (s, seat, a) => { const r = RULES.apply(s, seat, a); assert.equal(r.ok, false, JSON.stringify(a)); return r.why; };
const house = (s, v, seat, kind = 'settlement') => { s.buildings[v] = { seat, kind }; };

test('without them ticked, a game is dealt exactly as before', () => {
  const a = game({}, { layout: 'random', tokens: 'random', seed: 9 });
  const b = game(pick('harbormaster', 'raids'), { layout: 'random', tokens: 'random', seed: 9 });
  assert.deepEqual(a.board, b.board);
  assert.deepEqual(a.deck, b.deck);
  assert.equal(a.board.rivers, undefined);
  assert.equal(a.win, 10);
});

test('points to win: one more for each expansion that hands out points', () => {
  assert.equal(RULES.winFor({}), 10);
  assert.equal(RULES.winFor(pick('fishermen', 'rivers')), 10);
  assert.equal(RULES.winFor(pick('caravans', 'raids', 'harbormaster')), 13);
  assert.equal(RULES.winFor(pick('explorers')), 17);
  assert.equal(RULES.winFor(pick(...IDS)), 22);
});

test('rivers and fishing grounds are laid sensibly on every board', () => {
  for (let seed = 1; seed <= 60; seed++) {
    for (const [ex, seats] of [[{}, 4], [pick('seafarers'), 4], [pick('fiveSix'), 6], [pick('fiveSix', 'seafarers'), 6]]) {
      const big = !!ex.fiveSix;
      const s = game(Object.assign(pick('fishermen', 'rivers', 'caravans'), ex), { seed, seats, layout: seed % 2 ? 'random' : 'beginner', tokens: 'random' });
      const g = BOARD.graph(s.board.size);
      const { rivers, grounds, terrain } = s.board;
      assert.equal(rivers.length, big ? 3 : 2, `seed ${seed}`);
      assert.equal(new Set(rivers.flatMap((r) => r.hexes)).size, big ? 11 : 7);
      const harbor = new Set(g.harborSpots.map((h) => h.edge));
      for (const r of rivers) {
        assert.equal(r.edges.length, r.hexes.length);
        r.hexes.forEach((h, i) => {
          assert.ok(g.home[h] && !['desert', 'lake'].includes(terrain[h]));
          assert.ok(g.hexes[h].edges.includes(r.edges[i]));
          if (i + 1 < r.hexes.length) assert.ok(g.hexes[r.hexes[i + 1]].edges.includes(r.edges[i]));
        });
        assert.ok(BOARD.homeGraph(s.board.size).edges[r.edges[r.edges.length - 1]].coastal);
        assert.ok(!harbor.has(r.edges[r.edges.length - 1]));
      }
      assert.ok(grounds.length >= (big ? 7 : 6), `seed ${seed}: ${grounds.length} grounds`);
      const mouths = new Set(rivers.map((r) => r.edges[r.edges.length - 1]));
      const corners = grounds.flatMap((x) => x.v);
      assert.equal(new Set(corners).size, corners.length, 'no corner is on two grounds');
      for (const x of grounds) {
        assert.equal(x.v.length, 3);
        assert.ok(x.edges.every((e) => !harbor.has(e) && !mouths.has(e) && BOARD.homeGraph(s.board.size).edges[e].coastal));
        assert.ok(g.edges[x.edges[0]].v.includes(x.v[1]) && g.edges[x.edges[1]].v.includes(x.v[1]));
      }
      assert.equal(terrain.filter((t) => t === 'lake').length, 1);
      assert.equal(terrain.filter((t) => t === 'desert').length, big ? 1 : 0);
      assert.equal(terrain[s.board.camp], 'lake');
      assert.equal(s.trails.length, 3);
    }
  }
});

// ---- fishermen ---------------------------------------------------------------------------
test('fish: a fishing ground pays its three corners, a city twice; the lake pays on 2, 3, 11 and 12', () => {
  const s = bare(pick('fishermen'));
  s.fishLeft = 0; // the boot is out of the way
  const x = s.board.grounds[0];
  house(s, x.v[0], 1); house(s, x.v[2], 2, 'city');
  s.phase = 'roll';
  rigDice(s, x.token);
  const r = ok(s, 0, { t: 'roll' });
  const fish = r.events[0].fish;
  assert.ok(fish[1] >= 1 && fish[1] <= 3);
  assert.ok(fish[2] >= 2 && fish[2] <= 6);
  assert.equal(s.seats[1].fish, fish[1]);

  const t = bare(pick('fishermen'));
  t.fishLeft = 0;
  const lake = t.board.terrain.indexOf('lake');
  house(t, G.hexes[lake].vertices[0], 1);
  t.phase = 'roll'; rigDice(t, 11);
  ok(t, 0, { t: 'roll' });
  assert.equal(t.seats[1].fish, 0, 'the robber sits on the lake');
  t.phase = 'roll'; t.board.robber = lake === 0 ? 1 : 0; rigDice(t, 11);
  ok(t, 0, { t: 'roll' });
  assert.ok(t.seats[1].fish > 0);
});

test('fish: what they buy, and what is refused', () => {
  const s = bare(pick('fishermen'));
  const me = () => s.seats[0]; // (every action hands back a fresh copy of the state)
  const lake = s.board.terrain.indexOf('lake');
  assert.match(refuse(s, 0, { t: 'fish', use: 'robber' }), /2 fish/);
  me().fish = 21;
  refuse(s, 1, { t: 'fish', use: 'dev' });
  refuse(s, 0, { t: 'fish', use: 'toString' });
  refuse(s, 0, { t: 'fish', use: 'robber' }); // already home
  s.board.robber = lake === 0 ? 1 : 0;
  ok(s, 0, { t: 'fish', use: 'robber' });
  assert.equal(s.board.robber, lake);
  assert.equal(me().fish, 19);
  refuse(s, 0, { t: 'fish', use: 'steal', victim: 1 }); // nobody has cards
  give(s, 1, { ore: 1 });
  refuse(s, 0, { t: 'fish', use: 'steal', victim: 0 });
  refuse(s, 0, { t: 'fish', use: 'steal', victim: 9 });
  ok(s, 0, { t: 'fish', use: 'steal', victim: 1 });
  assert.deepEqual([me().hand.ore, s.seats[1].hand.ore, me().fish], [1, 0, 16]);
  refuse(s, 0, { t: 'fish', use: 'bank', res: 'gold' });
  assert.equal(me().fish, 16);
  ok(s, 0, { t: 'fish', use: 'bank', res: 'wool' });
  assert.deepEqual([me().hand.wool, me().fish], [1, 12]);
  refuse(s, 0, { t: 'fish', use: 'road' }); // nowhere to build from
  house(s, 0, 0);
  ok(s, 0, { t: 'fish', use: 'road' });
  assert.equal(s.phase, 'roadBuilding');
  ok(s, 0, { t: 'build', piece: 'road', at: RULES.spots(s, 0, 'road')[0] });
  assert.equal(s.phase, 'main');
  assert.equal(me().fish, 7);
  const devs = me().newDevs.length;
  ok(s, 0, { t: 'fish', use: 'dev' });
  assert.equal(me().newDevs.length, devs + 1);
  assert.equal(me().fish, 0);
});

test('the old boot: turns up once, costs its holder a point, and passes to someone level or ahead', () => {
  const s = bare(pick('fishermen'));
  s.fishLeft = 1; // the next draw must be it
  house(s, s.board.grounds[0].v[0], 0);
  s.phase = 'roll'; rigDice(s, s.board.grounds[0].token);
  const r = ok(s, 0, { t: 'roll' });
  assert.equal(s.boot, 0);
  assert.ok(r.events.some((e) => e.t === 'boot' && e.to === 0 && e.from === null));
  s.phase = 'main'; s.gold = {};
  assert.equal(RULES.view(s, 0).win, 11);
  assert.equal(RULES.view(s, 1).win, 10);
  refuse(s, 0, { t: 'passBoot', to: 1 }); // seat 1 has no points
  s.seats[0].devs = Array(9).fill('victoryPoint'); // 10 points: not enough with the boot
  ok(s, 0, { t: 'endTurn' });
  assert.notEqual(s.phase, 'over');
  while (s.turn !== 0) { s.phase = 'main'; ok(s, s.turn, { t: 'endTurn' }); }
  s.phase = 'main';
  house(s, 30, 1);
  assert.deepEqual(RULES.view(s, 0).options.bootTo, [1]);
  ok(s, 0, { t: 'passBoot', to: 1 });
  assert.equal(s.boot, 1);
  assert.equal(s.phase, 'over', 'rid of the boot, 10 points win');
});

// ---- rivers --------------------------------------------------------------------------------
test('rivers: only a bridge crosses one; it is part of the road and pays 3 coins', () => {
  const s = bare(pick('rivers'));
  const e = s.board.rivers[0].edges[0];
  house(s, G.edges[e].v[0], 0);
  give(s, 0, { wood: 5, brick: 6 });
  assert.ok(!RULES.spots(s, 0, 'road').includes(e));
  assert.ok(RULES.spots(s, 0, 'bridge').includes(e));
  refuse(s, 0, { t: 'build', piece: 'road', at: e });
  ok(s, 0, { t: 'build', piece: 'bridge', at: e });
  assert.equal(s.roads[e], 0);
  assert.equal(s.bridges[e], 0);
  assert.deepEqual([s.seats[0].hand.wood, s.seats[0].hand.brick, s.seats[0].pieces.bridge, s.seats[0].pieces.road], [4, 4, 2, s.seats[1].pieces.road]);
  assert.equal(s.seats[0].coins, 3);
  assert.equal(s.baron, 0);
  assert.equal(RULES.roadLength(s, 0), 1);
  const next = RULES.spots(s, 0, 'road').find((x) => G.edges[x].v.includes(G.edges[e].v[1]));
  assert.ok(next !== undefined, 'the road carries on from the far side');
  // a plain game has no bridges
  const plain = setup(game({}));
  assert.equal(RULES.apply(plain, 0, { t: 'build', piece: 'bridge', at: 0 }).ok, false);
});

test('rivers: coins buy a card, twice a turn, and the richest holds a point', () => {
  const s = bare(pick('rivers'));
  s.seats[0].coins = 7; s.seats[1].coins = 4; s.baron = 0;
  assert.equal(RULES.score(s, 0), 1);
  refuse(s, 0, { t: 'coinTrade', get: 'fish' });
  ok(s, 0, { t: 'coinTrade', get: 'ore' });
  assert.equal(s.baron, 0);
  const r = ok(s, 0, { t: 'coinTrade', get: 'ore' });
  assert.equal(s.baron, 1);
  assert.ok(r.events.some((e) => e.t === 'baron' && e.seat === 1 && e.from === 0));
  assert.match(refuse(s, 0, { t: 'coinTrade', get: 'ore' }), /2 cards a turn/);
  assert.equal(s.seats[0].hand.ore, 2);
});

// ---- caravans -------------------------------------------------------------------------------
test('caravans: a new building sends a camel; two camels make a building worth more, roads beside them count double', () => {
  const s = bare(pick('caravans'));
  give(s, 0, { wood: 4, brick: 4, wool: 2, grain: 2 });
  const start = s.trails[0];
  const first = RULES.spots(s, 0, 'camel').find((e) => G.edges[e].v.includes(start));
  const mid = G.edges[first].v.find((v) => v !== start);
  s.roads[first] = 0;
  ok(s, 0, { t: 'build', piece: 'settlement', at: mid });
  assert.equal(s.phase, 'caravan');
  refuse(s, 0, { t: 'endTurn' });
  refuse(s, 1, { t: 'placeCamel', e: first });
  ok(s, 0, { t: 'placeCamel', e: first });
  assert.equal(s.phase, 'main');
  assert.deepEqual(s.camels, [first]);
  assert.equal(s.trails[0], mid);
  assert.equal(RULES.roadLength(s, 0), 2, 'a road beside a camel counts twice');
  assert.equal(RULES.score(s, 0), 1);
  s.phase = 'caravan';
  const second = RULES.spots(s, 0, 'camel').find((e) => G.edges[e].v.includes(mid));
  ok(s, 0, { t: 'placeCamel', e: second });
  assert.equal(RULES.score(s, 0), 2, 'between two camels');
});

test('caravans: trails never cross, loop or run round the camp', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = game(pick('caravans', 'seafarers'), { seed, layout: 'random' });
    const g = BOARD.graph('sea');
    for (let n = 0; n < 30; n++) {
      const spots = RULES.spots(s, 0, 'camel');
      if (!spots.length) break;
      s.phase = 'caravan'; s.turn = 0; s.setup.index = 99;
      ok(s, 0, { t: 'placeCamel', e: spots[(seed * 7 + n) % spots.length] });
      s.phase = 'main';
    }
    assert.ok(s.camels.length <= 22);
    const deg = {};
    for (const e of s.camels) for (const v of g.edges[e].v) deg[v] = (deg[v] || 0) + 1;
    assert.ok(Object.values(deg).every((d) => d <= 2));
    assert.ok(s.camels.every((e) => !g.hexes[s.board.camp].edges.includes(e)));
  }
});

// ---- raids -----------------------------------------------------------------------------------
test('raids: a 7 and each new building land a raider; two stop a tile paying', () => {
  const s = bare(pick('raids'));
  s.phase = 'roll'; rigDice(s, 7);
  const r = ok(s, 0, { t: 'roll' });
  const raid = r.events.find((e) => e.t === 'raid');
  assert.ok(BOARD.coastHexes('base').includes(raid.hex) && s.board.tokens[raid.hex]);
  assert.deepEqual(s.raids, { [raid.hex]: 1 });

  const t = bare(pick('raids'));
  const hex = BOARD.coastHexes('base').find((h) => ![0, 7].includes(t.board.tokens[h]) && h !== t.board.robber);
  const res = BOARD.RESOURCE_OF[t.board.terrain[hex]];
  house(t, G.hexes[hex].vertices[0], 1);
  for (const [n, paid] of [[1, 1], [2, 0]]) {
    empty(t, 1);
    t.raids = { [hex]: n }; t.phase = 'roll'; rigDice(t, t.board.tokens[hex]);
    ok(t, 0, { t: 'roll' });
    assert.ok(paid ? t.seats[1].hand[res] >= 1 : t.seats[1].hand[res] <= G.vertices[G.hexes[hex].vertices[0]].hexes.filter((h) => h !== hex && t.board.tokens[h] === t.board.tokens[hex]).length);
  }
});

test('raids: capture one beside your building for wool and ore; three are worth a point', () => {
  const s = bare(pick('raids'));
  const hex = BOARD.coastHexes('base').find((h) => s.board.tokens[h]);
  s.raids = { [hex]: 2 };
  give(s, 0, { wool: 3, ore: 3 });
  refuse(s, 0, { t: 'fight', hex });
  house(s, G.hexes[hex].vertices[0], 0);
  ok(s, 0, { t: 'fight', hex });
  assert.equal(s.raids[hex], 1);
  ok(s, 0, { t: 'fight', hex });
  assert.deepEqual(s.raids, {});
  assert.equal(RULES.score(s, 0), 1);
  s.raids = { [hex]: 1 };
  assert.equal(ok(s, 0, { t: 'fight', hex }).events[0].point, true);
  assert.equal(RULES.score(s, 0), 2);
  assert.equal(s.seats[0].hand.ore, 0);
});

// ---- harbormaster ------------------------------------------------------------------------------
test('harbormaster: 3 harbor points take it, a tie leaves it where it is', () => {
  const s = bare(pick('harbormaster'));
  const [a, b, c, d] = G.harborSpots.map((h) => h.vertices[0]);
  house(s, a, 0); house(s, b, 0);
  give(s, 0, { ore: 3, grain: 2 });
  const r = ok(s, 0, { t: 'build', piece: 'city', at: a });
  assert.ok(r.events.some((e) => e.t === 'harbormaster' && e.seat === 0));
  assert.equal(RULES.score(s, 0), 3 + 2);
  house(s, c, 1, 'city'); house(s, d, 1);
  give(s, 0, { ore: 3, grain: 2 });
  house(s, 0, 0); // somewhere to upgrade that is not a harbor
  const inland = G.vertices.find((v) => v.hexes.length === 3 && !s.buildings[v.id]).id;
  house(s, inland, 0);
  ok(s, 0, { t: 'build', piece: 'city', at: inland });
  assert.equal(s.harbormaster, 0, 'level: it stays');
});

// ---- stacked ------------------------------------------------------------------------------------
test('two players: CPUs finish every combination of expansions', () => {
  for (let mask = 0; mask < 1 << IDS.length; mask++) {
    const ex = pick(...IDS.filter((_, i) => mask & (1 << i)));
    const s = game(ex, { seats: 2, seed: mask + 1, layout: 'random', tokens: 'random' });
    for (let n = 0; s.phase !== 'over' && n < 8000; n++) {
      const k = RULES.acting(s).find((x) => CPU.next(s, x));
      assert.ok(k !== undefined, `${Object.keys(ex)}: nobody can move in ${s.phase}`);
      ok(s, k, CPU.next(s, k));
    }
    assert.equal(s.phase, 'over', `${Object.keys(ex)} never ended`);
  }
});

test('every combination of expansions: CPUs finish the game and no card is lost', () => {
  const seen = {};
  for (let mask = 0; mask < 1 << IDS.length; mask++) {
    const ex = pick(...IDS.filter((_, i) => mask & (1 << i)));
    const seats = ex.fiveSix ? 5 + (mask >> 3) % 2 : 3 + (mask >> 3) % 2;
    const name = Object.keys(ex).join('+') || 'none';
    const s = game(ex, { seats, seed: mask + 1, layout: mask % 3 ? 'random' : 'beginner', tokens: 'random' });
    const bank = ex.fiveSix ? 24 : 19;
    for (let n = 0; s.phase !== 'over' && n < 8000; n++) {
      const movers = RULES.acting(s);
      const k = movers.find((x) => CPU.next(s, x));
      assert.ok(k !== undefined, `${name}: nobody can move in ${s.phase}`);
      const a = CPU.next(s, k);
      const r = RULES.apply(s, k, a);
      assert.ok(r.ok, `${name}: ${JSON.stringify(a)} ${r.why}`);
      for (const e of r.events) seen[e.t] = (seen[e.t] || 0) + 1;
      for (const x of RULES.RES) assert.equal(s.bank[x] + s.seats.reduce((m, p) => m + p.hand[x], 0), bank, name);
      for (const p of s.seats) assert.ok(p.fish >= 0 && p.coins >= 0);
    }
    assert.equal(s.phase, 'over', `${name} never ended`);
    assert.ok(RULES.score(s, s.winner, { hidden: true }) >= RULES.winAt(s, s.winner), name);
  }
  for (const t of ['fish', 'boot', 'coins', 'coinTrade', 'baron', 'camel', 'raid', 'fight', 'harbormaster', 'discover', 'window']) assert.ok(seen[t] > 0, `never saw ${t}`);
});

test('everything on: skipped turns and players leaving at any moment never jam the game', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = game(pick(...IDS), { seats: 6, seed, layout: 'random', tokens: 'random' });
    const r = BOARD.rng(seed * 77);
    for (let n = 0; s.phase !== 'over' && n < 1500; n++) {
      // (in the building window between turns several people act, so nobody is "the" actor)
      const a = RULES.actor(s) === null ? s.special.open[0] : RULES.actor(s);
      assert.ok(!s.seats[a].removed, `seed ${seed}: waiting on someone who left, in ${s.phase}`);
      if (r.int(150) === 0 && s.seats.filter((p) => !p.removed).length > 2) {
        let k = r.int(2) ? a : r.int(6);
        while (s.seats[k].removed) k = (k + 1) % 6;
        ok(s, -1, { t: 'removeSeat', seat: k });
        continue;
      }
      if (r.int(12) === 0 && !Object.keys(s.owed).length && !Object.keys(s.gold).length) { ok(s, -1, { t: 'skipTurn', seat: a }); continue; }
      const k = RULES.acting(s).find((x) => CPU.next(s, x));
      assert.ok(k !== undefined, `seed ${seed}: stuck in ${s.phase}`);
      ok(s, k, CPU.next(s, k));
    }
  }
});

test('a game saved before these existed carries on', () => {
  const s = setup(game({}));
  s.expansions = { fiveSix: false, seafarers: false };
  for (const k of ['boot', 'fishLeft', 'bridges', 'baron', 'coinTrades', 'camels', 'trails', 'afterCaravan', 'raids', 'harbormaster']) delete s[k];
  for (const p of s.seats) { delete p.fish; delete p.coins; delete p.trophies; }
  for (let n = 0; n < 200 && s.phase !== 'over'; n++) {
    const k = Object.keys(s.owed).map(Number).concat([RULES.actor(s)]).find((x) => CPU.next(s, x));
    ok(s, k, CPU.next(s, k));
    RULES.view(s, 0); RULES.badges(s);
  }
  ok(s, -1, { t: 'removeSeat', seat: 1 });
});

test('the tablet: bridges, camels and raiders are tapped, then confirmed on the phone', () => {
  const sent = [];
  let clock = 0;
  const T = TABLE.create({ send: (pad, msg) => sent.push({ pad, msg }), emit() {}, now: () => clock, seed: 3 });
  for (let i = 1; i <= 3; i++) T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
  for (const id of VARIANTS) assert.equal(T.setExpansion(id, true), true);
  assert.equal(T.start(), true);
  while (T.state.phase === 'setup') {
    const p = T.pending;
    T.tap('vertex', p.spots[0]);
    T.tap('edge', T.pending.roadSpots[0]);
    T.message(p.seat + 1, { t: 'confirm' });
  }
  const s = T.state;
  rigDice(s, 7);
  T.message(1, { t: 'throw', power: 0.5, angle: 0 });
  assert.deepEqual(T.veil.raids, {}, 'the raider a 7 brings stays hidden while the dice tumble');
  assert.equal(Object.keys(s.raids).length, 1);
  clock += 5000; T.tick();
  s.phase = 'main'; s.owed = {}; s.victims = [];
  for (let k = 0; k < 3; k++) empty(s, k);
  s.buildings = {}; s.roads = {};
  const e = s.board.rivers[0].edges[0];
  const g = BOARD.graph('base');
  house(s, g.edges[e].v[0], 0);
  give(s, 0, { wood: 1, brick: 2 });
  T.message(1, { t: 'want', piece: 'bridge' });
  assert.equal(T.pending.kind, 'bridge');
  assert.equal(T.tap('edge', e), true);
  T.message(1, { t: 'confirm' });
  assert.equal(T.state.bridges[e], 0);
  // a city sends a camel, which must be placed
  give(s, 0, { ore: 3, grain: 2 });
  T.message(1, { t: 'want', piece: 'city' });
  T.tap('vertex', g.edges[e].v[0]);
  T.message(1, { t: 'confirm' });
  assert.equal(T.pending.kind, 'camel');
  T.tap('edge', T.pending.spots[0]);
  T.message(1, { t: 'confirm' });
  assert.equal(T.state.camels.length, 1);
  assert.equal(T.pending, null);
  // a raider beside the city
  const hex = g.vertices[g.edges[e].v[0]].hexes[0];
  T.state.raids = { [hex]: 1 };
  T.message(1, { t: 'want', piece: 'fight' });
  assert.equal(T.pending, null, 'no cards to fight with');
  give(T.state, 0, { wool: 1, ore: 1 });
  T.message(1, { t: 'want', piece: 'fight' });
  assert.equal(T.pending.kind, 'fight');
  T.tap('hex', hex);
  T.message(1, { t: 'confirm' });
  assert.equal(T.state.seats[0].trophies, 1);
  // coins and fish go straight through
  T.state.seats[0].coins = 4; T.state.seats[0].fish = 4;
  T.message(1, { t: 'act', a: { t: 'coinTrade', get: 'wood' } });
  T.message(1, { t: 'act', a: { t: 'fish', use: 'bank', res: 'wood' } });
  assert.equal(T.state.seats[0].hand.wood, 2);
});
