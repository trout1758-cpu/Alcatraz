'use strict';
// What the pages need to find: sounds, pictures, card faces, and a map that can't be turned.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { RULES } = require('./helpers.js');
const GAME = path.join(__dirname, '../../web/games/westbound');
const read = (f) => fs.readFileSync(path.join(GAME, f), 'utf8');

const TAKES = Object.fromEntries([...read('js/view/sfx.js').match(/const TAKES = \{([\s\S]*?)\};/)[1].matchAll(/(\w+): (\d+)/g)].map((m) => [m[1], +m[2]]));

test('every sound asked for has its files, and no file is left over', () => {
  for (const f of ['js/tablet.js', 'js/view/cutscene.js']) for (const call of read(f).matchAll(/sfx\.play\(((?:[^()]|\([^()]*\))*)\)/g)) {
    for (const [, name] of call[1].replace(/[!=]==? *'\w+'/g, '').matchAll(/'(\w+)'/g)) assert.ok(TAKES[name], `${f}: no sound called ${name}`);
  }
  const want = Object.entries(TAKES).flatMap(([name, n]) => (n === 1 ? [name] : Array.from({ length: n }, (_, i) => name + (i + 1))));
  assert.deepEqual(fs.readdirSync(path.join(GAME, 'sounds')).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort(), want.sort());
});

test('every card in the deck has a picture, a name and its rules', () => {
  const CARDS = require('../../web/games/westbound/js/railcards.js');
  assert.deepEqual([...CARDS.ORDER].sort(), Object.keys(RULES.DECK).sort());
  for (const c of CARDS.ORDER) {
    assert.ok(CARDS.ART[c].length > 200, c);
    for (const full of [false, true]) assert.ok(CARDS.html(c, { full }).includes(CARDS.CARDS[c].name));
    assert.ok(read('css/cards.css').includes(`.dc-${c} `), c);
  }
});

test('every piece on the phone has its photograph in every player color', () => {
  const ART = require('../../web/games/westbound/js/buildart.js'), { COLORS } = require('../../web/games/westbound/js/seats.js');
  for (const color of COLORS) for (const f of ART.files(color)) assert.ok(fs.existsSync(path.join(GAME, 'pad', f)), f);
});

test('the map never turns: a finger only moves it, whichever way it is seen', () => {
  const RIG = require('../../web/games/westbound/js/rig.js');
  assert.ok(!('orbit' in RIG.createRig()));
  assert.doesNotMatch(read('js/tablet.js'), /otation|setTurns|turnTo/);
});

test('the bank’s prices on the trading table are the rules’ prices', () => {
  const TRADE = require('../../web/games/westbound/pad/trade.js');
  const { ok, give, main } = require('./helpers.js');
  const s = main(), me = s.turn;
  give(s, me, { coal: 5, gold: 9 });
  for (const [from, to] of [['coal', 'ore'], ['gold', 'grain'], ['gold', 'wood']]) {
    const v = RULES.view(s, me), t = TRADE.table([]);
    TRADE.want(t, to);
    TRADE.pickBank(t, v);
    assert.equal(TRADE.lay(t, from, v), null);
    ok(s, me, TRADE.deal(t, v));
  }
  const v = RULES.view(s, me), t = TRADE.table([]);
  TRADE.pickBank(t, v);
  assert.match(TRADE.lay(t, 'gold', v), /no more gold/); // twice a turn
});

test('Westbound is inside Settlers: not on the shelf, offered in both lobbies, and joined phones carry over', () => {
  const web = path.join(GAME, '../..'), at = (f) => fs.readFileSync(path.join(web, f), 'utf8');
  assert.doesNotMatch(at('games/games.js'), /id: 'westbound'/);
  assert.match(at('games/settlers/index.html'), /<script src="js\/editions\.js">/);
  assert.match(read('index.html'), /<script src="\.\.\/settlers\/js\/editions\.js">/);
  const key = /sessionStorage\.setItem\('([\w-]+)'/;
  assert.equal(read('pad/pad.js').match(key)[1], at('games/settlers/pad/pad.js').match(key)[1]);
});
