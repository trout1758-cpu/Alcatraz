'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, G, rigDice, give, empty } = require('./helpers.js');
const TABLE = require('../../web/games/settlers/js/table.js');

// a table with a fake clock and a record of everything sent
// (the first player is the one sitting first clockwise, unless `first` says otherwise)
function rig(seed = 5, first = () => 0) {
  const clock = { t: 0 };
  const sent = [];
  const events = [];
  const deps = { send: (pad, msg) => sent.push({ pad, msg }), emit: (e) => events.push(e), now: () => clock.t, seed, first };
  const T = TABLE.create(deps);
  const last = (pad, type) => { for (let i = sent.length - 1; i >= 0; i--) if (sent[i].pad === pad && (!type || sent[i].msg.t === type)) return sent[i].msg; return null; };
  const run = (ms) => { for (let i = 0; i < ms / 250; i++) { clock.t += 250; T.tick(); } };
  return { T, clock, sent, events, deps, last, run };
}

// three phones (pads 1-3) and optionally CPUs, started
function started(cpus = 0, seed = 5) {
  const r = rig(seed);
  for (let i = 1; i <= 3 - cpus; i++) r.T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
  for (let i = 0; i < cpus; i++) r.T.addCpu();
  assert.equal(r.T.start(), true);
  return r;
}

const padOf = (r, seat) => { const e = r.T.seats.list.find((x) => x.seat === seat); return Number(e.phone.slice(2)); };

// the acting seat places its setup settlement and road by tapping, then confirms once
function setupStep(r) {
  const p = r.T.pending;
  if (r.T.seats.list.find((e) => e.seat === p.seat).cpu) { r.run(1000); return; }
  if (p.kind === 'setup') {
    assert.equal(r.T.tap('vertex', p.spots[0]), true);
    assert.equal(r.T.tap('edge', r.T.pending.roadSpots[0]), true);
  } else assert.equal(r.T.tap('edge', p.spots[0]), true);
  r.T.message(padOf(r, p.seat), { t: 'confirm' });
}

test('lobby: phones join, CPUs fill, start needs 2-4 (or 5-6 with the expansion)', () => {
  const r = rig();
  r.T.join({ pad: 1, phone: 'ph1', name: 'Ann' });
  assert.equal(r.T.start(), false);
  assert.equal(r.last(1, 'lobby').canStart, false);
  r.T.join({ pad: 2, phone: 'ph2', name: 'Bo' });
  assert.equal(r.last(1, 'lobby').canStart, true);
  r.T.addCpu();
  assert.equal(r.last(2, 'lobby').seats.length, 3);
  assert.equal(r.last(1, 'lobby').canStart, true);
  r.T.addCpu();
  assert.equal(r.T.opts.expansions.fiveSix, false);
  assert.equal(r.last(1, 'lobby').most, 4);
  // a fifth seat ticks the 5-6 player expansion, which then can't come off
  r.T.join({ pad: 3, phone: 'ph3', name: 'Cy' });
  assert.equal(r.T.opts.expansions.fiveSix, true);
  assert.equal(r.last(3, 'lobby').most, 6);
  assert.equal(r.T.setExpansion('fiveSix', false), false);
  assert.equal(r.T.addCpu(), true);
  assert.equal(r.T.addCpu(), false);
  r.T.join({ pad: 4, phone: 'ph4', name: 'Di' });
  assert.equal(r.last(4, 'watch').t, 'watch');
  assert.equal(r.T.start(), true);
  assert.equal(r.T.state.seats.length, 6);
  assert.equal(r.T.state.board.size, 'big');
});

test('lobby: the 5-6 player box can be ticked for 3-4 players, and unticked again', () => {
  const r = rig();
  for (let i = 1; i <= 3; i++) r.T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
  assert.equal(r.T.setOption('expansions', {}), false);
  assert.equal(r.T.setExpansion('nope', true), false);
  assert.equal(r.T.setExpansion('fiveSix', true), true);
  assert.equal(r.T.setExpansion('fiveSix', false), true);
  assert.equal(r.T.setExpansion('fiveSix', true), true);
  assert.equal(r.T.start(), true);
  assert.equal(r.T.state.board.terrain.length, 30);
  assert.equal(r.T.setExpansion('fiveSix', false), false); // not mid-game
});

