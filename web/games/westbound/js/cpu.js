// Westbound — the computer players. Each sends settlers to good open sites, lays rails toward the
// nearest city that will take a good, runs its trains there, and buys cards with what is spare.
//   next(state, seat)          one action for RULES.apply
//   answer(state, seat, offer) 'accept' | 'decline'
(function (root) {
  'use strict';
  const req = (name, file) => root[name] || (typeof require === 'function' ? require(file) : null);
  const BOARD = req('BOARD', './board.js'), RULES = req('RULES', './rules.js');
  const { GRAPH: G, SITES, KINDS: LAND, RESOURCE_OF } = BOARD;
  const { RES, COST, FUEL } = RULES;
  const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
  const best = (xs, f) => { let top = null, score = -Infinity; for (const x of xs) { const k = f(x); if (k > score) { score = k; top = x; } } return top; };
  const pips = (s, h) => PIPS[s.board.tokens[h]] || 0;

  function income(s, seat) {
    const out = Object.fromEntries(RES.map((r) => [r, 0]));
    for (const [v, c] of Object.entries(s.cities)) if (c.seat === seat) for (const h of G.vertices[v].hexes) { const r = RESOURCE_OF[LAND[h]]; if (r) out[r] += pips(s, h); }
    return out;
  }
  function siteValue(s, seat, v) {
    const inc = income(s, seat), seen = new Set();
    let n = SITES[v].gold;
    for (const h of G.vertices[v].hexes) {
      const r = RESOURCE_OF[LAND[h]], p = pips(s, h) || (BOARD.WEST.includes(h) ? 3 : 0);
      if (!r || !p) continue;
      n += p + (inc[r] || seen.has(r) ? 0 : 3);
      seen.add(r);
    }
    return n;
  }
  // steps from a corner to every other, over edges that cost what `price` says (null: no way)
  function spread(from, price) {
    const dist = new Map(from.map((v) => [v, 0])), back = new Map(), open = new Set(from);
    while (open.size) {
      const v = best(open, (x) => -dist.get(x));
      open.delete(v);
      G.vertices[v].edges.forEach((e, i) => {
        const c = price(e), to = G.vertices[v].adj[i];
        if (c === null || dist.get(v) + c >= (dist.has(to) ? dist.get(to) : Infinity)) return;
        dist.set(to, dist.get(v) + c);
        back.set(to, { v, e });
        open.add(to);
      });
    }
    return { dist, back };
  }

  // where a settler should head: worth more, and closer
  function goal(s, seat, u) {
    const { dist } = spread([u.at], () => 1);
    const taken = s.units.filter((x) => x.kind === 'settler' && x.id !== u.id && SITES[x.at]).map((x) => x.at);
    return best(RULES.openSites(s).filter((v) => !taken.includes(v)), (v) => siteValue(s, seat, v) - 2.2 * dist.get(v));
  }
  // the next rail to lay: the first missing one on the cheapest way from a train to a city that
  // still takes a good
  function track(s, seat) {
    const trains = RULES.unitsOf(s, seat, 'train');
    if (!trains.length) return null;
    const allowed = new Set(RULES.spots(s, seat, 'rail'));
    const { dist, back } = spread(trains.map((u) => u.at), (e) => (s.rails[e] === undefined ? 4 : s.rails[e] === seat ? 0.3 : 0.8));
    for (const v of Object.keys(s.cities).map(Number).filter((x) => RULES.wants(s, seat, x)).sort((a, b) => dist.get(a) - dist.get(b)).slice(0, 4)) {
      const need = [];
      for (let x = back.get(v); x; x = back.get(x.v)) if (s.rails[x.e] === undefined) need.push(x.e);
      if (!need.length) return { edge: null, left: 0, at: v };
      const e = need.find((x) => allowed.has(x));
      if (e !== undefined) return { edge: e, left: need.length, at: v };
    }
    return null;
  }
  // as far toward a corner as the fuel lasts
  function toward(s, seat, u, to) {
    const can = RULES.reach(s, seat, u), ok = new Set(RULES.targets(s, seat, u));
    if (ok.has(to)) return { t: 'move', unit: u.id, to };
    const full = RULES.reach(s, seat, u, true).get(to);
    if (!full) return null;
    // (a settler stops short only where it isn't in anybody's way, and not on a worse site)
    const stop = full.path.slice().reverse().find((v) => ok.has(v) && can.has(v) && !(u.kind === 'settler' && SITES[v]));
    return stop === undefined ? null : { t: 'move', unit: u.id, to: stop };
  }

  // what this seat is saving up for, most wanted first
  function plans(s, seat) {
    const p = s.seats[seat], out = [], way = track(s, seat);
    const settlers = RULES.unitsOf(s, seat, 'settler');
    if (p.ready && way && way.edge !== null && p.rails) out.push('rail');
    if (settlers.length < 1 && p.cities && RULES.openSites(s).length) out.push('settler');
    if (!RULES.unitsOf(s, seat, 'train').length) out.unshift('train');
    if (settlers.length) out.push({ grain: 1 });
    if (p.ready) out.push({ coal: 1 });
    return { way, list: out.map((x) => (typeof x === 'string' ? COST[x] : x)), want: out };
  }

  // the most wanted thing it can pay for, or null
  function build(s, seat, plan) {
    const can = RULES.view(s, seat).options.build;
    for (const x of plan.want) {
      if (x === 'rail' && can.rail) return { t: 'build', piece: 'rail', at: plan.way.edge };
      if (x === 'train' && can.train) return { t: 'build', piece: 'train', at: RULES.spots(s, seat, 'train')[0] };
      if (x === 'settler' && can.settler) {
        const { dist } = spread(RULES.openSites(s), () => 1);
        return { t: 'build', piece: 'settler', at: best(RULES.spots(s, seat, 'settler'), (v) => -dist.get(v)) };
      }
    }
    return s.phase === 'extra' ? more(s, seat) : null;
  }
  // a second settler or a card with a full hand
  function more(s, seat) {
    const { build: can, why } = RULES.view(s, seat).options, hand = s.seats[seat].hand;
    if (can.settler && RULES.count(hand) > 5) return { t: 'build', piece: 'settler', at: best(RULES.spots(s, seat, 'settler'), (v) => -G.vertices[v].x) };
    return !why.dev && (RULES.count(hand) > 5 || (hand.cattle > 1 && hand.coal > 1)) ? { t: 'buyDev' } : null;
  }

  // Native Support: the number that pays it the most more than anyone else, if that is worth a card
  function named(s, seat) {
    if (RULES.view(s, seat).options.cards.nativeSupport !== '') return null;
    const pays = Array(13).fill(0);
    for (const h of G.hexes) if (s.board.tokens[h.id] && h.id !== s.board.outlaw && RESOURCE_OF[LAND[h.id]]) for (const v of h.vertices) if (s.cities[v] && s.cities[v].seat !== null) pays[s.board.tokens[h.id]] += s.cities[v].seat === seat ? 1 : -0.4;
    const sum = best([2, 3, 4, 5, 6, 8, 9, 10, 11, 12], (n) => pays[n]);
    return pays[sum] >= 1.2 ? { t: 'play', card: 'nativeSupport', sum } : null;
  }

  function next(s, seat) {
    const p = s.seats[seat], hand = p.hand;
    if (s.phase === 'discard' && s.owed[seat]) {
      const inc = income(s, seat), left = Object.assign({}, hand), cards = {};
      for (let i = 0; i < s.owed[seat]; i++) { const r = best(RES.filter((x) => left[x] > 0), (x) => left[x] * 3 + inc[x] * 0.3); left[r]--; cards[r] = (cards[r] || 0) + 1; }
      return { t: 'discard', cards };
    }
    if (RULES.actor(s) !== seat) return null;
    if (s.phase === 'setup') {
      if (s.setup.step === 'city') return { t: 'placeCity', v: best(RULES.spots(s, seat, 'city'), (v) => siteValue(s, seat, v) - 0.4 * G.vertices[v].x) };
      // from one of its cities toward the nearest one that isn't its own
      const mine = Object.keys(s.cities).map(Number).filter((v) => s.cities[v].seat === seat), { dist, back } = spread(mine, () => 1);
      const near = best(Object.keys(SITES).map(Number).filter((v) => !mine.includes(v) && SITES[v].start), (v) => -dist.get(v) - (s.cities[v] ? 0 : 0.5));
      let e = null;
      for (let x = back.get(near); x; x = back.get(x.v)) e = x.e;
      const ok = RULES.spots(s, seat, 'rail');
      return { t: 'placeRail', e: ok.includes(e) ? e : ok[0] };
    }
    if (s.phase === 'roll') {
      const hurt = G.hexes[s.board.outlaw].vertices.some((v) => s.cities[v] && s.cities[v].seat === seat);
      return hurt && RULES.view(s, seat).options.cards.cavalry === '' ? { t: 'play', card: 'cavalry' } : named(s, seat) || { t: 'roll' };
    }
    if (s.phase === 'outlaw') {
      const lead = (k) => (k === null || s.seats[k].removed ? 0 : 1 + s.seats[k].delivered * 0.5 - (s.robbed[k] || 0) * 0.3);
      return { t: 'moveOutlaw', hex: best(RULES.spots(s, seat, 'outlaw'), (h) => pips(s, h) * G.hexes[h].vertices.reduce((n, v) => { const c = s.cities[v]; return n + (!c ? 0 : c.seat === seat ? -3 : lead(c.seat)); }, 0)) };
    }
    if (s.phase === 'steal') return { t: 'steal', victim: best(s.victims, (k) => s.seats[k].delivered * 2 + RULES.count(s.seats[k].hand)) };
    const plan = plans(s, seat);
    if (s.phase === 'track' && s.beside !== null) {
      const e = plan.way && plan.way.edge, all = RULES.spots(s, seat, 'rail');
      return { t: 'build', piece: 'rail', at: all.includes(e) ? e : all[0] };
    }
    if (s.phase === 'track') return plan.way && plan.way.edge !== null ? { t: 'build', piece: 'rail', at: plan.way.edge } : { t: 'endTrack' };
    if (s.phase === 'extra') return build(s, seat, plan) || { t: 'passBuild' };
    if (s.phase !== 'main') return null;

    // deliver
    if (p.ready) {
      for (const u of RULES.unitsOf(s, seat, 'train')) {
        const all = RULES.reach(s, seat, u, true), to = best([...all.keys()].filter((v) => RULES.wants(s, seat, v)), (v) => -all.get(v).steps - 2 * all.get(v).gold);
        const act = to !== null && toward(s, seat, u, to);
        if (act) return act;
      }
    }
    // walk west
    for (const u of RULES.unitsOf(s, seat, 'settler')) {
      const to = goal(s, seat, u), act = to !== null && toward(s, seat, u, to);
      if (act) return act;
    }
    // cards
    const cards = RULES.view(s, seat).options.cards;
    if (cards.cattleDrive === '') return { t: 'play', card: 'cattleDrive' };
    if (cards.engineer === '' && plan.way && plan.way.left >= 2) return { t: 'play', card: 'engineer' };
    if (cards.scout === '') return RULES.unitsOf(s, seat, 'settler').length ? { t: 'play', card: 'scout', unit: RULES.unitsOf(s, seat, 'settler')[0].id } : { t: 'play', card: 'scout', gold: true };
    if (cards.rightOfWay === '' && p.ready && plan.way && plan.way.edge === null) return { t: 'play', card: 'rightOfWay' };
    const short = (cost) => RES.flatMap((r) => Array(Math.max(0, (cost[r] || 0) - hand[r])).fill(r));
    const lack = plan.list.map(short).find((x) => x.length) || [];
    if (cards.mineralRights === '' && lack.length) { const [a, b] = [lack[0], lack[1] || lack[0]]; if (s.bank[a] > 1 && s.bank[b] > 1) return { t: 'play', card: 'mineralRights', res: a, res2: b }; }

    const made = build(s, seat, plan);
    if (made) return made;
    // the bank, for what's missing: gold first, then three of what isn't needed
    for (const cost of plan.list) {
      const need = short(cost);
      if (!need.length || need.length > 2) continue;
      const r = need[0];
      if (s.bank[r] < 1) continue;
      if (hand.gold >= 4 && RULES.rates(s).gold === 2) return { t: 'bankTrade', give: 'gold', get: r };
      const spare = best(RES.filter((x) => x !== r && hand[x] - (cost[x] || 0) >= 3), (x) => hand[x]);
      if (spare) return { t: 'bankTrade', give: spare, get: r };
    }
    return more(s, seat) || { t: 'endTurn' };
  }

  // a fair swap for something it is short of, never with someone about to win
  function answer(s, seat, o) {
    const p = s.seats[seat];
    if (!RULES.afford(p.hand, o.get) || s.seats[o.from].delivered >= s.goods - 1) return 'decline';
    const lists = plans(s, seat).list, after = Object.assign({}, p.hand);
    const lack = (h) => lists.reduce((n, cost, i) => n + RES.reduce((k, r) => k + Math.max(0, (cost[r] || 0) - h[r]), 0) / (i + 1), 0);
    for (const [r, n] of Object.entries(o.get)) after[r] -= n;
    for (const [r, n] of Object.entries(o.give)) after[r] += n;
    const size = (c) => Object.entries(c).reduce((n, [r, k]) => n + k * (r === 'gold' ? 0.6 : 1), 0);
    return (lack(p.hand) - lack(after)) * 1.5 + size(o.give) - size(o.get) > 0.4 ? 'accept' : 'decline';
  }

  const CPU = { next, answer, siteValue };
  if (typeof module === 'object' && module.exports) module.exports = CPU;
  else root.CPU = CPU;
})(this);
