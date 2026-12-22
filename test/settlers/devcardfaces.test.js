'use strict';
// The development cards as drawn: every card in the deck has a face, and a hand stacks sensibly.
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES } = require('./helpers.js');
const DEV = require('../../web/games/settlers/js/devcards.js');

test('every card in the deck has a picture, a name and its rules', () => {
  assert.deepEqual([...DEV.ORDER].sort(), Object.keys(RULES.DECK).sort());
  for (const c of DEV.ORDER) {
    assert.ok(DEV.ART[c].length > 200, c);
    for (const seafarers of [false, true]) {
      assert.ok(DEV.html(c, { seafarers }).includes(DEV.CARDS[c].name));
      assert.ok(DEV.html(c, { full: true, seafarers }).includes('<p>'));
    }
  }
});

test('ships and the pirate are only mentioned with Seafarers', () => {
  for (const c of DEV.ORDER) for (const full of [false, true]) assert.doesNotMatch(DEV.html(c, { full }), /ship|pirate/);
  assert.match(DEV.html('roadBuilding', { seafarers: true }), /ships/);
  assert.match(DEV.html('knight', { full: true, seafarers: true }), /pirate/);
});

test('a hand is stacks of the same card, the ones bought this turn apart and first', () => {
  assert.deepEqual(DEV.stacks(['knight', 'monopoly', 'knight'], ['knight']), [
    { card: 'knight', fresh: true, n: 1 }, { card: 'knight', fresh: false, n: 2 }, { card: 'monopoly', fresh: false, n: 1 }]);
  assert.deepEqual(DEV.stacks([], []), []);
});

test('every piece that costs cards has a picture for its build button', () => {
  const { ART } = require('../../web/games/settlers/js/buildart.js');
  for (const id of [...Object.keys(RULES.COST), 'moveShip', 'fight']) assert.ok(ART[id], id);
});