test('lobby: any number of points to win from 5 to 50, and a picked number stays put', () => {
  const r = rig();
  for (let i = 1; i <= 3; i++) r.T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
  assert.equal(r.T.goal(), 10);
  r.T.setExpansion('seafarers', true);
  assert.equal(r.T.goal(), 12); // nothing picked: it follows the expansions
  for (const n of [5, 50, 23]) { assert.equal(r.T.setGoal(n), true); assert.equal(r.T.goal(), n); }
  for (const bad of [4, 51, 12.5, '14', NaN]) assert.equal(r.T.setGoal(bad), false);
  assert.equal(r.T.setOption('goal', 500), false);
  r.T.setExpansion('seafarers', false);
  assert.equal(r.T.goal(), 23);
  assert.equal(r.T.start(), true);
  assert.equal(r.T.state.win, 23);
  assert.equal(r.T.setGoal(10), false); // not mid-game
  r.T.again(); // the next game keeps it
  assert.equal(r.T.goal(), 23);
  r.T.setGoal(10); // back to the usual number, so it follows the expansions again
  r.T.setExpansion('seafarers', true);
  assert.equal(r.T.goal(), 12);
});

test('a game set to more points goes past 10, and one set to fewer ends sooner', () => {
  for (const [goal, vp, over] of [[13, 12, false], [13, 13, true], [7, 6, false], [7, 7, true]]) {
    const r = rig();
    for (let i = 1; i <= 3; i++) r.T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
    r.T.setGoal(goal);
    r.T.start();
    const s = r.T.state;
    assert.equal(RULES.view(s, 0).win, goal);
    // points held as hidden cards; buying a knight makes the game check for a winner
    empty(s, 0);
    s.phase = 'main';
    s.turn = 0;
    s.buildings = {};
    s.seats[0].devs = Array(vp).fill('victoryPoint');
    s.deck.push('knight');
    give(s, 0, { wool: 1, grain: 1, ore: 1 });
    assert.equal(RULES.apply(s, 0, { t: 'buyDev' }).ok, true);
    assert.equal(s.phase === 'over', over, `${vp} of ${goal}`);
  }
});

test('a saved lobby from before points to win could be chosen still opens', () => {
  const r = rig();
  const T = TABLE.create(r.deps, { seats: r.T.seats, opts: { layout: 'random', tokens: 'random', timer: 0 }, state: null, seed: 1 });
  assert.equal(T.goal(), 10);
});

test('the big island plays to the end with only 2, 3 or 4 at the table, building window and all', () => {
  for (const n of [2, 3, 4]) {
    const r = rig(n);
    for (let i = 0; i < n; i++) r.T.addCpu();
    assert.equal(r.T.setExpansion('fiveSix', true), true);
    assert.equal(r.T.start(), true);
    assert.equal(r.T.state.seats.length, n);
    assert.equal(r.T.state.board.size, 'big');
    let window = false;
    for (let i = 0; i < 40000 && r.T.state.phase !== 'over'; i++) { r.run(250); window = window || !!r.T.state.special; }
    assert.equal(r.T.state.phase, 'over');
    assert.ok(window, 'the building window opened');
  }
});

test('two players: a whole game, with seats placed there and back again', () => {
  const r = rig();
  for (let i = 0; i < 2; i++) r.T.addCpu();
  assert.equal(r.T.start(), true);
  const s0 = r.T.state;
  const order = [];
  for (let i = 0; i < 40000 && r.T.state.phase !== 'over'; i++) {
    const s = r.T.state;
    if (s.phase === 'setup' && order[s.setup.index] === undefined) order[s.setup.index] = RULES.actor(s);
    r.run(250);
  }
  assert.deepEqual(order.slice(0, 4), [0, 1, 1, 0]);
  assert.equal(s0.seats.length, 2);
  assert.equal(r.T.state.phase, 'over');
});

test('start renumbers seats by where they sit and deals the island from the options', () => {
  const r = rig();
  for (let i = 1; i <= 3; i++) r.T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
  const s3 = r.T.seats.list.find((e) => e.phone === 'ph3').seat;
  r.T.moveSeat(s3, 0, 0.1); // ph3 sits first
  r.T.setOption('layout', 'beginner');
  r.T.setOption('tokens', 'spiral');
  assert.equal(r.T.start(), true);
  assert.equal(r.T.seats.list.find((e) => e.phone === 'ph3').seat, 0);
  assert.equal(r.T.state.board.terrain[18], 'desert');
  assert.equal(r.T.state.seats.length, 3);
  assert.equal(r.last(3, 'state').you.seat, 0);
  assert.ok(r.events.some((e) => e.t === 'start'));
});

