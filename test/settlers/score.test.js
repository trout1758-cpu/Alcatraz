'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, G, ok, give, main } = require('./helpers.js');

// a simple path of n edges through corners nobody has used yet
function path(used, n) {
  for (const v0 of G.vertices) {
    if (used.has(v0.id)) continue;
    const vs = [v0.id], es = [];
    const go = () => {
      if (es.length === n) return true;
      const v = vs[vs.length - 1];
      for (let i = 0; i < G.vertices[v].adj.length; i++) {
        const w = G.vertices[v].adj[i];
        if (used.has(w) || vs.includes(w)) continue;
        vs.push(w); es.push(G.vertices[v].edges[i]);
        if (go()) return true;
        vs.pop(); es.pop();
      }
      return false;
    };
    if (go()) {
      for (const v of vs) { used.add(v); for (const a of G.vertices[v].adj) used.add(a); }
      return { vs, es };
    }
  }
  throw new Error('no path');
}

// an empty board, seat 0 to play
function clear() {
  const s = main();
  s.roads = {};
  s.buildings = {};
  return s;
}

// lay all but the last road directly, then build the last one as `seat` on its turn
function lay(s, seat, p) {
  for (const e of p.es.slice(0, -1)) s.roads[e] = seat;
  s.turn = seat;
  give(s, seat, { wood: 1, brick: 1 });
  ok(s, seat, { t: 'build', piece: 'road', at: p.es[p.es.length - 1] });
}

test('roadLength counts the longest trail', () => {
  const s = clear();
  const used = new Set();
  const p = path(used, 6);
  for (const e of p.es) s.roads[e] = 2;
  assert.equal(RULES.roadLength(s, 2), 6);
  assert.equal(RULES.roadLength(s, 1), 0);
});

test('longestPath lists the longest trail in order, and award events name who lost it', () => {
  const s = clear();
  const used = new Set();
  const p = path(used, 6);
  for (const e of p.es) s.roads[e] = 2;
  s.roads[path(used, 2).es[0]] = 2; // a stray road elsewhere is not part of it
  const got = RULES.longestPath(s, 2);
  assert.equal(got.length, 6);
  assert.deepEqual(new Set(got), new Set(p.es));
  // neighbours in the list share a corner
  for (let i = 1; i < got.length; i++) {
    const a = G.edges[got[i - 1]].v, b = G.edges[got[i]].v;
    assert.ok(a.some((v) => b.includes(v)));
  }
  assert.deepEqual(RULES.longestPath(s, 1), []);

  const s5 = clear();
  const u5 = new Set();
  lay(s5, 0, path(u5, 5));
  const p6 = path(u5, 6);
  for (const e of p6.es.slice(0, -1)) s5.roads[e] = 1;
  s5.turn = 1;
  give(s5, 1, { wood: 1, brick: 1 });
  const r = RULES.apply(s5, 1, { t: 'build', piece: 'road', at: p6.es[5] });
  assert.ok(r.ok);
  assert.deepEqual(r.events.find((e) => e.t === 'longest'), { t: 'longest', seat: 1, from: 0 });
});

test('longest road needs 5 and must be beaten, not tied', () => {
  const s = clear();
  const used = new Set();
  lay(s, 0, path(used, 4));
  assert.equal(s.longest, null);
  const s5 = clear();
  const u5 = new Set();
  lay(s5, 0, path(u5, 5));
  assert.equal(s5.longest, 0);
  lay(s5, 1, path(u5, 5));
  assert.equal(s5.longest, 0);
  lay(s5, 2, path(u5, 6));
  assert.equal(s5.longest, 2);
});

test('a road cut by a settlement shrinks; on a tie for the new longest nobody holds it', () => {
  const s = clear();
  const used = new Set();
  const p0 = path(used, 6);
  lay(s, 1, path(used, 5));
  lay(s, 2, path(used, 5));
  lay(s, 0, p0);
  assert.equal(s.longest, 0);
  // seat 3 builds a settlement in the middle of seat 0's road
  const mid = p0.vs[3];
  const spur = G.vertices[mid].edges.find((e) => !p0.es.includes(e));
  s.roads[spur] = 3;
  s.turn = 3;
  give(s, 3, { wood: 1, brick: 1, wool: 1, grain: 1 });
  ok(s, 3, { t: 'build', piece: 'settlement', at: mid });
  assert.equal(RULES.roadLength(s, 0), 3);
  assert.equal(s.longest, null);
});

test('largest army needs 3 knights and must be beaten', () => {
  const s = main();
  const knight = (seat, before) => {
    s.turn = seat; s.phase = 'main'; s.devPlayed = false;
    s.seats[seat].knights = before;
    s.deck.splice(s.deck.indexOf('knight'), 1);
    s.seats[seat].devs.push('knight');
    ok(s, seat, { t: 'play', card: 'knight' });
  };
  knight(0, 1);
  assert.equal(s.army, null);
  knight(0, 2);
  assert.equal(s.army, 0);
  knight(1, 2);
  assert.equal(s.army, 0); // 3 ties 3
  knight(1, 3);
  assert.equal(s.army, 1);
});

test('score counts buildings, badges and (when asked) hidden cards', () => {
  const s = main();
  assert.equal(RULES.score(s, 0), 2);
  s.seats[0].devs.push('victoryPoint');
  s.seats[0].newDevs.push('victoryPoint');
  assert.equal(RULES.score(s, 0), 2);
  assert.equal(RULES.score(s, 0, { hidden: true }), 4);
  s.longest = 0; s.army = 0;
  assert.equal(RULES.score(s, 0), 6);
  const v = Object.keys(s.buildings).find((k) => s.buildings[k].seat === 0);
  s.buildings[v].kind = 'city';
  assert.equal(RULES.score(s, 0), 7);
});

test('10 points on your own turn wins, counting hidden victory point cards', () => {
  const s = main();
  for (let i = 0; i < 4; i++) { s.deck.splice(s.deck.indexOf('victoryPoint'), 1); s.seats[0].devs.push('victoryPoint'); }
  s.longest = 0; s.army = 0; // 2 + 4 + 2 + 2 = 10 once anything happens
  give(s, 0, { wood: 4 });
  const r = ok(s, 0, { t: 'bankTrade', give: 'wood', get: 'ore' });
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 0);
  assert.ok(r.events.some((e) => e.t === 'win' && e.seat === 0));
  assert.equal(RULES.apply(s, 0, { t: 'endTurn' }).ok, false);
});

test("reaching 10 on someone else's turn waits until yours", () => {
  const s = main();
  for (let i = 0; i < 5; i++) { s.deck.splice(s.deck.indexOf('victoryPoint'), 1); s.seats[1].devs.push('victoryPoint'); }
  s.longest = 1; s.army = 1; // seat 1: 2 + 5 + 4 = 11
  give(s, 0, { wood: 4 });
  ok(s, 0, { t: 'bankTrade', give: 'wood', get: 'ore' });
  assert.equal(s.phase, 'main');
  const r = ok(s, 0, { t: 'endTurn' });
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 1);
  assert.ok(r.events.some((e) => e.t === 'win' && e.seat === 1));
});

test('endTurn is refused before rolling', () => {
  const s = main();
  s.phase = 'roll';
  assert.equal(RULES.apply(s, 0, { t: 'endTurn' }).ok, false);
});
