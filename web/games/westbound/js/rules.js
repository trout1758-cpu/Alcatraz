// Westbound — the rules, with no drawing and no clocks. state is plain JSON.
//   newGame({ seats, seed, goods, first })   a new game's state (first: the suggested start)
//   apply(state, seat, action)               { ok, events } or { ok: false, why }
//   view(state, seat), badges(state)         what a phone shows, what everyone can see
//   spots(state, seat, kind)                 where a piece may go
//   reach(state, seat, unit)                 Map of corner -> { steps, path, fuel, gold, owners }
// Everyone starts with three cities in the East. Settlers walk west and found new cities, and
// every city founded frees one more good. Trains carry goods along the rails to the cities of
// other players, and whoever delivers all of theirs first wins.
(function (root) {
  'use strict';
  const BOARD = root.BOARD || (typeof require === 'function' ? require('./board.js') : null);
  const { GRAPH: G, SITES, RESOURCE_OF, KINDS: LAND } = BOARD;

  const RES = ['wood', 'coal', 'cattle', 'grain', 'ore'];
  const KINDS = RES.concat(['gold']);       // gold is traded like a card, but never lost to a 7
  const NAME = { wood: 'lumber', coal: 'coal', cattle: 'cattle', grain: 'grain', ore: 'ore', gold: 'gold' };
  const COST = {
    rail: { ore: 1, wood: 1 },
    settler: { cattle: 1, grain: 1, wood: 1 },
    train: { ore: 1, wood: 1, coal: 1 },
    dev: { cattle: 1, coal: 1 },
  };
  const FUEL = { train: 'coal', settler: 'grain' };
  const STRIDE = 3;                         // corners a train goes on one coal, a settler on one grain
  const BANK = 19;                          // cards of each resource
  const RAILS = 30, MOST = 2;               // rails each; trains and settlers each on the board at once
  const START = { cities: 12, gold: 3 };    // cities on the board at the start (nobody's fill in), gold each
  const FIRST = 3;                          // cities each player starts with
  const LIMIT = 7;                          // cards a hand may hold when a 7 comes up
  const GOODS = { quick: () => 5, standard: (players) => (players > 3 ? 8 : 10) }; // by how many play
  const DECK = { cavalry: 6, engineer: 4, rightOfWay: 4, mineralRights: 3, cattleDrive: 3, scout: 2, nativeSupport: 2 };
  // what those cards give: gold; rails; free steps for a train; free steps for a settler, or gold;
  // resources; gold for 1 cattle
  const CARD = { cavalry: 2, engineer: 2, rightOfWay: 5, scout: 5, scoutGold: 3, mineralRights: 2, cattleDrive: 5 };
  const EVEN = { res: 3, gold: 2, times: 2 }; // the bank: 3 alike for 1, or 2 gold for 1 twice a turn

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const hand0 = () => ({ wood: 0, coal: 0, cattle: 0, grain: 0, ore: 0, gold: 0 });
  const count = (hand) => RES.reduce((n, r) => n + (hand[r] || 0), 0);
  const afford = (hand, cost) => Object.entries(cost).every(([r, k]) => (hand[r] || 0) >= k);
  const live = (s, k) => Number.isInteger(k) && k >= 0 && k < s.seats.length && !s.seats[k].removed;
  function move(cards, from, to) { for (const [r, k] of Object.entries(cards)) if (k) { from[r] -= k; to[r] += k; } }
  function clean(c) { const out = {}; for (const r of KINDS) if (c[r]) out[r] = c[r]; return out; }
  // how many cards that is, or -1 if it isn't a set of cards (that `hand` holds)
  function cardsOk(cards, hand) {
    if (!cards || typeof cards !== 'object') return -1;
    let n = 0;
    for (const [r, k] of Object.entries(cards)) {
      if (!KINDS.includes(r) || !Number.isInteger(k) || k < 0 || (hand && k > (hand[r] || 0))) return -1;
      n += k;
    }
    return n;
  }
  // random numbers that keep their place in state.rng
  function withRng(s, fn) { const r = BOARD.rng(s.rng), out = fn(r); s.rng = r.state(); return out; }
  const rint = (s, n) => withRng(s, (r) => r.int(n));
  const rshuffle = (s, xs) => withRng(s, (r) => BOARD.shuffle(xs, r));

  // ---- a new game ---------------------------------------------------------------------
  function newGame(opts) {
    const r = BOARD.rng(opts.seed >>> 0), board = BOARD.layout(r, opts.first);
    const goods = opts.goods || GOODS.standard(opts.seats);
    const deck = BOARD.shuffle(Object.entries(DECK).flatMap(([c, n]) => Array(n).fill(c)), r);
    const s = {
      seats: Array.from({ length: opts.seats }, () => ({
        hand: Object.assign(hand0(), { gold: START.gold }), devs: [], newDevs: [], removed: false,
        rails: RAILS, cities: FIRST + goods - 1, // pieces left
        ready: 1,          // goods waiting for a train
        delivered: 0,
      })),
      goods,               // how many win the game
      board,
      cities: {},          // corner -> { seat (null: nobody's), goods: delivered there }
      rails: {},           // edge -> seat
      units: [],           // { id, seat, kind: 'train' | 'settler', at: corner, left: steps already paid for }
      nextUnit: 1,
      linked: {},          // corners whose city is on a railroad to another one
      bank: Object.assign(Object.fromEntries(RES.map((x) => [x, BANK])), { gold: 999 }),
      deck,
      played: [],          // cards used up, shuffled into a new deck when that runs out
      phase: 'setup',
      turn: 0,
      setup: { index: 0, step: 'city' }, // three rounds of cities, then one of rails and trains
      extra: [],           // after a turn: who may still build, the first of them now
      dice: null,
      owed: {},
      victims: [],
      robbed: {},
      after: 'main',       // where the outlaw's visit goes back to
      crew: 0,             // free rails still to lay
      beside: null,        // a rail laid on a train track: the next one beside it is free
      devPlayed: false,
      paid: [],            // whose rails each train has paid for this turn
      goldTrades: 0,
      offers: [],
      nextOffer: 1,
      winner: null,
      turnNo: 0,
      rng: r.state(),
    };
    if (opts.first) suggested(s);
    return s;
  }

  // the rulebook's start for the first few games: everyone's pieces are down already, and the sets of
  // whoever isn't playing are nobody's cities
  function suggested(s) {
    rshuffle(s, BOARD.FIRST.sets).forEach((set, k) => {
      const p = s.seats[k];
      for (const v of set.cities) s.cities[v] = { seat: p ? k : null, goods: 0 };
      if (!p) return;
      p.cities -= FIRST;
      p.rails--;
      s.rails[set.rail] = k;
      s.units.push({ id: s.nextUnit++, seat: k, kind: 'train', at: set.cities[2], left: 0 });
      move(set.hand, s.bank, p.hand);
    });
    link(s);
    s.phase = 'roll';
  }

  // ---- who acts, and where pieces go ------------------------------------------------------
  // the first cities go down in turn order, then back, then in turn order again, and the rails back
  function setupSeat(s) {
    const n = s.seats.length, lap = Math.floor(s.setup.index / n), i = s.setup.index % n;
    return lap % 2 ? n - 1 - i : i;
  }
  // everyone else is building after a turn (perhaps laying the free rail that a train track gives)
  const building = (s) => s.phase === 'extra' || (s.phase === 'track' && s.after === 'extra');
  const actor = (s) => (s.phase === 'over' ? null : s.phase === 'setup' ? setupSeat(s) : building(s) ? s.extra[0] : s.turn);
  function acting(s) {
    const a = actor(s), out = Object.keys(s.owed).map(Number);
    if (a !== null && s.phase !== 'discard') out.push(a);
    return [...new Set(out)];
  }
  const free = (s, v) => !!SITES[v] && !s.cities[v];
  const openSites = (s) => Object.keys(SITES).map(Number).filter((v) => !s.cities[v]);
  const unitsOf = (s, seat, kind) => s.units.filter((u) => u.seat === seat && (!kind || u.kind === kind));

  function spots(s, seat, kind) {
    if (kind === 'city') return openSites(s).filter((v) => SITES[v].start);
    if (kind === 'rail') {
      if (s.phase === 'track' && s.beside !== null) return [...new Set(G.edges[s.beside].v.flatMap((v) => G.vertices[v].edges))].filter((e) => s.rails[e] === undefined);
      const mine = new Set(Object.keys(s.cities).filter((v) => s.cities[v].seat === seat).map(Number));
      for (const [e, k] of Object.entries(s.rails)) if (k === seat) for (const v of G.edges[e].v) mine.add(v);
      return G.edges.filter((e) => s.rails[e.id] === undefined && e.v.some((v) => mine.has(v))).map((e) => e.id);
    }
    const home = Object.keys(s.cities).map(Number).filter((v) => s.cities[v].seat === seat);
    if (kind === 'settler') return home;
    if (kind === 'train') return home.filter((v) => G.vertices[v].edges.some((e) => s.rails[e] === seat));
    if (kind === 'outlaw') return G.hexes.map((h) => h.id).filter((h) => h !== s.board.outlaw && s.board.tokens[h]);
    return [];
  }

  // Where a unit can get to with what its player holds. A settler walks along any edges; a train
  // stays on the rails, and each pays 1 gold a turn to every other player whose rails it uses.
  function reach(s, seat, unit, rich) {
    const hand = s.seats[seat].hand, train = unit.kind === 'train';
    const fuel = rich ? 99 : hand[FUEL[unit.kind]], gold = rich ? 99 : hand.gold, far = unit.left + fuel * STRIDE;
    const out = new Map(), seen = new Set([`${unit.at}:0`]);
    let edge = [{ v: unit.at, mask: 0, owners: [], path: [unit.at] }];
    for (let steps = 1; steps <= far && edge.length; steps++) {
      const next = [];
      for (const x of edge) {
        G.vertices[x.v].edges.forEach((e, i) => {
          const to = G.vertices[x.v].adj[i], owner = s.rails[e];
          let { mask, owners } = x;
          if (train) {
            if (owner === undefined) return;
            if (owner !== seat && live(s, owner) && steps > (unit.free || 0) && !s.paid.includes(`${unit.id}:${owner}`) && !(mask >> owner & 1)) { mask |= 1 << owner; owners = owners.concat(owner); }
            if (owners.length > gold) return;
          }
          if (seen.has(`${to}:${mask}`)) return;
          seen.add(`${to}:${mask}`);
          const n = { v: to, mask, owners, path: x.path.concat(to) };
          next.push(n);
          const f = Math.max(0, Math.ceil((steps - unit.left) / STRIDE)), was = out.get(to);
          if (!was || f < was.fuel || (f === was.fuel && owners.length < was.gold)) out.set(to, { steps, path: n.path, fuel: f, gold: owners.length, owners });
        });
      }
      edge = next;
    }
    out.delete(unit.at);
    return out;
  }
  // may it stop there? settlers never stop on someone else's city, nor on another settler
  const mayStop = (s, unit, v) => unit.kind === 'train' || (!(s.cities[v] && s.cities[v].seat !== unit.seat) && !s.units.some((u) => u.id !== unit.id && u.kind === 'settler' && u.at === v));
  const targets = (s, seat, unit) => [...reach(s, seat, unit).keys()].filter((v) => mayStop(s, unit, v) && !(unit.kind === 'settler' && SITES[v] && !s.seats[seat].cities));

  // ---- goods ---------------------------------------------------------------------------------
  // a city takes one good. Only when a player can get no more goods and every city they could go
  // to has one do cities take another, so that a game can always be finished.
  function room(s, seat) {
    if (onBoard(s, seat) < s.goods) return 1;
    const others = Object.values(s.cities).filter((c) => c.seat !== seat).map((c) => c.goods);
    return others.length ? Math.min(...others) + 1 : 1;
  }
  const wants = (s, seat, v) => !!s.cities[v] && s.cities[v].seat !== seat && s.cities[v].goods < room(s, seat);
  function deliver(s, seat, v) {
    const p = s.seats[seat];
    if (p.ready < 1 || !wants(s, seat, v)) return [];
    p.ready--;
    p.delivered++;
    s.cities[v].goods++;
    return [{ t: 'deliver', seat, at: v, to: s.cities[v].seat, n: p.delivered }];
  }
  // trains already standing at a city hand over a good that has just come free
  const standing = (s) => (s.phase === 'main' ? unitsOf(s, s.turn, 'train').flatMap((u) => deliver(s, s.turn, u.at)) : []);
  const onBoard = (s, seat) => s.seats[seat].ready + s.seats[seat].delivered;
  // no city left to found: everyone's goods come free, so a game always ends
  function frontier(s) {
    if (s.phase === 'setup' || s.closed || openSites(s).length) return [];
    s.closed = true;
    s.seats.forEach((p) => { p.ready = s.goods - p.delivered; });
    return [{ t: 'closed' }];
  }

  function found(s, seat, unit) {
    const p = s.seats[seat], v = unit.at;
    s.units = s.units.filter((u) => u.id !== unit.id);
    s.cities[v] = { seat, goods: 0 };
    p.cities--;
    const gold = SITES[v].gold;
    p.hand.gold += gold;
    const out = [{ t: 'found', seat, at: v, gold }];
    if (onBoard(s, seat) < s.goods) { p.ready++; out.push({ t: 'good', seat }); }
    // the land beside it is settled: numbers move out there from the East
    for (const h of G.vertices[v].hexes) {
      if (!BOARD.WEST.includes(h) || s.board.tokens[h]) continue;
      const from = BOARD.nextToken(s.board.tokens);
      if (from === null) break;
      s.board.tokens[h] = s.board.tokens[from];
      s.board.tokens[from] = null;
      out.push({ t: 'token', from, to: h, n: s.board.tokens[h] });
    }
    return out.concat(link(s), frontier(s));
  }

  // The first time a city site is joined to another by rail, everyone whose rails are on the
  // shortest way between them earns 1 gold for each.
  function link(s) {
    const out = [], pay = {};
    for (const at of Object.keys(SITES).map(Number)) {
      if (s.linked[at]) continue;
      const from = new Map([[at, null]]), queue = [at];
      let end = null;
      while (queue.length && end === null) {
        const v = queue.shift();
        for (const e of G.vertices[v].edges) {
          if (s.rails[e] === undefined) continue;
          const to = G.edges[e].v.find((x) => x !== v);
          if (from.has(to)) continue;
          from.set(to, { v, e });
          if (SITES[to]) { end = to; break; }
          queue.push(to);
        }
      }
      if (end === null) continue;
      const edges = [];
      for (let x = from.get(end); x; x = from.get(x.v)) edges.push(x.e);
      const other = s.linked[end];
      s.linked[at] = true;
      s.linked[end] = true;
      if (s.phase === 'setup') continue;
      const gains = {};
      for (const e of edges) if (live(s, s.rails[e])) gains[s.rails[e]] = (gains[s.rails[e]] || 0) + 1;
      for (const [k, n] of Object.entries(gains)) { s.seats[k].hand.gold += n; pay[k] = (pay[k] || 0) + n; }
      out.push({ t: 'link', a: other ? end : at, b: other ? at : end, edges, gains });
    }
    return out;
  }

  // ---- the actions: each returns why not, or a list of events ----------------------------------
  const H = {};

  H.placeCity = (s, seat, a) => {
    if (s.phase !== 'setup' || s.setup.step !== 'city') return 'Not time to place a city';
    if (seat !== setupSeat(s)) return 'Not your turn';
    if (!spots(s, seat, 'city').includes(a.v)) return "Your first cities go in the East";
    s.cities[a.v] = { seat, goods: 0 };
    s.seats[seat].cities--;
    const out = [{ t: 'city', seat, at: a.v }];
    // the last one brings its land's cards
    if (s.setup.index >= s.seats.length * (FIRST - 1)) {
      const gains = hand0();
      for (const h of G.vertices[a.v].hexes) { const r = RESOURCE_OF[LAND[h]]; if (r) gains[r]++; }
      move(gains, s.bank, s.seats[seat].hand);
      out.push({ t: 'gains', gains: { [seat]: clean(gains) } });
    }
    s.setup.index++;
    return out.concat(setupDone(s));
  };
  H.placeRail = (s, seat, a) => {
    if (s.phase !== 'setup' || s.setup.step !== 'rail') return 'Not time to lay a rail';
    if (seat !== setupSeat(s)) return 'Not your turn';
    if (!spots(s, seat, 'rail').includes(a.e)) return 'The rail has to touch one of your cities';
    s.rails[a.e] = seat;
    s.seats[seat].rails--;
    link(s);
    // and the first train beside it
    const u = { id: s.nextUnit++, seat, kind: 'train', at: G.edges[a.e].v.find((v) => s.cities[v] && s.cities[v].seat === seat), left: 0 };
    s.units.push(u);
    s.setup.index++;
    return [{ t: 'rail', seat, at: a.e }, { t: 'unit', seat, kind: 'train', at: u.at, id: u.id }].concat(setupDone(s));
  };
  function setupDone(s) {
    const n = s.seats.length;
    while (s.setup.index < n * (FIRST + 1) && s.seats[setupSeat(s)].removed) s.setup.index++;
    s.setup.step = s.setup.index < n * FIRST ? 'city' : 'rail';
    if (s.setup.index < n * (FIRST + 1)) return [];
    // nobody's cities fill the East up to twelve, away from the coast first
    const inland = (v) => G.vertices[v].hexes.length === 3;
    const rest = rshuffle(s, spots(s, -1, 'city')).sort((a, b) => inland(b) - inland(a)).slice(0, Math.max(0, START.cities - Object.keys(s.cities).length));
    for (const v of rest) s.cities[v] = { seat: null, goods: 0 };
    s.phase = 'roll';
    s.turn = firstLive(s, 0);
    return rest.length ? [{ t: 'neutral', at: rest }] : [];
  }
  function firstLive(s, from) {
    for (let i = 0; i < s.seats.length; i++) { const k = (from + i) % s.seats.length; if (!s.seats[k].removed) return k; }
    return from;
  }

  // a resource the bank can't pay everyone goes to nobody
  function produce(s, sum) {
    const owed = {};
    for (const h of G.hexes) {
      if (s.board.tokens[h.id] !== sum || h.id === s.board.outlaw) continue;
      const res = RESOURCE_OF[LAND[h.id]];
      for (const v of h.vertices) {
        const c = s.cities[v];
        if (!res || !c || !live(s, c.seat)) continue;
        owed[res] = owed[res] || {};
        owed[res][c.seat] = (owed[res][c.seat] || 0) + 1;
      }
    }
    const gains = {};
    for (const [res, by] of Object.entries(owed)) {
      const seats = Object.keys(by), want = seats.reduce((n, k) => n + by[k], 0);
      if (want > s.bank[res]) continue;
      for (const k of seats) {
        const n = by[k];
        s.bank[res] -= n;
        s.seats[k].hand[res] += n;
        gains[k] = Object.assign(gains[k] || {}, { [res]: n });
      }
    }
    return gains;
  }

  H.roll = (s, seat) => {
    if (s.phase !== 'roll') return 'Not time to roll';
    if (seat !== s.turn) return 'Not your turn';
    return settle(s, seat, [rint(s, 6) + 1, rint(s, 6) + 1]);
  };
  function settle(s, seat, dice) {
    s.dice = dice;
    const sum = s.dice[0] + s.dice[1];
    if (sum !== 7) {
      const gains = produce(s, sum);
      // whoever a roll pays nothing gets a gold
      s.seats.forEach((p, k) => { if (!p.removed && !gains[k]) { gains[k] = { gold: 1 }; p.hand.gold++; } });
      s.phase = 'main';
      return [{ t: 'dice', seat, dice: s.dice, gains }].concat(standing(s));
    }
    s.owed = {};
    s.seats.forEach((p, k) => { if (!p.removed && count(p.hand) > LIMIT) s.owed[k] = Math.floor(count(p.hand) / 2); });
    s.after = 'main';
    s.phase = Object.keys(s.owed).length ? 'discard' : 'outlaw';
    return [{ t: 'dice', seat, dice: s.dice, gains: {} }];
  }
  const doneDiscarding = (s) => { if (s.phase === 'discard' && !Object.keys(s.owed).length) s.phase = 'outlaw'; };
  H.discard = (s, seat, a) => {
    if (s.phase !== 'discard' || !s.owed[seat]) return "You don't need to discard";
    if (cardsOk(a.cards, s.seats[seat].hand) !== s.owed[seat] || a.cards.gold) return `Pick exactly ${s.owed[seat]} of your cards`;
    move(a.cards, s.seats[seat].hand, s.bank);
    const n = s.owed[seat];
    delete s.owed[seat];
    doneDiscarding(s);
    return [{ t: 'discard', seat, n }];
  };

  H.moveOutlaw = (s, seat, a) => {
    if (s.phase !== 'outlaw') return 'Not time to move the outlaw';
    if (seat !== s.turn) return 'Not your turn';
    if (!spots(s, seat, 'outlaw').includes(a.hex)) return 'The outlaw has to move to another tile with a number';
    s.board.outlaw = a.hex;
    const near = [...new Set(G.hexes[a.hex].vertices.map((v) => s.cities[v]).filter((c) => c && c.seat !== seat && live(s, c.seat)).map((c) => c.seat))];
    for (const k of near) s.robbed[k] = (s.robbed[k] || 0) + 1;
    s.victims = near.filter((k) => count(s.seats[k].hand) > 0).sort((x, y) => x - y);
    s.phase = s.victims.length ? 'steal' : s.after;
    return [{ t: 'outlaw', hex: a.hex }].concat(standing(s));
  };
  H.steal = (s, seat, a) => {
    if (s.phase !== 'steal') return 'Not time to steal';
    if (seat !== s.turn) return 'Not your turn';
    if (!s.victims.includes(a.victim)) return "You can't steal from them";
    const from = s.seats[a.victim].hand, all = RES.flatMap((r) => Array(from[r]).fill(r)), res = all[rint(s, all.length)];
    from[res]--;
    s.seats[seat].hand[res]++;
    s.victims = [];
    s.phase = s.after;
    return [{ t: 'steal', from: a.victim, to: seat, res }].concat(standing(s));
  };

  // why this seat can't build (or buy) that now; '' if it can
  function whyNot(s, seat, piece) {
    const p = s.seats[seat];
    if (s.phase === 'over' || actor(s) !== seat) return "It's not your turn.";
    if (s.phase === 'track' && piece === 'rail') return '';
    if (s.phase === 'roll') return 'Roll the dice first.';
    if (s.phase !== 'main' && s.phase !== 'extra') return 'Finish what you are doing first.';
    if (piece === 'rail' && !p.rails) return 'You have no rails left.';
    if (piece === 'settler' && unitsOf(s, seat, piece).length >= MOST) return `You already have ${MOST} settlers on the way.`;
    if (piece === 'settler' && !openSites(s).length) return 'There are no cities left to found.';
    if (piece === 'settler' && !p.cities) return 'You have founded all your cities.';
    if (piece === 'dev' && !s.deck.length && !s.played.length) return 'There are no cards left.';
    if (!afford(p.hand, COST[piece])) return `You need ${Object.entries(COST[piece]).map(([r, n]) => `${n} ${NAME[r]}`).join(', ')}.`;
    if (piece === 'rail' && !spots(s, seat, piece).length) return 'There is nowhere left to lay your rails.';
    if (piece === 'train' && !spots(s, seat, piece).length) return 'A train starts at one of your cities, beside a rail of yours.';
    return '';
  }

  H.build = (s, seat, a) => {
    if (!['rail', 'settler', 'train'].includes(a.piece)) return 'Unknown piece';
    const why = whyNot(s, seat, a.piece), p = s.seats[seat];
    if (why) return why;
    if (!spots(s, seat, a.piece).includes(a.at)) return "That can't go there";
    const cost = s.phase !== 'track';
    if (a.piece !== 'rail') {
      // with both trains out, one of them is taken off the board and built again
      const mine = unitsOf(s, seat, 'train');
      if (a.piece === 'train' && mine.length >= MOST) {
        const old = mine.find((x) => x.id === a.unit);
        if (!old) return 'Pick which train to rebuild';
        s.units = s.units.filter((x) => x !== old);
      }
      const u = { id: s.nextUnit++, seat, kind: a.piece, at: a.at, left: 0 };
      s.units.push(u);
      move(COST[a.piece], p.hand, s.bank);
      return [{ t: 'unit', seat, kind: a.piece, at: a.at, id: u.id }];
    }
    if (cost) { move(COST.rail, p.hand, s.bank); s.after = s.phase; s.phase = 'track'; } else if (s.beside === null) s.crew--;
    s.rails[a.at] = seat;
    p.rails--;
    s.beside = BOARD.TRACKS.includes(a.at) ? a.at : null;
    laid(s, seat);
    return [{ t: 'rail', seat, at: a.at }].concat(link(s));
  };

  // is there another free rail to lay? If not, back to what was going on
  function laid(s, seat) {
    if (s.beside !== null && !spots(s, seat, 'rail').length) s.beside = null;
    if (!s.seats[seat].rails || (s.beside === null && (s.crew < 1 || !spots(s, seat, 'rail').length))) Object.assign(s, { crew: 0, beside: null, phase: s.after });
  }

  H.move = (s, seat, a) => {
    if (seat !== s.turn) return 'Not your turn';
    if (s.phase !== 'main') return s.phase === 'roll' ? 'Roll the dice first' : 'Finish what you are doing first';
    const u = s.units.find((x) => x.id === a.unit && x.seat === seat);
    if (!u) return 'No such piece';
    if (!targets(s, seat, u).includes(a.to)) return "It can't get there";
    const way = reach(s, seat, u).get(a.to), hand = s.seats[seat].hand, fuel = FUEL[u.kind];
    hand[fuel] -= way.fuel;
    s.bank[fuel] += way.fuel;
    for (const k of way.owners) { hand.gold--; s.seats[k].hand.gold++; s.paid.push(`${u.id}:${k}`); }
    // a settler forfeits the steps it doesn't use; a train may carry on after a delivery
    u.left = u.kind === 'train' ? u.left + way.fuel * STRIDE - way.steps : 0;
    if (u.free) u.free = Math.max(0, u.free - way.steps); // steps on a Right of Way, no gold owed
    u.at = a.to;
    const ev = { t: 'move', seat, id: u.id, kind: u.kind, path: way.path, fuel: way.fuel, tolls: way.owners.slice() };
    if (u.kind === 'train') return [ev].concat(way.path.flatMap((v) => deliver(s, seat, v)));
    return free(s, a.to) ? [ev].concat(found(s, seat, u), standing(s)) : [ev];
  };

  H.buyDev = (s, seat) => {
    const why = whyNot(s, seat, 'dev');
    if (why) return why;
    move(COST.dev, s.seats[seat].hand, s.bank);
    if (!s.deck.length) { s.deck = rshuffle(s, s.played); s.played = []; }
    s.seats[seat].newDevs.push(s.deck.pop());
    return [{ t: 'buyDev', seat }];
  };

  // why a card can't be played now; '' if it can
  function cardWhy(s, seat, card) {
    const p = s.seats[seat];
    if (!p.devs.includes(card)) return p.newDevs.includes(card) ? "You can't play a card the turn you buy it." : "You don't have that card.";
    if (s.phase === 'over' || seat !== s.turn || s.phase === 'setup') return "It's not your turn.";
    if (s.phase !== 'main' && s.phase !== 'roll') return 'Finish what you are doing first.';
    if (s.devPlayed) return 'Only one card a turn.';
    if (card === 'nativeSupport' && s.phase !== 'roll') return 'Play this card instead of rolling the dice.';
    if (card === 'cattleDrive' && !p.hand.cattle) return 'You need 1 cattle.';
    if (card === 'engineer' && (!p.rails || !spots(s, seat, 'rail').length)) return 'There is nowhere to lay rails.';
    if (card === 'rightOfWay' && !unitsOf(s, seat, 'train').length) return 'You have no train on the board.';
    return '';
  }
  H.play = (s, seat, a) => {
    if (!Object.prototype.hasOwnProperty.call(DECK, a.card)) return 'Unknown card';
    const why = cardWhy(s, seat, a.card), p = s.seats[seat], ev = { t: 'play', seat, card: a.card };
    if (why) return why;
    if (a.card === 'cavalry') { s.after = s.phase; s.phase = 'outlaw'; p.hand.gold += CARD.cavalry; ev.gains = { gold: CARD.cavalry }; }
    else if (a.card === 'engineer') { s.after = s.phase; s.crew = Math.min(CARD.engineer, p.rails); s.phase = 'track'; }
    else if (a.card === 'cattleDrive') { move({ cattle: 1 }, p.hand, s.bank); p.hand.gold += CARD.cattleDrive; ev.pays = { cattle: 1 }; ev.gains = { gold: CARD.cattleDrive }; }
    else if (a.card === 'mineralRights') {
      if (!RES.includes(a.res) || !RES.includes(a.res2)) return 'Pick two resources';
      const want = hand0(); want[a.res]++; want[a.res2]++;
      if (!afford(s.bank, want)) return "The bank doesn't have those";
      move(want, s.bank, p.hand);
      ev.gains = clean(want);
    } else if (a.card === 'scout' && a.gold) {
      p.hand.gold += CARD.scoutGold;
      ev.gains = { gold: CARD.scoutGold };
    } else if (a.card === 'scout' || a.card === 'rightOfWay') {
      const kind = a.card === 'scout' ? 'settler' : 'train', all = unitsOf(s, seat, kind);
      const u = a.unit === undefined ? all[0] : all.find((x) => x.id === a.unit);
      if (!u) return `Pick one of your ${kind}s`;
      u.left += CARD[a.card];
      if (kind === 'train') u.free = CARD.rightOfWay;
    } else if (a.card === 'nativeSupport') {
      if (!Number.isInteger(a.sum) || a.sum < 2 || a.sum > 12) return 'Pick a number from 2 to 12';
      ev.sum = a.sum;
    }
    p.devs.splice(p.devs.indexOf(a.card), 1);
    s.played.push(a.card);
    s.devPlayed = true;
    return a.card === 'nativeSupport' ? [ev].concat(settle(s, seat, [Math.floor(a.sum / 2), Math.ceil(a.sum / 2)])) : [ev];
  };
  H.endTrack = (s, seat) => {
    if (s.phase !== 'track' || seat !== actor(s)) return 'Not laying free rails';
    Object.assign(s, { crew: 0, beside: null, phase: s.after });
    return [];
  };

  // ---- trading -----------------------------------------------------------------------------
  const rates = (s) => Object.assign(Object.fromEntries(RES.map((r) => [r, EVEN.res])), { gold: s.goldTrades < EVEN.times ? EVEN.gold : 99 });
  H.bankTrade = (s, seat, a) => {
    if (seat !== s.turn) return 'Not your turn';
    if (s.phase !== 'main') return 'Roll the dice first';
    if (!KINDS.includes(a.give) || !KINDS.includes(a.get) || a.give === a.get) return 'Pick two different resources';
    const n = rates(s)[a.give];
    if (n === 99) return `The bank takes gold ${EVEN.times} times a turn`;
    if (s.seats[seat].hand[a.give] < n) return `You need ${n} ${NAME[a.give]}`;
    if (s.bank[a.get] < 1) return `The bank is out of ${NAME[a.get]}`;
    move({ [a.give]: n }, s.seats[seat].hand, s.bank);
    move({ [a.get]: 1 }, s.bank, s.seats[seat].hand);
    if (a.give === 'gold') s.goldTrades++;
    return [{ t: 'bankTrade', seat, give: a.give, n, get: a.get }];
  };
  const findOffer = (s, id) => s.offers.find((o) => o.id === id) || null;
  function newOffer(s, from, give, get, to) {
    if (cardsOk(give) < 1 || cardsOk(get) < 1) return 'A trade needs cards on both sides';
    if (KINDS.some((r) => give[r] > 0 && get[r] > 0)) return "Don't trade a resource for itself";
    if (cardsOk(give, s.seats[from].hand) < 0) return "You don't have those cards";
    const o = { id: s.nextOffer++, from, give: clean(give), get: clean(get), to, answers: Object.fromEntries(to.map((k) => [k, null])) };
    s.offers.push(o);
    return [{ t: 'offer', offer: o.id, from, to }];
  }
  H.offer = (s, seat, a) => {
    if (s.phase !== 'main') return 'Roll the dice first';
    if (seat !== s.turn) return 'You can only start a trade on your turn';
    const to = Array.isArray(a.to) ? [...new Set(a.to)] : [];
    if (!to.length || to.some((k) => k === seat || !live(s, k))) return 'Pick who to trade with';
    return newOffer(s, seat, a.give, a.get, to.sort((x, y) => x - y));
  };
  H.answer = (s, seat, a) => {
    const o = findOffer(s, a.offer);
    if (!o || o.from !== s.turn || !o.to.includes(seat)) return 'That offer is not for you';
    if (a.answer !== 'accept' && a.answer !== 'decline') return 'Accept or decline';
    if (a.answer === 'accept' && cardsOk(o.get, s.seats[seat].hand) < 0) return "You don't have the cards they want";
    o.answers[seat] = a.answer;
    return [{ t: 'answer', offer: o.id, seat, answer: a.answer }];
  };
  H.counter = (s, seat, a) => {
    if (s.phase !== 'main') return 'No trading now';
    const o = findOffer(s, a.offer);
    if (!o || o.from !== s.turn || !o.to.includes(seat)) return 'That offer is not for you';
    const out = newOffer(s, seat, a.give, a.get, [s.turn]);
    if (typeof out !== 'string') o.answers[seat] = 'decline';
    return out;
  };
  H.confirmTrade = (s, seat, a) => {
    if (s.phase !== 'main' || seat !== s.turn) return 'Not your turn';
    const o = findOffer(s, a.offer);
    if (!o) return 'That offer is gone';
    const mine = o.from === seat;
    if (mine ? o.answers[a.with] !== 'accept' : !o.to.includes(seat) || a.with !== o.from) return mine ? "They haven't accepted" : 'That offer is not for you';
    const giver = o.from, taker = mine ? a.with : seat;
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

  // ---- the end of a turn, and people leaving ----------------------------------------------------
  function nextTurn(s) {
    for (const p of s.seats) { p.devs.push(...p.newDevs); p.newDevs = []; }
    for (const u of s.units) { u.left = 0; delete u.free; }
    Object.assign(s, { devPlayed: false, paid: [], goldTrades: 0, offers: [], crew: 0, beside: null, victims: [], owed: {}, extra: [], dice: null, phase: 'roll' });
    s.turn = firstLive(s, (s.turn + 1) % s.seats.length);
    s.turnNo++;
    return [{ t: 'turn', seat: s.turn }];
  }
  // after every turn each other player in order may build and buy, but not trade, move or play
  // cards. Someone who can't pay for anything is passed over.
  const PIECES = ['rail', 'settler', 'train', 'dev'];
  function extraNext(s) {
    while (s.extra.length && !(live(s, s.extra[0]) && PIECES.some((x) => !whyNot(s, s.extra[0], x)))) s.extra.shift();
    return s.extra.length ? [] : nextTurn(s);
  }
  H.passBuild = (s, seat) => {
    if (s.phase !== 'extra' || s.extra[0] !== seat) return 'Not your turn to build';
    s.extra.shift();
    return extraNext(s);
  };
  H.endTurn = (s, seat) => {
    if (seat !== s.turn) return 'Not your turn';
    if (s.phase !== 'main') return s.phase === 'roll' ? 'Roll the dice first' : 'Finish what you started first';
    const n = s.seats.length;
    Object.assign(s, { phase: 'extra', offers: [], extra: Array.from({ length: n - 1 }, (_, i) => (seat + 1 + i) % n) });
    return extraNext(s);
  };

  // the table itself acts as seat -1
  const TABLE = ['removeSeat', 'autoDiscard', 'skipTurn'];
  H.autoDiscard = (s, _, a) => {
    if (s.phase !== 'discard' || !s.owed[a.seat]) return 'Nothing to discard';
    const cards = {};
    for (const r of rshuffle(s, RES.flatMap((x) => Array(s.seats[a.seat].hand[x]).fill(x))).slice(0, s.owed[a.seat])) cards[r] = (cards[r] || 0) + 1;
    return H.discard(s, a.seat, { cards });
  };
  // their cities stay, as nobody's; their rails are free for everyone
  H.removeSeat = (s, _, a) => {
    const k = a.seat;
    if (!live(s, k)) return 'Not a player';
    const p = s.seats[k], setup = s.phase === 'setup' && setupSeat(s) === k, turn = s.phase !== 'setup' && s.turn === k;
    move(clean(p.hand), p.hand, s.bank);
    s.played.push(...p.devs, ...p.newDevs);
    p.devs = []; p.newDevs = [];
    p.removed = true;
    s.units = s.units.filter((u) => u.seat !== k);
    for (const c of Object.values(s.cities)) if (c.seat === k) c.seat = null;
    delete s.owed[k];
    s.offers = s.offers.filter((o) => o.from !== k && !(o.to.length === 1 && o.to[0] === k));
    for (const o of s.offers) { o.to = o.to.filter((x) => x !== k); delete o.answers[k]; }
    s.victims = s.victims.filter((x) => x !== k);
    const out = [{ t: 'removed', seat: k }];
    if (setup) out.push(...setupDone(s));
    else if (turn) out.push(...nextTurn(s));
    else if (building(s)) {
      if (s.phase === 'track' && s.extra[0] === k) Object.assign(s, { crew: 0, beside: null, phase: 'extra' });
      if (s.phase === 'extra') out.push(...extraNext(s));
    }
    else {
      doneDiscarding(s);
      if (s.phase === 'steal' && !s.victims.length) s.phase = s.after;
    }
    return out;
  };
  // finish someone's turn for them with simple choices; it stops while others still discard
  H.skipTurn = (s, _, a) => {
    const k = a.seat, pick = (xs) => xs[rint(s, xs.length)], out = [];
    if (actor(s) !== k) return 'Not their turn';
    for (let i = 0; i < 30 && s.phase !== 'over' && actor(s) === k; i++) {
      let ev;
      const was = s.phase === 'setup' ? s.setup.index : -1;
      if (s.phase === 'setup') ev = s.setup.step === 'city' ? H.placeCity(s, k, { v: pick(spots(s, k, 'city')) }) : H.placeRail(s, k, { e: pick(spots(s, k, 'rail')) });
      else if (s.phase === 'roll') ev = H.roll(s, k);
      else if (s.phase === 'discard') { if (!s.owed[k]) break; ev = H.autoDiscard(s, -1, { seat: k }); }
      else if (s.phase === 'outlaw') ev = H.moveOutlaw(s, k, { hex: pick(spots(s, k, 'outlaw')) });
      else if (s.phase === 'steal') ev = H.steal(s, k, { victim: pick(s.victims) });
      else if (s.phase === 'track') ev = H.endTrack(s, k);
      else if (s.phase === 'extra') { out.push(...H.passBuild(s, k)); break; }
      else { out.push(...H.endTurn(s, k)); break; }
      if (typeof ev === 'string') return ev;
      out.push(...ev);
      if (was >= 0 && s.setup.index !== was) break;
    }
    return out;
  };

  // ---- what everyone sees ------------------------------------------------------------------------
  // the closest city to a corner, for naming where a piece stands
  const NEAR = G.vertices.map((v) => Object.keys(SITES).map(Number).map((k) => [k, Math.hypot(G.vertices[k].x - v.x, G.vertices[k].y - v.y)]).sort((a, b) => a[1] - b[1])[0]);
  const where = (v) => (NEAR[v][1] < 0.1 ? `in ${SITES[v].name}` : `near ${SITES[NEAR[v][0]].name}`);

  function view(s, seat) {
    const p = s.seats[seat], mine = actor(s) === seat, main = mine && s.phase === 'main';
    const why = Object.fromEntries(['rail', 'settler', 'train', 'dev'].map((x) => [x, whyNot(s, seat, x)]));
    return {
      seat, mine,
      hand: Object.assign({}, p.hand), devs: p.devs.slice(), newDevs: p.newDevs.slice(),
      rails: p.rails, cities: p.cities, ready: p.ready, delivered: p.delivered, goods: s.goods, closed: !!s.closed,
      removed: p.removed, phase: s.phase, turn: s.turn, actor: actor(s), dice: s.dice, winner: s.winner,
      owe: s.owed[seat] || 0, extra: building(s), devLeft: s.deck.length || s.played.length,
      bank: Object.assign({}, s.bank),
      victims: mine && s.phase === 'steal' ? s.victims.map((k) => ({ seat: k, cards: count(s.seats[k].hand) })) : [],
      offers: clone(s.offers.filter((o) => o.from === seat || o.to.includes(seat))),
      units: unitsOf(s, seat).map((u) => ({
        id: u.id, kind: u.kind, where: where(u.at), left: u.left, can: main && targets(s, seat, u).length > 0,
        why: !mine ? "It's not your turn." : !main ? (s.phase === 'roll' ? 'Roll the dice first.' : 'Finish what you are doing first.')
          : u.kind === 'train' && !G.vertices[u.at].edges.some((e) => s.rails[e] !== undefined) ? 'There is no rail here.'
            : !u.left && !p.hand[FUEL[u.kind]] ? `You need 1 ${NAME[FUEL[u.kind]]}.` : 'It has nowhere to go.',
      })),
      options: {
        roll: mine && s.phase === 'roll',
        build: Object.fromEntries(['rail', 'settler', 'train'].map((x) => [x, !why[x]])),
        why,
        buyDev: !why.dev,
        cards: Object.fromEntries([...new Set(p.devs.concat(p.newDevs))].map((c) => [c, cardWhy(s, seat, c)])),
        bankRates: rates(s),
        trade: main,
        endTurn: main,
        passBuild: mine && s.phase === 'extra',
      },
    };
  }
  const badges = (s) => s.seats.map((p, k) => ({
    seat: k, delivered: p.delivered, ready: p.ready, goods: s.goods, cards: count(p.hand), gold: p.hand.gold, devs: p.devs.length + p.newDevs.length,
    cities: Object.values(s.cities).filter((c) => c.seat === k).length, removed: p.removed,
  }));

  // ---- applying an action --------------------------------------------------------------------------
  function apply(state, seat, action) {
    if (!action || typeof action !== 'object' || !Object.prototype.hasOwnProperty.call(H, action.t)) return { ok: false, why: 'Unknown action' };
    if (state.phase === 'over') return { ok: false, why: 'The game is over' };
    if (seat !== -1 && !live(state, seat)) return { ok: false, why: 'Not a player' };
    if ((seat === -1) !== TABLE.includes(action.t)) return { ok: false, why: "You can't do that" };
    const s = clone(state), out = H[action.t](s, seat, action);
    if (typeof out === 'string') return { ok: false, why: out };
    // (building may leave nothing more to pay for)
    if (s.phase === 'extra' && action.t !== 'endTurn' && action.t !== 'passBuild') out.push(...extraNext(s));
    if (s.phase !== 'setup' && s.seats[s.turn].delivered >= s.goods) { s.phase = 'over'; s.winner = s.turn; out.push({ t: 'win', seat: s.turn }); }
    for (const k of Object.keys(state)) delete state[k];
    Object.assign(state, s);
    return { ok: true, events: out };
  }

  const RULES = { RES, KINDS, NAME, COST, CARD, FUEL, STRIDE, DECK, GOODS, RAILS, LIMIT, FIRST, MOST, BANK, START, EVEN, newGame, apply, actor, acting, building, setupSeat, spots, reach, targets, wants, unitsOf, openSites, where, rates, count, afford, view, badges };
  if (typeof module === 'object' && module.exports) module.exports = RULES;
  else root.RULES = RULES;
})(this);
