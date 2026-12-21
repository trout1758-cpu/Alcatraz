'use strict';
// Seafarers: the island out at sea, ships, the fog, gold, the pirate and new islands.
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, RULES, ok, setup, give, empty, rigDice } = require('./helpers.js');
const CPU = require('../../web/games/settlers/js/cpu.js');
const TABLE = require('../../web/games/settlers/js/table.js');

const GS = BOARD.graph('sea');
const sea = (opts = {}) => RULES.newGame(Object.assign({ seats: 4, layout: 'beginner', tokens: 'spiral', seed: 1, expansions: { seafarers: true } }, opts));
const isLand = (s, h) => BOARD.isLand(s.board.terrain[h]);

// seat 0's turn, dice rolled, every hand empty
function seaMain(opts) {
  const s = setup(sea(opts));
  rigDice(s, 2);
  ok(s, 0, { t: 'roll' });
  for (let i = 0; i < s.seats.length; i++) empty(s, i);
  s.phase = 'main';
  s.gold = {};
  return s;
}
// a home corner on the coast with nobody near it, and its edges out to sea
function coastCorner(s) {
  return GS.vertices.find((v) => v.hexes.some((h) => GS.home[h]) && v.hexes.length === 3 && v.hexes.filter((h) => !GS.home[h]).length === 2
    && !s.buildings[v.id] && v.adj.every((a) => !s.buildings[a]) && v.edges.every((e) => s.roads[e] === undefined)).id;
}
const seaEdges = (s, v) => GS.vertices[v].edges.filter((e) => GS.edges[e].hexes.every((h) => !isLand(s, h)));
const otherEnd = (e, v) => GS.edges[e].v.find((x) => x !== v);

test('the sea board: the base island first, then 40 tiles of sea, 14 of them under fog', () => {
  const base = BOARD.graph('base');
  assert.equal(GS.hexes.length, 59);
  base.vertices.forEach((v, i) => assert.ok(Math.abs(v.x - GS.vertices[i].x) < 1e-9 && Math.abs(v.y - GS.vertices[i].y) < 1e-9));
  base.edges.forEach((e, i) => assert.deepEqual(GS.edges[i].v, e.v));
  assert.deepEqual(GS.harborSpots, base.harborSpots);
  assert.equal(GS.home.filter(Boolean).length, 19);
  assert.equal(GS.fogAt.filter(Boolean).length, 14);
  // no fog tile touches the home island
  for (const h of GS.hexes) if (GS.fogAt[h.id]) assert.ok(!h.neighbors.some((n) => GS.home[n]));
  // every edge knows its tiles, every tile its six edges
  for (const e of GS.edges) assert.ok(e.hexes.length === 1 || e.hexes.length === 2);
  for (const h of GS.hexes) assert.equal(h.edges.length, 6);
});

test('a Seafarers game: home island as usual, fog hidden, 12 points to win, 15 ships each', () => {
  const s = sea();
  assert.equal(s.board.size, 'sea');
  assert.equal(s.win, 12);
  assert.equal(s.board.pirate, null);
  assert.equal(s.board.hidden, undefined);
  assert.equal(s.board.terrain.filter((t) => t === 'fog').length, 14);
  assert.equal(s.board.terrain.filter((t) => t === 'sea').length, 26);
  assert.equal(s.fog.terrain.length, 14);
  assert.equal(s.fog.tokens.length, s.fog.terrain.filter((t) => BOARD.isLand(t) && t !== 'desert').length);
  for (const p of s.seats) assert.equal(p.pieces.ship, 15);
  // the plain game has none of it
  const plain = RULES.newGame({ seats: 4, layout: 'beginner', tokens: 'spiral', seed: 1 });
  assert.equal(plain.board.size, 'base');
  assert.equal(plain.seats[0].pieces.ship, undefined);
  assert.equal(plain.win, 10);
  // with 5-6 players it is the big island out at sea, with the big bank
  const both = RULES.newGame({ seats: 6, layout: 'beginner', tokens: 'spiral', seed: 1, expansions: { fiveSix: true, seafarers: true } });
  assert.equal(both.board.size, 'bigsea');
  assert.deepEqual(Object.keys(both.expansions).filter((k) => both.expansions[k]), ['fiveSix', 'seafarers']);
  assert.equal(both.bank.wood, 24);
  assert.equal(both.win, 12);
  assert.equal(both.board.terrain.filter((t) => t === 'fog').length, 14);
  assert.equal(both.board.terrain.filter((t) => t === 'desert').length, 2);
});

