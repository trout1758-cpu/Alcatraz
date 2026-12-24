// Settlers — the island: hex tiles with little low-poly scenery, number tokens,
// harbors, and the glowing spots a player can tap. With Seafarers: open sea tiles (a
// faint hex line on the water), fog banks over the islets, and gold fields. With the
// Traders & Barbarians boxes: rivers, the lake, fishing grounds and the caravans' camp.
import * as THREE from '../vendor/three.module.min.js';
import { toWorld, SEA_Y } from './world.js';
import { sprout, plant, settle, single, breeze } from './models.js';
import { dune, level, OASIS, paintSand } from './dunes.js';
import { banks, CREEK, creekLine, creekPool, diggings, offcreek, offshore, paintCreek, paintLake, shore } from './water.js';
import { rand, mat, mesh, inTile, spot, snowy } from './kit.js';
import { littleFish, classicGround, classicScenery, classicClear, classicMove } from './classic.js';

export const TILE_H = 0.22;   // how tall a tile stands
const R = 0.985;              // the cream frame's radius (frames meet their neighbours)
const SLAB = 0.86;            // the terrain slab inside the frame
const FRAME_H = 0.17;         // the frame stands a little lower than the slab; pieces stand on it
export const PIECE_Y = FRAME_H - 0.05;