test('setup: tap a settlement, then a road next to it, and confirm both at once', () => {
  const r = started();
  assert.deepEqual([r.T.pending.seat, r.T.pending.kind], [0, 'setup']);
  const pad = padOf(r, 0);
  assert.deepEqual(r.last(pad, 'state').pending, { piece: 'setup', ready: false, step: 'settlement' });
  const v = r.T.pending.spots[3];
  assert.equal(r.T.tap('edge', G.vertices[v].edges[0]), false); // no road before a settlement
  r.T.tap('vertex', v);
  assert.deepEqual(r.last(pad, 'state').pending, { piece: 'setup', ready: false, step: 'road' });
  assert.deepEqual(r.T.pending.roadSpots.slice().sort(), G.vertices[v].edges.slice().sort());
  r.T.message(pad, { t: 'confirm' }); // no road yet
  assert.equal(Object.keys(r.T.state.buildings).length, 0);
  const e = r.T.pending.roadSpots[1];
  r.T.tap('edge', e);
  assert.deepEqual(r.last(pad, 'state').pending, { piece: 'setup', ready: true, step: 'road' });
  r.T.message(pad, { t: 'confirm' });
  assert.equal(r.T.state.buildings[v].seat, 0);
  assert.equal(r.T.state.roads[e], 0);
  assert.deepEqual([r.T.pending.seat, r.T.pending.kind], [1, 'setup']);
  while (r.T.state.phase === 'setup') setupStep(r);
  assert.equal(r.T.state.phase, 'roll');
  assert.equal(r.T.pending, null);
});

test('setup: tapping another corner moves the settlement and clears the road', () => {
  const r = started();
  const [a, b] = r.T.pending.spots.filter((x, i, l) => !G.vertices[l[0]].adj.includes(x)).slice(0, 2);
  r.T.tap('vertex', a);
  r.T.tap('edge', r.T.pending.roadSpots[0]);
  r.T.tap('vertex', b);
  assert.equal(r.T.pending.at, b);
  assert.equal(r.T.pending.road, null);
  assert.ok(r.T.pending.roadSpots.every((e) => G.vertices[b].edges.includes(e)));
});

test('a tap on a spot that is not glowing does nothing', () => {
  const r = started();
  setupStep(r); // seat 0's settlement blocks its corner and the corners next to it
  const p = r.T.pending;
  const bad = G.vertices.find((v) => !p.spots.includes(v.id)).id;
  assert.equal(r.T.tap('vertex', bad), false);
  assert.equal(r.T.tap('hex', 0), false);
  assert.equal(r.T.pending.at, null);
});

test('confirm from another seat is refused', () => {
  const r = started();
  r.T.tap('vertex', r.T.pending.spots[0]);
  r.T.message(padOf(r, 1), { t: 'confirm' });
  assert.equal(Object.keys(r.T.state.buildings).length, 0);
});

// play setup, then put seat 0 into its main phase
function toMain(r) {
  while (r.T.state.phase === 'setup') setupStep(r);
  rigDice(r.T.state, 5);
  r.T.message(padOf(r, 0), { t: 'throw', power: 0.6, angle: 0 });
  r.run(2500); // the dice land
  assert.equal(r.T.state.phase, 'main');
}

test('want road shows spots; cancel clears them; confirm builds and pays', () => {
  const r = started();
  toMain(r);
  const pad = padOf(r, 0);
  r.T.message(pad, { t: 'want', piece: 'road' });
  assert.equal(r.T.pending, null); // can't afford
  give(r.T.state, 0, { wood: 1, brick: 1 });
  r.T.message(pad, { t: 'want', piece: 'road' });
  assert.equal(r.T.pending.kind, 'road');
  r.T.message(pad, { t: 'cancel' });
  assert.equal(r.T.pending, null);
  r.T.message(pad, { t: 'want', piece: 'road' });
  const e = r.T.pending.spots[0];
  r.T.tap('edge', e);
  r.T.message(pad, { t: 'confirm' });
  assert.equal(r.T.state.roads[e], 0);
  assert.equal(r.T.state.seats[0].hand.wood, 0);
  assert.equal(r.T.pending, null);
});

