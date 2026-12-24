// Settlers — the rules, shared by the tablet (which runs the game), the CPU players
// and the tests. No browser code here.
//
// The whole game is one plain JSON object (see newGame), so it can be saved after
// every move and resumed. Everything random comes from state.rng.
//
//   newGame(opts)              a fresh game: { seats: 2..6, layout, tokens, seed, expansions, win }
//                              expansions: { fiveSix: true } plays on the big island
//                              win: points to win, if not the usual number
//                              with a bigger bank, more development cards and a
//                              building window after every turn; { seafarers: true }
//                              plays the base island out at sea, with ships, fog-covered
//                              islets, gold and the pirate (see EXPANSIONS)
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
  const CITIES = root.CITIES || (typeof require === 'function' ? require('./cities.js') : null);
  const EXPLORERS = root.EXPLORERS || (typeof require === 'function' ? require('./explorers.js') : null);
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
    ship: { wood: 1, wool: 1 },
    bridge: { wood: 1, brick: 2 },
    ...EXPLORERS.COST, // port, caravel, settler, crew
  };
  const FIGHT = { wool: 1, ore: 1 }; // what it takes to capture a raider
  const DECK = { knight: 14, victoryPoint: 5, roadBuilding: 2, yearOfPlenty: 2, monopoly: 2 };

  // what each expansion changes. The lobby lists them (in EXPANSIONS order) as
  // boxes to tick; newGame reads the ticked ones.
  //   fiveSix   5-6 players: the big island (30 tiles, 11 harbors), 24 of each card in
  //             the bank, 9 more development cards, and after each turn a building
  //             window: everyone else who can afford a settlement, a city or a card may
  //             build it, all at once (roads and ships wait for their own turn). The
  //             tablet closes the window after a few seconds (closeWindow).
  //   seafarers the base island out in open sea (BOARD.graph('sea')). Ships (wood + wool)
  //             are roads on the water; one open-ended ship may move each turn. Fog covers
  //             the islets round the island: a road or ship touching a fog tile turns it
  //             over (a land tile pays its finder one card). Gold tiles pay any resource
  //             the player picks. On a 7 the roller moves the robber or the pirate, who
  //             blocks ships round his sea tile and robs their owners. A first settlement
  //             on each new island is worth 2 more points; 12 points win. With 5-6 players
  //             it is the big island out at sea (BOARD.graph('bigsea')).
  // Our own small takes on Traders & Barbarians, all on the home island:
  //   fishermen fishing grounds on the coast (board.grounds) and a lake in place of the
  //             desert pay fish, kept as a number per seat and spent with the 'fish' action
  //             (FISH_COST). One draw in 30 is the old boot: its holder needs 1 more point
  //             to win, and may pass it to someone doing at least as well.
  //   rivers    board.rivers cross some edges, where only bridges go (a bridge is a road in
  //             s.roads that is also in s.bridges). Building on a river tile earns coins;
  //             2 coins buy a card, twice a turn; the richest (3 or more) has 1 point.
  //   caravans  each settlement or city sends a camel (phase 'caravan') to lengthen one of
  //             three trails out of board.camp. Roads beside camels count double for the
  //             longest road; a building between two camels is worth 1 more point.
  //   raids     each settlement, city and 7 lands a raider on a coast tile. Two stop it
  //             paying. 'fight' captures one beside your building; 3 captured are a point.
  //   harbormaster  the most harbor points (settlement 1, city 2; 3 or more) is worth 2.
  // And two that change how the game is played:
  //   cities    Cities & Knights: commodities, city improvements, knights, the barbarians and
  //             progress cards in place of the development cards. All of it is in cities.js.
  //             The second building of the setup is a city.
  //   explorers Explorers: ports, caravels and what lies under two wide banks of fog. No robber,
  //             cities or development cards. All of it is in explorers.js.
  //   friendly  the robber (and pirate) may not go where they would touch another player who
  //             has no more points than everyone starts with (2, or 3 with cities).
  const EXPANSIONS = [
    { id: 'fiveSix', name: 'Expansion', blurb: 'A bigger island for 2 to 6 players, and everyone may build between turns.' },
    { id: 'seafarers', name: 'Seafarers', blurb: 'Sail ships to islands hidden in the fog, find gold, and dodge the pirate. 2 more points to win.' },
    { id: 'fishermen', name: 'Fishermen', blurb: 'Fish from the coast and the lake, and spend your catch on favours. Beware the old boot.' },
    { id: 'rivers', name: 'Rivers', blurb: 'Bridge the rivers and earn coins along their banks. The richest player gets a point.' },
    { id: 'caravans', name: 'Caravans', blurb: 'Every new building sends a camel out from the desert. Build along the trail. 1 more point to win.' },
    { id: 'raids', name: 'Barbarian raids', blurb: 'Raiders land on the coast and stop tiles paying. Capture them for points. 1 more point to win.' },
    { id: 'harbormaster', name: 'Harbormaster', blurb: '2 points for the most harbor buildings. 1 more point to win.' },
    { id: 'cities', name: 'Cities & Knights', blurb: 'Improve cities, raise knights and hold off the barbarians. Progress cards replace dev cards. 3 more points to win.' },
    { id: 'explorers', name: 'Explorers', blurb: 'Sail settlers and crews into the fog. Raid pirate lairs, bring home fish and spices. 7 more points to win.' },
    { id: 'friendly', name: 'Friendly Robber', blurb: 'The robber leaves players alone until they have more than their starting points.' },
  ];
  const FIVE_SIX = { bank: 24, deck: { knight: 6, roadBuilding: 1, yearOfPlenty: 1, monopoly: 1 } };
  const SEA = { win: 12, ships: 15, bonus: 2 };
  const FISH_COST = { robber: 2, steal: 3, bank: 4, road: 5, dev: 7 };
  const FISH_BAG = 30;       // draws until the old boot is sure to have turned up
  const BRIDGES = 3;
  const COINS = { build: 1, bridge: 3, price: 2, trades: 2, baron: 3 };
  const CAMELS = 22;
  const RAID = { full: 2, trophies: 3 };
  const HARBOR = { min: 3, points: 2 };
  // points to win: 10, or 12 at sea, 7 more with Explorers, 3 more with Cities & Knights, and 1 more for each expansion that hands out more points
  const winFor = (ex) => (ex.seafarers ? SEA.win : WIN) + (ex.explorers ? EXPLORERS.WIN - WIN : 0) + ['caravans', 'raids', 'harbormaster'].filter((x) => ex[x]).length + (ex.cities ? CITIES.POINTS : 0);
  // the lobby may pick any number in this range instead
  const GOAL = { min: 5, max: 50 };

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
    const sea = !!ex.seafarers;
    const r = BOARD.rng(opts.seed >>> 0);
    // expansions stack: Seafarers puts whichever island is played (3-4 or 5-6) out at sea
    // (Explorers has a wider sea of its own, with or without Seafarers)
    const size = ex.explorers ? (big ? 'bigvoyage' : 'voyage') : sea ? (big ? 'bigsea' : 'sea') : big ? 'big' : 'base';
    const layout = BOARD.makeLayout({ layout: opts.layout, tokens: opts.tokens, size }, r);
    const fog = layout.hidden || null;
    delete layout.hidden;
    BOARD.addVariants(layout, ex, r);
    const deck = [];
    for (const [card, k] of Object.entries(DECK)) for (let i = 0; i < k + (big ? FIVE_SIX.deck[card] || 0 : 0); i++) deck.push(card);
    const bank = big ? FIVE_SIX.bank : BANK;
    const s = {
      seats: Array.from({ length: n }, () => ({
        hand: hand0(), devs: [], newDevs: [], knights: 0, removed: false,
        pieces: Object.assign({}, PIECES, sea ? { ship: SEA.ships } : {}, ex.rivers ? { bridge: BRIDGES } : {}),
        islands: [], // Seafarers: a hex of each new island this seat has settled (2 points each)
        fish: 0, coins: 0, trophies: 0,
      })),
      board: layout,
      buildings: {},
      roads: {},
      bank: { wood: bank, brick: bank, wool: bank, grain: bank, ore: bank },
      expansions: Object.assign({}, ...EXPANSIONS.map((x) => ({ [x.id]: !!ex[x.id] }))),
      win: opts.win || winFor(ex),
      boot: null,       // Fishermen: who has the old boot
      fishLeft: FISH_BAG, // draws left before the boot must turn up
      bridges: {},      // Rivers: the roads that are bridges, edge -> seat
      baron: null,      // the richest seat
      coinTrades: 0,    // coins spent on cards this turn (times)
      camels: [],       // Caravans: the edges with a camel
      trails: ex.caravans ? trailHeads(layout) : [], // the corner each of the three trails has reached
      afterCaravan: 'main',
      raids: {},        // Barbarian raids: hex -> raiders on it
      harbormaster: null,
      special: null, // the building window between turns: { open: [seats still building], by: last builder }
      ships: {},     // Seafarers: edge -> seat
      fog: fog,      // Seafarers: what the fog still hides, { terrain: [], tokens: [] } (never shown)
      newShips: [],  // ships built this turn (they can't move yet)
      shipMoved: false,
      gold: {},      // seat -> gold cards still to pick
      afterGold: 'main',
      deck,
      phase: 'setup',
      turn: 0,
      setup: { index: 0, step: 'settlement', last: null },
      dice: null,
      owed: {},
      victims: [],
      robbed: {},   // seat -> times the robber has stolen from or sat on them (CPUs spread it around)
      afterRobber: 'main',
      afterDiscard: 'robber',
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
    if (ex.cities) CK.start(s, big);
    if (ex.explorers) EX.start(s);
    return s;
  }

  // the caravans leave from every other corner of the camp, whichever three have more ways out
  function trailHeads(board) {
    const g = BOARD.homeGraph(board.size);
    const camp = g.hexes[board.camp];
    const ways = (v) => g.vertices[v].edges.filter((e) => !camp.edges.includes(e)).length;
    const sets = [0, 1].map((k) => camp.vertices.filter((v, i) => i % 2 === k));
    const sum = (vs) => vs.reduce((n, v) => n + ways(v), 0);
    return sum(sets[1]) > sum(sets[0]) ? sets[1] : sets[0];
  }

  // ---- where things may go --------------------------------------------------------
  const buildingAt = (s, v) => s.buildings[v] || null;
  const live = (s, seat) => Number.isInteger(seat) && seat >= 0 && seat < s.seats.length && !s.seats[seat].removed;
  const on = (s, id) => !!(s.expansions && s.expansions[id]);
  const isSea = (s) => !!(s.expansions && s.expansions.seafarers);
  const shipsOf = (s) => s.ships || {};
  const land = (s, h) => BOARD.isLand(s.board.terrain[h]);
  const water = (s, h) => BOARD.isWater(s.board.terrain[h]);
  // a road needs land on one side of its edge (always so on the plain islands)
  const roadOk = (s, e) => G(s).edges[e].hexes.some((h) => land(s, h));
  // Rivers: the edges a river runs across take a bridge, nothing else
  const riverEdge = (s, e) => !!s.board.rivers && s.board.rivers.some((r) => r.edges.includes(e));
  const riverHex = (s, h) => !!s.board.rivers && s.board.rivers.some((r) => r.hexes.includes(h));
  // a ship needs water on one side (the board's outer rim counts as water), and the
  // pirate blocks the six edges round his tile
  // (Explorers: anybody's pirate but that of whoever's turn it is)
  const pirateIn = (s, hx) => hx.some((h) => h === s.board.pirate || (on(s, 'explorers') && EX.foeAt(s, s.turn, h)));
  function shipOk(s, e) {
    const hx = G(s).edges[e].hexes;
    if (pirateIn(s, hx)) return false;
    return hx.length < 2 || hx.some((h) => !land(s, h));
  }
  const taken = (s, e) => s.roads[e] !== undefined || shipsOf(s)[e] !== undefined;
  const onLand = (s, v) => G(s).vertices[v].hexes.some((h) => land(s, h));

  function roomFor(s, v) {
    if (buildingAt(s, v) || (s.men && s.men[v])) return false; // (a knight takes up its corner)
    return G(s).vertices[v].adj.every((a) => !buildingAt(s, a));
  }

  // can `seat` extend a road out of corner v? (its own building, or its own road
  // arriving there without an opponent's building in the way). Ships don't count:
  // a road and a ship only join at a settlement or city.
  function reaches(s, seat, v, except) {
    const b = buildingAt(s, v);
    if (b) return b.seat === seat;
    if (CK.barred(s, seat, v)) return false;
    return G(s).vertices[v].edges.some((e) => e !== except && s.roads[e] === seat);
  }
  // the same for a ship: its own building, or its own ship
  function sails(s, seat, v, except) {
    const b = buildingAt(s, v);
    if (b) return b.seat === seat;
    if (CK.barred(s, seat, v)) return false;
    return G(s).vertices[v].edges.some((e) => e !== except && shipsOf(s)[e] === seat);
  }

  // setup: the roads that could go with a settlement on corner v
  const setupRoads = (s, v) => G(s).vertices[v].edges.filter((e) => !taken(s, e) && roadOk(s, e) && !riverEdge(s, e));

  function spots(s, seat, kind) {
    if (s.phase === 'setup') {
      // Seafarers: everyone starts on the home island
      // (Explorers: the first building is a port, so it goes on the coast)
      if (kind === 'settlement') return G(s).vertices.filter((v) => roomFor(s, v.id) && v.hexes.some((h) => G(s).home[h] && land(s, h)) && (setupPiece(s) !== 'port' || EX.byWater(s, v.id))).map((v) => v.id);
      if (kind === 'road') return s.setup.last === null ? [] : setupRoads(s, s.setup.last);
      return [];
    }
    if (kind in CITIES.TAP) return CK.where(s, seat, kind);
    if (kind in EXPLORERS.TAP) return EX.where(s, seat, kind);
    if (kind === 'camel') return camelSpots(s);
    if (kind === 'fight') return fightSpots(s, seat);
    if (kind === 'road' || kind === 'bridge') {
      return G(s).edges.filter((e) => !taken(s, e.id) && roadOk(s, e.id) && riverEdge(s, e.id) === (kind === 'bridge') && e.v.some((v) => reaches(s, seat, v, e.id))).map((e) => e.id);
    }
    if (kind === 'ship') {
      if (!isSea(s)) return [];
      return G(s).edges.filter((e) => !taken(s, e.id) && shipOk(s, e.id) && e.v.some((v) => sails(s, seat, v, e.id))).map((e) => e.id);
    }
    if (kind === 'settlement') {
      return G(s).vertices.filter((v) => roomFor(s, v.id) && onLand(s, v.id) && v.edges.some((e) => s.roads[e] === seat || shipsOf(s)[e] === seat)).map((v) => v.id);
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

  // what goes down now: a settlement, or the port Explorers starts with, or the city Cities &
  // Knights has for the second one
  function setupPiece(s) {
    if (s.setup.index < s.seats.length) return on(s, 'explorers') ? 'port' : 'settlement';
    return on(s, 'cities') ? 'city' : 'settlement';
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
    const piece = setupPiece(s);
    s.buildings[a.v] = { seat, kind: piece };
    s.seats[seat].pieces[piece]--;
    const gains = hand0();
    if (s.setup.index >= s.seats.length) {
      for (const h of G(s).vertices[a.v].hexes) {
        const res = BOARD.RESOURCE_OF[s.board.terrain[h]];
        if (res && s.bank[res] > 0) { s.bank[res]--; s.seats[seat].hand[res]++; gains[res]++; }
      }
    }
    s.setup.step = 'road';
    s.setup.last = a.v;
    return [{ t: 'build', seat, piece, at: a.v, setup: true }, { t: 'gains', gains: { [seat]: gains } }].concat(piece === 'port' ? EX.firstPort(s, seat, a.v) : [], earnCoins(s, seat, 'settlement', a.v), on(s, 'explorers') ? harborsChanged(s) : []);
  };

  H.placeRoad = (s, seat, a) => {
    if (s.phase !== 'setup' || s.setup.step !== 'road') return 'Not time to place a road';
    if (seat !== setupSeat(s)) return 'Not your turn';
    if (!spots(s, seat, 'road').includes(a.e)) return 'The road has to touch the settlement you just placed';
    s.roads[a.e] = seat;
    s.seats[seat].pieces.road--;
    nextSetup(s);
    return [{ t: 'build', seat, piece: 'road', at: a.e }].concat(earnCoins(s, seat, 'road', a.e));
  };

  // ---- dice, production, 7s and the robber ----------------------------------------
  // every kind of card a hand can hold: commodities only exist with Cities & Knights
  const KINDS = RES.concat(CITIES.COM);
  const count = (hand) => KINDS.reduce((n, r) => n + (hand[r] || 0), 0);
  const isTurn = (s, seat) => seat === s.turn;
  // the building window between turns (5-6 players): may this seat build now?
  const builder = (s, seat) => s.phase === 'special' && !!s.special && s.special.open.includes(seat);
  // what may be built in the window: no roads, ships or bridges, which could cut
  // off someone's path out of turn
  const WINDOW = ['settlement', 'city', 'port'];
  // who acts now: the setup player or whoever's turn it is. In the building window
  // several people act at once, so nobody does (null) until one of them has a camel to
  // place for what they built.
  function actor(s) {
    if (s.phase === 'setup') return setupSeat(s);
    if (s.phase === 'tasks') return CK.actor(s);
    if (s.special) return s.phase === 'special' ? null : s.special.by;
    return s.turn;
  }

  // everyone who may act now: those owing a discard or a gold pick, everyone in the
  // building window, and the actor
  function acting(s) {
    const out = Object.keys(s.owed || {}).concat(Object.keys(s.gold || {})).map(Number);
    if (s.phase === 'special' && s.special) out.push(...s.special.open);
    if (s.phase === 'tasks') out.push(...s.tasks.map((t) => t.seat));
    const a = actor(s);
    if (a !== null) out.push(a);
    return [...new Set(out)];
  }

  // pay out a roll. A resource the bank can't cover for everyone owed goes to
  // nobody, unless only one player is owed it: they get what's left.
  function produce(s, sum) {
    const owed = {}; // res -> seat -> n
    G(s).hexes.forEach((h) => {
      if (s.board.tokens[h.id] !== sum || h.id === s.board.robber || overrun(s, h.id)) return;
      const gold = s.board.terrain[h.id] === 'gold';
      const res = BOARD.RESOURCE_OF[s.board.terrain[h.id]];
      for (const v of h.vertices) {
        const b = buildingAt(s, v);
        if (!b || s.seats[b.seat].removed) continue;
        if (gold) { s.gold[b.seat] = (s.gold[b.seat] || 0) + (b.kind === 'city' ? 2 : 1); continue; }
        if (!res) continue;
        const owe = (kind, n) => { owed[kind] = owed[kind] || {}; owed[kind][b.seat] = (owed[kind][b.seat] || 0) + n; };
        // Cities & Knights: these cities pay a commodity in place of the second card
        const com = on(s, 'cities') && b.kind === 'city' ? CITIES.FROM[s.board.terrain[h.id]] : null;
        owe(res, b.kind === 'city' && !com ? 2 : 1);
        if (com) owe(com, 1);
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
        gains[k][res] = (gains[k][res] || 0) + n;
      }
    }
    return gains;
  }

  H.roll = (s, seat) => {
    if (s.phase !== 'roll') return 'Not time to roll';
    if (!isTurn(s, seat)) return 'Not your turn';
    const dice = s.fixed || [rint(s, 6) + 1, rint(s, 6) + 1];
    s.dice = dice;
    if (!on(s, 'cities')) return settle(s, 'dice');
    // Cities & Knights: the event die comes first (the barbarians, progress cards), and what
    // it leaves to be settled is settled before the roll pays out
    const events = CK.rollEvent(s, seat, dice);
    s.fixed = null;
    if (s.phase === 'tasks') return [{ t: 'dice', seat, dice, gains: {}, event: s.event }].concat(events);
    const out = settle(s, 'dice');
    out[0].event = s.event;
    return out.concat(events);
  };

  // what the rolled number does: tiles pay out, or a 7. `t` names the event: 'dice', or
  // 'payout' when it comes some time after the dice themselves
  function settle(s, t) {
    const dice = s.dice, seat = s.turn;
    const sum = dice[0] + dice[1];
    if (sum !== 7) {
      s.gold = {};
      const gains = produce(s, sum);
      s.phase = 'main';
      const gold = Object.assign({}, s.gold);
      const ev = { t, seat, dice, gains, gold };
      // the Aqueduct: whoever a roll pays nothing takes any one resource
      if (on(s, 'cities')) {
        s.aqueduct = s.seats.map((p, k) => k).filter((k) => live(s, k) && s.seats[k].levels.science >= 3 && !gains[k] && !gold[k] && goldLeft(s) > 0);
        for (const k of s.aqueduct) s.gold[k] = 1;
        ev.aqueduct = s.aqueduct.slice();
      }
      startGold(s, 'main');
      const caught = landFish(s, sum);
      if (caught) ev.fish = caught.fish;
      return [ev].concat(caught && caught.boot !== null ? [{ t: 'boot', to: caught.boot, from: null }] : [], EX.rolled(s, sum, ev));
    }
    s.owed = {};
    s.seats.forEach((p, k) => { if (!p.removed && count(p.hand) > CK.limit(s, k)) s.owed[k] = Math.floor(count(p.hand) / 2); });
    s.afterRobber = 'main';
    // (the robber doesn't stir until the barbarians have attacked once)
    s.afterDiscard = on(s, 'cities') && !s.landed ? 'main' : 'robber';
    s.phase = Object.keys(s.owed).length ? 'discard' : s.afterDiscard;
    return [{ t, seat, dice, gains: {} }].concat(landRaider(s));
  }

  // a set of cards { res: n } that `hand` holds; returns its size, or -1
  function cardsOk(cards, hand) {
    if (!cards || typeof cards !== 'object') return -1;
    let n = 0;
    for (const [r, k] of Object.entries(cards)) {
      if (!KINDS.includes(r) || !Number.isInteger(k) || k < 0 || (hand && k > (hand[r] || 0))) return -1;
      n += k;
    }
    return n;
  }
  function move(cards, from, to) {
    for (const [r, k] of Object.entries(cards)) if (k) { from[r] -= k; to[r] += k; }
  }

  function doneDiscarding(s) {
    if (s.phase === 'discard' && !Object.keys(s.owed).length) s.phase = s.afterDiscard || 'robber';
  }

  H.discard = (s, seat, a) => {
    if (s.phase !== 'discard' || !s.owed[seat]) return "You don't need to discard";
    if (cardsOk(a.cards, s.seats[seat].hand) !== s.owed[seat]) return `Pick exactly ${s.owed[seat]} of your cards`;
    move(a.cards, s.seats[seat].hand, s.bank);
    delete s.owed[seat];
    doneDiscarding(s);
    return [{ t: 'discard', seat, n: cardsOk(a.cards) }];
  };

  // ---- gold (Seafarers): pick any resource for each gold card owed -----------------
  // the gold owed can't be more than the bank holds
  function goldLeft(s) { return RES.reduce((n, r) => n + s.bank[r], 0); }
  function startGold(s, back) {
    for (const k of Object.keys(s.gold)) if (!s.gold[k] || s.seats[k].removed) delete s.gold[k];
    if (!Object.keys(s.gold).length) return;
    s.afterGold = back;
    s.phase = 'gold';
  }
  function doneGold(s) {
    if (s.phase === 'gold' && !Object.keys(s.gold).length) s.phase = s.afterGold || 'main';
  }

  H.pickGold = (s, seat, a) => {
    if (s.phase !== 'gold' || !s.gold[seat]) return 'No gold to pick';
    const want = Math.min(s.gold[seat], goldLeft(s));
    const n = cardsOk(a.cards, s.bank);
    if (n < 0) return "The bank doesn't have those";
    if (n !== want || CITIES.COM.some((c) => a.cards[c])) return `Pick ${want} resource card${want === 1 ? '' : 's'}`;
    move(a.cards, s.bank, s.seats[seat].hand);
    delete s.gold[seat];
    doneGold(s);
    return [{ t: 'gold', seat, cards: clean(a.cards) }];
  };

  // who the robber (on land) or the pirate (at sea) can take from: buildings round a land
  // tile, ships round a sea tile
  function victimsAt(s, hex, thief) {
    const out = [];
    const add = (k) => { if (k !== thief && !s.seats[k].removed && count(s.seats[k].hand) > 0 && !out.includes(k)) out.push(k); };
    if (land(s, hex)) {
      for (const v of G(s).hexes[hex].vertices) { const b = buildingAt(s, v); if (b) add(b.seat); }
    } else {
      beside(s, hex).forEach(add);
    }
    return out.sort((x, y) => x - y);
  }

  // where the robber may go (with Explorers there are only the pirates, and the seat moves its own): any other land tile; with Seafarers the pirate may go to any
  // other sea tile instead (never under the fog)
  function robberSpots(s) {
    const all = G(s).hexes.map((h) => h.id).filter((h) => {
      const t = s.board.terrain[h];
      if (on(s, 'explorers')) return BOARD.isWater(t) && EX.pirateAt(s, h) === null;
      if (t === 'sea') return isSea(s) && !s.bishop && h !== s.board.pirate;
      return BOARD.isLand(t) && h !== s.board.robber;
    });
    if (!on(s, 'friendly')) return all;
    const kind = all.filter((h) => !beside(s, h).some((k) => k !== s.turn && live(s, k) && sheltered(s, k)));
    return kind.length ? kind : all;
  }
  // Friendly Robber: a player still on their starting points
  const sheltered = (s, seat) => score(s, seat) <= 2 + (on(s, 'cities') ? 1 : 0) + (on(s, 'explorers') ? 1 : 0);
  // whose buildings touch a tile; at sea, whose ships are round it, caravels on it or ports beside it
  function beside(s, h) {
    const own = land(s, h) ? G(s).hexes[h].vertices.map((v) => buildingAt(s, v)).filter(Boolean).map((b) => b.seat)
      : G(s).hexes[h].edges.map((e) => shipsOf(s)[e]).filter((k) => k !== undefined).concat((s.caravels || []).filter((c) => c.hex === h).map((c) => c.seat), s.seats.map((p, k) => k).filter((k) => on(s, 'explorers') && EX.quay(s, k, h)));
    return [...new Set(own)];
  }

  H.moveRobber = (s, seat, a) => {
    if (s.phase !== 'robber') return 'Not time to move the robber';
    if (!isTurn(s, seat)) return 'Not your turn';
    if (!Number.isInteger(a.hex) || a.hex < 0 || a.hex >= G(s).hexes.length) return 'No such hex';
    if (!robberSpots(s).includes(a.hex)) return a.hex === s.board.robber || a.hex === s.board.pirate ? 'The robber has to move to a different hex' : "The robber can't go there";
    const pirate = !land(s, a.hex);
    if (on(s, 'explorers')) s.pirates[seat] = a.hex; else if (pirate) s.board.pirate = a.hex; else s.board.robber = a.hex;
    s.robbed = s.robbed || {};
    for (const k of beside(s, a.hex)) if (k !== seat) s.robbed[k] = (s.robbed[k] || 0) + 1;
    s.victims = victimsAt(s, a.hex, seat);
    const out = [{ t: pirate ? 'pirate' : 'robber', seat, hex: a.hex }];
    if (s.bishop) {
      // the Bishop takes a card from everyone there at once
      s.bishop = false;
      for (const k of s.victims.splice(0)) out.push(snatch(s, k, seat, rint(s, count(s.seats[k].hand))));
    }
    s.phase = s.victims.length ? 'steal' : s.afterRobber;
    return out;
  };

  H.steal = (s, seat, a) => {
    if (s.phase !== 'steal') return 'Not time to steal';
    if (!isTurn(s, seat)) return 'Not your turn';
    if (!s.victims.includes(a.victim)) return "You can't steal from them";
    const ev = snatch(s, a.victim, seat, Number.isInteger(a.pick) ? a.pick : 0);
    s.victims = [];
    s.phase = s.afterRobber;
    return [ev];
  };
  // the victim's cards, face down in a shuffled row; the thief picks one
  function snatch(s, victim, seat, pick) {
    const row = rshuffle(s, KINDS.flatMap((r) => Array(s.seats[victim].hand[r] || 0).fill(r)));
    const res = row[((pick % row.length) + row.length) % row.length];
    s.seats[victim].hand[res]--;
    s.seats[seat].hand[res]++;
    return { t: 'steal', from: victim, to: seat, res };
  }

  // ---- building and bank trades -----------------------------------------------------
  const afford = (hand, cost) => Object.entries(cost).every(([r, k]) => hand[r] >= k);

  const route = (piece) => piece === 'road' || piece === 'ship';
  const track = (piece) => route(piece) || piece === 'bridge'; // anything that makes a road longer

  H.build = (s, seat, a) => {
    const free = s.phase === 'roadBuilding' && route(a.piece);
    if (s.phase === 'special') {
      if (!builder(s, seat)) return "You can't build in this window";
      if (!WINDOW.includes(a.piece)) return 'Roads and ships wait for your own turn';
      s.special.by = seat;
      if (!s.special.built.includes(seat)) s.special.built.push(seat);
    }
    else if (s.phase !== 'main' && !free) return 'Roll the dice first';
    else if (!isTurn(s, seat)) return 'Not your turn';
    const p = s.seats[seat];
    if (!Object.prototype.hasOwnProperty.call(COST, a.piece) || a.piece === 'dev' || p.pieces[a.piece] === undefined) return 'Unknown piece';
    if (p.pieces[a.piece] <= 0) return `You have no ${a.piece}s left`;
    if (!free && !afford(p.hand, COST[a.piece])) return "You don't have the cards";
    if (!spots(s, seat, a.piece).includes(a.at)) return `A ${a.piece} can't go there`;
    if (!free) move(COST[a.piece], p.hand, s.bank);
    p.pieces[a.piece]--;
    let extra = [];
    if (a.piece === 'road') s.roads[a.at] = seat;
    else if (a.piece === 'bridge') { s.roads[a.at] = seat; s.bridges[a.at] = seat; }
    else if (a.piece === 'ship') { s.ships[a.at] = seat; s.newShips.push(a.at); }
    else if (a.piece === 'port') { s.buildings[a.at].kind = 'port'; p.pieces.settlement++; }
    else if (a.piece in EXPLORERS.TAP) extra = EX.buy(s, seat, a.piece, a.at);
    else if (a.piece === 'settlement') s.buildings[a.at] = { seat, kind: 'settlement' };
    else { s.buildings[a.at].kind = 'city'; p.pieces.settlement++; }
    if (a.piece === 'port') extra = EX.dockAll(s, seat);
    const events = [{ t: 'build', seat, piece: a.piece, at: a.at }].concat(extra);
    if (a.piece === 'settlement') events.push(...newIsland(s, seat, a.at));
    if (track(a.piece)) events.push(...discover(s, seat, a.at));
    if (free) freeRoadPlaced(s, seat);
    events.push(...roadsChanged(s));
    events.push(...earnCoins(s, seat, a.piece, a.at));
    if (['settlement', 'city', 'port'].includes(a.piece)) events.push(...cityBuilt(s));
    // gold found under the fog is picked first, then back to whatever comes next
    startGold(s, s.phase);
    return events;
  };

  // what a new settlement or city sets off
  function cityBuilt(s) {
    const events = harborsChanged(s).concat(landRaider(s));
    startCaravan(s);
    return events;
  }

  // ---- Seafarers: the fog, moving ships, new islands ---------------------------------
  // a road or ship touching a fog tile turns it over. Land pays its finder one card of
  // its resource (gold: one of their choice); open sea pays nothing.
  function discover(s, seat, e) {
    return !s.fog ? [] : G(s).edges[e].hexes.filter((h) => s.board.terrain[h] === 'fog').flatMap((h) => reveal(s, seat, h));
  }
  function reveal(s, seat, h) {
    const out = [];
    {
      const t = (s.fog.at ? s.fog.at[h] : s.fog.terrain.pop()) || 'sea';
      s.board.terrain[h] = t;
      const token = BOARD.numbered(t) ? s.fog.tokens.pop() || 0 : 0;
      s.board.tokens[h] = token;
      const ev = { t: 'discover', seat, hex: h, terrain: t, token, gains: null, gold: 0 };
      const res = BOARD.RESOURCE_OF[t];
      if (res && s.bank[res] > 0) { s.bank[res]--; s.seats[seat].hand[res]++; ev.gains = { [res]: 1 }; }
      if (t === 'gold' && goldLeft(s) > 0) { s.gold[seat] = (s.gold[seat] || 0) + 1; ev.gold = 1; }
      if (s.fog.at) { delete s.fog.at[h]; EX.found(s, h); }
      out.push(ev);
    }
    return out;
  }

  // the land tiles joined to hex h (one island)
  function islandOf(s, h) {
    const seen = new Set([h]);
    const queue = [h];
    while (queue.length) {
      const x = queue.shift();
      for (const n of G(s).hexes[x].neighbors) if (!seen.has(n) && land(s, n)) { seen.add(n); queue.push(n); }
    }
    return seen;
  }
  // a seat's first settlement on an island away from home is worth 2 more points
  function newIsland(s, seat, v) {
    if (!isSea(s)) return [];
    const h = G(s).vertices[v].hexes.find((x) => land(s, x));
    if (h === undefined || G(s).home[h]) return [];
    const isle = islandOf(s, h);
    const p = s.seats[seat];
    if (p.islands.some((x) => isle.has(x))) return [];
    p.islands.push(h);
    return [{ t: 'island', seat, at: v, hex: h }];
  }

  // a ship may move if it was not built this turn, the pirate isn't beside it, and one of
  // its ends is open: no building of its owner there and no other ship of theirs
  function movable(s, seat, e) {
    if (shipsOf(s)[e] !== seat || s.newShips.includes(e)) return false;
    if (pirateIn(s, G(s).edges[e].hexes)) return false;
    return G(s).edges[e].v.some((v) => {
      const b = buildingAt(s, v);
      if (b && b.seat === seat) return false;
      return !G(s).vertices[v].edges.some((x) => x !== e && shipsOf(s)[x] === seat);
    });
  }
  function moveSpots(s, seat) {
    if (!isSea(s) || s.phase !== 'main' || s.turn !== seat || s.shipMoved) return [];
    return Object.keys(shipsOf(s)).map(Number).filter((e) => movable(s, seat, e) && moveTargets(s, seat, e).length);
  }
  // where a ship could go once lifted off edge `from`
  function moveTargets(s, seat, from) {
    if (shipsOf(s)[from] !== seat) return [];
    delete s.ships[from];
    const out = spots(s, seat, 'ship').filter((e) => e !== from);
    s.ships[from] = seat;
    return out;
  }

  H.moveShip = (s, seat, a) => {
    if (!isSea(s)) return 'No ships in this game';
    if (s.phase !== 'main') return 'Roll the dice first';
    if (!isTurn(s, seat)) return 'Not your turn';
    if (s.shipMoved) return 'Only one ship can move each turn';
    if (!movable(s, seat, a.from)) return "That ship can't move";
    if (!moveTargets(s, seat, a.from).includes(a.to)) return "The ship can't go there";
    delete s.ships[a.from];
    s.ships[a.to] = seat;
    s.shipMoved = true;
    const events = [{ t: 'moveShip', seat, from: a.from, to: a.to }];
    events.push(...discover(s, seat, a.to));
    events.push(...roadsChanged(s));
    startGold(s, 'main');
    return events;
  };

  // ---- Fishermen: fish, and the old boot ----------------------------------------------
  // each building on a paying fishing ground or lake draws once (a city twice): 1, 2 or 3
  // fish, or the one old boot. Returns { fish: seat -> n, boot: seat or null }, or null.
  function landFish(s, sum) {
    if (!on(s, 'fishermen')) return null;
    const draws = [];
    const at = (v) => { const b = buildingAt(s, v); if (b && !s.seats[b.seat].removed) for (let i = 0; i < (b.kind === 'city' ? 2 : 1); i++) draws.push(b.seat); };
    for (const g of s.board.grounds) if (g.token === sum) g.v.forEach(at);
    if (BOARD.FISH.lake.includes(sum)) G(s).hexes.forEach((h) => { if (s.board.terrain[h.id] === 'lake' && h.id !== s.board.robber) h.vertices.forEach(at); });
    const out = { fish: {}, boot: null };
    for (const k of draws) {
      if (s.boot === null && s.fishLeft > 0 && rint(s, s.fishLeft--) === 0) { s.boot = k; s.fishLeft = 0; out.boot = k; continue; }
      const r = rint(s, 29);
      const n = r < 11 ? 1 : r < 21 ? 2 : 3;
      s.seats[k].fish += n;
      out.fish[k] = (out.fish[k] || 0) + n;
    }
    return out;
  }
  // where fish send the robber: a plain desert if there is one, or else the lake
  // (with Explorers it's everyone else's pirates that go, off the board)
  function robberHome(s) {
    if (on(s, 'explorers')) return null;
    const d = s.board.terrain.indexOf('desert');
    return d >= 0 ? d : s.board.terrain.indexOf('lake');
  }
  // what the seat could spend fish on right now
  function fishUses(s, seat) {
    if (!on(s, 'fishermen') || s.phase !== 'main' || s.turn !== seat) return [];
    const can = {
      robber: on(s, 'explorers') ? Object.keys(s.pirates).some((k) => +k !== seat) : s.board.robber !== robberHome(s),
      steal: s.seats.some((p, k) => k !== seat && !p.removed && count(p.hand) > 0),
      bank: goldLeft(s) > 0,
      road: freeSpots(s, seat),
      dev: s.deck.length > 0 || (on(s, 'cities') && CITIES.TRACK_IDS.some((d) => s.prog[d].length)),
    };
    return Object.keys(FISH_COST).filter((u) => can[u] && s.seats[seat].fish >= FISH_COST[u]);
  }

  H.fish = (s, seat, a) => {
    if (!on(s, 'fishermen')) return 'No fish in this game';
    if (s.phase !== 'main') return s.phase === 'roll' ? 'Roll the dice first' : 'Finish what you started first';
    if (!isTurn(s, seat)) return 'Not your turn';
    if (!Object.prototype.hasOwnProperty.call(FISH_COST, a.use)) return 'Pick what to spend fish on';
    const p = s.seats[seat], cost = FISH_COST[a.use];
    if (p.fish < cost) return `You need ${cost} fish`;
    if (!fishUses(s, seat).includes(a.use)) return "That wouldn't do anything now";
    const ev = { t: 'fish', seat, use: a.use, cost };
    const out = [ev];
    if (a.use === 'robber') { s.board.robber = robberHome(s); ev.hex = s.board.robber; if (on(s, 'explorers')) for (const k of Object.keys(s.pirates)) if (+k !== seat) delete s.pirates[k]; }
    else if (a.use === 'steal') {
      if (!live(s, a.victim) || a.victim === seat || !count(s.seats[a.victim].hand)) return 'Pick someone with cards';
      const hand = s.seats[a.victim].hand;
      const row = KINDS.flatMap((r) => Array(hand[r] || 0).fill(r));
      const res = row[rint(s, row.length)];
      hand[res]--; p.hand[res]++;
      out.push({ t: 'steal', from: a.victim, to: seat, res });
    } else if (a.use === 'bank') {
      if (!RES.includes(a.res)) return 'Pick a resource';
      if (s.bank[a.res] < 1) return `The bank is out of ${a.res}`;
      s.bank[a.res]--; p.hand[a.res]++;
      out.push({ t: 'gains', gains: { [seat]: { [a.res]: 1 } } });
    } else if (a.use === 'road') { s.freeRoads = 1; s.phase = 'roadBuilding'; }
    else if (on(s, 'cities')) {
      // a progress card from the deck of their choice
      if (!CITIES.TRACK_IDS.includes(a.deck) || !s.prog[a.deck].length) return 'Pick a deck';
      out.push(...CK.draw(s, seat, a.deck));
    } else { p.newDevs.push(s.deck.pop()); out.push({ t: 'buyDev', seat }); }
    p.fish -= cost;
    return out;
  };

  // the boot goes to anyone showing at least as many points as its holder
  function bootTo(s, seat) {
    if (!on(s, 'fishermen') || s.boot !== seat || s.phase !== 'main' || s.turn !== seat) return [];
    const mine = score(s, seat);
    return s.seats.map((p, k) => k).filter((k) => k !== seat && !s.seats[k].removed && score(s, k) >= mine);
  }
  H.passBoot = (s, seat, a) => {
    if (s.boot !== seat || !on(s, 'fishermen')) return "You don't have the old boot";
    if (s.phase !== 'main' || !isTurn(s, seat)) return 'You can pass the boot on your turn, after rolling';
    if (!bootTo(s, seat).includes(a.to)) return 'The boot can only go to someone with at least as many points as you';
    s.boot = a.to;
    return [{ t: 'boot', from: seat, to: a.to }];
  };

  // ---- Rivers: coins along the banks ----------------------------------------------------
  function earnCoins(s, seat, piece, at) {
    if (!on(s, 'rivers')) return [];
    const tiles = piece === 'settlement' ? G(s).vertices[at].hexes : piece === 'road' || piece === 'bridge' ? G(s).edges[at].hexes : [];
    if (!tiles.some((h) => riverHex(s, h))) return [];
    const n = piece === 'bridge' ? COINS.bridge : COINS.build;
    s.seats[seat].coins += n;
    return [{ t: 'coins', seat, n }].concat(baronChanged(s));
  }
  function baronChanged(s) {
    if (!on(s, 'rivers')) return [];
    const was = s.baron;
    s.baron = holder(was, s.seats.map((p) => (p.removed ? 0 : p.coins || 0)), COINS.baron);
    return s.baron === was ? [] : [{ t: 'baron', seat: s.baron, from: was }];
  }
  H.coinTrade = (s, seat, a) => {
    if (!on(s, 'rivers') && !on(s, 'explorers')) return 'No coins in this game';
    if (s.phase !== 'main') return 'Roll the dice first';
    if (!isTurn(s, seat)) return 'Not your turn';
    if (!RES.includes(a.get)) return 'Pick a resource';
    if (s.coinTrades >= COINS.trades) return `Coins buy ${COINS.trades} cards a turn at most`;
    if (s.seats[seat].coins < COINS.price) return `You need ${COINS.price} coins`;
    if (s.bank[a.get] < 1) return `The bank is out of ${a.get}`;
    s.seats[seat].coins -= COINS.price;
    s.coinTrades++;
    s.bank[a.get]--; s.seats[seat].hand[a.get]++;
    return [{ t: 'coinTrade', seat, n: COINS.price, get: a.get }].concat(baronChanged(s));
  };

  // ---- Caravans: a camel for every new settlement or city ---------------------------------
  const hasCamel = (s, e) => !!s.camels && s.camels.includes(e);
  // the edges that would lengthen a trail: over land, off the camp's own edges, and never
  // back to a corner some trail has already passed
  function camelSpots(s) {
    if (!on(s, 'caravans') || s.camels.length >= CAMELS) return [];
    const camp = G(s).hexes[s.board.camp];
    const seen = new Set(s.trails.concat(camp.vertices, s.camels.flatMap((e) => G(s).edges[e].v)));
    const out = new Set();
    for (const v of s.trails) {
      G(s).vertices[v].edges.forEach((e, i) => {
        if (!camp.edges.includes(e) && roadOk(s, e) && !hasCamel(s, e) && !seen.has(G(s).vertices[v].adj[i])) out.add(e);
      });
    }
    return [...out].sort((a, b) => a - b);
  }
  function startCaravan(s) {
    if (!camelSpots(s).length) return;
    s.afterCaravan = s.phase;
    s.phase = 'caravan';
  }
  H.placeCamel = (s, seat, a) => {
    if (s.phase !== 'caravan') return 'No camel to place';
    if (seat !== actor(s)) return 'Not your camel to place';
    if (!camelSpots(s).includes(a.e)) return "The camel can't go there";
    const k = s.trails.findIndex((v) => G(s).edges[a.e].v.includes(v));
    s.trails[k] = G(s).edges[a.e].v.find((v) => v !== s.trails[k]);
    s.camels.push(a.e);
    s.phase = s.afterCaravan;
    return [{ t: 'camel', seat, at: a.e }].concat(roadsChanged(s));
  };
  // a building with camels on two sides
  const onTrail = (s, v) => G(s).vertices[v].edges.filter((e) => hasCamel(s, e)).length >= 2;

  // ---- Barbarian raids --------------------------------------------------------------------
  const overrun = (s, h) => !!s.raids && (s.raids[h] || 0) >= RAID.full;
  function landRaider(s) {
    if (!on(s, 'raids')) return [];
    const open = BOARD.coastHexes(s.board.size).filter((h) => s.board.tokens[h] && !overrun(s, h));
    if (!open.length) return [];
    const hex = open[rint(s, open.length)];
    s.raids[hex] = (s.raids[hex] || 0) + 1;
    return [{ t: 'raid', hex, n: s.raids[hex] }];
  }
  // the raided tiles next to one of the seat's buildings
  function fightSpots(s, seat) {
    if (!on(s, 'raids')) return [];
    return Object.keys(s.raids).map(Number).filter((h) => G(s).hexes[h].vertices.some((v) => buildingAt(s, v) && buildingAt(s, v).seat === seat));
  }
  H.fight = (s, seat, a) => {
    if (!on(s, 'raids')) return 'No raiders in this game';
    if (s.phase !== 'main') return 'Roll the dice first';
    if (!isTurn(s, seat)) return 'Not your turn';
    if (!afford(s.seats[seat].hand, FIGHT)) return "You don't have the cards";
    if (!fightSpots(s, seat).includes(a.hex)) return 'No raiders there next to your buildings';
    move(FIGHT, s.seats[seat].hand, s.bank);
    if (--s.raids[a.hex] <= 0) delete s.raids[a.hex];
    s.seats[seat].trophies++;
    return [{ t: 'fight', seat, hex: a.hex, trophies: s.seats[seat].trophies, point: s.seats[seat].trophies % RAID.trophies === 0 }];
  };

  // ---- Harbormaster -----------------------------------------------------------------------
  function harborPoints(s, seat) {
    let n = 0;
    for (const h of G(s).harborSpots) for (const v of h.vertices) { const b = buildingAt(s, v); if (b && b.seat === seat) n += b.kind === 'settlement' ? 1 : 2; }
    return n;
  }
  function harborsChanged(s) {
    if (!on(s, 'harbormaster')) return [];
    const was = s.harbormaster;
    s.harbormaster = holder(was, s.seats.map((p, k) => (p.removed ? 0 : harborPoints(s, k))), HARBOR.min);
    return s.harbormaster === was ? [] : [{ t: 'harbormaster', seat: s.harbormaster, from: was }];
  }

  function rates(s, seat) {
    const out = { wood: 4, brick: 4, wool: 4, grain: 4, ore: 4 };
    let any = false;
    G(s).harborSpots.forEach((h, i) => {
      if (!h.vertices.some((v) => s.buildings[v] && s.buildings[v].seat === seat)) return;
      const kind = s.board.harbors[i];
      if (kind === 'any') { any = true; for (const r of RES) out[r] = Math.min(out[r], 3); } else out[kind] = 2;
    });
    return CK.rates(s, seat, out, any);
  }

  H.bankTrade = (s, seat, a) => {
    if (s.phase !== 'main') return 'Roll the dice first';
    if (!isTurn(s, seat)) return 'Not your turn';
    if (!CK.kinds(s).includes(a.give) || !CK.kinds(s).includes(a.get) || a.give === a.get) return 'Pick two different resources';
    const n = rates(s, seat)[a.give];
    if (s.seats[seat].hand[a.give] < n) return `You need ${n} ${a.give}`;
    if (s.bank[a.get] < 1) return `The bank is out of ${a.get}`;
    s.seats[seat].hand[a.give] -= n; s.bank[a.give] += n;
    s.seats[seat].hand[a.get]++; s.bank[a.get]--;
    return [{ t: 'bankTrade', seat, give: a.give, n, get: a.get }];
  };

  // ---- longest road, largest army, points -------------------------------------------
  // the longest trail of a seat's roads (and, with Seafarers, ships), never passing
  // through an opponent's building. A trail only changes from road to ship (or back)
  // at the seat's own settlement or city. An edge with a camel (Caravans) counts twice.
  const span = (s, e) => (hasCamel(s, e) ? 2 : 1);
  function trailKind(s, seat, e) {
    if (s.roads[e] === seat) return 'r';
    if (shipsOf(s)[e] === seat) return 's';
    return null;
  }
  function trailStarts(s, seat) {
    const starts = new Set();
    for (const e of Object.keys(s.roads)) if (s.roads[e] === seat) for (const v of G(s).edges[e].v) starts.add(v);
    for (const e of Object.keys(shipsOf(s))) if (shipsOf(s)[e] === seat) for (const v of G(s).edges[e].v) starts.add(v);
    return starts;
  }
  // someone else's building (or knight) on a corner cuts a road there
  const cut = (s, seat, v) => { const b = buildingAt(s, v); return (b && b.seat !== seat) || CK.barred(s, seat, v); };
  function roadLength(s, seat) {
    const blocked = (v) => cut(s, seat, v);
    const home = (v) => { const b = buildingAt(s, v); return b && b.seat === seat; };
    const used = new Set();
    const walk = (v, via) => {
      if (used.size && blocked(v)) return 0;
      let best = 0;
      const vx = G(s).vertices[v];
      for (let i = 0; i < vx.edges.length; i++) {
        const e = vx.edges[i];
        const k = trailKind(s, seat, e);
        if (!k || used.has(e) || (via && k !== via && !home(v))) continue;
        used.add(e);
        best = Math.max(best, span(s, e) + walk(vx.adj[i], k));
        used.delete(e);
      }
      return best;
    };
    let best = 0;
    for (const v of trailStarts(s, seat)) best = Math.max(best, walk(v, null));
    return best;
  }

  // the edges of a seat's longest trail, in order along it (for the longest-road cutscene)
  function longestPath(s, seat) {
    const blocked = (v) => cut(s, seat, v);
    const home = (v) => { const b = buildingAt(s, v); return b && b.seat === seat; };
    const used = [];
    let best = [], len = 0, most = 0;
    const walk = (v, via) => {
      if (len > most) { most = len; best = used.slice(); }
      if (used.length && blocked(v)) return;
      const vx = G(s).vertices[v];
      for (let i = 0; i < vx.edges.length; i++) {
        const e = vx.edges[i];
        const k = trailKind(s, seat, e);
        if (!k || used.includes(e) || (via && k !== via && !home(v))) continue;
        used.push(e); len += span(s, e);
        walk(vx.adj[i], k);
        used.pop(); len -= span(s, e);
      }
    };
    for (const v of trailStarts(s, seat)) walk(v, null);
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
    for (const [v, b] of Object.entries(s.buildings)) {
      if (b.seat !== seat) continue;
      n += b.kind === 'settlement' ? 1 : 2;
      if (on(s, 'caravans') && onTrail(s, +v)) n += 1;
    }
    if (on(s, 'rivers') && s.baron === seat) n += 1;
    if (on(s, 'raids')) n += Math.floor(s.seats[seat].trophies / RAID.trophies);
    if (on(s, 'harbormaster') && s.harbormaster === seat) n += HARBOR.points;
    n += CK.points(s, seat) + EX.points(s, seat);
    if (s.longest === seat) n += 2;
    if (s.army === seat) n += 2;
    if (s.seats[seat].islands) n += SEA.bonus * s.seats[seat].islands.length;
    if (opts && opts.hidden) {
      const p = s.seats[seat];
      n += p.devs.concat(p.newDevs).filter((c) => c === 'victoryPoint').length;
    }
    return n;
  }

  // the points a seat needs: the old boot asks for one more
  const winAt = (s, seat) => (s.win || WIN) + (on(s, 'fishermen') && s.boot === seat ? 1 : 0);

  // you only win on your own turn
  function checkWin(s) {
    if (s.phase === 'setup' || s.special || s.phase === 'over' || s.seats[s.turn].removed) return [];
    if (score(s, s.turn, { hidden: true }) < winAt(s, s.turn)) return [];
    s.phase = 'over';
    s.winner = s.turn;
    return [{ t: 'win', seat: s.turn }];
  }

  // ---- development cards -------------------------------------------------------------
  H.buyDev = (s, seat) => {
    if (s.phase === 'special') {
      if (!builder(s, seat)) return "You can't build in this window";
      if (!s.special.built.includes(seat)) s.special.built.push(seat);
    } else if (s.phase !== 'main') return 'Roll the dice first';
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
      // with Seafarers the free pieces may be ships too
      s.freeRoads = Math.min(2, p.pieces.road + (p.pieces.ship || 0));
      if (s.freeRoads && freeSpots(s, seat)) s.phase = 'roadBuilding';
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

  // is there anywhere left for a free road (or ship)?
  function freeSpots(s, seat) {
    const p = s.seats[seat];
    return (p.pieces.road > 0 && spots(s, seat, 'road').length > 0) || ((p.pieces.ship || 0) > 0 && spots(s, seat, 'ship').length > 0);
  }
  function freeRoadPlaced(s, seat) {
    s.freeRoads--;
    if (s.freeRoads <= 0 || !freeSpots(s, seat)) { s.freeRoads = 0; s.phase = 'main'; }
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
  const overlap = (x, y) => KINDS.some((r) => (x[r] || 0) > 0 && (y[r] || 0) > 0);
  const findOffer = (s, id) => s.offers.find((o) => o.id === id) || null;

  function newOffer(s, from, give, get, to) {
    if (!someCards(give) || !someCards(get)) return 'A trade needs cards on both sides';
    if (overlap(give, get)) return "Don't trade a resource for itself";
    if (cardsOk(give, s.seats[from].hand) < 0) return "You don't have those cards";
    if (Object.keys(clean(get)).some((r) => !CK.kinds(s).includes(r))) return 'Those cards are not in this game';
    const o = { id: s.nextOffer++, from, give: clean(give), get: clean(get), to, answers: {} };
    for (const k of to) o.answers[k] = null;
    s.offers.push(o);
    return [{ t: 'offer', offer: o.id, from, to }];
  }
  function clean(c) { const out = {}; for (const r of KINDS) if (c[r]) out[r] = c[r]; return out; }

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
  // cards bought this turn (or in the building window) can be played from the next turn on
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
    s.gold = {};
    s.newShips = [];
    s.shipMoved = false;
    s.coinTrades = 0;
    CK.newTurn(s);
    EX.newTurn(s);
    s.turn = firstLive(s, (s.turn + 1) % s.seats.length);
    s.phase = 'roll';
    s.turnNo++;
  }

  // can this seat use the building window: a settlement or city it can pay for and
  // place, or a development card it can buy?
  function canWindow(s, seat) {
    if (seat === s.turn || !live(s, seat)) return false;
    const p = s.seats[seat];
    if (s.deck.length && afford(p.hand, COST.dev)) return true;
    if (CK.canImprove(s, seat)) return true;
    return WINDOW.some((piece) => p.pieces[piece] > 0 && afford(p.hand, COST[piece]) && spots(s, seat, piece).length > 0);
  }

  // the turn is over: with 5-6 players a building window opens for everyone else who can
  // build something; nobody can, and the next turn starts straight away
  function endOfTurn(s) {
    if (!s.expansions || !s.expansions.fiveSix) { nextTurn(s); return [{ t: 'turn', seat: s.turn }]; }
    settleDevs(s.seats[s.turn]);
    s.offers = [];
    s.dice = null;
    const open = s.seats.map((p, k) => k).filter((k) => canWindow(s, k));
    if (!open.length) { nextTurn(s); return [{ t: 'turn', seat: s.turn }]; }
    s.phase = 'special';
    s.special = { open, by: null, built: [] };
    return [{ t: 'window', seats: open.slice() }];
  }

  // close the window: cards bought in it can be played from each buyer's next turn
  function closeWindow(s) {
    s.seats.forEach((p, k) => { if (k !== s.turn) settleDevs(p); });
    nextTurn(s);
    return [{ t: 'turn', seat: s.turn }];
  }

  // after anything happens in the window: whoever can't build any more is done, and once
  // nobody is left the next turn starts
  function tidyWindow(s) {
    if (s.phase !== 'special' || !s.special) return [];
    s.special.open = s.special.open.filter((k) => canWindow(s, k));
    return s.special.open.length ? [] : closeWindow(s);
  }

  // one builder is done
  function passBuild(s, seat) {
    s.special.open = s.special.open.filter((k) => k !== seat);
    return [{ t: 'passBuild', seat }].concat(tidyWindow(s));
  }

  H.endTurn = (s, seat) => {
    if (s.phase !== 'main') return s.phase === 'roll' ? 'Roll the dice first' : 'Finish what you started first';
    if (!isTurn(s, seat)) return 'Not your turn';
    return endOfTurn(s);
  };

  H.passBuild = (s, seat) => {
    if (!builder(s, seat)) return "You aren't building now";
    return passBuild(s, seat);
  };

  // the tablet's clock ran out on the window
  H.closeWindow = (s) => {
    if (s.phase !== 'special') return 'No building window open';
    return closeWindow(s);
  };

  // ---- table actions (seat -1: the tablet) ------------------------------------------
  const TABLE = ['removeSeat', 'autoDiscard', 'autoGold', 'autoTask', 'skipTurn', 'closeWindow'];

  function randomCards(s, hand, n, of = KINDS) {
    const row = rshuffle(s, of.flatMap((r) => Array(hand[r] || 0).fill(r)));
    const out = {};
    for (const r of row.slice(0, n)) out[r] = (out[r] || 0) + 1;
    return out;
  }

  H.autoDiscard = (s, seat, a) => {
    if (s.phase !== 'discard' || !s.owed[a.seat]) return 'Nothing to discard';
    return H.discard(s, a.seat, { cards: randomCards(s, s.seats[a.seat].hand, s.owed[a.seat]) });
  };

  // gold for someone who's away: random picks from what the bank has
  H.autoGold = (s, seat, a) => {
    if (s.phase !== 'gold' || !s.gold[a.seat]) return 'No gold to pick';
    return H.pickGold(s, a.seat, { cards: randomCards(s, s.bank, Math.min(s.gold[a.seat], goldLeft(s)), RES) });
  };

  H.removeSeat = (s, seat, a) => {
    const k = a.seat;
    if (!live(s, k)) return 'Not a player';
    const p = s.seats[k];
    const wasTurn = s.phase !== 'setup' && !s.special && s.turn === k;
    const wasSetup = s.phase === 'setup' && setupSeat(s) === k;
    const wasBuilding = !!s.special && s.special.open.includes(k);
    // (whoever built between turns and still has a camel to place takes it along)
    if (s.phase === 'caravan' && s.special && actor(s) === k) s.phase = s.afterCaravan;
    move(p.hand, p.hand, s.bank);
    p.devs = []; p.newDevs = [];
    p.removed = true;
    delete s.owed[k];
    if (s.gold) delete s.gold[k];
    s.offers = s.offers.filter((o) => o.from !== k && !(o.to.length === 1 && o.to[0] === k));
    for (const o of s.offers) { o.to = o.to.filter((x) => x !== k); delete o.answers[k]; }
    s.victims = s.victims.filter((x) => x !== k);
    CK.leave(s, k);
    EX.leave(s, k);
    if (s.boot === k) { s.boot = null; s.fishLeft = FISH_BAG; } // back in the water
    const events = [{ t: 'removed', seat: k }].concat(roadsChanged(s), armyChanged(s), baronChanged(s), harborsChanged(s));
    if (wasSetup) nextSetup(s);
    else if (wasTurn) { nextTurn(s); events.push({ t: 'turn', seat: s.turn }); }
    else if (wasBuilding && s.phase === 'special') events.push(...passBuild(s, k));
    else {
      doneDiscarding(s);
      doneGold(s);
      events.push(...CK.done(s));
      if (s.phase === 'steal' && !s.victims.length) s.phase = s.afterRobber;
    }
    return events;
  };

  // play out the rest of someone's turn with simple random choices. It stops while
  // other players still owe a discard after a 7; skip again once they have.
  H.skipTurn = (s, seat, a) => {
    const k = a.seat;
    const mine = () => actor(s) === k;
    // in the building window: they're done building
    if (s.phase === 'special' && builder(s, k)) return passBuild(s, k);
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
      } else if (s.phase === 'special') break;
      else if (s.phase === 'tasks') {
        if (actor(s) !== k && !(s.tasks.some((t) => t.seat === k) && !CITIES.BOARD_TASKS.includes(s.tasks.find((t) => t.seat === k).k))) break;
        out = H.autoTask(s, -1, { seat: k });
      } else if (s.phase === 'caravan') {
        if (!mine()) break;
        out = H.placeCamel(s, k, { e: pick(camelSpots(s)) });
      } else if (s.phase === 'gold' && s.gold[k]) out = H.autoGold(s, -1, { seat: k });
      else if (s.phase === 'gold' && !mine()) break;
      else if (s.turn !== k) break;
      else if (s.phase === 'roll') out = H.roll(s, k);
      else if (s.phase === 'discard') {
        // only discard for the skipped player; everyone else chooses their own
        if (!s.owed[k]) break;
        out = H.autoDiscard(s, -1, { seat: k });
      }
      else if (s.phase === 'gold') break; // others still picking their gold
      else if (s.phase === 'robber') out = H.moveRobber(s, k, { hex: pick(robberSpots(s).filter((h) => land(s, h) || on(s, 'explorers'))) });
      else if (s.phase === 'steal') out = H.steal(s, k, { victim: pick(s.victims), pick: rint(s, 20) });
      else if (s.phase === 'roadBuilding') out = H.endRoadBuilding(s, k);
      else out = endOfTurn(s);
      if (typeof out === 'string') return out;
      events.push(...out);
      if ((s.phase === 'roll' && s.turn !== k) || s.phase === 'special') break;
    }
    return events;
  };

  // ---- what each phone and the badges show -------------------------------------------
  function view(s, seat) {
    const p = s.seats[seat];
    const special = builder(s, seat);
    const mine = actor(s) === seat || special;
    const main = mine && s.phase === 'main';
    const canBuild = (piece) => (main || (special && WINDOW.includes(piece))) && p.pieces[piece] > 0 && afford(p.hand, COST[piece]) && spots(s, seat, piece).length > 0;
    const sea = isSea(s);
    const freeRoad = mine && s.phase === 'roadBuilding';
    // why a build button is off, in words for the phone ('' when it is on)
    const NOSPOT = {
      road: 'No free road spot touches your roads or buildings.',
      settlement: 'A settlement needs a free corner on one of your roads, with no building on any corner next to it. Build a road out first.',
      city: 'A city replaces one of your settlements, and you have none left on the board.',
      ship: 'A ship needs an open water edge next to one of your coastal buildings or the end of one of your ships (not beside the pirate).',
      bridge: 'A bridge goes where a river crosses an edge next to one of your roads or buildings.',
      ...EX.NOSPOT,
    };
    const whyNot = (piece) => {
      if (!mine) return "It's not your turn.";
      if (s.phase === 'roll') return 'Roll the dice first.';
      if (!main && !special) return 'Finish what you are doing first.';
      if (special && !WINDOW.includes(piece)) return `${{ ship: 'Ships', bridge: 'Bridges', caravel: 'Caravels', settler: 'Settlers', crew: 'Crews' }[piece] || 'Roads'} wait for your own turn: between turns only settlements, cities and development cards.`;
      if (!p.pieces[piece]) return `You have no ${piece === 'city' ? 'cities' : piece + 's'} left.`;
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
      devLeft: s.deck.length,
      knights: p.knights,
      removed: p.removed,
      phase: s.phase,
      turn: s.turn,
      actor: actor(s),
      special: special,
      window: s.phase === 'special' && s.special ? s.special.open.slice() : [],
      cities: CK.view(s, seat, main, special),
      explorers: EX.view(s, seat, main),
      // built something in this window yet? (the phone's button says Done, else Skip)
      builtInWindow: !!(s.special && s.special.built && s.special.built.includes(seat)),
      mine,
      owe: s.owed[seat] || 0,
      dice: s.dice,
      freeRoads: mine ? s.freeRoads : 0,
      gold: (s.phase === 'gold' && s.gold[seat]) ? Math.min(s.gold[seat], goldLeft(s)) : 0,
      bank: Object.assign({}, s.bank),
      seafarers: sea,
      win: winAt(s, seat),
      expansions: Object.assign({}, s.expansions),
      fish: p.fish || 0,
      boot: on(s, 'fishermen') && s.boot === seat,
      coins: p.coins || 0,
      trophies: p.trophies || 0,
      islands: p.islands ? p.islands.length : 0,
      victims: mine && s.phase === 'steal' ? s.victims.map((k) => ({ seat: k, cards: count(s.seats[k].hand) })) : [],
      offers: clone(s.offers.filter((o) => o.from === seat || o.to.includes(seat))),
      winner: s.winner,
      options: {
        roll: mine && s.phase === 'roll',
        buildable: {
          road: canBuild('road') || (freeRoad && p.pieces.road > 0 && spots(s, seat, 'road').length > 0),
          settlement: canBuild('settlement'),
          city: canBuild('city'),
          bridge: canBuild('bridge'),
          ...Object.assign({}, ...EXPLORERS.BUILD.map((k) => ({ [k]: canBuild(k) }))),
          ship: sea && (canBuild('ship') || (freeRoad && p.pieces.ship > 0 && spots(s, seat, 'ship').length > 0)),
        },
        buildWhy: { road: whyNot('road'), settlement: whyNot('settlement'), city: whyNot('city'), ship: sea ? whyNot('ship') : '', bridge: on(s, 'rivers') ? whyNot('bridge') : '', ...(on(s, 'explorers') ? Object.assign({}, ...EXPLORERS.BUILD.map((k) => ({ [k]: whyNot(k) }))) : {}) },
        fish: fishUses(s, seat),
        fishFrom: on(s, 'fishermen') ? s.seats.map((q, k) => ({ seat: k, cards: count(q.hand) })).filter((x) => x.seat !== seat && x.cards && !s.seats[x.seat].removed) : [],
        bootTo: bootTo(s, seat),
        coinTrades: main && p.coins >= COINS.price ? COINS.trades - s.coinTrades : 0,
        fight: main && afford(p.hand, FIGHT) && fightSpots(s, seat).length > 0,
        fightWhy: !on(s, 'raids') ? '' : !mine ? "It's not your turn." : s.phase === 'roll' ? 'Roll the dice first.' : s.phase === 'special' ? 'You can only fight on your own turn.' : !main ? 'Finish what you are doing first.'
          : !fightSpots(s, seat).length ? 'No raiders next to your settlements or cities.' : 'You need 1 wool, 1 ore.',
        moveShip: sea && main && moveSpots(s, seat).length > 0,
        moveWhy: !sea ? '' : !mine ? "It's not your turn." : s.phase === 'roll' ? 'Roll the dice first.' : s.phase === 'special' ? 'Ships only move on your own turn.' : !main ? 'Finish what you are doing first.'
          : s.shipMoved ? 'You have already moved a ship this turn.'
          : 'Only a ship at the open end of a line can move (not one built this turn, or one beside the pirate).',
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
      cities: CK.badge(s, k),
      explorers: EX.badge(s, k),
      cards: count(p.hand),
      devs: p.devs.length + p.newDevs.length,
      knights: p.knights,
      longest: s.longest === k,
      army: s.army === k,
      islands: p.islands ? p.islands.length : 0,
      fish: on(s, 'fishermen') ? p.fish : null,
      boot: on(s, 'fishermen') && s.boot === k,
      coins: on(s, 'rivers') || on(s, 'explorers') ? p.coins : null,
      baron: on(s, 'rivers') && s.baron === k,
      trophies: on(s, 'raids') ? p.trophies : null,
      harbormaster: on(s, 'harbormaster') && s.harbormaster === k,
      removed: p.removed,
    }));
  }

  // ---- Cities & Knights (cities.js) works with the helpers above -------------------
  const CK = CITIES.install({
    foePirate: (s, seat, h) => EX.foeAt(s, seat, h), chasePirate: (s, seat, v) => EX.chase(s, seat, v),
    H, RES, G, on, land, onLand, count, afford, move, rint, rshuffle, clean, cardsOk, isTurn, live, builder, taken, spots, score, settle,
    roadsChanged, harborsChanged, cityBuilt, discover, startGold, freeSpots, randomCards, RESOURCE_OF: BOARD.RESOURCE_OF,
  });

  // ---- Explorers (explorers.js), the same way ---------------------------------------
  const EX = EXPLORERS.install({
    H, G, on, land, water, move, isTurn, afford, roomFor, reveal, startGold, newIsland, cityBuilt, earnCoins, holder, baronChanged, roadsChanged,
  });

  // ---- applying an action ---------------------------------------------------------
  function apply(state, seat, action) {
    if (!action || typeof action !== 'object' || !Object.prototype.hasOwnProperty.call(H, action.t)) return { ok: false, why: 'Unknown action' };
    if (state.phase === 'over') return { ok: false, why: 'The game is over' };
    if (seat !== -1 && !live(state, seat)) return { ok: false, why: 'Not a player' };
    if ((seat === -1) !== TABLE.includes(action.t)) return { ok: false, why: seat === -1 ? 'Only players can do that' : 'You can’t do that' };
    const s = clone(state);
    const out = H[action.t](s, seat, action);
    if (typeof out === 'string') return { ok: false, why: out };
    out.push(...tidyWindow(s));
    out.push(...checkWin(s));
    for (const k of Object.keys(state)) delete state[k];
    Object.assign(state, s);
    return { ok: true, events: out };
  }

  const RULES = { RES, KINDS, CK, CITIES, EX, EXPLORERS, BANK, WIN, PIECES, COST, DECK, MORE_CARDS: FIVE_SIX.deck, EXPANSIONS, SEA, FISH_COST, FIGHT, COINS, RAID, HARBOR, GOAL, winFor, winAt, newGame, apply, spots, setupSeat, setupPiece, setupRoads, robberSpots, moveSpots, moveTargets, overrun, harborPoints, actor, acting, rates, roadLength, longestPath, score, view, badges };
  if (typeof module === 'object' && module.exports) module.exports = RULES;
  else root.RULES = RULES;
})(this);