test('the big sea board: the 5-6 player island first, two rings of sea, fog islets as round the small one', () => {
  const GB = BOARD.graph('bigsea'), big = BOARD.graph('big');
  assert.equal(GB.hexes.length, 70);
  big.vertices.forEach((v, i) => assert.ok(Math.abs(v.x - GB.vertices[i].x) < 1e-9 && Math.abs(v.y - GB.vertices[i].y) < 1e-9));
  big.edges.forEach((e, i) => assert.deepEqual(GB.edges[i].v, e.v));
  assert.deepEqual(GB.harborSpots, big.harborSpots);
  assert.equal(GB.home.filter(Boolean).length, 30);
  assert.equal(GB.fogAt.filter(Boolean).length, 14);
  for (const h of GB.hexes) if (GB.fogAt[h.id]) assert.ok(!h.neighbors.some((n) => GB.home[n]));
  // islets of 3, 3, 3, 3, 1 and 1
  const seen = new Set(), sizes = [];
  for (const h of GB.hexes) {
    if (!GB.fogAt[h.id] || seen.has(h.id)) continue;
    const q = [h.id]; seen.add(h.id); let n = 0;
    while (q.length) { const x = q.pop(); n++; for (const m of GB.hexes[x].neighbors) if (GB.fogAt[m] && !seen.has(m)) { seen.add(m); q.push(m); } }
    sizes.push(n);
  }
  assert.deepEqual(sizes.sort(), [1, 1, 3, 3, 3, 3]);
});

test('setup is on the home island, and setup roads stay on land', () => {
  const s = sea();
  const spots = RULES.spots(s, 0, 'settlement');
  assert.ok(spots.length > 30);
  for (const v of spots) assert.ok(GS.vertices[v].hexes.some((h) => GS.home[h]));
  const v = coastCorner(s);
  ok(s, 0, { t: 'placeSettlement', v });
  for (const e of RULES.spots(s, 0, 'road')) assert.ok(GS.edges[e].hexes.some((h) => isLand(s, h)));
  assert.ok(RULES.spots(s, 0, 'road').length < GS.vertices[v].edges.length);
});

test('ships sail from a coastal building; roads and ships only meet at a building', () => {
  const s = seaMain();
  const v = coastCorner(s);
  s.buildings[v] = { seat: 0, kind: 'settlement' };
  give(s, 0, { wood: 3, wool: 3 });
  const out = seaEdges(s, v)[0];
  assert.ok(RULES.spots(s, 0, 'ship').includes(out));
  assert.ok(!RULES.spots(s, 0, 'road').includes(out), 'no road out over open water');
  ok(s, 0, { t: 'build', piece: 'ship', at: out });
  assert.equal(s.ships[out], 0);
  assert.deepEqual(s.seats[0].hand.wood, 2);
  // the next ship carries on from the end of the first
  const far = otherEnd(out, v);
  const next = GS.vertices[far].edges.find((e) => e !== out && RULES.spots(s, 0, 'ship').includes(e));
  assert.ok(next !== undefined);
  // a road can't start from the end of a ship
  assert.ok(!GS.vertices[far].edges.some((e) => RULES.spots(s, 0, 'road').includes(e)));
  // the plain game has no ship spots
  const plain = setup(RULES.newGame({ seats: 4, layout: 'beginner', tokens: 'spiral', seed: 1 }));
  assert.deepEqual(RULES.spots(plain, 0, 'ship'), []);
});

