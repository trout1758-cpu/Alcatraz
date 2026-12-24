'use strict';
// Explorers: ports, caravels, and what lies under the fog.
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, RULES, ok, setup, give, empty, rigDice } = require('./helpers.js');
const CPU = require('../../web/games/settlers/js/cpu.js');
const TABLE = require('../../web/games/settlers/js/table.js');

const { EX, EXPLORERS } = RULES;
const game = (more = {}, opts = {}) => RULES.newGame(Object.assign({ seats: 3, layout: 'beginner', tokens: 'spiral', seed: 1, expansions: Object.assign({ explorers: true }, more) }, opts));
const refuse = (s, seat, a) => { const r = RULES.apply(s, seat, a); assert.equal(r.ok, false, JSON.stringify(a)); return r.why; };
const water = (s, h) => BOARD.isWater(s.board.terrain[h]);

// seat 0's turn, rolled, with one port on a west-facing corner and one empty caravel beside it
function bare(more, opts) {
  const s = setup(game(more, opts));
  rigDice(s, 6);
  ok(s, 0, { t: 'roll' });
  s.seats.forEach((p, i) => { empty(s, i); p.coins = 0; });
  Object.assign(s, { buildings: {}, roads: {}, ships: {}, gold: {}, phase: 'main', caravels: [], baron: null });
  const g = BOARD.graph(s.board.size);
  const v = g.vertices.filter((x) => x.hexes.some((h) => g.home[h]) && x.hexes.some((h) => water(s, h))).sort((a, b) => a.x - b.x)[0].id;
  const hex = g.vertices[v].hexes.find((h) => water(s, h));
  s.buildings[v] = { seat: 0, kind: 'port' };
  s.caravels = [{ seat: 0, hex, cargo: [], gone: 0 }];
  return { s, g, v, hex, c: () => s.caravels[0] };
}
// a fog tile beside the caravel's tile, found to be `kind`
function uncover(x, kind, token = 0) {
  const n = x.g.hexes[x.c().hex].neighbors.find((h) => x.s.board.terrain[h] === 'fog');
  x.s.fog.at[n] = kind;
  if (token) x.s.fog.tokens.push(token);
  const r = ok(x.s, 0, { t: 'sail', hex: x.c().hex, to: n });
  return { n, events: r.events };
}
const has = (events, t) => events.find((e) => e.t === t);

test('the boards: the home islands keep their ids, and the fog holds something for every tile', () => {
  for (const [size, home] of [['voyage', 'base'], ['bigvoyage', 'big']]) {
    const g = BOARD.graph(size), h = BOARD.graph(home), n = h.hexes.length;
    assert.deepEqual(g.hexes.slice(0, n).map((x) => x.vertices), h.hexes.map((x) => x.vertices));
    assert.ok(g.home.slice(0, n).every(Boolean) && !g.home.slice(n).some(Boolean));
    // nothing under fog touches the home island
    for (const x of g.hexes) if (g.fogAt[x.id]) assert.ok(!x.neighbors.some((k) => g.home[k]));
    const F = BOARD.VOYAGE_FOG[size];
    assert.equal(F.tokens.length, F.sides.flat().filter((t) => BOARD.numbered(t) || t === 'lair').length);
    const west = g.hexes.filter((x) => g.fogAt[x.id] && x.x < 0).length, east = g.hexes.filter((x) => g.fogAt[x.id] && x.x > 0).length;
    assert.equal(west, east);
    assert.ok(F.sides.every((x) => x.length <= west));
  }
});

test('a new game: no robber, no cities, no development cards, 17 points', () => {
  const s = game();
  assert.equal(s.board.size, 'voyage');
  assert.equal(s.board.robber, null);
  assert.equal(s.deck.length, 0);
  assert.equal(s.seats[0].pieces.city, 0);
  assert.equal(s.win, 17);
  assert.equal(game({ fiveSix: true }).board.size, 'bigvoyage');
  assert.equal(game({ seafarers: true }).board.size, 'voyage');
  assert.equal(game({ cities: true }).seats[0].pieces.city, 4);
});

