// Cut It Out! — the rules, shared by the TV (which runs the game) and the tests.
//   Tiles     the word bank and everyone's pile of 50 tiles
//   Deck      the prompts, shuffled, dealt one a round
//   decide()  what a vote leads to: a winner, a revote, or a tiebreaker
//   fitsRow() the phone's rule for how long a row on the note may get
(function (root) {
  'use strict';

  const HAND = 50;        // tiles in every pile, always
  const WIN = 3;          // points to win
  const ROWS = 8;         // rows on the note paper
  const MIN_SCALE = 0.8;  // a row may shrink this far to squeeze one more word in

  // ---- the word bank and the piles -------------------------------------------------
  // Each tile is one physical piece: it is in the bank or in one pile, never both.
  class Tiles {
    constructor(count, rand) {
      this.rand = rand;
      this.bank = [];
      for (let i = 0; i < count; i++) this.bank.push(i);
      this.hands = [];
    }

    // one random tile out of the bank
    take() {
      const i = Math.floor(this.rand() * this.bank.length);
      const id = this.bank[i];
      this.bank[i] = this.bank[this.bank.length - 1];
      this.bank.pop();
      return id;
    }

    // give a new player a full pile
    deal(seat) {
      this.hands[seat] = [];
      this.fill(seat);
      return this.hands[seat];
    }

    fill(seat) {
      const h = this.hands[seat];
      while (h.length < HAND && this.bank.length) h.push(this.take());
    }

    // After a round: the tiles that were on the note go back into the bank and
    // the pile is filled back up to 50. New tiles are drawn first, so a player
    // never gets the very tiles they just used straight back.
    used(seat, ids) {
      const h = this.hands[seat];
      const gone = new Set(ids.filter((id) => h.includes(id)));
      const keep = h.filter((id) => !gone.has(id));
      this.hands[seat] = keep;
      this.fill(seat);
      for (const id of gone) this.bank.push(id);
      return this.hands[seat];
    }

    // Trade the whole pile for 50 new tiles (again drawn before the old ones go back).
    exchange(seat) {
      const old = this.hands[seat];
      this.hands[seat] = [];
      this.fill(seat);
      for (const id of old) this.bank.push(id);
      return this.hands[seat];
    }
  }

  // ---- the prompts -------------------------------------------------------------------
  // No fixed deck: shuffle every prompt, deal from the top, and reshuffle once
  // all of them have come up (never repeating the last one straight away).
  class Deck {
    constructor(count, rand) {
      this.count = count;
      this.rand = rand;
      this.order = [];
      this.last = -1;
    }

    next() {
      if (!this.order.length) {
        this.order = shuffle(Array.from({ length: this.count }, (_, i) => i), this.rand);
        if (this.order.length > 1 && this.order[this.order.length - 1] === this.last) this.order.unshift(this.order.pop());
      }
      this.last = this.order.pop();
      return this.last;
    }
  }

  function shuffle(a, rand) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---- votes ---------------------------------------------------------------------------
  // votes: one entry key per voter. Returns how many votes each key in `keys` got.
  function count(keys, votes) {
    const c = {};
    for (const k of keys) c[k] = 0;
    for (const v of votes) if (v in c) c[v]++;
    return c;
  }

  // What a vote leads to. Majority rules: the most votes wins the round.
  //   first vote, one leader            -> { win }
  //   first vote, a tie                  -> { revote: the tied keys }, but when every
  //                                         vote went to the tied notes anyway (so a
  //                                         revote would change nothing) -> { tiebreak }
  //   revote, still a tie                -> { tiebreak: the tied keys }
  function decide(keys, votes, revote) {
    const c = count(keys, votes);
    const best = Math.max(0, ...keys.map((k) => c[k]));
    const top = keys.filter((k) => c[k] === best);
    if (top.length === 1) return { win: top[0], counts: c };
    if (revote) return { tiebreak: top, counts: c };
    const onTop = top.reduce((n, k) => n + c[k], 0);
    const cast = keys.reduce((n, k) => n + c[k], 0);
    if (onTop === cast) return { tiebreak: top, counts: c };
    return { revote: top, counts: c };
  }

  // One random voter whose note isn't in the running breaks the tie.
  // voters: [{ id, seat }] (audience members have seat -1); tiedSeats: the authors.
  function tiebreaker(voters, tiedSeats, rand) {
    const can = voters.filter((v) => !tiedSeats.includes(v.seat));
    if (!can.length) return null;
    return can[Math.floor(rand() * can.length)];
  }

  // ---- a row on the note -----------------------------------------------------------------
  // widths: the row's tiles at full size (gaps included); add: the new tile.
  // A row that still fits can take one more word, which may shrink the row a
  // little (down to MIN_SCALE). A row that is already squeezed takes no more.
  function fitsRow(widths, add, max) {
    const now = widths.reduce((a, b) => a + b, 0);
    if (now > max + 0.5) return false;
    return now + add <= max / MIN_SCALE + 0.5;
  }

  const rowScale = (total, max) => (total <= max ? 1 : max / total);

  // The phone sends its note as rows of tile ids; keep only tiles in the pile, once each.
  function cleanNote(rows, hand) {
    const have = new Set(hand);
    const seen = new Set();
    const out = [];
    for (let r = 0; r < ROWS; r++) {
      const row = Array.isArray(rows) && Array.isArray(rows[r]) ? rows[r] : [];
      out.push(row.filter((id) => Number.isInteger(id) && have.has(id) && !seen.has(id) && seen.add(id)).slice(0, 24));
    }
    return out;
  }

  // ---- how a tile looks ------------------------------------------------------------------
  // Every tile is cut from a different magazine: its look comes from its id,
  // so it looks the same on every phone and on the TV.
  const LOOKS = 12;
  function look(id) {
    let x = Math.imul(id + 1, 2654435761) >>> 0;
    x = (x ^ (x >>> 15)) >>> 0;
    x = Math.imul(x, 2246822519) >>> 0;
    x = (x ^ (x >>> 13)) >>> 0;
    return { style: x % LOOKS, tilt: ((x >>> 8) % 7) - 3, caps: ((x >>> 12) % 5) === 0 };
  }

  const api = { HAND, WIN, ROWS, MIN_SCALE, LOOKS, Tiles, Deck, shuffle, count, decide, tiebreaker, fitsRow, rowScale, cleanNote, look };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CIO = api;
})(typeof window !== 'undefined' ? window : globalThis);
