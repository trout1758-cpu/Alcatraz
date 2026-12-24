// Settlers — the CPU players. One "decent" level: they build toward good corners,
// turn settlements into cities, buy development cards, use harbors and the bank,
// rob the leader, and answer trade offers (they never make offers themselves).
// With the Traders & Barbarians boxes ticked they bridge rivers, spend fish and coins,
// send camels past their own buildings and capture raiders on their tiles.
// With Cities & Knights they improve cities, keep knights against the barbarians and play
// their progress cards.
// With Seafarers they also sail ships toward new islands and the fog, and pick gold.
// With Explorers they fill caravels with settlers and crews, sail them to where they are of
// use, and bring fish and spices home.
//   next(state, seat)          one action for RULES.apply, or null if nothing to do
//   answer(state, seat, offer) 'accept' | 'decline'
//   cornerValue(state, seat, v) how much a corner is worth to this seat
// They read the same state the rules use; their own tie-breaks never touch the
// game's dice.
(function (root) {
  'use strict';
  const BOARD = root.BOARD || (typeof require === 'function' ? require('./board.js') : null);
  const RULES = root.RULES || (typeof require === 'function' ? require('./rules.js') : null);
  const G = (s) => BOARD.graph(s.board.size);
  const RES = RULES.RES;
  const { CK, CITIES, EX, EXPLORERS } = RULES;
  const robbedNow = (s, seat) => s.board.robber !== null && G(s).hexes[s.board.robber].vertices.some((v) => s.buildings[v] && s.buildings[v].seat === seat);

  const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
  const resOf = (s, h) => BOARD.RESOURCE_OF[s.board.terrain[h]];
  const total = (hand) => RULES.KINDS.reduce((n, r) => n + (hand[r] || 0), 0);
  const sea = (s) => !!(s.expansions && s.expansions.seafarers);
  const land = (s, h) => BOARD.isLand(s.board.terrain[h]);
  const onLand = (s, v) => G(s).vertices[v].hexes.some((h) => land(s, h));
  const roadEdge = (s, e) => G(s).edges[e].hexes.some((h) => land(s, h));
  const shipEdge = (s, e) => { const hx = G(s).edges[e].hexes; return hx.length < 2 || hx.some((h) => !land(s, h)); };
  const fogBy = (s, v) => G(s).vertices[v].hexes.some((h) => s.board.terrain[h] === 'fog');

  const on = (s, id) => !!(s.expansions && s.expansions[id]);

  // pips this seat already collects, per resource
  function income(s, seat) {
    const out = { wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
    for (const [v, b] of Object.entries(s.buildings)) {
      if (b.seat !== seat) continue;
      for (const h of G(s).vertices[v].hexes) {
        const r = resOf(s, h);
        if (r) out[r] += (PIPS[s.board.tokens[h]] || 0) * (b.kind === 'city' ? 2 : 1);
      }
    }
    return out;
  }

  function cornerValue(s, seat, v) {
    const inc = income(s, seat);
    let val = 0;
    const kinds = new Set();
    let away = false;
    for (const h of G(s).vertices[v].hexes) {
      if (land(s, h) && !G(s).home[h]) away = true;
      // gold pays whatever is needed: a little better than any one resource
      if (s.board.terrain[h] === 'gold') { const p = PIPS[s.board.tokens[h]] || 0; val += (h === s.board.robber ? p / 2 : p) * 1.3; continue; }
      const r = resOf(s, h);
      if (!r) continue;
      const p = PIPS[s.board.tokens[h]] || 0;
      val += h === s.board.robber || RULES.overrun(s, h) ? p / 2 : p;
      if (on(s, 'cities') && CITIES.FROM[s.board.terrain[h]]) val += 0.15 * p; // a city there pays a commodity
      if (!inc[r] && !kinds.has(r)) val += 1.5;
      kinds.add(r);
    }
    // a first settlement on a new island is worth 2 points
    if (away && sea(s) && val > 0) {
      const mine = s.seats[seat].islands || [];
      const h = G(s).vertices[v].hexes.find((x) => land(s, x));
      if (!mine.some((x) => sameIsland(s, x, h))) val += 4;
    }
    G(s).harborSpots.forEach((spot, i) => {
      if (!spot.vertices.includes(v)) return;
      const kind = s.board.harbors[i];
      val += kind === 'any' ? 1 : (inc[kind] >= 5 || kinds.has(kind) ? 2 : 0.5);
    });
    if (on(s, 'fishermen')) {
      for (const g of s.board.grounds) if (g.v.includes(v)) val += 0.6 * PIPS[g.token];
      if (G(s).vertices[v].hexes.some((h) => s.board.terrain[h] === 'lake')) val += 3;
    }
    if (on(s, 'rivers') && G(s).vertices[v].hexes.some((h) => s.board.rivers.some((r) => r.hexes.includes(h)))) val += 0.5;
    if (on(s, 'caravans')) val += Math.min(2, G(s).vertices[v].edges.filter((e) => s.camels.includes(e)).length) * 1.5;
    if (on(s, 'harbormaster') && G(s).harborSpots.some((x) => x.vertices.includes(v))) val += 1;
    return val;
  }

  const open = (s, v) => !s.buildings[v] && !(s.men && s.men[v]) && onLand(s, v) && G(s).vertices[v].adj.every((a) => !s.buildings[a]);
  function sameIsland(s, a, b) {
    const seen = new Set([a]);
    const queue = [a];
    while (queue.length) {
      const x = queue.shift();
      if (x === b) return true;
      for (const n of G(s).hexes[x].neighbors) if (!seen.has(n) && land(s, n)) { seen.add(n); queue.push(n); }
    }
    return false;
  }

  // a tie-break that is the same every time for the same state and seat
  const best = (xs, f) => {
    let top = null, score = -Infinity;
    for (const x of xs) { const k = f(x); if (k > score) { score = k; top = x; } }
    return top;
  };

  // ---- what to aim for ---------------------------------------------------------
  // the best edge to build toward an open corner, and how good that is
  function roadPlan(s, seat, kind = 'road') {
    const edges = RULES.spots(s, seat, kind);
    if (!edges.length) return null;
    // corners within a few steps of the new road's far end
    const blocked = (v) => (s.buildings[v] && s.buildings[v].seat !== seat) || CK.barred(s, seat, v);
    const reachVal = (start) => {
      let bestVal = 0;
      const seen = new Map([[start, 0]]);
      const queue = [start];
      while (queue.length) {
        const v = queue.shift();
        const d = seen.get(v);
        if (open(s, v)) bestVal = Math.max(bestVal, cornerValue(s, seat, v) - 1.5 * d);
        if (d >= 2 || blocked(v)) continue;
        G(s).vertices[v].adj.forEach((w, i) => {
          const e = G(s).vertices[v].edges[i];
          if (seen.has(w) || !roadEdge(s, e) || (s.roads[e] !== undefined && s.roads[e] !== seat) || (s.ships && s.ships[e] !== undefined)) return;
          seen.set(w, d + 1);
          queue.push(w);
        });
      }
      return bestVal;
    };
    let top = null;
    for (const e of edges) {
      const far = G(s).edges[e].v.map((v) => reachVal(v));
      const val = Math.max(...far);
      if (!top || val > top.val) top = { e, val };
    }
    return top && top.val > 0 ? top : null;
  }

  // Seafarers: the best edge to sail toward an open coastal corner, a new island or the
  // fog, a few ships out
  function shipPlan(s, seat) {
    if (!sea(s) || !s.seats[seat].pieces.ship) return null;
    const edges = RULES.spots(s, seat, 'ship');
    if (!edges.length) return null;
    const blocked = (v) => (s.buildings[v] && s.buildings[v].seat !== seat) || CK.barred(s, seat, v);
    const reachVal = (start) => {
      let bestVal = 0;
      const seen = new Map([[start, 0]]);
      const queue = [start];
      while (queue.length) {
        const v = queue.shift();
        const d = seen.get(v);
        if (open(s, v)) bestVal = Math.max(bestVal, cornerValue(s, seat, v) - 1.2 * d);
        if (fogBy(s, v)) bestVal = Math.max(bestVal, 8 - 1.2 * d);
        if (d >= 4 || blocked(v)) continue;
        G(s).vertices[v].adj.forEach((w, i) => {
          const e = G(s).vertices[v].edges[i];
          if (seen.has(w) || !shipEdge(s, e) || s.roads[e] !== undefined || (s.ships[e] !== undefined && s.ships[e] !== seat)) return;
          seen.set(w, d + 1);
          queue.push(w);
        });
      }
      return bestVal;
    };
    let top = null;
    for (const e of edges) {
      // a ship next to fog turns it over at once
      const val = Math.max(...G(s).edges[e].v.map((v) => reachVal(v)), G(s).edges[e].hexes.some((h) => s.board.terrain[h] === 'fog') ? 9 : 0);
      if (!top || val > top.val) top = { e, val };
    }
    return top && top.val > 0 ? top : null;
  }

  // what this seat is saving for next, in order of preference
  function goal(s, seat) {
    if (on(s, 'explorers')) return voyageGoal(s, seat);
    const p = s.seats[seat];
    if (p.pieces.city > 0 && RULES.spots(s, seat, 'city').length) return 'city';
    if (p.pieces.settlement > 0 && RULES.spots(s, seat, 'settlement').length) return 'settlement';
    const road = p.pieces.road > 0 && p.pieces.settlement > 0 ? roadPlan(s, seat) : null;
    const ship = p.pieces.settlement > 0 ? shipPlan(s, seat) : null;
    // a bridge costs a card more than a road, but earns coins
    const bridge = p.pieces.bridge > 0 && p.pieces.settlement > 0 ? roadPlan(s, seat, 'bridge') : null;
    if (bridge && bridge.val > (road ? road.val : 0) + 0.5 && bridge.val > (ship ? ship.val : 0)) return 'bridge';
    if (road && (!ship || road.val >= ship.val)) return 'road';
    if (ship) return 'ship';
    if (s.deck.length) return 'dev';
    return null;
  }

  // cards still missing for a goal
  function missing(hand, g) {
    const cost = g ? RULES.COST[g] : {};
    const out = {};
    for (const r of RES) { const k = (cost[r] || 0) - hand[r]; if (k > 0) out[r] = k; }
    return out;
  }
  const gap = (hand, g) => Object.values(missing(hand, g)).reduce((a, b) => a + b, 0);

  // ---- Explorers -------------------------------------------------------------------
  const isFog = (s, h) => s.board.terrain[h] === 'fog';
  const sails = (s, h) => BOARD.isWater(s.board.terrain[h]) && h !== s.board.pirate;
  const landing = (s, seat, v) => (open(s, v) ? cornerValue(s, seat, v) : 0);
  const GOOD_LANDING = 4;
  // the places worth sailing to with what a caravel carries: tile -> how much it is worth
  function calls(s, seat, c) {
    const out = new Map(), T = s.board.terrain;
    const call = (h, val) => { if (val > 0 && (isFog(s, h) || (sails(s, h) && (h === c.hex || !EX.at(s, seat, h)))) && !(out.get(h) >= val)) out.set(h, val); };
    const goods = c.cargo.filter((x) => EXPLORERS.WORTH[x]).length, crew = c.cargo.includes('crew'), settler = c.cargo.includes('settler');
    const room = EXPLORERS.room(c);
    for (const { id: h, neighbors, vertices } of G(s).hexes) {
      if (goods && EX.quay(s, seat, h)) call(h, 14);
      if (crew && (T[h] === 'lair' || (T[h] === 'spice' && !s.friends[h].includes(seat)))) {
        // (a lair two crews are already on is about to be taken)
        const val = T[h] === 'spice' ? 14 : 9 + 3 * Object.values(s.lairs[h]).reduce((n, k) => n + k, 0);
        for (const n of neighbors) call(n, val);
      }
      if (settler && sails(s, h)) { const val = Math.max(0, ...vertices.map((v) => landing(s, seat, v))); if (val >= GOOD_LANDING) call(h, 6 + val); }
      if (room && T[h] === 'shoal') call(h, s.shoals[h] ? 10 : goods || crew ? 0 : 2 + (PIPS[s.board.tokens[h]] || 0) / 2);
      if (isFog(s, h) && !goods) call(h, 6);
      // an empty caravel goes home for the next load
      if (!c.cargo.length && EX.quay(s, seat, h)) call(h, 3);
    }
    return out;
  }
  // how far every sea tile (and the fog beside it) is from the caravel, however many turns away
  function sailMove(s, seat, c) {
    const near = EX.reach(s, c), far = EX.reach(s, c, 99);
    const worth = calls(s, seat, c);
    if (near.size < 2) return null;
    const dest = best([...far.keys()].filter((h) => worth.has(h)), (h) => worth.get(h) / (far.get(h).d + 3));
    if (dest === null || dest === c.hex) return null;
    // as far along the way there as it gets this turn
    for (let h = dest; h !== null && h !== c.hex; h = far.get(h).from) if (near.has(h) && !EX.at(s, seat, h)) return { t: 'sail', hex: c.hex, to: h };
    return null;
  }
  const portSpot = (s, seat) => best(RULES.spots(s, seat, 'port'), (v) => G(s).vertices[v].hexes.filter((h) => land(s, h)).length + (G(s).home[G(s).vertices[v].hexes[0]] ? 0 : 1));

  // is there anything out there for another settler, or another crew?
  const wild = (s) => s.board.terrain.includes('fog');
  const aboard = (s, seat, what) => EX.fleet(s, seat).reduce((n, c) => n + c.cargo.filter((x) => x === what).length, 0);
  function useful(s, seat, what) {
    const p = s.seats[seat];
    if (!(p.pieces[what] > 0)) return false;
    if (what === 'crew') return aboard(s, seat, 'crew') < 2 && (Object.keys(s.lairs).length > 0 || Object.values(s.friends).some((x) => !x.includes(seat)));
    return p.pieces.settlement > 0 && !aboard(s, seat, 'settler') && (wild(s) || G(s).vertices.some((v) => landing(s, seat, v.id) >= GOOD_LANDING && v.hexes.some((h) => sails(s, h))));
  }
  function voyageGoal(s, seat) {
    const p = s.seats[seat];
    if (p.pieces.settlement > 0 && RULES.spots(s, seat, 'settlement').length) return 'settlement';
    const ports = p.pieces.port > 0 && RULES.spots(s, seat, 'port').length, city = p.pieces.city > 0 && RULES.spots(s, seat, 'city').length;
    if (ports && (!city || p.pieces.port > 3)) return 'port';
    if (city) return 'city';
    const load = (what) => useful(s, seat, what) && RULES.spots(s, seat, what).length;
    if (load('settler')) return 'settler';
    if (load('crew')) return 'crew';
    if (p.pieces.caravel > 1 && RULES.spots(s, seat, 'caravel').length) return 'caravel';
    if (p.pieces.road > 0 && p.pieces.settlement > 0 && (roadPlan(s, seat) || {}).val > GOOD_LANDING) return 'road';
    // nothing to be bought where the caravels are now: save for the next load
    return useful(s, seat, 'settler') ? 'settler' : useful(s, seat, 'crew') ? 'crew' : null;
  }
  // what the caravels do, and what to load on them
  function voyageMove(s, seat, o) {
    const spots = (k) => RULES.spots(s, seat, k), p = s.seats[seat];
    const shore = best(spots('ashore'), (h) => (h === s.board.pirate ? 1 : 2));
    if (shore !== null) return { t: 'ashore', hex: shore };
    const corner = best(spots('found'), (v) => cornerValue(s, seat, v));
    if (corner !== null && cornerValue(s, seat, corner) >= GOOD_LANDING) return { t: 'found', v: corner };
    // load before sailing off
    for (const what of ['settler', 'crew']) if (o.buildable[what] && useful(s, seat, what)) return { t: 'build', piece: what, at: spots(what)[0] };
    for (const c of EX.fleet(s, seat)) { const go = sailMove(s, seat, c); if (go) return go; }
    if (o.buildable.port && goal(s, seat) !== 'city') return { t: 'build', piece: 'port', at: portSpot(s, seat) };
    if (o.buildable.caravel && (goal(s, seat) === 'caravel' || (total(p.hand) > 7 && p.pieces.caravel > 0))) return { t: 'build', piece: 'caravel', at: spots('caravel')[0] };
    return null;
  }
  // the pirate: beside whoever is doing well, never where he is in this seat's own way
  function pirateMove(s, seat) {
    return { t: 'moveRobber', hex: best(RULES.robberSpots(s), (h) => {
      const near = new Set(G(s).hexes[h].vertices.map((v) => s.buildings[v]).filter((b) => b && b.kind === 'port').map((b) => b.seat).concat(s.caravels.filter((c) => c.hex === h).map((c) => c.seat)));
      if (near.has(seat)) return -100;
      return [...near].reduce((n, k) => n + ((RULES.score(s, k) + 1) * (total(s.seats[k].hand) ? 1 : 0.2)) / (1 + hits(s, k)), 0);
    }) };
  }

  // ---- choosing an action ----------------------------------------------------------
  function setupMove(s, seat) {
    if (s.setup.step === 'settlement') {
      return { t: 'placeSettlement', v: best(RULES.spots(s, seat, 'settlement'), (v) => cornerValue(s, seat, v)) };
    }
    // point the road at the best open corner two steps away
    const from = s.setup.last;
    const e = best(RULES.spots(s, seat, 'road'), (e) => {
      const w = G(s).edges[e].v.find((v) => v !== from);
      return Math.max(0, ...G(s).vertices[w].adj.filter((x) => x !== from && open(s, x)).map((x) => cornerValue(s, seat, x)));
    });
    return { t: 'placeRoad', e };
  }

  function discardMove(s, seat) {
    const p = s.seats[seat];
    const need = RULES.COST[goal(s, seat) || 'city'];
    const keep = Object.assign({}, need);
    const row = [];
    // throw away what the goal doesn't need first, biggest piles first
    const spare = RES.map((r) => [r, p.hand[r] - Math.min(p.hand[r], keep[r] || 0)]).sort((a, b) => b[1] - a[1]);
    for (const [r, k] of spare) for (let i = 0; i < k; i++) row.push(r);
    // (commodities go after what's spare, the ones it holds fewest of first)
    if (on(s, 'cities')) for (const c of CITIES.COM.slice().sort((a, b) => p.hand[a] - p.hand[b])) for (let i = 0; i < p.hand[c]; i++) row.push(c);
    for (const r of RES) for (let i = 0; i < Math.min(p.hand[r], keep[r] || 0); i++) row.push(r);
    const cards = {};
    for (const r of row.slice(0, s.owed[seat])) cards[r] = (cards[r] || 0) + 1;
    return { t: 'discard', cards };
  }

  const hits = (s, k) => (s.robbed && s.robbed[k]) || 0;

  // gold: what the plan is missing first, then what it holds least of
  function goldMove(s, seat) {
    const p = s.seats[seat];
    const n = Math.min(s.gold[seat], RES.reduce((k, r) => k + s.bank[r], 0));
    const bank = Object.assign({}, s.bank);
    const hand = Object.assign({}, p.hand);
    const cards = {};
    const g = goal(s, seat) || 'city';
    for (let i = 0; i < n; i++) {
      const miss = missing(hand, g);
      let r = RES.find((x) => miss[x] && bank[x] > 0);
      if (!r) r = best(RES.filter((x) => bank[x] > 0), (x) => -hand[x] * 10 + bank[x] / 100);
      cards[r] = (cards[r] || 0) + 1;
      hand[r]++; bank[r]--;
    }
    return { t: 'pickGold', cards };
  }

  function robberMove(s, seat) {
    // the robber on land (the pirate is left to people)
    if (on(s, 'explorers')) return pirateMove(s, seat);
    const hexes = RULES.robberSpots(s).filter((h) => land(s, h));
    const hex = best(hexes, (h) => {
      let val = 0;
      for (const v of G(s).hexes[h].vertices) {
        const b = s.buildings[v];
        if (!b) continue;
        if (b.seat === seat) return -100;
        // aim at whoever is doing well, but less at someone it has already hit
        val += ((RULES.score(s, b.seat) + 1) * (b.kind === 'city' ? 2 : 1)) / (1 + hits(s, b.seat));
      }
      return val * (PIPS[s.board.tokens[h]] || 0) + (s.board.tokens[h] ? 0.1 : 0);
    });
    return { t: 'moveRobber', hex };
  }

  function stealMove(s, seat) {
    const victim = best(s.victims, (k) => (RULES.score(s, k) * 10 + total(s.seats[k].hand)) / (1 + hits(s, k)));
    return { t: 'steal', victim, pick: (s.turnNo * 7 + seat) % 13 };
  }

  function devMove(s, seat, phase) {
    const p = s.seats[seat];
    if (s.devPlayed) return null;
    const has = (c) => p.devs.includes(c);
    const robbed = robbedNow(s, seat);
    if (has('knight') && (robbed || (phase === 'main' && p.knights >= 2 && s.army !== seat))) return { t: 'play', card: 'knight' };
    if (phase !== 'main') return null;
    const g = goal(s, seat);
    const miss = missing(p.hand, g);
    if (has('yearOfPlenty')) {
      const want = Object.keys(miss).flatMap((r) => Array(miss[r]).fill(r)).filter((r) => s.bank[r] > 0);
      if (want.length) {
        const res = want[0], res2 = want[1] || want[0];
        if (res !== res2 || s.bank[res] >= 2) return { t: 'play', card: 'yearOfPlenty', res, res2 };
      }
    }
    if (has('monopoly')) {
      const res = best(RES, (r) => s.seats.reduce((n, q, k) => n + (k === seat ? 0 : q.hand[r]), 0));
      const n = s.seats.reduce((m, q, k) => m + (k === seat ? 0 : q.hand[res]), 0);
      if (n >= 3) return { t: 'play', card: 'monopoly', res };
    }
    if (has('roadBuilding') && ((p.pieces.road > 0 && roadPlan(s, seat)) || shipPlan(s, seat))) return { t: 'play', card: 'roadBuilding' };
    return null;
  }

  function bankMove(s, seat, g) {
    if (!g) return null;
    const p = s.seats[seat];
    const miss = missing(p.hand, g);
    const wants = Object.keys(miss).filter((r) => s.bank[r] > 0);
    if (!wants.length) return null;
    const rates = RULES.rates(s, seat);
    const need = RULES.COST[g];
    // (commodities only when there are more than the next improvement takes)
    const over = on(s, 'cities') ? CITIES.TRACK_IDS.filter((x) => { const c = CITIES.TRACKS[x].com; return p.hand[c] >= rates[c] + Math.min(p.levels[x] + 1, 3) || (p.levels[x] >= 5 && p.hand[c] >= rates[c]); }) : [];
    if (over.length) return { t: 'bankTrade', give: CITIES.TRACKS[over[0]].com, get: wants[0] };
    const give = best(RES.filter((r) => !miss[r] && p.hand[r] - (need[r] || 0) >= rates[r]), (r) => p.hand[r] - (need[r] || 0) - rates[r]);
    if (!give) return null;
    return { t: 'bankTrade', give, get: wants[0] };
  }

  // ---- Traders & Barbarians ----------------------------------------------------------
  // the camel goes where it helps this seat most: beside its roads, past its buildings and
  // corners it could build on, and away from everyone else's
  function camelMove(s, seat) {
    const e = best(RULES.spots(s, seat, 'camel'), (x) => {
      let val = s.roads[x] === undefined ? 0 : s.roads[x] === seat ? 2 : -2;
      for (const v of G(s).edges[x].v) {
        const b = s.buildings[v];
        const next = G(s).vertices[v].edges.some((y) => s.camels.includes(y));
        if (b) val += (b.seat === seat ? 1 : -1) * (next ? 4 : 1.5);
        else if (open(s, v) && G(s).vertices[v].edges.some((y) => s.roads[y] === seat)) val += 1;
      }
      return val;
    });
    return { t: 'placeCamel', e };
  }

  // fish, coins, the boot and raiders: whatever helps before building
  function variantMove(s, seat, o, g) {
    const p = s.seats[seat];
    if (o.bootTo.length) return { t: 'passBoot', to: best(o.bootTo, (k) => RULES.score(s, k)) };
    const miss = missing(p.hand, g);
    const short = Object.values(miss).reduce((a, b) => a + b, 0);
    const want = Object.keys(miss).find((r) => s.bank[r] > 0);
    if (o.fish.length) {
      const robbed = robbedNow(s, seat);
      if (o.fish.includes('robber') && robbed && (PIPS[s.board.tokens[s.board.robber]] || 0) >= 3) return { t: 'fish', use: 'robber' };
      if (o.fish.includes('dev')) return { t: 'fish', use: 'dev', deck: on(s, 'cities') ? CITIES.TRACK_IDS.find((d) => s.prog[d].length) : undefined };
      if (o.fish.includes('road') && g === 'road' && short) return { t: 'fish', use: 'road' };
      if (o.fish.includes('bank') && want && short === 1) return { t: 'fish', use: 'bank', res: want };
    }
    if (o.coinTrades > 0 && want && short <= 2) return { t: 'coinTrade', get: want };
    if (o.fight) {
      // only with cards the plan can spare, unless a tile of its own has stopped paying
      const after = Object.assign({}, p.hand);
      for (const [r, k] of Object.entries(RULES.FIGHT)) after[r] -= k;
      const hexes = RULES.spots(s, seat, 'fight');
      if (gap(after, g) === gap(p.hand, g) || hexes.some((h) => RULES.overrun(s, h))) {
        return { t: 'fight', hex: best(hexes, (h) => (RULES.overrun(s, h) ? 10 : 0) + (PIPS[s.board.tokens[h]] || 0)) };
      }
    }
    return null;
  }

  // ---- Cities & Knights ------------------------------------------------------------------
  // the track worth paying for now: the one furthest along
  function improvement(s, seat) {
    const can = CITIES.TRACK_IDS.filter((x) => !CK.improveWhy(s, seat, x));
    return can.length ? { t: 'improve', track: best(can, (x) => s.seats[seat].levels[x]) } : null;
  }
  // are the barbarians near, and too strong for the knights standing ready?
  const danger = (s) => s.ship >= 3 && CK.defence(s) < CK.barbarians(s);
  // whose corner a knight should stand on: along the road, in the others' way, not where this
  // seat would build
  const post = (s, seat, v) => 6 - Math.min(6, open(s, v) ? cornerValue(s, seat, v) : 0) + G(s).vertices[v].edges.filter((e) => s.roads[e] !== undefined && s.roads[e] !== seat).length * 2
    + (G(s).vertices[v].hexes.includes(s.board.robber) ? 2 : 0);
  const robbed = robbedNow;

  function knightMove(s, seat, g) {
    const p = s.seats[seat], hand = p.hand;
    const spots = (k) => RULES.spots(s, seat, k);
    const can = (k) => Object.entries(CITIES.COST[k]).every(([r, n]) => hand[r] >= n) && spots(k).length > 0;
    // spending on knights must not set the plan back, unless they are needed now
    const spare = (k) => { const after = Object.assign({}, hand); for (const [r, n] of Object.entries(CITIES.COST[k])) after[r] -= n; return gap(after, g) === gap(hand, g); };
    const mine = CK.men(s, seat), cities = CK.cities(s, seat).length;
    if (robbed(s, seat) && spots('chase').length) return { t: 'chase', v: spots('chase')[0] };
    const need = danger(s) && CK.strength(s, seat) < Math.max(1, cities);
    if (can('activate') && (need || (s.ship >= 2 && spare('activate')))) return { t: 'activate', v: best(spots('activate'), (v) => s.men[v].level) };
    if (can('knight') && mine.length < Math.min(4, cities + 1) && (need || spare('knight') || mine.length === 0)) return { t: 'hire', v: best(spots('knight'), (v) => post(s, seat, v)) };
    if (can('strengthen') && (need || spare('strengthen')) && mine.length) return { t: 'strengthen', v: best(spots('strengthen'), (v) => s.men[v].level + (s.men[v].active ? 0.5 : 0)) };
    if (can('wall') && spare('wall') && total(hand) > 7) return { t: 'wall', v: spots('wall')[0] };
    return null;
  }

  // play whichever progress card helps right now
  function cardMove(s, seat, g) {
    const p = s.seats[seat];
    const miss = missing(p.hand, g);
    const spots = (k) => RULES.spots(s, seat, k);
    const lead = (ks) => best(ks, (k) => RULES.score(s, k) * 10 + total(s.seats[k].hand));
    for (const card of p.prog) {
      if (CK.cardWhy(s, seat, card)) continue;
      const a = { t: 'progress', card };
      const aim = CK.targets(s, seat, card);
      switch (card) {
        case 'irrigation': case 'mining': case 'wedding': case 'saboteur': case 'bishop': return a;
        case 'warlord': if (s.ship >= 3) return a; break;
        case 'crane': if (CITIES.TRACK_IDS.some((x) => p.levels[x] < 5 && p.hand[CITIES.TRACKS[x].com] >= p.levels[x] && (p.levels[x] < 3 || CK.plain(s, seat).length) && CK.cities(s, seat).length)) return a; break;
        case 'engineer': return Object.assign(a, { at: spots('engineer')[0] });
        case 'medicine': return Object.assign(a, { at: best(spots('medicine'), (v) => cornerValue(s, seat, v)) });
        case 'smith': { const at = spots('smith')[0], two = CK.second(s, seat, 'smith', at); return Object.assign(a, { at, at2: two.length ? two[0] : null }); }
        case 'roadBuilding': if ((p.pieces.road > 0 && roadPlan(s, seat)) || shipPlan(s, seat)) return a; break;
        case 'merchant': return Object.assign(a, { at: best(spots('merchant'), (h) => (PIPS[s.board.tokens[h]] || 0)) });
        case 'intrigue': return Object.assign(a, { at: best(spots('intrigue'), (v) => s.men[v].level) });
        case 'deserter': case 'spy': case 'masterMerchant': return Object.assign(a, { victim: lead(aim) });
        case 'commercialHarbor': {
          // give away what the plan can spare
          const need = g ? RULES.COST[g] : {}, cards = {};
          let n = aim.length;
          for (const r of RES) { const k = Math.min(n, p.hand[r] - Math.min(p.hand[r], need[r] || 0)); if (k > 0) { cards[r] = k; n -= k; } }
          if (n < aim.length) return Object.assign(a, { cards });
          break;
        }
        case 'merchantFleet': {
          const kind = best(RES.filter((r) => !miss[r] && RULES.rates(s, seat)[r] > 2), (r) => p.hand[r]);
          if (kind && p.hand[kind] - ((g && RULES.COST[g][kind]) || 0) >= 2 && Object.keys(miss).length) return Object.assign(a, { kind });
          break;
        }
        case 'resourceMonopoly': {
          const kind = best(Object.keys(miss).length ? Object.keys(miss) : RES, (r) => s.seats.reduce((n, q, k) => n + (k === seat ? 0 : Math.min(2, q.hand[r])), 0));
          if (s.seats.reduce((n, q, k) => n + (k === seat ? 0 : Math.min(2, q.hand[kind])), 0) >= 2) return Object.assign(a, { kind });
          break;
        }
        case 'tradeMonopoly': {
          const kind = best(CITIES.COM, (c) => s.seats.filter((q, k) => k !== seat && q.hand[c]).length);
          if (s.seats.some((q, k) => k !== seat && q.hand[kind])) return Object.assign(a, { kind });
          break;
        }
        case 'diplomat': {
          // take away the road of whoever has the longest, if it isn't this seat
          const e = spots('diplomat').find((x) => s.longest !== null && s.longest !== seat && s.roads[x] === s.longest);
          if (e !== undefined) return Object.assign(a, { at: e, at2: null });
          break;
        }
        case 'inventor': {
          // a better number for its own best tile, off a tile it isn't on
          const mine = (h) => G(s).hexes[h].vertices.some((v) => s.buildings[v] && s.buildings[v].seat === seat);
          const pip = (h) => PIPS[s.board.tokens[h]] || 0;
          const at = best(spots('inventor').filter(mine), (h) => -pip(h));
          const at2 = at === null ? null : best(CK.second(s, seat, 'inventor', at).filter((h) => !mine(h)), pip);
          if (at2 !== null && pip(at2) > pip(at)) return Object.assign(a, { at, at2 });
          break;
        }
        default:
      }
    }
    return null;
  }

  // the Alchemist: the roll that pays this seat best
  function alchemist(s, seat) {
    if (!s.seats[seat].prog.includes('alchemist') || CK.cardWhy(s, seat, 'alchemist')) return null;
    const pays = (sum) => Object.entries(s.buildings).reduce((n, [v, b]) => n + (b.seat !== seat ? 0 : G(s).vertices[v].hexes.filter((h) => s.board.tokens[h] === sum && h !== s.board.robber && resOf(s, h)).length * (b.kind === 'city' ? 2 : 1)), 0);
    const sum = best([2, 3, 4, 5, 6, 8, 9, 10, 11, 12], pays);
    const red = Math.max(1, sum - 6);
    return { t: 'progress', card: 'alchemist', dice: [red, sum - red] };
  }

  function taskMove(s, seat) {
    const held = s.tasks.find((t) => CITIES.BOARD_TASKS.includes(t.k));
    const t = s.tasks.find((x) => x.seat === seat && (!CITIES.BOARD_TASKS.includes(x.k) || x === held));
    if (!t) return null;
    const a = { t: 'task', k: t.k }, p = s.seats[seat];
    const spots = CITIES.BOARD_TASKS.includes(t.k) ? RULES.spots(s, seat, t.k) : [];
    // cards to hand over (or take): the ones it holds most (fewest) of
    const cards = (hand, n, f) => { const left = Object.assign({}, hand), out = {}; for (let i = 0; i < n; i++) { const r = best(RULES.KINDS.filter((x) => left[x] > 0), (x) => f(x, left)); left[r]--; out[r] = (out[r] || 0) + 1; } return out; };
    if (t.k === 'pillage') a.at = best(spots, (v) => -cornerValue(s, seat, v));
    else if (t.k === 'metropolis') a.at = best(spots, (v) => cornerValue(s, seat, v));
    else if (spots.length) a.at = best(spots, (v) => post(s, seat, v));
    else if (t.k === 'deck') a.deck = best(CITIES.TRACK_IDS.filter((d) => s.prog[d].length), (d) => p.levels[d]);
    else if (t.k === 'drop') a.card = best(p.prog, (c) => ['alchemist', 'inventor', 'diplomat', 'intrigue', 'merchantFleet', 'engineer'].indexOf(c));
    else if (t.k === 'give') a.cards = cards(p.hand, t.n, (r, left) => left[r]);
    else if (t.k === 'harbor') a.com = best(CITIES.COM.filter((c) => p.hand[c]), (c) => -p.hand[c]);
    else if (t.k === 'loot') { const miss = missing(p.hand, goal(s, seat)); a.cards = cards(s.seats[t.from].hand, t.n, (r) => (miss[r] ? 5 : 0) + (CITIES.COM.includes(r) ? 2 : 0) - (p.hand[r] || 0) / 10); }
    else if (t.k === 'spy') a.card = s.seats[t.from].prog[0];
    return a;
  }

  function mainMove(s, seat) {
    const p = s.seats[seat];
    const v = RULES.view(s, seat);
    const o = v.options;
    const ck = on(s, 'cities');
    const dev = ck ? improvement(s, seat) || cardMove(s, seat, goal(s, seat)) || (danger(s) ? knightMove(s, seat, goal(s, seat)) : null) : devMove(s, seat, 'main');
    if (dev) return dev;
    const sea = on(s, 'explorers') && voyageMove(s, seat, o);
    if (sea) return sea;
    if (o.buildable.city) return { t: 'build', piece: 'city', at: best(RULES.spots(s, seat, 'city'), (x) => cornerValue(s, seat, x)) };
    if (o.buildable.settlement) return { t: 'build', piece: 'settlement', at: best(RULES.spots(s, seat, 'settlement'), (x) => cornerValue(s, seat, x)) };
    const g = goal(s, seat);
    if (g === 'road' && o.buildable.road) return { t: 'build', piece: 'road', at: roadPlan(s, seat).e };
    if (g === 'bridge' && o.buildable.bridge) return { t: 'build', piece: 'bridge', at: roadPlan(s, seat, 'bridge').e };
    if (g === 'ship' && o.buildable.ship) return { t: 'build', piece: 'ship', at: shipPlan(s, seat).e };
    const extra = variantMove(s, seat, o, g) || (ck ? knightMove(s, seat, g) : null);
    if (extra) return extra;
    if (o.buyDev && (g === 'dev' || g === null || (g !== 'road' && g !== 'bridge' && g !== 'ship' && total(p.hand) > 7))) return { t: 'buyDev' };
    const trade = bankMove(s, seat, g);
    if (trade) return trade;
    // nothing better: keep the hand under 8 if a road or card fits
    if (total(p.hand) > 7 && o.buildable.road && roadPlan(s, seat)) return { t: 'build', piece: 'road', at: roadPlan(s, seat).e };
    if (total(p.hand) > 7 && o.buyDev) return { t: 'buyDev' };
    return { t: 'endTurn' };
  }

  // the building window between turns (5-6 players): a settlement or city whenever it
  // can, a card when it is saving for one or holds a hand a 7 would cut. Roads and ships
  // wait for its own turn.
  function specialMove(s, seat) {
    const p = s.seats[seat];
    const o = RULES.view(s, seat).options;
    if (o.buildable.city) return { t: 'build', piece: 'city', at: best(RULES.spots(s, seat, 'city'), (x) => cornerValue(s, seat, x)) };
    if (o.buildable.settlement) return { t: 'build', piece: 'settlement', at: best(RULES.spots(s, seat, 'settlement'), (x) => cornerValue(s, seat, x)) };
    if (o.buildable.port) return { t: 'build', piece: 'port', at: portSpot(s, seat) };
    if (on(s, 'cities') && improvement(s, seat)) return improvement(s, seat);
    if (o.buyDev && (goal(s, seat) === 'dev' || total(p.hand) > 7)) return { t: 'buyDev' };
    return { t: 'passBuild' };
  }

  function next(s, seat) {
    if (s.phase === 'over' || s.seats[seat].removed) return null;
    if (s.phase === 'setup') return RULES.setupSeat(s) === seat ? setupMove(s, seat) : null;
    if (s.phase === 'discard') return s.owed[seat] ? discardMove(s, seat) : null;
    if (s.phase === 'gold') return s.gold[seat] ? goldMove(s, seat) : null;
    if (s.phase === 'tasks') return taskMove(s, seat);
    if (s.phase === 'caravan') return RULES.actor(s) === seat ? camelMove(s, seat) : null;
    if (s.phase === 'special') return s.special.open.includes(seat) ? specialMove(s, seat) : null;
    if (s.turn !== seat) return null;
    switch (s.phase) {
      case 'roll': return (on(s, 'cities') && alchemist(s, seat)) || devMove(s, seat, 'roll') || { t: 'roll' };
      case 'robber': return robberMove(s, seat);
      case 'steal': return stealMove(s, seat);
      case 'roadBuilding': {
        const p = s.seats[seat];
        const plan = p.pieces.road > 0 ? roadPlan(s, seat) : null;
        const ship = shipPlan(s, seat);
        if (plan && (!ship || plan.val >= ship.val)) return { t: 'build', piece: 'road', at: plan.e };
        return ship ? { t: 'build', piece: 'ship', at: ship.e } : { t: 'endRoadBuilding' };
      }
      case 'main': return mainMove(s, seat);
      default: return null;
    }
  }

  function answer(s, seat, offer) {
    const hand = s.seats[seat].hand;
    for (const [r, k] of Object.entries(offer.get)) if (hand[r] < k) return 'decline';
    if (RULES.score(s, offer.from) >= RULES.winAt(s, offer.from) - 2) return 'decline';
    const after = Object.assign({}, hand);
    for (const [r, k] of Object.entries(offer.get)) after[r] -= k;
    for (const [r, k] of Object.entries(offer.give)) after[r] += k;
    const g = goal(s, seat) || 'dev';
    if (gap(after, g) > gap(hand, g)) return 'decline';     // it would set back what it is saving for
    if (gap(after, g) < gap(hand, g)) return 'accept';
    // otherwise, judged over everything it might build: does the trade bring it closer?
    const near = (h) => ['city', 'settlement', 'road', 'dev'].concat(sea(s) ? ['ship'] : [], on(s, 'explorers') ? ['port', 'settler', 'crew'] : []).reduce((n, x) => n + gap(h, x), 0);
    const nGive = Object.values(offer.get).reduce((a, b) => a + b, 0), nGet = Object.values(offer.give).reduce((a, b) => a + b, 0);
    return near(after) < near(hand) && nGet >= nGive ? 'accept' : 'decline';
  }

  const CPU = { next, answer, cornerValue };
  if (typeof module === 'object' && module.exports) module.exports = CPU;
  else root.CPU = CPU;
})(this);
