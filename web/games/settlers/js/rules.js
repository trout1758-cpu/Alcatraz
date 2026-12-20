// Settlers — the rules, shared by the tablet (which runs the game), the CPU players
// and the tests. No browser code here.
//
// The whole game is one plain JSON object (see newGame), so it can be saved after
// every move and resumed. Everything random comes from state.rng.
//
//   newGame(opts)              a fresh game: { seats: 3|4, layout, tokens, seed }
//   apply(state, seat, action) checks an action and, if it is allowed, does it.
//                              Returns { ok: true, events } or { ok: false, why };
//                              a refused action leaves the state untouched.
//                              seat -1 is the tablet itself (table actions).
//   spots(state, seat, kind)   where a 'settlement' | 'road' | 'city' may go now
//
// Seats are numbered in turn order (clockwise around the table).
(function (root) {
  'use strict';
  const BOARD = root.BOARD || (typeof require === 'function' ? require('./board.js') : null);
  const G = BOARD.GRAPH;

  const RES = ['wood', 'brick', 'wool', 'grain', 'ore'];
  const BANK = 19;
  const WIN = 10;
  const PIECES = { road: 15, settlement: 5, city: 4 };
  const COST = {
    road: { wood: 1, brick: 1 },
    settlement: { wood: 1, brick: 1, wool: 1, grain: 1 },
    city: { grain: 2, ore: 3 },
    dev: { wool: 1, grain: 1, ore: 1 },
  };
  const DECK = { knight: 14, victoryPoint: 5, roadBuilding: 2, yearOfPlenty: 2, monopoly: 2 };

  const hand0 = () => ({ wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 });
  const clone = (x) => JSON.parse(JSON.stringify(x));

  // random numbers that keep their place in state.rng
  function rint(s, n) {
    const r = BOARD.rng(s.rng);
    const v = r.int(n);
    s.rng = r.state();
    return v;
  }
  function rshuffle(s, xs) {
    const r = BOARD.rng(s.rng);
    const out = BOARD.shuffle(xs, r);
    s.rng = r.state();
    return out;
  }

  function newGame(opts) {
    const n = opts.seats;
    const r = BOARD.rng(opts.seed >>> 0);
    const layout = BOARD.makeLayout({ layout: opts.layout, tokens: opts.tokens }, r);
    const deck = [];
    for (const [card, k] of Object.entries(DECK)) for (let i = 0; i < k; i++) deck.push(card);
    const s = {
      seats: Array.from({ length: n }, () => ({
        hand: hand0(), devs: [], newDevs: [], knights: 0, removed: false, pieces: Object.assign({}, PIECES),
      })),
      board: layout,
      buildings: {},
      roads: {},
      bank: { wood: BANK, brick: BANK, wool: BANK, grain: BANK, ore: BANK },
      deck,
      phase: 'setup',
      turn: 0,
      setup: { index: 0, step: 'settlement', last: null },
      dice: null,
      owed: {},
      victims: [],
      afterRobber: 'main',
      freeRoads: 0,
      devPlayed: false,
      offers: [],
      nextOffer: 1,
      longest: null,
      army: null,
      winner: null,
      turnNo: 0,
      rng: r.state(),
    };
    s.deck = rshuffle(s, deck);
    return s;
  }

  // ---- where things may go --------------------------------------------------------
  const buildingAt = (s, v) => s.buildings[v] || null;
  const live = (s, seat) => seat >= 0 && seat < s.seats.length && !s.seats[seat].removed;

  function roomFor(s, v) {
    if (buildingAt(s, v)) return false;
    return G.vertices[v].adj.every((a) => !buildingAt(s, a));
  }

  // can `seat` extend a road out of corner v? (its own building, or its own road
  // arriving there without an opponent's building in the way)
  function reaches(s, seat, v, except) {
    const b = buildingAt(s, v);
    if (b) return b.seat === seat;
    return G.vertices[v].edges.some((e) => e !== except && s.roads[e] === seat);
  }

  function spots(s, seat, kind) {
    if (s.phase === 'setup') {
      if (kind === 'settlement') return G.vertices.filter((v) => roomFor(s, v.id)).map((v) => v.id);
      if (kind === 'road') return s.setup.last === null ? [] : G.vertices[s.setup.last].edges.filter((e) => s.roads[e] === undefined);
      return [];
    }
    if (kind === 'road') {
      return G.edges.filter((e) => s.roads[e.id] === undefined && e.v.some((v) => reaches(s, seat, v, e.id))).map((e) => e.id);
    }
    if (kind === 'settlement') {
      return G.vertices.filter((v) => roomFor(s, v.id) && v.edges.some((e) => s.roads[e] === seat)).map((v) => v.id);
    }
    if (kind === 'city') {
      return Object.keys(s.buildings).map(Number).filter((v) => s.buildings[v].seat === seat && s.buildings[v].kind === 'settlement');
    }
    return [];
  }

  // ---- setup round ------------------------------------------------------------------
  // index 0..n-1 goes round once, n..2n-1 comes back the other way
  function setupSeat(s) {
    const n = s.seats.length, i = s.setup.index;
    return i < n ? i : 2 * n - 1 - i;
  }

  function nextSetup(s) {
    const n = s.seats.length;
    s.setup.index++;
    s.setup.step = 'settlement';
    s.setup.last = null;
    while (s.setup.index < 2 * n && s.seats[setupSeat(s)].removed) s.setup.index++;
    if (s.setup.index >= 2 * n) {
      s.phase = 'roll';
      s.turn = firstLive(s, 0);
      s.turnNo = 1;
    }
  }

  function firstLive(s, from) {
    const n = s.seats.length;
    for (let k = 0; k < n; k++) if (!s.seats[(from + k) % n].removed) return (from + k) % n;
    return from;
  }

  const H = {}; // action handlers: return a reason string to refuse, or a list of events

  H.placeSettlement = (s, seat, a) => {
    if (s.phase !== 'setup' || s.setup.step !== 'settlement') return 'Not time to place a settlement';
    if (seat !== setupSeat(s)) return 'Not your turn';
    if (!spots(s, seat, 'settlement').includes(a.v)) return "A settlement can't go there";
    s.buildings[a.v] = { seat, kind: 'settlement' };
    s.seats[seat].pieces.settlement--;
    const gains = hand0();
    if (s.setup.index >= s.seats.length) {
      for (const h of G.vertices[a.v].hexes) {
        const res = BOARD.RESOURCE_OF[s.board.terrain[h]];
        if (res && s.bank[res] > 0) { s.bank[res]--; s.seats[seat].hand[res]++; gains[res]++; }
      }
    }
    s.setup.step = 'road';
    s.setup.last = a.v;
    return [{ t: 'build', seat, piece: 'settlement', at: a.v }, { t: 'gains', gains: { [seat]: gains } }];
  };

  H.placeRoad = (s, seat, a) => {
    if (s.phase !== 'setup' || s.setup.step !== 'road') return 'Not time to place a road';
    if (seat !== setupSeat(s)) return 'Not your turn';
    if (!spots(s, seat, 'road').includes(a.e)) return 'The road has to touch the settlement you just placed';
    s.roads[a.e] = seat;
    s.seats[seat].pieces.road--;
    nextSetup(s);
    return [{ t: 'build', seat, piece: 'road', at: a.e }];
  };

  // ---- applying an action ---------------------------------------------------------
  function apply(state, seat, action) {
    if (!action || typeof action !== 'object' || !Object.prototype.hasOwnProperty.call(H, action.t)) return { ok: false, why: 'Unknown action' };
    if (state.phase === 'over') return { ok: false, why: 'The game is over' };
    if (seat !== -1 && !live(state, seat)) return { ok: false, why: 'Not a player' };
    const s = clone(state);
    const out = H[action.t](s, seat, action);
    if (typeof out === 'string') return { ok: false, why: out };
    for (const k of Object.keys(state)) delete state[k];
    Object.assign(state, s);
    return { ok: true, events: out };
  }

  const RULES = { RES, BANK, WIN, PIECES, COST, DECK, newGame, apply, spots, setupSeat };
  if (typeof module === 'object' && module.exports) module.exports = RULES;
  else root.RULES = RULES;
})(this);
