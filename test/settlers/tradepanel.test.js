'use strict';
// The phone's trading table: what the bank takes, and what can be sent to players.
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, ok, give, main } = require('./helpers.js');
const TRADE = require('../../web/games/settlers/pad/trade.js');

const see = (s, seat = 0) => RULES.view(s, seat);

test('the prices on the phone are the rules’ prices', () => {
  assert.equal(TRADE.COINS, RULES.COINS.price);
  assert.equal(TRADE.FISH, RULES.FISH_COST.bank);
});

test('picking the bank lays its whole price, and the deal is one the rules accept', () => {
  const s = main();
  give(s, 0, { wood: 5 });
  const v = see(s), n = v.options.bankRates.wood, t = TRADE.table([1, 2]);
  TRADE.lay(t, 'wood', v);
  assert.equal(TRADE.deal(t, v), null);
  TRADE.want(t, 'ore');
  TRADE.pickBank(t, v);
  assert.equal(t.give.wood, n);
  const d = TRADE.deal(t, v);
  assert.deepEqual(d, { t: 'bankTrade', give: 'wood', get: 'ore' });
  const ore = s.seats[0].hand.ore;
  ok(s, 0, d);
  assert.equal(s.seats[0].hand.ore, ore + 1);
});

test('the bank gives one card, and never the kind it takes', () => {
  const s = main();
  give(s, 0, { wood: 4 });
  const v = see(s), t = TRADE.table([1]);
  TRADE.pickBank(t, v);
  TRADE.want(t, 'ore');
  TRADE.want(t, 'grain');
  assert.deepEqual([t.get.ore, t.get.grain], [0, 1]);
  assert.match(TRADE.lay(t, 'grain', v), /itself/);
  assert.equal(TRADE.lay(t, 'wood', v), null);
  assert.match(TRADE.want(t, 'wood'), /itself/);
});

test('an offer needs cards on both sides and someone to send it to', () => {
  const s = main();
  give(s, 0, { wood: 2 });
  const v = see(s), t = TRADE.table([1]);
  TRADE.lay(t, 'wood', v);
  assert.equal(TRADE.offerable(t), false);
  TRADE.want(t, 'ore');
  assert.equal(TRADE.offerable(t), true);
  TRADE.pickPlayer(t, 1);
  assert.equal(TRADE.offerable(t), false);
});

test('no more cards go down than are in hand', () => {
  const s = main();
  const v = see(s), t = TRADE.table([1]);
  for (let i = 0; i < 30; i++) TRADE.lay(t, 'wood', v);
  assert.equal(t.give.wood, v.hand.wood);
});

test('coins and fish only go to the bank', () => {
  const v = { hand: { wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 }, bank: { wood: 1, brick: 1, wool: 1, grain: 1, ore: 0 }, options: { coinTrades: 1, fish: ['bank'], bankRates: {} } };
  const t = TRADE.table([1]);
  TRADE.pay(t, 'coins');
  assert.equal(TRADE.offerable(t), false);
  TRADE.want(t, 'wood');
  assert.deepEqual(TRADE.deal(t, v), { t: 'coinTrade', get: 'wood' });
  TRADE.pay(t, 'fish');
  assert.deepEqual(TRADE.deal(t, v), { t: 'fish', use: 'bank', res: 'wood' });
  TRADE.want(t, 'ore'); // the bank has none
  assert.equal(TRADE.deal(t, v), null);
  TRADE.pickPlayer(t, 1);
  assert.equal(t.pay, null);
});
