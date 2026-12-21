// Settlers — the CPU players. One "decent" level: they build toward good corners,
// turn settlements into cities, buy development cards, use harbors and the bank,
// rob the leader, and answer trade offers (they never make offers themselves).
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

  const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
  const resOf = (s, h) => BOARD.RESOURCE_OF[s.board.terrain[h]];
  const total = (hand) => RES.reduce((n, r) => n + hand[r], 0);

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
    for (const h of G(s).vertices[v].hexes) {
      const r = resOf(s, h);
      if (!r) continue;
      const p = PIPS[s.board.tokens[h]] || 0;
      val += h === s.board.robber ? p / 2 : p;
      if (!inc[r] && !kinds.has(r)) val += 1.5;
      kinds.add(r);
    }
    G(s).harborSpots.forEach((spot, i) => {
      if (!spot.vertices.includes(v)) return;
      const kind = s.board.harbors[i];
      val += kind === 'any' ? 1 : (inc[kind] >= 5 || kinds.has(kind) ? 2 : 0.5);
    });
    return val;
  }

  const open = (s, v) => !s.buildings[v] && G(s).vertices[v].adj.every((a) => !s.buildings[a]);

  // a tie-break that is the same every time for the same state and seat
  const best = (xs, f) => {
    let top = null, score = -Infinity;
    for (const x of xs) { const k = f(x); if (k > score) { score = k; top = x; } }
    return top;
  };

  // ---- what to aim for ---------------------------------------------------------
  // the best edge to build toward an open corner, and how good that is
  function roadPlan(s, seat) {
    const edges = RULES.spots(s, seat, 'road');
    if (!edges.length) return null;
    // corners within a few steps of the new road's far end
    const blocked = (v) => s.buildings[v] && s.buildings[v].seat !== seat;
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
          if (seen.has(w) || (s.roads[e] !== undefined && s.roads[e] !== seat)) return;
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

  // what this seat is saving for next, in order of preference
  function goal(s, seat) {
    const p = s.seats[seat];
    if (p.pieces.city > 0 && RULES.spots(s, seat, 'city').length) return 'city';
    if (p.pieces.settlement > 0 && RULES.spots(s, seat, 'settlement').length) return 'settlement';
    if (p.pieces.road > 0 && p.pieces.settlement > 0 && roadPlan(s, seat)) return 'road';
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
    for (const r of RES) for (let i = 0; i < Math.min(p.hand[r], keep[r] || 0); i++) row.push(r);
    const cards = {};
    for (const r of row.slice(0, s.owed[seat])) cards[r] = (cards[r] || 0) + 1;
    return { t: 'discard', cards };
  }

  const hits = (s, k) => (s.robbed && s.robbed[k]) || 0;

  function robberMove(s, seat) {
    const hexes = G(s).hexes.map((h) => h.id).filter((h) => h !== s.board.robber);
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
    const robbed = G(s).hexes[s.board.robber].vertices.some((v) => s.buildings[v] && s.buildings[v].seat === seat);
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
    if (has('roadBuilding') && p.pieces.road > 0 && roadPlan(s, seat)) return { t: 'play', card: 'roadBuilding' };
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
    const give = best(RES.filter((r) => !miss[r] && p.hand[r] - (need[r] || 0) >= rates[r]), (r) => p.hand[r] - (need[r] || 0) - rates[r]);
    if (!give) return null;
    return { t: 'bankTrade', give, get: wants[0] };
  }

  function mainMove(s, seat) {
    const p = s.seats[seat];
    const v = RULES.view(s, seat);
    const o = v.options;
    const dev = devMove(s, seat, 'main');
    if (dev) return dev;
    if (o.buildable.city) return { t: 'build', piece: 'city', at: best(RULES.spots(s, seat, 'city'), (x) => cornerValue(s, seat, x)) };
    if (o.buildable.settlement) return { t: 'build', piece: 'settlement', at: best(RULES.spots(s, seat, 'settlement'), (x) => cornerValue(s, seat, x)) };
    const g = goal(s, seat);
    if (g === 'road' && o.buildable.road) return { t: 'build', piece: 'road', at: roadPlan(s, seat).e };
    if (o.buyDev && (g === 'dev' || g === null || (g !== 'road' && total(p.hand) > 7))) return { t: 'buyDev' };
    const trade = bankMove(s, seat, g);
    if (trade) return trade;
    // nothing better: keep the hand under 8 if a road or card fits
    if (total(p.hand) > 7 && o.buildable.road && roadPlan(s, seat)) return { t: 'build', piece: 'road', at: roadPlan(s, seat).e };
    if (total(p.hand) > 7 && o.buyDev) return { t: 'buyDev' };
    return { t: 'endTurn' };
  }

  // the special build phase (5-6 players): build only what moves the plan along
  function specialMove(s, seat) {
    const p = s.seats[seat];
    const o = RULES.view(s, seat).options;
    if (o.buildable.city) return { t: 'build', piece: 'city', at: best(RULES.spots(s, seat, 'city'), (x) => cornerValue(s, seat, x)) };
    if (o.buildable.settlement) return { t: 'build', piece: 'settlement', at: best(RULES.spots(s, seat, 'settlement'), (x) => cornerValue(s, seat, x)) };
    const g = goal(s, seat);
    if (g === 'road' && o.buildable.road) return { t: 'build', piece: 'road', at: roadPlan(s, seat).e };
    // a big hand is a target for the next 7
    if (o.buyDev && (g === 'dev' || total(p.hand) > 7)) return { t: 'buyDev' };
    return { t: 'passBuild' };
  }

  function next(s, seat) {
    if (s.phase === 'over' || s.seats[seat].removed) return null;
    if (s.phase === 'setup') return RULES.setupSeat(s) === seat ? setupMove(s, seat) : null;
    if (s.phase === 'discard') return s.owed[seat] ? discardMove(s, seat) : null;
    if (s.phase === 'special') return s.special.seat === seat ? specialMove(s, seat) : null;
    if (s.turn !== seat) return null;
    switch (s.phase) {
      case 'roll': return devMove(s, seat, 'roll') || { t: 'roll' };
      case 'robber': return robberMove(s, seat);
      case 'steal': return stealMove(s, seat);
      case 'roadBuilding': {
        const plan = roadPlan(s, seat);
        return plan ? { t: 'build', piece: 'road', at: plan.e } : { t: 'endRoadBuilding' };
      }
      case 'main': return mainMove(s, seat);
      default: return null;
    }
  }

  function answer(s, seat, offer) {
    const hand = s.seats[seat].hand;
    for (const [r, k] of Object.entries(offer.get)) if (hand[r] < k) return 'decline';
    if (RULES.score(s, offer.from) >= 8) return 'decline';
    const after = Object.assign({}, hand);
    for (const [r, k] of Object.entries(offer.get)) after[r] -= k;
    for (const [r, k] of Object.entries(offer.give)) after[r] += k;
    const g = goal(s, seat) || 'dev';
    if (gap(after, g) > gap(hand, g)) return 'decline';     // it would set back what it is saving for
    if (gap(after, g) < gap(hand, g)) return 'accept';
    // otherwise, judged over everything it might build: does the trade bring it closer?
    const near = (h) => ['city', 'settlement', 'road', 'dev'].reduce((n, x) => n + gap(h, x), 0);
    const nGive = Object.values(offer.get).reduce((a, b) => a + b, 0), nGet = Object.values(offer.give).reduce((a, b) => a + b, 0);
    return near(after) < near(hand) && nGet >= nGive ? 'accept' : 'decline';
  }

  const CPU = { next, answer, cornerValue };
  if (typeof module === 'object' && module.exports) module.exports = CPU;
  else root.CPU = CPU;
})(this);
