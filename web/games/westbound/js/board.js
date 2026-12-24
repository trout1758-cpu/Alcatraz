// Westbound — the board: the hexes of the United States (usa.js) with what each one grows, the
// corners and edges between them, and which corners are cities. No browser code here.
//   rng(seed), shuffle(xs, r)   seeded random numbers whose place can be saved
//   GRAPH    { hexes, vertices, edges, reach }: ids are places in these lists
//   KINDS    hex id -> forest, mountains, hills, fields, pasture or desert
//   SITES    vertex id -> { name, start, gold }: where a city stands, or may be founded
//   layout(r)   the numbers for a new game: { tokens, outlaw }
//   nextToken(tokens)   the hex whose number moves west next
(function (root) {
  'use strict';
  const USA = root.USA || (typeof require === 'function' ? require('./usa.js') : null);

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
  function shuffle(xs, r) {
    const out = xs.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = r.int(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  // ---- the shape -------------------------------------------------------------------
  const GRAPH = (() => {
    const hexes = USA.hexes.map(([c, r, x, y], id) => ({ id, c, r, x, y, vertices: [], edges: [], neighbors: [] }));
    const vertices = [], edges = [], vKey = new Map(), eKey = new Map();
    const key = (x, y) => `${Math.round(x * 20)},${Math.round(y * 20)}`;
    for (const h of hexes) {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 180) * (60 * i - 90); // top corner first, then clockwise
        const x = h.x + Math.cos(a), y = h.y + Math.sin(a), k = key(x, y);
        if (!vKey.has(k)) { vKey.set(k, vertices.length); vertices.push({ id: vertices.length, x, y, hexes: [], adj: [], edges: [] }); }
        const id = vKey.get(k);
        vertices[id].hexes.push(h.id);
        h.vertices.push(id);
      }
      for (let i = 0; i < 6; i++) {
        const a = h.vertices[i], b = h.vertices[(i + 1) % 6], k = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (!eKey.has(k)) {
          const id = edges.length;
          eKey.set(k, id);
          edges.push({ id, v: [a, b], x: (vertices[a].x + vertices[b].x) / 2, y: (vertices[a].y + vertices[b].y) / 2, hexes: [] });
          vertices[a].adj.push(b); vertices[a].edges.push(id);
          vertices[b].adj.push(a); vertices[b].edges.push(id);
        }
        const e = eKey.get(k);
        edges[e].hexes.push(h.id);
        h.edges.push(e);
      }
    }
    for (const e of edges) if (e.hexes.length === 2) { hexes[e.hexes[0]].neighbors.push(e.hexes[1]); hexes[e.hexes[1]].neighbors.push(e.hexes[0]); }
    const reach = { x: Math.max(...vertices.map((v) => Math.abs(v.x))), y: Math.max(...vertices.map((v) => Math.abs(v.y))) };
    return { hexes, vertices, edges, reach, at: (x, y) => vertices.reduce((m, v) => (Math.hypot(v.x - x, v.y - y) < Math.hypot(m.x - x, m.y - y) ? v : m)).id };
  })();

  // ---- the country ------------------------------------------------------------------
  const LAND = {
    forest: [0, 3, 10, 11, 18, 35, 37, 43, 45],       // the Northwest, New England, Michigan, the Piney Woods
    mountains: [1, 4, 9, 13, 23, 29, 31, 36, 39],     // ore: the Rockies, the Iron Range, the Appalachians, copper country
    hills: [5, 14, 19, 20, 24, 27, 28, 34, 40],       // coal: Pennsylvania to Kentucky, Illinois, Wyoming, Oklahoma
    fields: [2, 7, 8, 16, 17, 21, 25, 38, 44, 48],    // grain: the plains, the corn belt, the Central Valley
    pasture: [6, 15, 26, 32, 33, 41, 42, 46, 47, 49], // cattle: Nebraska to Texas, and Florida
    desert: [12, 22, 30],
  };
  const KINDS = [];
  for (const [k, ids] of Object.entries(LAND)) for (const h of ids) KINDS[h] = k;
  const RESOURCE_OF = { forest: 'wood', pasture: 'cattle', fields: 'grain', hills: 'coal', mountains: 'ore', desert: null };

  const SITES = {};
  for (const [name, x, y, start, gold] of USA.sites) SITES[GRAPH.at(x, y)] = { name, start: !!start, gold };

  // Numbers, as in the board game: some are printed on the land, and twelve tokens (four each of 9,
  // 10 and 11) are dealt at random onto the LOOSE hexes. As cities are founded beside the far
  // western hexes, the tokens move out there one by one, the easternmost first, and the land they
  // leave stops paying.
  const FIXED = { 2: 3, 6: 8, 7: 3, 9: 6, 10: 4, 14: 5, 15: 4, 16: 6, 18: 5, 20: 8, 24: 6, 25: 5, 27: 2, 28: 4, 29: 5, 32: 3, 34: 5, 36: 8, 41: 12, 43: 8, 44: 4, 46: 6, 47: 3 };
  const LOOSE = [8, 17, 19, 26, 33, 35, 37, 38, 42, 45, 48, 49];
  const WEST = [0, 1, 3, 4, 5, 11, 13, 21, 23, 31, 39, 40];
  const DEALT = [9, 9, 9, 9, 10, 10, 10, 10, 11, 11, 11, 11];
  // edges marked with a train track: whoever lays a rail on one lays the next beside it for free
  const TRACKS = [3, 8, 26, 34, 57, 60, 93, 100, 121, 127, 129, 152];

  function layout(r) {
    const deal = shuffle(DEALT, r);
    const tokens = KINDS.map((_, h) => FIXED[h] || (LOOSE.includes(h) ? deal[LOOSE.indexOf(h)] : null));
    return { tokens, outlaw: LAND.desert[1] };
  }
  // easternmost first, and of those the northernmost
  const LEAVING = LOOSE.slice().sort((a, b) => GRAPH.hexes[b].x - GRAPH.hexes[a].x || GRAPH.hexes[a].y - GRAPH.hexes[b].y);
  const nextToken = (tokens) => { const h = LEAVING.find((x) => tokens[x]); return h === undefined ? null : h; };

  const BOARD = { rng, shuffle, GRAPH, KINDS, SITES, RESOURCE_OF, LOOSE, WEST, TRACKS, layout, nextToken };
  if (typeof module === 'object' && module.exports) module.exports = BOARD;
  else root.BOARD = BOARD;
})(this);
