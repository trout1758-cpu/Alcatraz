// Shared helpers for the Settlers tests.
'use strict';
const BOARD = require('../../web/games/settlers/js/board.js');
const RULES = require('../../web/games/settlers/js/rules.js');

const G = BOARD.GRAPH;

function game(opts = {}) {
  return RULES.newGame(Object.assign({ seats: 4, layout: 'beginner', tokens: 'spiral', seed: 1 }, opts));
}

// must succeed
function ok(state, seat, action) {
  const r = RULES.apply(state, seat, action);
  if (!r.ok) throw new Error(`${JSON.stringify(action)} by ${seat} refused: ${r.why}`);
  return r;
}

// play the setup round by taking the first legal corner and road each time
function setup(state) {
  while (state.phase === 'setup') {
    const seat = RULES.setupSeat(state);
    if (state.setup.step === 'settlement') ok(state, seat, { t: 'placeSettlement', v: RULES.spots(state, seat, 'settlement')[0] });
    else ok(state, seat, { t: 'placeRoad', e: RULES.spots(state, seat, 'road')[0] });
  }
  return state;
}

// move cards from the bank into a hand (test arrangement only)
function give(state, seat, cards) {
  for (const [r, n] of Object.entries(cards)) { state.bank[r] -= n; state.seats[seat].hand[r] += n; }
}

// empty a hand back into the bank
function empty(state, seat) {
  for (const r of RULES.RES) { state.bank[r] += state.seats[seat].hand[r]; state.seats[seat].hand[r] = 0; }
}

const total = (hand) => RULES.RES.reduce((n, r) => n + hand[r], 0);

// every card is somewhere: bank + hands = 19 of each
function conserved(state) {
  for (const r of RULES.RES) {
    const n = state.bank[r] + state.seats.reduce((m, s) => m + s.hand[r], 0);
    if (n !== 19) throw new Error(`${r}: ${n} cards exist`);
  }
}

module.exports = { BOARD, RULES, G, game, ok, setup, give, empty, total, conserved };

// set the dice so the next roll comes up `sum`
function rigDice(state, sum) {
  for (let c = 1; c < 1e6; c++) {
    const r = BOARD.rng(c);
    if (r.int(6) + r.int(6) + 2 === sum) { state.rng = c; return; }
  }
  throw new Error('no seed');
}

// a corner of hex h whose other hexes don't share h's number
function loneCorner(state, h, skip = []) {
  const t = state.board.tokens[h];
  return G.hexes[h].vertices.find((v) => !skip.includes(v) && G.vertices[v].hexes.every((x) => x === h || state.board.tokens[x] !== t));
}

// a hex with this number that isn't under the robber
function hexWith(state, token) {
  return G.hexes.find((h) => state.board.tokens[h.id] === token && h.id !== state.board.robber).id;
}

module.exports.rigDice = rigDice;
module.exports.loneCorner = loneCorner;
module.exports.hexWith = hexWith;

// seat 0's turn, dice rolled, everyone's hand empty
function main(opts) {
  const s = setup(game(opts));
  rigDice(s, 2);
  ok(s, 0, { t: 'roll' });
  for (let i = 0; i < s.seats.length; i++) empty(s, i);
  return s;
}
module.exports.main = main;
