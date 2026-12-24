// The playbook's pages and the play-along tutorial (js/playbook.js, js/tutor.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, CPU } = require('./helpers.js');
const PLAYBOOK = require('../../web/games/westbound/js/playbook.js');
const TUTOR = require('../../web/games/westbound/js/tutor.js');
const TABLE = require('../../web/games/westbound/js/table.js');
const RAILCARDS = require('../../web/games/westbound/js/railcards.js');

const store = () => { let kept = null; return { get: () => kept, set: (x) => { kept = x; } }; };
const switches = (yes) => Object.fromEntries(PLAYBOOK.parts.map((p) => [p.id, yes]));
const PIECE = { outlaw: 'outlaw', track: 'rail' };
// what one player's phone holds
function look(s, seat = 0, sheet = null, offer = false, tv = false) {
  const v = RULES.view(s, seat);
  const piece = v.actor !== seat ? null : s.phase === 'setup' ? (v.options.setup || (CPU.next(s, seat) || {}).v !== undefined ? 'city' : 'rail') : PIECE[s.phase];
  return TUTOR.context({ view: v, pending: piece ? { piece } : null, tv }, sheet, offer);
}

test('ids are used once, and every step and screen opens a page that exists', () => {
  const pages = PLAYBOOK.chapters().flatMap((ch) => ch.pages.map((x) => x.id));
  assert.equal(new Set(pages).size, pages.length);
  for (const p of PLAYBOOK.parts) {
    assert.ok(p.chapters.length && p.steps.length, p.id);
    assert.equal(new Set(p.steps.map((s) => s.id)).size, p.steps.length, p.id);
    for (const s of p.steps) assert.ok(PLAYBOOK.page(s.page), `${p.id}/${s.id} -> ${s.page}`);
    for (const id of Object.values(p.sheets)) assert.ok(PLAYBOOK.page(id), id);
  }
});

