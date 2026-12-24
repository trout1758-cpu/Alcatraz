'use strict';
const assert = require('node:assert/strict');
const G = '../../web/games/westbound/';
const BOARD = require(`${G}js/board.js`), RULES = require(`${G}js/rules.js`), CPU = require(`${G}js/cpu.js`);

const ok = (s, seat, a) => { const r = RULES.apply(s, seat, a); assert.ok(r.ok, `${JSON.stringify(a)}: ${r.why}`); return r.events; };
const no = (s, seat, a, like) => { const r = RULES.apply(s, seat, a); assert.ok(!r.ok, `${JSON.stringify(a)} was allowed`); if (like) assert.match(r.why, like); };
const give = (s, seat, cards) => Object.assign(s.seats[seat].hand, cards);
// let the computer play for whoever is up until `stop` says so
function play(s, stop = () => false, most = 20000) {
  for (let n = 0; n < most && s.phase !== 'over' && !stop(s); n++) {
    const seat = RULES.acting(s).find((k) => CPU.next(s, k));
    assert.notEqual(seat, undefined, `nobody can act in ${s.phase}`);
    ok(s, seat, CPU.next(s, seat));
  }
  return s;
}
// a game past its setup, at the first player's main phase, with nobody holding anything
function main(o = {}) {
  const s = play(RULES.newGame(Object.assign({ seats: 3, seed: 7 }, o)), (x) => x.phase !== 'setup');
  s.phase = 'main';
  for (const p of s.seats) for (const k of RULES.KINDS) p.hand[k] = 0;
  return s;
}
module.exports = { BOARD, RULES, CPU, ok, no, give, play, main };
