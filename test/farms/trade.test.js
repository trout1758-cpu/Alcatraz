// Run with: node --test test/*/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const BF = require('../../web/games/farms/js/rules.js');
const CPU = require('../../web/games/farms/js/cpu.js');

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
const game = (n = 2, opt = {}) => new BF.Game(Object.assign({ players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), rng: seeded(7) }, opt));
const card = (f) => BF.DEALS.findIndex(f);

test('a trade moves cash, land, cattle, machines, ridges and Deal cards both ways', () => {
  const g = game();
  const [p, q] = g.players;
  p.cash = 9000; p.own.cattle = 15; p.own.tractor = 1; p.ridges = [2]; p.hand = [4, 9];
  q.cash = 4000;
  const total = BF.netWorth(p) + BF.netWorth(q);
  const [e] = g.propose(0, 1, { cash: 1000, cattle: 15, tractor: 1, ridges: [2], deals: [9] }, { wheat: 1, cash: 2500 });
  assert.equal(e.k, 'offer');
  assert.equal(p.cash, 9000);                      // nothing moves until it's accepted
  const ev = g.accept(1, e.offer.id);
  assert.equal(ev[0].k, 'trade');
  assert.deepEqual([p.cash, q.cash], [10500, 2500]);
  assert.deepEqual([p.own.wheat, q.own.wheat], [2, 0]);
  assert.deepEqual([p.own.cattle, q.own.cattle, p.own.tractor, q.own.tractor], [0, 15, 0, 1]);
  assert.deepEqual([p.ridges, q.ridges, p.hand, q.hand], [[], [2], [4], [9]]);
  assert.equal(g.whoRents(2), 1);
  assert.equal(BF.netWorth(p) + BF.netWorth(q), total);
  assert.equal(g.offer, null);
  assert.equal(g.accept(1, e.offer.id), null);     // only once
});

test('offers are made on your own turn, one at a time, to one other farmer', () => {
  const g = game(3);
  const x = { cash: 1000 }, y = { hay: 1 };
  assert.equal(g.propose(1, 0, x, y), null);
  assert.equal(g.propose(0, 0, x, y), null);
  assert.equal(g.propose(0, 7, x, y), null);
  assert.ok(g.propose(0, 1, x, y));
  assert.equal(g.propose(0, 2, x, y), null);       // one is open already
  const id = g.offer.id;
  assert.equal(g.accept(0, id), null);             // not your own
  assert.equal(g.accept(2, id), null);             // and not somebody else's
  assert.equal(g.withdraw(1, id), null);
  assert.ok(g.withdraw(0, id));
  assert.ok(g.propose(0, 2, x, y));
  assert.ok(g.decline(2, g.offer.id));
  assert.equal(g.offer, null);
});

test('you can only trade what you have, and both sides have to give something', () => {
  const g = game();
  const [p, q] = g.players;
  assert.equal(g.propose(0, 1, { cash: 6000 }, { hay: 1 }), null);
  assert.equal(g.propose(0, 1, { cash: 1000 }, { hay: 2 }), null);
  assert.equal(g.propose(0, 1, { cash: 1000 }, {}), null);
  assert.equal(g.propose(0, 1, {}, { hay: 1 }), null);
  assert.equal(g.propose(0, 1, { deals: [3] }, { hay: 1 }), null);
  assert.equal(g.propose(0, 1, { ridges: [0] }, { hay: 1 }), null);
  p.own.tractor = 1; q.own.tractor = 1;
  assert.match(BF.cantTrade(p, q, BF.side({ tractor: 1 }), BF.side({ hay: 1 })), /already has a tractor/);
});

test('nonsense from a phone is cleaned up', () => {
  const s = BF.side({ cash: -500, hay: 'x', wheat: 1.9, cattle: Infinity, corn: -2, ridges: [0, 0, 99, 'a'], deals: 'no', extra: 5 });
  assert.deepEqual(s, { cash: 0, hay: 0, wheat: 1, corn: 0, orchard: 0, cattle: 0, tractor: 0, harvester: 0, ridges: [0], deals: [] });
  assert.ok(BF.isEmpty(BF.side(null)));
  assert.equal(BF.side({ cash: 1250 }).cash, 1200);
});

