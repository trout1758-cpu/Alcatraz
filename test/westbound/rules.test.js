'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, RULES, ok, no, give, play, main } = require('./helpers.js');
const G = BOARD.GRAPH;

test('the map: every city is on a corner of the board, the start cities are in the East, gold waits only in the West', () => {
  const sites = Object.entries(BOARD.SITES);
  assert.equal(sites.length, 40);
  assert.equal(new Set(sites.map(([, x]) => x.name)).size, 40);
  for (const [v] of sites) assert.ok(G.vertices[v]);
  const start = sites.filter(([, x]) => x.start), gold = sites.filter(([, x]) => x.gold);
  assert.ok(start.length >= 12);
  for (const [v] of start) for (const [w] of gold) if (BOARD.SITES[w].gold > 1) assert.ok(G.vertices[v].x > G.vertices[w].x);
});

test('no two red numbers start side by side', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const t = RULES.newGame({ seats: 4, seed }).board.tokens;
    const red = (h) => t[h] === 6 || t[h] === 8;
    for (const e of G.edges) {
      const [a, b] = e.v.map((v) => G.vertices[v].hexes), both = a.filter((h) => b.includes(h));
      if (both.length === 2) assert.ok(!(red(both[0]) && red(both[1])), `seed ${seed}`);
    }
  }
});

test('the start: 12 cities whoever is playing, 3 each with a rail and one train each', () => {
  for (const seats of [2, 3, 4]) {
    const s = play(RULES.newGame({ seats, seed: 5 }), (x) => x.phase !== 'setup');
    const c = Object.values(s.cities);
    assert.equal(c.length, 12);
    for (let k = 0; k < seats; k++) {
      assert.equal(c.filter((x) => x.seat === k).length, 3);
      assert.equal(Object.values(s.rails).filter((x) => x === k).length, 3);
      assert.deepEqual(RULES.unitsOf(s, k).map((u) => u.kind), ['train']);
    }
  }
});

test('building costs its cards, and nothing is built without them', () => {
  const s = main(), rail = RULES.spots(s, s.turn, 'rail')[0], me = s.turn;
  no(s, me, { t: 'build', piece: 'rail', at: rail }, /1 lumber/);
  give(s, me, { wood: 1, ore: 1 });
  ok(s, me, { t: 'build', piece: 'rail', at: rail });
  assert.equal(s.rails[rail], me);
  assert.equal(RULES.count(s.seats[me].hand), 0);
  give(s, me, { wood: 1, ore: 1 });
  no(s, me, { t: 'build', piece: 'rail', at: rail });
  const far = G.edges.findIndex((e, i) => s.rails[i] === undefined && !RULES.spots(s, me, 'rail').includes(i));
  no(s, me, { t: 'build', piece: 'rail', at: far });
});

test('a settler walks 3 corners on a grain and founds the city it stops at', () => {
  const s = main(), me = s.turn;
  give(s, me, { wood: 1, cattle: 1, grain: 5 });
  const from = Number(Object.keys(s.cities).find((v) => s.cities[v].seat === me));
  ok(s, me, { t: 'build', piece: 'settler', at: from });
  const u = RULES.unitsOf(s, me, 'settler')[0], ways = RULES.reach(s, me, u);
  for (const w of ways.values()) assert.equal(w.fuel, Math.ceil(w.steps / RULES.STRIDE));
  const site = RULES.targets(s, me, u).find((v) => BOARD.SITES[v]), ready = s.seats[me].ready, grain = s.seats[me].hand.grain;
  const events = ok(s, me, { t: 'move', unit: u.id, to: site });
  assert.equal(s.cities[site].seat, me);
  assert.equal(RULES.unitsOf(s, me, 'settler').length, 0);
  assert.equal(s.seats[me].hand.grain, grain - ways.get(site).fuel);
  assert.ok(events.some((e) => e.t === 'found'));
  const sent = s.seats[me].delivered;
  assert.equal(s.seats[me].ready + sent, ready + 1);
});

test('a train needs track and coal, pays the owner of the rails, and drops a good off', () => {
  const s = main(), me = s.turn, you = (me + 1) % 3, u = RULES.unitsOf(s, me, 'train')[0];
  // one of their rails right out of the station, a city of theirs at the far end
  s.rails = {}; s.cities = {};
  const v = G.vertices[u.at], to = v.adj[0];
  s.rails[v.edges[0]] = you; s.cities[to] = { seat: you, goods: 0 }; s.cities[u.at] = { seat: me, goods: 0 };
  s.seats[me].ready = 1;
  no(s, me, { t: 'move', unit: u.id, to });
  give(s, me, { coal: 1 });
  no(s, me, { t: 'move', unit: u.id, to }); // no gold for the fare
  give(s, me, { gold: 1 });
  const e = ok(s, me, { t: 'move', unit: u.id, to });
  assert.deepEqual(e[0].tolls, [you]);
  assert.equal(s.seats[you].hand.gold, 1);
  assert.equal(s.seats[me].hand.coal, 0);
  assert.equal(s.seats[me].delivered, 1);
  assert.equal(s.cities[to].goods, 1);
  assert.ok(e.some((x) => x.t === 'deliver'));
  assert.equal(RULES.unitsOf(s, me, 'train')[0].left, 2); // two more steps on that coal
});

test('a roll that pays nothing gives a gold, and gold is safe from a 7', () => {
  const s = main(), me = s.turn;
  give(s, me, { wood: 7, gold: 20 });
  assert.equal(RULES.count(s.seats[me].hand), 7);
  let tries = 0;
  while (tries++ < 200) {
    const c = JSON.parse(JSON.stringify(s));
    c.phase = 'roll'; c.rng = tries * 7919;
    const [e] = ok(c, me, { t: 'roll' });
    if (e.dice[0] + e.dice[1] === 7) { assert.equal(c.phase, 'outlaw'); continue; }
    for (const k of [0, 1, 2]) assert.ok(e.gains[k] && Object.keys(e.gains[k]).length);
  }
});

test('a marshal may be played before the roll; other cards wait, and none the turn it was bought', () => {
  const s = main(), me = s.turn;
  s.phase = 'roll';
  s.seats[me].devs = ['marshal', 'goldStrike'];
  s.seats[me].newDevs = ['telegram'];
  no(s, me, { t: 'play', card: 'goldStrike' }, /Roll/);
  no(s, me, { t: 'play', card: 'telegram' }, /turn you buy/);
  ok(s, me, { t: 'play', card: 'marshal' });
  assert.equal(s.phase, 'outlaw');
  ok(s, me, { t: 'moveOutlaw', hex: RULES.spots(s, me, 'outlaw')[0] });
  if (s.phase === 'steal') ok(s, me, { t: 'steal', victim: s.victims[0], pick: 0 });
  assert.equal(s.phase, 'roll');
});

test('an action nobody should send is refused and changes nothing', () => {
  const s = main(), was = JSON.stringify(s), me = s.turn;
  for (const a of [null, 5, {}, { t: 'toString' }, { t: 'win' }, { t: 'build', piece: 'constructor', at: 0 }, { t: 'move', unit: 'x', to: -1 }, { t: 'skipTurn', seat: me }, { t: 'bankTrade', give: '__proto__', get: 'ore' }, { t: 'offer', give: { wood: -1 }, get: { ore: 1 }, to: [1] }]) assert.ok(!RULES.apply(s, me, a).ok, JSON.stringify(a));
  assert.equal(JSON.stringify(s), was);
});