test('throw rolls and emits the dice from the seat\'s edge', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  r.T.message(padOf(r, 1), { t: 'throw', power: 1, angle: 0 }); // not their turn
  assert.equal(r.T.state.phase, 'roll');
  r.T.message(padOf(r, 0), { t: 'throw', power: 0.8, angle: 0.2 });
  const ev = r.events.find((e) => e.t === 'throw');
  assert.equal(ev.seat, 0);
  assert.equal(ev.edge, r.T.seats.list.find((x) => x.seat === 0).edge);
  assert.deepEqual(ev.dice, r.T.state.dice);
});

test('robber: a 7 opens a hex placement after everyone discards', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  for (let k = 0; k < 3; k++) empty(r.T.state, k);
  give(r.T.state, 1, { wood: 8 });
  rigDice(r.T.state, 7);
  r.T.message(padOf(r, 0), { t: 'throw', power: 0.5, angle: 0 });
  assert.equal(r.T.state.phase, 'discard');
  assert.equal(r.T.pending, null);
  r.run(2500); // the phones hear about the 7 once the dice land
  assert.equal(r.last(padOf(r, 1), 'state').view.owe, 4);
  r.T.message(padOf(r, 1), { t: 'act', a: { t: 'discard', cards: { wood: 4 } } });
  assert.deepEqual([r.T.pending.seat, r.T.pending.kind], [0, 'robber']);
  assert.ok(!r.T.pending.spots.includes(r.T.state.board.robber));
  r.T.tap('hex', r.T.pending.spots[0]);
  r.T.message(padOf(r, 0), { t: 'confirm' });
  assert.notEqual(r.T.state.phase, 'robber');
});

test('acts pass through to the rules and a refused act tells the phone why', () => {
  const r = started();
  toMain(r);
  r.T.message(padOf(r, 0), { t: 'act', a: { t: 'buyDev' } });
  assert.match(r.last(padOf(r, 0), 'oops').why, /cards/);
  r.T.message(padOf(r, 0), { t: 'act', a: { t: 'removeSeat', seat: 1 } }); // tablet-only action
  assert.equal(r.T.state.seats[1].removed, false);
  r.T.message(padOf(r, 0), { t: 'act', a: { t: 'endTurn' } });
  assert.equal(r.T.state.turn, 1);
});

test('CPU seats play whole games by themselves via tick', () => {
  const r = rig(9);
  for (let i = 0; i < 4; i++) r.T.addCpu();
  r.T.start();
  for (let i = 0; i < 4000 && r.T.state.phase !== 'over'; i++) r.run(1000);
  assert.equal(r.T.state.phase, 'over');
  assert.ok(r.events.some((e) => e.t === 'over'));
  assert.ok(r.events.some((e) => e.t === 'throw'));
});

test('CPU answers an offer aimed at it', () => {
  const r = started(1);
  toMain(r);
  const cpu = r.T.seats.list.find((e) => e.cpu).seat;
  for (let k = 0; k < 3; k++) empty(r.T.state, k);
  give(r.T.state, 0, { ore: 1 });
  give(r.T.state, cpu, { grain: 2, ore: 2, wool: 1 });
  r.T.message(padOf(r, 0), { t: 'act', a: { t: 'offer', give: { ore: 1 }, get: { wool: 1 }, to: [cpu] } });
  r.run(500);
  assert.equal(r.T.state.offers[0].answers[cpu], null); // thinks for a moment
  r.run(2000); // CPU_ANSWER is 2 s
  assert.equal(r.T.state.offers[0].answers[cpu], 'accept');
});

test('the turn timer skips a slow human', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  r.T.opts.timer = 60;
  r.run(30000);
  assert.equal(r.T.state.turn, 0);
  r.run(31000);
  assert.equal(r.T.state.turn, 1);
});

test('an offline seat owing a discard is auto-discarded after 30 s', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  give(r.T.state, 2, { wood: 10 });
  r.T.leave(padOf(r, 2));
  rigDice(r.T.state, 7);
  r.T.message(padOf(r, 0), { t: 'throw', power: 0.5, angle: 0 });
  r.run(20000);
  assert.equal(r.T.state.phase, 'discard');
  r.run(11000);
  assert.equal(r.T.state.phase, 'robber');
});

test('badge: CPU takes over, and the person\'s phone takes it back', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  r.T.leave(padOf(r, 0));
  r.T.badge(0, 'cpu');
  r.run(3000);
  assert.ok(r.events.some((e) => e.t === 'throw' && e.seat === 0)); // the CPU rolled for them
  r.T.join({ pad: 7, phone: 'ph1', name: 'P1' });
  assert.equal(r.last(7, 'state').you.seat, 0);
  assert.equal(r.T.seats.list.find((e) => e.seat === 0).auto, false);
});