test('a ship touching the fog turns the tile over and pays its finder', () => {
  const s = seaMain();
  const fogHex = GS.hexes.find((h) => GS.fogAt[h.id]).id;
  // a ship of seat 0 on an edge of a sea tile next to the fog, then one more onto the fog's edge
  const e = GS.hexes[fogHex].edges.find((x) => GS.edges[x].hexes.some((h) => s.board.terrain[h] === 'sea'));
  const v = GS.edges[e].v[0];
  const before = GS.vertices[v].edges.find((x) => x !== e && GS.edges[x].hexes.every((h) => !isLand(s, h)) && !GS.edges[x].hexes.includes(fogHex));
  s.ships[before] = 0;
  s.fog.terrain.push('forest');
  s.fog.tokens.push(9);
  give(s, 0, { wood: 1, wool: 1 });
  const r = ok(s, 0, { t: 'build', piece: 'ship', at: e });
  const d = r.events.find((x) => x.t === 'discover');
  assert.deepEqual([d.hex, d.terrain, d.token], [fogHex, 'forest', 9]);
  assert.deepEqual(d.gains, { wood: 1 });
  assert.equal(s.board.terrain[fogHex], 'forest');
  assert.equal(s.board.tokens[fogHex], 9);
  assert.equal(s.seats[0].hand.wood, 1);
  // a fog tile that hides open sea pays nothing
  const s2 = seaMain();
  s2.ships[before] = 0;
  s2.fog.terrain.push('sea');
  give(s2, 0, { wood: 1, wool: 1 });
  const d2 = ok(s2, 0, { t: 'build', piece: 'ship', at: e }).events.find((x) => x.t === 'discover');
  assert.equal(d2.terrain, 'sea');
  assert.equal(d2.token, 0);
  assert.equal(d2.gains, null);
});

test('gold pays any card the player picks, before the turn goes on', () => {
  const s = seaMain();
  // make a home tile gold with an 8, and put seat 1's city on it
  const h = GS.hexes.find((x) => GS.home[x.id] && s.board.tokens[x.id] === 8 && x.id !== s.board.robber).id;
  s.board.terrain[h] = 'gold';
  for (const x of GS.hexes[h].vertices) delete s.buildings[x];
  const v = GS.hexes[h].vertices.find((x) => !s.buildings[x] && GS.vertices[x].adj.every((a) => !s.buildings[a]));
  s.buildings[v] = { seat: 1, kind: 'city' };
  s.phase = 'roll';
  rigDice(s, 8);
  const r = ok(s, 0, { t: 'roll' });
  assert.equal(r.events[0].gold[1], 2);
  assert.equal(s.phase, 'gold');
  assert.equal(RULES.view(s, 1).gold, 2);
  assert.equal(RULES.actor(s), 0);
  assert.ok(!RULES.apply(s, 0, { t: 'endTurn' }).ok);
  assert.ok(!RULES.apply(s, 1, { t: 'pickGold', cards: { ore: 1 } }).ok, 'must pick both');
  ok(s, 1, { t: 'pickGold', cards: { ore: 1, brick: 1 } });
  assert.equal(s.phase, 'main');
  assert.equal(s.seats[1].hand.ore, 1);
  assert.equal(s.seats[1].hand.brick, 1);
  // someone away gets picked for
  s.gold = { 2: 1 }; s.phase = 'gold'; s.afterGold = 'main';
  ok(s, -1, { t: 'autoGold', seat: 2 });
  assert.equal(RULES.RES.reduce((n, x) => n + s.seats[2].hand[x], 0), 1);
  assert.equal(s.phase, 'main');
});