const TERRAIN = {
  forest: { top: '#3f7d3a', side: '#5b4630' },
  pasture: { top: '#8fcf5e', side: '#5b4630' },
  fields: { top: '#e3c14d', side: '#6a5232' },
  hills: { top: '#c2683f', side: '#6a4331' },
  mountains: { top: '#8d939b', side: '#545a62' },
  desert: { top: '#e6a75a', side: '#b77a3e' },
  gold: { top: '#b98a3e', side: '#6a4b2a' },
  lake: { top: '#7fb35a', side: '#5b4630' },
  spice: { top: '#a7a24a', side: '#6a4b2a' },
  lair: { top: '#a08d6c', side: '#4d4236' },
};
// painted ground for each terrain: a base colour with soft blotches and, for sand, swirling
// dune streaks. Drawn once per terrain and shared.
const PAINT = {
  forest: { base: '#5f8a34', spots: ['#6f9a3c', '#4c7a2c', '#87983f', '#557f30'], n: 90, size: 512, leaves: true },
  pasture: { base: '#7eae48', spots: ['#8cbb52', '#6f9f3e', '#9cc25e', '#86a848'], n: 90, size: 512, grass: true },
  fields: { base: '#a5793a', spots: ['#b28745', '#946a30', '#8f7a3a'], n: 70, size: 512, straw: true },
  hills: { base: '#b4613a', spots: ['#c47347', '#a35433', '#94492d', '#a8753f'], n: 80, size: 512, clay: true },
  mountains: { base: '#7c7f80', spots: ['#8e9293', '#6c7072', '#84827c'], n: 70, size: 512, stones: true },
  desert: { base: '#eca452', spots: [], n: 0, size: 512, dunes: true },
  lake: { base: '#74a544', spots: ['#82b34e', '#66963a', '#92b95a', '#7ca046'], n: 90, size: 512, grass: true, water: true },
  gold: { base: '#9c7a45', spots: ['#b08a4e', '#8a6a3a', '#c9a45a'], n: 60, size: 512, stream: true },
  spice: { base: '#a99a4c', spots: ['#c08a48', '#8f9a42', '#b9a758', '#c9925a'], n: 80, size: 512, grass: true, trodden: true },
  lair: { base: '#a8916b', spots: ['#8c7857', '#b8a37c', '#7a6a50', '#968262'], n: 90, size: 512, beach: true },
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
  if (P.clay) {
    // sun-baked clay: a net of fine cracks, pebbles, and thin dry grass
    for (let i = 0; i < 150; i++) {
      let px = rnd() * 256, py = rnd() * 256, a = rnd() * 6;
      x.globalAlpha = 0.25 + rnd() * 0.25; x.strokeStyle = '#6f3320'; x.lineWidth = 0.5 + rnd() * 0.6;
      x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 5; k++) { a += (rnd() - 0.5) * 1.6; px += Math.cos(a) * 5; py += Math.sin(a) * 5; x.lineTo(px, py); }
      x.stroke();
    }
    for (let i = 0; i < 260; i++) {
      const px = rnd() * 256, py = rnd() * 256, r = 0.6 + rnd() * 1.6;
      x.globalAlpha = 0.5; x.fillStyle = '#7a3a24';
      x.beginPath(); x.ellipse(px + 0.3, py + 0.5, r * 1.1, r * 0.8, 0, 0, Math.PI * 2); x.fill();
      x.globalAlpha = 0.8; x.fillStyle = i % 3 ? '#d08a5c' : '#bf6f48';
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
  if (P.trodden) {
    // the village green: bare earth worn round the middle, and paths out from it
    for (let i = 0; i < 260; i++) {
      const path = i % 3 ? (((i * 5) % 5) / 5) * 6.28 + 0.4 : rnd() * 6.28, r = i % 3 ? 20 + rnd() * 85 : rnd() * 52;
      x.globalAlpha = 0.16; x.fillStyle = i % 2 ? '#c99a62' : '#b9834e';
      x.beginPath(); x.ellipse(128 + Math.cos(path) * r + (rnd() - 0.5) * 12, 128 + Math.sin(path) * r + (rnd() - 0.5) * 12, 7 + rnd() * 8, 5 + rnd() * 5, path, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 300; i++) { x.globalAlpha = 0.5; x.fillStyle = i % 2 ? '#8a5c34' : '#e0b981'; x.fillRect(rnd() * 256, rnd() * 256, 0.8, 0.8); }
  }
  if (P.beach) {
    // grey shingle and driftwood: footprints, a burnt patch, wrack along the tideline
    for (let i = 0; i < 1500; i++) {
      const px = rnd() * 256, py = rnd() * 256, r = 0.5 + rnd() * 1.3;
      x.globalAlpha = 0.55; x.fillStyle = ['#6d5f4a', '#cbb48a', '#8f8068', '#5c5244', '#ddc9a0'][i % 5];
      x.beginPath(); x.ellipse(px, py, r * 1.3, r, rnd() * 3, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 60; i++) { const a = rnd() * 6.28, r = rnd() * 22; x.globalAlpha = 0.05; x.fillStyle = '#1c1712'; x.beginPath(); x.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 6 + rnd() * 14, 5 + rnd() * 9, rnd() * 3, 0, Math.PI * 2); x.fill(); }
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * 6.28, r = 104 + Math.sin(a * 5) * 5;
      x.globalAlpha = 0.6; x.strokeStyle = i % 2 ? '#4e5a34' : '#6b4f33'; x.lineWidth = 1 + rnd();
      x.beginPath(); x.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.quadraticCurveTo(128 + Math.cos(a + 0.05) * (r + 6), 128 + Math.sin(a + 0.05) * (r + 6), 128 + Math.cos(a + 0.11) * r, 128 + Math.sin(a + 0.11) * r); x.stroke();
    }
  }
  if (P.dunes) paintSand(x, P.size, SLAB, version);
  if (P.stream) paintCreek(x, rnd, SLAB, version);
  if (P.water) paintLake(x, rnd, SLAB, version);
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// (kinds whose land has a shape of its own are painted once for each version of it)
const groundMats = new Map();
function groundMat(kind, version = 0) {
  const key = SHAPED.includes(kind) ? `${kind}${version}` : kind;
  if (!groundMats.has(key)) groundMats.set(key, snowy(new THREE.MeshStandardMaterial({ map: groundTexture(kind, version), roughness: 0.95 }), 0.2));
  return groundMats.get(key);
}
const SHAPED = ['lake', 'gold', 'desert'];

const RES_COLOR = { wood: '#2f6b2c', brick: '#b5532e', wool: '#e9f3d8', grain: '#e7bf3a', ore: '#7c8592', any: '#ffffff' };
const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

const GEO = {
  frame: new THREE.CylinderGeometry(R, R, FRAME_H, 6),
  groove: (() => { const t = new THREE.TorusGeometry(R - 0.06, 0.008, 3, 6); t.rotateX(Math.PI / 2); t.rotateY(Math.PI / 2); return t; })(),
  slab: new THREE.CylinderGeometry(SLAB, SLAB, TILE_H, 6),
  token: new THREE.CylinderGeometry(0.33, 0.33, 0.04, 24),
  post: new THREE.CylinderGeometry(0.02, 0.02, 0.18, 5),
  pit: (() => { const c = new THREE.CircleGeometry(0.15, 10); c.rotateX(-Math.PI / 2); return c; })(),
  nugget: new THREE.IcosahedronGeometry(0.03, 0),
  puff: new THREE.IcosahedronGeometry(0.3, 2),
  float: new THREE.SphereGeometry(0.035, 8, 6),
  tent: new THREE.ConeGeometry(0.13, 0.17, 4),
  seaLine: (() => { const g = new THREE.RingGeometry(0.93, 0.975, 6, 1); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 6); return g; })(),
};
const GOLD = new THREE.MeshStandardMaterial({ color: '#ffc935', metalness: 0.3, roughness: 0.3, emissive: '#d08a00', emissiveIntensity: 0.45, flatShading: true });
const SEA_LINE = new THREE.MeshBasicMaterial({ color: '#d8f1f7', transparent: true, opacity: 0.22, depthWrite: false });
const FOG = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#c4d3dc', emissiveIntensity: 0.45 });

const WATER = new THREE.MeshStandardMaterial({ color: '#3f9cc0', roughness: 0.25, metalness: 0.1 });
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

// river water: pale streaks that drift downstream (the frame loop slides the texture)
const riverTex = (() => {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#3f9cc0';
  x.fillRect(0, 0, 32, 128);
  const rnd = rand(11);
  for (let i = 0; i < 16; i++) {
    x.fillStyle = i % 3 ? '#63b8d6' : '#c4ebf5';
    x.globalAlpha = 0.5;
    const y = rnd() * 128, h = 8 + rnd() * 18, px = 3 + rnd() * 24;
    x.fillRect(px, y, 2, h);
    x.fillRect(px, y - 128, 2, h); // wraps round
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  return t;
})();
const RIVER = new THREE.MeshStandardMaterial({ map: riverTex, roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide });
// where a river meets the detailed sea it melts into it
const MOUTH = RIVER.clone();
MOUTH.transparent = true;
MOUTH.onBeforeCompile = (sh) => {
  sh.vertexShader = 'varying float vHigh;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vHigh = (modelMatrix * vec4(transformed, 1.0)).y;');
  sh.fragmentShader = 'varying float vHigh;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    diffuseColor.a *= smoothstep(${(SEA_Y + 0.02).toFixed(3)}, ${(SEA_Y + 0.1).toFixed(3)}, vHigh);`);
};
const BANK = new THREE.MeshStandardMaterial({ color: '#cdb27a', roughness: 0.95, side: THREE.DoubleSide });

// where a river runs over one tile: points from where it comes in (or its spring) to where
// it leaves, in tile coordinates, curving round the number token
function riverLine(from, to) {
  const R0 = 0.48; // clear of the token
  const out = Math.atan2(to.z, to.x);
  // the short way round the token (a spring starts a third of the way round)
  let turn = from ? Math.atan2(from.z, from.x) - out : 2.1;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  const at = (d, r) => new THREE.Vector3(Math.cos(out + d) * r, 0, Math.sin(out + d) * r);
  const ease = 0.42 * Math.sign(turn);
  const pts = [];
  // straight in and out over the tile's sides, a smooth bend between
  if (from) pts.push(at(turn, 0.866), at(turn, 0.74));
  const a0 = from ? turn - ease : turn;
  for (let i = 0; i <= 4; i++) pts.push(at(a0 + (ease - a0) * (i / 4), R0));
  pts.push(at(0, 0.74), at(0, 0.866));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal').getSpacedPoints(40).map((p) => ({ x: p.x, z: p.z }));
}
// a flat ribbon along the points, lying on the slab and dropping onto the frame at its edge
function ribbon(pts, half, lift) {
  const pos = [], uv = [], idx = [];
  let len = 0;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = -(b.z - a.z) / dl, nz = (b.x - a.x) / dl;
    if (i) len += Math.hypot(p.x - a.x, p.z - a.z);
    const w = half * (p.w === undefined ? 1 : p.w);
    const y = p.y !== undefined ? p.y : (inTile(p.x, p.z) < 0.75 ? TILE_H - 0.05 : FRAME_H - 0.05) + lift;
    pos.push(p.x + nx * w, y, p.z + nz * w, p.x - nx * w, y, p.z - nz * w);
    uv.push(0, len, 1, len);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the strip may wind either way: it is always lit from above
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

// a windmill's sails sit on its axle, HUB in fields.py
function hang(sails) {
  const { position: p, rotation: r } = sails.userData.mill;
  sails.position.set(p.x + Math.sin(r.y) * 0.062, p.y + 0.262, p.z + Math.cos(r.y) * 0.062);
  sails.rotation.y = r.y;
}

// version: which of a kind's four looks this tile has (0 to 3)
const MOSSY = new THREE.Color('#b9cf8f');
function scenery(kind, rnd, top, movers, smoke, version) {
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
    // and a small flock grazing its way about
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    const way = rnd() < 0.5 ? 1 : -1;
    // a walled fold with a shelter; an open meadow behind split rails, with a haystack; a
    // rocky down with a few trees and one length of wall; and rails on one side, wall on the other
    const M = [
      { sides: ['stoneWall', 'stoneWall'], hut: true, trees: [-0.72], sheep: 3 },
      { sides: ['railFence', 'railFence'], stack: true, trees: [-0.72], sheep: 4 },
      { sides: ['stoneWall', null], trees: [-0.72, -2.55, -3.3], rocks: true, sheep: 3 },
      { sides: ['railFence', 'stoneWall'], hut: true, stack: true, trees: [], sheep: 2 },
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
    // each sheep keeps to a stretch of its own; the lamb stays by its mother
    const flock = [[Math.PI / 2 - way * 2.02, 0.53, 1], [Math.PI / 2 - way * 0.05, 0.47, 1], [Math.PI / 2 + way * 1.69, 0.58, 0.94]];
    flock.push([flock[1][0] + way * 0.05, 0.63, 0.6]);
    if (M.sheep > 3) flock.push([-Math.PI / 2 + way * 0.75, 0.52, 0.97]);
    let lead = null;
    flock.forEach(([a, r, size], i) => {
      if (i === 2 && M.sheep < 3) return;
      const o = new THREE.Group(), body = single('sheep'), head = single('sheepHead');
      head.position.set(0, 0.088, 0.062); // NECK in pasture.py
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
    // (all of it clear of where the robber, raiders and merchant stand)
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
    // clay hills along one side, and a brickworks across the token from them: a kiln that
    // smokes, the pit the clay comes from, and bricks drying under a roof
    const mid = -Math.PI / 2 + (rnd() - 0.5) * 0.36, way = rnd() < 0.5 ? 1 : -1;
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    const range = (name, a, r, size) => { set(name, ...at(a, r), size).rotation.y = -a - Math.PI / 2 + (rnd() - 0.5) * 0.4; };
    // the whole works under two hills; a long flat-topped hill with a yard full of bricks; two
    // pits and a shed under the big hill, no kiln; and the flat top with kiln and pit
    const B = [
      { hills: [['hillBig', -0.2, 0.54, 0.95], ['hillTwin', 0.68, 0.55, 0.92], ['hillLow', -0.95, 0.56, 0.95]], kiln: true, pit: true, shed: true, bricks: 3 },
      { hills: [['hillMesa', 0, 0.545, 1], ['hillLow', 0.98, 0.57, 0.95], ['hillLow', -0.95, 0.58, 0.75]], kiln: true, shed: true, bricks: 7 },
      { hills: [['hillTwin', -0.35, 0.55, 1], ['hillBig', 0.6, 0.55, 0.85], ['hillLow', -1.05, 0.57, 0.8]], pit: true, pit2: true, shed: true, bricks: 2 },
      { hills: [['hillLow', -0.95, 0.56, 1.05], ['hillMesa', 0.25, 0.55, 0.95]], kiln: true, pit: true, bricks: 5 },
    ][version];
    for (const [name, a, r, size] of B.hills) range(name, mid + way * a, r, size + rnd() * 0.12);
    const ka = Math.PI / 2 - way * 0.72, pa = Math.PI / 2 + way * 0.42, sa = Math.PI / 2 + way * 1.12;
    const [kx, kz] = at(ka, 0.55);
    if (B.kiln) {
      set('kiln', kx, kz, 1).rotation.y = -ka + Math.PI / 2 + way * 0.5;
      smoke.push(new THREE.Vector3(kx, top + 0.2, kz));
    }
    if (B.pit) set('clayPit', ...at(pa, 0.545), 1);
    if (B.pit2) set('clayPit', kx, kz, 0.85);
    if (B.shed) set('dryingShed', ...at(sa, 0.56), 1).rotation.y = -sa + Math.PI / 2;
    const big = g.children.map((o) => [o.position.x, o.position.z]).concat([[0.45, 0]]);
    for (const [name, n, size, gap] of [['hillLow', 3, 0.55, 0.19], ['brickPile', B.bricks, 1, B.bricks > 3 ? 0.13 : 0.16], ['clod', 14, 1, 0.13], ['dryBush', 16, 1.1, 0.11]]) {
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 8; k++) {
          const [x, z] = spot(rnd, 0.4, 0.68);
          if (inTile(x, z) > 0.67 || big.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < gap)) continue;
          set(name, x, z, size * (0.8 + rnd() * 0.4));
          if (name === 'brickPile' || name === 'hillLow') big.push([x, z]);
          break;
        }
      }
    }
  } else if (kind === 'mountains') {
    // a range along one side (clear of where the robber, raiders and merchant stand), foothills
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
    // the small things keep off the slopes, the mine and the robber's spot (pieces.js),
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
      for (let i = 0; i < 20; i++) { const a = rnd() * 6.28, d = OASIS.r + 0.01 + rnd() * 0.07; set(i % 4 ? 'grassTuft' : 'cattails', OASIS.x + Math.cos(a) * d, OASIS.z + Math.sin(a) * d, i % 4 ? 0.9 + rnd() * 0.4 : 0.45 + rnd() * 0.2); }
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
  } else if (kind === 'gold') {
    // gold country: a creek running from a gold-veined bluff, and everything it takes to work it
    g.userData.field = diggings(version);
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    const line = creekLine[version], pool = creekPool[version];
    if (line) add(mesh(water(`creek${version}`, () => ribbon(line, CREEK, 0)), RIVER, false), 0, 0, 0.008).position.y -= TILE_H - 0.05;
    if (pool) add(mesh(water(`pool${version}`, () => sheet((a) => pool.r * (1 + 0.05 * Math.sin(a * 3)), 28)), STILL, false), pool.x, pool.z, 0.011);
    const taken = [[0.45, 0, 0.13], [0.06, 0.52, 0.1], [-0.459, 0.173, 0.1], [-0.459, -0.173, 0.1]];
    const stand = (name, a, r, size, face, room) => { const [x, z] = at(a, r); taken.push([x, z, room]); const o = set(name, x, z, size); o.rotation.y = face; return o; };
    const facing = (a) => -a - Math.PI / 2; // its front to the token
    const PLAN = [
      { bluff: [-2.12, 0.565], sluice: [-1.2, 0.475, 2.75], tent: [0.72, 0.555], shaft: [2.2, 0.56], pan: [-0.42, 0.62] },
      { bluff: [-0.98, 0.565], sluice: [-1.95, 0.47, 0.3], tent: [2.2, 0.56], shaft: [0.8, 0.56], pan: [-2.62, 0.62] },
      { bluff: [-2.2, 0.57], sluice: [-1.42, 0.615, 3.0], tent: [2.25, 0.56], shaft: [-0.6, 0.57], pan: [-1.75, 0.6], rock: [0.8, 0.56] },
      { bluff: [-1.85, 0.56], shaft: [0.78, 0.56], tent: [2.15, 0.56], pan: [-0.62, 0.62], rock: [-0.55, 0.45] },
    ][version];
    const b = stand('goldBluff', ...PLAN.bluff, 0.95 + rnd() * 0.1, 0, 0.2);
    b.rotation.y = facing(PLAN.bluff[0]) + (rnd() - 0.5) * 0.3;
    if (PLAN.sluice) stand('sluice', PLAN.sluice[0], PLAN.sluice[1], 1, PLAN.sluice[2], 0.12);
    stand('goldTent', ...PLAN.tent, 1.2, facing(PLAN.tent[0]) + Math.PI + (rnd() - 0.5) * 0.7, 0.12);
    stand('windlass', ...PLAN.shaft, 1.2, facing(PLAN.shaft[0]) + (rnd() - 0.5) * 0.8, 0.13);
    stand('goldPan', ...PLAN.pan, 1.15, rnd() * 6.28, 0.07);
    if (PLAN.rock) stand('goldRock', ...PLAN.rock, 1, rnd() * 6.28, 0.1);
    const free = (x, z, room) => inTile(x, z) < 0.7 && offcreek(x, z, version) > room * 0.6 && taken.every(([tx, tz, q]) => Math.hypot(tx - x, tz - z) > q + room);
    for (const [name, n, size, room, keep] of [['goldRock', 4, 0.75, 0.055, true], ['goldGravel', 9, 1, 0.02, true], ['pineWide', 3, 0.5, 0.05, true], ['desertGrass', 22, 1, 0.012], ['dryBush', 14, 1.15, 0.02]]) {
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 10; k++) {
          const [x, z] = spot(rnd, 0.4, 0.72);
          if (!free(x, z, room)) continue;
          set(name, x, z, size * (0.75 + rnd() * 0.5));
          if (keep) taken.push([x, z, room]);
          break;
        }
      }
    }
    // nuggets winking in the shallows
    const bed = (line || []).filter((p, i) => i % 5 === 3 && i < line.length - 6).concat(pool ? [0.4, 2.4, 4.6].map((a) => ({ x: pool.x + Math.cos(a) * pool.r * 0.86, z: pool.z + Math.sin(a) * pool.r * 0.86 })) : []);
    for (const p of bed) {
      const n = add(mesh(GEO.nugget, GOLD, false), p.x + (rnd() - 0.5) * 0.05, p.z + (rnd() - 0.5) * 0.05, 0.012);
      const size = 0.3 + rnd() * 0.25;
      n.scale.setScalar(size);
      movers.push({ kind: 'twinkle', o: n, size, phase: rnd() * 6 });
    }
  } else if (kind === 'lake') {
    // a lake round its token: bulrushes and lilies, a jetty and a boat, ducks, leaping carp
    g.userData.field = banks(version);
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    add(mesh(water(`lake${version}`, () => sheet((a) => shore(a, version) + 0.004, 120)), STILL, false), 0, 0, 0.011);
    const PLAN = [
      { jetty: 0.95, boat: [-1.3, 0.46], tree: -2.55, ducks: [2.1, -0.8] },
      { jetty: -1.0, boat: [1.95, 0.46], tree: 0.62, ducks: [1.0, -2.0] },
      { jetty: 2.1, boat: [1.3, 0.46], tree: -0.55, ducks: [-1.0, -1.9] },
      { jetty: -2.1, boat: [-1.25, 0.47], tree: 2.5, ducks: [0.95, 1.9] },
    ][version];
    const taken = [[0.45, 0, 0.12], [-0.459, 0.173, 0.1], [-0.459, -0.173, 0.1]];
    const stand = (name, x, z, size, room) => { taken.push([x, z, room]); return set(name, x, z, size); };
    const jr = shore(PLAN.jetty, version) - 0.01;
    stand('jetty', ...at(PLAN.jetty, jr), 0.95, 0.13).rotation.y = -PLAN.jetty - Math.PI / 2 + 0.55;
    const boat = single('rowboat');
    add(boat, ...at(...PLAN.boat), 0.014);
    boat.rotation.y = -PLAN.boat[0] - Math.PI / 2 + (rnd() - 0.5) * 0.5;
    taken.push([boat.position.x, boat.position.z, 0.11]);
    movers.push({ kind: 'rock', o: boat, y: boat.position.y, turn: boat.rotation.y, phase: rnd() * 6 });
    stand('leafyRound', ...at(PLAN.tree, 0.655), 0.62, 0.05);
    PLAN.ducks.forEach((a, i) => {
      const o = single('duck');
      const m = { kind: 'paddle', o, y: top + 0.01, at: a, r: 0.44 + rnd() * 0.03, swing: 0.24 + rnd() * 0.08, phase: rnd() * 6.28, speed: 0.13 + rnd() * 0.07 };
      o.scale.setScalar(i ? 1 : 1.1);
      g.add(o);
      movers.push(m);
    });
    const free = (x, z, room) => inTile(x, z) < 0.71 && taken.every(([tx, tz, q]) => Math.hypot(tx - x, tz - z) > q + room);
    // bulrushes in clumps along the water's edge
    for (let c = 0; c < 6; c++) {
      const mid = (c / 6) * Math.PI * 2 + 0.5 + rnd() * 0.5;
      for (let i = 0; i < 5; i++) {
        const a = mid + (rnd() - 0.5) * 0.34, [x, z] = at(a, shore(a, version) + (rnd() - 0.6) * 0.035);
        if (free(x, z, 0.02)) set('cattails', x, z, 0.6 + rnd() * 0.45);
      }
    }
    for (let i = 0, n = 0; i < 40 && n < 6; i++) {
      const a = rnd() * 6.28, [x, z] = at(a, shore(a, version) - 0.055 - rnd() * 0.04);
      if (Math.hypot(x, z) < 0.42 || !free(x, z, 0.05) || PLAN.ducks.some((d) => Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))) < 0.5)) continue;
      add(sprout('lilies'), x, z, 0.012).rotation.y = rnd() * 6.28;
      g.children[g.children.length - 1].scale.setScalar(0.7 + rnd() * 0.4);
      taken.push([x, z, 0.05]); n++;
    }
    for (const [name, n, size] of [['boulder', 5, 0.5], ['scree', 4, 0.8], ['fern', 8, 0.75], ['grassTuft', 46, 1], ['daisies', 6, 1]]) {
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 10; k++) {
          const [x, z] = spot(rnd, 0.42, 0.8);
          if (offshore(x, z, version) < 0.03 || !free(x, z, 0.02)) continue;
          set(name, x, z, size * (0.75 + rnd() * 0.45));
          break;
        }
      }
    }
    for (let i = 0; i < 2; i++) {
      const a = PLAN.boat[0] + Math.PI * (i ? 0.25 : -0.22) + rnd() * 0.3, f = single('carp');
      add(f, ...at(a, 0.45));
      movers.push({ kind: 'leap', o: f, base: top, high: 0.16, phase: rnd() * 5, turn: rnd() * 6 });
    }
  } else if (kind === 'spice' || kind === 'lair') {
    // (nothing in the middle: that is where crews come ashore)
    const facing = (a) => -a - Math.PI / 2; // its front to the middle
    const taken = [];
    const stand = (name, a, r, size, room, turn = facing(a)) => { const x = Math.cos(a) * r, z = Math.sin(a) * r; taken.push([x, z, room]); set(name, x, z, size).rotation.y = turn; };
    const free = (x, z, room) => inTile(x, z) < 0.71 && taken.every(([tx, tz, q]) => Math.hypot(tx - x, tz - z) > q + room);
    const strew = (list) => {
      for (const [name, n, size, room, keep] of list) for (let i = 0; i < n; i++) for (let k = 0; k < 12; k++) {
        const [x, z] = spot(rnd, 0.42, 0.72);
        if (!free(x, z, room)) continue;
        set(name, x, z, size * (0.8 + rnd() * 0.4));
        if (keep) taken.push([x, z, room]);
        break;
      }
    };
    if (kind === 'spice') {
      // a spice village: round houses about a green, the market, baskets of spice, palms
      const PLAN = [
        { huts: [[0.5, 0.56], [1.25, 0.55], [2.75, 0.56]], stall: 4.05, post: 5.45 },
        { huts: [[0.2, 0.56], [2.0, 0.55], [2.75, 0.57], [3.5, 0.55]], stall: 5.0, post: 1.1 },
        { huts: [[1.0, 0.56], [3.2, 0.56], [4.9, 0.56]], stall: 2.1, post: 4.1 },
        { huts: [[0.9, 0.57], [1.65, 0.55], [4.3, 0.56], [5.05, 0.55]], stall: 3.0, post: 0.05 },
      ][version];
      PLAN.huts.forEach(([a, r], i) => stand('roundHut', a, r, 1.12 + (i % 2) * 0.13, 0.15));
      stand('spiceStall', PLAN.stall, 0.55, 1.2, 0.17);
      stand('totem', PLAN.post, 0.53, 1.15, 0.05);
      for (const d of [-0.42, 0.42]) stand('spiceBaskets', PLAN.stall + d, 0.5, 1, 0.06, rnd() * 6);
      strew([['palm', 5, 0.95, 0.06, true], ['spiceBaskets', 2, 0.85, 0.06, true], ['bush', 5, 0.9, 0.05, true], ['fern', 7, 0.8, 0.03], ['grassTuft', 46, 1, 0.012]]);
    } else {
      // a pirate lair: their stockade and lookout, guns, loot, and a ship they burned
      const PLAN = [
        { fort: 1.6, wreck: 3.35, guns: [0.45, 5.55], loot: 4.6 },
        { fort: 4.4, wreck: 0.4, guns: [3.2, 5.6], loot: 1.7 },
        { fort: 2.9, wreck: 5.2, guns: [1.75, 0.9], loot: 4.1 },
        { fort: 5.6, wreck: 2.5, guns: [0.5, 1.2], loot: 3.8 },
      ][version];
      stand('stockade', PLAN.fort, 0.545, 1.12, 0.22);
      stand('wreck', PLAN.wreck, 0.565, 1.1, 0.16, -PLAN.wreck - Math.PI / 2);
      for (const a of PLAN.guns) stand('cannon', a, 0.56, 1.25, 0.09, facing(a) + Math.PI);
      stand('treasure', PLAN.loot, 0.5, 1.15, 0.09);
      strew([['palm', 4, 1.0, 0.06, true], ['boulder', 5, 0.75, 0.05, true], ['cragLow', 2, 0.6, 0.07, true], ['desertGrass', 18, 1, 0.012], ['dryBush', 7, 1.1, 0.025]]);
      smoke.push(new THREE.Vector3(Math.cos(PLAN.fort) * 0.5, top + 0.1, Math.sin(PLAN.fort) * 0.5));
    }
  }
  return g;
}

