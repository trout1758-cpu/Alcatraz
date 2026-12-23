// Game of Farms — the rules. Plain JS with no screen in it: the TV runs it, the tests run
// it in Node. Every action returns a list of events (what happened, in order) for the
// TV to play out: the die, the token's hops, each harvest, each card.
(function (root) {
  'use strict';
  const CARDS = typeof module !== 'undefined' && module.exports ? require('./cards.js') : root.BF_CARDS;
  const { SQUARES, SEASONS, BILLS, ALMANAC, DEALS } = CARDS;

  // What you can own. Fields come 10 acres at a time; cattle by the head.
  // value: what it's worth (net worth counts it at this). pay: harvest money for one die roll (1 to 6), per field or per head.
  const CROPS = {
    hay: { name: 'Hay', unit: 'field', value: 10000, pay: [300, 500, 800, 1000, 1300, 1700] },
    wheat: { name: 'Wheat', unit: 'field', value: 15000, pay: [2000, 3000, 4000, 5000, 6500, 8000] },
    corn: { name: 'Corn', unit: 'field', value: 20000, pay: [2500, 4000, 5500, 7000, 8500, 10500] },
    orchard: { name: 'Orchard', unit: 'field', value: 25000, pay: [1000, 2000, 3300, 4500, 6000, 7500] },
    cattle: { name: 'Cattle', unit: 'head', value: 500, pay: [60, 100, 140, 180, 220, 300] },
  };
  const FIELDS = ['hay', 'wheat', 'corn', 'orchard'];
  const GEAR = { tractor: { name: 'Tractor', value: 10000 }, harvester: { name: 'Harvester', value: 10000 } };
  // without your own machine, you hire one for each field you bring in
  const HIRE = { hay: { need: 'tractor', each: 300 }, wheat: { need: 'harvester', each: 600 }, corn: { need: 'harvester', each: 600 } };
  const HAY_FEEDS = 20;            // head of cattle per field of hay
  // The ridges round the valley: grazing you can rent, one farmer each. Each feeds this many
  // head; the rent is paid when you take it and again every New Year.
  const RIDGES = [
    { name: 'Pine Knob', head: 20, rent: 2000 },
    { name: 'North Ridge', head: 30, rent: 3000 },
    { name: 'Timberline', head: 40, rent: 4000 },
    { name: 'South Ridge', head: 50, rent: 5000 },
  ];
  const START = { cash: 5000, loan: 5000, own: { hay: 1, wheat: 1 } };
  const WAGES = 5000, INTEREST = 10, DOWN = 20, LIMIT = 50000;
  const TARGETS = { quick: 75000, standard: 150000, long: 250000 };
  const round100 = (n) => Math.round(n / 100) * 100;

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // a deck of card numbers: draw from the top, reshuffle the discards when it runs out
  class Deck {
    constructor(n, rng) { this.rng = rng; this.pile = shuffle([...Array(n).keys()], rng); this.used = []; }
    draw() {
      if (!this.pile.length) { this.pile = shuffle(this.used, this.rng); this.used = []; }
      return this.pile.pop();
    }
    discard(i) { this.used.push(i); }
  }

  const emptyOwn = () => ({ hay: 0, wheat: 0, corn: 0, orchard: 0, cattle: 0, tractor: 0, harvester: 0 });

  function assets(p) {
    let v = 0;
    for (const k of Object.keys(CROPS)) v += p.own[k] * CROPS[k].value;
    for (const k of Object.keys(GEAR)) v += p.own[k] * GEAR[k].value;
    return v;
  }
  const netWorth = (p) => p.cash + assets(p) - p.loan;
  // head of cattle your hay and your ridges can feed
  const feeds = (p) => p.own.hay * HAY_FEEDS + (p.ridges || []).reduce((n, r) => n + RIDGES[r].head, 0);
  const fieldCount = (p) => FIELDS.reduce((n, k) => n + p.own[k], 0);
  function count(p, what) {
    switch (what) {
      case 'fields': return fieldCount(p);
      case 'crops': return p.own.hay + p.own.wheat + p.own.corn;
      case 'grain': return p.own.wheat + p.own.corn;
      default: return p.own[what] || 0;
    }
  }
  const downPayment = (price) => Math.ceil((price * DOWN) / 100 / 100) * 100;

  // can p buy this deal now? null if yes, or why not
  function cantBuy(p, d) {
    for (const k of Object.keys(GEAR)) if (d.gets[k] && p.own[k]) return `You already have a ${GEAR[k].name.toLowerCase()}.`;
    const down = downPayment(d.price);
    if (p.cash < down) return `You need $${down.toLocaleString('en-US')} cash for the down payment.`;
    if (p.loan + d.price - down > LIMIT) return `The bank won’t lend you that much. Pay some of your loan back first.`;
    return null;
  }

  // ---- trading: what one farmer hands over ----------------------------------------------
  // a side of a trade: { cash, hay, wheat, corn, orchard, cattle, tractor, harvester, ridges: [], deals: [] }
  const GOODS = Object.keys(CROPS).concat(Object.keys(GEAR));
  const CASH_STEP = 100;
  const amount = (n) => { n = Math.floor(+n); return n > 0 && Number.isFinite(n) ? n : 0; };
  const picks = (a, n) => (Array.isArray(a) ? [...new Set(a)].filter((i) => Number.isInteger(i) && i >= 0 && i < n) : []);
  // whatever a phone sent, as a proper side
  function side(x) {
    x = x || {};
    const out = { cash: Math.floor(amount(x.cash) / CASH_STEP) * CASH_STEP };
    for (const k of GOODS) out[k] = amount(x[k]);
    out.ridges = picks(x.ridges, RIDGES.length);
    out.deals = picks(x.deals, DEALS.length);
    return out;
  }
  const isEmpty = (x) => !x.cash && !x.ridges.length && !x.deals.length && GOODS.every((k) => !x[k]);
  // what a side adds to a farm's net worth (Deal cards and rented ridges don't count until they're used)
  const sideWorth = (x) => x.cash + GOODS.reduce((v, k) => v + x[k] * (CROPS[k] || GEAR[k]).value, 0);
  const holds = (p, x) => p.cash >= x.cash && GOODS.every((k) => p.own[k] >= x[k]) &&
    x.ridges.every((r) => p.ridges.includes(r)) && x.deals.every((c) => p.hand.includes(c));

  // can p give `give` to q for `get`? null if yes, or why not
  function cantTrade(p, q, give, get) {
    if (isEmpty(give) || isEmpty(get)) return 'Both farmers have to give something.';
    for (const [who, x] of [[p, give], [q, get]]) if (!holds(who, x)) return `${who.name} doesn’t have all of that any more.`;
    for (const [who, out, back] of [[p, give, get], [q, get, give]]) {
      for (const k of Object.keys(GEAR)) if (who.own[k] - out[k] + back[k] > 1) return `${who.name} already has a ${GEAR[k].name.toLowerCase()}.`;
    }
    return null;
  }

  // a side changes hands. Works on the game's farmers and on the TV's copy of them.
  function handOver(a, b, x) {
    a.cash -= x.cash; b.cash += x.cash;
    for (const k of GOODS) { a.own[k] -= x[k]; b.own[k] += x[k]; }
    for (const [list, gone] of [['ridges', x.ridges], ['hand', x.deals]]) {
      a[list] = a[list].filter((i) => !gone.includes(i));
      b[list] = b[list].concat(gone);
    }
  }

  class Game {
    // opts: { players: [{ name, cpu }], target, rng }
    constructor(opts) {
      this.rng = opts.rng || Math.random;
      this.target = opts.target || TARGETS.standard;
      this.players = opts.players.map((q, i) => ({
        seat: i, name: q.name, cpu: !!q.cpu,
        cash: START.cash, loan: START.loan, pos: 0, year: 1,
        own: Object.assign(emptyOwn(), START.own),
        mods: {}, hand: [], skip: false, done: {}, ridges: [],
      }));
      this.decks = { bills: new Deck(BILLS.length, this.rng), almanac: new Deck(ALMANAC.length, this.rng), deals: new Deck(DEALS.length, this.rng) };
      this.turn = 0;
      this.turns = 0;       // turns taken, all players
      this.phase = 'office'; // office (before rolling) | after (rolled; End turn) | over
      this.winner = null;
      this.offer = null;    // the trade on the table: { id, from, to, give, get, round } (give: what `from` hands over)
      this.offers = 0;      // offers made so far (for ids)
      this.last = null;     // the last card shown: { deck, i, seat }
    }

    get active() { return this.players[this.turn]; }
    die() { return 1 + Math.floor(this.rng() * 6); }

    // ---- money ----------------------------------------------------------------------
    gain(p, n, ev, why) {
      if (n > 0) { p.cash += n; ev.push({ k: 'cash', seat: p.seat, n, why }); }
      else if (n < 0) this.pay(p, -n, ev, why);
    }

    // pay n: from cash, then the bank lends what it will, then you sell to the bank at half price
    pay(p, n, ev, why) {
      if (n <= 0) return;
      ev.push({ k: 'cash', seat: p.seat, n: -n, why });
      if (p.cash >= n) { p.cash -= n; return; }
      let short = n - p.cash;
      p.cash = 0;
      const lend = Math.min(short, Math.max(0, LIMIT - p.loan));
      if (lend > 0) {
        p.loan += lend;
        short -= lend;
        ev.push({ k: 'loan', seat: p.seat, n: lend, auto: true });
      }
      // cheapest things first, so a farm loses as little as it can
      const order = ['cattle', 'hay', 'tractor', 'harvester', 'wheat', 'corn', 'orchard'];
      while (short > 0) {
        const what = order.find((k) => p.own[k] > 0);
        if (!what) break;
        const lot = what === 'cattle' ? Math.min(p.own.cattle, 10) : 1;
        const worth = (CROPS[what] || GEAR[what]).value * lot;
        const got = round100(worth / 2);
        p.own[what] -= lot;
        ev.push({ k: 'sold', seat: p.seat, what, lot, got });
        if (got >= short) { p.cash += got - short; short = 0; } else short -= got;
      }
      // nothing left to sell: the bank carries it anyway
      if (short > 0) { p.loan += short; ev.push({ k: 'loan', seat: p.seat, n: short, auto: true, over: true }); }
    }

    // ---- what a square or a card does ------------------------------------------------
    // fx: a square or a card (see cards.js). Returns the money it moved (for the TV), or null.
    apply(p, fx, ev, why) {
      if (fx.need && !p.own[fx.need]) { ev.push({ k: 'none', seat: p.seat }); return; }
      if (fx.cash) this.gain(p, fx.cash, ev, why);
      if (fx.fair && p.own.cattle) this.gain(p, fx.fair, ev, why);
      if (fx.per) this.gain(p, count(p, fx.per) * fx.each, ev, why);
      if (fx.loanPct) this.gain(p, -round100((p.loan * -fx.loanPct) / 100), ev, why);
      if (fx.overfeed) {
        const hungry = Math.max(0, p.own.cattle - feeds(p));
        this.gain(p, -hungry * fx.overfeed, ev, why);
      }
      if (fx.herd) {
        const n = Math.max(fx.herd, -p.own.cattle);
        if (n) { p.own.cattle += n; ev.push({ k: 'herd', seat: p.seat, n }); }
      }
      if (fx.calves) {
        const n = Math.floor(p.own.cattle / fx.calves);
        if (n) { p.own.cattle += n; ev.push({ k: 'herd', seat: p.seat, n }); }
      }
      if (fx.mod) {
        for (const who of fx.all ? this.players : [p]) {
          for (const [crop, x] of Object.entries(fx.mod)) who.mods[crop] = (who.mods[crop] || 1) * x;
        }
        ev.push({ k: 'mod', seat: p.seat, mod: fx.mod, all: !!fx.all });
      }
      if (fx.others) {
        for (const q of this.players) {
          if (q === p) continue;
          if (fx.others > 0) { this.pay(q, fx.others, ev, why); this.gain(p, fx.others, ev, why); }
          else { this.pay(p, -fx.others, ev, why); this.gain(q, -fx.others, ev, why); }
        }
      }
      if (fx.skip) { p.skip = true; ev.push({ k: 'skipnext', seat: p.seat }); }
      if (fx.deal) this.takeDeal(p, ev);
      if (fx.goto !== undefined) this.jump(p, fx.goto, ev);
    }

    // a square sends you ahead: no stops on the way, but New Year and the season you land in still count
    jump(p, to, ev) {
      const from = p.pos;
      p.pos = to;
      ev.push({ k: 'jump', seat: p.seat, from, pos: to });
      if (to < from) this.newYear(p, ev);
      this.enter(p, ev);
    }

    // moving onto a square: the first time each year you get into a harvest season, you harvest
    enter(p, ev) {
      const sq = SQUARES[p.pos];
      if (sq.season === undefined || p.done[sq.season]) return;
      p.done[sq.season] = true;
      this.harvest(p, SEASONS[sq.season], ev);
    }

    takeDeal(p, ev) {
      const i = this.decks.deals.draw();
      if (i === undefined) return;
      p.hand.push(i);
      ev.push({ k: 'deal', seat: p.seat, card: i });
    }

    draw(deck, p, ev) {
      const list = deck === 'bills' ? BILLS : ALMANAC;
      const i = this.decks[deck].draw();
      this.decks[deck].discard(i);
      this.last = { deck, i, seat: p.seat };
      ev.push({ k: 'card', seat: p.seat, deck, card: i });
      this.apply(p, list[i], ev, deck);
    }

    harvest(p, sq, ev) {
      const crop = sq.crop;
      const units = p.own[crop];
      if (!units) return;
      const die = this.die();
      const mod = p.mods[crop] || 1;
      delete p.mods[crop];
      const per = CROPS[crop].pay[die - 1];
      const gross = round100(per * units * mod);
      const hire = HIRE[crop] && !p.own[HIRE[crop].need] ? HIRE[crop].each * units : 0;
      ev.push({ k: 'harvest', seat: p.seat, crop, label: sq.label, die, per, units, mod, gross, hire });
      this.gain(p, gross, ev, 'harvest');
      if (hire) this.pay(p, hire, ev, 'hire');
      this.draw('bills', p, ev);
    }

    newYear(p, ev) {
      p.year += 1;
      p.done = {};
      const interest = round100((p.loan * INTEREST) / 100);
      ev.push({ k: 'newyear', seat: p.seat, year: p.year, wages: WAGES, interest });
      this.gain(p, WAGES, ev, 'wages');
      this.pay(p, interest, ev, 'interest');
      for (const r of p.ridges) this.pay(p, RIDGES[r].rent, ev, 'rent');
    }

    // ---- turns ----------------------------------------------------------------------------
    mine(seat) { return this.phase !== 'over' && seat === this.turn; }

    // dice: [a, b] (the TV may pick them first so the throw can land on them)
    // dice: the die the TV picked first (so the throw can land on it), or a list of dice (tests)
    roll(seat, dice) {
      if (!this.mine(seat) || this.phase !== 'office') return null;
      const p = this.active;
      const ev = [];
      this.offer = null;    // rolling takes an open offer back
      dice = Array.isArray(dice) ? dice : [dice || this.die()];
      const n = dice.reduce((a, b) => a + b, 0);
      ev.push({ k: 'roll', seat, dice, n });
      ev.push({ k: 'drive', seat, from: p.pos, n });
      for (let s = 1; s <= n; s++) {
        p.pos = (p.pos + 1) % SQUARES.length;
        ev.push({ k: 'step', seat, pos: p.pos, land: s === n });
        // New Year and harvests happen as you pass them, not just when you land
        if (SQUARES[p.pos].kind === 'newyear') this.newYear(p, ev);
        this.enter(p, ev);
      }
      const sq = SQUARES[p.pos];
      ev.push({ k: 'land', seat, pos: p.pos });
      if (sq.kind === 'almanac') this.draw('almanac', p, ev);
      else if (sq.kind !== 'newyear') this.apply(p, sq, ev, 'square');
      this.phase = 'after';
      this.checkWin(ev);
      return ev;
    }

    buy(seat, card) {
      if (!this.mine(seat)) return null;
      const p = this.active;
      const at = p.hand.indexOf(card);
      if (at < 0) return null;
      const d = DEALS[card];
      if (cantBuy(p, d)) return null;
      const down = downPayment(d.price);
      p.cash -= down;
      p.loan += d.price - down;
      for (const [k, n] of Object.entries(d.gets)) p.own[k] += n;
      p.hand.splice(at, 1);
      this.decks.deals.discard(card);
      const ev = [{ k: 'buy', seat, card, down, borrowed: d.price - down }];
      this.checkWin(ev);
      return ev;
    }

    // throw a deal away (it goes back in the deck)
    pass(seat, card) {
      const p = this.players[seat];
      const at = p ? p.hand.indexOf(card) : -1;
      if (at < 0 || this.phase === 'over') return null;
      p.hand.splice(at, 1);
      this.decks.deals.discard(card);
      return [{ k: 'pass', seat, card }];
    }

    // rent a ridge for your cattle (if nobody else has it), or give one back
    whoRents(r) { const p = this.players.find((q) => q.ridges.includes(r)); return p ? p.seat : -1; }
    rent(seat, r) {
      if (!this.mine(seat) || !RIDGES[r] || this.whoRents(r) >= 0) return null;
      const p = this.active;
      if (p.cash < RIDGES[r].rent) return null;
      p.cash -= RIDGES[r].rent;
      p.ridges.push(r);
      return [{ k: 'rent', seat, ridge: r, cost: RIDGES[r].rent }];
    }
    unrent(seat, r) {
      if (!this.mine(seat)) return null;
      const p = this.active;
      const at = p.ridges.indexOf(r);
      if (at < 0) return null;
      p.ridges.splice(at, 1);
      return [{ k: 'unrent', seat, ridge: r }];
    }

    borrow(seat, n) {
      if (!this.mine(seat)) return null;
      const p = this.active;
      n = Math.min(Math.floor(n / 1000) * 1000, LIMIT - p.loan);
      if (n <= 0) return null;
      p.loan += n;
      p.cash += n;
      return [{ k: 'loan', seat, n }];
    }

    repay(seat, n) {
      if (!this.mine(seat)) return null;
      const p = this.active;
      n = Math.min(n, p.loan, p.cash);
      if (n <= 0) return null;
      p.loan -= n;
      p.cash -= n;
      return [{ k: 'repay', seat, n }];
    }

    // ---- trading: one offer at a time, made on your own turn to one other farmer -------------
    propose(seat, to, give, get) {
      if (!this.mine(seat) || this.offer || to === seat || !this.players[to]) return null;
      return this.table(seat, to, give, get, 0);
    }
    // answer an offer with one of your own: now it's the other farmer's to answer
    counter(seat, id, give, get) {
      const o = this.forMe(seat, id);
      return o ? this.table(seat, o.from, give, get, o.round + 1) : null;
    }
    table(from, to, give, get, round) {
      give = side(give); get = side(get);
      if (cantTrade(this.players[from], this.players[to], give, get)) return null;
      this.offer = { id: ++this.offers, from, to, give, get, round };
      return [{ k: 'offer', offer: this.offer }];
    }
    // the open offer, if it's this one (it hasn't been changed since) and it's this farmer's to answer
    forMe(seat, id) {
      const o = this.offer;
      return o && this.phase !== 'over' && o.id === id && o.to === seat ? o : null;
    }
    decline(seat, id) {
      const o = this.forMe(seat, id);
      if (!o) return null;
      this.offer = null;
      return [{ k: 'nodeal', offer: o, by: seat }];
    }
    withdraw(seat, id) {
      const o = this.offer;
      if (!o || o.id !== id || o.from !== seat) return null;
      this.offer = null;
      return [{ k: 'nodeal', offer: o, by: seat }];
    }
    // why the open offer can't go through any more, or null
    stuck() {
      const o = this.offer;
      return o ? cantTrade(this.players[o.from], this.players[o.to], o.give, o.get) : null;
    }
    accept(seat, id) {
      const o = this.forMe(seat, id);
      if (!o || this.stuck()) return null;
      const p = this.players[o.from], q = this.players[o.to];
      for (const [a, b, x] of [[p, q, o.give], [q, p, o.get]]) handOver(a, b, x);
      this.offer = null;
      const ev = [{ k: 'trade', seat: o.from, with: o.to, give: o.give, get: o.get }];
      this.checkWin(ev);
      return ev;
    }

    end(seat) {
      if (!this.mine(seat) || this.phase !== 'after') return null;
      const ev = [];
      this.offer = null;
      this.next(ev);
      return ev;
    }

    next(ev) {
      for (let guard = 0; guard < this.players.length * 2; guard++) {
        this.turn = (this.turn + 1) % this.players.length;
        this.turns += 1;
        const p = this.active;
        if (p.skip) { p.skip = false; ev.push({ k: 'skipped', seat: p.seat }); continue; }
        break;
      }
      this.phase = 'office';
      ev.push({ k: 'turn', seat: this.turn });
    }

    checkWin(ev) {
      if (this.phase === 'over') return;
      const best = this.players.filter((p) => netWorth(p) >= this.target).sort((a, b) => netWorth(b) - netWorth(a))[0];
      if (!best) return;
      this.phase = 'over';
      this.winner = best.seat;
      this.offer = null;
      ev.push({ k: 'win', seat: best.seat, worth: netWorth(best) });
    }
  }

  const BF = {
    CROPS, FIELDS, GEAR, HIRE, HAY_FEEDS, RIDGES, START, WAGES, INTEREST, DOWN, LIMIT, TARGETS,
    SQUARES, SEASONS, BILLS, ALMANAC, DEALS,
    Game, assets, netWorth, feeds, count, downPayment, cantBuy, shuffle,
    GOODS, side, isEmpty, sideWorth, holds, cantTrade, handOver,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BF;
  else root.BF = BF;
})(this);