test('the setup: a port on the coast with a caravel and a settler aboard, then a settlement', () => {
  const s = game();
  const g = BOARD.graph('voyage');
  assert.equal(RULES.setupPiece(s), 'port');
  assert.ok(RULES.spots(s, 0, 'settlement').every((v) => g.vertices[v].hexes.some((h) => water(s, h))));
  setup(s);
  for (let k = 0; k < 3; k++) {
    const mine = Object.values(s.buildings).filter((b) => b.seat === k).map((b) => b.kind).sort();
    assert.deepEqual(mine, ['port', 'settlement']);
    assert.equal(RULES.score(s, k), 3);
    const [c] = EX.fleet(s, k);
    assert.deepEqual(c.cargo, ['settler']);
    assert.ok(EX.quay(s, k, c.hex));
  }
  // with Cities & Knights the second is a city
  const both = setup(game({ cities: true }));
  assert.deepEqual(Object.values(both.buildings).filter((b) => b.seat === 0).map((b) => b.kind).sort(), ['city', 'port']);
});

test('caravels sail so far a turn, around land, and one wool brings the whole fleet more wind', () => {
  const x = bare(), { s, g } = x;
  for (const [h, at] of EX.reach(s, x.c())) { assert.ok(at.d <= 3); assert.ok(water(s, h) || s.board.terrain[h] === 'fog'); }
  const three = RULES.EX.targets(s, 0, x.hex).filter((h) => water(s, h) && EX.reach(s, x.c()).get(h).d === 3)[0];
  ok(s, 0, { t: 'sail', hex: x.hex, to: three });
  assert.equal(x.c().hex, three);
  assert.deepEqual(RULES.spots(s, 0, 'sail'), []);
  assert.match(refuse(s, 0, { t: 'wind' }), /wool/);
  give(s, 0, { wool: 2 });
  ok(s, 0, { t: 'wind' });
  assert.ok(Math.max(...[...EX.reach(s, x.c()).values()].map((r) => r.d)) === 2);
  refuse(s, 0, { t: 'wind' });
  ok(s, 0, { t: 'endTurn' });
  assert.equal(x.c().gone, 0);
  assert.equal(s.wind, false);
  assert.ok(g.hexes.length);
});

test('sailing into the fog turns the tile over: onto water, or stopping beside land', () => {
  let x = bare();
  const sea = uncover(x, 'sea');
  assert.equal(x.c().hex, sea.n);
  assert.equal(RULES.spots(x.s, 0, 'sail').length, 0, 'its turn ends there');
  x = bare();
  const from = x.c().hex, wood = x.s.seats[0].hand.wood, land = uncover(x, 'forest', 8);
  assert.equal(x.c().hex, from);
  assert.equal(x.s.board.tokens[land.n], 8);
  assert.equal(x.s.seats[0].hand.wood, wood + 1, 'its finder gets a card');
  x = bare();
  uncover(x, 'gold', 5);
  assert.equal(x.s.phase, 'gold');
  ok(x.s, 0, { t: 'pickGold', cards: { ore: 1 } });
  assert.equal(x.s.phase, 'main');
});

test('settlers: bought beside a port, two places in the hold, ashore as a settlement', () => {
  const x = bare(), { s, g } = x;
  give(s, 0, { wood: 1, brick: 1, wool: 2, grain: 1, ore: 1 });
  s.seats[0].pieces.settler = 2;
  ok(s, 0, { t: 'build', piece: 'settler', at: x.hex });
  assert.deepEqual(x.c().cargo, ['settler']);
  refuse(s, 0, { t: 'build', piece: 'crew', at: x.hex });
  const land = uncover(x, 'fields', 9);
  const v = RULES.spots(s, 0, 'found').find((q) => g.vertices[q].hexes.includes(land.n));
  ok(s, 0, { t: 'found', v });
  assert.equal(s.buildings[v].kind, 'settlement');
  assert.deepEqual(x.c().cargo, []);
  assert.equal(s.seats[0].pieces.settler, 2);
  // which can grow into a port
  give(s, 0, { grain: 2, ore: 2 });
  ok(s, 0, { t: 'build', piece: 'port', at: v });
  assert.equal(RULES.score(s, 0), 4);
  assert.equal(EX.quay(s, 0, x.hex), true);
});

