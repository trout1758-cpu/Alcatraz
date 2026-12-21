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

test('the board is one year: 52 weeks, 12 a side plus 4 corners, every crop has its seasons', () => {
  assert.equal(BF.SQUARES.length, 52);
  assert.equal(BF.SQUARES[0].kind, 'newyear');
  for (const i of [13, 26, 39]) assert.equal(BF.SQUARES[i].kind, 'corner');
  for (const [i, s] of BF.SQUARES.entries()) {
    if (i % 13) assert.match(s.name, /^[A-Z][a-z]+, week [1-4]$/);
    assert.ok(s.short, i);
    if (s.kind === 'event' || s.kind === 'deal' || s.kind === 'corner') assert.ok(s.text, s.name);
    if (s.goto !== undefined) assert.ok(s.goto > i && BF.SQUARES[s.goto].season !== undefined);
  }
  assert.equal(BF.SQUARES[1].name, 'January, week 1');
  assert.equal(BF.SQUARES[51].name, 'December, week 4');
  const crops = BF.SEASONS.map((h) => h.crop);
  for (const c of Object.keys(BF.CROPS)) assert.ok(crops.includes(c), c);
  assert.equal(crops.filter((c) => c === 'hay').length, 4);
  assert.equal(crops.filter((c) => c === 'orchard').length, 2);
  for (const [k, h] of BF.SEASONS.entries()) for (let i = h.from; i <= h.to; i++) assert.equal(BF.SQUARES[i].season, k);
});

test('every card says something and only uses known effects', () => {
  const KNOWN = new Set(['text', 'goto', 'cash', 'per', 'each', 'need', 'mod', 'all', 'herd', 'calves', 'overfeed', 'skip', 'others', 'deal', 'loanPct']);
  for (const c of BF.BILLS.concat(BF.ALMANAC)) {
    assert.ok(c.text && c.text.length > 10);
    for (const k of Object.keys(c)) assert.ok(KNOWN.has(k), `${k} in "${c.text}"`);
    if (c.per) assert.ok(['hay', 'wheat', 'corn', 'orchard', 'cattle', 'crops', 'fields', 'grain'].includes(c.per));
    if (c.mod) for (const k of Object.keys(c.mod)) assert.ok(BF.CROPS[k]);
  }
  for (const d of BF.DEALS) {
    assert.ok(d.title && d.price > 0);
    for (const k of Object.keys(d.gets)) assert.ok(BF.CROPS[k] || BF.GEAR[k], k);
  }
  assert.ok(BF.BILLS.length >= 20 && BF.ALMANAC.length >= 30 && BF.DEALS.length >= 25);
});

test('everyone starts with the same small farm', () => {
  const g = game(3);
  for (const p of g.players) {
    assert.equal(p.cash, 5000);
    assert.equal(p.loan, 5000);
    assert.equal(p.own.hay, 1);
    assert.equal(p.own.wheat, 1);
    assert.equal(BF.netWorth(p), 25000);
  }
  assert.equal(g.turn, 0);
  assert.equal(g.phase, 'office');
});

test('only the farmer whose turn it is can roll, and only once', () => {
  const g = game();
  assert.equal(g.roll(1), null);
  assert.ok(g.roll(0, [1, 2]));
  assert.equal(g.players[0].pos, 3);
  assert.equal(g.roll(0, [1, 2]), null);
  assert.equal(g.end(1), null);
  assert.ok(g.end(0));
  assert.equal(g.turn, 1);
  assert.equal(g.phase, 'office');
});

test('passing New Year pays wages and charges interest', () => {
  const g = game();
  const p = g.players[0];
  p.pos = 50;
  p.loan = 20000;
  const ev = g.roll(0, [2, 2]); // 51, 0 (New Year), 1, 2
  const ny = ev.find((e) => e.k === 'newyear');
  assert.ok(ny);
  assert.equal(ny.interest, 2000);
  assert.equal(p.year, 2);
  assert.equal(p.pos, 2);
});

