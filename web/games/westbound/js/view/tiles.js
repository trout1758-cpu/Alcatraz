// Westbound — what grows on the tiles: the painted ground, and the Blender-made scenery stood on
// it (the models are the same ones Settlers uses; the hills are coal country here, and cattle
// graze the ranges). map.js lays the tiles out.
import * as THREE from '../vendor/three.module.min.js';
import { sprout, single } from './models.js';
import { dune, OASIS, paintSand } from './dunes.js';
import { rand, mesh, inTile, spot } from './kit.js';

export const TILE_H = 0.22;   // how tall a tile stands
export const R = 0.985;       // the cream frame's radius (frames meet their neighbours)
export const SLAB = 0.86;     // the terrain slab inside the frame
export const FRAME_H = 0.17;  // the frame stands a little lower than the slab; pieces stand on it
export const PIECE_Y = FRAME_H - 0.05;

export const TERRAIN = {
  forest: { top: '#3f7d3a', side: '#5b4630' },
  pasture: { top: '#8fcf5e', side: '#5b4630' },
  fields: { top: '#e3c14d', side: '#6a5232' },
  hills: { top: '#77704a', side: '#4c4234' },
  mountains: { top: '#8d939b', side: '#545a62' },
  desert: { top: '#e6a75a', side: '#b77a3e' },
};
// painted ground for each terrain: a base colour with soft blotches and, for sand, swirling
// dune streaks. Drawn once per terrain and shared.
const PAINT = {
  forest: { base: '#5f8a34', spots: ['#6f9a3c', '#4c7a2c', '#87983f', '#557f30'], n: 90, size: 512, leaves: true },
  pasture: { base: '#7eae48', spots: ['#8cbb52', '#6f9f3e', '#9cc25e', '#86a848'], n: 90, size: 512, grass: true },
  fields: { base: '#a5793a', spots: ['#b28745', '#946a30', '#8f7a3a'], n: 70, size: 512, straw: true },
  hills: { base: '#7a7448', spots: ['#878250', '#6a6540', '#5a5238', '#8b7c4c'], n: 80, size: 512, coal: true },
  mountains: { base: '#7c7f80', spots: ['#8e9293', '#6c7072', '#84827c'], n: 70, size: 512, stones: true },
  desert: { base: '#eca452', spots: [], n: 0, size: 512, dunes: true },
};
function groundTexture(kind, version) {
  const P = PAINT[kind];
  const c = document.createElement('canvas');
  c.width = c.height = P.size || 256;
  const x = c.getContext('2d');
  x.scale(c.width / 256, c.width / 256);
  x.fillStyle = P.base;
  x.fillRect(0, 0, 256, 256);
  const rnd = rand(kind.length * 31 + 7);
  for (let i = 0; i < P.n; i++) {
    x.globalAlpha = 0.25 + rnd() * 0.35;
    x.fillStyle = P.spots[i % P.spots.length];
    x.beginPath();
    x.ellipse(rnd() * 256, rnd() * 256, 6 + rnd() * 22, 4 + rnd() * 14, rnd() * 3, 0, Math.PI * 2);
    x.fill();
  }
  if (P.leaves) {
    // bare earth showing through here and there, then low plants: little fans of brushed leaves
    for (let i = 0; i < 9; i++) {
      const px = rnd() * 256, py = rnd() * 256;
      x.fillStyle = '#7d5f36';
      for (let k = 0; k < 7; k++) {
        x.globalAlpha = 0.13;
        x.beginPath(); x.ellipse(px + (rnd() - 0.5) * 16, py + (rnd() - 0.5) * 12, 6 + rnd() * 9, 4 + rnd() * 6, rnd() * 3, 0, Math.PI * 2); x.fill();
      }
    }
    for (let i = 0; i < 520; i++) {
      const px = rnd() * 256, py = rnd() * 256, n = 5 + ((rnd() * 4) | 0), len = 3 + rnd() * 3.5, turn = rnd() * 6;
      x.globalAlpha = 0.3 + rnd() * 0.4;
      x.fillStyle = ['#7fa63f', '#93b34a', '#3f6d28', '#4b7a2e', '#a3b455'][(rnd() * 5) | 0];
      for (let k = 0; k < n; k++) {
        const a = turn + (k / n) * Math.PI * 2;
        x.beginPath(); x.ellipse(px + Math.cos(a) * len * 0.6, py + Math.sin(a) * len * 0.6, len * 0.55, len * 0.17, a, 0, Math.PI * 2); x.fill();
      }
    }
  }
  if (P.coal) {
    // worn ground over the coal: fine cracks, black slack trodden in, and thin dry grass
    for (let i = 0; i < 150; i++) {
      let px = rnd() * 256, py = rnd() * 256, a = rnd() * 6;
      x.globalAlpha = 0.25 + rnd() * 0.25; x.strokeStyle = '#3b3527'; x.lineWidth = 0.5 + rnd() * 0.6;
      x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 5; k++) { a += (rnd() - 0.5) * 1.6; px += Math.cos(a) * 5; py += Math.sin(a) * 5; x.lineTo(px, py); }
      x.stroke();
    }
    for (let i = 0; i < 260; i++) {
      const px = rnd() * 256, py = rnd() * 256, r = 0.6 + rnd() * 1.6;
      x.globalAlpha = 0.5; x.fillStyle = '#2a2622';
      x.beginPath(); x.ellipse(px + 0.3, py + 0.5, r * 1.1, r * 0.8, 0, 0, Math.PI * 2); x.fill();
      x.globalAlpha = 0.8; x.fillStyle = i % 3 ? '#4a4540' : '#8d8a7a';
      x.beginPath(); x.ellipse(px, py, r, r * 0.7, 0, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 130; i++) {
      const px = rnd() * 256, py = rnd() * 256;
      x.globalAlpha = 0.6; x.strokeStyle = i % 2 ? '#a89a48' : '#8a8a3c'; x.lineWidth = 0.7;
      for (let k = 0; k < 6; k++) { const a = rnd() * 6.28; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 3.4, py + Math.sin(a) * 3.4); x.stroke(); }
    }
  }
  if (P.grass) {
    // short brushed blades, light over dark
    for (let i = 0; i < 5200; i++) {
      const px = rnd() * 256, py = rnd() * 256, a = -1.57 + (rnd() - 0.5) * 1.6, l = 1.5 + rnd() * 3;
      x.globalAlpha = 0.25 + rnd() * 0.4;
      x.strokeStyle = ['#55812f', '#648f38', '#a3c964', '#b9d87a', '#8fb450'][(rnd() * 5) | 0];
      x.lineWidth = 0.4 + rnd() * 0.6;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
  }
  if (P.straw) {
    // tilled soil strewn with straw
    for (let i = 0; i < 1500; i++) {
      const px = rnd() * 256, py = rnd() * 256, a = rnd() * 6.28, l = 1.5 + rnd() * 3.5;
      x.globalAlpha = 0.35 + rnd() * 0.45;
      x.strokeStyle = ['#8a6428', '#e8cd78', '#f2dc94', '#7d8a38', '#d8b554'][(rnd() * 5) | 0];
      x.lineWidth = 0.5 + rnd() * 0.5;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
  }
  if (P.stones) {
    // bare stony ground: a little moss in the hollows, then broken flat stones lying close
    // together, each with a lit top edge
    for (let i = 0; i < 7; i++) {
      const px = rnd() * 256, py = rnd() * 256;
      for (let k = 0; k < 8; k++) {
        x.globalAlpha = 0.16;
        x.fillStyle = k % 2 ? '#6b8a42' : '#5a7838';
        x.beginPath(); x.ellipse(px + (rnd() - 0.5) * 26, py + (rnd() - 0.5) * 20, 5 + rnd() * 10, 4 + rnd() * 7, rnd() * 3, 0, Math.PI * 2); x.fill();
      }
    }
    for (let i = 0; i < 900; i++) {
      const px = rnd() * 256, py = rnd() * 256, r = (1 - i / 900) ** 2 * 9 * rnd() + 1.3 + rnd() * 2.2, n = 5 + ((rnd() * 3) | 0), turn = rnd() * 6;
      const pts = Array.from({ length: n }, (_, k) => { const a = turn + (k / n) * Math.PI * 2, q = r * (0.75 + rnd() * 0.4); return [Math.cos(a) * q, Math.sin(a) * q * 0.8]; });
      const slab = (dx, dy, k, fill, alpha) => {
        x.globalAlpha = alpha; x.fillStyle = fill;
        x.beginPath(); for (const [a, b] of pts) x.lineTo(px + dx + a * k, py + dy + b * k); x.closePath(); x.fill();
      };
      slab(0.4, 0.5, 1.05, '#555a5d', 0.45);
      slab(0, 0, 1, '#a3a5a2', 0.6);
      slab(0.3, 0.35, 0.86, ['#8f9596', '#9b9d98', '#868c90'][(rnd() * 3) | 0], 0.9);
    }
  }
  if (P.dunes) paintSand(x, P.size, SLAB, version);
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// (kinds whose land has a shape of its own are painted once for each version of it)
const groundMats = new Map();
export function groundMat(kind, version = 0) {
  const key = SHAPED.includes(kind) ? `${kind}${version}` : kind;
  if (!groundMats.has(key)) groundMats.set(key, new THREE.MeshStandardMaterial({ map: groundTexture(kind, version), roughness: 0.95 }));
  return groundMats.get(key);
}
const SHAPED = ['desert'];


const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

// still water: a glossy sheet of drifting glints over the painted lake bed
const glintTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d'), rnd = rand(29);
  x.fillStyle = 'rgba(120,205,225,0.10)';
  x.fillRect(0, 0, 256, 256);
  x.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const px = rnd() * 256, py = rnd() * 256, l = 10 + rnd() * 26, h = 1.5 + rnd() * 3;
    x.strokeStyle = `rgba(235,252,255,${0.25 + rnd() * 0.4})`; x.lineWidth = 0.8 + rnd() * 1.4;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + l / 2, py + oy - h, px + ox + l, py + oy); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
})();
const STILL = new THREE.MeshStandardMaterial({ map: glintTex, transparent: true, roughness: 0.12, metalness: 0.05, depthWrite: false });
// a sheet of it with the outline r(angle), its glints all the same size
function sheet(r, n = 72) {
  const pos = [0, 0, 0], uv = [0, 0], idx = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.cos(a) * r(a), z = Math.sin(a) * r(a);
    pos.push(x, 0, z); uv.push(x * 1.6, z * 1.6);
    idx.push(0, ((i + 1) % n) + 1, i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// each version's water, shaped when a board first needs it
const waters = new Map();
const water = (key, make) => waters.get(key) || waters.set(key, make()).get(key);

// a windmill's sails sit on its axle, HUB in fields.py
function hang(sails) {
  const { position: p, rotation: r } = sails.userData.mill;
  sails.position.set(p.x + Math.sin(r.y) * 0.062, p.y + 0.262, p.z + Math.cos(r.y) * 0.062);
  sails.rotation.y = r.y;
}

// version: which of a kind's four looks this tile has (0 to 3)
const MOSSY = new THREE.Color('#b9cf8f');
export function scenery(kind, rnd, top, movers, smoke, version) {
  const g = new THREE.Group();
  const add = (o, x, z, y = 0) => { o.position.set(x, top + y, z); g.add(o); return o; };
  // a Blender-made model (models.js), turned any which way
  const set = (name, x, z, size, tint) => {
    const o = add(sprout(name, tint), x, z, -0.002);
    o.scale.setScalar(size);
    o.rotation.y = rnd() * 6.28;
    return o;
  };
  if (kind === 'forest') {
    // dense mixed woods, in Blender-made models: layered pines and round leafy trees, with
    // logs, ferns, bushes and mushrooms on the forest floor
    const pines = ['#ffffff', '#cfeef2', '#a8d4f0', '#eaf0b8'].map((c) => new THREE.Color(c));
    const leafs = ['#ffffff', '#e4e88a', '#a5e0a8', '#fff0a8'].map((c) => new THREE.Color(c));
    // the woods as they come; mostly pines among mossy rocks; mostly leafy trees, thick with
    // ferns; and a wood that is being felled
    const W = [
      { logs: 2, trees: 30, pines: 0.6, low: [['bush', 6], ['fern', 16], ['mushrooms', 3]] },
      { logs: 1, trees: 31, pines: 0.93, rocks: true, low: [['bush', 2], ['fern', 20], ['mushrooms', 4]] },
      { logs: 2, trees: 27, pines: 0.12, low: [['bush', 10], ['fern', 22], ['mushrooms', 6], ['daisies', 6]] },
      { logs: 0, trees: 24, pines: 0.6, felled: true, low: [['bush', 5], ['fern', 14], ['mushrooms', 3]] },
    ][version];
    // logs first, then each tree in the roomiest of a few spots, clear of the token and the edge
    const taken = [];
    const room = (r, minR, edge) => {
      let best = null, most = -Infinity;
      for (let k = 0; k < 14; k++) {
        const a = rnd() * Math.PI * 2, d = minR + rnd() * (0.8 - minR);
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (inTile(x, z) > edge) continue;
        const free = Math.min(1, ...taken.map((t) => Math.hypot(t.x - x, t.z - z) - t.r - r));
        if (free > most) { most = free; best = { x, z, r }; }
      }
      if (best) taken.push(best);
      return best;
    };
    if (W.felled) {
      const a = rnd() * 6.28, put = (name, b, r, size, wide) => { const x = Math.cos(b) * r, z = Math.sin(b) * r; taken.push({ x, z, r: wide }); return set(name, x, z, size); };
      put('logPile', a, 0.535, 1, 0.15).rotation.y = -a - Math.PI / 2 + (rnd() - 0.5) * 0.4;
      for (const [d, r] of [[-0.42, 0.62], [-0.52, 0.45], [0.46, 0.6], [0.62, 0.44], [0.8, 0.6], [2.9, 0.55]]) put('stump', a + d, r, 0.85 + rnd() * 0.4, 0.05);
    }
    if (W.rocks) for (const [name, size, r] of [['cragLow', 1, 0.09], ['cragLow', 0.8, 0.08], ['boulder', 0.9, 0.06], ['boulder', 0.7, 0.05], ['boulder', 0.6, 0.05]]) { const p = room(r, 0.44, 0.62); if (p) set(name, p.x, p.z, size * (0.9 + rnd() * 0.3), MOSSY); }
    for (let i = 0; i < W.logs; i++) { const p = room(0.13, 0.46, 0.56); if (p) set('log', p.x, p.z, 0.85 + rnd() * 0.25).rotation.y = -Math.atan2(p.z, p.x) - Math.PI / 2 + (rnd() - 0.5) * 0.9; } // lying round the token, not into it
    for (let i = 0; i < W.trees; i++) {
      const p = room(0.07, 0.42, 0.665);
      if (!p) continue;
      const k = rnd(), size = 0.68 + rnd() * 0.37;
      if (k < W.pines) set(k < W.pines * 0.6 ? 'pineTall' : 'pineWide', p.x, p.z, size, pines[(rnd() * 4) | 0]);
      else set(k < W.pines + (1 - W.pines) * 0.65 ? 'leafyRound' : 'leafyTwin', p.x, p.z, size * 0.92, leafs[(rnd() * 4) | 0]);
    }
    for (const [name, n] of W.low) {
      const [r, edge] = { bush: [0.03, 0.69], fern: [0.04, 0.69], mushrooms: [0.02, 0.66], daisies: [0.02, 0.69] }[name];
      for (let i = 0; i < n; i++) { const p = room(r, 0.37, edge); if (p) set(name, p.x, p.z, 0.75 + rnd() * 0.45); }
    }
  } else if (kind === 'pasture') {
    // rolling grass, a dry stone wall with a gate along two sides, a shelter and a trough,
    // and a few cattle grazing their way about
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    const way = rnd() < 0.5 ? 1 : -1;
    // a walled fold with a shelter; an open meadow behind split rails, with a haystack; a
    // rocky down with a few trees and one length of wall; and rails on one side, wall on the other
    const M = [
      { sides: ['stoneWall', 'stoneWall'], hut: true, trees: [-0.72], cattle: 3 },
      { sides: ['railFence', 'railFence'], stack: true, trees: [-0.72], cattle: 4 },
      { sides: ['stoneWall', null], trees: [-0.72, -2.55, -3.3], rocks: true, cattle: 3 },
      { sides: ['railFence', 'stoneWall'], hut: true, stack: true, trees: [], cattle: 2 },
    ][version];
    // the wall follows the slab's two far sides, meeting at the far corner
    for (const side of [-1, 1]) {
      const along = M.sides[side === way ? 0 : 1];
      if (!along) continue;
      const n = -Math.PI / 2 + side * Math.PI / 6, nx = Math.cos(n), nz = Math.sin(n), tx = -nz * side, tz = nx * side;
      for (let k = 0; k < 6; k++) {
        const u = 0.33 - k * 0.119; // along the side, from the open end to the corner
        const o = set(side === way && k === 2 ? 'fieldGate' : along, nx * 0.69 + tx * u, nz * 0.69 + tz * u, 1);
        o.rotation.y = -Math.atan2(tz, tx) + (o.userData.model === 'stoneWall' && rnd() < 0.5 ? Math.PI : 0);
        o.userData.wall = true;
      }
    }
    const taken = [];
    const stand = (name, a, r, size, gap) => { const [x, z] = at(a, r); taken.push([x, z, gap]); return set(name, x, z, size); };
    const hut = M.hut && stand('shelter', -Math.PI / 2 - way * 0.12, 0.54, 1, 0.14);
    if (hut) hut.rotation.y = Math.atan2(-hut.position.x, -hut.position.z) + way * 0.5;
    const ta = Math.PI / 2 + way * 0.95;
    stand('trough', ta, 0.58, 1, 0.08).rotation.y = -ta + Math.PI / 2 + (rnd() - 0.5) * 0.5;
    M.trees.forEach((a, i) => stand(i === 1 ? 'leafyTwin' : 'leafyRound', Math.PI / 2 + way * a, i ? 0.58 : 0.62, 0.62 + i * 0.05, 0.06));
    if (M.stack) { const a = M.hut ? Math.PI / 2 - way * 0.72 : -Math.PI / 2 - way * 0.1; stand('haystack', a, M.hut ? 0.6 : 0.55, 0.95, 0.09).rotation.y = -a + Math.PI / 2 + way * 0.7; }
    if (M.rocks) for (const [a, r, size] of [[-Math.PI / 2 + way * 0.5, 0.55, 1.05], [-Math.PI / 2 + way * 0.75, 0.6, 0.7], [Math.PI / 2 - way * 0.35, 0.66, 0.6], [Math.PI / 2 + way * 0.55, 0.64, 0.55]]) stand('boulder', a, r, size, 0.05);
    for (const [a, r] of [[-way * 0.2, 0.55], [Math.PI / 2 + way * 0.25, 0.57], [Math.PI + way * 0.25, 0.54]]) set('knoll', ...at(a + (rnd() - 0.5) * 0.2, r), 0.8 + rnd() * 0.4);
    // each cow keeps to a stretch of its own; the calf stays by its mother
    const flock = [[Math.PI / 2 - way * 2.02, 0.53, 1], [Math.PI / 2 - way * 0.05, 0.47, 1], [Math.PI / 2 + way * 1.69, 0.58, 0.94]];
    flock.push([flock[1][0] + way * 0.05, 0.63, 0.6]);
    if (M.cattle > 3) flock.push([-Math.PI / 2 + way * 0.75, 0.52, 0.97]);
    let lead = null;
    flock.forEach(([a, r, size], i) => {
      if (i === 2 && M.cattle < 3) return;
      const o = new THREE.Group(), body = single('cow'), head = single('cowHead');
      head.position.set(0, 0.088, 0.062); // where the head hangs from (cow() in models.js)
      o.add(body, head);
      o.scale.setScalar(size);
      add(o, ...at(a, r));
      const m = { kind: 'graze', o, head, top, at: a, r, swing: 0.14 + rnd() * 0.09, phase: rnd() * 6.28, speed: 0.1 + rnd() * 0.08 };
      if (i === 1) lead = m;
      if (i === 3) Object.assign(m, { swing: lead.swing, phase: lead.phase - 0.35, speed: lead.speed });
      movers.push(m);
    });
    const free = (x, z) => inTile(x, z) < 0.71 && taken.every(([tx, tz, r]) => Math.hypot(tx - x, tz - z) > r);
    for (let i = 0; i < 70; i++) { const [x, z] = spot(rnd, 0.35, 0.78); if (free(x, z)) set('grassTuft', x, z, 0.7 + rnd() * 0.6); }
    for (let i = 0; i < 9; i++) { const [x, z] = spot(rnd, 0.37, 0.7); if (free(x, z)) set('daisies', x, z, 0.9 + rnd() * 0.4); }
  } else if (kind === 'fields') {
    // a windmill on a rise, standing wheat in long rows, and one side already cut: stubble
    // with sheaves, bales and a hay cart. A scarecrow keeps watch.
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    const way = rnd() < 0.5 ? 1 : -1, wa = -Math.PI / 2 + (rnd() - 0.5) * 0.5, ca = Math.PI / 2 + way * 0.55;
    const [wx, wz] = at(wa, 0.54);
    // a mill and a strip already cut; a barn with a haystack; the whole field still standing;
    // and the harvest all but home
    const F = [
      { mill: true, cut: 0.82, stand: ['hayCart', 'bale', 'bale2', 'stook', 'stook2'] },
      { barn: true, cut: 0.62, stand: ['haystack', 'bale', 'stook'] },
      { mill: true, cut: 0.36, stand: ['stook'] },
      { barn: rnd() < 0.5, cut: 1.75, stand: ['hayCart', 'bale', 'bale2', 'stook', 'stook2', 'haystack2', 'bale3', 'stook3'] },
    ][version];
    const mill = set(F.mill ? 'windmill' : F.barn ? 'barn' : 'haystack', wx, wz, F.barn ? 1.3 : 1);
    mill.rotation.y = Math.atan2(-wx, -wz) + (rnd() - 0.5) * 0.5;
    if (F.mill) {
      const turning = single('sails');
      turning.rotation.order = 'YXZ'; // spins about its own axle, whichever way the mill faces
      turning.userData.mill = mill;
      hang(turning);
      g.add(turning);
      movers.push({ kind: 'mill', o: turning, phase: rnd() * 6, speed: 0.35 + rnd() * 0.45 });
    }
    // what stands among the crop, each in a clearing of its own: [x, z, clear radius]
    const clear = [[wx, wz, F.barn ? 0.175 : 0.125]];
    const stand = (as, a, r, size, gap) => { if (!F.stand.includes(as)) return {}; const name = as.replace(/\d/, ''), [x, z] = at(a, r); clear.push([x, z, gap]); return set(name, x, z, size); };
    // (all of it clear of where the outlaw stands)
    if (F.stand.includes('hayCart')) stand('hayCart', ca, 0.55, 1, 0.1).rotation.y = -ca + (rnd() - 0.5) * 0.8;
    if (F.stand.includes('haystack')) stand('haystack', ca, 0.56, 1, 0.1);
    stand('haystack2', ca + way * 1.25, 0.6, 0.85, 0.09);
    stand('bale3', ca - way * 0.9, 0.64, 1, 0.07);
    stand('stook3', ca - way * 0.72, 0.46, 0.9, 0.06);
    stand('bale', ca - way * 0.36, 0.62, 1, 0.07);
    stand('bale2', ca + way * 0.33, 0.62, 0.95, 0.07);
    stand('stook', ca + way * 0.62, 0.62, 1, 0.06);
    stand('stook2', ca + way * 0.42, 0.45, 0.95, 0.06);
    const [sx, sz] = at(wa - way * 0.78, 0.57);
    clear.push([sx, sz, 0.05]);
    set('scarecrow', sx, sz, 1.1).rotation.y = Math.atan2(sx, sz) + (rnd() - 0.5) * 0.6;
    const along = rnd() * Math.PI, ux = Math.cos(along), uz = Math.sin(along);
    for (let row = -14; row <= 14; row++) {
      if ((row + 15) % 6 === 0) continue; // a way through for the farmer
      for (let k = -8; k <= 8; k++) {
        const u = k * 0.1 + (row % 2) * 0.05 + (rnd() - 0.5) * 0.015, v = row * 0.052 + Math.sin(u * 4) * 0.02;
        const x = ux * u - uz * v, z = uz * u + ux * v;
        if (inTile(x, z) > 0.695 || Math.hypot(x, z) < 0.375 || clear.some(([cx, cz, r]) => Math.hypot(cx - x, cz - z) < r)) continue;
        const off = Math.atan2(z, x) - ca - way * 0.12, cut = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < F.cut;
        const o = set(cut ? 'stubble' : 'wheat', x, z, 1);
        o.rotation.y = -along + (rnd() < 0.5 ? Math.PI : 0) + (rnd() - 0.5) * 0.12;
        o.scale.y = 0.88 + rnd() * 0.24;
      }
    }
  } else if (kind === 'hills') {
    // coal country: hills along one side, and across the token from them a mine, heaps of coal
    // and a row of coke ovens that smoke
    g.userData.tone = [0.34, 0.62, 0.78]; // (the hills are modelled in red clay)
    const mid = -Math.PI / 2 + (rnd() - 0.5) * 0.36, way = rnd() < 0.5 ? 1 : -1;
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    const range = (name, a, r, size) => { set(name, ...at(a, r), size).rotation.y = -a - Math.PI / 2 + (rnd() - 0.5) * 0.4; };
    const B = [
      { hills: [['hillBig', -0.2, 0.54, 0.95], ['hillTwin', 0.68, 0.55, 0.92], ['hillLow', -0.95, 0.56, 0.95]], ovens: 1, mine: true, heaps: 3 },
      { hills: [['hillMesa', 0, 0.545, 1], ['hillLow', 0.98, 0.57, 0.95], ['hillLow', -0.95, 0.58, 0.75]], ovens: 2, heaps: 6 },
      { hills: [['hillTwin', -0.35, 0.55, 1], ['hillBig', 0.6, 0.55, 0.85], ['hillLow', -1.05, 0.57, 0.8]], ovens: 0, mine: true, heaps: 4 },
      { hills: [['hillLow', -0.95, 0.56, 1.05], ['hillMesa', 0.25, 0.55, 0.95]], ovens: 1, mine: true, heaps: 5 },
    ][version];
    for (const [name, a, r, size] of B.hills) range(name, mid + way * a, r, size + rnd() * 0.12);
    for (let i = 0; i < B.ovens; i++) {
      const a = Math.PI / 2 - way * (0.72 + i * 0.42), [x, z] = at(a, 0.56);
      set('kiln', x, z, 0.95).rotation.y = -a + Math.PI / 2 + way * 0.5;
      smoke.push(new THREE.Vector3(x, top + 0.19, z));
    }
    if (B.mine) { const a = Math.PI / 2 + way * 0.62, o = set('mine', ...at(a, 0.55), 1.1); o.rotation.y = -a + Math.PI / 2 - Math.PI / 2 * way; }
    const big = g.children.map((o) => [o.position.x, o.position.z]).concat([[0.45, 0]]);
    for (const [name, n, size, gap] of [['hillLow', 2, 0.55, 0.19], ['coalPile', B.heaps, 1, 0.14], ['dryBush', 14, 1.1, 0.11], ['grassTuft', 26, 0.9, 0.1]]) {
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 8; k++) {
          const [x, z] = spot(rnd, 0.4, 0.68);
          if (inTile(x, z) > 0.67 || big.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < gap)) continue;
          set(name, x, z, size * (0.8 + rnd() * 0.4));
          if (name === 'coalPile' || name === 'hillLow') big.push([x, z]);
          break;
        }
      }
    }
  } else if (kind === 'mountains') {
    // a range along one side (clear of where the outlaw stands), foothills
    // running off it, a mine at its foot, and boulders, scree and a few hardy pines
    const mid = -Math.PI / 2 + (rnd() - 0.5) * 0.36, way = rnd() < 0.5 ? 1 : -1;
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    // long side round the token
    const range = (name, a, r, size) => { set(name, ...at(a, r), size).rotation.y = -a - Math.PI / 2 + (rnd() - 0.5) * 0.4; };
    // two peaks and a mine; a long jagged ridge and a mine; a lone horn with the twin peaks
    // beside it, wild rock and no mine; and the horn standing alone over its foothills
    const P = [
      { peaks: [['peakTall', -0.15, 0.55, 0.92], ['peakTwin', 0.66, 0.55, 0.88], ['foothill', -0.82, 0.55, 1.05], ['foothill', 1.12, 0.58, 0.8]], mine: true, crags: 2, ledges: 3 },
      { peaks: [['peakRidge', 0, 0.55, 0.98], ['foothill', -0.95, 0.57, 0.9], ['foothill', 0.98, 0.57, 1.05]], mine: true, crags: 3, ledges: 2 },
      { peaks: [['peakTwin', -0.55, 0.55, 0.92], ['peakHorn', 0.35, 0.55, 0.95], ['foothill', 1.05, 0.57, 0.9]], crags: 4, ledges: 4 },
      { peaks: [['peakHorn', 0, 0.54, 1.06], ['foothill', -0.7, 0.55, 1.15], ['foothill', 0.75, 0.55, 1.1], ['foothill', 1.2, 0.59, 0.7]], mine: true, crags: 2, ledges: 4 },
    ][version];
    for (const [name, a, r, size] of P.peaks) range(name, mid + way * a, r, size + rnd() * 0.12);
    const ma = Math.PI / 2 - way * (0.62 + rnd() * 0.12);
    const mine = P.mine && set('mine', ...at(ma, 0.55), 1.2);
    if (mine) mine.rotation.y = -ma + Math.PI / 2 + Math.PI / 2 * way; // its rails run round the token
    // the small things keep off the slopes, the mine and the outlaw's spot (pieces.js),
    // and the way out for the ore cart stays open
    const big = g.children.map((o) => [o.position.x, o.position.z]).concat([[0.45, 0]]);
    const out = mine && mine.rotation.y;
    if (mine) big.push([mine.position.x + Math.sin(out) * 0.2, mine.position.z + Math.cos(out) * 0.2]);
    const strew = (name, n, size, gap) => {
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 8; k++) {
          const [x, z] = spot(rnd, 0.4, 0.68);
          if (inTile(x, z) > 0.68 || big.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < gap)) continue;
          set(name, x, z, size * (0.75 + rnd() * 0.5));
          break;
        }
      }
    };
    // bare rock nearly everywhere: big things first, each keeping the next off itself
    const heap = (name, n, size, gap, edge = 0.62) => {
      for (let i = 0; i < n; i++) {
        let best = null, most = gap;
        for (let k = 0; k < 16; k++) {
          const [x, z] = spot(rnd, 0.44, 0.66);
          if (inTile(x, z) > edge) continue;
          const free = Math.min(...big.map(([bx, bz]) => Math.hypot(bx - x, bz - z)));
          if (free > most) { most = free; best = [x, z]; }
        }
        if (!best) continue;
        big.push(best);
        set(name, ...best, size * (0.85 + rnd() * 0.35));
      }
    };
    heap('crag', P.crags, 1.05, 0.2, 0.59);
    heap('ledge', P.ledges, 1, 0.17);
    heap('cragLow', 4, 1, 0.13);
    strew('boulder', 6, 0.8, 0.1);
    strew('scree', 16, 1.1, 0.07);
    strew('pineWide', 2, 0.42, 0.11);
  } else if (kind === 'desert') {
    // swept dunes, with a red sandstone arch and stacked pillars along the far side
    g.userData.field = dune(version);
    const back = -2.0, out = [Math.cos(back), Math.sin(back)], way = [-out[1], out[0]];
    // along: how far along that side; r: how far out from the middle
    const rock = (name, along, r, size, turn) => {
      const o = set(name, out[0] * r + way[0] * along, out[1] * r + way[1] * along, size);
      o.rotation.y = Math.atan2(-out[0], -out[1]) + turn; // facing in
      return o;
    };
    const flip = rnd() < 0.5 ? 1 : -1;
    // the arch and the tall butte; two arches one behind the other; an oasis under palms; and
    // a row of buttes
    const R = [
      [['butte', 0.06, 0.56, 1, 0], ['arch', -0.2, 0.42, 1, -0.35], ['spire', 0.25, 0.53, 1, 1], ['spire', -0.33, 0.57, 0.8, 2.4]],
      [['arch', 0.14, 0.45, 1.1, 0.3], ['arch', -0.14, 0.58, 0.85, -0.2], ['spire', 0.32, 0.56, 1.1, 1], ['butte', -0.34, 0.55, 0.7, 2]],
      [['butte', -0.28, 0.55, 0.9, 1], ['spire', -0.12, 0.6, 0.9, 1]],
      [['butte', 0.24, 0.53, 0.8, 1], ['butte', -0.02, 0.56, 1.1, 0], ['butte', -0.27, 0.53, 0.65, 3], ['spire', -0.38, 0.6, 0.8, 1]],
    ][version];
    const oasis = version === OASIS.version;
    for (const [name, along, r, size, turn] of R) rock(name, (oasis ? 1 : flip) * along, r, size, (oasis ? 1 : flip) * turn);
    if (oasis) {
      add(mesh(water('oasis', () => sheet((a) => OASIS.r * 0.98 * (1 + 0.06 * Math.sin(a * 3 + 1)), 32)), STILL, false), OASIS.x, OASIS.z, 0.011);
      for (const [a, d, size] of [[0.5, 0.15, 1.15], [1.0, 0.17, 0.9], [2.6, 0.15, 1.05], [-1.5, 0.145, 0.95], [-0.4, 0.16, 0.75]]) set('palm', OASIS.x + Math.cos(a) * d, OASIS.z + Math.sin(a) * d, size).rotation.y = Math.PI - a + (rnd() - 0.5) * 0.9;
      for (let i = 0; i < 20; i++) { const a = rnd() * 6.28, d = OASIS.r + 0.01 + rnd() * 0.07; set('grassTuft', OASIS.x + Math.cos(a) * d, OASIS.z + Math.sin(a) * d, 0.9 + rnd() * 0.5); }
    }
    for (const [a, r, size] of [[2.55, 0.62, 0.9], [1.05, 0.44, 0.75], [0.55, 0.62, 1], [-0.5, 0.6, 0.85], [1.75, 0.66, 0.7]]) {
      if (oasis && a < 0) continue;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      set('redRocks', x, z, size);
      for (const turn of [0.6, 3.4]) set('desertGrass', x + Math.cos(a + turn) * 0.055, z + Math.sin(a + turn) * 0.055, 0.8 + rnd() * 0.4);
    }
    if (!oasis) set('cactus', 0.5, -0.4, 1.15).rotation.y = -0.4;
    set('cactus', -0.36, 0.53, 0.85).rotation.y = 0.5;
    if (!oasis) set('desertGrass', 0.44, -0.37, 1);
    if (version === 3) for (const [x, z, k] of [[-0.42, 0.45, 1.05], [0.4, 0.45, 0.9], [0.5, 0.36, 0.7]]) set('cactus', x, z, k);
    set('skull', 0.3, 0.3, 1.05).rotation.y = 0.6;
    // a tumbleweed rolling across
    const weed = single('tumbleweed');
    add(weed, 0, 0.42, 0.045);
    movers.push({ kind: 'roll', o: weed, top, phase: rnd() * 10 });
  }
  return g;
}

// a number token's face: the number, its pips, red for 6 and 8
export function tokenTexture(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#f3e6c4';
  x.fillRect(0, 0, 128, 128);
  const red = n === 6 || n === 8;
  x.fillStyle = red ? '#b3261e' : '#2b2118';
  x.font = `bold ${red ? 62 : 56}px Georgia, serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(String(n), 64, 56);
  const p = PIPS[n];
  for (let i = 0; i < p; i++) { x.beginPath(); x.arc(64 + (i - (p - 1) / 2) * 11, 100, 4, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export { glintTex };
