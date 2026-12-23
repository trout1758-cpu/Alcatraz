// Game of Farms — the CPU farmer. Plays a sensible, steady game: keeps a cushion of cash,
// pays the loan down when it's flush, and buys the deals that earn the most for their price.
(function (root) {
  'use strict';
  const BF = typeof module !== 'undefined' && module.exports ? require('./rules.js') : root.BF;

  // how much a deal earns in a year, per dollar of its price (rough, from the average harvest)
  function yearly(d) {
    const avg = (c) => BF.CROPS[c].pay.reduce((a, b) => a + b, 0) / 6;
    let v = 0;
    for (const [k, n] of Object.entries(d.gets)) {
      if (k === 'hay') v += avg('hay') * 4 * n;
      else if (k === 'cattle') v += avg('cattle') * n * 1.2;
      else if (k === 'orchard') v += avg(k) * 2 * n;
      else if (BF.CROPS[k]) v += avg(k) * n;
      else v += 1500; // a machine saves hiring one
    }
    return v / d.price;
  }

  // the next thing the CPU in seat does, or null when it's ready to roll (office) or end (after)
  function nextMove(g, seat) {
    const p = g.players[seat];
    if (g.phase === 'over' || g.turn !== seat) return null;
    const cushion = 3000 + 1000 * (g.players.length > 4 ? 1 : 0);
    // pay the loan down when there's plenty of cash
    if (p.loan > 0 && p.cash > 15000) return { t: 'repay', n: Math.min(p.loan, p.cash - 8000) };
    // cattle need grazing: rent the smallest free ridge that feeds the herd, give back one it doesn't need
    const hungry = p.own.cattle - BF.feeds(p);
    if (hungry > 0) {
      const r = BF.RIDGES.map((x, i) => i).filter((i) => g.whoRents(i) < 0 && p.cash - BF.RIDGES[i].rent >= cushion)
        .sort((a, b) => (BF.RIDGES[a].head >= hungry ? 0 : 1) - (BF.RIDGES[b].head >= hungry ? 0 : 1) || BF.RIDGES[a].rent - BF.RIDGES[b].rent)[0];
      if (r !== undefined) return { t: 'rent', ridge: r };
    }
    for (const r of p.ridges) if (BF.feeds(p) - BF.RIDGES[r].head >= p.own.cattle) return { t: 'unrent', ridge: r };
    // the best deal it can afford while keeping a cushion
    const options = p.hand
      .map((c) => ({ c, d: BF.DEALS[c] }))
      .filter(({ d }) => !BF.cantBuy(p, d) && p.cash - BF.downPayment(d.price) >= cushion)
      .filter(({ d }) => !(d.gets.cattle && (p.own.cattle + d.gets.cattle) > BF.feeds(p) + (d.gets.hay || 0) * BF.HAY_FEEDS + (g.players.some((q) => q.ridges.length) && !p.ridges.length ? 0 : 30)))
      .sort((a, b) => yearly(b.d) - yearly(a.d));
    if (options.length) return { t: 'buy', card: options[0].c };
    // too many cards: let go of the worst one
    if (p.hand.length > 5) {
      const worst = p.hand.slice().sort((a, b) => yearly(BF.DEALS[a]) - yearly(BF.DEALS[b]))[0];
      return { t: 'pass', card: worst };
    }
    return null;
  }

  // ---- trading ---------------------------------------------------------------------------
  const KEEP = 3000;   // cash a CPU won't trade away
  // what a side of a trade is worth to this farmer, in dollars. It asks more for its own land than
  // it pays for somebody else's, so nobody can go round and round with it for a profit.
  function worthTo(g, seat, x, giving) {
    const p = g.players[seat];
    let v = x.cash;
    for (const k of BF.FIELDS) v += x[k] * BF.CROPS[k].value * (giving ? 1.2 : 1);
    for (const k of Object.keys(BF.GEAR)) v += x[k] * BF.GEAR[k].value * (giving ? 1.2 : 1);
    const cow = BF.CROPS.cattle.value;
    if (giving) v += x.cattle * cow * 1.1;
    else {
      const fed = Math.min(x.cattle, Math.max(0, BF.feeds(p) + x.hay * BF.HAY_FEEDS - p.own.cattle));
      v += fed * cow + (x.cattle - fed) * cow * 0.6;
    }
    for (const c of x.deals) {
      const d = BF.DEALS[c];
      const useless = !giving && Object.keys(BF.GEAR).some((k) => d.gets[k] && p.own[k]);
      const bargain = Object.entries(d.gets).reduce((n, [k, m]) => n + m * (BF.CROPS[k] || BF.GEAR[k]).value, 0) - d.price;
      v += useless ? 200 : (bargain + d.price * 0.05) * (giving ? 1.5 : 1);
    }
    for (const r of x.ridges) {
      const { head, rent } = BF.RIDGES[r];
      if (giving) v += BF.feeds(p) - head < p.own.cattle ? rent * 3 : 500;
      else v += p.own.cattle > BF.feeds(p) ? rent * 1.5 : 200;
    }
    return v;
  }

  // the CPU in seat answers the offer in front of it: { t: 'accept' | 'decline' } or a counter-offer.
  // It only ever counters once, and only to put the money right.
  function answer(g, seat) {
    const o = g.offer;
    if (!o || o.to !== seat) return null;
    const no = { t: 'decline', id: o.id };
    if (g.stuck()) return no;
    const me = g.players[seat], them = g.players[o.from];
    // o.get is what they want from me, o.give is what I'd have
    const ok = (gives, gets) => {
      const mine = BF.netWorth(me) + BF.sideWorth(gets) - BF.sideWorth(gives);
      const theirs = BF.netWorth(them) + BF.sideWorth(gives) - BF.sideWorth(gets);
      if (theirs >= g.target && theirs >= mine) return false;   // never hand somebody the win
      return gives.cash <= gets.cash || me.cash - gives.cash + gets.cash >= KEEP;
    };
    const short = worthTo(g, seat, o.get, true) - worthTo(g, seat, o.give, false);
    if (short <= 0 && ok(o.get, o.give)) return { t: 'accept', id: o.id };
    if (short <= 0 || o.round > 0) return no;
    // too little for it: ask for the difference, unless that's a different trade altogether
    if (short > worthTo(g, seat, o.get, true) / 2) return no;
    const more = Math.ceil(short / 500) * 500;
    const give = BF.side(o.get), get = BF.side(o.give);
    const less = Math.min(give.cash, more);
    give.cash -= less;
    get.cash += more - less;
    if (BF.cantTrade(me, them, give, get) || !ok(give, get)) return no;
    return { t: 'counter', id: o.id, give, get };
  }

  const BF_CPU = { nextMove, yearly, answer, worthTo };
  if (typeof module !== 'undefined' && module.exports) module.exports = BF_CPU;
  else root.BF_CPU = BF_CPU;
})(this);