test('hand back stops the CPU', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  rigDice(r.T.state, 5);
  r.T.leave(padOf(r, 0));
  r.T.badge(0, 'cpu');
  r.run(250); // first CPU step
  r.T.join({ pad: 7, phone: 'ph1', name: 'P1' });
  const before = JSON.stringify(r.T.state);
  r.run(10000);
  assert.equal(JSON.stringify(r.T.state), before);
});

test('badge: remove drops the seat for good and tells their phone', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  r.T.badge(1, 'remove');
  assert.equal(r.T.state.seats[1].removed, true);
  assert.equal(r.last(padOf(r, 1), 'reject').why, 'removed');
  r.T.join({ pad: 9, phone: 'new', name: 'X' });
  assert.equal(r.last(9).t, 'watch');
});

test('badge: skip only works on the seat whose turn it is', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  r.T.badge(2, 'skip');
  assert.equal(r.T.state.turn, 0);
  r.T.badge(0, 'skip');
  assert.equal(r.T.state.turn, 1);
});

test('an unknown phone mid-game is asked, then claims the seat', () => {
  const r = started();
  r.T.leave(padOf(r, 2));
  r.T.join({ pad: 8, phone: 'fresh', name: 'P3' });
  assert.deepEqual(r.last(8, 'ask').choices, [{ seat: 2, name: 'P3' }]);
  r.T.message(8, { t: 'claim', seat: 2 });
  assert.equal(r.last(8, 'state').you.seat, 2);
});

test('reconnect keeps a pending placement', () => {
  const r = started();
  const v = r.T.pending.spots[0];
  r.T.tap('vertex', v);
  r.T.tap('edge', r.T.pending.roadSpots[0]);
  r.T.leave(1);
  r.T.join({ pad: 11, phone: 'ph1', name: 'P1' });
  assert.deepEqual(r.last(11, 'state').pending, { piece: 'setup', ready: true, step: 'road' });
  r.T.message(11, { t: 'confirm' });
  assert.equal(r.T.state.buildings[v].seat, 0);
});

test('simultaneous discards and confirm', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  for (let k = 0; k < 3; k++) empty(r.T.state, k);
  give(r.T.state, 1, { wood: 8 });
  give(r.T.state, 2, { ore: 9 });
  rigDice(r.T.state, 7);
  r.T.message(padOf(r, 0), { t: 'throw', power: 0.5, angle: 0 });
  r.T.message(padOf(r, 0), { t: 'confirm' }); // too early, ignored
  r.run(2500); // the dice land
  r.T.message(padOf(r, 2), { t: 'act', a: { t: 'discard', cards: { ore: 4 } } });
  r.T.message(padOf(r, 1), { t: 'act', a: { t: 'discard', cards: { wood: 4 } } });
  assert.equal(r.T.state.seats[1].hand.wood, 4);
  assert.equal(r.T.state.seats[2].hand.ore, 5);
  assert.equal(r.T.pending.kind, 'robber');
});

test('restore keeps seats and phones', () => {
  const r = started();
  setupStep(r);
  const snap = r.T.snapshot();
  const r2 = rig();
  const T2 = TABLE.restore(snap, r2.deps);
  assert.deepEqual(T2.state, r.T.state);
  T2.join({ pad: 4, phone: 'ph2', name: 'P2' });
  const m = r2.sent.filter((x) => x.pad === 4).pop().msg;
  assert.equal(m.t, 'state');
  assert.equal(m.you.seat, r.T.seats.list.find((e) => e.phone === 'ph2').seat);
  assert.equal(T2.pending.kind, 'setup');
  assert.equal(T2.pending.seat, 1);
});

test('badges carry names, colors and edges for the view', () => {
  const r = started();
  const b = r.T.badges();
  assert.equal(b.length, 3);
  for (const x of b) { assert.ok(x.name); assert.ok(x.color); assert.ok(x.edge >= 0); assert.equal(typeof x.vp, 'number'); }
});