test('a counter-offer swaps who has to answer, and the old offer is gone', () => {
  const g = game();
  g.propose(0, 1, { cash: 1000 }, { hay: 1 });
  const first = g.offer.id;
  assert.ok(g.counter(1, first, { hay: 1 }, { cash: 5000 }));
  assert.equal(g.accept(1, first), null);
  assert.equal(g.accept(1, g.offer.id), null);     // it's P0's to answer now
  assert.ok(g.accept(0, g.offer.id));
  assert.deepEqual([g.players[0].cash, g.players[1].cash], [0, 10000]);
  assert.deepEqual([g.players[0].own.hay, g.players[1].own.hay], [2, 0]);
});

test('an offer that can’t be met any more can’t be accepted', () => {
  const g = game();
  g.propose(0, 1, { cash: 5000 }, { hay: 1 });
  g.players[0].cash = 100;
  assert.match(g.stuck(), /P0 doesn’t have/);
  assert.equal(g.accept(1, g.offer.id), null);
  assert.equal(g.players[1].cash, 5000);
});

test('rolling or ending your turn takes the offer back', () => {
  const g = game();
  g.propose(0, 1, { cash: 1000 }, { hay: 1 });
  const id = g.offer.id;
  g.roll(0, [1]);
  assert.equal(g.offer, null);
  assert.equal(g.accept(1, id), null);
  g.propose(0, 1, { cash: 1000 }, { hay: 1 });     // after rolling is fine too
  assert.ok(g.offer);
  g.end(0);
  assert.equal(g.offer, null);
});

test('a trade that takes a farm past the goal wins', () => {
  const g = game(2, { target: 30000 });
  g.propose(0, 1, { cash: 100 }, { hay: 1 });
  const ev = g.accept(1, g.offer.id);
  assert.ok(ev.some((e) => e.k === 'win' && e.seat === 0));
  assert.equal(g.phase, 'over');
});

test('a CPU takes a fair price, asks for the difference once, and turns down a bad one', () => {
  const g = game();
  const [p, q] = g.players;
  p.cash = 20000;
  g.propose(0, 1, { cash: 12000 }, { hay: 1 });    // it wants 12,000 for 10,000 of land
  assert.equal(CPU.answer(g, 1).t, 'accept');
  g.withdraw(0, g.offer.id);
  g.propose(0, 1, { cash: 9000 }, { hay: 1 });
  const m = CPU.answer(g, 1);
  assert.equal(m.t, 'counter');
  assert.equal(m.get.cash, 12000);
  assert.ok(g.counter(1, m.id, m.give, m.get));
  assert.ok(g.counter(0, g.offer.id, { cash: 11000 }, { hay: 1 }));
  assert.equal(CPU.answer(g, 1).t, 'decline');     // it has already named its price
  g.withdraw(0, g.offer.id);
  g.propose(0, 1, { cash: 1000 }, { hay: 1 });
  assert.equal(CPU.answer(g, 1).t, 'decline');
  g.withdraw(0, g.offer.id);
  // it keeps some cash in hand
  q.cash = 11000;
  g.propose(0, 1, { hay: 1 }, { cash: 10000 });
  assert.notEqual(CPU.answer(g, 1).t, 'accept');
});

test('a CPU never hands somebody the win', () => {
  const g = game(2, { target: 40000 });
  g.players[0].cash = 19000;                       // worth 39,000
  g.players[0].hand = [card((d) => d.gets.hay && d.price === 7000), card((d) => d.gets.corn && d.price === 15000)];
  g.propose(0, 1, { deals: g.players[0].hand.slice() }, { cash: 1500 });
  assert.equal(CPU.answer(g, 1).t, 'decline');
});

test('buying from a CPU and selling back never makes money', () => {
  for (const k of BF.GOODS) {
    const g = game();
    for (const p of g.players) { p.own[k] = 1; p.own.hay += 3; }
    const x = BF.side({ [k]: 1 });
    assert.ok(CPU.worthTo(g, 1, x, true) >= CPU.worthTo(g, 1, x, false), k);
  }
});
