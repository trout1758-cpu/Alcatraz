// Run with: node --test test/*/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const CIO = require('../../web/games/cutitout/js/rules.js');
const { TILES, LIST } = require('../../web/games/cutitout/js/words.js');
const { PROMPTS } = require('../../web/games/cutitout/js/prompts.js');

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const allTiles = (t) => [...t.bank, ...t.hands.flat()].sort((a, b) => a - b);

test('the word bank is big enough for eight piles of 50 with plenty left over', () => {
  assert.ok(TILES.length >= 1000, `only ${TILES.length} tiles`);
  assert.ok(TILES.length - 8 * CIO.HAND >= 600);
  assert.ok(TILES.every((t) => t.w.length > 0 && !/\s/.test(t.w)));
  // punctuation and word endings are in the mix
  for (const w of ['.', ',', '!', '?', "'s", 'ing', 'ed', 's']) assert.ok(TILES.some((t) => t.w === w), w);
  assert.equal(TILES.filter((t) => t.w === 'the').length, 10);
  assert.ok(!/\*\D|\*$/m.test(LIST));
});

test('there are lots of prompts and none repeat', () => {
  assert.ok(PROMPTS.length >= 200, `only ${PROMPTS.length}`);
  assert.equal(new Set(PROMPTS).size, PROMPTS.length);
});

test('every pile has 50 tiles and no tile is in two places', () => {
  const t = new CIO.Tiles(TILES.length, seeded(1));
  for (let s = 0; s < 8; s++) assert.equal(t.deal(s).length, 50);
  assert.equal(new Set(t.hands.flat()).size, 400);
  assert.deepEqual(allTiles(t), TILES.map((x) => x.id));
});

test('used tiles go back to the bank and the pile is topped up with new ones', () => {
  const t = new CIO.Tiles(TILES.length, seeded(2));
  t.deal(0); t.deal(1);
  const used = t.hands[0].slice(0, 12);
  const kept = t.hands[0].slice(12);
  t.used(0, used.concat(t.hands[1][0])); // a tile from someone else's pile is ignored
  assert.equal(t.hands[0].length, 50);
  assert.equal(t.hands[1].length, 50);
  assert.deepEqual(t.hands[0].slice(0, 38), kept);
  for (const id of used) { assert.ok(!t.hands[0].includes(id)); assert.ok(t.bank.includes(id)); }
  assert.deepEqual(allTiles(t), TILES.map((x) => x.id));
});

test('exchanging gives a whole new pile', () => {
  const t = new CIO.Tiles(TILES.length, seeded(3));
  t.deal(0);
  const old = new Set(t.hands[0]);
  t.exchange(0);
  assert.equal(t.hands[0].length, 50);
  assert.ok(t.hands[0].every((id) => !old.has(id)));
  assert.deepEqual(allTiles(t), TILES.map((x) => x.id));
});

test('the prompt deck deals every prompt before repeating', () => {
  const d = new CIO.Deck(30, seeded(4));
  const first = Array.from({ length: 30 }, () => d.next());
  assert.equal(new Set(first).size, 30);
  const next = d.next();
  assert.notEqual(next, first[29]);
});

test('majority rules', () => {
  const r = CIO.decide(['a', 'b', 'c'], ['a', 'a', 'b', 'c', 'a']);
  assert.equal(r.win, 'a');
  assert.deepEqual(r.counts, { a: 3, b: 1, c: 1 });
});

test('a tie goes to a revote between the tied notes', () => {
  const r = CIO.decide(['a', 'b', 'c'], ['a', 'a', 'b', 'b', 'c']);
  assert.deepEqual(r.revote, ['a', 'b']);
});

test('a tie where every vote went to the tied notes goes straight to a tiebreaker', () => {
  assert.deepEqual(CIO.decide(['a', 'b', 'c'], ['a', 'b']).tiebreak, ['a', 'b']);
  // nobody voted at all: everything is tied
  assert.deepEqual(CIO.decide(['a', 'b'], []).tiebreak, ['a', 'b']);
});

test('a tie in the revote goes to a tiebreaker', () => {
  assert.deepEqual(CIO.decide(['a', 'b'], ['a', 'b'], true).tiebreak, ['a', 'b']);
  assert.equal(CIO.decide(['a', 'b'], ['a', 'b', 'b'], true).win, 'b');
});

test('the tiebreaker is never someone whose note is tied', () => {
  const voters = [{ id: 'p0', seat: 0 }, { id: 'p1', seat: 1 }, { id: 'p2', seat: 2 }, { id: 'aud', seat: -1 }];
  for (let i = 0; i < 50; i++) {
    const v = CIO.tiebreaker(voters, [0, 1], seeded(i));
    assert.ok(v.id === 'p2' || v.id === 'aud');
  }
  assert.equal(CIO.tiebreaker(voters.slice(0, 2), [0, 1], Math.random), null);
});

test('a row takes one word past the margin, shrinking a little, then no more', () => {
  const max = 400;
  assert.ok(CIO.fitsRow([100, 100, 100], 90, max));          // fits
  assert.ok(CIO.fitsRow([100, 100, 150], 100, max));         // one over: shrinks to 0.89
  assert.ok(!CIO.fitsRow([100, 100, 150], 200, max));        // too far over
  assert.ok(!CIO.fitsRow([100, 100, 150, 100], 20, max));    // already squeezed
  assert.equal(CIO.rowScale(450, max), max / 450);
  assert.equal(CIO.rowScale(300, max), 1);
});

test('a note from a phone keeps only tiles from its own pile, once each', () => {
  const rows = [[1, 2, 99], [2, 3], 'x', [4.5, 5]];
  const n = CIO.cleanNote(rows, [1, 2, 3, 5]);
  assert.equal(n.length, CIO.ROWS);
  assert.deepEqual(n.slice(0, 4), [[1, 2], [3], [], [5]]);
});

test('every tile has a look the TV and phones agree on', () => {
  const seen = new Set();
  for (const t of TILES) {
    const l = CIO.look(t.id);
    assert.ok(l.style >= 0 && l.style < CIO.LOOKS);
    assert.ok(l.tilt >= -3 && l.tilt <= 3);
    seen.add(l.style);
  }
  assert.equal(seen.size, CIO.LOOKS);
  assert.deepEqual(CIO.look(7), CIO.look(7));
});