test('again: back to the lobby with the same people, removed seats gone, a fresh island next time', () => {
  const r = started(1);
  const first = JSON.stringify(r.T.state.board.terrain) + JSON.stringify(r.T.state.board.tokens);
  r.T.addCpu(); // ignored mid-game
  assert.equal(r.T.badge(0, 'remove'), true);
  r.T.again();
  assert.equal(r.T.state, null);
  assert.equal(r.T.pending, null);
  assert.equal(r.T.seats.list.length, 2);
  assert.ok(r.T.seats.list.every((e) => !e.gone));
  assert.equal(r.events.at(-1).t, 'seats');
  const pad = padOf(r, r.T.seats.list.find((e) => !e.cpu).seat);
  assert.equal(r.last(pad).t, 'lobby');
  r.T.addCpu();
  assert.equal(r.T.start(), true);
  assert.notEqual(JSON.stringify(r.T.state.board.terrain) + JSON.stringify(r.T.state.board.tokens), first);
});

test('the first person to join is the host and can start from their phone', () => {
  const r = rig();
  r.T.join({ pad: 1, phone: 'ph1', name: 'Ann' });
  r.T.join({ pad: 2, phone: 'ph2', name: 'Bo' });
  r.T.addCpu();
  assert.equal(r.last(1, 'lobby').host, true);
  assert.equal(r.last(2, 'lobby').host, false);
  r.T.message(2, { t: 'start' });
  assert.equal(r.T.state, null);
  r.T.message(1, { t: 'start' });
  assert.ok(r.T.state);
});

test('review I-1: a phone back on a new connection before the old one drops still gets Confirm', () => {
  const r = started();
  r.T.join({ pad: 20, phone: 'ph1', name: 'P1' }); // pad 1 is still listed
  r.T.tap('vertex', r.T.pending.spots[0]);
  assert.deepEqual(r.last(20, 'state').pending, { piece: 'setup', ready: false, step: 'road' });
});

test('review I-2: a refused throw tells the phone', () => {
  const r = started();
  r.T.message(2, { t: 'throw', power: 0.5, angle: 0 }); // seat 1 in setup: not a roll
  assert.equal(r.last(2).t, 'oops');
});

test('review I-4: the person using their phone takes the seat back from the CPU', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  r.T.badge(1, 'cpu');
  assert.equal(r.T.seats.list.find((e) => e.seat === 1).auto, true);
  r.T.message(padOf(r, 1), { t: 'hb' });
  assert.equal(r.T.seats.list.find((e) => e.seat === 1).auto, true); // heartbeats don't count
  r.T.message(padOf(r, 1), { t: 'act', a: { t: 'endTurn' } });
  assert.equal(r.T.seats.list.find((e) => e.seat === 1).auto, false);
});

test('review I-5: again() drops away people, hands CPU-run seats back, forgets offers', () => {
  const r = started(1);
  while (r.T.state.phase === 'setup') setupStep(r);
  const humans = r.T.seats.list.filter((e) => !e.cpu);
  r.T.leave(Number(humans[0].phone.slice(2)));
  r.T.badge(humans[1].seat, 'cpu');
  r.T.again();
  assert.equal(r.T.seats.list.length, 2);
  assert.ok(r.T.seats.list.every((e) => !e.auto && (e.cpu || e.online)));
});

test('phones learn the roll only once the dice have landed on the tablet', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  const before = JSON.stringify(r.last(padOf(r, 1), 'state').view.hand);
  rigDice(r.T.state, 6);
  r.T.message(padOf(r, 0), { t: 'throw', power: 0.8, angle: 0 });
  for (const k of [0, 1, 2]) {
    const m = r.last(padOf(r, k), 'state');
    assert.equal(m.rolling, true, `seat ${k} is told the dice are rolling`);
    assert.equal(m.view.phase, 'roll');
  }
  assert.equal(JSON.stringify(r.last(padOf(r, 1), 'state').view.hand), before);
  r.run(2500);
  const after = r.last(padOf(r, 1), 'state');
  assert.ok(!after.rolling);
  assert.deepEqual(after.view.dice, r.T.state.dice);
});

test('a steal tells the thief and the victim which card it was', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  const s = r.T.state;
  for (let k = 0; k < 3; k++) empty(s, k);
  give(s, 1, { ore: 1 });
  s.phase = 'steal'; s.victims = [1]; s.afterRobber = 'main';
  r.T.message(padOf(r, 0), { t: 'act', a: { t: 'steal', victim: 1, pick: 0 } });
  assert.match(r.last(padOf(r, 0), 'news').text, /ore/);
  assert.match(r.last(padOf(r, 1), 'news').text, /ore/);
  assert.equal(r.last(padOf(r, 2), 'news'), null);
});

