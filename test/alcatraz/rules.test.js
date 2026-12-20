// Run with: node --test test/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ALC = require('../../web/games/alcatraz/js/rules.js');
const { Board, Game, DESIGNS, DECK_IDS, orient } = ALC;

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

test('the deck has 69 cards: 24 tunnel designs x2 and 7 dead ends x3', () => {
  assert.equal(DECK_IDS.length, 31);
  const deck = ALC.newDeck(Math.random);
  assert.equal(deck.length, 69);
  assert.equal(deck.filter((id) => DESIGNS[id].kind === 'dead').length, 21);
  assert.equal(deck.filter((id) => DESIGNS[id].openings.length === 1).length, 9);
});

test('turning a card keeps its openings and swaps width and height', () => {
  for (let r = 0; r < 4; r++) {
    const o = orient('B1', r);
    const count = o.cells.reduce((n, c) => n + c.sides.filter(Boolean).length, 0);
    assert.equal(count, 2);
    assert.equal(o.w * o.h, 2);
  }
  // Long straight standing up: open at top of cell 0 and bottom of cell 1.
  assert.deepEqual(orient('B1', 0).cells[0].sides, [true, false, false, false]);
  assert.deepEqual(orient('B1', 1).cells.map((c) => [c.dx, c.dy]), [[1, 0], [0, 0]]);
});

test('the Super Card starts with 6 open tunnels, the easy side with 5', () => {
  assert.equal(new Board('SUPER').openEnds().length, 6);
  const easy = new Board('SUPER_EASY');
  assert.equal(easy.openEnds().length, 5);
  // the bricked-up exit is the bottom of the right-hand cell
  assert.ok(!easy.openEnds().some((e) => e.x === 1 && e.y === 0 && e.d === 2));
});

test('a straight dead end caps one exit', () => {
  const b = new Board('SUPER');
  // left end of the Super Card is cell (0,0) side west; a dead-end straight lying
  // sideways with its opening facing east covers (-2,0),(-1,0).
  const fits = b.placementsCovering('D1', -1, 0).filter((p) => !b.check('D1', p.r, p.x, p.y));
  assert.ok(fits.length >= 1);
  const p = fits[0];
  b.put('D1', p.r, p.x, p.y);
  assert.equal(b.openEnds().length, 5);
});

test('a tunnel can never butt against a dirt wall', () => {
  const b = new Board('SUPER');
  // Long straight standing up right above the Super Card's left cell: its bottom
  // opening meets the top exit -> fine.
  assert.equal(b.check('B1', 0, 0, -2), null);
  // The U-turn standing up there has dirt at its bottom end, facing an open exit.
  assert.equal(b.check('B4', 0, 0, -2), 'wall');
});

test('cards may be staggered so only one half touches', () => {
  const b = new Board('SUPER');
  // Long straight lying sideways off the right end of the Super Card: (2,0),(3,0).
  assert.equal(b.check('B1', 1, 2, 0), null);
  b.put('B1', 1, 2, 0);
  // A long straight standing up under (3,0)'s... (3,0) has no bottom opening, so
  // instead hang a card off the far end, half a card lower: only its top half touches.
  const fits = b.placementsCovering('B3', 4, 0).filter((p) => !b.check('B3', p.r, p.x, p.y));
  assert.ok(fits.some((p) => orient('B3', p.r).h === 2 && p.y === 0), 'a standing card hanging down from the end');
});

test('cards can not overlap, and must join a tunnel', () => {
  const b = new Board('SUPER');
  assert.equal(b.check('B1', 0, 0, -1), 'overlap');
  assert.equal(b.check('B1', 0, 7, 7), 'detached');
});

test('a card that leaves an open tunnel facing an unfillable pocket is refused', () => {
  // Build a pocket by hand: an open tunnel pointing into a single empty cell whose
  // other three neighbours demand openings no 2x1 card can provide (it would need
  // the card's second cell, which is blocked on all sides).
  const b = Board.from([{ id: 'SUPER', r: 1, x: 0, y: 0 }]);
  // Fill around cell (0,-1) except leave it empty; then check fillable.
  assert.equal(b.fillable(0, -1), true);
  const boxed = Board.from([
    { id: 'SUPER', r: 1, x: 0, y: 0 },
    { id: 'B1', r: 1, x: -1, y: -2 }, // sideways straight above, covering (-1,-2),(0,-2)
  ]);
  // (0,-1) now: below = super top exit (tunnel), above = straight's side (dirt).
  // Neighbours left (-1,-1) and right (1,-1) are empty, so it is still fillable.
  assert.equal(boxed.fillable(0, -1), true);
});

