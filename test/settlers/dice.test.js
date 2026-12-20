'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, G, game, ok, setup, give, empty, total, conserved, rigDice, loneCorner, hexWith } = require('./helpers.js');

// a played-out setup with empty hands and no buildings, ready for seat 0 to roll
function bare(opts) {
  const s = setup(game(opts));
  for (let i = 0; i < s.seats.length; i++) empty(s, i);
  s.buildings = {};
  return s;
}

test('a roll pays settlements 1 and cities 2 for each matching hex', () => {
  const s = bare();
  const h = hexWith(s, 6);
  const res = { forest: 'wood', pasture: 'wool', fields: 'grain', hills: 'brick', mountains: 'ore' }[s.board.terrain[h]];
  const a = loneCorner(s, h);
  const b = G.hexes[h].vertices.find((v) => v !== a && !G.vertices[a].adj.includes(v) && G.vertices[v].hexes.every((x) => x === h || s.board.tokens[x] !== 6));
  s.buildings[a] = { seat: 1, kind: 'settlement' };
  s.buildings[b] = { seat: 2, kind: 'city' };
  rigDice(s, 6);
  const r = ok(s, 0, { t: 'roll' });
  assert.equal(s.seats[1].hand[res], 1);
  assert.equal(s.seats[2].hand[res], 2);
  assert.equal(total(s.seats[0].hand), 0);
  assert.equal(s.phase, 'main');
  const d = r.events.find((e) => e.t === 'dice');
  assert.equal(d.dice[0] + d.dice[1], 6);
  conserved(s);
});

test("the robber's hex pays nothing", () => {
  const s = bare();
  const h = hexWith(s, 8);
  s.buildings[loneCorner(s, h)] = { seat: 1, kind: 'city' };
  s.board.robber = h;
  rigDice(s, 8);
  ok(s, 0, { t: 'roll' });
  assert.equal(total(s.seats[1].hand), 0);
});

test('bank shortage: two players owed and not enough means nobody; one player owed gets what is left', () => {
  const s = bare();
  const h = hexWith(s, 6);
  const res = { forest: 'wood', pasture: 'wool', fields: 'grain', hills: 'brick', mountains: 'ore' }[s.board.terrain[h]];
  const a = loneCorner(s, h);
  const b = G.hexes[h].vertices.find((v) => v !== a && !G.vertices[a].adj.includes(v) && G.vertices[v].hexes.every((x) => x === h || s.board.tokens[x] !== 6));
  s.buildings[a] = { seat: 1, kind: 'settlement' };
  s.buildings[b] = { seat: 2, kind: 'settlement' };
  give(s, 3, { [res]: 18 }); // bank keeps 1, two players owed 1 each
  const t = JSON.parse(JSON.stringify(s));
  rigDice(s, 6);
  ok(s, 0, { t: 'roll' });
  assert.equal(s.seats[1].hand[res] + s.seats[2].hand[res], 0);
  // only one player owed (a city wants 2, the bank has 1): they get the 1
  delete t.buildings[b];
  t.buildings[a].kind = 'city';
  rigDice(t, 6);
  ok(t, 0, { t: 'roll' });
  assert.equal(t.seats[1].hand[res], 1);
  assert.equal(t.bank[res], 0);
  conserved(t);
});

test('a 7 makes everyone over 7 cards discard half, in any order', () => {
  const s = bare();
  give(s, 1, { wood: 5, ore: 4 });   // 9 -> discard 4
  give(s, 2, { grain: 7 });          // 7 -> safe
  give(s, 3, { brick: 10, wool: 1 });// 11 -> discard 5
  rigDice(s, 7);
  ok(s, 0, { t: 'roll' });
  assert.equal(s.phase, 'discard');
  assert.deepEqual(s.owed, { 1: 4, 3: 5 });
  ok(s, 3, { t: 'discard', cards: { brick: 5 } });
  assert.equal(s.phase, 'discard');
  ok(s, 1, { t: 'discard', cards: { wood: 2, ore: 2 } });
  assert.equal(s.phase, 'robber');
  assert.equal(total(s.seats[1].hand), 5);
  conserved(s);
});

test('discard must be exactly the owed count from cards you hold', () => {
  const s = bare();
  give(s, 1, { wood: 8 });
  rigDice(s, 7);
  ok(s, 0, { t: 'roll' });
  assert.equal(RULES.apply(s, 1, { t: 'discard', cards: { wood: 3 } }).ok, false);
  assert.equal(RULES.apply(s, 1, { t: 'discard', cards: { wood: 2, ore: 2 } }).ok, false);
  assert.equal(RULES.apply(s, 1, { t: 'discard', cards: { wood: -4, ore: 8 } }).ok, false);
  assert.equal(RULES.apply(s, 2, { t: 'discard', cards: {} }).ok, false);
  assert.equal(RULES.apply(s, 0, { t: 'moveRobber', hex: 0 }).ok, false);
  ok(s, 1, { t: 'discard', cards: { wood: 4 } });
});

test('the robber must move to a different hex', () => {
  const s = bare();
  rigDice(s, 7);
  ok(s, 0, { t: 'roll' });
  assert.equal(s.phase, 'robber');
  assert.equal(RULES.apply(s, 0, { t: 'moveRobber', hex: s.board.robber }).ok, false);
  assert.equal(RULES.apply(s, 0, { t: 'moveRobber', hex: 19 }).ok, false);
  assert.equal(RULES.apply(s, 1, { t: 'moveRobber', hex: 0 }).ok, false);
});

test('steal lists only neighbours with cards and moves one card', () => {
  const s = bare();
  const h = s.board.robber === 0 ? 1 : 0;
  const [a, b, c] = [0, 2, 4].map((i) => G.hexes[h].vertices[i]);
  s.buildings[a] = { seat: 1, kind: 'settlement' };
  s.buildings[b] = { seat: 2, kind: 'settlement' };
  s.buildings[c] = { seat: 0, kind: 'settlement' };
  give(s, 1, { ore: 2 });
  give(s, 0, { wood: 1 });
  rigDice(s, 7);
  ok(s, 0, { t: 'roll' });
  ok(s, 0, { t: 'moveRobber', hex: h });
  assert.equal(s.phase, 'steal');
  assert.deepEqual(s.victims, [1]); // seat 2 has no cards, seat 0 is the thief
  assert.equal(RULES.apply(s, 0, { t: 'steal', victim: 2, pick: 0 }).ok, false);
  ok(s, 0, { t: 'steal', victim: 1, pick: 1 });
  assert.equal(s.seats[1].hand.ore, 1);
  assert.equal(s.seats[0].hand.ore, 1);
  assert.equal(s.phase, 'main');
});

test('no victims skips straight to main', () => {
  const s = bare();
  rigDice(s, 7);
  ok(s, 0, { t: 'roll' });
  ok(s, 0, { t: 'moveRobber', hex: s.board.robber === 5 ? 6 : 5 });
  assert.equal(s.phase, 'main');
});

test('only the player whose turn it is can roll, once', () => {
  const s = bare();
  assert.equal(RULES.apply(s, 1, { t: 'roll' }).ok, false);
  rigDice(s, 5);
  ok(s, 0, { t: 'roll' });
  assert.equal(RULES.apply(s, 0, { t: 'roll' }).ok, false);
});
