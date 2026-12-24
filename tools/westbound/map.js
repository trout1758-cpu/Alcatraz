// Westbound — draws the map of the United States: the tiles and cities of the original board, and the
// coasts and state lines stretched to fit under them. Prints web/games/westbound/js/usa.js. Run it
// again after changing TILES, EDGE, TRACKS or cities.js:
//
//   mkdir /tmp/geo && cd /tmp/geo && npm i us-atlas world-atlas topojson-client topojson-simplify d3-geo
//   NODE_PATH=/tmp/geo/node_modules node tools/westbound/map.js > web/games/westbound/js/usa.js
//
// The layout was read off the picture of the board on page 1 of the official rulebook
// (docs/games/westbound.md links it). The outlines are US Census Bureau and Natural Earth data (both
// public domain).
'use strict';
const topo = require('topojson-client'), d3 = require('d3-geo');
const CITIES = require('./cities.js');

// The tiles stand on their points' sides (flat on top) in fourteen columns, west to east, each listed
// north to south: a letter for the land and its printed number, ? where one of the twelve number
// tokens starts, ! where one can move to later. The first number is how far down the column
// starts, in tiles.
const TILES = [
  [0, 'W! C! O! G5 C!'],
  [0.5, 'G4 H! D D D'],
  [0, 'O! O8 H! H8 D'],
  [0.5, 'W4 O3 O2 W! H9'],
  [0, 'G! W6 O! H5 O! O!'],
  [0.5, 'G11 C! C3 C10 C6'],
  [0, 'G? G6 G? G? G! C11'],
  [0.5, 'G3 G10 H6 G3 W? C5'],
  [1, 'G? C3 H? W8 W12'],
  [0.5, 'C? G4 G5 W? W4'],
  [1, 'C8 H? O6 W5'],
  [0.5, 'W? H5 O4 C? C12'],
  [0, 'W9 C3 C? G8'],
  [-0.5, 'W12 C2'],
];
const MORE = [[12, 5, 'C11']]; // Florida, past the gap
// land round the edges that belongs to no tile, painted on the map: [column, height, letter (M: marsh)]
const EDGE = [
  [-1, 0.5, 'W'], [-1, 1.5, 'W'], [-1, 2.5, 'C'], [1, -0.5, 'W'], [3, -0.5, 'G'], [5, -0.5, 'G'], [7, -0.5, 'W'], [8, 0, 'W'],
  [9, -0.5, 'W'], [10, 0, 'W'], [12, -1, 'W'], [13, -1.5, 'W'], [2, 5, 'D'], [3, 5.5, 'H'], [5, 5.5, 'D'], [6, 6, 'C'], [7, 6.5, 'C'],
  [9, 5.5, 'M'], [10, 5, 'M'], [12, 4, 'C'], [13, 1.5, 'C'], [13, 2.5, 'M'], [13, 3.5, 'M'], [13, 5.5, 'M'],
];
// the sides of tiles marked with a train track, by the two tiles they lie between: [column, height] twice
const TRACKS = [
  [0, 0, 0, 1], [0, 1, 0, 2], [0, 3, 0, 4], [1, 1.5, 1, 2.5], [2, 4, 2, 5],
  [3, -0.5, 3, 0.5], [3, 0.5, 3, 1.5], [3, 1.5, 3, 2.5], [3, 2.5, 3, 3.5], [3, 3.5, 4, 4], [4, 4, 4, 5],
  [5, -0.5, 5, 0.5], [5, 1.5, 5, 2.5], [5, 2.5, 5, 3.5], [5, 4.5, 6, 5],
  [6, 1, 6, 2], [6, 2, 6, 3], [6, 3, 6, 4], [6, 1, 7, 0.5], [7, 3.5, 7, 4.5], [7, 4.5, 7, 5.5],
];
const LAND = { W: 'forest', O: 'mountains', H: 'hills', G: 'fields', C: 'pasture', D: 'desert', M: 'marsh' };

const LAKES = [ // the Great Lakes, roughly
  [[-92.1, 46.7], [-90.4, 47.6], [-88.4, 48.6], [-86.4, 48.7], [-84.9, 47.9], [-84.6, 46.6], [-86.6, 46.5], [-88.2, 47], [-90.4, 46.7]],
  [[-87.8, 42], [-87.9, 43.2], [-87.4, 44.8], [-86.9, 45.7], [-85.2, 46], [-85.6, 45], [-86.4, 43.9], [-86.3, 42.8], [-86.8, 41.8]],
  [[-84.5, 45.8], [-83.4, 45.2], [-83.4, 44.2], [-82.5, 43.6], [-82.4, 43], [-81.7, 43.4], [-81.4, 45], [-80.2, 44.6], [-80.6, 45.9], [-82.5, 46.1]],
  [[-83.3, 41.8], [-82.6, 41.5], [-81.2, 41.8], [-79.1, 42.7], [-79, 42.9], [-80.4, 42.7], [-81.8, 42.4], [-83, 42.1]],
  [[-79.7, 43.3], [-78, 43.4], [-76.4, 43.5], [-76.2, 44], [-77.4, 43.95], [-79.2, 43.8]],
];


// the board's own units: a tile's corner radius is 1, and the middle of the map is 0, 0
const round = (v, k = 1000) => Math.round(v * k) / k;
const unit = (c, h) => [round((c - 6.5) * 1.5), round((h - 2.5) * Math.sqrt(3))];

