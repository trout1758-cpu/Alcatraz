// The playbook's pages and the play-along tutorial (js/playbook.js, js/tutor.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { RULES } = require('./helpers.js');
const PLAYBOOK = require('../../web/games/settlers/js/playbook.js');
const TUTOR = require('../../web/games/settlers/js/tutor.js');
const TABLE = require('../../web/games/settlers/js/table.js');
const CPU = require('../../web/games/settlers/js/cpu.js');

const ALL = Object.fromEntries(RULES.EXPANSIONS.map((x) => [x.id, true]));
const pageCtx = (ex, tv) => ({ ex, tv, win: 10, art: (id) => `[${id}]`, cost: () => '[cost]', devCards: () => '[cards]', progressCards: () => '[cards]' });
const store = () => { let kept = null; return { get: () => kept, set: (x) => { kept = x; } }; };
const switches = (yes) => Object.fromEntries(PLAYBOOK.parts.map((p) => [p.id, yes]));

test('every expansion has its own part, pages and steps', () => {
  assert.deepEqual(PLAYBOOK.parts.map((p) => p.id).sort(), ['base'].concat(RULES.EXPANSIONS.map((x) => x.id)).sort());
  for (const p of PLAYBOOK.parts) assert.ok(p.chapters.length && p.steps.length, p.id);
});

test('ids are used once, and every step and screen opens a page that exists', () => {
  const pages = PLAYBOOK.parts.flatMap((p) => p.chapters.flatMap((ch) => ch.pages.map((x) => x.id)));
  assert.equal(new Set(pages).size, pages.length);
  for (const p of PLAYBOOK.parts) {
    assert.equal(new Set(p.steps.map((s) => s.id)).size, p.steps.length, p.id);
    for (const s of p.steps) assert.ok(PLAYBOOK.page(s.page), `${p.id}/${s.id} -> ${s.page}`);
    for (const id of Object.values(p.sheets)) assert.ok(PLAYBOOK.page(id), id);
  }
});