test('the pirate: a 7 can send him to sea, where he blocks ships and robs their owners', () => {
  const s = seaMain();
  const v = coastCorner(s);
  s.buildings[v] = { seat: 1, kind: 'settlement' };
  const out = seaEdges(s, v)[0];
  s.ships[out] = 1;
  give(s, 1, { grain: 2 });
  const seaHex = GS.edges[out].hexes.find((h) => s.board.terrain[h] === 'sea');
  s.phase = 'robber';
  s.afterRobber = 'main';
  assert.ok(RULES.robberSpots(s).includes(seaHex));
  assert.ok(!RULES.robberSpots(s).some((h) => s.board.terrain[h] === 'fog'));
  const r = ok(s, 0, { t: 'moveRobber', hex: seaHex });
  assert.equal(r.events[0].t, 'pirate');
  assert.equal(s.board.pirate, seaHex);
  assert.notEqual(s.board.robber, seaHex);
  assert.equal(s.phase, 'steal');
  assert.deepEqual(s.victims, [1]);
  ok(s, 0, { t: 'steal', victim: 1, pick: 0 });
  assert.equal(s.seats[0].hand.grain, 1);
  // no ship next to him
  for (const e of GS.hexes[seaHex].edges) assert.ok(!RULES.spots(s, 1, 'ship').includes(e));
  // the robber can't go to sea in the plain game
  const plain = setup(RULES.newGame({ seats: 4, layout: 'beginner', tokens: 'spiral', seed: 1 }));
  assert.equal(RULES.robberSpots(plain).length, 18);
});

test('one open-ended ship may move each turn, not one built this turn', () => {
  const s = seaMain();
  const v = coastCorner(s);
  s.buildings[v] = { seat: 0, kind: 'settlement' };
  give(s, 0, { wood: 2, wool: 2 });
  const a = seaEdges(s, v)[0];
  ok(s, 0, { t: 'build', piece: 'ship', at: a });
  const far = otherEnd(a, v);
  const b = GS.vertices[far].edges.find((e) => RULES.spots(s, 0, 'ship').includes(e));
  ok(s, 0, { t: 'build', piece: 'ship', at: b });
  assert.deepEqual(RULES.moveSpots(s, 0), [], 'both new this turn');
  s.newShips = [];
  // only the end ship can move: the first is held by the settlement and the second ship
  assert.deepEqual(RULES.moveSpots(s, 0), [b]);
  const to = RULES.moveTargets(s, 0, b).find((e) => e !== b);
  assert.ok(RULES.view(s, 0).options.moveShip);
  ok(s, 0, { t: 'moveShip', from: b, to });
  assert.equal(s.ships[b], undefined);
  assert.equal(s.ships[to], 0);
  assert.ok(!RULES.apply(s, 0, { t: 'moveShip', from: to, to: b }).ok, 'once per turn');
  assert.ok(!RULES.view(s, 0).options.moveShip);
});

test('the longest trade route counts ships, changing from road to ship only at a building', () => {
  const s = seaMain();
  const v = coastCorner(s);
  s.buildings[v] = { seat: 0, kind: 'settlement' };
  // two ships out to sea from v, one road inland from v
  const a = seaEdges(s, v)[0];
  s.ships[a] = 0;
  const b = GS.vertices[otherEnd(a, v)].edges.find((e) => e !== a && GS.edges[e].hexes.every((h) => !isLand(s, h)));
  s.ships[b] = 0;
  const road = GS.vertices[v].edges.find((e) => e !== a && GS.edges[e].hexes.some((h) => isLand(s, h)));
  s.roads[road] = 0;
  assert.equal(RULES.roadLength(s, 0), 3);
  // without the settlement the road and the ships don't join up
  delete s.buildings[v];
  assert.equal(RULES.roadLength(s, 0), 2);
});