test('a harvest you pass pays for every field, times the next-harvest bonus, then a bill', () => {
  const g = game();
  const p = g.players[0];
  p.pos = 18;
  p.own.hay = 3;
  p.own.tractor = 1;
  p.mods.hay = 2;
  const ev = g.roll(0, [1, 3]); // 21-22 = first hay cutting
  const h = ev.find((e) => e.k === 'harvest');
  assert.equal(h.crop, 'hay');
  assert.equal(h.units, 3);
  assert.equal(h.gross, Math.round((BF.CROPS.hay.pay[h.die - 1] * 3 * 2) / 100) * 100);
  assert.equal(h.hire, 0);
  assert.equal(p.mods.hay, undefined);
  const after = ev.slice(ev.indexOf(h));
  assert.ok(after.some((e) => e.k === 'card' && e.deck === 'bills'));
});

test('no harvester: a crew brings in the wheat, for a price', () => {
  const g = game();
  const p = g.players[0];
  p.pos = 29;
  p.own.wheat = 2;
  p.done[2] = true;
  const h = g.roll(0, [1, 1]).find((e) => e.k === 'harvest');
  assert.equal(h.crop, 'wheat');
  assert.equal(h.hire, 2 * BF.HIRE.wheat.each);
});

test('no crop, no harvest and no bill', () => {
  const g = game();
  const p = g.players[0];
  p.pos = 22;
  p.done[0] = true;
  const ev = g.roll(0, [1, 1]); // cherry picking, and no orchard
  assert.ok(!ev.some((e) => e.k === 'harvest' || (e.k === 'card' && e.deck === 'bills')));
});

test('each harvest season pays once a year, however many of its weeks you stop on', () => {
  const g = game();
  const p = g.players[0];
  p.pos = 29;
  p.done[2] = true;
  const first = g.roll(0, [1, 1]).filter((e) => e.k === 'harvest'); // 30, 31: wheat
  assert.deepEqual(first.map((e) => e.crop), ['wheat']);
  g.end(0); g.roll(1, [1, 1]); g.end(1);
  const again = g.roll(0, [1, 1]).filter((e) => e.k === 'harvest'); // 32, 33: still wheat
  assert.equal(again.length, 0);
  // next year it pays again
  p.done = {};
  p.pos = 29;
  g.end(0); g.roll(1, [1, 1]); g.end(1);
  assert.equal(g.roll(0, [1, 1]).filter((e) => e.k === 'harvest').length, 1);
});

test('a long roll brings in every season it drives through', () => {
  const g = game();
  const p = g.players[0];
  p.own.orchard = 1;
  p.pos = 20;
  const crops = g.roll(0, [6, 6]).filter((e) => e.k === 'harvest').map((e) => e.crop); // 21 to 32
  assert.deepEqual(crops, ['hay', 'orchard', 'hay', 'wheat']);
});

test('a square that sends you ahead jumps there and harvests the season you land in', () => {
  const g = game();
  const p = g.players[0];
  p.pos = 16;
  const ev = g.roll(0, [1, 1]); // 18: early spring, go to 21
  const j = ev.find((e) => e.k === 'jump');
  assert.deepEqual([j.from, j.pos], [18, 21]);
  assert.equal(p.pos, 21);
  assert.ok(ev.indexOf(ev.find((e) => e.k === 'harvest' && e.crop === 'hay')) > ev.indexOf(j));
  assert.equal(p.done[0], true);
});

test('a natural roll is one die', () => {
  const g = game();
  for (let i = 0; i < 40; i++) {
    const s = g.turn;
    const r = g.roll(s).find((e) => e.k === 'roll');
    assert.equal(r.dice.length, 1);
    assert.ok(r.n >= 1 && r.n <= 6);
    g.end(s);
  }
});