test('pages read properly in every kind of game, and never mention a tablet or a TV', () => {
  for (const ex of [{}, ALL, { seafarers: true }, { cities: true }]) {
    for (const tv of [false, true]) {
      for (const p of PLAYBOOK.parts) for (const ch of p.chapters) for (const x of ch.pages) {
        const html = x.html(pageCtx(ex, tv));
        assert.ok(html, x.id);
        assert.doesNotMatch(html, /undefined|NaN|\[object/, x.id);
        assert.doesNotMatch(html, /tablet|\bTV\b|television/i, x.id);
      }
    }
  }
});

test('a game with Explorers has no word of the robber, development cards or (without Cities & Knights) building cities', () => {
  const words = (ex) => PLAYBOOK.chapters(ex).here.filter((ch) => ch.part !== 'explorers').flatMap((ch) => ch.pages).map((x) => [x.id, x.html(pageCtx(ex, false))]);
  const rest = Object.fromEntries(RULES.EXPANSIONS.map((x) => [x.id, x.id !== 'cities']));
  for (const ex of [{ explorers: true }, rest, ALL]) {
    for (const [id, html] of words(ex)) {
      if (id !== 'army') assert.doesNotMatch(html.replace('Progress cards take the place of development cards', ''), /[Dd]evelopment card|Dev Cards|[Kk]night card/, id);
      assert.doesNotMatch(html, /\b[Rr]obber\b/, id);
    }
  }
  const costs = PLAYBOOK.page('costs').html;
  assert.match(costs(pageCtx({ explorers: true })), /Caravel/);
  assert.doesNotMatch(costs(pageCtx({ explorers: true })), /City/);
  assert.match(costs(pageCtx({ explorers: true, cities: true })), /City/);
});

test('chapters: the ticked expansions are in the game, the rest are kept apart', () => {
  const ids = (list) => list.map((ch) => ch.id);
  const plain = PLAYBOOK.chapters({});
  assert.ok(ids(plain.here).includes('dev') && ids(plain.other).includes('seafarers'));
  const ck = PLAYBOOK.chapters({ cities: true });
  assert.ok(ids(ck.here).includes('cities') && ids(ck.other).includes('dev'));
});

// a table of CPUs played by one "phone": every message it gets goes to the tutorial
function playThrough(ex, seed, onStep, tv) {
  const state = RULES.newGame({ seats: 4, layout: 'random', tokens: 'random', seed, expansions: ex });
  const tutor = TUTOR.create(store());
  tutor.hear(switches(true));
  const seen = new Map();
  let was = null;
  for (let i = 0; i < 4000 && state.phase !== 'over'; i++) {
    const mine = RULES.acting(state).includes(0);
    const kind = state.phase === 'setup' ? 'setup' : state.phase === 'robber' ? 'robber' : state.phase === 'caravan' ? 'camel' : state.phase === 'tasks' ? (state.tasks.find((t) => t.seat === 0) || {}).k : null;
    const pend = mine && kind && !(state.phase === 'tasks' && !RULES.CITIES.BOARD_TASKS.includes(kind)) ? { piece: kind } : null;
    const c = TUTOR.context({ view: RULES.view(state, 0), pending: pend, tv }, null, false);
    if (was) tutor.watch(was, c);
    was = c;
    assert.ok(PLAYBOOK.page(TUTOR.pageNow(c)));
    const s = tutor.next(c);
    if (s) { if (!seen.has(s.key)) onStep(s, c); seen.set(s.key, s); tutor.learn(s.key); }
    const k = RULES.acting(state).find((x) => CPU.next(state, x));
    if (k === undefined) break;
    assert.ok(RULES.apply(state, k, CPU.next(state, k)).ok);
  }
  return seen;
}

test('steps come up as a game goes by, in words that make sense', () => {
  const games = [{}, ALL].concat(RULES.EXPANSIONS.map((x) => ({ [x.id]: true })));
  const met = new Set();
  games.forEach((ex, i) => {
    for (const seed of [i + 1, i + 50]) {
      playThrough(ex, seed, (s) => {
        met.add(s.key);
        assert.doesNotMatch(s.title + s.text, /undefined|NaN|\[object|tablet|\bTV\b/i, s.key);
        assert.ok(s.text.length < 185, `${s.key} is too long for the box: ${s.text.length}`);
      }, i % 2 === 1);
    }
  });
  // every part of the game says something about itself
  for (const p of PLAYBOOK.parts) assert.ok([...met].some((k) => k.startsWith(`${p.id}/`)), p.id);
});

test('only the parts that are switched on speak', () => {
  const state = RULES.newGame({ seats: 3, layout: 'beginner', tokens: 'spiral', seed: 1, expansions: { cities: true } });
  const c = TUTOR.context({ view: RULES.view(state, 0), pending: { piece: 'setup' } }, null, false);
  const t = TUTOR.create(store());
  assert.equal(t.next(c), null);
  t.hear(Object.assign(switches(false), { cities: true }));
  assert.equal(t.next(c).key, 'cities/ck-intro');
  t.learn('cities/ck-intro');
  assert.equal(t.next(c), null);
});

test('a player’s own switch counts until the table’s is flipped, and on again starts over', () => {
  const kept = store(), t = TUTOR.create(kept);
  t.hear(switches(false));
  t.set('base', true);
  assert.ok(t.on('base'));
  t.learn('base/welcome');
  assert.ok(TUTOR.create(kept).on('base')); // remembered
  t.hear(switches(false));
  assert.ok(t.on('base'));                  // the table said nothing new
  t.hear(switches(true));
  t.hear(switches(false));
  assert.ok(!t.on('base'));                 // now it did
  const state = RULES.newGame({ seats: 3, layout: 'beginner', tokens: 'spiral', seed: 1 });
  const c = TUTOR.context({ view: RULES.view(state, 0), pending: { piece: 'setup' } }, null, false);
  t.set('base', true);
  assert.equal(t.next(c).key, 'base/welcome');
});

test('doing a thing ends its step', () => {
  const state = RULES.newGame({ seats: 3, layout: 'beginner', tokens: 'spiral', seed: 1 });
  const at = () => TUTOR.context({ view: RULES.view(state, 0), pending: { piece: 'setup' } }, null, false);
  const t = TUTOR.create(store());
  t.hear(switches(true));
  t.learn('base/welcome');
  const was = at();
  assert.equal(t.next(was).key, 'base/first-spot');
  assert.ok(RULES.apply(state, 0, { t: 'placeSettlement', v: RULES.spots(state, 0, 'settlement')[0] }).ok);
  t.watch(was, at());
  assert.notEqual((t.next(at()) || {}).key, 'base/first-spot');
});

test('phones hear the table’s switches and the lobby’s expansions', () => {
  const sent = [], tutor = { base: true };
  const T = TABLE.create({ send: (pad, m) => sent.push(m), emit() {}, now: () => 0, seed: 1, tutor: () => tutor });
  T.join({ pad: 1, phone: 'a', name: 'Ann' });
  T.setExpansion('cities', true);
  const m = sent.at(-1);
  assert.equal(m.t, 'lobby');
  assert.deepEqual(m.tutor, tutor);
  assert.ok(m.expansions.cities);
  assert.equal(m.win, 13);
  T.setGoal(20);
  assert.equal(sent.at(-1).win, 20);
});