test('a port earns one card, like a settlement', () => {
  const x = bare(), { s, g } = x;
  const h = g.vertices[x.v].hexes.find((q) => s.board.tokens[q]), res = BOARD.RESOURCE_OF[s.board.terrain[h]];
  s.phase = 'roll';
  const at = s.board.tokens[h];
  g.hexes.forEach((q) => { if (q.id !== h && s.board.tokens[q.id] === at) s.board.tokens[q.id] = 0; });
  rigDice(s, at);
  const r = ok(s, 0, { t: 'roll' });
  assert.equal(s.seats[0].hand[res], 1);
  // whoever it paid nothing gets a coin, and only them
  assert.deepEqual(has(r.events, 'dice').coins, { 1: 1, 2: 1 });
  assert.deepEqual(s.seats.map((p) => p.coins), [0, 1, 1]);
});

test('coins buy cards, without Rivers', () => {
  const { s } = bare();
  s.seats[0].coins = 5;
  ok(s, 0, { t: 'coinTrade', get: 'ore' });
  ok(s, 0, { t: 'coinTrade', get: 'ore' });
  refuse(s, 0, { t: 'coinTrade', get: 'ore' });
  assert.equal(s.seats[0].coins, 1);
  assert.equal(s.baron, null);
});

test('fish: a new shoal has a catch, brought home for a point; its number brings another', () => {
  const x = bare(), { s } = x;
  const { n, events } = uncover(x, 'shoal', 4);
  assert.equal(x.c().hex, n);
  assert.ok(has(events, 'haul'));
  assert.deepEqual(x.c().cargo, ['haul']);
  assert.equal(s.shoals[n], false);
  s.phase = 'roll';
  rigDice(s, 4);
  ok(s, 0, { t: 'roll' });
  assert.deepEqual(x.c().cargo, ['haul', 'haul'], 'a caravel waiting there takes it');
  x.c().gone = 0;
  s.phase = 'main';
  const r = ok(s, 0, { t: 'sail', hex: n, to: x.hex });
  assert.equal(r.events.filter((e) => e.t === 'deliver').length, 2);
  assert.deepEqual(x.c().cargo, []);
  assert.equal(RULES.score(s, 0), 4);
});

