'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, RULES, ok, no, give, play, main } = require('./helpers.js');
const G = BOARD.GRAPH;

test('the map: the original board’s tiles, numbers, cities and train tracks', () => {
  const sites = Object.entries(BOARD.SITES), tally = (xs) => xs.reduce((n, x) => Object.assign(n, { [x]: (n[x] || 0) + 1 }), {});
  assert.deepEqual(tally(BOARD.KINDS), { forest: 13, pasture: 17, mountains: 10, fields: 16, hills: 9, desert: 4 });
  assert.equal(sites.length, 45);
  assert.equal(new Set(sites.map(([, x]) => x.name)).size, 45);
  assert.equal(sites.filter(([, x]) => x.start).length, 21);
  for (const [v] of sites) for (const w of G.vertices[v].adj) assert.ok(!BOARD.SITES[w], `${BOARD.SITES[v].name} is next to another city`);
  assert.equal(BOARD.LOOSE.length, 12);
  assert.equal(BOARD.WEST.length, 14);
  assert.equal(new Set(BOARD.TRACKS).size, 21);
  for (const e of BOARD.TRACKS) assert.ok(G.edges[e]);
  // the tokens leave from the easternmost column first, and from the north of it
  assert.equal(BOARD.nextToken(BOARD.layout(null, true).tokens), BOARD.LOOSE[11]);
});

test('the suggested start: pieces, cards and numbers where the rulebook puts them', () => {
  for (const seats of [2, 3, 4]) {
    const s = RULES.newGame({ seats, seed: 5, first: true }), c = Object.values(s.cities);
    assert.equal(s.phase, 'roll');
    assert.equal(c.length, 12);
    assert.equal(c.filter((x) => x.seat === null).length, 12 - 3 * seats);
    s.seats.forEach((p, k) => {
      const u = RULES.unitsOf(s, k), rail = Object.keys(s.rails).filter((e) => s.rails[e] === k);
      assert.equal(c.filter((x) => x.seat === k).length, 3);
      assert.equal(RULES.count(p.hand), 3);
      assert.equal(rail.length, 1);
      assert.ok(u.length === 1 && G.edges[rail[0]].v.includes(u[0].at));
    });
    play(s, (x) => x.turnNo > 12);
  }
});

test('no two red numbers start side by side, and 12 numbers can move', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const t = RULES.newGame({ seats: 4, seed }).board.tokens;
    assert.deepEqual(BOARD.LOOSE.map((h) => t[h]).sort((a, b) => a - b), [9, 9, 9, 9, 10, 10, 10, 10, 11, 11, 11, 11]);
    const red = (h) => t[h] === 6 || t[h] === 8;
    for (const e of G.edges) {
      const [a, b] = e.v.map((v) => G.vertices[v].hexes), both = a.filter((h) => b.includes(h));
      if (both.length === 2) assert.ok(!(red(both[0]) && red(both[1])), `seed ${seed}`);
    }
  }
});

