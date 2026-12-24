'use strict';
// Cities & Knights and Friendly Robber, alone and stacked with every other expansion.
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, RULES, G, ok, setup, give, empty, rigDice } = require('./helpers.js');
const CPU = require('../../web/games/settlers/js/cpu.js');
const TABLE = require('../../web/games/settlers/js/table.js');

const { CK, CITIES } = RULES;
const pick = (...ids) => Object.fromEntries(ids.map((x) => [x, true]));
const game = (ex = {}, opts = {}) => RULES.newGame(Object.assign({ seats: 4, layout: 'beginner', tokens: 'spiral', seed: 1, expansions: Object.assign({ cities: true }, ex) }, opts));
const refuse = (s, seat, a) => { const r = RULES.apply(s, seat, a); assert.equal(r.ok, false, JSON.stringify(a)); return r.why; };
const put = (s, v, seat, kind = 'settlement') => { s.buildings[v] = { seat, kind }; };
const road = (s, e, seat) => { s.roads[e] = seat; s.seats[seat].pieces.road--; };
const man = (s, v, seat, level = 1, active = false) => { s.men[v] = { seat, level, active, woke: 0, up: 0 }; s.seats[seat].pieces[`knight${level}`]--; };
const sum = (s, r) => s.bank[r] + s.seats.reduce((m, p) => m + p.hand[r], 0);

// seat 0's turn after rolling, on an empty board with empty hands
function bare(ex, opts) {
  const s = setup(game(ex, opts));
  for (let i = 0; i < s.seats.length; i++) { for (const r of RULES.KINDS) { s.bank[r] += s.seats[i].hand[r]; s.seats[i].hand[r] = 0; } }
  s.buildings = {}; s.roads = {}; s.phase = 'main'; s.dice = [1, 1]; s.landed = true;
  for (const p of s.seats) Object.assign(p.pieces, { road: 15, settlement: 5, city: 4 });
  return s;
}
// set the next roll: the two dice and the side of the event die
function rigRoll(s, d1, d2, event) {
  const want = { ship: [0, 1, 2], trade: [3], politics: [4], science: [5] }[event];
  for (let c = 1; c < 1e6; c++) {
    const r = BOARD.rng(c);
    if (r.int(6) + 1 === d1 && r.int(6) + 1 === d2 && want.includes(r.int(6))) { s.rng = c; return; }
  }
  throw new Error('no seed');
}
const roll = (s, d1, d2, event) => { s.phase = 'roll'; rigRoll(s, d1, d2, event); return ok(s, s.turn, { t: 'roll' }); };
// an inland corner, its three edges and neighbours
const V = G.vertices.find((v) => v.hexes.length === 3 && v.adj.every((w) => G.vertices[w].hexes.length === 3)).id;
const [E1, E2, E3] = G.vertices[V].edges;
const [A1, A2, A3] = G.vertices[V].adj;

test('a game without it has no trace of it, and is dealt as before', () => {
  const s = RULES.newGame({ seats: 4, layout: 'random', tokens: 'random', seed: 9 });
  assert.equal(s.men, undefined);
  assert.deepEqual(Object.keys(s.bank), RULES.RES);
  assert.equal(RULES.view(s, 0).cities, null);
  const c = game({}, { layout: 'random', tokens: 'random', seed: 9 });
  assert.deepEqual(c.board, s.board);
  assert.equal(RULES.winFor(pick('cities')), 13);
  assert.equal(RULES.winFor(pick('cities', 'seafarers')), 15);
  assert.equal(RULES.winFor(pick('friendly')), 10);
});

test('the setup: a settlement, then a city, which pays one card a tile', () => {
  const s = setup(game());
  for (let k = 0; k < 4; k++) {
    assert.deepEqual(Object.values(s.buildings).filter((b) => b.seat === k).map((b) => b.kind).sort(), ['city', 'settlement']);
    assert.equal(RULES.score(s, k), 3);
    assert.deepEqual([s.seats[k].pieces.settlement, s.seats[k].pieces.city], [4, 3]);
    assert.ok(CITIES.COM.every((c) => s.seats[k].hand[c] === 0));
  }
  assert.equal(Object.values(CITIES.PROGRESS).reduce((n, d) => n + Object.values(d).reduce((a, b) => a + b, 0), 0), 54);
  for (const t of CITIES.TRACK_IDS) assert.equal(s.prog[t].length, 18);
  assert.equal(RULES.view(s, 0).options.buyDev, false);
});