test('ridges: rent one for grazing, one farmer each, rent again every New Year', () => {
  const g = game();
  const [p, q] = g.players;
  p.cash = 10000;
  p.own.cattle = 40;
  assert.equal(BF.feeds(p), 20);
  const ev = g.rent(0, 1); // North Ridge, 30 head
  assert.deepEqual(ev[0], { k: 'rent', seat: 0, ridge: 1, cost: 3000 });
  assert.equal(p.cash, 7000);
  assert.equal(BF.feeds(p), 50);
  assert.equal(g.rent(0, 1), null);                 // already yours
  g.roll(0, [1, 1]); g.end(0);
  assert.equal(g.rent(1, 1), null);                 // somebody else has it
  q.cash = 1000;
  assert.equal(g.rent(1, 0), null);                 // can't afford it
  g.roll(1, [1, 1]); g.end(1);
  // no overfeed charge while the ridge feeds them
  const before = p.cash;
  g.apply(p, { overfeed: 100 }, []);
  assert.equal(p.cash, before);
  // New Year: wages, interest, then the rent
  p.pos = 51;
  const ny = g.roll(0, [1]);
  assert.ok(ny.some((e) => e.k === 'cash' && e.why === 'rent' && e.n === -3000));
  g.end(0); g.roll(1, [1, 1]); g.end(1);
  assert.ok(g.unrent(0, 1));
  assert.deepEqual(p.ridges, []);
  assert.equal(g.whoRents(1), -1);
});

test('buying a deal: 20% down, the rest on the loan, and the bank has a limit', () => {
  const g = game();
  const p = g.players[0];
  const corn = BF.DEALS.findIndex((d) => d.gets.corn && d.price === 20000);
  p.hand.push(corn);
  p.cash = 3000;
  assert.match(BF.cantBuy(p, BF.DEALS[corn]), /down payment/);
  assert.equal(g.buy(0, corn), null);
  p.cash = 4000;
  const ev = g.buy(0, corn);
  assert.equal(ev[0].down, 4000);
  assert.equal(p.cash, 0);
  assert.equal(p.loan, 5000 + 16000);
  assert.equal(p.own.corn, 1);
  assert.equal(p.hand.length, 0);
  // too much debt
  const corn2 = BF.DEALS.findIndex((d, i) => i !== corn && d.gets.corn);
  p.hand.push(corn2);
  p.cash = 10000;
  p.loan = 45000;
  assert.match(BF.cantBuy(p, BF.DEALS[corn2]), /lend/);
  // one tractor is enough
  const tractor = BF.DEALS.findIndex((d) => d.gets.tractor);
  p.own.tractor = 1;
  assert.match(BF.cantBuy(p, BF.DEALS[tractor]), /already/);
});

test('a farmer can throw a deal away, even on someone else’s turn', () => {
  const g = game();
  g.players[1].hand.push(3);
  assert.ok(g.pass(1, 3));
  assert.equal(g.players[1].hand.length, 0);
  assert.equal(g.pass(1, 3), null);
});

test('borrowing and paying back', () => {
  const g = game();
  const p = g.players[0];
  g.borrow(0, 10500);
  assert.equal(p.loan, 15000);
  assert.equal(p.cash, 15000);
  g.borrow(0, 100000);
  assert.equal(p.loan, BF.LIMIT);
  assert.equal(p.cash, BF.LIMIT);
  g.repay(0, 20000);
  assert.equal(p.loan, BF.LIMIT - 20000);
  g.repay(0, 1e6); // only what you owe
  assert.equal(p.loan, 0);
  assert.equal(p.cash, 0);
  assert.equal(g.borrow(1, 1000), null);
});

test('a bill you can’t pay: the bank lends what it can, then you sell at half price', () => {
  const g = game();
  const p = g.players[0];
  p.cash = 1000;
  p.loan = 48000;
  p.own.cattle = 15;
  const ev = [];
  g.pay(p, 8000, ev, 'test');
  // 1,000 cash + 2,000 loan, then 10 head (worth 5,000) for 2,500, then 5 head for 1,300 (rounded), then hay for 5,000
  assert.equal(p.loan, BF.LIMIT);
  assert.ok(ev.some((e) => e.k === 'sold' && e.what === 'cattle'));
  assert.ok(p.cash >= 0);
  const before = BF.netWorth(p);
  assert.ok(before < 25000);
  // nothing at all left: the bank carries it
  const q = g.players[1];
  q.cash = 0; q.loan = BF.LIMIT; q.own = { hay: 0, wheat: 0, corn: 0, orchard: 0, cattle: 0, tractor: 0, harvester: 0 };
  g.pay(q, 3000, [], 'test');
  assert.equal(q.loan, BF.LIMIT + 3000);
  assert.equal(q.cash, 0);
});

