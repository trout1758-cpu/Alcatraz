'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, G, ok, give, total, conserved, main } = require('./helpers.js');

const mine = (s, seat) => Object.keys(s.buildings).map(Number).filter((v) => s.buildings[v].seat === seat);

test('a build takes its cost only when placed', () => {
  const s = main();
  give(s, 0, { wood: 1, brick: 1, grain: 1 });
  const e = RULES.spots(s, 0, 'road')[0];
  ok(s, 0, { t: 'build', piece: 'road', at: e });
  assert.equal(s.roads[e], 0);
  assert.deepEqual(s.seats[0].hand, { wood: 0, brick: 0, wool: 0, grain: 1, ore: 0 });
  assert.equal(s.seats[0].pieces.road, 12);
  conserved(s);
});

test("can't build without the cards, the piece, or a legal spot", () => {
  const s = main();
  const e = RULES.spots(s, 0, 'road')[0];
  assert.equal(RULES.apply(s, 0, { t: 'build', piece: 'road', at: e }).ok, false);
  give(s, 0, { wood: 2, brick: 2 });
  const taken = Object.keys(s.roads).map(Number)[0];
  assert.equal(RULES.apply(s, 0, { t: 'build', piece: 'road', at: taken }).ok, false);
  s.seats[0].pieces.road = 0;
  assert.equal(RULES.apply(s, 0, { t: 'build', piece: 'road', at: e }).ok, false);
  s.seats[0].pieces.road = 13;
  assert.equal(RULES.apply(s, 1, { t: 'build', piece: 'road', at: RULES.spots(s, 1, 'road')[0] }).ok, false);
  assert.equal(RULES.apply(s, 0, { t: 'build', piece: 'castle', at: e }).ok, false);
});

test("roads connect to your road or building and stop at an opponent's building", () => {
  const s = main();
  const spots = RULES.spots(s, 0, 'road');
  for (const e of spots) {
    assert.equal(s.roads[e], undefined);
    assert.ok(G.edges[e].v.some((v) => (s.buildings[v] && s.buildings[v].seat === 0) ||
      (!s.buildings[v] && G.vertices[v].edges.some((x) => s.roads[x] === 0))));
  }
  // an opponent's settlement at the far end of my road blocks going through it
  const myRoad = Number(Object.keys(s.roads).find((e) => s.roads[e] === 0));
  const far = G.edges[myRoad].v.find((v) => !s.buildings[v]);
  s.buildings[far] = { seat: 1, kind: 'settlement' };
  const blocked = G.vertices[far].edges.filter((x) => x !== myRoad && s.roads[x] === undefined);
  for (const x of blocked) {
    const other = G.edges[x].v.find((v) => v !== far);
    const viaOther = (s.buildings[other] && s.buildings[other].seat === 0) || G.vertices[other].edges.some((y) => s.roads[y] === 0);
    if (!viaOther) assert.ok(!RULES.spots(s, 0, 'road').includes(x));
  }
});

test('settlements need your road and the distance rule', () => {
  const s = main();
  give(s, 0, { wood: 3, brick: 3, wool: 1, grain: 1 });
  assert.deepEqual(RULES.spots(s, 0, 'settlement'), []); // setup roads touch only their own settlements
  // build two roads out, then a settlement fits at the end
  let tip = null;
  for (let i = 0; i < 2; i++) {
    const e = RULES.spots(s, 0, 'road').find((x) => G.edges[x].v.some((v) => !s.buildings[v]));
    ok(s, 0, { t: 'build', piece: 'road', at: e });
  }
  tip = RULES.spots(s, 0, 'settlement');
  for (const v of tip) {
    assert.ok(G.vertices[v].edges.some((e) => s.roads[e] === 0));
    assert.ok(G.vertices[v].adj.every((a) => !s.buildings[a]));
  }
  if (tip.length) {
    ok(s, 0, { t: 'build', piece: 'settlement', at: tip[0] });
    assert.equal(s.buildings[tip[0]].kind, 'settlement');
    assert.equal(s.seats[0].pieces.settlement, 2);
  }
});

test('a city replaces your settlement and returns it to your pieces', () => {
  const s = main();
  give(s, 0, { grain: 2, ore: 3 });
  const v = mine(s, 0)[0];
  assert.equal(RULES.apply(s, 0, { t: 'build', piece: 'city', at: mine(s, 1)[0] }).ok, false);
  ok(s, 0, { t: 'build', piece: 'city', at: v });
  assert.equal(s.buildings[v].kind, 'city');
  assert.deepEqual(s.seats[0].pieces, { road: 13, settlement: 4, city: 3 });
  assert.equal(total(s.seats[0].hand), 0);
});

test('bank trades at 4:1, 3:1 with a generic harbor, 2:1 with that harbor', () => {
  const s = main();
  s.buildings = {}; // nobody on a harbor
  assert.deepEqual(RULES.rates(s, 0), { wood: 4, brick: 4, wool: 4, grain: 4, ore: 4 });
  give(s, 0, { wood: 4 });
  ok(s, 0, { t: 'bankTrade', give: 'wood', get: 'ore' });
  assert.deepEqual(s.seats[0].hand, { wood: 0, brick: 0, wool: 0, grain: 0, ore: 1 });
  const any = s.board.harbors.indexOf('any');
  const woolH = s.board.harbors.indexOf('wool');
  s.buildings[G.harborSpots[any].vertices[0]] = { seat: 0, kind: 'settlement' };
  s.buildings[G.harborSpots[woolH].vertices[1]] = { seat: 0, kind: 'city' };
  assert.deepEqual(RULES.rates(s, 0), { wood: 3, brick: 3, wool: 2, grain: 3, ore: 3 });
  give(s, 0, { wool: 2 });
  ok(s, 0, { t: 'bankTrade', give: 'wool', get: 'grain' });
  assert.equal(s.seats[0].hand.grain, 1);
  assert.equal(RULES.apply(s, 0, { t: 'bankTrade', give: 'grain', get: 'grain' }).ok, false);
  conserved(s);
});

test("the bank can't give what it doesn't have", () => {
  const s = main();
  give(s, 0, { wood: 4 });
  give(s, 1, { ore: 19 });
  assert.equal(RULES.apply(s, 0, { t: 'bankTrade', give: 'wood', get: 'ore' }).ok, false);
});

test('building and trading wait until after the roll', () => {
  const s = main();
  s.phase = 'roll';
  give(s, 0, { wood: 4, brick: 1 });
  assert.equal(RULES.apply(s, 0, { t: 'build', piece: 'road', at: RULES.spots(s, 0, 'road')[0] }).ok, false);
  assert.equal(RULES.apply(s, 0, { t: 'bankTrade', give: 'wood', get: 'ore' }).ok, false);
});

test('the phone is told why a build is not possible', () => {
  const s = main();
  let w = RULES.view(s, 0).options.buildWhy;
  assert.match(w.settlement, /need/i);           // no cards yet
  give(s, 0, { wood: 1, brick: 1, wool: 1, grain: 1 });
  w = RULES.view(s, 0).options.buildWhy;
  // straight after setup there is no corner two roads out yet
  assert.match(w.settlement, /road/i);
  assert.equal(RULES.view(s, 0).options.buildWhy.road, '');
  assert.match(RULES.view(s, 1).options.buildWhy.road, /turn/i);
});
