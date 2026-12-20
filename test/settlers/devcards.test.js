'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, G, ok, give, total, conserved, main, rigDice, empty } = require('./helpers.js');

const count = (xs) => xs.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {});

// put a specific card on top of the deck
function stack(s, card) {
  const i = s.deck.lastIndexOf(card);
  s.deck.splice(i, 1);
  s.deck.push(card);
}
// hand seat a card it has held since an earlier turn
function hold(s, seat, card) {
  s.deck.splice(s.deck.indexOf(card), 1);
  s.seats[seat].devs.push(card);
}

test('the deck has 25 cards in the right mix', () => {
  const s = main();
  assert.deepEqual(count(s.deck), { knight: 14, victoryPoint: 5, roadBuilding: 2, yearOfPlenty: 2, monopoly: 2 });
});

test('buying a card costs wool, grain and ore and takes the top card', () => {
  const s = main();
  assert.equal(RULES.apply(s, 0, { t: 'buyDev' }).ok, false);
  give(s, 0, { wool: 1, grain: 1, ore: 1 });
  const top = s.deck[s.deck.length - 1];
  ok(s, 0, { t: 'buyDev' });
  assert.deepEqual(s.seats[0].newDevs, [top]);
  assert.equal(s.deck.length, 24);
  assert.equal(total(s.seats[0].hand), 0);
  conserved(s);
});

test("a card bought this turn can't be played", () => {
  const s = main();
  stack(s, 'monopoly');
  give(s, 0, { wool: 1, grain: 1, ore: 1 });
  ok(s, 0, { t: 'buyDev' });
  assert.equal(RULES.apply(s, 0, { t: 'play', card: 'monopoly', res: 'ore' }).ok, false);
});

test('one card per turn, and a knight may come before the roll', () => {
  const s = main();
  s.phase = 'roll';
  hold(s, 0, 'knight');
  hold(s, 0, 'knight');
  ok(s, 0, { t: 'play', card: 'knight' });
  assert.equal(s.phase, 'robber');
  assert.equal(s.seats[0].knights, 1);
  ok(s, 0, { t: 'moveRobber', hex: s.board.robber === 3 ? 4 : 3 });
  if (s.phase === 'steal') ok(s, 0, { t: 'steal', victim: s.victims[0], pick: 0 });
  assert.equal(s.phase, 'roll'); // back to rolling
  assert.equal(RULES.apply(s, 0, { t: 'play', card: 'knight' }).ok, false);
});

test('year of plenty takes two from the bank, limited by the bank', () => {
  const s = main();
  hold(s, 0, 'yearOfPlenty');
  give(s, 1, { ore: 18 });
  assert.equal(RULES.apply(s, 0, { t: 'play', card: 'yearOfPlenty', res: 'ore', res2: 'ore' }).ok, false);
  ok(s, 0, { t: 'play', card: 'yearOfPlenty', res: 'ore', res2: 'wood' });
  assert.equal(s.seats[0].hand.ore, 1);
  assert.equal(s.seats[0].hand.wood, 1);
  conserved(s);
});

test('monopoly takes every card of that kind from everyone', () => {
  const s = main();
  hold(s, 0, 'monopoly');
  give(s, 1, { grain: 3, ore: 1 });
  give(s, 2, { grain: 2 });
  ok(s, 0, { t: 'play', card: 'monopoly', res: 'grain' });
  assert.equal(s.seats[0].hand.grain, 5);
  assert.equal(s.seats[1].hand.grain + s.seats[2].hand.grain, 0);
  assert.equal(s.seats[1].hand.ore, 1);
  assert.equal(RULES.apply(s, 0, { t: 'play', card: 'monopoly', res: 'ore' }).ok, false);
});

test('road building places up to two free roads', () => {
  const s = main();
  hold(s, 0, 'roadBuilding');
  ok(s, 0, { t: 'play', card: 'roadBuilding' });
  assert.equal(s.phase, 'roadBuilding');
  assert.equal(RULES.apply(s, 0, { t: 'bankTrade', give: 'wood', get: 'ore' }).ok, false);
  ok(s, 0, { t: 'build', piece: 'road', at: RULES.spots(s, 0, 'road')[0] });
  assert.equal(s.phase, 'roadBuilding');
  ok(s, 0, { t: 'build', piece: 'road', at: RULES.spots(s, 0, 'road')[0] });
  assert.equal(s.phase, 'main');
  assert.equal(s.seats[0].pieces.road, 11);
  assert.equal(total(s.seats[0].hand), 0);
});

test('road building with one road left gives one, and can be ended early', () => {
  const s = main();
  hold(s, 0, 'roadBuilding');
  s.seats[0].pieces.road = 1;
  ok(s, 0, { t: 'play', card: 'roadBuilding' });
  ok(s, 0, { t: 'build', piece: 'road', at: RULES.spots(s, 0, 'road')[0] });
  assert.equal(s.phase, 'main');
  const t = main();
  hold(t, 0, 'roadBuilding');
  ok(t, 0, { t: 'play', card: 'roadBuilding' });
  ok(t, 0, { t: 'endRoadBuilding' });
  assert.equal(t.phase, 'main');
});

test('victory point cards are never played', () => {
  const s = main();
  hold(s, 0, 'victoryPoint');
  assert.equal(RULES.apply(s, 0, { t: 'play', card: 'victoryPoint' }).ok, false);
});

test("you can't play a card you don't have, or on someone else's turn", () => {
  const s = main();
  assert.equal(RULES.apply(s, 0, { t: 'play', card: 'knight' }).ok, false);
  hold(s, 1, 'knight');
  assert.equal(RULES.apply(s, 1, { t: 'play', card: 'knight' }).ok, false);
});