test('a cutscene hold makes CPUs wait, and gives the turn timer back only the time held', () => {
  const r = started(3);
  const moves = () => r.events.filter((e) => e.t === 'rules').length;
  r.run(1000);
  const before = moves();
  r.T.hold(5000);
  r.run(4500);
  assert.equal(moves(), before, 'no CPU move while held');
  r.run(6000);
  assert.ok(moves() > before, 'CPUs carry on after the hold');
});

test('a seven gives nothing away on the tablet before the dice land', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  const counts = JSON.stringify(r.T.badges().map((b) => [b.seat, b.cards]));
  rigDice(r.T.state, 7);
  r.T.message(padOf(r, r.T.state.turn), { t: 'throw', power: 0.8, angle: 0 });
  assert.equal(r.T.state.phase, 'robber');
  assert.equal(r.T.pending, null, 'no robber spots glow while the dice tumble');
  assert.equal(JSON.stringify(r.T.badges().map((b) => [b.seat, b.cards])), counts);
  r.run(2500);
  assert.equal(r.T.pending && r.T.pending.kind, 'robber');
});

test('a roll that pays out does not change the badges before the dice land', () => {
  const r = started();
  while (r.T.state.phase === 'setup') setupStep(r);
  const counts = JSON.stringify(r.T.badges().map((b) => [b.seat, b.cards]));
  // a number on a hex next to a settlement, so somebody is paid
  const s = r.T.state;
  const built = Object.keys(s.buildings).map(Number);
  const hex = G.hexes.find((h) => s.board.tokens[h.id] && h.vertices.some((v) => built.includes(v)));
  rigDice(s, s.board.tokens[hex.id]);
  r.T.message(padOf(r, s.turn), { t: 'throw', power: 0.8, angle: 0 });
  assert.equal(JSON.stringify(r.T.badges().map((b) => [b.seat, b.cards])), counts);
  r.run(2500);
  assert.notEqual(JSON.stringify(r.T.badges().map((b) => [b.seat, b.cards])), counts);
});

// ---- 5-6 players --------------------------------------------------------------------
// five phones at a 5-6 player table, seat 0 rolled and every hand empty
function fiveMain() {
  const r = rig(6);
  for (let i = 1; i <= 5; i++) r.T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
  assert.equal(r.T.opts.expansions.fiveSix, true);
  assert.equal(r.T.start(), true);
  toMain(r);
  for (let k = 0; k < 5; k++) empty(r.T.state, k);
  return r;
}

test('5-6 players: the building window lets two phones place cities at the same time', () => {
  const r = fiveMain();
  give(r.T.state, 1, { grain: 2, ore: 3 });
  give(r.T.state, 3, { grain: 2, ore: 3 });
  r.T.message(padOf(r, 0), { t: 'act', a: { t: 'endTurn' } });
  assert.equal(r.T.state.phase, 'special');
  assert.deepEqual(r.T.state.special.open, [1, 3]);
  assert.equal(r.last(padOf(r, 1), 'state').view.mine, true);
  assert.equal(r.last(padOf(r, 2), 'state').view.mine, false);
  // both choose City; each tap goes to the player whose settlement it is
  r.T.message(padOf(r, 1), { t: 'want', piece: 'city' });
  r.T.message(padOf(r, 3), { t: 'want', piece: 'city' });
  r.T.message(padOf(r, 2), { t: 'want', piece: 'city' }); // not in the window
  assert.deepEqual(Object.keys(r.T.wpend).map(Number), [1, 3]);
  const c1 = r.T.wpend[1].spots[0], c3 = r.T.wpend[3].spots[0];
  assert.equal(r.T.tap('vertex', c3), true);
  assert.equal(r.T.tap('vertex', c1), true);
  assert.equal(r.T.wpend[1].at, c1);
  assert.equal(r.T.wpend[3].at, c3);
  assert.equal(r.last(padOf(r, 3), 'state').pending.ready, true);
  // roads wait for your own turn
  r.T.message(padOf(r, 1), { t: 'want', piece: 'road' });
  assert.equal(r.T.wpend[1].kind, 'city');
  r.T.message(padOf(r, 3), { t: 'confirm' });
  assert.equal(r.T.state.buildings[c3].kind, 'city');
  assert.equal(r.T.state.phase, 'special');
  r.T.message(padOf(r, 1), { t: 'confirm' });
  assert.equal(r.T.state.buildings[c1].kind, 'city');
  assert.equal(r.T.state.phase, 'roll'); // nobody can build more: straight to the next turn
  assert.equal(r.T.state.turn, 1);
});