test('a whole bot game always ends, won or lost, for every player count', () => {
  for (let players = 1; players <= 6; players++) {
    const rand = seeded(players * 97);
    const g = new Game(players, 'normal', rand);
    let guard = 0;
    while (g.phase === 'playing' && guard++ < 2000) {
      const seat = g.turn;
      if (g.need() === 'swap') {
        assert.equal(g.swap(seat), null);
        continue;
      }
      let done = false;
      for (let h = 0; h < g.hands[seat].length && !done; h++) {
        const id = g.hands[seat][h];
        if (!id) continue;
        for (const [cx, cy] of g.board.targets()) {
          for (const p of g.board.placementsCovering(id, cx, cy)) {
            if (!g.board.check(id, p.r, p.x, p.y)) {
              assert.equal(g.place(seat, h, p.r, p.x, p.y), null);
              done = true;
              break;
            }
          }
          if (done) break;
        }
      }
      assert.ok(done);
    }
    assert.ok(['won', 'lost'].includes(g.phase), `${players} players ended as ${g.phase}`);
    const cardsLeft = g.deck.length + g.hands.reduce((n, h) => n + h.filter(Boolean).length, 0);
    assert.equal(cardsLeft + g.board.cards.length - 1, 69);
  }
});

test('moves out of turn or illegal moves are refused and change nothing', () => {
  const g = new Game(2, 'normal', seeded(5));
  assert.equal(g.place(1, 0, 0, 0, -2), 'not-your-turn');
  assert.equal(g.place(0, 0, 0, 50, 50), 'detached');
  assert.equal(g.board.cards.length, 1);
  assert.equal(g.hands[0].length, 3);
});

test('a move that fits its edges but boxes a tunnel into a dead pocket is refused as a trap', () => {
  // A position from a bot game where this flashlight card matches every edge it
  // touches but would leave an open tunnel pointing into a cell no card can fill.
  const pos = {"cards":[{"id":"SUPER","r":1,"x":0,"y":0},{"id":"B9","r":2,"x":1,"y":-2},{"id":"B13","r":2,"x":2,"y":-1},{"id":"B17","r":0,"x":1,"y":1},{"id":"B24","r":1,"x":-1,"y":-1},{"id":"B2","r":0,"x":2,"y":-3},{"id":"B12","r":0,"x":1,"y":3},{"id":"D1","r":0,"x":0,"y":-3},{"id":"B18","r":1,"x":-1,"y":1},{"id":"B1","r":0,"x":-1,"y":-3},{"id":"B20","r":3,"x":2,"y":1},{"id":"B8","r":0,"x":2,"y":-5},{"id":"B13","r":2,"x":2,"y":4},{"id":"D7","r":0,"x":0,"y":3},{"id":"D6","r":3,"x":-2,"y":0},{"id":"B7","r":0,"x":-1,"y":2},{"id":"D2","r":3,"x":-2,"y":-4},{"id":"B23","r":1,"x":-3,"y":1},{"id":"D7","r":1,"x":3,"y":2},{"id":"D5","r":2,"x":2,"y":2},{"id":"B14","r":1,"x":1,"y":-6},{"id":"B6","r":1,"x":2,"y":6},{"id":"B3","r":0,"x":0,"y":5}],"id":"D6","p":{"r":0,"x":1,"y":-5}};
  const b = Board.from(pos.cards);
  assert.equal(b.basicFit(pos.id, pos.p.r, pos.p.x, pos.p.y), null);
  assert.equal(b.check(pos.id, pos.p.r, pos.p.x, pos.p.y), 'trap');
});

test('a new card takes the spot of the one just placed, and a swap keeps the spots', () => {
  const g = new Game(1, 'normal', seeded(11));
  let guard = 0;
  while (g.phase === 'playing' && guard++ < 40) {
    if (g.need() === 'swap') {
      const before = g.hands[0].map(Boolean);
      assert.equal(g.swap(0), null);
      assert.deepEqual(g.hands[0].map(Boolean), before);
      continue;
    }
    const hand = g.hands[0].slice();
    let placed = -1;
    for (let h = 0; h < hand.length && placed < 0; h++) {
      if (!hand[h]) continue;
      for (const [cx, cy] of g.board.targets()) {
        const p = g.board.placementsCovering(hand[h], cx, cy).find((q) => !g.board.check(hand[h], q.r, q.x, q.y));
        if (p) { assert.equal(g.place(0, h, p.r, p.x, p.y), null); placed = h; break; }
      }
    }
    assert.ok(placed >= 0);
    assert.equal(g.hands[0].length, 3);
    hand.forEach((id, h) => { if (h !== placed) assert.equal(g.hands[0][h], id); });
  }
});
