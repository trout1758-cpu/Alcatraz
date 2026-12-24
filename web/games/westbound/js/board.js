// Westbound — the board: the hexes of the United States (usa.js, laid out like the original
// board) with what each one grows, the corners and edges between them, and which corners are cities. No browser code here.
//   rng(seed), shuffle(xs, r)   seeded random numbers whose place can be saved
//   GRAPH    { hexes, vertices, edges, reach }: ids are places in these lists
//   KINDS    hex id -> forest, mountains, hills, fields, pasture or desert
//   SITES    vertex id -> { name, start, gold }: where a city stands, or may be founded
//   layout(r, first)   the numbers for a new game: { tokens, outlaw }
//   FIRST    the rulebook's suggested start: where the numbers and each player's pieces go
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
    const hexes = USA.hexes.map(([x, y], id) => ({ id, x, y, vertices: [], edges: [], neighbors: [] }));
    const vertices = [], edges = [], vKey = new Map(), eKey = new Map();
    const key = (x, y) => `${Math.round(x * 20)},${Math.round(y * 20)}`;
    for (const h of hexes) {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 180) * (60 * i); // flat on top: the right corner first, then clockwise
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
  const KINDS = USA.hexes.map(([, , land]) => land);
  const RESOURCE_OF = { forest: 'wood', pasture: 'cattle', fields: 'grain', hills: 'coal', mountains: 'ore', desert: null };

  const SITES = {};
  for (const [name, x, y, start, gold] of USA.sites) SITES[GRAPH.at(x, y)] = { name, start: !!start, gold };

  // Numbers: most are printed on the land, and twelve tokens (four each of 9, 10 and 11) are dealt at
  // random onto the LOOSE hexes. As cities are founded beside the WEST's unnumbered hexes, the tokens
  // move out there one by one, the easternmost first, and the land they leave stops paying.
  const sign = (x) => USA.hexes.flatMap(([, , , s], h) => (s === x ? [h] : []));
  const LOOSE = sign('?'), WEST = sign('!');
  const DEALT = [9, 9, 9, 9, 10, 10, 10, 10, 11, 11, 11, 11];
  // edges marked with a train track: whoever lays a rail on one lays the next beside it for free
  const TRACKS = USA.tracks.map(([x, y]) => GRAPH.edges.find((e) => Math.hypot(e.x - x, e.y - y) < 0.1)).map((e) => e && e.id);
  const OUTLAW = GRAPH.hexes.filter((h) => KINDS[h.id] === 'desert').sort((a, b) => b.x - a.x)[0].id; // where the outlaw starts: Arizona

  // The rulebook's suggested start for the first few games: each set is three cities, a rail and a train
  // at the last of them (the rail runs toward another corner), and a hand. deal is where the tokens go, in
  // LOOSE's order.
  const FIRST = {
    deal: [9, 10, 11, 11, 9, 10, 9, 10, 11, 10, 11, 9],
    sets: [
      { cities: ['Chicago', 'Atlanta', 'Indianapolis'], rail: 'west', hand: { coal: 1, grain: 2 } },
      { cities: ['St. Louis', 'Little Rock', 'Lexington'], rail: 'west', hand: { cattle: 1, coal: 1, grain: 1 } },
      { cities: ['Raleigh', 'Shreveport', 'Nashville'], rail: 'west', hand: { cattle: 1, grain: 1, ore: 1 } },
      { cities: ['Minneapolis', 'Columbus', 'Jackson'], rail: 'east', hand: { grain: 3 } },
    ].map((x) => {
      const cities = x.cities.map((n) => Number(Object.keys(SITES).find((v) => SITES[v].name === n))), at = GRAPH.vertices[cities[2]];
      const way = (e) => (GRAPH.edges[e].x - at.x) * (x.rail === 'west' ? -1 : 1);
      return { cities, rail: at.edges.slice().sort((a, b) => way(b) - way(a))[0], hand: x.hand };
    }),
  };

  // first: the suggested start's numbers instead of random ones
  function layout(r, first) {
    const deal = first ? FIRST.deal : shuffle(DEALT, r);
    const tokens = USA.hexes.map(([, , , s], h) => (s > 0 ? s : LOOSE.includes(h) ? deal[LOOSE.indexOf(h)] : null));
    return { tokens, outlaw: OUTLAW };
  }
  // easternmost first, and of those the northernmost
  const LEAVING = LOOSE.slice().sort((a, b) => GRAPH.hexes[b].x - GRAPH.hexes[a].x || GRAPH.hexes[a].y - GRAPH.hexes[b].y);
  const nextToken = (tokens) => { const h = LEAVING.find((x) => tokens[x]); return h === undefined ? null : h; };

  const BOARD = { rng, shuffle, GRAPH, KINDS, SITES, RESOURCE_OF, LOOSE, WEST, TRACKS, FIRST, layout, nextToken };
  if (typeof module === 'object' && module.exports) module.exports = BOARD;
  else root.BOARD = BOARD;
})(this);