test('5-6 players: Done takes a phone out of the window; the clock closes it after 10 seconds', () => {
  const r = fiveMain();
  give(r.T.state, 1, { wool: 1, grain: 1, ore: 1 });
  give(r.T.state, 2, { wool: 1, grain: 1, ore: 1 });
  r.T.message(padOf(r, 0), { t: 'act', a: { t: 'endTurn' } });
  r.T.message(padOf(r, 1), { t: 'act', a: { t: 'passBuild' } });
  assert.deepEqual(r.T.state.special.open, [2]);
  r.run(500);
  assert.ok(r.T.windowLeft() > 8000);
  r.run(9000);
  assert.equal(r.T.state.phase, 'special');
  r.run(1000);
  assert.equal(r.T.state.phase, 'roll');
  assert.equal(r.T.windowLeft(), null);
});

test('5-6 players: a spot picked just before the bell still gets its Confirm', () => {
  const r = fiveMain();
  give(r.T.state, 2, { grain: 2, ore: 3, wool: 1 });
  r.T.message(padOf(r, 0), { t: 'act', a: { t: 'endTurn' } });
  r.run(9000);
  r.T.message(padOf(r, 2), { t: 'want', piece: 'city' });
  const c = r.T.wpend[2].spots[0];
  r.T.tap('vertex', c);
  r.run(3000);
  assert.equal(r.T.state.phase, 'special');
  r.T.message(padOf(r, 2), { t: 'confirm' });
  assert.equal(r.T.state.buildings[c].kind, 'city');
  r.run(500);
  assert.equal(r.T.state.phase, 'roll');
});

test('5-6 players: six CPUs play a whole game on the big island via tick', () => {
  const r = rig(12);
  for (let i = 0; i < 6; i++) r.T.addCpu();
  assert.equal(r.T.start(), true);
  for (let i = 0; i < 8000 && r.T.state.phase !== 'over'; i++) r.run(1000);
  assert.equal(r.T.state.phase, 'over');
  assert.ok(r.events.some((e) => e.t === 'rules' && e.events.some((x) => x.t === 'window')));
});


test('without a fixed first player, who starts is random but turns still go clockwise', () => {
  const firsts = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const r = rig(seed, null);
    for (let i = 1; i <= 4; i++) r.T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
    const where = Object.fromEntries(r.T.seats.list.map((e) => [e.phone, [e.edge, e.pos]]));
    assert.equal(r.T.start(), true);
    const bySeat = r.T.seats.list.slice().sort((a, b) => a.seat - b.seat).map((e) => e.phone);
    firsts.add(bySeat[0]);
    // clockwise: sorting by where they sit gives the same ring, just turned
    const ring = Object.keys(where).sort((a, b) => where[a][0] - where[b][0] || where[a][1] - where[b][1]);
    const k = ring.indexOf(bySeat[0]);
    assert.deepEqual(bySeat, ring.slice(k).concat(ring.slice(0, k)));
  }
  assert.ok(firsts.size >= 3, `several different first players (${[...firsts]})`);
});

test('5-6 players: when everyone in the window skips, the next turn starts at once', () => {
  const r = fiveMain();
  give(r.T.state, 1, { grain: 3, ore: 4, wool: 1 }); // a card, and a city after it
  give(r.T.state, 2, { wool: 1, grain: 1, ore: 1 });
  r.T.message(padOf(r, 0), { t: 'act', a: { t: 'endTurn' } });
  assert.deepEqual(r.T.state.special.open, [1, 2]);
  assert.equal(r.last(padOf(r, 1), 'state').view.builtInWindow, false); // the phone offers Skip
  r.T.message(padOf(r, 2), { t: 'act', a: { t: 'passBuild' } });
  assert.equal(r.T.state.phase, 'special');
  // seat 1 buys a card first: its button turns into Done
  r.T.message(padOf(r, 1), { t: 'act', a: { t: 'buyDev' } });
  assert.equal(r.last(padOf(r, 1), 'state').view.builtInWindow, true);
  r.T.message(padOf(r, 1), { t: 'act', a: { t: 'passBuild' } });
  assert.equal(r.T.state.phase, 'roll'); // no waiting out the clock
  assert.equal(r.T.state.turn, 1);
});
