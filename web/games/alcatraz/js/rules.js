// Alcatraz — the rules. Shared by the TV (which runs the game) and the phones
// (which use it to preview whether a card fits before sending a move).
//
// The table is a grid of square cells. Every card covers two cells (2x1) and has
// six edge spots where a tunnel can leave it: one on each short end, two on each
// long side. Cards turn in 90-degree steps but never flip over.
(function (root) {
  'use strict';

  // Sides of a cell: 0 = north (up), 1 = east, 2 = south, 3 = west.
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const OPP = [2, 3, 0, 1];

  // A card standing up: cell 0 on top, cell 1 below.
  // N/S are the short ends; WU/WL the left side (upper/lower); EU/EL the right side.
  const SLOT = { N: [0, 0], S: [1, 2], WU: [0, 3], WL: [1, 3], EU: [0, 1], EL: [1, 1] };

  const BASIC = [
    ['N', 'S'], ['N', 'WL'], ['N', 'EL'], ['WU', 'WL'], ['WU', 'EL'], ['WL', 'EU'],
    ['N', 'S', 'WU'], ['N', 'S', 'WL'], ['N', 'WU', 'WL'], ['N', 'WU', 'EL'], ['N', 'WL', 'EU'],
    ['N', 'WL', 'EL'], ['N', 'EU', 'EL'], ['WU', 'WL', 'EU'], ['WU', 'WL', 'EL'],
    ['N', 'S', 'WU', 'WL'], ['N', 'S', 'WU', 'EU'], ['N', 'S', 'WU', 'EL'], ['N', 'S', 'WL', 'EU'],
    ['N', 'WU', 'WL', 'EU'], ['N', 'WU', 'WL', 'EL'], ['N', 'WU', 'EU', 'EL'], ['N', 'WL', 'EU', 'EL'],
    ['WU', 'WL', 'EU', 'EL'],
  ];
  const BASIC_NAMES = ['Long straight', 'Long bend, left', 'Long bend, right', 'U-turn', 'Zigzag, Z', 'Zigzag, S'];

  // Flashlight cards: the flashlight fills the top half, so tunnels only leave the bottom half.
  const DEAD = [
    ['Straight', ['S']], ['Left turn', ['WL']], ['Right turn', ['EL']], ['T', ['WL', 'EL']],
    ['Left corner', ['S', 'WL']], ['Right corner', ['S', 'EL']], ['Cross', ['S', 'WL', 'EL']],
  ];

  const DESIGNS = {};
  BASIC.forEach((o, i) => {
    const id = 'B' + (i + 1);
    DESIGNS[id] = { id, kind: 'basic', openings: o, copies: 2, name: BASIC_NAMES[i] || o.length + '-way' };
  });
  DEAD.forEach(([name, o], i) => {
    const id = 'D' + (i + 1);
    DESIGNS[id] = { id, kind: 'dead', openings: o, copies: 3, name: 'Dead end: ' + name.toLowerCase() };
  });
  // The Super Card lies sideways in the middle (r = 1). Its easy side has the
  // lower-right exit bricked up.
  DESIGNS.SUPER = { id: 'SUPER', kind: 'super', openings: ['N', 'S', 'WU', 'WL', 'EU', 'EL'], copies: 0, name: 'Super Card' };
  DESIGNS.SUPER_EASY = { id: 'SUPER_EASY', kind: 'super', openings: ['N', 'S', 'WU', 'WL', 'EL'], copies: 0, name: 'Super Card (easy)' };

  const DECK_IDS = Object.values(DESIGNS).filter((d) => d.copies).map((d) => d.id);

  // ---- orientations --------------------------------------------------------------
  // orient(id, r) -> { w, h, cells: [{ dx, dy, sides: [n, e, s, w] }] } with the card
  // turned r quarter-turns clockwise and its top-left cell at (0, 0). cells[0] is
  // always the card's "top" half (the flashlight half on dead ends).
  const orientCache = {};
  function orient(id, r) {
    const key = id + ':' + r;
    if (orientCache[key]) return orientCache[key];
    const base = [[false, false, false, false], [false, false, false, false]];
    for (const o of DESIGNS[id].openings) base[SLOT[o][0]][SLOT[o][1]] = true;
    let pts = [[0, 0], [0, 1]].map(([x, y], i) => {
      for (let k = 0; k < r; k++) [x, y] = [-y, x];
      const sides = [0, 1, 2, 3].map((s) => base[i][(s - r + 4) % 4]);
      return { dx: x, dy: y, sides };
    });
    const mx = Math.min(pts[0].dx, pts[1].dx);
    const my = Math.min(pts[0].dy, pts[1].dy);
    pts = pts.map((p) => ({ dx: p.dx - mx, dy: p.dy - my, sides: p.sides }));
    const res = { w: r % 2 ? 2 : 1, h: r % 2 ? 1 : 2, cells: pts };
    orientCache[key] = res;
    return res;
  }

  const k = (x, y) => x + ',' + y;

  // ---- the table ------------------------------------------------------------------
  class Board {
    constructor(superId) {
      this.cells = new Map(); // "x,y" -> { sides, card }
      this.cards = [];        // { id, x, y, r }
      this.put(superId || 'SUPER', 1, 0, 0);
    }

    static from(cards) {
      const b = Object.create(Board.prototype);
      b.cells = new Map();
      b.cards = [];
      for (const c of cards) b.put(c.id, c.r, c.x, c.y);
      return b;
    }

    put(id, r, x, y) {
      const card = { id, r, x, y };
      for (const c of orient(id, r).cells) this.cells.set(k(x + c.dx, y + c.dy), { sides: c.sides, card });
      this.cards.push(card);
      return card;
    }

    take(card) {
      for (const c of orient(card.id, card.r).cells) this.cells.delete(k(card.x + c.dx, card.y + c.dy));
      this.cards.splice(this.cards.indexOf(card), 1);
    }

    // Tunnel ends that face an empty cell: the ways the inmate can still get out.
    openEnds() {
      const out = [];
      for (const [key, cell] of this.cells) {
        const [x, y] = key.split(',').map(Number);
        for (let d = 0; d < 4; d++) {
          if (cell.sides[d] && !this.cells.has(k(x + DIRS[d][0], y + DIRS[d][1]))) out.push({ x, y, d });
        }
      }
      return out;
    }

    // Basic fit: no overlap, every touching edge matches, and at least one tunnel joins.
    basicFit(id, r, x, y) {
      const o = orient(id, r);
      const mine = new Set(o.cells.map((c) => k(x + c.dx, y + c.dy)));
      let joins = false;
      for (const c of o.cells) {
        const cx = x + c.dx, cy = y + c.dy;
        if (this.cells.has(k(cx, cy))) return 'overlap';
      }
      for (const c of o.cells) {
        const cx = x + c.dx, cy = y + c.dy;
        for (let d = 0; d < 4; d++) {
          const nk = k(cx + DIRS[d][0], cy + DIRS[d][1]);
          if (mine.has(nk)) continue;
          const n = this.cells.get(nk);
          if (!n) continue;
          if (n.sides[OPP[d]] !== c.sides[d]) return 'wall';
          if (c.sides[d]) joins = true;
        }
      }
      return joins ? null : 'detached';
    }

    // Could some card from the deck ever cover this empty cell?
    fillable(cx, cy) {
      for (const id of DECK_IDS) {
        for (let r = 0; r < 4; r++) {
          for (const c of orient(id, r).cells) {
            if (!this.basicFit(id, r, cx - c.dx, cy - c.dy)) return true;
          }
        }
      }
      return false;
    }

    // Full check. Returns null when the card may go here, or why it can't:
    // 'overlap', 'wall' (tunnel against dirt), 'detached' (joins no tunnel),
    // 'trap' (it would box an open tunnel into a spot no card can ever fill).
    check(id, r, x, y) {
      const why = this.basicFit(id, r, x, y);
      if (why) return why;
      const card = this.put(id, r, x, y);
      let trap = false;
      const placed = orient(id, r).cells.map((c) => [x + c.dx, y + c.dy]);
      const seen = new Set();
      for (const e of this.openEnds()) {
        const fx = e.x + DIRS[e.d][0], fy = e.y + DIRS[e.d][1];
        const fk = k(fx, fy);
        if (seen.has(fk)) continue;
        seen.add(fk);
        if (!placed.some(([px, py]) => Math.abs(px - fx) + Math.abs(py - fy) <= 3)) continue;
        if (!this.fillable(fx, fy)) { trap = true; break; }
      }
      this.take(card);
      return trap ? 'trap' : null;
    }

    // Empty cells that an open tunnel points into.
    targets() {
      const t = new Map();
      for (const e of this.openEnds()) {
        const x = e.x + DIRS[e.d][0], y = e.y + DIRS[e.d][1];
        t.set(k(x, y), [x, y]);
      }
      return [...t.values()];
    }

    // Every distinct way to lay this card so it covers cell (cx, cy).
    placementsCovering(id, cx, cy) {
      const out = [];
      const seen = new Set();
      for (let r = 0; r < 4; r++) {
        const o = orient(id, r);
        for (const c of o.cells) {
          const x = cx - c.dx, y = cy - c.dy;
          const sig = o.cells.map((q) => k(x + q.dx, y + q.dy) + q.sides.join('')).sort().join('|');
          if (seen.has(sig)) continue;
          seen.add(sig);
          out.push({ r, x, y });
        }
      }
      return out;
    }

    // Can this card legally go anywhere on the table?
    fitsAnywhere(id) {
      for (const [cx, cy] of this.targets()) {
        for (const p of this.placementsCovering(id, cx, cy)) {
          if (!this.check(id, p.r, p.x, p.y)) return true;
        }
      }
      return false;
    }
  }

  // ---- a game ---------------------------------------------------------------------
  function newDeck(rand) {
    const deck = [];
    for (const id of DECK_IDS) for (let i = 0; i < DESIGNS[id].copies; i++) deck.push(id);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck; // the top of the pile is the end of the array
  }

  class Game {
    // players: number of seats (1-6). side: 'normal' or 'easy'.
    // Each hand keeps three spots; a spot is null once the pile has run out.
    constructor(players, side, rand) {
      this.players = players;
      this.side = side === 'easy' ? 'easy' : 'normal';
      this.board = new Board(this.side === 'easy' ? 'SUPER_EASY' : 'SUPER');
      this.deck = newDeck(rand || Math.random);
      this.hands = [];
      for (let p = 0; p < players; p++) this.hands.push(this.draw(3));
      this.turn = 0;
      this.phase = 'playing';
      this.last = null;
      this.moves = 0;
      this.settle();
    }

    draw(n) {
      const out = [];
      while (n-- > 0 && this.deck.length) out.push(this.deck.pop());
      return out;
    }

    openCount() { return this.board.openEnds().length; }

    canPlay(seat) {
      const tried = new Set();
      for (const id of this.hands[seat]) {
        if (!id || tried.has(id)) continue;
        tried.add(id);
        if (this.board.fitsAnywhere(id)) return true;
      }
      return false;
    }

    // What the player whose turn it is has to do: 'play', or 'swap' when none of their cards fit.
    need() {
      if (this.phase !== 'playing') return null;
      return this.canPlay(this.turn) ? 'play' : 'swap';
    }

    place(seat, handIndex, r, x, y) {
      if (this.phase !== 'playing') return 'over';
      if (seat !== this.turn) return 'not-your-turn';
      const id = this.hands[seat][handIndex];
      if (!id) return 'no-card';
      const why = this.board.check(id, r, x, y);
      if (why) return why;
      this.board.put(id, r, x, y);
      // the new card takes the same spot in the hand (an empty spot once the pile is gone)
      this.hands[seat][handIndex] = this.draw(1)[0] || null;
      this.moves++;
      this.last = { seat, kind: 'place', id, x, y, r };
      if (this.openCount() === 0) {
        this.phase = 'won';
        return null;
      }
      this.next();
      return null;
    }

    // Unplayable hand: tuck all of it under the pile, draw that many fresh, end the turn.
    swap(seat) {
      if (this.phase !== 'playing') return 'over';
      if (seat !== this.turn) return 'not-your-turn';
      if (this.canPlay(seat)) return 'has-a-move';
      if (!this.deck.length) return 'empty-deck';
      const hand = this.hands[seat];
      this.deck.unshift(...hand.filter(Boolean));
      this.hands[seat] = hand.map((id) => (id ? this.draw(1)[0] || null : null));
      this.last = { seat, kind: 'swap' };
      this.next();
      return null;
    }

    next() {
      this.turn = (this.turn + 1) % this.players;
      this.settle();
    }

    // Skip players who can't do anything, and end the game when nobody ever can.
    settle() {
      // Escape: no card left anywhere (hands or pile) fits on the table.
      const ids = new Set(this.deck);
      for (const h of this.hands) for (const id of h) if (id) ids.add(id);
      let any = false;
      for (const id of ids) if (this.board.fitsAnywhere(id)) { any = true; break; }
      if (!any) {
        this.phase = 'lost';
        return;
      }
      // With the pile empty, someone stuck just passes.
      for (let i = 0; i < this.players; i++) {
        if (this.deck.length || this.canPlay(this.turn)) return;
        this.last = { seat: this.turn, kind: 'pass' };
        this.turn = (this.turn + 1) % this.players;
      }
      this.phase = 'lost';
    }
  }

  const ALC = { DIRS, OPP, SLOT, DESIGNS, DECK_IDS, orient, Board, Game, newDeck };
  if (typeof module !== 'undefined' && module.exports) module.exports = ALC;
  else root.ALC = ALC;
})(typeof self !== 'undefined' ? self : this);
