// Westbound — works out the map of the United States: which hexes make up the country, which
// corner of the grid each city stands on, and the outlines painted under them. Prints
// web/games/westbound/js/usa.js. Run it again after changing SIZE, SHIFT or CITIES:
//
//   mkdir /tmp/geo && cd /tmp/geo && npm i us-atlas world-atlas topojson-client topojson-simplify d3-geo
//   NODE_PATH=/tmp/geo/node_modules node tools/westbound/map.js > web/games/westbound/js/usa.js
//
// The outlines are US Census Bureau and Natural Earth data (both public domain).
'use strict';
const topo = require('topojson-client'), simp = require('topojson-simplify');
const d3 = require('d3-geo');

const SIZE = 50.5;             // a hex's corner radius, in the atlas's pixels (the country is about 900 wide)
const SHIFT = [58, 62];      // where the first hex's middle is
const LAND = 0.42;           // how much of a hex has to be the United States

const CITIES = require('./cities.js');

const LAKES = [ // the Great Lakes, roughly
  [[-92.1, 46.7], [-90.4, 47.6], [-88.4, 48.6], [-86.4, 48.7], [-84.9, 47.9], [-84.6, 46.6], [-86.6, 46.5], [-88.2, 47], [-90.4, 46.7]],
  [[-87.8, 42], [-87.9, 43.2], [-87.4, 44.8], [-86.9, 45.7], [-85.2, 46], [-85.6, 45], [-86.4, 43.9], [-86.3, 42.8], [-86.8, 41.8]],
  [[-84.5, 45.8], [-83.4, 45.2], [-83.4, 44.2], [-82.5, 43.6], [-82.4, 43], [-81.7, 43.4], [-81.4, 45], [-80.2, 44.6], [-80.6, 45.9], [-82.5, 46.1]],
  [[-83.3, 41.8], [-82.6, 41.5], [-81.2, 41.8], [-79.1, 42.7], [-79, 42.9], [-80.4, 42.7], [-81.8, 42.4], [-83, 42.1]],
  [[-79.7, 43.3], [-78, 43.4], [-76.4, 43.5], [-76.2, 44], [-77.4, 43.95], [-79.2, 43.8]],
];