test('cities on forest, pasture and mountains pay a resource and a commodity; the others pay two', () => {
  for (const [terrain, res, com] of [['forest', 'wood', 'paper'], ['pasture', 'wool', 'cloth'], ['mountains', 'ore', 'coin'], ['fields', 'grain', null], ['hills', 'brick', null]]) {
    const s = bare();
    const h = G.hexes.find((x) => s.board.terrain[x.id] === terrain && s.board.tokens[x.id] !== 7).id;
    s.board.tokens = s.board.tokens.map((t, i) => (i === h ? 5 : t === 5 ? 4 : t));
    put(s, G.hexes[h].vertices[0], 1, 'city');
    put(s, G.hexes[h].vertices[2], 2);
    roll(s, 2, 3, 'ship');
    assert.equal(s.seats[1].hand[res], com ? 1 : 2, terrain);
    if (com) assert.equal(s.seats[1].hand[com], 1);
    assert.equal(s.seats[2].hand[res], 1);
    assert.equal(CITIES.COM.reduce((n, c) => n + s.seats[2].hand[c], 0), 0);
  }
});

test('improving: level n costs n, needs a city, and stops at 5', () => {
  const s = bare();
  give(s, 0, { cloth: 12 });
  assert.match(refuse(s, 0, { t: 'improve', track: 'trade' }), /need a city/);
  put(s, V, 0, 'city');
  ok(s, 0, { t: 'improve', track: 'trade' });
  ok(s, 0, { t: 'improve', track: 'trade' });
  assert.equal(s.seats[0].hand.cloth, 9);
  assert.equal(RULES.rates(s, 0).cloth, 4);
  ok(s, 0, { t: 'improve', track: 'trade' });
  assert.equal(RULES.rates(s, 0).cloth, 2, 'a merchant guild trades commodities 2:1');
  assert.equal(RULES.rates(s, 0).wool, 4);
  assert.match(refuse(s, 0, { t: 'improve', track: 'science' }), /1 paper/);
  ok(s, 0, { t: 'bankTrade', give: 'cloth', get: 'paper' });
  assert.equal(s.seats[0].hand.paper, 1);
  assert.match(refuse(s, 1, { t: 'improve', track: 'trade' }), /Not your turn/);
});

test('the metropolis: first to level 4, taken by the first to level 5, and safe there', () => {
  const s = bare();
  put(s, V, 0, 'city'); put(s, 0, 1, 'city');
  s.seats[0].levels.science = 3; s.seats[1].levels.science = 4;
  give(s, 0, { paper: 9 });
  const r = ok(s, 0, { t: 'improve', track: 'science' });
  assert.ok(r.events.some((e) => e.t === 'metropolis' && e.at === V));
  assert.equal(RULES.score(s, 0), 4);
  assert.match(refuse(s, 0, { t: 'improve', track: 'trade' }), /cloth/);
  // seat 1 gets to 5 first
  s.turn = 1; give(s, 1, { paper: 1 });
  s.crane = true;
  for (const c of ['paper']) { s.bank[c] += s.seats[0].hand[c]; s.seats[0].hand[c] = 0; }
  give(s, 1, { paper: 3 });
  const q = ok(s, 1, { t: 'improve', track: 'science' });
  assert.ok(q.events.some((e) => e.t === 'metropolis' && e.seat === 1 && e.from === 0));
  assert.equal(s.crane, false, 'the crane is used up');
  assert.equal(RULES.score(s, 0), 2);
  assert.equal(RULES.score(s, 1), 4);
  // with a level 5 against them, seat 0 can still reach 5 but not take it back
  s.turn = 0; give(s, 0, { paper: 5 });
  ok(s, 0, { t: 'improve', track: 'science' });
  assert.equal(s.metro.science.seat, 1);
});

test('more than one city: the owner picks which becomes the metropolis; past level 3 needs a free one', () => {
  const s = bare();
  put(s, V, 0, 'city'); put(s, 0, 0, 'city');
  s.seats[0].levels.trade = 3; s.seats[0].levels.politics = 3;
  give(s, 0, { cloth: 4, coin: 9 });
  ok(s, 0, { t: 'improve', track: 'trade' });
  assert.equal(s.phase, 'tasks');
  assert.equal(RULES.actor(s), 0);
  assert.match(refuse(s, 0, { t: 'endTurn' }), /Finish/);
  ok(s, 0, { t: 'task', k: 'metropolis', at: V });
  assert.equal(s.phase, 'main');
  s.buildings[0].kind = 'settlement';
  assert.match(refuse(s, 0, { t: 'improve', track: 'politics' }), /without a metropolis/);
});

