// Settlers — the rules, shared by the tablet (which runs the game), the CPU players
// and the tests. No browser code here.
//
// The whole game is one plain JSON object (see newGame), so it can be saved after
// every move and resumed. Everything random comes from state.rng.
//
//   newGame(opts)              a fresh game: { seats: 3..6, layout, tokens, seed, expansions }
//                              expansions: { fiveSix: true } plays on the big island
//                              with a bigger bank, more development cards and a
//                              special build phase after every turn (see EXPANSIONS)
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
  const G = (s) => BOARD.graph(s.board.size); // the island this game is played on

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

  // what each expansion changes. The lobby lists them (in EXPANSIONS order) as
  // boxes to tick; newGame reads the ticked ones.
  //   fiveSix   5-6 players: the big island (30 tiles, 11 harbors), 24 of each card in
  //             the bank, 9 more development cards, and after each turn a special
  //             build phase in which everyone else, in turn, may build or buy a card
  const EXPANSIONS = [
    { id: 'fiveSix', name: '5–6 players', blurb: 'A bigger island for up to 6, and everyone may build between turns.' },
  ];
  const FIVE_SIX = { bank: 24, deck: { knight: 6, roadBuilding: 1, yearOfPlenty: 1, monopoly: 1 } };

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
    const ex = opts.expansions || {};
    const big = !!ex.fiveSix;
    const r = BOARD.rng(opts.seed >>> 0);
    const layout = BOARD.makeLayout({ layout: opts.layout, tokens: opts.tokens, size: big ? 'big' : 'base' }, r);
    const deck = [];
    for (const [card, k] of Object.entries(DECK)) for (let i = 0; i < k + (big ? FIVE_SIX.deck[card] || 0 : 0); i++) deck.push(card);
    const bank = big ? FIVE_SIX.bank : BANK;
    const s = {
      seats: Array.from({ length: n }, () => ({
        hand: hand0(), devs: [], newDevs: [], knights: 0, removed: false, pieces: Object.assign({}, PIECES),
      })),
      board: layout,
      buildings: {},
      roads: {},
      bank: { wood: bank, brick: bank, wool: bank, grain: bank, ore: bank },
      expansions: { fiveSix: big },
      special: null, // the special build phase: { seat } of whoever may build now
      deck,
      phase: 'setup',
      turn: 0,
      setup: { index: 0, step: 'settlement', last: null },
      dice: null,
      owed: {},
      victims: [],
      robbed: {},   // seat -> times the robber has stolen from or sat on them (CPUs spread it around)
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
  const live = (s, seat) => Number.isInteger(seat) && seat >= 0 && seat < s.seats.length && !s.seats[seat].removed;

  function roomFor(s, v) {
    if (buildingAt(s, v)) return false;
    return G(s).vertices[v].adj.every((a) => !buildingAt(s, a));
  }

  // can `seat` extend a road out of corner v? (its own building, or its own road
  // arriving there without an opponent's building in the way)
  function reaches(s, seat, v, except) {
    const b = buildingAt(s, v);
    if (b) return b.seat === seat;
    return G(s).vertices[v].edges.some((e) => e !== except && s.roads[e] === seat);
  }

  function spots(s, seat, kind) {
    if (s.phase === 'setup') {
      if (kind === 'settlement') return G(s).vertices.filter((v) => roomFor(s, v.id)).map((v) => v.id);
      if (kind === 'road') return s.setup.last === null ? [] : G(s).vertices[s.setup.last].edges.filter((e) => s.roads[e] === undefined);
      return [];
    }
    if (kind === 'road') {
      return G(s).edges.filter((e) => s.roads[e.id] === undefined && e.v.some((v) => reaches(s, seat, v, e.id))).map((e) => e.id);
    }
    if (kind === 'settlement') {
      return G(s).vertices.filter((v) => roomFor(s, v.id) && v.edges.some((e) => s.roads[e] === seat)).map((v) => v.id);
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
      for (const h of G(s).vertices[a.v].hexes) {
        const res = BOARD.RESOURCE_OF[s.board.terrain[h]];
        if (res && s.bank[res] > 0) { s.bank[res]--; s.seats[seat].hand[res]++; gains[res]++; }
      }
    }
    s.setup.step = 'road';
    s.setup.last = a.v;
    return [{ t: 'build', seat, piece: 'settlement', at: a.v, setup: true }, { t: 'gains', gains: { [seat]: gains } }];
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

  // ---- dice, production, 7s and the robber ----------------------------------------
  const count = (hand) => RES.reduce((n, r) => n + hand[r], 0);
  const isTurn = (s, seat) => seat === s.turn;
  // the special build phase (5-6 players): is it this seat's go?
  const builder = (s, seat) => s.phase === 'special' && !!s.special && s.special.seat === seat;
  // who acts now: the setup player, the special builder, or whoever's turn it is
  function actor(s) {
    if (s.phase === 'setup') return setupSeat(s);
    if (s.phase === 'special') return s.special.seat;
    return s.turn;
  }

  // pay out a roll. A resource the bank can't cover for everyone owed goes to
  // nobody, unless only one player is owed it: they get what's left.
  function produce(s, sum) {
    const owed = {}; // res -> seat -> n
    G(s).hexes.forEach((h) => {
      if (s.board.tokens[h.id] !== sum || h.id === s.board.robber) return;
      const res = BOARD.RESOURCE_OF[s.board.terrain[h.id]];
      for (const v of h.vertices) {
        const b = buildingAt(s, v);
        if (!b || s.seats[b.seat].removed) continue;
        owed[res] = owed[res] || {};
        owed[res][b.seat] = (owed[res][b.seat] || 0) + (b.kind === 'city' ? 2 : 1);
      }
    });
    const gains = {};
    for (const [res, by] of Object.entries(owed)) {
      const seats = Object.keys(by).map(Number);
      const want = seats.reduce((n, k) => n + by[k], 0);
      if (want > s.bank[res] && seats.length > 1) continue;
      for (const k of seats) {
        const n = Math.min(by[k], s.bank[res]);
        s.bank[res] -= n;
        s.seats[k].hand[res] += n;
        gains[k] = gains[k] || hand0();
        gains[k][res] += n;
      }
    }
    return gains;
  }

  H.roll = (s, seat) => {
    if (s.phase !== 'roll') return 'Not time to roll';
    if (!isTurn(s, seat)) return 'Not your turn';
    const dice = [rint(s, 6) + 1, rint(s, 6) + 1];
    const sum = dice[0] + dice[1];
    s.dice = dice;
    if (sum !== 7) {
      const gains = produce(s, sum);
      s.phase = 'main';
      return [{ t: 'dice', seat, dice, gains }];
    }
    s.owed = {};
    s.seats.forEach((p, k) => { if (!p.removed && count(p.hand) > 7) s.owed[k] = Math.floor(count(p.hand) / 2); });
    s.afterRobber = 'main';
    s.phase = Object.keys(s.owed).length ? 'discard' : 'robber';
    return [{ t: 'dice', seat, dice, gains: {} }];
  };

  // a set of cards { res: n } that `hand` holds; returns its size, or -1
  function cardsOk(cards, hand) {
    if (!cards || typeof cards !== 'object') return -1;
    let n = 0;
    for (const [r, k] of Object.entries(cards)) {
      if (!RES.includes(r) || !Number.isInteger(k) || k < 0 || (hand && k > hand[r])) return -1;
      n += k;
    }
    return n;
  }
  function move(cards, from, to) {
    for (const [r, k] of Object.entries(cards)) { from[r] -= k; to[r] += k; }
  }

  function doneDiscarding(s) {
    if (s.phase === 'discard' && !Object.keys(s.owed).length) s.phase = 'robber';
  }

  H.discard = (s, seat, a) => {
    if (s.phase !== 'discard' || !s.owed[seat]) return "You don't need to discard";
    if (cardsOk(a.cards, s.seats[seat].hand) !== s.owed[seat]) return `Pick exactly ${s.owed[seat]} of your cards`;
    move(a.cards, s.seats[seat].hand, s.bank);
    delete s.owed[seat];
    doneDiscarding(s);
    return [{ t: 'discard', seat, n: cardsOk(a.cards) }];
  };

  function victimsAt(s, hex, thief) {
    const out = [];
    for (const v of G(s).hexes[hex].vertices) {
      const b = buildingAt(s, v);
      if (b && b.seat !== thief && !s.seats[b.seat].removed && count(s.seats[b.seat].hand) > 0 && !out.includes(b.seat)) out.push(b.seat);
    }
    return out.sort((x, y) => x - y);
  }

  H.moveRobber = (s, seat, a) => {
    if (s.phase !== 'robber') return 'Not time to move the robber';
    if (!isTurn(s, seat)) return 'Not your turn';
    if (!Number.isInteger(a.hex) || a.hex < 0 || a.hex >= G(s).hexes.length) return 'No such hex';
    if (a.hex === s.board.robber) return 'The robber has to move to a different hex';
    s.board.robber = a.hex;
    s.robbed = s.robbed || {};
    for (const k of new Set(G(s).hexes[a.hex].vertices.map((v) => buildingAt(s, v)).filter((b) => b && b.seat !== seat).map((b) => b.seat))) s.robbed[k] = (s.robbed[k] || 0) + 1;
    s.victims = victimsAt(s, a.hex, seat);
    s.phase = s.victims.length ? 'steal' : s.afterRobber;
    return [{ t: 'robber', hex: a.hex }];
  };

  H.steal = (s, seat, a) => {
    if (s.phase !== 'steal') return 'Not time to steal';
    if (!isTurn(s, seat)) return 'Not your turn';
    if (!s.victims.includes(a.victim)) return "You can't steal from them";
    // the victim's cards, face down in a shuffled row; the thief picks one
    const row = rshuffle(s, RES.flatMap((r) => Array(s.seats[a.victim].hand[r]).fill(r)));
    const pick = Number.isInteger(a.pick) ? ((a.pick % row.length) + row.length) % row.length : 0;
    const res = row[pick];
    s.seats[a.victim].hand[res]--;
    s.seats[seat].hand[res]++;
    s.victims = [];
    s.phase = s.afterRobber;
    return [{ t: 'steal', from: a.victim, to: seat, res }];
  };

  // ---- building and bank trades -----------------------------------------------------
  const afford = (hand, cost) => Object.entries(cost).every(([r, k]) => hand[r] >= k);

  H.build = (s, seat, a) => {
    const free = s.phase === 'roadBuilding' && a.piece === 'road';
    if (s.phase === 'special') { if (!builder(s, seat)) return 'Wait for your go to build'; }
    else if (s.phase !== 'main' && !free) return 'Roll the dice first';
    else if (!isTurn(s, seat)) return 'Not your turn';
    if (!Object.prototype.hasOwnProperty.call(PIECES, a.piece)) return 'Unknown piece';
    const p = s.seats[seat];
    if (p.pieces[a.piece] <= 0) return `You have no ${a.piece}s left`;
    if (!free && !afford(p.hand, COST[a.piece])) return "You don't have the cards";
    if (!spots(s, seat, a.piece).includes(a.at)) return `A ${a.piece} can't go there`;
    if (!free) move(COST[a.piece], p.hand, s.bank);
    p.pieces[a.piece]--;
    if (a.piece === 'road') s.roads[a.at] = seat;
    else if (a.piece === 'settlement') s.buildings[a.at] = { seat, kind: 'settlement' };
    else { s.buildings[a.at].kind = 'city'; p.pieces.settlement++; }
    const events = [{ t: 'build', seat, piece: a.piece, at: a.at }];
    if (free) freeRoadPlaced(s, seat);
    return events.concat(roadsChanged(s));
  };

  function rates(s, seat) {
    const out = { wood: 4, brick: 4, wool: 4, grain: 4, ore: 4 };
    G(s).harborSpots.forEach((h, i) => {
      if (!h.vertices.some((v) => s.buildings[v] && s.buildings[v].seat === seat)) return;
      const kind = s.board.harbors[i];
      if (kind === 'any') { for (const r of RES) out[r] = Math.min(out[r], 3); } else out[kind] = 2;
    });
    return out;
  }

  H.bankTrade = (s, seat, a) => {
    if (s.phase !== 'main') return 'Roll the dice first';
    if (!isTurn(s, seat)) return 'Not your turn';
    if (!RES.includes(a.give) || !RES.includes(a.get) || a.give === a.get) return 'Pick two different resources';
    const n = rates(s, seat)[a.give];
    if (s.seats[seat].hand[a.give] < n) return `You need ${n} ${a.give}`;
    if (s.bank[a.get] < 1) return `The bank is out of ${a.get}`;
    s.seats[seat].hand[a.give] -= n; s.bank[a.give] += n;
    s.seats[seat].hand[a.get]++; s.bank[a.get]--;
    return [{ t: 'bankTrade', seat, give: a.give, n, get: a.get }];
  };

  // ---- longest road, largest army, points -------------------------------------------
  // the longest trail of a seat's roads, never passing through an opponent's building
  function roadLength(s, seat) {
    const mine = (e) => s.roads[e] === seat;
    const blocked = (v) => { const b = buildingAt(s, v); return b && b.seat !== seat; };
    const used = new Set();
    const walk = (v) => {
      if (used.size && blocked(v)) return 0;
      let best = 0;
      const vx = G(s).vertices[v];
      for (let i = 0; i < vx.edges.length; i++) {
        const e = vx.edges[i];
        if (!mine(e) || used.has(e)) continue;
        used.add(e);
        best = Math.max(best, 1 + walk(vx.adj[i]));
        used.delete(e);
      }
      return best;
    };
    let best = 0;
    const starts = new Set();
    for (const e of Object.keys(s.roads)) if (s.roads[e] === seat) for (const v of G(s).edges[e].v) starts.add(v);
    for (const v of starts) best = Math.max(best, walk(v));
    return best;
  }

  // the edges of a seat's longest trail, in order along it (for the longest-road cutscene)
  function longestPath(s, seat) {
    const mine = (e) => s.roads[e] === seat;
    const blocked = (v) => { const b = buildingAt(s, v); return b && b.seat !== seat; };
    const used = [];
    let best = [];
    const walk = (v) => {
      if (used.length > best.length) best = used.slice();
      if (used.length && blocked(v)) return;
      const vx = G(s).vertices[v];
      for (let i = 0; i < vx.edges.length; i++) {
        const e = vx.edges[i];
        if (!mine(e) || used.includes(e)) continue;
        used.push(e);
        walk(vx.adj[i]);
        used.pop();
      }
    };
    const starts = new Set();
    for (const e of Object.keys(s.roads)) if (s.roads[e] === seat) for (const v of G(s).edges[e].v) starts.add(v);
    for (const v of starts) walk(v);
    return best;
  }

  // who holds a badge: the holder keeps it on a tie; a lone leader at `min` or more
  // takes it; otherwise (nobody, or a tie for the lead) it is set aside
  function holder(cur, vals, min) {
    const best = Math.max(...vals);
    if (cur !== null && vals[cur] >= min && vals[cur] === best) return cur;
    const leaders = vals.map((x, k) => k).filter((k) => vals[k] === best && best >= min);
    return leaders.length === 1 ? leaders[0] : null;
  }

  function roadsChanged(s) {
    const lens = s.seats.map((p, k) => (p.removed ? 0 : roadLength(s, k)));
    const was = s.longest;
    s.longest = holder(was, lens, 5);
    return s.longest === was ? [] : [{ t: 'longest', seat: s.longest, from: was }];
  }

  function armyChanged(s) {
    const was = s.army;
    s.army = holder(was, s.seats.map((p) => (p.removed ? 0 : p.knights)), 3);
    return s.army === was ? [] : [{ t: 'army', seat: s.army, from: was }];
  }

  function score(s, seat, opts) {
    let n = 0;
    for (const b of Object.values(s.buildings)) if (b.seat === seat) n += b.kind === 'city' ? 2 : 1;
    if (s.longest === seat) n += 2;
    if (s.army === seat) n += 2;
    if (opts && opts.hidden) {
      const p = s.seats[seat];
      n += p.devs.concat(p.newDevs).filter((c) => c === 'victoryPoint').length;
    }
    return n;
  }

  // you only win on your own turn
  function checkWin(s) {
    if (s.phase === 'setup' || s.phase === 'special' || s.phase === 'over' || s.seats[s.turn].removed) return [];
    if (score(s, s.turn, { hidden: true }) < WIN) return [];
    s.phase = 'over';
    s.winner = s.turn;
    return [{ t: 'win', seat: s.turn }];
  }

  // ---- development cards -------------------------------------------------------------
  H.buyDev = (s, seat) => {
    if (s.phase === 'special') { if (!builder(s, seat)) return 'Wait for your go to build'; }
    else if (s.phase !== 'main') return 'Roll the dice first';
    else if (!isTurn(s, seat)) return 'Not your turn';
    if (!s.deck.length) return 'No development cards left';
    if (!afford(s.seats[seat].hand, COST.dev)) return "You don't have the cards";
    move(COST.dev, s.seats[seat].hand, s.bank);
    s.seats[seat].newDevs.push(s.deck.pop());
    return [{ t: 'buyDev', seat }];
  };

  H.play = (s, seat, a) => {
    if (!isTurn(s, seat)) return 'Not your turn';
    if (s.phase !== 'main' && !(s.phase === 'roll' && a.card === 'knight')) return "You can't play that now";
    if (a.card === 'victoryPoint') return 'Victory point cards stay hidden until they win you the game';
    const p = s.seats[seat];
    if (!p.devs.includes(a.card)) return p.newDevs.includes(a.card) ? "You can't play a card the turn you buy it" : "You don't have that card";
    if (s.devPlayed) return 'Only one development card per turn';
    const events = [{ t: 'play', seat, card: a.card }];
    if (a.card === 'knight') {
      p.knights++;
      s.afterRobber = s.phase;
      s.phase = 'robber';
      events.push(...armyChanged(s));
    } else if (a.card === 'roadBuilding') {
      s.freeRoads = Math.min(2, p.pieces.road);
      if (s.freeRoads && spots(s, seat, 'road').length) s.phase = 'roadBuilding';
      else s.freeRoads = 0;
    } else if (a.card === 'yearOfPlenty') {
      if (!RES.includes(a.res) || !RES.includes(a.res2)) return 'Pick two resources';
      const want = hand0(); want[a.res]++; want[a.res2]++;
      if (!afford(s.bank, want)) return "The bank doesn't have those";
      move(want, s.bank, p.hand);
      events[0].gains = want;
    } else if (a.card === 'monopoly') {
      if (!RES.includes(a.res)) return 'Pick a resource';
      let n = 0;
      s.seats.forEach((q, k) => { if (k !== seat) { n += q.hand[a.res]; q.hand[a.res] = 0; } });
      p.hand[a.res] += n;
      events[0].res = a.res; events[0].n = n;
    } else return 'Unknown card';
    p.devs.splice(p.devs.indexOf(a.card), 1);
    s.devPlayed = true;
    return events;
  };

  function freeRoadPlaced(s, seat) {
    s.freeRoads--;
    if (s.freeRoads <= 0 || !spots(s, seat, 'road').length) { s.freeRoads = 0; s.phase = 'main'; }
  }

  H.endRoadBuilding = (s, seat) => {
    if (s.phase !== 'roadBuilding') return 'Not building free roads';
    if (!isTurn(s, seat)) return 'Not your turn';
    s.freeRoads = 0;
    s.phase = 'main';
    return [];
  };

  // ---- trading between players --------------------------------------------------------
  const someCards = (c) => cardsOk(c) > 0;
  const overlap = (x, y) => RES.some((r) => (x[r] || 0) > 0 && (y[r] || 0) > 0);
  const findOffer = (s, id) => s.offers.find((o) => o.id === id) || null;

  function newOffer(s, from, give, get, to) {
    if (!someCards(give) || !someCards(get)) return 'A trade needs cards on both sides';
    if (overlap(give, get)) return "Don't trade a resource for itself";
    if (cardsOk(give, s.seats[from].hand) < 0) return "You don't have those cards";
    const o = { id: s.nextOffer++, from, give: clean(give), get: clean(get), to, answers: {} };
    for (const k of to) o.answers[k] = null;
    s.offers.push(o);
    return [{ t: 'offer', offer: o.id, from, to }];
  }
  function clean(c) { const out = {}; for (const r of RES) if (c[r]) out[r] = c[r]; return out; }

  H.offer = (s, seat, a) => {
    if (s.phase !== 'main') return 'Roll the dice first';
    if (!isTurn(s, seat)) return 'You can only start a trade on your turn';
    const to = Array.isArray(a.to) ? [...new Set(a.to)] : [];
    if (!to.length || to.some((k) => k === seat || !live(s, k))) return 'Pick who to trade with';
    return newOffer(s, seat, a.give, a.get, to.sort((x, y) => x - y));
  };

  H.answer = (s, seat, a) => {
    const o = findOffer(s, a.offer);
    if (!o || o.from !== s.turn || !o.to.includes(seat)) return 'That offer is not for you';
    if (a.answer === 'accept') {
      if (cardsOk(o.get, s.seats[seat].hand) < 0) return "You don't have the cards they want";
      o.answers[seat] = 'accept';
    } else if (a.answer === 'decline') o.answers[seat] = 'decline';
    else return 'Accept or decline';
    return [{ t: 'answer', offer: o.id, seat, answer: o.answers[seat] }];
  };

  H.counter = (s, seat, a) => {
    if (s.phase !== 'main') return 'No trading now';
    const o = findOffer(s, a.offer);
    if (!o || o.from !== s.turn || !o.to.includes(seat)) return 'That offer is not for you';
    const out = newOffer(s, seat, a.give, a.get, [s.turn]);
    if (typeof out === 'string') return out;
    o.answers[seat] = 'decline';
    return out;
  };

  H.confirmTrade = (s, seat, a) => {
    if (s.phase !== 'main' || !isTurn(s, seat)) return 'Not your turn';
    const o = findOffer(s, a.offer);
    if (!o) return 'That offer is gone';
    let giver, taker; // giver hands over o.give
    if (o.from === seat) {
      if (o.answers[a.with] !== 'accept') return "They haven't accepted";
      giver = seat; taker = a.with;
    } else {
      if (!o.to.includes(seat) || a.with !== o.from) return 'That offer is not for you';
      giver = o.from; taker = seat;
    }
    if (cardsOk(o.give, s.seats[giver].hand) < 0 || cardsOk(o.get, s.seats[taker].hand) < 0) return 'Someone no longer has the cards';
    move(o.give, s.seats[giver].hand, s.seats[taker].hand);
    move(o.get, s.seats[taker].hand, s.seats[giver].hand);
    s.offers = s.offers.filter((x) => x.id !== o.id);
    return [{ t: 'trade', a: giver, b: taker, give: o.give, get: o.get }];
  };

  H.cancelOffer = (s, seat, a) => {
    const o = findOffer(s, a.offer);
    if (!o || o.from !== seat) return 'Not your offer';
    s.offers = s.offers.filter((x) => x.id !== o.id);
    return [{ t: 'cancelOffer', offer: o.id }];
  };

  // ---- ending a turn -------------------------------------------------------------------
  // cards bought this turn (or in a special build) can be played from the next turn on
  function settleDevs(p) {
    p.devs.push(...p.newDevs);
    p.newDevs = [];
  }

  function nextTurn(s) {
    settleDevs(s.seats[s.turn]);
    s.devPlayed = false;
    s.offers = [];
    s.freeRoads = 0;
    s.victims = [];
    s.owed = {};
    s.dice = null;
    s.special = null;
    s.turn = firstLive(s, (s.turn + 1) % s.seats.length);
    s.phase = 'roll';
    s.turnNo++;
  }

  // the next live seat after `from` that may still special-build, or null once the
  // builds have gone all the way round to the player whose turn just ended
  function nextBuilder(s, from) {
    const n = s.seats.length;
    for (let k = 1; k < n; k++) {
      const seat = (from + k) % n;
      if (seat === s.turn) return null;
      if (!s.seats[seat].removed) return seat;
    }
    return null;
  }

  // the turn is over: with 5-6 players everyone else gets a go at building first
  function endOfTurn(s) {
    if (!s.expansions || !s.expansions.fiveSix) { nextTurn(s); return [{ t: 'turn', seat: s.turn }]; }
    settleDevs(s.seats[s.turn]);
    s.offers = [];
    s.dice = null;
    const first = nextBuilder(s, s.turn);
    if (first === null) { nextTurn(s); return [{ t: 'turn', seat: s.turn }]; }
    s.phase = 'special';
    s.special = { seat: first };
    return [{ t: 'special', seat: first }];
  }

  // a special builder is done: on to the next, or to the next turn
  function passBuild(s) {
    settleDevs(s.seats[s.special.seat]);
    const next = nextBuilder(s, s.special.seat);
    if (next === null) { nextTurn(s); return [{ t: 'turn', seat: s.turn }]; }
    s.special.seat = next;
    return [{ t: 'special', seat: next }];
  }

  H.endTurn = (s, seat) => {
    if (s.phase !== 'main') return s.phase === 'roll' ? 'Roll the dice first' : 'Finish what you started first';
    if (!isTurn(s, seat)) return 'Not your turn';
    return endOfTurn(s);
  };

  H.passBuild = (s, seat) => {
    if (!builder(s, seat)) return 'Not your go to build';
    return passBuild(s);
  };

  // ---- table actions (seat -1: the tablet) ------------------------------------------
  const TABLE = ['removeSeat', 'autoDiscard', 'skipTurn'];

  function randomCards(s, hand, n) {
    const row = rshuffle(s, RES.flatMap((r) => Array(hand[r]).fill(r)));
    const out = {};
    for (const r of row.slice(0, n)) out[r] = (out[r] || 0) + 1;
    return out;
  }

  H.autoDiscard = (s, seat, a) => {
    if (s.phase !== 'discard' || !s.owed[a.seat]) return 'Nothing to discard';
    return H.discard(s, a.seat, { cards: randomCards(s, s.seats[a.seat].hand, s.owed[a.seat]) });
  };

  H.removeSeat = (s, seat, a) => {
    const k = a.seat;
    if (!live(s, k)) return 'Not a player';
    const p = s.seats[k];
    const wasTurn = s.phase !== 'setup' && s.phase !== 'special' && s.turn === k;
    const wasSetup = s.phase === 'setup' && setupSeat(s) === k;
    const wasBuilding = builder(s, k);
    move(p.hand, p.hand, s.bank);
    p.devs = []; p.newDevs = [];
    p.removed = true;
    delete s.owed[k];
    s.offers = s.offers.filter((o) => o.from !== k && !(o.to.length === 1 && o.to[0] === k));
    for (const o of s.offers) { o.to = o.to.filter((x) => x !== k); delete o.answers[k]; }
    s.victims = s.victims.filter((x) => x !== k);
    const events = [{ t: 'removed', seat: k }].concat(roadsChanged(s), armyChanged(s));
    if (wasSetup) nextSetup(s);
    else if (wasTurn) { nextTurn(s); events.push({ t: 'turn', seat: s.turn }); }
    else if (wasBuilding) events.push(...passBuild(s));
    else {
      doneDiscarding(s);
      if (s.phase === 'steal' && !s.victims.length) s.phase = s.afterRobber;
    }
    return events;
  };

  // play out the rest of someone's turn with simple random choices. It stops while
  // other players still owe a discard after a 7; skip again once they have.
  H.skipTurn = (s, seat, a) => {
    const k = a.seat;
    const mine = () => actor(s) === k;
    if (!live(s, k) || !mine()) return 'Not their turn';
    const pick = (xs) => xs[rint(s, xs.length)];
    const events = [];
    let guard = 0;
    while (s.phase !== 'over' && guard++ < 50) {
      let out;
      if (s.phase === 'setup') {
        if (!mine()) break;
        out = s.setup.step === 'settlement'
          ? H.placeSettlement(s, k, { v: pick(spots(s, k, 'settlement')) })
          : H.placeRoad(s, k, { e: pick(spots(s, k, 'road')) });
      } else if (s.phase === 'special') {
        if (!mine()) break;
        out = passBuild(s);
      } else if (s.turn !== k) break;
      else if (s.phase === 'roll') out = H.roll(s, k);
      else if (s.phase === 'discard') {
        // only discard for the skipped player; everyone else chooses their own
        if (!s.owed[k]) break;
        out = H.autoDiscard(s, -1, { seat: k });
      }
      else if (s.phase === 'robber') out = H.moveRobber(s, k, { hex: pick(G(s).hexes.map((h) => h.id).filter((h) => h !== s.board.robber)) });
      else if (s.phase === 'steal') out = H.steal(s, k, { victim: pick(s.victims), pick: rint(s, 20) });
      else if (s.phase === 'roadBuilding') out = H.endRoadBuilding(s, k);
      else out = endOfTurn(s);
      if (typeof out === 'string') return out;
      events.push(...out);
      if ((s.phase === 'roll' && s.turn !== k) || (s.phase === 'special' && !mine())) break;
    }
    return events;
  };

  // ---- what each phone and the badges show -------------------------------------------
  function view(s, seat) {
    const p = s.seats[seat];
    const mine = actor(s) === seat;
    const main = mine && s.phase === 'main';
    const special = builder(s, seat);
    const canBuild = (piece) => (main || special) && p.pieces[piece] > 0 && afford(p.hand, COST[piece]) && spots(s, seat, piece).length > 0;
    // why a build button is off, in words for the phone ('' when it is on)
    const NOSPOT = {
      road: 'No free road spot touches your roads or buildings.',
      settlement: 'A settlement needs a free corner on one of your roads, with no building on any corner next to it. Build a road out first.',
      city: 'A city replaces one of your settlements, and you have none left on the board.',
    };
    const whyNot = (piece) => {
      if (!mine) return "It's not your turn.";
      if (s.phase === 'roll') return 'Roll the dice first.';
      if (!main && !special) return 'Finish what you are doing first.';
      if (p.pieces[piece] <= 0) return `You have no ${piece === 'city' ? 'cities' : piece + 's'} left.`;
      if (!afford(p.hand, COST[piece])) return `You need ${Object.entries(COST[piece]).map(([r, n]) => `${n} ${r}`).join(', ')}.`;
      if (!spots(s, seat, piece).length) return NOSPOT[piece];
      return '';
    };
    const playable = !mine || s.devPlayed || !(s.phase === 'main' || s.phase === 'roll') ? []
      : [...new Set(p.devs.filter((c) => c !== 'victoryPoint' && (s.phase === 'main' || c === 'knight')))];
    return {
      seat,
      hand: Object.assign({}, p.hand),
      devs: p.devs.slice(),
      newDevs: p.newDevs.slice(),
      pieces: Object.assign({}, p.pieces),
      knights: p.knights,
      removed: p.removed,
      phase: s.phase,
      turn: s.turn,
      actor: actor(s),
      special: special,
      mine,
      owe: s.owed[seat] || 0,
      dice: s.dice,
      freeRoads: mine ? s.freeRoads : 0,
      victims: mine && s.phase === 'steal' ? s.victims.map((k) => ({ seat: k, cards: count(s.seats[k].hand) })) : [],
      offers: clone(s.offers.filter((o) => o.from === seat || o.to.includes(seat))),
      winner: s.winner,
      options: {
        roll: mine && s.phase === 'roll',
        buildable: {
          road: canBuild('road') || (mine && s.phase === 'roadBuilding'),
          settlement: canBuild('settlement'),
          city: canBuild('city'),
        },
        buildWhy: { road: whyNot('road'), settlement: whyNot('settlement'), city: whyNot('city') },
        buyDev: (main || special) && s.deck.length > 0 && afford(p.hand, COST.dev),
        playable,
        bankRates: rates(s, seat),
        trade: main,
        endTurn: main,
        passBuild: special,
      },
    };
  }

  function badges(s) {
    return s.seats.map((p, k) => ({
      seat: k,
      vp: score(s, k, { hidden: s.phase === 'over' }),
      cards: count(p.hand),
      devs: p.devs.length + p.newDevs.length,
      knights: p.knights,
      longest: s.longest === k,
      army: s.army === k,
      removed: p.removed,
    }));
  }

  // ---- applying an action ---------------------------------------------------------
  function apply(state, seat, action) {
    if (!action || typeof action !== 'object' || !Object.prototype.hasOwnProperty.call(H, action.t)) return { ok: false, why: 'Unknown action' };
    if (state.phase === 'over') return { ok: false, why: 'The game is over' };
    if (seat !== -1 && !live(state, seat)) return { ok: false, why: 'Not a player' };
    if ((seat === -1) !== TABLE.includes(action.t)) return { ok: false, why: seat === -1 ? 'Only players can do that' : 'Only the tablet can do that' };
    const s = clone(state);
    const out = H[action.t](s, seat, action);
    if (typeof out === 'string') return { ok: false, why: out };
    out.push(...checkWin(s));
    for (const k of Object.keys(state)) delete state[k];
    Object.assign(state, s);
    return { ok: true, events: out };
  }

  const RULES = { RES, BANK, WIN, PIECES, COST, DECK, EXPANSIONS, newGame, apply, spots, setupSeat, actor, rates, roadLength, longestPath, score, view, badges };
  if (typeof module === 'object' && module.exports) module.exports = RULES;
  else root.RULES = RULES;
})(this);