test('the start: 12 cities whoever is playing, 3 each, one rail and one train', () => {
  for (const seats of [2, 3, 4]) {
    const s = play(RULES.newGame({ seats, seed: 5 }), (x) => x.phase !== 'setup');
    const c = Object.values(s.cities);
    assert.equal(c.length, 12);
    for (let k = 0; k < seats; k++) {
      assert.equal(c.filter((x) => x.seat === k).length, 3);
      assert.equal(Object.values(s.rails).filter((x) => x === k).length, 1);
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
  const site = RULES.targets(s, me, u).find((v) => BOARD.SITES[v] && !s.cities[v]), ready = s.seats[me].ready, grain = s.seats[me].hand.grain;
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

test('a card may be played before the roll, one a turn, and not the turn it was bought', () => {
  const s = main(), me = s.turn;
  s.phase = 'roll';
  s.seats[me].devs = ['cavalry', 'mineralRights'];
  s.seats[me].newDevs = ['nativeSupport'];
  no(s, me, { t: 'play', card: 'nativeSupport' }, /turn you buy/);
  ok(s, me, { t: 'play', card: 'cavalry' });
  assert.equal(s.phase, 'outlaw');
  ok(s, me, { t: 'moveOutlaw', hex: RULES.spots(s, me, 'outlaw')[0] });
  if (s.phase === 'steal') ok(s, me, { t: 'steal', victim: s.victims[0], pick: 0 });
  assert.equal(s.phase, 'roll');
  no(s, me, { t: 'play', card: 'mineralRights' }, /one card/i);
});

test('after a turn everyone else may build in order, but not trade, move or play cards', () => {
  const s = main(), me = s.turn, [a, b] = [(me + 1) % 3, (me + 2) % 3];
  give(s, a, { wood: 1, ore: 1, coal: 1 });
  give(s, b, { cattle: 1, coal: 1 });
  s.seats[a].devs = ['mineralRights'];
  ok(s, me, { t: 'endTurn' });
  assert.equal(RULES.actor(s), a);
  no(s, b, { t: 'buyDev' });
  no(s, a, { t: 'play', card: 'mineralRights' });
  no(s, a, { t: 'bankTrade', give: 'wood', get: 'ore' });
  no(s, a, { t: 'move', unit: RULES.unitsOf(s, a, 'train')[0].id, to: 0 });
  ok(s, a, { t: 'build', piece: 'rail', at: RULES.spots(s, a, 'rail')[0] });
  assert.equal(RULES.actor(s), b); // nothing left to pay with: on to the next
  ok(s, b, { t: 'buyDev' });
  assert.equal(s.phase, 'roll');
  assert.equal(s.turn, a);
  assert.equal(s.seats[b].devs.length, 1); // to be played on their own turn
});

test('each train pays for the rails it uses, and a city takes one good', () => {
  const s = main(), me = s.turn, you = (me + 1) % 3, u = RULES.unitsOf(s, me, 'train')[0], v = G.vertices[u.at], to = v.adj[0];
  s.units.push({ id: 900, seat: me, kind: 'train', at: u.at, left: 0 });
  s.rails = { [v.edges[0]]: you };
  s.cities = { [to]: { seat: you, goods: 1 } };
  s.seats[me].ready = 1;
  give(s, me, { coal: 2, gold: 5 });
  ok(s, me, { t: 'move', unit: u.id, to });
  ok(s, me, { t: 'move', unit: 900, to });
  assert.equal(s.seats[you].hand.gold, 2);
  assert.equal(s.seats[me].delivered, 0);
});

test('Right of Way moves one train 5 corners with no coal and no gold; Scout is steps or gold; Cavalry brings 2 gold', () => {
  const s = main(), me = s.turn, you = (me + 1) % 3, u = RULES.unitsOf(s, me, 'train')[0], v = G.vertices[u.at];
  s.rails = { [v.edges[0]]: you };
  s.seats[me].devs = ['rightOfWay', 'scout', 'cavalry'];
  ok(s, me, { t: 'play', card: 'rightOfWay', unit: u.id });
  const way = RULES.reach(s, me, RULES.unitsOf(s, me, 'train')[0]).get(v.adj[0]);
  assert.deepEqual([way.fuel, way.gold], [0, 0]);
  ok(s, me, { t: 'move', unit: u.id, to: v.adj[0] });
  assert.equal(RULES.unitsOf(s, me, 'train')[0].free, 4);
  s.devPlayed = false;
  no(s, me, { t: 'play', card: 'scout' }, /settler/);
  ok(s, me, { t: 'play', card: 'scout', gold: true });
  assert.equal(s.seats[me].hand.gold, 3);
  s.devPlayed = false;
  ok(s, me, { t: 'play', card: 'cavalry' });
  assert.equal(s.seats[me].hand.gold, 5);
  assert.equal(s.phase, 'outlaw');
});

test('Cattle Drive trades 1 cattle for 5 gold, Mineral Rights gives any 2, Native Support names the roll', () => {
  const s = main(), me = s.turn;
  s.seats[me].devs = ['cattleDrive', 'mineralRights', 'nativeSupport'];
  no(s, me, { t: 'play', card: 'cattleDrive' }, /cattle/);
  give(s, me, { cattle: 1 });
  ok(s, me, { t: 'play', card: 'cattleDrive' });
  assert.deepEqual([s.seats[me].hand.cattle, s.seats[me].hand.gold], [0, 5]);
  s.devPlayed = false;
  ok(s, me, { t: 'play', card: 'mineralRights', res: 'ore', res2: 'ore' });
  assert.equal(s.seats[me].hand.ore, 2);
  s.devPlayed = false;
  no(s, me, { t: 'play', card: 'nativeSupport', sum: 8 }, /instead of rolling/);
  s.phase = 'roll';
  no(s, me, { t: 'play', card: 'nativeSupport', sum: 13 });
  const [, e] = ok(s, me, { t: 'play', card: 'nativeSupport', sum: 5 });
  assert.equal(e.t, 'dice');
  assert.equal(s.dice[0] + s.dice[1], 5);
  assert.equal(s.phase, 'main');
});

test('a rail on a train track brings the next one beside it for free, between turns too', () => {
  for (const between of [false, true]) {
    const s = main(), me = s.turn, who = between ? (me + 1) % 3 : me, at = BOARD.TRACKS[0];
    s.rails[G.vertices[G.edges[at].v[0]].edges.find((e) => e !== at)] = who;
    give(s, who, { wood: 1, ore: 1 });
    if (between) ok(s, me, { t: 'endTurn' });
    ok(s, who, { t: 'build', piece: 'rail', at });
    assert.equal(s.phase, 'track');
    assert.equal(RULES.actor(s), who);
    const free = RULES.spots(s, who, 'rail');
    for (const e of free) assert.ok(G.edges[e].v.some((v) => G.edges[at].v.includes(v)));
    ok(s, who, { t: 'build', piece: 'rail', at: free[0] });
    assert.equal(RULES.count(s.seats[who].hand), 0);
    assert.equal(s.phase, between ? 'roll' : 'main');
  }
});

test('with both trains out, one can be built again elsewhere', () => {
  const s = main(), me = s.turn, u = RULES.unitsOf(s, me, 'train')[0], to = RULES.spots(s, me, 'train')[0];
  s.units.push({ id: 900, seat: me, kind: 'train', at: u.at, left: 0 });
  give(s, me, { wood: 1, ore: 1, coal: 1 });
  no(s, me, { t: 'build', piece: 'train', at: to }, /rebuild/);
  assert.equal(RULES.count(s.seats[me].hand), 3);
  ok(s, me, { t: 'build', piece: 'train', at: to, unit: 900 });
  assert.equal(RULES.unitsOf(s, me, 'train').length, 2);
  assert.ok(!s.units.some((x) => x.id === 900));
});

test('used cards make a new deck when the old one runs out', () => {
  const s = main(), me = s.turn;
  s.deck = []; s.played = ['cavalry'];
  give(s, me, { cattle: 1, coal: 1 });
  ok(s, me, { t: 'buyDev' });
  assert.deepEqual(s.seats[me].newDevs, ['cavalry']);
});

test('an action nobody should send is refused and changes nothing', () => {
  const s = main(), was = JSON.stringify(s), me = s.turn;
  for (const a of [null, 5, {}, { t: 'toString' }, { t: 'win' }, { t: 'build', piece: 'constructor', at: 0 }, { t: 'move', unit: 'x', to: -1 }, { t: 'skipTurn', seat: me }, { t: 'bankTrade', give: '__proto__', get: 'ore' }, { t: 'offer', give: { wood: -1 }, get: { ore: 1 }, to: [1] }]) assert.ok(!RULES.apply(s, me, a).ok, JSON.stringify(a));
  assert.equal(JSON.stringify(s), was);
});