test('knights: hired on your road, activated, and only able to act from the next turn', () => {
  const s = bare();
  put(s, A1, 0); road(s, E1, 0); road(s, E2, 0);
  give(s, 0, { wool: 2, ore: 2, grain: 2 });
  assert.deepEqual(RULES.spots(s, 0, 'knight').sort(), [V, A2].sort());
  assert.match(refuse(s, 0, { t: 'hire', v: A3 }), /can't go there/);
  ok(s, 0, { t: 'hire', v: V });
  assert.equal(s.seats[0].pieces.knight1, 1);
  ok(s, 0, { t: 'activate', v: V });
  assert.equal(CK.strength(s, 0), 1);
  assert.match(refuse(s, 0, { t: 'moveKnight', from: V, to: A2 }), /can't move/);
  s.turnNo++;
  ok(s, 0, { t: 'moveKnight', from: V, to: A2 });
  assert.equal(s.men[A2].active, false);
  // strengthened once a turn, and mighty only with a fortress
  ok(s, 0, { t: 'strengthen', v: A2 });
  assert.match(refuse(s, 0, { t: 'strengthen', v: A2 }), /can't be strengthened/);
  s.turnNo++;
  give(s, 0, { wool: 2, ore: 2 });
  assert.match(refuse(s, 0, { t: 'strengthen', v: A2 }), /can't be strengthened/);
  s.seats[0].levels.politics = 3;
  ok(s, 0, { t: 'strengthen', v: A2 });
  assert.equal(s.men[A2].level, 3);
  assert.deepEqual([1, 2, 3].map((n) => s.seats[0].pieces[`knight${n}`]), [2, 2, 1]);
});

test('a knight takes up its corner, and cuts another player\'s road', () => {
  const s = bare();
  // five roads in a row through V for seat 1
  const path = [E1, E2];
  let end = A2, start = A1;
  while (path.length < 5) {
    const grow = (v) => G.vertices[v].edges.find((e) => !path.includes(e) && !G.edges[e].v.some((x) => x !== v && path.some((p) => G.edges[p].v.includes(x))));
    const at = path.length % 2 ? end : start, e = grow(at);
    path.push(e);
    const far = G.edges[e].v.find((x) => x !== at);
    if (at === end) end = far; else start = far;
  }
  path.forEach((e) => road(s, e, 1));
  assert.equal(RULES.roadLength(s, 1), 5);
  s.longest = 1;
  road(s, E3, 0);
  give(s, 0, { wool: 1, ore: 1 });
  const r = ok(s, 0, { t: 'hire', v: V });
  assert.ok(RULES.roadLength(s, 1) < 5);
  assert.ok(r.events.some((e) => e.t === 'longest' && e.seat === null));
  assert.ok(!RULES.spots(s, 1, 'settlement').includes(V));
  assert.ok(!RULES.spots(s, 0, 'settlement').includes(V));
});

test('a stronger knight pushes a weaker one off, whose owner sends it somewhere', () => {
  const s = bare();
  road(s, E1, 0); road(s, E2, 1); road(s, E3, 1);
  man(s, A1, 0, 2, true); man(s, V, 1, 1, true);
  assert.deepEqual(CK.rides(s, 0, A1), [V]);
  ok(s, 0, { t: 'moveKnight', from: A1, to: V });
  assert.equal(s.phase, 'tasks');
  assert.equal(RULES.actor(s), 1);
  assert.deepEqual(RULES.spots(s, 1, 'retreat').sort(), [A2, A3].sort());
  ok(s, 1, { t: 'task', k: 'retreat', at: A3 });
  assert.equal(s.phase, 'main');
  assert.equal(s.men[A3].active, true, 'it stays active');
  assert.equal(s.men[V].seat, 0);
  // nowhere to go: it's gone, and can be hired again
  const q = bare();
  road(q, E1, 0); road(q, E2, 1);
  man(q, A1, 0, 2, true); man(q, V, 1, 1); man(q, A2, 1, 1);
  ok(q, 0, { t: 'moveKnight', from: A1, to: V });
  assert.equal(q.phase, 'main');
  assert.equal(q.seats[1].pieces.knight1, 1);
  // an equal knight holds its ground
  const e = bare();
  road(e, E1, 0); road(e, E2, 1); man(e, A1, 0, 1, true); man(e, V, 1, 1);
  assert.deepEqual(CK.rides(e, 0, A1), []);
});

test('an active knight beside the robber chases him off, once the barbarians have landed', () => {
  const s = bare();
  const hex = G.vertices[V].hexes[0];
  s.board.robber = hex;
  road(s, E1, 0); man(s, V, 0, 1, true);
  s.landed = false;
  assert.match(refuse(s, 0, { t: 'chase', v: V }), /barbarians/);
  s.landed = true;
  ok(s, 0, { t: 'chase', v: V });
  assert.equal(s.phase, 'robber');
  ok(s, 0, { t: 'moveRobber', hex: RULES.robberSpots(s)[0] });
  assert.equal(s.men[V].active, false);
  assert.equal(s.phase, 'main');
});

test('the robber sleeps through sevens until the first attack; city walls allow 2 more cards', () => {
  const s = bare();
  s.landed = false;
  put(s, V, 1, 'city'); put(s, 0, 2, 'city');
  s.buildings[V].wall = true;
  give(s, 1, { wood: 9 }); give(s, 2, { brick: 9 });
  roll(s, 3, 4, 'ship');
  assert.equal(s.phase, 'discard');
  assert.deepEqual(s.owed, { 2: 4 });
  ok(s, 2, { t: 'discard', cards: { brick: 4 } });
  assert.equal(s.phase, 'main');
  s.landed = true;
  roll(s, 3, 4, 'ship');
  assert.equal(s.phase, 'robber');
});

test('a wall costs 2 brick, one a city and 3 in all', () => {
  const s = bare();
  put(s, V, 0, 'city'); put(s, 0, 0);
  give(s, 0, { brick: 4 });
  assert.deepEqual(RULES.spots(s, 0, 'wall'), [V]);
  ok(s, 0, { t: 'wall', v: V });
  assert.match(refuse(s, 0, { t: 'wall', v: V }), /one of your cities/);
  assert.equal(RULES.view(s, 0).cities.limit, 9);
});

test('the barbarians: on the seventh ship they attack, and the best defender earns a point', () => {
  const s = bare();
  put(s, V, 1, 'city'); put(s, 0, 2, 'city');
  man(s, 20, 1, 2, true); man(s, 30, 2, 1, true);
  s.ship = 5; s.landed = false;
  roll(s, 1, 1, 'ship');
  assert.equal(s.ship, 6);
  const r = roll(s, 1, 1, 'ship');
  const a = r.events.find((e) => e.t === 'attack');
  assert.deepEqual([a.strength, a.defence, a.won, a.hero], [2, 3, true, 1]);
  assert.equal(s.seats[1].defender, 1);
  assert.equal(RULES.score(s, 1), 3);
  assert.equal(s.ship, 0);
  assert.equal(s.landed, true);
  assert.ok(Object.values(s.men).every((m) => !m.active), 'every knight stands down');
});

test('the barbarians: equal best defenders each draw a card, before the roll pays out', () => {
  const s = bare();
  put(s, V, 1, 'city'); put(s, 0, 2, 'city');
  man(s, 20, 1, 1, true); man(s, 30, 2, 1, true);
  s.ship = 6;
  roll(s, 1, 1, 'ship');
  assert.equal(s.phase, 'tasks');
  ok(s, 2, { t: 'task', k: 'deck', deck: 'politics' });
  const r = ok(s, 1, { t: 'task', k: 'deck', deck: 'science' });
  assert.ok(r.events.some((e) => e.t === 'payout'));
  assert.equal(s.phase, 'main');
  assert.equal(s.seats[1].prog.length + s.seats[1].open.length, 1);
});

test('the barbarians: the weakest defenders with a city lose one, but never a metropolis', () => {
  const s = bare();
  put(s, V, 0, 'city'); put(s, 0, 0, 'city'); s.buildings[0].wall = true; s.seats[0].pieces.wall--;
  put(s, 53, 1, 'city'); s.metro.trade = { seat: 1, v: 53 };
  put(s, 40, 2, 'city'); man(s, 20, 2, 1, true);
  put(s, 30, 3); // no city: nothing to lose
  s.ship = 6;
  const r = roll(s, 1, 1, 'ship');
  const a = r.events.find((e) => e.t === 'attack');
  assert.deepEqual([a.strength, a.defence, a.won, a.lost], [4, 1, false, [0]]);
  assert.equal(RULES.actor(s), 0);
  ok(s, 0, { t: 'task', k: 'pillage', at: 0 });
  assert.equal(s.buildings[0].kind, 'settlement');
  assert.equal(s.buildings[0].wall, undefined);
  assert.equal(s.seats[0].pieces.wall, 3);
  assert.equal(s.buildings[53].kind, 'city');
  assert.equal(s.phase, 'main');
});

test('the event die: a gate deals cards to whoever has built far enough for the red die', () => {
  const s = bare();
  s.seats[0].levels.science = 1; s.seats[1].levels.science = 3; s.seats[2].levels.trade = 5;
  s.prog.science = ['crane', 'printer', 'mining'].concat(s.prog.science);
  roll(s, 3, 1, 'science');
  assert.deepEqual([0, 1, 2].map((k) => s.seats[k].prog.length), [0, 1, 0]);
  s.bank.wood = 19; s.gold = {};
  roll(s, 2, 1, 'science');
  assert.deepEqual(s.seats[0].open, ['printer'], 'a card worth a point is laid open at once');
  assert.equal(RULES.score(s, 0), 1);
  assert.deepEqual(s.seats[1].prog, ['crane', 'mining']);
});

test('a fifth progress card: one goes back', () => {
  const s = bare();
  s.seats[1].levels.trade = 5;
  s.seats[1].prog = ['crane', 'mining', 'spy', 'merchant'];
  roll(s, 6, 6, 'trade');
  assert.equal(s.phase, 'tasks');
  assert.equal(RULES.view(s, 1).cities.task.k, 'drop');
  ok(s, 1, { t: 'task', k: 'drop', card: 'spy' });
  assert.equal(s.seats[1].prog.length, 4);
  assert.equal(s.prog.politics[s.prog.politics.length - 1], 'spy');
  assert.notEqual(s.phase, 'tasks');
});

test('the aqueduct: a roll that pays you nothing gives any one resource', () => {
  const s = bare();
  s.seats[2].levels.science = 3;
  roll(s, 1, 1, 'ship');
  assert.equal(s.phase, 'gold');
  assert.deepEqual(s.aqueduct, [2]);
  assert.match(refuse(s, 2, { t: 'pickGold', cards: { cloth: 1 } }), /resource/);
  ok(s, 2, { t: 'pickGold', cards: { ore: 1 } });
  assert.equal(s.phase, 'main');
});

// ---- the progress cards --------------------------------------------------------------------------
const hold = (s, seat, ...cards) => { s.seats[seat].prog = cards; };
const play = (s, card, a = {}) => ok(s, 0, Object.assign({ t: 'progress', card }, a));

test('cards: the alchemist sets the dice, before the roll only', () => {
  const s = bare();
  hold(s, 0, 'alchemist');
  assert.match(refuse(s, 0, { t: 'progress', card: 'alchemist', dice: [2, 3] }), /before rolling/);
  s.phase = 'roll';
  assert.match(refuse(s, 0, { t: 'progress', card: 'alchemist', dice: [2, 7] }), /both dice/);
  play(s, 'alchemist', { dice: [2, 6] });
  ok(s, 0, { t: 'roll' });
  assert.deepEqual(s.dice, [2, 6]);
  assert.equal(s.fixed, null);
});

test('cards: science', () => {
  const s = bare();
  const h = G.hexes.find((x) => s.board.terrain[x.id] === 'fields').id, m = G.hexes.find((x) => s.board.terrain[x.id] === 'mountains').id;
  put(s, G.hexes[h].vertices[0], 0); put(s, G.hexes[m].vertices[3], 0, 'city');
  hold(s, 0, 'irrigation', 'mining', 'medicine', 'engineer', 'crane', 'inventor', 'smith', 'roadBuilding');
  const near = (t) => G.hexes.filter((x) => s.board.terrain[x.id] === t && x.vertices.some((v) => s.buildings[v])).length;
  play(s, 'irrigation');
  assert.equal(s.seats[0].hand.grain, 2 * near('fields'));
  play(s, 'mining');
  assert.equal(s.seats[0].hand.ore, 2 * near('mountains'));
  play(s, 'medicine', { at: G.hexes[h].vertices[0] });
  assert.equal(s.buildings[G.hexes[h].vertices[0]].kind, 'city');
  play(s, 'engineer', { at: G.hexes[m].vertices[3] });
  assert.equal(s.buildings[G.hexes[m].vertices[3]].wall, true);
  play(s, 'crane');
  ok(s, 0, { t: 'improve', track: 'trade' });
  assert.equal(s.seats[0].levels.trade, 1, 'level 1 is free with a crane');
  const [a, b] = RULES.spots(s, 0, 'inventor'), at2 = CK.second(s, 0, 'inventor', a)[0], t = s.board.tokens.slice();
  assert.ok(b !== undefined);
  play(s, 'inventor', { at: a, at2 });
  assert.deepEqual([s.board.tokens[a], s.board.tokens[at2]], [t[at2], t[a]]);
  assert.ok(RULES.spots(s, 0, 'inventor').every((x) => ![2, 6, 8, 12].includes(s.board.tokens[x])));
  man(s, V, 0, 1); man(s, 20, 0, 1);
  play(s, 'smith', { at: V, at2: 20 });
  assert.deepEqual([s.men[V].level, s.men[20].level], [2, 2]);
  play(s, 'roadBuilding');
  assert.equal(s.phase, 'roadBuilding');
  assert.equal(s.seats[0].prog.length, 0);
});

test('cards: politics', () => {
  const s = bare();
  road(s, E1, 0); road(s, E2, 1); road(s, E3, 1);
  man(s, V, 1, 1, true);
  put(s, 0, 1); put(s, 53, 2, 'city');
  hold(s, 0, 'intrigue', 'warlord', 'spy', 'deserter');
  assert.match(refuse(s, 0, { t: 'progress', card: 'warlord' }), /no knight/);
  play(s, 'intrigue', { at: V });
  ok(s, 1, { t: 'task', k: 'retreat', at: A2 });
  // the deserter leaves them and joins you, at the same rank
  play(s, 'deserter', { victim: 1 });
  assert.equal(s.men[A2], undefined);
  ok(s, 0, { t: 'task', k: 'deserter', at: V });
  assert.deepEqual([s.men[V].seat, s.men[V].level, s.men[V].active], [0, 1, true]);
  s.men[V].active = false;
  play(s, 'warlord');
  assert.equal(s.men[V].active, true);
  hold(s, 2, 'crane', 'mining');
  play(s, 'spy', { victim: 2 });
  assert.deepEqual(RULES.view(s, 0).cities.task.cards, ['crane', 'mining']);
  assert.equal(RULES.view(s, 1).cities.task, null);
  ok(s, 0, { t: 'task', k: 'spy', card: 'mining' });
  assert.deepEqual(s.seats[2].prog, ['crane']);
  hold(s, 0, 'wedding', 'saboteur', 'bishop', 'diplomat');
  // a wedding: everyone ahead of you gives two of their choice
  give(s, 1, { wood: 1, cloth: 1 }); give(s, 2, { ore: 6 });
  play(s, 'wedding');
  assert.equal(s.seats[1].hand.wood, 0, 'someone with only two gives both at once');
  ok(s, 2, { t: 'task', k: 'give', cards: { ore: 2 } });
  assert.equal(s.seats[0].hand.ore, 2);
  // the saboteur halves the hands of everyone level or ahead, and no robber follows
  play(s, 'saboteur');
  assert.deepEqual(s.owed, { 2: 2 });
  ok(s, 2, { t: 'discard', cards: { ore: 2 } });
  assert.equal(s.phase, 'main');
  // the bishop takes a card from everyone round the tile
  play(s, 'bishop');
  const hex = G.vertices[53].hexes[0];
  if (s.board.robber === hex) s.board.robber = G.hexes.find((h) => h.id !== hex).id;
  ok(s, 0, { t: 'moveRobber', hex });
  assert.equal(s.seats[0].hand.ore, 3);
  assert.equal(s.phase, 'main');
  assert.ok(RULES.spots(s, 0, 'diplomat').includes(E2));
  assert.ok(!RULES.spots(s, 0, 'diplomat').includes(E1) || G.edges[E1].v.some((v) => v !== V));
  play(s, 'diplomat', { at: E2, at2: null });
  assert.equal(s.roads[E2], undefined);
});

test('cards: the diplomat may lay your own road somewhere else', () => {
  const s = bare();
  put(s, A1, 0); road(s, E1, 0); road(s, E2, 0);
  hold(s, 0, 'diplomat');
  assert.ok(!RULES.spots(s, 0, 'diplomat').includes(E1), 'E1 leads on to E2');
  const to = CK.second(s, 0, 'diplomat', E2);
  assert.ok(to.includes(E3) && !to.includes(E2));
  play(s, 'diplomat', { at: E2, at2: E3 });
  assert.deepEqual([s.roads[E2], s.roads[E3]], [undefined, 0]);
  assert.equal(s.seats[0].pieces.road, 13);
});

test('cards: trade', () => {
  const s = bare();
  const h = G.hexes.find((x) => s.board.terrain[x.id] === 'hills').id;
  put(s, G.hexes[h].vertices[0], 0); put(s, 53, 1, 'city'); put(s, 0, 2);
  hold(s, 0, 'merchant', 'merchantFleet', 'resourceMonopoly', 'tradeMonopoly', 'commercialHarbor', 'masterMerchant');
  play(s, 'merchant', { at: h });
  assert.equal(RULES.rates(s, 0).brick, 2);
  assert.equal(RULES.score(s, 0), 2);
  play(s, 'merchantFleet', { kind: 'coin' });
  assert.equal(RULES.rates(s, 0).coin, 2);
  give(s, 1, { wood: 3, paper: 2, cloth: 1 }); give(s, 2, { wood: 1, coin: 1 });
  play(s, 'resourceMonopoly', { kind: 'wood' });
  assert.equal(s.seats[0].hand.wood, 3);
  play(s, 'tradeMonopoly', { kind: 'paper' });
  assert.equal(s.seats[0].hand.paper, 1);
  // the harbor: a resource each for a commodity of their choice
  assert.match(refuse(s, 0, { t: 'progress', card: 'commercialHarbor', cards: { wood: 3 } }), /Offer 1 to 2/);
  play(s, 'commercialHarbor', { cards: { wood: 2 } });
  assert.equal(s.seats[0].hand.coin, 1, 'only one kind to give: it goes at once');
  ok(s, 1, { t: 'task', k: 'harbor', com: 'cloth' });
  assert.deepEqual([s.seats[0].hand.cloth, s.seats[1].hand.wood], [1, 2]);
  // the master merchant looks at a richer player's hand and takes two
  s.merchant = null;
  play(s, 'masterMerchant', { victim: 1 });
  assert.deepEqual(RULES.view(s, 0).cities.task.hand, s.seats[1].hand);
  ok(s, 0, { t: 'task', k: 'loot', cards: { wood: 1, paper: 1 } });
  assert.equal(s.seats[0].hand.paper, 2);
  for (const r of RULES.RES) assert.equal(sum(s, r), 19);
  for (const c of CITIES.COM) assert.equal(sum(s, c), 12);
  s.turn = 1;
  assert.equal(RULES.rates(s, 0).coin, 4, 'the fleet only sails this turn');
});

test('players trade commodities; without the expansion they cannot be asked for', () => {
  const s = bare();
  give(s, 0, { cloth: 1 }); give(s, 1, { ore: 1 });
  ok(s, 0, { t: 'offer', give: { cloth: 1 }, get: { ore: 1 }, to: [1] });
  ok(s, 1, { t: 'answer', offer: s.offers[0].id, answer: 'accept' });
  ok(s, 0, { t: 'confirmTrade', offer: s.offers[0].id, with: 1 });
  assert.deepEqual([s.seats[0].hand.ore, s.seats[1].hand.cloth], [1, 1]);
  const q = setup(RULES.newGame({ seats: 3, layout: 'beginner', tokens: 'spiral', seed: 1 }));
  q.phase = 'main'; empty(q, 0); give(q, 0, { wood: 1 });
  assert.match(refuse(q, 0, { t: 'offer', give: { wood: 1 }, get: { cloth: 1 }, to: [1] }), /not in this game/);
});

// ---- with other expansions ----------------------------------------------------------------------------
test('fishermen: 7 fish draw a progress card from the deck you pick', () => {
  const s = bare({ fishermen: true });
  s.seats[0].fish = 7;
  s.prog.trade.unshift('merchant');
  assert.match(refuse(s, 0, { t: 'fish', use: 'dev' }), /deck/);
  ok(s, 0, { t: 'fish', use: 'dev', deck: 'trade' });
  assert.deepEqual(s.seats[0].prog, ['merchant']);
});

test('the building window: city improvements may be bought in it', () => {
  const s = bare({ fiveSix: true }, { seats: 5 });
  put(s, 0, 2, 'city');
  give(s, 2, { paper: 1 });
  ok(s, 0, { t: 'endTurn' });
  assert.deepEqual(s.special.open, [2]);
  ok(s, 2, { t: 'improve', track: 'science' });
  assert.equal(s.seats[2].levels.science, 1);
  assert.equal(s.turn, 1, 'nothing more to build: on to the next turn');
});

test('friendly robber: he may not go beside a player still on their starting points', () => {
  const s = setup(RULES.newGame({ seats: 4, layout: 'beginner', tokens: 'spiral', seed: 1, expansions: pick('friendly') }));
  s.phase = 'robber';
  const by = (h, k) => G.hexes[h].vertices.some((v) => s.buildings[v] && s.buildings[v].seat === k);
  assert.ok(RULES.robberSpots(s).every((h) => ![1, 2, 3].some((k) => by(h, k))));
  const mine = Object.keys(s.buildings).map(Number).find((v) => s.buildings[v].seat === 1);
  assert.match(refuse(s, 0, { t: 'moveRobber', hex: G.vertices[mine].hexes.find((h) => h !== s.board.robber) }), /can't go there/);
  s.buildings[mine].kind = 'city';
  const alone = G.hexes.find((h) => h.id !== s.board.robber && by(h.id, 1) && ![2, 3].some((k) => by(h.id, k)));
  assert.ok(RULES.robberSpots(s).includes(alone.id), 'past the start, anyone can be robbed');
});

const REST = RULES.EXPANSIONS.map((x) => x.id).filter((x) => !['cities', 'friendly'].includes(x));
test('skipped turns and players leaving at any moment never jam the game', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = game(seed % 2 ? pick(...REST, 'friendly') : {}, { seats: seed % 2 ? 6 : 4, seed, layout: 'random', tokens: 'random' });
    const r = BOARD.rng(seed * 77);
    for (let n = 0; s.phase !== 'over' && n < 1200; n++) {
      const a = RULES.actor(s) === null ? s.special.open[0] : RULES.actor(s);
      assert.ok(!s.seats[a].removed, `seed ${seed}: waiting on someone who left, in ${s.phase}`);
      if (r.int(150) === 0 && s.seats.filter((p) => !p.removed).length > 2) {
        let k = r.int(2) ? a : r.int(s.seats.length);
        while (s.seats[k].removed) k = (k + 1) % s.seats.length;
        ok(s, -1, { t: 'removeSeat', seat: k });
        continue;
      }
      if (s.phase === 'tasks' && r.int(3) === 0) { ok(s, -1, { t: 'autoTask', seat: a }); continue; }
      if (r.int(12) === 0 && !Object.keys(s.owed).length && !Object.keys(s.gold).length) { ok(s, -1, { t: 'skipTurn', seat: a }); continue; }
      const k = RULES.acting(s).find((x) => CPU.next(s, x));
      assert.ok(k !== undefined, `seed ${seed}: stuck in ${s.phase}`);
      ok(s, k, CPU.next(s, k));
      for (let i = 0; i < s.seats.length; i++) RULES.view(s, i);
    }
  }
});

// ---- the tablet's referee ----------------------------------------------------------------------------------
test('the tablet: knights, walls and cards are tapped on the board, then confirmed on the phone', () => {
  const sent = [];
  let clock = 0;
  const T = TABLE.create({ send: (pad, msg) => sent.push({ pad, msg }), emit() {}, now: () => clock, seed: 3, first: () => 0 });
  for (let i = 1; i <= 3; i++) T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
  assert.equal(T.setExpansion('cities', true), true);
  assert.equal(T.goal(), 13);
  T.start();
  const last = (pad) => sent.filter((x) => x.pad === pad && x.msg.t === 'state').pop().msg;
  while (T.state.phase === 'setup') {
    const p = T.pending;
    assert.equal(last(p.seat + 1).pending.first === 'city', T.state.setup.index >= 3);
    T.tap('vertex', p.spots[0]);
    T.tap('edge', T.pending.roadSpots[0]);
    T.message(p.seat + 1, { t: 'confirm' });
  }
  rigRoll(T.state, 1, 1, 'ship');
  T.message(1, { t: 'throw', power: 0.5, angle: 0 });
  assert.equal(T.veil.board.ship, 0, 'the ship waits for the dice');
  clock += 5000; T.tick();
  assert.equal(T.state.phase, 'main');
  for (const r of RULES.KINDS) { T.state.bank[r] += T.state.seats[0].hand[r]; T.state.seats[0].hand[r] = 0; }
  T.message(1, { t: 'want', piece: 'knight' });
  assert.equal(T.pending, null, 'no cards for one');
  give(T.state, 0, { wool: 1, ore: 1, grain: 1, brick: 2 });
  T.message(1, { t: 'want', piece: 'knight' });
  assert.equal(T.pending.kind, 'knight');
  const v = T.pending.spots[0];
  T.tap('vertex', v);
  T.message(2, { t: 'confirm' });
  assert.equal(T.state.men[v], undefined, 'only the owner confirms');
  T.message(1, { t: 'confirm' });
  assert.equal(T.state.men[v].seat, 0);
  T.message(1, { t: 'want', piece: 'activate' });
  T.tap('vertex', v);
  T.message(1, { t: 'confirm' });
  assert.equal(T.state.men[v].active, true);
  T.message(1, { t: 'want', piece: 'wall' });
  T.tap('vertex', T.pending.spots[0]);
  T.message(1, { t: 'confirm' });
  assert.ok(Object.values(T.state.buildings).some((b) => b.wall));
  // a card in two taps
  T.message(1, { t: 'want', piece: 'inventor' });
  assert.equal(T.pending, null, 'not holding it');
  T.state.seats[0].prog = ['inventor'];
  T.message(1, { t: 'want', piece: 'inventor' });
  const a = T.pending.spots[0];
  T.tap('hex', a);
  assert.equal(last(1).pending.ready, false);
  const b = T.pending.roadSpots[0], was = T.state.board.tokens[a];
  T.tap('hex', b);
  assert.equal(last(1).pending.ready, true);
  T.message(1, { t: 'confirm' });
  assert.equal(T.state.board.tokens[b], was);
  assert.deepEqual(T.state.seats[0].prog, []);
  // the smith may stop at one
  T.state.seats[0].prog = ['smith'];
  T.message(1, { t: 'want', piece: 'smith' });
  T.tap('vertex', v);
  assert.equal(last(1).pending.ready, true);
  T.message(1, { t: 'confirm' });
  assert.equal(T.state.men[v].level, 2);
});

test('the tablet: someone away is settled for after a while, so the game goes on', () => {
  let clock = 0;
  const T = TABLE.create({ send() {}, emit() {}, now: () => clock, seed: 3, first: () => 0 });
  for (let i = 1; i <= 3; i++) T.join({ pad: i, phone: 'ph' + i, name: 'P' + i });
  T.setExpansion('cities', true);
  T.start();
  while (T.state.phase === 'setup') { const p = T.pending; T.tap('vertex', p.spots[0]); T.tap('edge', T.pending.roadSpots[0]); T.message(p.seat + 1, { t: 'confirm' }); }
  T.state.phase = 'main';
  T.state.seats[1].prog = ['crane', 'mining', 'spy', 'merchant', 'smith'];
  T.state.tasks = [{ k: 'drop', seat: 1 }]; T.state.afterTasks = 'main'; T.state.phase = 'tasks';
  T.leave(2);
  clock += 20000; T.tick();
  assert.equal(T.state.phase, 'tasks');
  clock += 11000; T.tick();
  assert.equal(T.state.phase, 'main');
  assert.equal(T.state.seats[1].prog.length, 4);
});