test('cards: per-field bills, calves, herd losses, the cold snap, and paying the neighbors', () => {
  const g = game(3);
  const p = g.players[0];
  p.own.cattle = 23;
  let ev = [];
  g.apply(p, { calves: 5 }, ev);
  assert.equal(p.own.cattle, 27);
  g.apply(p, { herd: -30, need: 'cattle' }, ev);
  assert.equal(p.own.cattle, 0);
  ev = [];
  g.apply(p, { herd: -2, need: 'cattle' }, ev);
  assert.equal(ev[0].k, 'none');
  p.cash = 10000;
  g.apply(p, { per: 'fields', each: -200 }, []);
  assert.equal(p.cash, 9600);
  p.own.cattle = 30;
  g.apply(p, { overfeed: 100 }, []); // 1 field of hay feeds 20
  assert.equal(p.cash, 8600);
  g.apply(p, { others: -500 }, []);
  assert.equal(p.cash, 7600);
  assert.equal(g.players[1].cash, 5500);
  g.apply(p, { mod: { wheat: 0.5 }, all: true }, []);
  assert.ok(g.players.every((q) => q.mods.wheat === 0.5));
});

test('a farmer who hurt their back misses their next turn', () => {
  const g = game(3);
  g.apply(g.players[1], { skip: true }, []);
  g.roll(0, [1, 1]);
  const ev = g.end(0);
  assert.ok(ev.some((e) => e.k === 'skipped' && e.seat === 1));
  assert.equal(g.turn, 2);
  assert.equal(g.players[1].skip, false);
});

test('reaching the goal wins, and the game stops', () => {
  const g = game(2, { target: 30000 });
  g.players[1].cash = 20000; // worth 40k, but it's not about turns: the richest past the goal wins
  const ev = g.roll(0, [1, 1]);
  assert.ok(ev.some((e) => e.k === 'win' && e.seat === 1));
  assert.equal(g.phase, 'over');
  assert.equal(g.roll(0, [1, 1]), null);
});

test('decks reshuffle when they run out', () => {
  const g = game();
  const seen = new Set();
  for (let i = 0; i < BF.BILLS.length * 3; i++) { const ev = []; g.draw('bills', g.players[0], ev); seen.add(ev[0].card); g.players[0].cash = 1e6; }
  assert.equal(seen.size, BF.BILLS.length);
});

// a whole game of CPU farmers
function cpuGame(n, target, seed) {
  const g = new BF.Game({ players: Array.from({ length: n }, (_, i) => ({ name: 'C' + i, cpu: true })), target, rng: seeded(seed) });
  const office = (s) => { let m; while (g.phase !== 'over' && (m = CPU.nextMove(g, s))) { const r = m.t === 'buy' ? g.buy(s, m.card) : m.t === 'repay' ? g.repay(s, m.n) : m.t === 'rent' ? g.rent(s, m.ridge) : m.t === 'unrent' ? g.unrent(s, m.ridge) : g.pass(s, m.card); if (!r) break; } };
  for (let guard = 0; guard < 5000 && g.phase !== 'over'; guard++) {
    const s = g.turn;
    office(s);
    if (g.phase === 'over') break;
    g.roll(s);
    office(s);
    if (g.phase === 'over') break;
    g.end(s);
  }
  return g;
}

test('CPU games finish in a sensible number of years for every goal and table size', () => {
  for (const n of [2, 4, 6]) {
    for (const [k, target] of Object.entries(BF.TARGETS)) {
      const years = [];
      for (let seed = 1; seed <= 30; seed++) {
        const g = cpuGame(n, target, seed);
        assert.equal(g.phase, 'over', `${n} players, ${k}, seed ${seed}`);
        years.push(g.players[g.winner].year);
      }
      years.sort((a, b) => a - b);
      const median = years[15];
      const [lo, hi] = { quick: [2, 5], standard: [3, 7], long: [4, 10] }[k];
      assert.ok(median >= lo && median <= hi, `${n} players, ${k}: median year ${median}`);
    }
  }
});

test('CPUs keep a cushion of cash and never borrow past the limit by choice', () => {
  const g = cpuGame(4, BF.TARGETS.standard, 3);
  assert.ok(g.turns > 20);
  for (const p of g.players) assert.ok(p.loan <= BF.LIMIT + 20000);
});