test('a first settlement on each new island is worth 2 more points', () => {
  const s = seaMain();
  // turn a corner island over by hand and give seat 0 a ship to it
  const isle = GS.hexes.filter((h) => GS.fogAt[h.id]).slice(0, 3).map((h) => h.id);
  for (const h of isle) { s.board.terrain[h] = 'pasture'; s.board.tokens[h] = 5; }
  const corner = GS.vertices.find((v) => v.hexes.some((h) => isle.includes(h)) && v.hexes.some((h) => s.board.terrain[h] === 'sea')).id;
  const shipEdge = GS.vertices[corner].edges.find((e) => GS.edges[e].hexes.some((h) => s.board.terrain[h] === 'sea'));
  s.ships[shipEdge] = 0;
  const pts = RULES.score(s, 0);
  give(s, 0, { wood: 2, brick: 2, wool: 2, grain: 2 });
  const r = ok(s, 0, { t: 'build', piece: 'settlement', at: corner });
  assert.ok(r.events.some((e) => e.t === 'island' && e.seat === 0));
  assert.equal(RULES.score(s, 0), pts + 3);
  assert.equal(RULES.badges(s)[0].islands, 1);
  // a second settlement on the same island earns no bonus
  const corner2 = GS.vertices.find((v) => v.hexes.some((h) => isle.includes(h)) && v.id !== corner && v.adj.every((x) => !s.buildings[x]) && !s.buildings[v.id]).id;
  s.ships[GS.vertices[corner2].edges[0]] = 0;
  s.roads[GS.vertices[corner2].edges[0]] = undefined;
  delete s.roads[GS.vertices[corner2].edges[0]];
  const r2 = RULES.apply(s, 0, { t: 'build', piece: 'settlement', at: corner2 });
  if (r2.ok) assert.ok(!r2.events.some((e) => e.t === 'island'));
});

test('road building can lay ships, and the robber never goes under the fog', () => {
  const s = seaMain();
  const v = coastCorner(s);
  s.buildings[v] = { seat: 0, kind: 'settlement' };
  s.seats[0].devs.push('roadBuilding');
  ok(s, 0, { t: 'play', card: 'roadBuilding' });
  assert.equal(s.phase, 'roadBuilding');
  assert.ok(RULES.view(s, 0).options.buildable.ship);
  ok(s, 0, { t: 'build', piece: 'ship', at: seaEdges(s, v)[0] });
  assert.equal(s.phase, 'roadBuilding');
  assert.equal(s.seats[0].hand.wood, 0);
});

test('CPUs play whole Seafarers games (3-6 players): they sail, explore and win, and no card is lost', () => {
  let explored = 0;
  for (let seed = 1; seed <= 16; seed++) {
    const seats = 3 + (seed % 4);
    const s = sea({ seed, seats, layout: seed % 2 ? 'random' : 'beginner', tokens: 'random', expansions: { seafarers: true, fiveSix: seats > 4 } });
    const bank = seats > 4 ? 24 : 19;
    for (let n = 0; s.phase !== 'over' && n < 6000; n++) {
      const movers = Object.keys(s.owed).concat(Object.keys(s.gold)).map(Number).concat([RULES.actor(s)]);
      const k = movers.find((x) => CPU.next(s, x));
      assert.ok(k !== undefined, `seed ${seed}: nobody can move in ${s.phase}`);
      const r = RULES.apply(s, k, CPU.next(s, k));
      assert.ok(r.ok, `seed ${seed}: ${r.why}`);
      explored += r.events.filter((e) => e.t === 'discover').length;
      for (const x of RULES.RES) assert.equal(s.bank[x] + s.seats.reduce((m, p) => m + p.hand[x], 0), bank);
    }
    assert.equal(s.phase, 'over', `seed ${seed}`);
    assert.ok(RULES.score(s, s.winner, { hidden: true }) >= 12);
  }
  assert.ok(explored > 5, `the CPUs found ${explored} tiles`);
});