// a fog bank: soft clouds drifting low over a tile nobody has found yet
function fogBank(rnd, movers) {
  const g = new THREE.Group();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.4, r = i === 0 ? 0 : 0.35 + rnd() * 0.3;
    const p = mesh(GEO.puff, FOG);
    const sc = 0.75 + rnd() * 0.6;
    p.scale.set(sc, sc * 0.6, sc);
    p.position.set(Math.cos(a) * r, 0.12 + rnd() * 0.18, Math.sin(a) * r);
    p.userData.home = p.position.clone();
    g.add(p);
    movers.push({ kind: 'drift', o: p, phase: rnd() * 6 });
  }
  return g;
}

// a number token's face: the number, its pips, red for 6 and 8
function tokenTexture(n) {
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

// the lake's token and a fishing ground's sign: a fish over the numbers that pay
function fishTexture(nums, round) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = round ? '#e2f3f8' : '#f3e6c4';
  x.beginPath(); x.arc(128, 128, 128, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#2a7fa3'; x.lineWidth = 14;
  x.beginPath(); x.arc(128, 128, 114, 0, Math.PI * 2); x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '84px sans-serif';
  x.fillText('🐟', 128, 82);
  const red = nums.length === 1 && (nums[0] === 6 || nums[0] === 8);
  x.fillStyle = red ? '#b3261e' : '#2b2118';
  if (nums.length === 1) {
    x.font = 'bold 92px Georgia, serif';
    x.fillText(String(nums[0]), 128, 168);
    const p = PIPS[nums[0]];
    for (let i = 0; i < p; i++) { x.beginPath(); x.arc(128 + (i - (p - 1) / 2) * 20, 220, 7, 0, Math.PI * 2); x.fill(); }
  } else {
    x.font = 'bold 52px Georgia, serif';
    x.fillText(nums.slice(0, 2).join('  '), 128, 146);
    x.fillText(nums.slice(2).join(' '), 128, 200);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const RES_ICON = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛰️' };
function signTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#f7f0dc';
  x.beginPath(); x.arc(128, 128, 124, 0, Math.PI * 2); x.fill();
  x.strokeStyle = RES_COLOR[kind] === '#ffffff' ? '#3a2c1d' : RES_COLOR[kind];
  x.lineWidth = 14;
  x.beginPath(); x.arc(128, 128, 112, 0, Math.PI * 2); x.stroke();
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#3a2c1d';
  if (kind === 'any') {
    // a 3:1 harbor takes any three alike: just its rate
    x.font = 'bold 96px Georgia, serif';
    x.fillText('3:1', 128, 132);
  } else {
    x.font = '96px sans-serif';
    x.fillText(RES_ICON[kind], 128, 98);
    x.font = 'bold 64px Georgia, serif';
    x.fillText('2:1', 128, 186);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// glowing spots and their (invisible) touch targets: made once, shared by every island
const GLOW = {
  ring: new THREE.TorusGeometry(0.13, 0.035, 8, 20), ringHit: new THREE.SphereGeometry(0.26, 8, 6),
  bar: new THREE.BoxGeometry(0.07, 0.03, 0.55), barHit: new THREE.BoxGeometry(0.3, 0.3, 0.6),
  hex: new THREE.TorusGeometry(0.62, 0.04, 6, 6), hexHit: new THREE.CylinderGeometry(0.85, 0.85, 0.5, 6),
};

// high: the detailed looks; otherwise the simple old ones (Settings > Graphics quality)
export function buildIsland(world, board, fx = null, high = true) {
  const root = new THREE.Group();
  world.scene.add(root);
  const movers = [];
  const tokens = [];
  const tiles = [];     // hex id -> its group, for pulses
  const faces = [];     // hex id -> its token's face material
  const smoke = [];     // kiln chimneys
  const own = [];       // textures, materials and shapes made for this island alone
  const keep = (x) => { own.push(x); return x; };
  const g = window.BOARD.graph(board.size); // the 3-4 or the 5-6 player island

  // the island's sandy foot, just under the tiles where they meet the sea
  const footGeo = keep(new THREE.CylinderGeometry(R + 0.06, R + 0.16, 0.3, 6));
  const fogs = [];  // hex id -> its fog bank (Seafarers)
  let faceAngle = 0, faceTarget = 0;

  // a sea tile is just a faint hex on the water; a fog tile is a cloud bank over the water
  function waterTile(h, kind) {
    const tile = new THREE.Group();
    tile.position.copy(toWorld(h.x, h.y));
    const line = new THREE.Mesh(GEO.seaLine, SEA_LINE);
    line.position.y = SEA_Y + 0.075;
    line.renderOrder = 1;
    tile.add(line);
    if (kind === 'shoal') shoalTile(tile, h);
    if (kind === 'fog') {
      const bank = fogBank(rand(h.id * 13 + 5), movers);
      bank.position.y = SEA_Y;
      tile.add(bank);
      fogs[h.id] = bank;
    }
    tile.userData = { hex: h.id };
    return tile;
  }

  // Explorers: a shoal is open water with its number afloat in the middle. Fish circle it while
  // there is a catch to be had; without one the sign goes dull.
  const shoals = {};
  function shoalTile(tile, h) {
    const face = keep(new THREE.MeshStandardMaterial({ map: keep(fishTexture([board.tokens[h.id]], true)), roughness: 0.8, emissive: '#ffd36b', emissiveIntensity: 0 }));
    const sign = mesh(keep(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 24)), [mat('#2a7fa3'), face, mat('#2a7fa3')]);
    sign.position.y = SEA_Y + 0.12;
    sign.rotation.y = faceAngle + Math.PI / 2;
    tile.add(sign);
    tokens.push(sign);
    faces[h.id] = face;
    const school = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const f = high ? single('carp') : littleFish('#8fb7c9'), a = (i / 6) * Math.PI * 2;
      school.add(f);
      movers.push({ kind: 'school', o: f, at: a, r: 0.45 + (i % 2) * 0.1, y: SEA_Y + 0.05, phase: i * 1.7 });
    }
    tile.add(school);
    shoals[h.id] = { school, face };
  }
  // full: hex -> is a catch waiting?
  function setShoals(full) {
    for (const [hex, s] of Object.entries(shoals)) { const on = !full || full[hex] !== false; s.school.visible = on; s.face.color.set(on ? '#ffffff' : '#8fa3ab'); }
  }

  // Rivers: hex id -> the points its river follows over the tile
  const streams = new Map();
  for (const r of board.rivers || []) {
    r.hexes.forEach((id, i) => {
      const h = g.hexes[id];
      const at = (e) => ({ x: g.edges[e].x - h.x, z: g.edges[e].y - h.y });
      streams.set(id, { pts: riverLine(i ? at(r.edges[i - 1]) : null, at(r.edges[i])), spring: i === 0, mouth: i === r.hexes.length - 1 });
    });
  }
  // No two tiles of a kind alike: each is turned its own way (by sixths, so it still fits its
  // slab), and what grows on it is dealt afresh for every board, the same after a reload.
  const deal = [...board.terrain.join() + board.tokens.join()].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619), 2166136261);
  const luck = (n) => { let k = Math.imul(deal ^ Math.imul(n + 1, 0x9e3779b1), 0x85ebca6b); k = Math.imul(k ^ (k >>> 13), 0xc2b2ae35); return rand(((k ^ (k >>> 16)) >>> 0) % 233280); };
  // Each kind of tile comes in four versions, dealt out so that no version comes up again
  // before the others have
  const versions = {}, looks = {};
  function versionOf(hex, kind) {
    if (hex in versions) return versions[hex];
    if (!looks[kind] || !looks[kind].length) {
      const rnd = luck([...kind].reduce((n, c) => n * 31 + c.charCodeAt(0), 2000));
      looks[kind] = [0, 1, 2, 3].map((k) => [rnd(), k]).sort((a, b) => a[0] - b[0]).map(([, k]) => k);
    }
    return (versions[hex] = high ? looks[kind].shift() : 0);
  }
  const SIXTH = Math.PI / 3, turns = {}, dealt = {};
  // tile coordinates as they are on land turned by `turn`, and back again
  const turned = (pts, turn) => pts.map((p) => ({ x: p.x * Math.cos(turn) - p.z * Math.sin(turn), z: p.x * Math.sin(turn) + p.z * Math.cos(turn) }));
  const ROBBER = { x: 0.45, z: 0 }, MERCHANT = { x: 0.06, z: 0.52 }; // where they stand before the turn
  function turnOf(hex, kind = board.terrain[hex]) {
    if (hex in turns) return turns[hex];
    if (!high) return (turns[hex] = 0);
    if (!dealt[kind]) {
      const rnd = luck([...kind].reduce((n, c) => n * 31 + c.charCodeAt(0), 1000));
      dealt[kind] = [0, 1, 2, 3, 4, 5].map((k) => [rnd(), k]).sort((a, b) => a[0] - b[0]).map(([, k]) => k);
    }
    const deck = dealt[kind], s = streams.get(hex);
    // with a river, a turn that keeps the robber's and the merchant's feet dry if there is one
    const wet = (k) => (s ? [ROBBER, MERCHANT].filter((q) => { const [a] = turned([q], -k * SIXTH); return Math.min(...s.pts.map((p) => Math.hypot(p.x - a.x, p.z - a.z))) < 0.16; }).length : 0);
    const k = deck.reduce((best, c) => (wet(c) < wet(best) ? c : best));
    deck.splice(deck.indexOf(k), 1);
    deck.push(k); // more tiles of a kind than ways to turn: go round again
    return (turns[hex] = k * SIXTH);
  }
  board.terrain.forEach((kind, hex) => { if (window.BOARD.isLand(kind)) { turnOf(hex, kind); versionOf(hex, kind); } });
  function standing(hex, spot, h) {
    const [a] = turned([spot], -(turns[hex] || 0)), p = hexPos(hex, h);
    p.x += a.x; p.z += a.z;
    return p;
  }
  // beside the token, so the number still shows
  const robberPos = (hex, h) => standing(hex, ROBBER, h);
  const merchantPos = (hex, h) => standing(hex, MERCHANT, h);

  // everything standing in a river's way is moved aside, or left out
  function makeWay(tile, group, near, clear, wasMovers, wasSmoke) {
    const grazing = new Set(movers.slice(wasMovers).filter((m) => m.kind === 'graze').map((m) => m.o));
    const gap = ['mountains', 'hills'].includes(board.terrain[tile.userData.hex]) ? 0.2 : 0.15;
    const CROP = ['wheat', 'stubble', 'grassTuft', 'stoneWall', 'railFence', 'fieldGate'];
    // the room each building and farm piece needs round it
    const ROOM = { windmill: 0.12, barn: 0.14, haystack: 0.09, logPile: 0.12, hayCart: 0.1, bale: 0.07, stook: 0.06, scarecrow: 0.05, kiln: 0.12, clayPit: 0.12, dryingShed: 0.12, shelter: 0.12, trough: 0.07 }, stood = [];
    for (const o of group.children.slice()) {
      if (grazing.has(o)) continue;
      if (o.userData.mill) { if (o.userData.mill.parent) hang(o); else group.remove(o); continue; }
      if (CROP.includes(o.userData.model)) {
        // crops, grass and walls aren't moved: there are just none in the river, or where something now stands
        if (near(o.position.x, o.position.z) < 0.115 || (!o.userData.wall && stood.some((q) => Math.hypot(q.x - o.position.x, q.z - o.position.z) < q.room))) group.remove(o);
        continue;
      }
      const p = clear(o.position.x, o.position.z, ['log', 'logPile'].includes(o.userData.model) ? 0.21 : gap);
      // one moved onto another is left out
      const room = ROOM[o.userData.model];
      if (!p || (room && stood.some((q) => (p.d || q.d) && Math.hypot(q.x - p.x, q.z - p.z) < q.room + room))) { group.remove(o); continue; }
      if (room) stood.push({ ...p, room });
      else if (o.userData.model === 'leafyRound') stood.push({ ...p, room: 0.05 }); // sheep go round a tree
      o.position.x = p.x; o.position.z = p.z; o.rotation.y -= p.d;
    }
    for (const v of smoke.slice(wasSmoke)) { const p = clear(v.x, v.z, gap); if (p) { v.x = p.x; v.z = p.z; } }
    // sheep keep to one bank
    for (const m of movers.slice(wasMovers)) {
      if (m.kind !== 'graze') continue;
      const lamb = m.o.scale.x < 0.7;
      const p = clear(Math.cos(m.at) * m.r, Math.sin(m.at) * m.r, 0.2, (x, z) => lamb || stood.every((q) => Math.hypot(q.x - x, q.z - z) > q.room + 0.1));
      if (!p) { group.remove(m.o); continue; }
      m.swing = 0.12; m.at = Math.atan2(p.z, p.x);
      m.o.position.x = p.x; m.o.position.z = p.z;
      stood.push({ ...p, room: lamb ? 0 : 0.1 });
    }
  }

  // the water itself, with sandy banks, and everything standing in its way moved aside
  function layStream(tile, group, s, wasMovers, wasSmoke) {
    const course = turned(s.pts, group.rotation.y);
    const near = (x, z) => Math.min(...course.map((p) => Math.hypot(p.x - x, p.z - z)));
    // turn a spot round the token until it is clear of the water
    const clear = (x, z, gap, free = () => true) => {
      const r = Math.hypot(x, z), a = Math.atan2(z, x);
      for (let k = 0; k < 36; k++) {
        const d = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.175;
        const p = [Math.cos(a + d) * r, Math.sin(a + d) * r];
        if (near(...p) > gap && free(...p)) return { x: p[0], z: p[1], d };
      }
      return null;
    };
    if (high) makeWay(tile, group, near, clear, wasMovers, wasSmoke);
    else classicClear(group, board.terrain[tile.userData.hex] === 'mountains', near, clear, movers.slice(wasMovers), smoke.slice(wasSmoke));
    const last = s.pts[s.pts.length - 1];
    const pts = s.pts.slice();
    if (s.mouth) {
      // out over the beach and into the sea, a little wider
      const l = Math.hypot(last.x, last.z);
      const out = (k, y, w) => ({ x: last.x * (1 + k / l), z: last.z * (1 + k / l), y, w });
      pts.push(out(0.05, FRAME_H - 0.055, 1.1), out(0.13, SEA_Y + 0.06, 1.35), out(0.24, SEA_Y + 0.02, 1.6));
    }
    const bank = mesh(keep(ribbon(s.pts, 0.095, 0.004)), BANK, false);
    const water = mesh(keep(ribbon(pts, 0.066, 0.009)), high && s.mouth ? MOUTH : RIVER, false);
    tile.add(bank, water);
    if (s.spring) {
      for (const [gg, m, r, y] of [[GEO.pit, BANK, 0.75, 0.005], [GEO.pit, WATER, 0.55, 0.011]]) {
        const pool = mesh(gg, m, false);
        pool.position.set(s.pts[0].x, TILE_H - 0.05 + y, s.pts[0].z);
        pool.scale.setScalar(r);
        tile.add(pool);
      }
    }
  }

  // Caravans: tents where the camels set out
  function camp(tile, turn) {
    const cloth = ['#c8452f', '#e9d9b0', '#2f7f8f'];
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 6 + (i * Math.PI * 2) / 3 + 0.5 - turn;
      const tent = mesh(GEO.tent, mat(cloth[i]));
      tent.position.set(Math.cos(a) * 0.62, TILE_H - 0.05 + 0.085, Math.sin(a) * 0.62);
      tent.rotation.y = a;
      tile.add(tent);
    }
  }

  const ground = high ? groundMat : classicGround;
  function landTile(h, kind) {
    const tile = new THREE.Group();
    tile.position.copy(toWorld(h.x, h.y));
    // a cream board frame with an engraved line, and the terrain slab standing in it
    const frame = mesh(GEO.frame, [mat('#cdb287'), mat('#ead6ad'), mat('#cdb287')]);
    frame.position.y = FRAME_H / 2 - 0.05;
    tile.add(frame);
    const groove = mesh(GEO.groove, mat('#a8845a'), false);
    groove.position.y = FRAME_H - 0.05;
    tile.add(groove);
    const version = versionOf(h.id, kind), soil = ground(kind, version);
    const body = mesh(GEO.slab, [mat(TERRAIN[kind].side), soil, mat(TERRAIN[kind].side)]);
    body.position.y = TILE_H / 2 - 0.05;
    tile.add(body);
    const foot = mesh(footGeo, mat('#d9c48e'), false);
    foot.position.y = -0.2;
    tile.add(foot);
    const before = smoke.length, moversBefore = movers.length;
    const turn = turnOf(h.id, kind);
    const land = high ? scenery(kind, luck(h.id), TILE_H - 0.05, movers, smoke, version) : classicScenery(kind, rand(h.id * 7 + 3), TILE_H - 0.05, movers, smoke);
    land.rotation.y = body.rotation.y = turn;
    tile.add(land);
    tile.userData = { hex: h.id };
    if (streams.has(h.id)) layStream(tile, land, streams.get(h.id), moversBefore, before);
    const course = streams.has(h.id) && turned(streams.get(h.id).pts, turn);
    const dry = (x, z) => (course ? Math.min(...course.map((p) => Math.hypot(p.x - x, p.z - z))) : 9);
    for (const m of settle(land, TILE_H - 0.05, soil, { slab: SLAB, token: board.tokens[h.id] || kind === 'lake' ? 0.33 : -1, dry, level })) keep(m.geometry);
    for (const m of movers.slice(moversBefore)) m.rise = land.userData.rise;
    plant(land).forEach(keep);
    if (board.camp === h.id) camp(tile, turn);
    if (kind === 'lake') {
      const tok = mesh(GEO.token, [mat('#d8c9a3'), keep(new THREE.MeshStandardMaterial({ map: keep(fishTexture(window.BOARD.FISH.lake)), roughness: 0.7 })), mat('#d8c9a3')]);
      tok.position.y = TILE_H - 0.03;
      tile.add(tok);
      tokens.push(tok);
      tok.rotation.y = faceAngle + Math.PI / 2;
    }
    for (let k = before; k < smoke.length; k++) { smoke[k].applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(tile.position); smoke[k].hex = h.id; smoke[k].next = luck(h.id + 500)() * 4; }
    tiles[h.id] = tile;
    const n = board.tokens[h.id];
    if (n) {
      const face = keep(new THREE.MeshStandardMaterial({ map: keep(tokenTexture(n)), roughness: 0.7, emissive: '#ffd36b', emissiveIntensity: 0 }));
      faces[h.id] = face;
      const tok = mesh(GEO.token, [mat('#d8c9a3'), face, mat('#d8c9a3')]);
      tok.position.y = TILE_H - 0.03;
      tile.add(tok);
      tokens.push(tok);
      tok.rotation.y = faceAngle + Math.PI / 2;
    }
    return tile;
  }

  function makeTile(h) {
    const kind = board.terrain[h.id];
    const tile = window.BOARD.isLand(kind) ? landTile(h, kind) : waterTile(h, kind);
    tiles[h.id] = tile;
    root.add(tile);
    return tile;
  }
  for (const h of g.hexes) makeTile(h);

  // Seafarers: the fog lifts off a tile. Its clouds are handed back (still in the scene) for
  // a cutscene to blow away, then pass them to dropFog; the tile is built at once.
  function reveal(hex, terrain, token) {
    const h = g.hexes[hex];
    board.terrain[hex] = terrain;
    board.tokens[hex] = token;
    const old = tiles[hex];
    const fog = fogs[hex] || null;
    fogs[hex] = null;
    if (fog) { const at = new THREE.Vector3(); fog.getWorldPosition(at); root.add(fog); fog.position.copy(at); }
    if (old) {
      root.remove(old);
      old.traverse((o) => { const i = tokens.indexOf(o); if (i >= 0) tokens.splice(i, 1); });
    }
    for (let i = movers.length - 1; i >= 0; i--) {
      let o = movers[i].o, inOld = false;
      while (o) { if (o === old) { inOld = true; break; } o = o.parent; }
      if (inOld) movers.splice(i, 1);
    }
    for (let i = smoke.length - 1; i >= 0; i--) if (smoke[i].hex === hex) smoke.splice(i, 1);
    const tile = makeTile(h);
    return { tile, fog };
  }
  function dropFog(fog) {
    if (!fog) return;
    root.remove(fog);
    for (let i = movers.length - 1; i >= 0; i--) if (movers[i].o.parent === fog) movers.splice(i, 1);
  }

  // harbors: a round sign in the water whose rim touches the coast between the two corners
  // that can use it; each of those corners is marked with a coloured disc
  const SIGN_R = 0.33, signs = [];
  const markGeo = keep(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16));
  g.harborSpots.forEach((spot, i) => {
    const kind = board.harbors[i];
    const e = g.edges[spot.edge];
    const [va, vb] = e.v.map((id) => g.vertices[id]);
    // the coast's outward normal: perpendicular to the edge, away from the island's middle
    let nx = -(vb.y - va.y), ny = vb.x - va.x;
    const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    if (nx * e.x + ny * e.y < 0) { nx = -nx; ny = -ny; }
    const color = kind === 'any' ? '#f2ead6' : RES_COLOR[kind];
    for (const v of [va, vb]) {
      // the corner's marker sits on the frame, under any settlement built there
      const mark = mesh(markGeo, mat(color), false);
      mark.position.copy(toWorld(v.x, v.y, PIECE_Y + 0.005));
      root.add(mark);
    }
    const dock = new THREE.Group();
    dock.position.copy(toWorld(e.x + nx * (SIGN_R + 0.01), e.y + ny * (SIGN_R + 0.01), -0.02));
    signs.push({ x: dock.position.x, z: dock.position.z, r: SIGN_R + 0.2 });
    const sign = mesh(keep(new THREE.CylinderGeometry(SIGN_R, SIGN_R, 0.04, 24)), [mat('#5b4026'), keep(new THREE.MeshStandardMaterial({ map: keep(signTexture(kind)), roughness: 0.8 })), mat('#5b4026')]);
    sign.position.set(0, 0.07, 0);
    dock.add(sign);
    const pole = mesh(GEO.post, mat('#5b4026'));
    pole.position.y = -0.02;
    dock.add(pole);
    tokens.push(sign);
    root.add(dock);
  });

  // Fishermen: each fishing ground is a sign in the water with floats strung along the two
  // coast edges whose corners it pays
  for (const ground of board.grounds || []) {
    const outward = (id) => {
      const e = g.edges[id], h = g.hexes[e.hexes.find((x) => g.home[x])];
      const l = Math.hypot(e.x - h.x, e.y - h.y);
      return { e, x: (e.x - h.x) / l, y: (e.y - h.y) / l };
    };
    const sides = ground.edges.map(outward);
    let nx = sides[0].x + sides[1].x, ny = sides[0].y + sides[1].y;
    const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    for (const s of sides) {
      const [a, b] = s.e.v.map((v) => g.vertices[v]);
      for (let k = 0.14; k < 0.9; k += 0.24) {
        const f = mesh(GEO.float, mat(Math.round(k * 100) % 48 === 14 ? '#e2553f' : '#f6f1e4'), false);
        f.position.copy(toWorld(a.x + (b.x - a.x) * k + s.x * 0.17, a.y + (b.y - a.y) * k + s.y * 0.17, SEA_Y + 0.07));
        root.add(f);
        movers.push({ kind: 'bob', o: f, y: f.position.y, phase: k * 9 });
      }
    }
    const mid = g.vertices[ground.v[1]];
    const at = toWorld(mid.x + nx * 0.52, mid.y + ny * 0.52, SEA_Y + 0.12);
    const sign = mesh(keep(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 24)), [mat('#2a7fa3'), keep(new THREE.MeshStandardMaterial({ map: keep(fishTexture([ground.token], true)), roughness: 0.8 })), mat('#2a7fa3')]);
    sign.position.copy(at);
    root.add(sign);
    tokens.push(sign);
    const f = (high ? single('carp') : littleFish('#8fb7c9'));
    f.position.set(at.x + nx * 0.42, 0, at.z + ny * 0.42);
    root.add(f);
    movers.push({ kind: 'leap', o: f, base: SEA_Y, high: 0.22, phase: ground.token * 1.7, turn: ground.token });
  }

  // ---- glowing spots ----------------------------------------------------------------
  const glow = new THREE.Group();
  root.add(glow);
  const hits = [];
  const glowMat = new THREE.MeshBasicMaterial({ color: '#fff4b0', transparent: true, opacity: 0.85, depthWrite: false });
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const selMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1, depthWrite: false });
  let glowing = { kind: null, ids: [], at: null };

  function vertexPos(id, h = TILE_H - 0.04) { const v = g.vertices[id]; return toWorld(v.x, v.y, h); }
  function edgePos(id, h = TILE_H - 0.04) { const e = g.edges[id]; return toWorld(e.x, e.y, h); }
  function hexPos(id, h = TILE_H - 0.04) { const x = g.hexes[id]; return toWorld(x.x, x.y, h); }
  function edgeAngle(id) {
    const [a, b] = g.edges[id].v.map((v) => g.vertices[v]);
    return Math.atan2(b.x - a.x, b.y - a.y);
  }

  // taken: is a piece standing on that corner? (its ring goes round the piece, not under it)
  // tone: a TV shows the spot a piece is held over bigger, in this color
  function setGlow(kind, ids, at = null, taken = null, tone = null) {
    selMat.color.set(tone || '#ffffff');
    glow.clear();
    hits.length = 0;
    glowing = { kind, ids: ids || [], at };
    if (!kind) return;
    for (const id of glowing.ids) {
      const sel = Array.isArray(at) ? at.includes(id) : id === at; // (the building window: several picked at once)
      let marker, hit;
      if (kind === 'vertex') {
        marker = new THREE.Mesh(GLOW.ring, sel ? selMat : glowMat);
        marker.rotation.x = Math.PI / 2;
        const wide = !!taken && taken(id);
        marker.position.copy(vertexPos(id, TILE_H + (wide ? 0.06 : 0.02)));
        if (wide) marker.scale.set(2.1, 2.1, 1.4);
        hit = new THREE.Mesh(GLOW.ringHit, pickMat);
        hit.position.copy(marker.position);
      } else if (kind === 'edge') {
        marker = new THREE.Mesh(GLOW.bar, sel ? selMat : glowMat);
        marker.position.copy(edgePos(id, TILE_H + 0.02));
        marker.rotation.y = edgeAngle(id);
        hit = new THREE.Mesh(GLOW.barHit, pickMat);
        hit.position.copy(marker.position);
        hit.rotation.y = marker.rotation.y;
      } else {
        marker = new THREE.Mesh(GLOW.hex, sel ? selMat : glowMat);
        marker.rotation.x = Math.PI / 2;
        marker.rotation.z = Math.PI / 6;
        marker.position.copy(hexPos(id, TILE_H + 0.02));
        hit = new THREE.Mesh(GLOW.hexHit, pickMat);
        hit.position.copy(hexPos(id, TILE_H));
      }
      if (sel && tone) marker.scale.multiplyScalar(kind === 'hex' ? 1.06 : 1.5);
      marker.userData = { sel };
      glow.add(marker);
      hit.userData = { kind, id };
      glow.add(hit);
      hits.push(hit);
    }
  }

  const ray = new THREE.Raycaster();
  // what glowing spot is under a screen point (pixels in the canvas)
  function pick(px, py) {
    if (!hits.length) return null;
    const r = world.canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1), world.camera);
    const hit = ray.intersectObjects(hits, false)[0];
    return hit ? hit.object.userData : null;
  }

  // a roll: the tiles showing that number pulse
  const pulses = new Map();
  function pulse(hexes) {
    for (const h of hexes) pulses.set(h, world.time);
    if (hexes.length) world.wake(1.8);
  }

  // Cities & Knights' Inventor: two tiles' numbers change places. The tokens rise, cross and settle.
  const swaps = [];
  function swap(a, b) {
    const two = [a, b].map((h) => ({ tile: tiles[h], face: faces[h], disc: tiles[h] && tiles[h].children.find((o) => tokens.includes(o)) }));
    if (!two[0].disc || !two[1].disc) return;
    const [p, q] = two;
    [faces[a], faces[b]] = [q.face, p.face];
    for (const [x, to] of [[p, q], [q, p]]) {
      const home = x.disc.position.clone(), from = home.clone().add(x.tile.position).sub(to.tile.position);
      to.tile.add(x.disc);
      swaps.push({ disc: x.disc, from, to: home, start: world.time });
    }
    world.wake(1.6);
  }

  // tokens and signs turn to face whoever's turn it is
  // (an angle on the board, 0 = toward +z)
  function face(angle) { faceTarget = angle; }

  const off = world.onFrame((t, dt) => {
    breeze.value = t;
    riverTex.offset.y = (-t * 0.22) % 1;
    glintTex.offset.set((t * 0.012 + Math.sin(t * 0.21) * 0.02) % 1, (t * 0.007) % 1);
    FOG.emissiveIntensity = 0.45 * world.dim.g; // the banks don't shine at night
    for (const m of movers) {
      if (m.kind === 'bob') { m.o.position.y = m.y + Math.sin(t * 1.5 + m.phase) * 0.015; continue; }
      if (m.kind === 'leap') {
        // a fish leaps clear of the water every few seconds
        const a = ((t + m.phase * 3) % 7) / 0.9;
        m.o.visible = a < 1;
        if (a < 1) { m.o.position.y = m.base - 0.03 + Math.sin(a * Math.PI) * m.high; m.o.rotation.set(0, m.turn, (0.5 - a) * 2); }
        continue;
      }
      if (m.kind === 'school') {
        // round and round the sign, now and then breaking the surface
        const a = m.at + t * 0.45, up = Math.max(0, Math.sin(t * 1.1 + m.phase) - 0.7) * 0.3;
        m.o.position.set(Math.cos(a) * m.r, m.y + up, Math.sin(a) * m.r);
        m.o.rotation.set(0, -a - Math.PI / 2, Math.sin(t * 6 + m.phase) * 0.08);
        continue;
      }
      if (!high && classicMove(m, t)) continue;
      if (m.kind === 'sway') m.o.rotation.z = Math.sin(t * 1.3 + m.phase) * 0.05;
      else if (m.kind === 'mill') m.o.rotation.z = -m.phase - t * m.speed;
      else if (m.kind === 'graze') {
        // amble to one end of its stretch, stop there with its head down, turn and amble back
        const q = t * m.speed + m.phase, c = Math.cos(q), far = Math.sin(q) > 0;
        const a = m.at + Math.max(-1, Math.min(1, Math.sin(q) * 1.5)) * m.swing;
        const walking = Math.min(1, Math.max(0, (Math.abs(c) - 0.72) * 12)), turned = Math.min(1, Math.max(0, 0.5 - c * (far ? 2.5 : -2.5)));
        const x = Math.cos(a) * m.r, z = Math.sin(a) * m.r;
        m.o.position.set(x, m.top + (m.rise ? m.rise(x, z) : 0) + walking * Math.abs(Math.sin(t * 5 + m.phase)) * 0.005, z);
        m.o.rotation.y = -a + Math.PI * (turned * turned * (3 - 2 * turned) + (far ? 0 : 1));
        m.head.rotation.x = (1 - walking) * Math.min(1, Math.abs(Math.abs(c) - 0.36) * 8) * (0.95 + Math.sin(t * 3 + m.phase) * 0.08);
      } else if (m.kind === 'roll') {
        // across the tile now and then, tumbling
        const c = (t * 0.09 + m.phase) % 1;
        const on = c < 0.45;
        m.o.visible = on;
        if (on) { const a = c / 0.45; m.o.position.x = -0.62 + a * 1.24; m.o.position.z = 0.34 + Math.sin(a * 9) * 0.03; m.o.position.y = m.top + 0.045 + (m.rise ? m.rise(m.o.position.x, m.o.position.z) : 0) + Math.abs(Math.sin(a * 22)) * 0.015; m.o.rotation.z = -a * 27; }
      } else if (m.kind === 'twinkle') {
        m.o.scale.setScalar((m.size || 1) * (1 + Math.max(0, Math.sin(t * 2.3 + m.phase * 3)) * 0.35));
      } else if (m.kind === 'rock') {
        // a boat at rest on the water
        m.o.position.y = m.y + Math.sin(t * 1.1 + m.phase) * 0.0025;
        m.o.rotation.set(Math.sin(t * 0.9 + m.phase) * 0.05, m.turn + Math.sin(t * 0.23 + m.phase) * 0.12, Math.sin(t * 0.7 + m.phase * 2) * 0.025);
      } else if (m.kind === 'paddle') {
        // a duck swimming to and fro, coming about at each end
        const q = t * m.speed + m.phase, c = Math.cos(q), a = m.at + Math.sin(q) * m.swing, k = Math.min(1, Math.max(0, 0.5 + c * 2.2)), way = k * k * (3 - 2 * k);
        m.o.position.set(Math.cos(a) * m.r, m.y + Math.sin(t * 2.2 + m.phase) * 0.0015, Math.sin(a) * m.r);
        m.o.rotation.y = -a + Math.PI * (0.5 - way);
      } else if (m.kind === 'drift') {
        const h = m.o.userData.home;
        m.o.position.x = h.x + Math.sin(t * 0.35 + m.phase) * 0.06;
        m.o.position.z = h.z + Math.cos(t * 0.3 + m.phase) * 0.06;
        m.o.position.y = h.y + Math.sin(t * 0.6 + m.phase) * 0.02;
      }
    }
    // each kiln smokes now and then, in its own time
    for (const p of fx ? smoke : []) {
      if (t < p.next) continue;
      p.next = t + 0.8 + Math.random();
      fx.puff(p, { vx: 0.03, vy: 0.14, life: 2.2, from: 0.03, to: 0.16, alpha: 0.4, color: '#d9d4cc' });
    }
    // tiles whose number came up rise and glow
    for (const [hex, start] of pulses) {
      const a = (t - start) / 1.6;
      if (!tiles[hex]) { pulses.delete(hex); continue; }
      if (a >= 1) { tiles[hex].position.y = 0; if (faces[hex]) faces[hex].emissiveIntensity = 0; pulses.delete(hex); continue; }
      tiles[hex].position.y = Math.sin(Math.min(1, a * 2) * Math.PI) * 0.08;
      if (faces[hex]) faces[hex].emissiveIntensity = 0.9 * Math.sin(a * Math.PI);
    }
    for (let i = swaps.length - 1; i >= 0; i--) {
      const w = swaps[i], a = Math.min(1, Math.max(0, (t - w.start) / 1.3)), e = a < 0.5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2;
      w.disc.position.lerpVectors(w.from, w.to, e);
      w.disc.position.y += Math.sin(a * Math.PI) * (0.7 + i * 0.12);
      if (a >= 1) swaps.splice(i, 1);
    }
    glowMat.opacity = 0.55 + 0.4 * Math.sin(t * 5);
    // turn tokens smoothly the short way round
    let d = faceTarget - faceAngle;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    faceAngle += d * Math.min(1, dt * 4);
    for (const tok of tokens) tok.rotation.y = faceAngle + Math.PI / 2;
  });

  // take this island off the table (a new game builds a fresh one)
  function dispose() {
    off();
    world.scene.remove(root);
    for (const x of own) x.dispose();
  }

  // where two raiders stand on a tile: across the token from the robber's spot, or as near
  // to that as the river leaves dry
  function raiderPos(hex, i) {
    const s = streams.get(hex), R1 = 0.49, apart = 0.36;
    const dry = (a) => !s || Math.min(...s.pts.map((p) => Math.hypot(p.x - Math.cos(a) * R1, p.z - Math.sin(a) * R1))) > 0.15;
    const from = Math.PI - (turns[hex] || 0);
    let at = from;
    for (let k = 0; k < 24; k++) {
      const a = from + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.175;
      if (dry(a - apart) && dry(a + apart)) { at = a; break; }
    }
    const p = hexPos(hex, TILE_H - 0.05), a = at + (i ? apart : -apart);
    p.x += Math.cos(a) * R1; p.z += Math.sin(a) * R1;
    return p;
  }

  // Explorers: where the next caravel lies on a tile, given the others' berths there: the
  // roomiest of a ring of places, clear of harbor signs, a shoal's number and the pirate
  function berth(hex, others, pirate) {
    const mid = hexPos(hex, -0.05), blocks = signs.filter((s) => Math.hypot(s.x - mid.x, s.z - mid.z) < 1.3);
    if (pirate) blocks.push({ x: mid.x, z: mid.z, r: 0.62 });
    else if (board.terrain[hex] === 'shoal') blocks.push({ x: mid.x, z: mid.z, r: 0.5 });
    for (const p of others) blocks.push({ x: p.x, z: p.z, r: 0.46 });
    let best = mid, least = Infinity;
    for (const [r, n] of [[0, 1], [0.24, 12], [0.46, 12], [0.6, 12]]) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3, x = mid.x + Math.cos(a) * r, z = mid.z + Math.sin(a) * r;
      const cost = blocks.reduce((c, b) => c + Math.max(0, b.r - Math.hypot(b.x - x, b.z - z)), r * 0.12);
      if (cost < least - 1e-6) { least = cost; best = new THREE.Vector3(x, mid.y, z); }
    }
    return best;
  }
  // where the i-th crew stands on a lair or in a village (at most 6, round the middle)
  function crewPos(hex, i) {
    const p = hexPos(hex, TILE_H - 0.05), a = Math.PI / 2 + [0, 2, 4, 1, 3, 5][i % 6] * (Math.PI / 3);
    p.x += Math.cos(a) * 0.21; p.z += Math.sin(a) * 0.21;
    return p;
  }

  // the way to step off the middle of an edge to stay on dry land (either way, inland)
  function landSide(id) {
    const e = g.edges[id];
    const dry = e.hexes.filter((x) => window.BOARD.isLand(board.terrain[x]));
    const h = g.hexes[dry[0] === undefined ? e.hexes[0] : dry[0]];
    const k = (dry.length > 1 ? 0.1 : 0.07) / (Math.hypot(h.x - e.x, h.y - e.y) || 1);
    return { x: (h.x - e.x) * k, z: (h.y - e.y) * k };
  }

  // where a ship floats on an edge: on the water, nudged off the coast toward the sea side
  function shipPos(id, h = SEA_Y + 0.05) {
    const e = g.edges[id];
    const wet = e.hexes.filter((x) => !window.BOARD.isLand(board.terrain[x]));
    let dx = 0, dy = 0;
    if (e.hexes.length === 2 && wet.length === 1) { const w = g.hexes[wet[0]]; dx = w.x - e.x; dy = w.y - e.y; }
    else if (e.hexes.length === 1) { const w = g.hexes[e.hexes[0]]; dx = e.x - w.x; dy = e.y - w.y; }
    const d = Math.hypot(dx, dy) || 1;
    const k = dx || dy ? 0.2 / d : 0;
    return toWorld(e.x + dx * k, e.y + dy * k, h);
  }

  return { root, board, dispose, pulse, swap, tiles, vertexPos, edgePos, hexPos, edgeAngle, shipPos, landSide, raiderPos, robberPos, merchantPos, berth, crewPos, setShoals, setGlow, pick, face, reveal, dropFog, get glowing() { return glowing; } };
}
