'use strict';
// Cities & Knights stacked with every combination of the other expansions: CPUs play each to
// the end. (Shared by stacked-a and stacked-b, two halves that can run side by side.)
const assert = require('node:assert/strict');
const { RULES, ok } = require('./helpers.js');
const CPU = require('../../web/games/settlers/js/cpu.js');

const { CITIES } = RULES;
const pick = (...ids) => Object.fromEntries(ids.map((x) => [x, true]));
const sum = (s, r) => s.bank[r] + s.seats.reduce((m, p) => m + p.hand[r], 0);
const REST = RULES.EXPANSIONS.map((x) => x.id).filter((x) => !['cities', 'friendly'].includes(x));
function playOut(mask, seats) {
  const ex = pick('cities', ...REST.filter((_, i) => mask & (1 << i)));
  if (mask % 2 === (mask >> 1) % 2) ex.friendly = true;
  const s = RULES.newGame({ expansions: ex, seats, seed: mask + 1, layout: mask % 3 ? 'random' : 'beginner', tokens: 'random' });
  const had = RULES.KINDS.map((r) => sum(s, r));
  const cards = () => CITIES.TRACK_IDS.reduce((n, t) => n + s.prog[t].length, 0) + s.seats.reduce((n, p) => n + p.prog.length + p.open.length, 0);
  for (let n = 0; s.phase !== 'over' && n < 9000; n++) {
    const k = RULES.acting(s).find((x) => CPU.next(s, x));
    assert.ok(k !== undefined, `${Object.keys(ex)}: nobody can move in ${s.phase}`);
    ok(s, k, CPU.next(s, k));
    assert.deepEqual(RULES.KINDS.map((r) => sum(s, r)), had);
    assert.equal(cards(), 54);
  }
  assert.equal(s.phase, 'over', `${Object.keys(ex)} never ended`);
  for (const p of s.seats) for (const n of [1, 2, 3]) assert.ok(p.pieces[`knight${n}`] >= 0);
}
// every combination whose number leaves `rest` when halved
module.exports = (rest) => {
  for (let mask = rest; mask < 1 << REST.length; mask += 2) playOut(mask, mask & 1 ? 5 + (mask >> 3) % 2 : 2 + (mask >> 3) % 3);
};