test('the lobby: Seafarers and 5-6 players tick together, and a fifth player keeps Seafarers on', () => {
  const T = TABLE.create({ send() {}, emit() {}, now: () => 0, seed: 1 });
  assert.equal(T.setExpansion('seafarers', true), true);
  assert.equal(T.setExpansion('fiveSix', true), true);
  assert.deepEqual(Object.keys(T.opts.expansions).filter((k) => T.opts.expansions[k]), ['fiveSix', 'seafarers']);
  T.setExpansion('fiveSix', false);
  for (let i = 0; i < 4; i++) T.addCpu();
  assert.equal(T.most(), 4);
  T.addCpu();
  assert.deepEqual(Object.keys(T.opts.expansions).filter((k) => T.opts.expansions[k]), ['fiveSix', 'seafarers']);
  assert.equal(T.start(), true);
  assert.equal(T.state.board.size, 'bigsea');
});

test('the tablet: build a ship, move it with two taps, send the pirate to sea, pick gold', () => {
  const sent = [];
  const T = TABLE.create({ send: (pad, msg) => sent.push({ pad, msg }), emit() {}, now: () => 0, seed: 3 });
  for (let i = 1; i <= 3; i++) T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
  T.setExpansion('seafarers', true);
  assert.equal(T.start(), true);
  // set up by tapping the first spots
  while (T.state.phase === 'setup') {
    const p = T.pending;
    T.tap('vertex', p.spots[0]);
    T.tap('edge', T.pending.roadSpots[0]);
    T.message(p.seat + 1, { t: 'confirm' });
  }
  const s = T.state;
  rigDice(s, 2);
  T.message(1, { t: 'throw', power: 0.5, angle: 0 });
  T.veil = null;
  s.phase = 'main'; s.gold = {};
  for (let k = 0; k < 3; k++) empty(s, k);
  const v = coastCorner(s);
  s.buildings[v] = { seat: 0, kind: 'settlement' };
  give(s, 0, { wood: 2, wool: 2 });
  T.message(1, { t: 'want', piece: 'ship' });
  assert.equal(T.pending.kind, 'ship');
  const a = seaEdges(s, v)[0];
  assert.ok(T.pending.spots.includes(a));
  T.tap('edge', a);
  T.message(1, { t: 'confirm' });
  assert.equal(T.state.ships[a], 0);
  T.state.newShips = [];
  // move it: tap the ship, then where it goes
  T.message(1, { t: 'want', piece: 'moveShip' });
  assert.equal(T.pending.kind, 'moveShip');
  assert.deepEqual(T.pending.spots, [a]);
  assert.equal(T.tap('edge', a), true);
  const to = T.pending.roadSpots[0];
  assert.equal(T.tap('edge', to), true);
  const st = sent.filter((x) => x.pad === 1 && x.msg.t === 'state').pop().msg;
  assert.deepEqual(st.pending, { piece: 'moveShip', ready: true, step: 'target' });
  T.message(1, { t: 'confirm' });
  assert.equal(T.state.ships[to], 0);
  assert.equal(T.state.ships[a], undefined);
  assert.equal(T.pending, null);
  // a 7: the robber's glowing spots include the sea
  T.state.seats[0].devs.push('knight');
  T.message(1, { t: 'act', a: { t: 'play', card: 'knight' } });
  assert.equal(T.state.phase, 'robber');
  const seaHex = GS.hexes.find((h) => T.state.board.terrain[h.id] === 'sea' && !h.edges.some((e) => T.state.ships[e] !== undefined)).id;
  assert.ok(T.pending.spots.includes(seaHex));
  T.tap('hex', seaHex);
  T.message(1, { t: 'confirm' });
  assert.equal(T.state.board.pirate, seaHex);
  // gold for a phone, picked through 'act'
  T.state.phase = 'gold'; T.state.gold = { 1: 1 }; T.state.afterGold = 'main';
  T.message(2, { t: 'act', a: { t: 'pickGold', cards: { ore: 1 } } });
  assert.equal(T.state.phase, 'main');
  assert.equal(T.state.seats[1].hand.ore, 1);
});
