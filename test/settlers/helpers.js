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
