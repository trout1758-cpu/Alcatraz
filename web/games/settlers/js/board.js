// Settlers — the island's fixed shape and the seeded dice, shared by the tablet
// (which runs the game), the CPU players and the tests. No browser code here.
//   rng(seed)      seeded random numbers whose state can be saved and resumed
//   GRAPH          the 19 hexes, 54 corners and 72 edges, and how they connect
//   graph(size)    the island for 'base' (3-4 players, = GRAPH) or 'big' (the 5-6
//                  player island: 30 hexes in rows of 3-4-5-6-5-4-3, 11 harbors) or
//                  'sea' (Seafarers: the base island in open sea, with fog-covered
//                  islets round it; hexes 0-18 are the base island, same corners and edges)
//                  or 'bigsea' (Seafarers with 5-6 players: the same round the big island,
//                  hexes 0-29 being the big island)
//                  or 'voyage' / 'bigvoyage' (Explorers: the base or the big island with a ring
//                  of open sea and wide stretches of fog to the west and the east)
//   addVariants()  lays the Traders & Barbarians extras over a finished layout: rivers,
//                  fishing grounds and the lake, and where the caravans set out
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

  // the 5-6 player island: rows of 3, 4, 5, 6, 5, 4, 3 hexes, numbered like the base
  // island: ring by ring from the outside in, each ring clockwise from its top-left hex
  function bigSpiral() {
    let left = [];
    for (let r = -3; r <= 3; r++) {
      const w = 6 - Math.abs(r), q0 = r >= 0 ? -3 : -3 - r;
      for (let i = 0; i < w; i++) left.push([q0 + i, r]);
    }
    const out = [];
    const has = (set, q, r) => set.some(([a, b]) => a === q && b === r);
    const px = ([q, r]) => [SQ3 * (q + r / 2), 1.5 * r];
    while (left.length) {
      const ring = left.filter(([q, r]) => DIRS.some(([dq, dr]) => !has(left, q + dq, r + dr)));
      const cx = ring.reduce((n, h) => n + px(h)[0], 0) / ring.length;
      const cy = ring.reduce((n, h) => n + px(h)[1], 0) / ring.length;
      const start = ring.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0])[0];
      const ang = (h) => Math.atan2(px(h)[1] - cy, px(h)[0] - cx);
      const a0 = ang(start);
      ring.sort((a, b) => ((ang(a) - a0 + 4 * Math.PI) % (2 * Math.PI)) - ((ang(b) - a0 + 4 * Math.PI) % (2 * Math.PI)));
      out.push(...ring);
      left = left.filter((h) => !ring.includes(h));
    }
    return out;
  }

  // Seafarers: the base island first (so its corners, edges and harbors keep their ids),
  // then the sea round it, rows of 8 and 9 hexes, 7 rows deep. The fog islets sit in the
  // four corners (three hexes each) and at the ends of the middle row (one each).
  const FOG_AT = new Set(['-3,-3.5', '-3,-2.5', '-3,2.5', '-3,3.5', '-2,-4', '-2,4', '0,-4', '0,4', '2,-4', '2,4', '3,-3.5', '3,-2.5', '3,2.5', '3,3.5']);
  function seaCells() {
    const out = spiral();
    const have = new Set(out.map(([q, r]) => `${q},${r}`));
    for (let r = -3; r <= 3; r++) {
      const odd = r % 2 !== 0;
      for (let x = odd ? -3.5 : -4; x <= (odd ? 3.5 : 4); x++) {
        const q = x - r / 2;
        if (!have.has(`${q},${r}`)) out.push([q, r]);
      }
    }
    return out;
  }

  // Seafarers round the big island: a ring of open sea, then a second ring that is sea
  // except for fog in the same places as round the small one: three-hex islets off the four
  // corners and one at each end of the middle row
  const hexDist = (a, b) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[0] + a[1] - b[0] - b[1])) / 2;
  function ringCells(home) {
    const out = home.slice();
    const near = (q, r) => Math.min(...home.map((h) => hexDist([q, r], h)));
    const rows = home.map((h) => h[1]);
    const top = Math.min(...rows) - 1, bottom = Math.max(...rows) + 1;
    const fog = new Set();
    for (let r = top; r <= bottom; r++) {
      for (let q = -12; q <= 12; q++) {
        const d = near(q, r);
        if (d < 1 || d > 2) continue;
        out.push([q, r]);
        if (d === 2 && r !== -1 && r !== 1) fog.add(`${q},${r}`);
      }
    }
    return { cells: out, fog };
  }
  const BIG_SEA = ringCells(bigSpiral());

  // Explorers: a ring of open sea round the home island, then fog on both sides, out to `wide`
  // columns from the middle and a row past the island above and below. Above and below the
  // island itself the sea stays open, so there is always a way round.
  function voyageCells(home, wide) {
    const out = home.slice();
    const col = ([q, r]) => q + r / 2;
    const mid = home.reduce((n, h) => n + col(h), 0) / home.length;
    const top = Math.min(...home.map((h) => h[1])) - 1, bottom = -top;
    const fog = new Set();
    for (let r = top; r <= bottom; r++) {
      for (let q = -14; q <= 14; q++) {
        const d = Math.min(...home.map((h) => hexDist([q, r], h)));
        if (d < 1 || Math.abs(col([q, r]) - mid) > wide) continue;
        out.push([q, r]);
        if (d > 1) fog.add(`${q},${r}`);
      }
    }
    return { cells: out, fog };
  }
  const VOYAGES = { voyage: voyageCells(spiral(), 5), bigvoyage: voyageCells(bigSpiral(), 5.5) };

  function buildGraph(size) {
    const cells = size === 'big' ? bigSpiral() : size === 'sea' ? seaCells() : size === 'bigsea' ? BIG_SEA.cells : VOYAGES[size] ? VOYAGES[size].cells : spiral();
    const hexes = cells.map(([q, r], id) => ({ id, q, r, x: SQ3 * (q + r / 2), y: 1.5 * r, vertices: [], neighbors: [] }));
    // the island's middle at (0, 0)
    const mx = hexes.reduce((n, h) => n + h.x, 0) / hexes.length;
    for (const h of hexes) h.x -= mx;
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
          edges.push({ id, v: [a, b], x: (vertices[a].x + vertices[b].x) / 2, y: (vertices[a].y + vertices[b].y) / 2, coastal: false, hexes: [] });
          edgeHexes.push(0);
          vertices[a].adj.push(b); vertices[a].edges.push(id);
          vertices[b].adj.push(a); vertices[b].edges.push(id);
        }
        edgeHexes[id]++;
        edges[id].hexes.push(h.id);
        h.edges = h.edges || [];
        h.edges.push(id);
      }
    }
    for (const e of edges) e.coastal = edgeHexes[e.id] === 1;

    // the coast, clockwise from straight up
    const ang = (e) => (Math.atan2(e.y, e.x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI);
    const coast = edges.filter((e) => e.coastal).sort((a, b) => ang(a) - ang(b)).map((e) => e.id);

    // harbors: on the base island every 3, 3, 4 coastal edges around the loop; on
    // the big one 11 of them spread as evenly as the coast allows
    const harborSpots = [];
    if (AT_SEA.includes(size)) {
      // the home island's harbors, on the same edges
      for (const h of GRAPHS[HOME[size]].harborSpots) harborSpots.push({ edge: h.edge, vertices: h.vertices.slice() });
    } else if (size === 'big') {
      for (let n = 0; n < 11; n++) {
        const e = edges[coast[Math.round((n * coast.length) / 11)]];
        harborSpots.push({ edge: e.id, vertices: e.v.slice() });
      }
    } else {
      for (let i = 0, n = 0; n < 9; n++) {
        const e = edges[coast[i]];
        harborSpots.push({ edge: e.id, vertices: e.v.slice() });
        i += n % 3 === 2 ? 4 : 3;
      }
    }

    // how far the island reaches from its middle, for the camera
    const reach = { x: Math.max(...vertices.map((v) => Math.abs(v.x))), y: Math.max(...vertices.map((v) => Math.abs(v.y))) };
    const known = size === 'big' || AT_SEA.includes(size) ? size : 'base';
    // Seafarers: which hexes are the home island, and which start under fog
    const homeN = AT_SEA.includes(known) ? GRAPHS[HOME[known]].hexes.length : Infinity;
    const home = hexes.map((h) => h.id < homeN);
    const fogAt = hexes.map((h) => (known === 'sea' && FOG_AT.has(`${h.r},${h.q + h.r / 2}`)) || (known === 'bigsea' && BIG_SEA.fog.has(`${h.q},${h.r}`)) || (!!VOYAGES[known] && VOYAGES[known].fog.has(`${h.q},${h.r}`)));
    return { size: known, hexes, vertices, edges, coast, harborSpots, reach, home, fogAt };
  }

  // the boards out at sea, and the island each has in its middle
  const HOME = { sea: 'base', bigsea: 'big', voyage: 'base', bigvoyage: 'big' };
  const AT_SEA = Object.keys(HOME);
  const GRAPHS = {};
  GRAPHS.base = buildGraph('base');
  GRAPHS.big = buildGraph('big');
  GRAPHS.sea = buildGraph('sea');
  GRAPHS.bigsea = buildGraph('bigsea');
  GRAPHS.voyage = buildGraph('voyage');
  GRAPHS.bigvoyage = buildGraph('bigvoyage');
  const GRAPH = GRAPHS.base;
  const graph = (size) => GRAPHS[size] || GRAPHS.base;

  // ---- island layouts ------------------------------------------------------------
  // gold pays any resource the player picks; sea and fog pay nothing. Explorers: a shoal is sea
  // with fish in it, a spice village and a pirate lair are land that pays nothing
  const RESOURCE_OF = { forest: 'wood', pasture: 'wool', fields: 'grain', hills: 'brick', mountains: 'ore', desert: null, lake: null, gold: null, sea: null, fog: null, shoal: null, spice: null, lair: null };
  const isWater = (t) => t === 'sea' || t === 'shoal';
  const isLand = (t) => !!t && t !== 'fog' && !isWater(t);
  const numbered = (t) => t === 'shoal' || (isLand(t) && !['desert', 'spice', 'lair'].includes(t)); // gets a number token when found
  const TERRAIN = [].concat(
    Array(4).fill('forest'), Array(4).fill('pasture'), Array(4).fill('fields'),
    Array(3).fill('hills'), Array(3).fill('mountains'), ['desert']);
  // number tokens in the standard spiral order (outer ring clockwise, then inward)
  const SPIRAL = [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11];
  const HARBORS = ['any', 'any', 'any', 'any', 'wood', 'brick', 'wool', 'grain', 'ore'];
  // the 5-6 player island: two more of every terrain and a second desert, ten more
  // number tokens (one each of 2-6 and 8-12) and two more harbors (3:1 and wool)
  const BIG = {
    terrain: TERRAIN.concat(['forest', 'forest', 'pasture', 'pasture', 'fields', 'fields', 'hills', 'hills', 'mountains', 'mountains', 'desert']),
    spiral: [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11, 2, 9, 5, 10, 4, 8, 3, 11, 6, 12],
    harbors: HARBORS.concat(['any', 'wool']),
    beginner: {
      terrain: ['forest', 'pasture', 'fields', 'hills', 'mountains', 'pasture', 'forest', 'fields', 'hills', 'pasture', 'fields', 'forest',
        'mountains', 'pasture', 'fields', 'forest',
        'hills', 'mountains', 'forest', 'pasture', 'fields', 'hills', 'mountains', 'forest', 'pasture', 'fields',
        'hills', 'desert', 'mountains', 'desert'],
      harbors: ['any', 'wool', 'any', 'ore', 'grain', 'any', 'brick', 'wool', 'wood', 'any', 'any'],
    },
  };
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
  function redsApart(tokens, g) {
    for (const h of g.hexes) {
      if (isRed(tokens[h.id]) && h.neighbors.some((n) => isRed(tokens[n]))) return false;
    }
    return true;
  }

  // Seafarers: what the fog hides. 14 hexes: 11 land (two of them gold) and 3 open sea,
  // and 11 number tokens for the land found
  const FOG = {
    terrain: ['forest', 'forest', 'pasture', 'pasture', 'fields', 'fields', 'hills', 'mountains', 'mountains', 'gold', 'gold', 'sea', 'sea', 'sea'],
    tokens: [3, 4, 5, 6, 8, 9, 10, 11, 4, 10, 5],
  };

  // Explorers: what the fog hides on each side of the home island, west and east alike, so that
  // nobody's shore is the poor one, and the number tokens (one for every numbered tile, and one
  // for each lair, which turns into a gold field)
  const pile = (o) => Object.entries(o).flatMap(([k, n]) => Array(n).fill(k));
  const VOYAGE_FOG = {
    voyage: {
      sides: [
        pile({ forest: 1, pasture: 2, fields: 1, hills: 1, mountains: 2, gold: 1, spice: 1, lair: 2, shoal: 2, sea: 5 }),
        pile({ forest: 2, pasture: 1, fields: 2, hills: 1, mountains: 1, gold: 1, spice: 2, lair: 1, shoal: 1, sea: 6 }),
      ],
      tokens: [2, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 12],
    },
    bigvoyage: {
      sides: [
        pile({ forest: 2, pasture: 2, fields: 1, hills: 2, mountains: 2, gold: 1, spice: 2, lair: 2, shoal: 2, sea: 8 }),
        pile({ forest: 1, pasture: 2, fields: 2, hills: 1, mountains: 2, gold: 2, spice: 2, lair: 2, shoal: 2, sea: 8 }),
      ],
      tokens: [2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 4, 10],
    },
  };

  // opts: { layout: 'random'|'beginner', tokens: 'random'|'spiral', size: 'base'|'big' or one of AT_SEA }
  function makeLayout(opts, r) {
    if (AT_SEA.includes(opts.size)) return seaLayout(opts, r);
    const big = opts.size === 'big';
    const g = graph(opts.size);
    const beginner = opts.layout === 'beginner';
    const plan = big ? BIG.beginner : BEGINNER;
    const terrain = beginner ? plan.terrain.slice() : shuffle(big ? BIG.terrain : TERRAIN, r);
    const harbors = beginner ? plan.harbors.slice() : shuffle(big ? BIG.harbors : HARBORS, r);
    const desert = terrain.indexOf('desert');
    const seq = big ? BIG.spiral : SPIRAL;
    let tokens;
    if (opts.tokens === 'random') {
      do {
        const pile = shuffle(seq, r);
        tokens = terrain.map((t) => (t === 'desert' ? 0 : pile.pop()));
      } while (!redsApart(tokens, g));
    } else {
      const lay = (from) => {
        let i = from;
        return terrain.map((t) => (t === 'desert' ? 0 : seq[i++ % seq.length]));
      };
      tokens = lay(0);
      // the big island has two deserts, which can bring a 6 and an 8 together: then
      // start the row of numbers a little further along until they stand apart
      for (let k = 1; big && !redsApart(tokens, g) && k < seq.length; k++) tokens = lay(k);
    }
    return { size: big ? 'big' : 'base', terrain, tokens, harbors, robber: desert };
  }

  // the base island in the middle, open sea round it, fog over the islets. What the fog
  // hides is shuffled into `hidden` (the rules keep it out of sight and turn a tile
  // over when a road or ship reaches it). The pirate starts off the board.
  function seaLayout(opts, r) {
    const g = GRAPHS[opts.size];
    const L = makeLayout(Object.assign({}, opts, { size: HOME[opts.size] }), r);
    const n = L.terrain.length;
    const terrain = g.hexes.map((h) => (h.id < n ? L.terrain[h.id] : g.fogAt[h.id] ? 'fog' : 'sea'));
    const tokens = g.hexes.map((h) => (h.id < n ? L.tokens[h.id] : 0));
    const hidden = VOYAGE_FOG[opts.size] ? voyageFog(g, VOYAGE_FOG[opts.size], r) : { terrain: shuffle(FOG.terrain, r), tokens: shuffle(FOG.tokens, r) };
    return { size: opts.size, terrain, tokens, harbors: L.harbors, robber: L.robber, pirate: null, hidden };
  }

  // Explorers deals its fog out at the start: hidden.at is hex -> what lies there
  function voyageFog(g, F, r) {
    const at = {};
    [(x) => x < 0, (x) => x > 0].forEach((side, i) => {
      const cells = g.hexes.filter((h) => g.fogAt[h.id] && side(h.x)), deck = shuffle(F.sides[i], r);
      cells.forEach((h, k) => { at[h.id] = deck[k] || 'sea'; });
    });
    return { at, tokens: shuffle(F.tokens, r) };
  }

  // ---- Traders & Barbarians extras ------------------------------------------------
  // They only touch the home island, whose corners, edges and tiles have the same ids
  // whether or not it is out at sea, so everything is worked out on the plain island.
  const FISH = { base: [4, 5, 6, 8, 9, 10], big: [3, 4, 5, 6, 8, 9, 10, 11], lake: [2, 3, 11, 12] };
  const homeGraph = (size) => GRAPHS[HOME[size] || (size === 'big' ? 'big' : 'base')];
  const shareCorner = (g, a, b) => g.edges[a].v.some((v) => g.edges[b].v.includes(v));
  const between = (g, a, b) => g.hexes[a].edges.find((e) => g.hexes[b].edges.includes(e));

  // every way a river of n tiles can run from tile `from` down to the coast. It never
  // turns back on itself, and it reaches the sea clear of the harbors.
  // A river is { hexes: [spring .. coast], edges: [each edge it crosses, the last one its mouth] }
  function riversFrom(g, terrain, from, n) {
    const out = [];
    const harbor = new Set(g.harborSpots.map((h) => h.edge));
    const dry = (h) => terrain[h] === 'desert' || terrain[h] === 'lake';
    const walk = (hexes, edges) => {
      const last = hexes[hexes.length - 1];
      if (hexes.length === n) {
        const came = edges[edges.length - 1];
        for (const e of g.hexes[last].edges) {
          if (g.edges[e].coastal && !harbor.has(e) && !shareCorner(g, e, came)) out.push({ hexes: hexes.slice(), edges: edges.concat([e]) });
        }
        return;
      }
      for (const h of g.hexes[last].neighbors) {
        if (dry(h) || hexes.includes(h)) continue;
        // no hairpins: it may only touch the tile it just left
        if (hexes.slice(0, -1).some((x) => g.hexes[x].neighbors.includes(h))) continue;
        walk(hexes.concat([h]), edges.concat([between(g, last, h)]));
      }
    };
    if (!dry(from)) walk([from], []);
    return out;
  }

  function layRivers(g, terrain, r) {
    const rivers = [];
    for (const n of g.size === 'big' ? [4, 4, 3] : [4, 3]) {
      const used = new Set(rivers.flatMap((x) => x.hexes));
      const beside = (h) => g.hexes[h].neighbors.some((x) => used.has(x));
      const all = shuffle(g.hexes.flatMap((h) => riversFrom(g, terrain, h.id, n)), r).filter((x) => !x.hexes.some((h) => used.has(h)));
      // best: springs in the mountains and stays clear of the other rivers
      const rank = (x) => (terrain[x.hexes[0]] === 'mountains' ? 0 : 1) + (x.hexes.some(beside) ? 2 : 0);
      if (all.length) rivers.push(all.reduce((a, b) => (rank(b) < rank(a) ? b : a)));
    }
    return rivers;
  }

  // fishing grounds: two coast edges in a row (three corners), between the harbors and
  // clear of the river mouths. { edges: [a, b], v: [corner, middle corner, corner], token }
  function layGrounds(g, rivers, r) {
    const shut = new Set(g.harborSpots.map((h) => h.edge).concat(rivers.map((x) => x.edges[x.edges.length - 1])));
    const n = g.coast.length;
    const start = g.coast.findIndex((e) => shut.has(e));
    const runs = [[]];
    for (let i = 1; i <= n; i++) {
      const e = g.coast[(start + i) % n];
      if (shut.has(e)) runs.push([]); else runs[runs.length - 1].push(e);
    }
    const tokens = shuffle(g.size === 'big' ? FISH.big : FISH.base, r);
    return shuffle(runs.filter((x) => x.length >= 2), r).slice(0, tokens.length).map((run, i) => {
      const k = r.int(run.length - 1);
      const [a, b] = [run[k], run[k + 1]];
      const mid = g.edges[a].v.find((v) => g.edges[b].v.includes(v));
      const far = (e) => g.edges[e].v.find((v) => v !== mid);
      return { edges: [a, b], v: [far(a), mid, far(b)], token: tokens[i] };
    });
  }

  // on: { fishermen, rivers, caravans }. Adds to the layout only what is switched on (and
  // only then uses the dice): board.rivers, board.grounds, a 'lake' tile in place of a
  // desert, and board.camp, the tile the caravans leave from.
  function addVariants(L, on, r) {
    const g = homeGraph(L.size);
    const desert = L.terrain.indexOf('desert');
    if (on.rivers) L.rivers = layRivers(g, L.terrain, r);
    if (on.fishermen) {
      L.grounds = layGrounds(g, L.rivers || [], r);
      L.terrain[desert] = 'lake';
    }
    if (on.caravans) L.camp = desert;
    return L;
  }
  // the home tiles on the coast (where raiders land)
  const COASTAL = {};
  function coastHexes(size) {
    const g = homeGraph(size);
    if (!COASTAL[g.size]) COASTAL[g.size] = g.hexes.filter((h) => h.edges.some((e) => g.edges[e].coastal)).map((h) => h.id);
    return COASTAL[g.size];
  }

  const BOARD = { rng, GRAPH, graph, homeGraph, RESOURCE_OF, isLand, isWater, numbered, FOG, VOYAGE_FOG, FISH, makeLayout, addVariants, coastHexes, shuffle };
  if (typeof module === 'object' && module.exports) module.exports = BOARD;
  else root.BOARD = BOARD;
})(this);