// The board bends the country to its tiles. The bend is worked out from the cities: a smooth curve
// (second degree) from where they really are to where the board has them, by least squares.
function bend(pairs) {
  const terms = ([x, y]) => [1, x, y, x * x, x * y, y * y];
  const solve = (to) => {
    const n = 6, m = Array.from({ length: n }, () => Array(n + 1).fill(0));
    for (const [from, at] of pairs) { const t = terms(from); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) m[i][j] += t[i] * t[j]; m[i][n] += t[i] * at[to]; } }
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r;
      [m[i], m[p]] = [m[p], m[i]];
      for (let r = 0; r < n; r++) if (r !== i) { const f = m[r][i] / m[i][i]; for (let k = i; k <= n; k++) m[r][k] -= f * m[i][k]; }
    }
    return m.map((row, i) => row[n] / row[i]);
  };
  const kx = solve(0), ky = solve(1);
  return (p) => { const t = terms(p); return [kx, ky].map((k) => k.reduce((sum, v, i) => sum + v * t[i], 0)); };
}

function main() {
  const flat = d3.geoAlbers().scale(1300).translate([487.5, 305]); // (the same as the atlas's own)
  const small = ([x, y]) => [(x - 487.5) / 450, (y - 305) / 300];
  const us = require('us-atlas/states-albers-10m.json');
  const away = new Set(['02', '15', '60', '66', '69', '72', '78']); // Alaska, Hawaii and the territories
  const states = us.objects.states.geometries.filter((g) => !away.has(g.id));
  const polys = topo.merge(us, states).coordinates;

  const hexes = [];
  const add = (c, h, code) => hexes.push({ c, h, kind: LAND[code[0]], sign: code.slice(1) });
  TILES.forEach(([top, list], c) => list.split(' ').forEach((code, i) => add(c, top + i, code)));
  for (const x of MORE) add(...x);

  const sites = CITIES.map(([name, lon, lat, c, h, start, gold]) => ({ name, from: small(flat([lon, lat])), at: unit(c, h), start, gold }));
  const fit = bend(sites.map((s) => [s.from, s.at]));
  for (const s of sites) { const p = fit(s.from), off = Math.hypot(p[0] - s.at[0], p[1] - s.at[1]); if (off > 0.9) console.error(`${s.name} is ${off.toFixed(2)} from where the bend puts it`); }

  // outlines: thinned to what can be seen at this size
  const line = (ring, least = 0.024) => {
    const out = [];
    for (const p of ring.map((q) => fit(small(q)))) if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > least) out.push(p);
    return out.map((p) => p.map((v) => round(v, 100)));
  };
  const country = polys.map((p) => p[0]).filter((r) => r.length > 60).map((r) => line(r));
  const borders = topo.mesh(us, { type: 'GeometryCollection', geometries: states }, (a, b) => a !== b).coordinates.filter((l) => l.length > 3).map((l) => line(l, 0.04));
  const world = require('world-atlas/countries-50m.json');
  const near = world.objects.countries.geometries.filter((g) => ['Canada', 'Mexico', 'Cuba', 'Bahamas', 'Guatemala', 'Belize'].includes(g.properties.name)).flatMap((g) => {
    const f = topo.feature(world, g).geometry;
    return (f.type === 'Polygon' ? [f.coordinates] : f.coordinates).map((p) => p[0]);
  });
  const neighbors = near.map((r) => r.filter(([, lat]) => lat < 58).map((p) => flat(p))).filter((r) => r.length > 12).map((r) => line(r, 0.06)).filter((r) => r.length > 6 && r.some(([x, y]) => Math.abs(x) < 16 && Math.abs(y) < 12));
  const lakes = LAKES.map((r) => line(r.map((p) => flat(p)), 0));
  const j = JSON.stringify;
  process.stdout.write(`// Westbound — the map of the United States. Made by tools/westbound/map.js: change that and run
// it again rather than editing this. Units: a tile's corner radius is 1, x east, y south.
(function (root) {
  const USA = {
    // hexes: [x, y, land, sign]. The sign is a printed number, '?' (a number token starts here), '!' (one
    // can move here) or nothing. West to east, and north to south in each column
    hexes: [
${hexes.map((h) => `      ${j([...unit(h.c, h.h), h.kind, +h.sign || h.sign])},`).join('\n')}
    ],
    // cities: [name, x, y, may a game start here, gold for founding it]
    sites: [
${sites.map((s) => `      ${j([s.name, ...s.at, s.start, s.gold])},`).join('\n')}
    ],
    // the middles of the tile sides marked with a train track
    tracks: ${j(TRACKS.map(([a, b, c, d]) => { const p = unit(a, b), q = unit(c, d); return [round((p[0] + q[0]) / 2), round((p[1] + q[1]) / 2)]; }))},
    // painted under the tiles: land at the edges with no tile of its own [x, y, land], then outlines
    edge: ${j(EDGE.map(([c, h, k]) => [...unit(c, h), LAND[k]]))},
    country: ${j(country)},
    borders: ${j(borders)},
    neighbors: ${j(neighbors)},
    lakes: ${j(lakes)},
  };
  if (typeof module === 'object' && module.exports) module.exports = USA;
  else root.USA = USA;
})(this);
`);
  console.error(`${hexes.length} tiles, ${sites.length} cities (${sites.filter((s) => s.start).length} to start in)`);
}
main();