function main() {
  const albers = d3.geoAlbers().scale(1300).translate([487.5, 305]); // (the same as the atlas's own)
  const us = require('us-atlas/states-albers-10m.json');
  const away = new Set(['02', '15', '60', '66', '69', '72', '78']); // Alaska, Hawaii and the territories
  const states = us.objects.states.geometries.filter((g) => !away.has(g.id));
  const lower = topo.merge(us, states);
  const polys = lower.coordinates;
  const inside = (ring, x, y) => { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) on = !on; } return on; };
  const isUS = (x, y) => polys.some((p) => inside(p[0], x, y));

  // the grid: pointy-topped hexes in rows, every other row half a hex over
  const W = SIZE * Math.sqrt(3), H = SIZE * 1.5;
  const hexes = [];
  for (let r = 0; r < 9; r++) {
    for (let c = -1; c < 12; c++) {
      const x = SHIFT[0] + (c + (r % 2) / 2) * W, y = SHIFT[1] + r * H;
      let on = 0, n = 0;
      for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
        const dx = (i / 9) * SIZE, dy = (j / 9) * SIZE;
        if (Math.abs(dx) > W / 2 || Math.abs(dy) + Math.abs(dx) / Math.sqrt(3) > SIZE) continue;
        n++;
        if (isUS(x + dx, y + dy)) on++;
      }
      if (on / n >= LAND) hexes.push({ c, r, x, y, land: on / n });
    }
  }
  // the board's own units: a hex's corner radius is 1, and the middle of the map is 0, 0
  const xs = hexes.map((h) => h.x), ys = hexes.map((h) => h.y);
  const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const unit = ([x, y]) => [(x - mid[0]) / SIZE, (y - mid[1]) / SIZE].map((v) => Math.round(v * 1000) / 1000);

  // corners
  const verts = new Map();
  for (const h of hexes) for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k - Math.PI / 2, p = unit([h.x + Math.cos(a) * SIZE, h.y + Math.sin(a) * SIZE]);
    verts.set(p.map((v) => v.toFixed(1)).join(), p);
  }
  const list = [...verts.values()], taken = new Map(), sites = [];
  for (const [name, lon, lat, start, gold, nudge] of CITIES) {
    const p = albers([lon, lat]), q = unit([p[0] + (nudge ? nudge[0] : 0), p[1] + (nudge ? nudge[1] : 0)]);
    const best = list.slice().sort((a, b) => Math.hypot(a[0] - q[0], a[1] - q[1]) - Math.hypot(b[0] - q[0], b[1] - q[1]))[0];
    const key = best.join(), real = unit(p), off = Math.hypot(best[0] - real[0], best[1] - real[1]);
    if (taken.has(key)) console.error(`${name} and ${taken.get(key)} share a corner`);
    for (const s of sites) if (Math.hypot(s.at[0] - best[0], s.at[1] - best[1]) < 1.1) console.error(`${name} is next to ${s.name}`);
    if (off > 0.75) console.error(`${name} is ${off.toFixed(2)} from where it really is`);
    taken.set(key, name);
    sites.push({ name, at: best, start: !!start, gold: gold || 0 });
  }

  // outlines: thinned to what can be seen at this size
  const line = (ring, least = 1.2) => {
    const out = [ring[0]];
    for (const p of ring) if (Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > least) out.push(p);
    return out.map(unit).map((p) => p.map((v) => Math.round(v * 100) / 100));
  };
  const country = polys.map((p) => p[0]).filter((r) => r.length > 60).map((r) => line(r));
  const borders = topo.mesh(us, { type: 'GeometryCollection', geometries: states }, (a, b) => a !== b).coordinates.filter((l) => l.length > 3).map((l) => line(l, 2));
  const world = require('world-atlas/countries-50m.json');
  const near = world.objects.countries.geometries.filter((g) => ['Canada', 'Mexico', 'Cuba', 'Bahamas', 'Guatemala', 'Belize'].includes(g.properties.name)).flatMap((g) => {
    const f = topo.feature(world, g).geometry;
    return (f.type === 'Polygon' ? [f.coordinates] : f.coordinates).map((p) => p[0]);
  });
  const neighbors = near.map((r) => r.filter(([, lat]) => lat < 66).map((p) => albers(p))).filter((r) => r.length > 12).map((r) => line(r, 3)).filter((r) => r.length > 6 && r.some(([x, y]) => Math.abs(x) < 16 && Math.abs(y) < 12));
  const lakes = LAKES.map((r) => line(r.map((p) => albers(p)), 0));
  const j = JSON.stringify;
  process.stdout.write(`// Westbound — the map of the United States. Made by tools/westbound/map.js: change that and run
// it again rather than editing this. Units: a hex's corner radius is 1, x east, y south.
(function (root) {
  const USA = {
    // hexes: [column, row, x, y], northwest to southeast
    hexes: ${j(hexes.map((h) => [h.c, h.r, ...unit([h.x, h.y])]))},
    // cities: [name, x, y, may a game start here, gold for founding it]
    sites: [
${sites.map((s) => `      ${j([s.name, ...s.at, s.start ? 1 : 0, s.gold])},`).join('\n')}
    ],
    // painted under the hexes
    country: ${j(country)},
    borders: ${j(borders)},
    neighbors: ${j(neighbors)},
    lakes: ${j(lakes)},
  };
  if (typeof module === 'object' && module.exports) module.exports = USA;
  else root.USA = USA;
})(this);
`);
  console.error(`${hexes.length} hexes, ${list.length} corners, ${sites.length} cities (${sites.filter((s) => s.start).length} to start in)`);
}
main();