test('pages read properly in every kind of game, and never mention a tablet or a TV', () => {
  for (const goods of [null, 5, 8, 10]) for (const tv of [false, true]) for (const ch of PLAYBOOK.chapters()) for (const x of ch.pages) {
    const html = x.html({ goods, tv, art: (id) => `[${id}]`, cost: () => '[cost]', devCards: () => '[cards]' });
    assert.ok(html, x.id);
    assert.doesNotMatch(html, /undefined|NaN|\[object|tablet|\bTV\b|television/i, x.id);
  }
});

test('every card of the deck has words for the playbook', () => {
  assert.deepEqual([...RAILCARDS.ORDER].sort(), Object.keys(RULES.DECK).sort());
  for (const c of RAILCARDS.ORDER) assert.ok(RAILCARDS.CARDS[c].full.length, c);
});

test('steps come up as a game goes by, in words that make sense', () => {
  const met = new Set();
  for (let seed = 1; seed <= 8; seed++) {
    const s = RULES.newGame({ seats: 2 + seed % 3, seed, first: seed % 2 === 0 });
    const tutor = TUTOR.create(store());
    tutor.hear(switches(true));
    let was = null;
    for (let i = 0; i < 6000 && s.phase !== 'over'; i++) {
      const c = look(s, 0, null, false, seed % 4 === 1);
      if (was) tutor.watch(was, c);
      was = c;
      assert.ok(PLAYBOOK.page(TUTOR.pageNow(c)));
      // a player who presses Got it until there is nothing more to say
      for (let x = tutor.next(c); x; x = tutor.next(c)) {
        met.add(x.key);
        assert.doesNotMatch(x.title + x.text, /undefined|NaN|\[object|tablet|\bTV\b/i, x.key);
        assert.ok(x.text.length < 185, `${x.key} is too long for the box: ${x.text.length}`);
        tutor.learn(x.key);
      }
      const k = RULES.acting(s).find((n) => CPU.next(s, n));
      assert.ok(RULES.apply(s, k, CPU.next(s, k)).ok);
    }
    assert.equal(s.phase, 'over');
  }
  // these depend on a button pressed, an open screen or another person
  const never = PLAYBOOK.steps().map((x) => `${x.part}/${x.id}`).filter((k) => !met.has(k));
  assert.deepEqual(never.sort(), ['cards/answer', 'cards/trade-table', 'rails/pick-move']);
});

test('steps for an offer, an open screen and a piece being moved', () => {
  const s = RULES.newGame({ seats: 3, seed: 2, first: true });
  s.phase = 'main';
  const t = TUTOR.create(store());
  t.hear(Object.assign(switches(false), { cards: true }));
  assert.equal(t.next(look(s, s.turn, 'trade')).key, 'cards/trade-table');
  assert.equal(t.next(look(s, (s.turn + 1) % 3, 'trade', true)).key, 'cards/answer');
  t.hear(Object.assign(switches(false), { rails: true }));
  const c = TUTOR.context({ view: RULES.view(s, s.turn), pending: { piece: 'move', what: 'train' } }, 'move', false);
  assert.equal(t.next(c).key, 'rails/pick-move');
  assert.match(t.next(c).text, /coal/);
});

test('doing a thing ends its step', () => {
  const s = RULES.newGame({ seats: 3, seed: 1 });
  const me = RULES.actor(s), t = TUTOR.create(store());
  t.hear(switches(true));
  t.learn('base/welcome');
  const was = look(s, me);
  assert.equal(t.next(was).key, 'base/first-city');
  assert.ok(RULES.apply(s, me, CPU.next(s, me)).ok);
  while (RULES.actor(s) !== me) assert.ok(RULES.apply(s, RULES.actor(s), CPU.next(s, RULES.actor(s))).ok);
  t.watch(was, look(s, me));
  assert.notEqual((t.next(look(s, me)) || {}).key, 'base/first-city');
});

test('laying, building and buying each end their own step, with a spot being picked on the way', () => {
  for (const [piece, key] of [['rail', 'rails/build-rail'], ['settler', 'rails/build-settler'], ['train', 'rails/build-train'], ['dev', 'cards/buy-dev']]) {
    const s = RULES.newGame({ seats: 3, seed: 1, first: true }), me = s.turn;
    s.phase = 'main';
    Object.assign(s.seats[me].hand, { wood: 3, coal: 3, cattle: 3, grain: 3, ore: 3 });
    const all = store(), t = TUTOR.create(all);
    t.hear(switches(true));
    const home = look(s, me);
    const keys = () => { const x = TUTOR.create({ get: all.get, set() {} }), out = []; for (let n = x.next(look(s, me)); n; n = x.next(look(s, me))) { out.push(n.key); x.learn(n.key); } return out; };
    assert.ok(keys().includes(key), key);
    const placing = TUTOR.context({ view: RULES.view(s, me), pending: piece === 'dev' ? null : { piece } }, 'build', false);
    t.watch(home, placing);
    const at = piece === 'dev' ? null : RULES.spots(s, me, piece)[0];
    const r = RULES.apply(s, me, piece === 'dev' ? { t: 'buyDev' } : { t: 'build', piece, at });
    assert.ok(r.ok, r.why);
    if (s.phase === 'track') RULES.apply(s, me, { t: 'endTrack' });
    t.watch(placing, look(s, me));
    assert.ok(!keys().includes(key), `${key} still shows`);
  }
});

test('only the parts that are switched on speak, and a player’s own switch counts until the table’s is flipped', () => {
  const s = RULES.newGame({ seats: 3, seed: 1, first: true }), c = look(s);
  const kept = store(), t = TUTOR.create(kept);
  assert.equal(t.next(c), null);
  t.hear(switches(false));
  t.set('base', true);
  assert.equal(t.next(c).key, 'base/welcome');
  assert.ok(TUTOR.create(kept).on('base')); // remembered
  t.hear(switches(false));
  assert.ok(t.on('base'));                  // the table said nothing new
  t.hear(switches(true));
  t.hear(switches(false));
  assert.ok(!t.on('base'));                 // now it did
});

test('phones hear the table’s switches and how many goods win', () => {
  const sent = [], tutor = { base: true };
  const T = TABLE.create({ send: (pad, m) => sent.push(m), emit() {}, now: () => 0, seed: 1, tutor: () => tutor });
  T.join({ pad: 1, phone: 'a', name: 'Ann' });
  const m = sent.at(-1);
  assert.equal(m.t, 'lobby');
  assert.deepEqual(m.tutor, tutor);
  assert.equal(m.goods, 10);
  T.setOption('goods', 'quick');
  assert.equal(sent.at(-1).goods, 5);
  T.addCpu(); T.start();
  assert.equal(sent.at(-1).t, 'state');
  assert.deepEqual(sent.at(-1).tutor, tutor);
});
