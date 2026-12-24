'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, RULES, play } = require('./helpers.js');

for (const seats of [2, 3, 4]) {
  test(`computers finish whole games, ${seats} players, and nothing is lost or made up on the way`, () => {
    for (const [name, goods] of Object.entries(RULES.GOODS).map(([k, f]) => [k, f(seats)])) for (let seed = 1; seed <= 3; seed++) {
      const s = RULES.newGame({ seats, seed, goods }), bank = JSON.stringify(s.bank);
      play(s, (x) => {
        for (const r of RULES.RES) assert.equal(x.bank[r] + x.seats.reduce((n, p) => n + p.hand[r], 0), JSON.parse(bank)[r], r);
        for (const p of x.seats) for (const k of RULES.KINDS) assert.ok(p.hand[k] >= 0, k);
        return false;
      });
      assert.equal(s.phase, 'over', `${name} ${seed}`);
      assert.equal(s.seats[s.winner].delivered, goods);
      assert.equal(Object.values(s.cities).reduce((n, c) => n + c.goods, 0), s.seats.reduce((n, p) => n + p.delivered, 0));
      for (const v of Object.keys(s.cities)) assert.ok(BOARD.SITES[v]);
    }
  });
}