test('spice villages: a crew stays, a sack comes home for 2 points, and the fleet is faster', () => {
  const x = bare(), { s } = x;
  x.c().cargo = ['crew', 'crew'];
  s.seats[0].pieces.crew -= 2;
  // (the caravel lies beside its port, so the sack is delivered at once)
  const { n } = uncover(x, 'spice');
  assert.equal(EX.speed(s, 0), 3);
  const r = ok(s, 0, { t: 'ashore', hex: n });
  assert.equal(has(r.events, 'deliver').what, 'spice');
  assert.equal(EX.speed(s, 0), 4);
  assert.equal(EX.speed(s, 1), 3);
  assert.equal(RULES.score(s, 0), 4);
  assert.match(refuse(s, 0, { t: 'ashore', hex: n }), /can't land/, 'once each');
});

test('pirate lairs: the third crew takes one; the most crews get the most', () => {
  const x = bare(), { s } = x;
  x.c().cargo = ['crew', 'crew'];
  const { n } = uncover(x, 'lair');
  s.lairs[n] = { 1: 1 };
  s.seats[1].pieces.crew = 5;
  s.seats[0].pieces.crew = 4;
  ok(s, 0, { t: 'ashore', hex: n });
  assert.equal(s.board.terrain[n], 'lair');
  const r = ok(s, 0, { t: 'ashore', hex: n });
  assert.deepEqual(has(r.events, 'capture').points, { 0: 2, 1: 1 });
  assert.equal(s.board.terrain[n], 'gold');
  assert.ok(s.board.tokens[n] > 0);
  assert.deepEqual(s.seats.map((p) => p.coins), [4, 2, 0]);
  assert.deepEqual(s.seats.map((p) => p.pieces.crew), [6, 6, 6]);
  // one each: the last to land breaks the tie
  const y = bare();
  y.c().cargo = ['crew'];
  const l = uncover(y, 'lair').n;
  y.s.lairs[l] = { 1: 1, 2: 1 };
  assert.equal(has(ok(y.s, 0, { t: 'ashore', hex: l }).events, 'capture').seat, 0);
});

test('a 7 moves your own pirate: he robs caravels and ports, takes a toll, and a crew drives him off', () => {
  const x = bare(), { s, g } = x;
  s.turn = 1; s.phase = 'robber'; s.afterRobber = 'main';
  give(s, 0, { wood: 3 });
  assert.ok(RULES.robberSpots(s).every((h) => water(s, h)));
  ok(s, 1, { t: 'moveRobber', hex: x.hex });
  assert.deepEqual(s.victims, [0]);
  ok(s, 1, { t: 'steal', victim: 0, pick: 0 });
  assert.equal(s.seats[1].hand.wood, 1);
  assert.deepEqual(s.pirates, { 1: x.hex });
  s.turn = 0;
  assert.ok(!RULES.spots(s, 0, 'caravel').includes(x.hex));
  // he lies across the way
  const by = g.hexes[x.hex].neighbors.find((h) => water(s, h));
  s.pirates = { 1: by };
  s.seats[0].coins = 0;
  assert.ok(!EX.reach(s, x.c()).has(by));
  s.seats[0].coins = 1;
  assert.equal(EX.reach(s, x.c()).get(by).toll, 1);
  // his owner sails past for nothing, and nobody else's pirate may share the tile
  s.pirates = { 0: by };
  assert.equal(EX.reach(s, x.c()).get(by).toll, 0);
  s.phase = 'robber';
  assert.ok(!RULES.robberSpots(s).includes(by));
  s.phase = 'main';
  s.pirates = { 1: by };
  const paid = JSON.parse(JSON.stringify(s)), was = paid.seats[1].coins;
  assert.deepEqual(has(ok(paid, 0, { t: 'sail', hex: x.hex, to: by }).events, 'toll'), { t: 'toll', seat: 0, to: 1, hex: by, n: 1 });
  assert.equal(paid.seats[0].coins, 0);
  assert.equal(paid.seats[1].coins, was + 1);
  s.seats[0].coins = 0;
  x.c().cargo = ['crew'];
  s.seats[0].pieces.crew = 5;
  ok(s, 0, { t: 'ashore', hex: by });
  assert.deepEqual(s.pirates, {});
  assert.equal(s.seats[0].coins, 2);
  assert.equal(s.seats[0].pieces.crew, 6);
});

test('missions: the first to bring home enough leads, until someone has more', () => {
  const x = bare(), { s } = x, L = EXPLORERS.LEADS;
  s.seats[0].catches = L.fish.min - 1;
  s.leads.fish = null;
  x.c().cargo = ['haul'];
  const before = RULES.score(s, 0);
  assert.deepEqual(EX.dockAll(s, 0).filter((e) => e.t === 'lead'), [{ t: 'lead', mission: 'fish', seat: 0, from: null }]);
  assert.equal(RULES.score(s, 0), before + 1 + EXPLORERS.LEAD);
  // a tie changes nothing; one more does
  s.seats[1].catches = L.fish.min;
  x.c().cargo = ['spice'];
  EX.dockAll(s, 0);
  assert.equal(s.leads.fish, 0);
  s.seats[1].catches++;
  x.c().cargo = ['spice'];
  EX.dockAll(s, 0);
  assert.equal(s.leads.fish, 1);
  assert.equal(s.leads.spice, 0);
  assert.deepEqual(RULES.view(s, 0).explorers.leads, ['spice']);
  assert.deepEqual(RULES.view(s, 0).explorers.led, ['fish']);
});

test('someone leaving takes their caravels and crews along', () => {
  const x = bare(), { s } = x;
  x.c().cargo = ['crew'];
  const { n } = uncover(x, 'lair');
  ok(s, 0, { t: 'ashore', hex: n });
  ok(s, -1, { t: 'removeSeat', seat: 0 });
  assert.deepEqual(s.lairs[n], {});
  assert.deepEqual(s.caravels, []);
});

test('the phone hears what its caravels carry, and why something is off', () => {
  const x = bare(), { s } = x;
  let v = RULES.view(s, 0);
  assert.deepEqual(v.explorers.ships, [{ cargo: [], left: 3, quay: true }]);
  assert.match(v.explorers.why.found, /no settler/);
  assert.match(v.options.buildWhy.crew, /You need/);
  assert.equal(v.explorers.why.sail, '');
  v = RULES.view(s, 1);
  assert.match(v.explorers.why.sail, /not your turn/);
  assert.ok(!JSON.stringify(v).includes('"fog"'), 'what the fog hides stays on the tablet');
  assert.equal(RULES.view(setup(RULES.newGame({ seats: 3, seed: 1, layout: 'beginner', tokens: 'spiral' })), 0).explorers, null);
});

test('the tablet: tap a caravel, then where it sails to; settlers and crews go ashore with a tap', () => {
  let clock = 0;
  const T = TABLE.create({ send() {}, emit() {}, now: () => clock, seed: 3, first: () => 0 });
  for (let i = 1; i <= 2; i++) T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
  T.setExpansion('explorers', true);
  assert.equal(T.goal(), 17);
  T.start();
  assert.equal(T.setupPiece(), 'port');
  while (T.state.phase === 'setup') {
    const p = T.pending;
    T.tap('vertex', p.spots[0]);
    T.tap('edge', T.pending.roadSpots[0]);
    T.message(p.seat + 1, { t: 'confirm' });
  }
  T.state.phase = 'main';
  T.message(1, { t: 'want', piece: 'sail' });
  assert.equal(T.pending.kind, 'sail');
  const from = EX.fleet(T.state, 0)[0].hex;
  assert.equal(T.tap('hex', from), true);
  const to = T.pending.roadSpots.find((h) => T.state.board.terrain[h] === 'sea');
  assert.equal(T.tap('hex', to), true);
  T.message(1, { t: 'confirm' });
  assert.equal(EX.fleet(T.state, 0)[0].hex, to);
  assert.equal(T.pending, null);
  // the settler lands on a free corner of the home island
  const v = RULES.spots(T.state, 0, 'found')[0];
  T.message(1, { t: 'want', piece: 'found' });
  if (v !== undefined) {
    T.tap('vertex', v);
    T.message(1, { t: 'confirm' });
    assert.equal(T.state.buildings[v].kind, 'settlement');
  } else assert.equal(T.pending, null);
  give(T.state, 0, { wool: 1 });
  T.message(1, { t: 'act', a: { t: 'wind' } });
  assert.equal(T.state.wind, true);
});

test('CPUs use everything: they explore, settle, raid, fish and trade in spices', () => {
  const seen = {};
  for (let seed = 1; seed <= 12; seed++) {
    const s = game({}, { seats: 2 + (seed % 3), seed, layout: 'random', tokens: 'random' });
    const bank = RULES.RES.map((r) => s.bank[r]);
    for (let n = 0; s.phase !== 'over' && n < 8000; n++) {
      const k = RULES.acting(s).find((x) => CPU.next(s, x));
      for (const e of ok(s, k, CPU.next(s, k)).events) seen[e.t] = (seen[e.t] || 0) + 1;
      assert.deepEqual(RULES.RES.map((r) => s.bank[r] + s.seats.reduce((m, p) => m + p.hand[r], 0)), bank);
      for (const p of s.seats) for (const kind of Object.keys(EXPLORERS.PIECES)) assert.ok(p.pieces[kind] >= 0);
      for (const c of s.caravels) assert.ok(water(s, c.hex) && EXPLORERS.room(c) >= 0);
    }
    assert.equal(s.phase, 'over', `seed ${seed} never ended`);
  }
  for (const t of ['discover', 'sail', 'haul', 'deliver', 'befriend', 'raidLair', 'capture', 'driveOff', 'pirate', 'coinTrade', 'shoal', 'toll', 'lead']) assert.ok(seen[t] > 0, `never saw ${t}`);
});
