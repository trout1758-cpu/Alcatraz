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
      if (k === 'hay') v += avg('hay') * 3 * n;
      else if (k === 'cattle') v += avg('cattle') * n * 1.2;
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
    // the best deal it can afford while keeping a cushion
    const options = p.hand
      .map((c) => ({ c, d: BF.DEALS[c] }))
      .filter(({ d }) => !BF.cantBuy(p, d) && p.cash - BF.downPayment(d.price) >= cushion)
      .filter(({ d }) => !(d.gets.cattle && !d.gets.hay && (p.own.cattle + d.gets.cattle) > p.own.hay * BF.HAY_FEEDS))
      .sort((a, b) => yearly(b.d) - yearly(a.d));
    if (options.length) return { t: 'buy', card: options[0].c };
    // too many cards: let go of the worst one
    if (p.hand.length > 5) {
      const worst = p.hand.slice().sort((a, b) => yearly(BF.DEALS[a]) - yearly(BF.DEALS[b]))[0];
      return { t: 'pass', card: worst };
    }
    return null;
  }

  const BF_CPU = { nextMove, yearly };
  if (typeof module !== 'undefined' && module.exports) module.exports = BF_CPU;
  else root.BF_CPU = BF_CPU;
})(this);
