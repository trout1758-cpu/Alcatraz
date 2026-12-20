// Settlers — the island's fixed shape and the seeded dice, shared by the tablet
// (which runs the game), the CPU players and the tests. No browser code here.
//   rng(seed)      seeded random numbers whose state can be saved and resumed
//   GRAPH          the 19 hexes, 54 corners and 72 edges, and how they connect
//   makeLayout()   terrain, number tokens and harbors for a new island
(function (root) {
  'use strict';

  // ---- seeded random numbers (mulberry32) ---------------------------------------
  function rng(seed) {
    let s = seed >>> 0;
    const next = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return { next, int: (n) => Math.floor(next() * n), state: () => s };
  }

  // ---- geometry ------------------------------------------------------------------
  // Pointy-top hexes of size 1 in axial coordinates, centre hex at (0,0).
  // Screen coordinates: x to the right, y down. "Clockwise" is as seen from above.
  const SQ3 = Math.sqrt(3);
  const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]; // E SE SW W NW NE

  function spiral() {
    const out = [];
    for (const k of [2, 1]) {
      let q = 0, r = -k; // the top-left hex of the ring
      for (const [dq, dr] of DIRS) for (let i = 0; i < k; i++) { out.push([q, r]); q += dq; r += dr; }
    }
    out.push([0, 0]);
    return out;
  }

  function buildGraph() {
    const hexes = spiral().map(([q, r], id) => ({ id, q, r, x: SQ3 * (q + r / 2), y: 1.5 * r, vertices: [], neighbors: [] }));
    const at = new Map(hexes.map((h) => [`${h.q},${h.r}`, h.id]));
    for (const h of hexes) {
      for (const [dq, dr] of DIRS) {
        const n = at.get(`${h.q + dq},${h.r + dr}`);
        if (n !== undefined) h.neighbors.push(n);
      }
    }

    const vertices = [];
    const vKey = new Map();
    const key = (x, y) => `${Math.round(x * 1e6)},${Math.round(y * 1e6)}`;
    for (const h of hexes) {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 180) * (60 * i - 90); // top corner first, then clockwise
        const x = h.x + Math.cos(a), y = h.y + Math.sin(a);
        const k = key(x, y);
        let id = vKey.get(k);
        if (id === undefined) {
          id = vertices.length;
          vKey.set(k, id);
          vertices.push({ id, x, y, hexes: [], adj: [], edges: [] });
        }
        vertices[id].hexes.push(h.id);
        h.vertices.push(id);
      }
    }

    const edges = [];
    const eKey = new Map();
    const edgeHexes = [];
    for (const h of hexes) {
      for (let i = 0; i < 6; i++) {
        const a = h.vertices[i], b = h.vertices[(i + 1) % 6];
        const k = a < b ? `${a}-${b}` : `${b}-${a}`;
        let id = eKey.get(k);
        if (id === undefined) {
          id = edges.length;
          eKey.set(k, id);
          edges.push({ id, v: [a, b], x: (vertices[a].x + vertices[b].x) / 2, y: (vertices[a].y + vertices[b].y) / 2, coastal: false });
          edgeHexes.push(0);
          vertices[a].adj.push(b); vertices[a].edges.push(id);
          vertices[b].adj.push(a); vertices[b].edges.push(id);
        }
        edgeHexes[id]++;
      }
    }
    for (const e of edges) e.coastal = edgeHexes[e.id] === 1;

    // the coast, clockwise from straight up
    const ang = (e) => (Math.atan2(e.y, e.x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI);
    const coast = edges.filter((e) => e.coastal).sort((a, b) => ang(a) - ang(b)).map((e) => e.id);

    // harbors every 3, 3, 4 coastal edges around the loop
    const harborSpots = [];
    for (let i = 0, n = 0; n < 9; n++) {
      const e = edges[coast[i]];
      harborSpots.push({ edge: e.id, vertices: e.v.slice() });
      i += n % 3 === 2 ? 4 : 3;
    }

    return { hexes, vertices, edges, coast, harborSpots };
  }

  const GRAPH = buildGraph();

  // ---- island layouts ------------------------------------------------------------
  const RESOURCE_OF = { forest: 'wood', pasture: 'wool', fields: 'grain', hills: 'brick', mountains: 'ore', desert: null };
  const TERRAIN = [].concat(
    Array(4).fill('forest'), Array(4).fill('pasture'), Array(4).fill('fields'),
    Array(3).fill('hills'), Array(3).fill('mountains'), ['desert']);
  // number tokens in the standard spiral order (outer ring clockwise, then inward)
  const SPIRAL = [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11];
  const HARBORS = ['any', 'any', 'any', 'any', 'wood', 'brick', 'wool', 'grain', 'ore'];
  // our own balanced starter island, in spiral order, desert in the middle
  const BEGINNER = {
    terrain: ['forest', 'pasture', 'fields', 'hills', 'mountains', 'pasture', 'forest', 'fields', 'hills', 'pasture', 'fields', 'forest',
      'mountains', 'pasture', 'fields', 'forest', 'hills', 'mountains', 'desert'],
    harbors: ['any', 'wool', 'any', 'ore', 'grain', 'any', 'brick', 'wood', 'any'],
  };

  function shuffle(xs, r) {
    const a = xs.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  const isRed = (t) => t === 6 || t === 8;
  function redsApart(tokens) {
    for (const h of GRAPH.hexes) {
      if (isRed(tokens[h.id]) && h.neighbors.some((n) => isRed(tokens[n]))) return false;
    }
    return true;
  }

  // opts: { layout: 'random'|'beginner', tokens: 'random'|'spiral' }
  function makeLayout(opts, r) {
    const beginner = opts.layout === 'beginner';
    const terrain = beginner ? BEGINNER.terrain.slice() : shuffle(TERRAIN, r);
    const harbors = beginner ? BEGINNER.harbors.slice() : shuffle(HARBORS, r);
    const desert = terrain.indexOf('desert');
    let tokens;
    if (opts.tokens === 'random') {
      do {
        const pile = shuffle(SPIRAL, r);
        tokens = terrain.map((t) => (t === 'desert' ? 0 : pile.pop()));
      } while (!redsApart(tokens));
    } else {
      let i = 0;
      tokens = terrain.map((t) => (t === 'desert' ? 0 : SPIRAL[i++]));
    }
    return { terrain, tokens, harbors, robber: desert };
  }

  const BOARD = { rng, GRAPH, RESOURCE_OF, makeLayout, shuffle };
  if (typeof module === 'object' && module.exports) module.exports = BOARD;
  else root.BOARD = BOARD;
})(this);
