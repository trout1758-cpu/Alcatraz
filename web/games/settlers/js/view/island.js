// Settlers — the island: hex tiles with little low-poly scenery, number tokens,
// harbors, and the glowing spots a player can tap.
import * as THREE from '../vendor/three.module.min.js';
import { toWorld } from './world.js';

const G = () => window.BOARD.GRAPH;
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
};
// painted ground for each terrain: a base colour with soft blotches and, for sand, swirling
// dune streaks. Drawn once per terrain and shared.
const PAINT = {
  forest: { base: '#4e7f34', spots: ['#5d8f3c', '#40702c', '#7a8a3e', '#6b5a35'], n: 90 },
  pasture: { base: '#8cc65a', spots: ['#9ad466', '#7cb94f', '#a6d873'], n: 70 },
  fields: { base: '#d9b54a', spots: ['#e6c45a', '#c9a23c', '#a8913f'], n: 50 },
  hills: { base: '#b9653c', spots: ['#c97447', '#a65532', '#8f4a2c'], n: 60 },
  mountains: { base: '#8a8f94', spots: ['#9aa0a6', '#7a7f85', '#6d7a5c'], n: 60 },
  desert: { base: '#e6a75a', spots: ['#f0bd72', '#d8924a'], n: 20, swirl: true },
};
const paintCache = new Map();
function groundTexture(kind) {
  if (paintCache.has(kind)) return paintCache.get(kind);
  const P = PAINT[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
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
  if (P.swirl) {
    // dune ridges: light crests with a darker lee side
    for (let i = 0; i < 9; i++) {
      const y0 = 10 + i * 28 + rnd() * 10, amp = 10 + rnd() * 14, f = 0.02 + rnd() * 0.02, ph = rnd() * 6;
      for (const [dy, col, w, a] of [[0, '#fbd28c', 7, 0.7], [6, '#c9813f', 4, 0.35]]) {
        x.globalAlpha = a; x.strokeStyle = col; x.lineWidth = w;
        x.beginPath();
        for (let px = 0; px <= 256; px += 4) { const py = y0 + dy + Math.sin(px * f + ph) * amp; if (px) x.lineTo(px, py); else x.moveTo(px, py); }
        x.stroke();
      }
    }
  }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  paintCache.set(kind, t);
  return t;
}
const groundMats = new Map();
function groundMat(kind) {
  if (!groundMats.has(kind)) groundMats.set(kind, new THREE.MeshStandardMaterial({ map: groundTexture(kind), roughness: 0.95 }));
  return groundMats.get(kind);
}

const RES_COLOR = { wood: '#2f6b2c', brick: '#b5532e', wool: '#e9f3d8', grain: '#e7bf3a', ore: '#7c8592', any: '#ffffff' };
const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

// the same scenery every time for the same hex
function rand(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

const mats = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, flatShading: true }, opts)));
  return mats.get(key);
}
function mesh(geo, m, shadow = true) {
  const o = new THREE.Mesh(geo, m);
  o.castShadow = shadow;
  o.receiveShadow = true;
  return o;
}

const GEO = {
  frame: new THREE.CylinderGeometry(R, R, FRAME_H, 6),
  groove: (() => { const t = new THREE.TorusGeometry(R - 0.06, 0.008, 3, 6); t.rotateX(Math.PI / 2); t.rotateY(Math.PI / 2); return t; })(),
  slab: new THREE.CylinderGeometry(SLAB, SLAB, TILE_H, 6),
  tier: new THREE.ConeGeometry(0.1, 0.17, 7),
  blob: new THREE.IcosahedronGeometry(0.075, 1),
  log: (() => { const l = new THREE.CylinderGeometry(0.025, 0.028, 0.3, 7); l.rotateZ(Math.PI / 2); return l; })(),
  fern: new THREE.ConeGeometry(0.05, 0.03, 5),
  stone: new THREE.DodecahedronGeometry(0.06, 0),
  block: new THREE.CylinderGeometry(0.075, 0.09, 0.09, 6),
  tuft: new THREE.ConeGeometry(0.018, 0.05, 4),
  tuftBig: (() => { const g = new THREE.ConeGeometry(0.03, 0.12, 5); g.translate(0, 0.02, 0); return g; })(),
  terrace: new THREE.CylinderGeometry(0.3, 0.33, 0.05, 7),
  trunk: new THREE.CylinderGeometry(0.025, 0.035, 0.12, 5),
  cone: new THREE.ConeGeometry(0.11, 0.3, 6),
  sheep: new THREE.BoxGeometry(0.11, 0.08, 0.16),
  head: new THREE.BoxGeometry(0.05, 0.05, 0.06),
  wheat: new THREE.BoxGeometry(0.035, 0.12, 0.5),
  mound: new THREE.SphereGeometry(0.16, 7, 5),
  rock: new THREE.ConeGeometry(0.22, 0.45, 5),
  snow: new THREE.ConeGeometry(0.085, 0.13, 5),
  brick: new THREE.BoxGeometry(0.08, 0.04, 0.05),
  dune: new THREE.SphereGeometry(0.2, 8, 5),
  cactus: new THREE.CylinderGeometry(0.025, 0.03, 0.16, 6),
  token: new THREE.CylinderGeometry(0.33, 0.33, 0.04, 24),
  plank: new THREE.BoxGeometry(0.5, 0.04, 0.22),
  post: new THREE.CylinderGeometry(0.02, 0.02, 0.18, 5),
  cone2: new THREE.ConeGeometry(0.085, 0.2, 6),
  round: new THREE.IcosahedronGeometry(0.11, 0),
  leg: new THREE.BoxGeometry(0.022, 0.05, 0.022),
  flower: new THREE.SphereGeometry(0.018, 5, 4),
  rail: new THREE.BoxGeometry(0.32, 0.018, 0.018),
  bale: (() => { const b = new THREE.CylinderGeometry(0.055, 0.055, 0.11, 10); b.rotateZ(Math.PI / 2); return b; })(),
  pit: (() => { const c = new THREE.CircleGeometry(0.15, 10); c.rotateX(-Math.PI / 2); return c; })(),
  kiln: new THREE.CylinderGeometry(0.05, 0.07, 0.12, 8),
  kilnTop: new THREE.ConeGeometry(0.05, 0.06, 8),
  mine: new THREE.BoxGeometry(0.12, 0.1, 0.04),
  arm: new THREE.CylinderGeometry(0.016, 0.016, 0.07, 5),
  weed: new THREE.IcosahedronGeometry(0.045, 0),
  bush: new THREE.IcosahedronGeometry(0.06, 0),
};

// a rocky peak: a squashed, jittered low-poly ball coloured by height (snow on top).
// A few shapes are made once and shared.
const crags = [];
function crag(i) {
  if (crags[i]) return crags[i];
  const r = rand(i * 13 + 5);
  const geo = new THREE.ConeGeometry(0.3, 0.62, 7, 3).toNonIndexed();
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const y = pos.getY(k);
    if (y > 0.3) continue; // keep the tip
    const j = 0.05 + (0.3 - y) * 0.06;
    // the same corner jitters the same way on every face it belongs to
    const key = Math.round(pos.getX(k) * 97) * 31 + Math.round(y * 97) * 17 + Math.round(pos.getZ(k) * 97);
    const h = Math.sin(key * 12.9898 + i * 78.233) * 43758.5453;
    const a = h - Math.floor(h);
    pos.setX(k, pos.getX(k) * (1 + (a - 0.5) * 0.5));
    pos.setZ(k, pos.getZ(k) * (1 + (a - 0.5) * 0.5));
    pos.setY(k, y + (a - 0.5) * j);
  }
  geo.computeVertexNormals();
  const col = new Float32Array(pos.count * 3);
  const snow = new THREE.Color('#f3f5f7'), rock = new THREE.Color('#7b828b'), dark = new THREE.Color('#5d636b');
  for (let f = 0; f < pos.count; f += 3) {
    const y = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3;
    const c = y > 0.04 + r() * 0.05 ? snow : (f / 3) % 2 ? rock : dark;
    for (let v = 0; v < 3; v++) { col[(f + v) * 3] = c.r; col[(f + v) * 3 + 1] = c.g; col[(f + v) * 3 + 2] = c.b; }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.translate(0, 0.31, 0);
  crags[i] = geo;
  return geo;
}
const cragMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });

// a point inside the hex, away from the middle (the token) and the corners
function spot(rnd, minR = 0.4, maxR = 0.68) {
  maxR = Math.min(maxR, 0.68); minR = Math.min(minR, maxR);
  const a = rnd() * Math.PI * 2, r = minR + rnd() * (maxR - minR);
  return [Math.cos(a) * r, Math.sin(a) * r];
}

function scenery(kind, rnd, top, movers, smoke) {
  const g = new THREE.Group();
  const add = (o, x, z, y = 0) => { o.position.set(x, top + y, z); g.add(o); return o; };
  if (kind === 'forest') {
    // dense mixed woods: tiered pines and cloud-crowned leafy trees, fallen logs, ferns
    const pines = ['#2f6a3a', '#2a5f3f', '#3a7440'], leafy = ['#5b9a3a', '#6aa843', '#7fae45'];
    for (let i = 0; i < 14; i++) {
      const [x, z] = spot(rnd, 0.38, 0.7); // clear of the number token
      const tree = new THREE.Group();
      const trunk = mesh(GEO.trunk, mat('#6b4a2b'));
      trunk.position.y = 0.06;
      tree.add(trunk);
      if (rnd() < 0.6) {
        const shade = pines[(rnd() * 3) | 0];
        for (let k = 0; k < 3; k++) {
          const tier = mesh(GEO.tier, mat(shade));
          tier.position.y = 0.15 + k * 0.09;
          tier.scale.setScalar(1 - k * 0.24);
          tree.add(tier);
        }
      } else {
        const shade = leafy[(rnd() * 3) | 0];
        for (const [bx, by, bz, bs] of [[0, 0.21, 0, 1.25], [0.05, 0.17, 0.02, 0.9], [-0.045, 0.18, -0.02, 0.9], [0, 0.27, 0.01, 0.85]]) {
          const b = mesh(GEO.blob, mat(shade)); b.position.set(bx, by, bz); b.scale.setScalar(bs); tree.add(b);
        }
      }
      tree.scale.setScalar(0.7 + rnd() * 0.45);
      tree.rotation.y = rnd() * 6;
      add(tree, x, z);
      movers.push({ kind: 'sway', o: tree, phase: rnd() * 6 });
    }
    for (let i = 0; i < 2; i++) { const [x, z] = spot(rnd, 0.35, 0.6); const l = add(mesh(GEO.log, mat('#6f5a32')), x, z, 0.025); l.rotation.y = rnd() * 6; }
    for (let i = 0; i < 6; i++) { const [x, z] = spot(rnd, 0.3, 0.7); add(mesh(GEO.fern, mat('#4d8a3a'), false), x, z, 0.015).rotation.y = rnd() * 6; }
  } else if (kind === 'pasture') {
    for (let i = 0; i < 3; i++) {
      const sheep = new THREE.Group();
      // a fluffy body of wool puffs
      for (const [bx, by, bz, bs] of [[0, 0.06, -0.035, 0.75], [0, 0.065, 0.025, 0.8], [0.025, 0.08, 0, 0.55], [-0.025, 0.08, 0, 0.55]]) {
        const puff = mesh(GEO.blob, mat('#f4f1e8')); puff.position.set(bx, by, bz); puff.scale.setScalar(bs); sheep.add(puff);
      }
      const head = mesh(GEO.head, mat('#2e2a26'));
      head.position.set(0, 0.075, 0.085);
      sheep.add(head);
      for (const [lx, lz] of [[-0.035, -0.05], [0.035, -0.05], [-0.035, 0.05], [0.035, 0.05]]) {
        const leg = mesh(GEO.leg, mat('#2e2a26'), false); leg.position.set(lx, 0.012, lz); sheep.add(leg);
      }
      sheep.position.y = top;
      g.add(sheep);
      movers.push({ kind: 'graze', o: sheep, top, phase: rnd() * 6, r: 0.42 + rnd() * 0.22, speed: 0.08 + rnd() * 0.06 });
    }
    for (let i = 0; i < 4; i++) { const [x, z] = spot(rnd, 0.3, 0.7); add(mesh(GEO.mound, mat('#79b84f')), x, z, -0.12).scale.set(0.6, 0.35, 0.6); }
    const petals = ['#ffffff', '#ffd94a', '#f28cb1', '#b79cff'];
    for (let i = 0; i < 14; i++) { const [x, z] = spot(rnd, 0.32, 0.78); add(mesh(GEO.flower, mat(petals[i % 4]), false), x, z, 0.012); }
    // a bit of fence near the edge
    const [fx, fz] = spot(rnd, 0.62, 0.66);
    const fence = new THREE.Group();
    for (const px of [-0.15, 0, 0.15]) { const p = mesh(GEO.post, mat('#8a6239')); p.scale.set(0.8, 0.45, 0.8); p.position.set(px, 0.04, 0); fence.add(p); }
    for (const ry of [0.03, 0.065]) { const r = mesh(GEO.rail, mat('#a07445')); r.position.y = ry; fence.add(r); }
    fence.rotation.y = Math.atan2(fx, fz) + Math.PI / 2;
    add(fence, fx, fz);
  } else if (kind === 'fields') {
    // rows of golden wheat tufts, gently waving, with hay bales
    const pts = [];
    for (let row = -6; row <= 6; row++) {
      const z = row * 0.1;
      for (let x = -0.72; x <= 0.72; x += 0.075) {
        const px = x + (rnd() - 0.5) * 0.02, pz = z + (rnd() - 0.5) * 0.02;
        if (Math.hypot(px, pz) < 0.34) continue;                          // the number token
        if (Math.abs(pz) > 0.72 || Math.abs(px) * 0.866 + Math.abs(pz) * 0.5 > 0.66) continue; // inside the slab
        pts.push([px, pz]);
      }
    }
    const WHEAT = ['#f2c94c', '#e8b93a', '#f6d46a', '#deaa2f'];
    const tufts = new THREE.InstancedMesh(GEO.tuftBig, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, emissive: '#5a4200', emissiveIntensity: 0.5 }), pts.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    pts.forEach(([x, z], k) => {
      ps.set(x, 0.045, z); sc.set(1, 0.8 + rnd() * 0.45, 1);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6);
      tufts.setMatrixAt(k, m4.compose(ps, q, sc));
      tufts.setColorAt(k, new THREE.Color(WHEAT[(rnd() * WHEAT.length) | 0]));
    });
    tufts.castShadow = false; tufts.receiveShadow = false; // hundreds of stalks shading each other just look muddy
    const field = add(new THREE.Group(), 0, 0);
    field.add(tufts);
    movers.push({ kind: 'ripple', o: field, phase: rnd() * 6 });
    add(mesh(GEO.bale, mat('#e9cf72')), 0.05, 0.62, 0.055).rotation.y = rnd() * 3;
    add(mesh(GEO.bale, mat('#e2c35f')), 0.17, 0.58, 0.055).rotation.y = rnd() * 3;
  } else if (kind === 'hills') {
    // a terraced clay quarry on one side, stacks of fired bricks, a kiln that smokes
    const side = rnd() * Math.PI * 2;
    const qx = Math.cos(side) * 0.52, qz = Math.sin(side) * 0.52;
    const tones = ['#b5582f', '#c66a3c', '#d27b4a'];
    for (let k = 0; k < 3; k++) {
      const step = mesh(GEO.terrace, mat(tones[k]));
      step.scale.set(0.72 - k * 0.2, 1, 0.72 - k * 0.2);
      step.rotation.y = side + k * 0.4;
      add(step, qx, qz, 0.025 + k * 0.05);
    }
    for (let i = 0; i < 2; i++) {
      const [x, z] = spot(rnd, 0.42, 0.62);
      const pile = new THREE.Group();
      for (let k = 0; k < 6; k++) {
        const b = mesh(GEO.brick, mat(k % 2 ? '#a83c24' : '#b8432a'));
        b.position.set((k % 3 - 1) * 0.085, 0.02 + Math.floor(k / 3) * 0.04, 0);
        if (Math.floor(k / 3)) b.position.x *= 0.7;
        pile.add(b);
      }
      pile.rotation.y = rnd() * 3;
      add(pile, x, z);
    }
    const [kx, kz] = [-qx * 0.9, -qz * 0.9];
    add(mesh(GEO.kiln, mat('#8a3b25')), kx, kz, 0.06);
    add(mesh(GEO.kilnTop, mat('#5a2a1a')), kx, kz, 0.15);
    smoke.push(new THREE.Vector3(kx, top + 0.2, kz));
    for (let i = 0; i < 4; i++) { const [x, z] = spot(rnd, 0.35, 0.68); add(mesh(GEO.stone, mat('#9b4a2a')), x, z, 0.015).scale.set(0.6, 0.45, 0.6); }
  } else if (kind === 'mountains') {
    // a little range of jagged peaks, snow on the tops, scree at their feet
    const side = rnd() * Math.PI * 2;
    const peaks = [[0, 0.56, 1.05], [0.55, 0.58, 0.8], [-0.55, 0.58, 0.78], [1.3, 0.6, 0.6], [-1.25, 0.6, 0.58]];
    peaks.forEach(([da, r, sz], k) => {
      const a = side + da;
      const p = mesh(crag(k % 4), cragMat);
      p.scale.setScalar(sz);
      p.rotation.y = rnd() * 6;
      add(p, Math.cos(a) * r, Math.sin(a) * r);
    });
    for (let i = 0; i < 5; i++) { const [x, z] = spot(rnd, 0.33, 0.68); add(mesh(GEO.stone, mat('#8b9098')), x, z, 0.015).scale.set(0.5, 0.4, 0.5); }
    // a mine entrance in the slope
    const [mx, mz] = spot(rnd, 0.55, 0.62);
    const mine = new THREE.Group();
    mine.add(mesh(GEO.mine, mat('#1d1f22')));
    for (const sx of [-0.065, 0.065]) { const p = mesh(GEO.post, mat('#7a5634')); p.scale.set(0.8, 0.6, 0.8); p.position.set(sx, 0, 0.02); mine.add(p); }
    const beam = mesh(GEO.rail, mat('#7a5634')); beam.scale.x = 0.5; beam.position.set(0, 0.055, 0.02); mine.add(beam);
    mine.rotation.y = Math.atan2(mx, mz);
    add(mine, mx, mz, 0.05);
  } else if (kind === 'desert') {
    // red sandstone: stacked pillars and an arch on one side, scattered stones and grass tufts
    const sand = ['#c9683c', '#b95c34', '#d47a48'];
    const stack = (x, z, n, w) => {
      const grp = new THREE.Group();
      let y = 0;
      for (let k = 0; k < n; k++) {
        const b = mesh(GEO.block, mat(sand[k % 3]));
        const sc = w * (1 - k * 0.12) * (0.9 + rnd() * 0.2);
        b.scale.set(sc, 0.9 + rnd() * 0.5, sc);
        b.rotation.y = rnd() * 3;
        y += 0.045 * b.scale.y; b.position.y = y; y += 0.045 * b.scale.y;
        grp.add(b);
      }
      add(grp, x, z);
      return y;
    };
    const side = rnd() * Math.PI * 2;
    const ax = Math.cos(side) * 0.45, az = Math.sin(side) * 0.45;
    const tx = -Math.sin(side), tz = Math.cos(side); // along the edge
    const hA = stack(ax - tx * 0.16, az - tz * 0.16, 3, 0.8);
    const hB = stack(ax + tx * 0.16, az + tz * 0.16, 3, 0.8);
    const lintel = mesh(GEO.block, mat('#c06238'));
    lintel.scale.set(2.6, 0.7, 1.0);
    lintel.rotation.y = -side;
    add(lintel, ax, az, Math.max(hA, hB) + 0.02);
    stack(ax + tx * 0.42, az + tz * 0.42, 5, 1.1);
    stack(ax - tx * 0.4 + Math.cos(side) * 0.12, az - tz * 0.4 + Math.sin(side) * 0.12, 2, 0.7);
    for (let i = 0; i < 5; i++) {
      const [x, z] = spot(rnd, 0.35, 0.68);
      const st = add(mesh(GEO.stone, mat(sand[i % 3])), x, z, 0.02); st.scale.set(1, 0.7, 1);
      add(mesh(GEO.tuft, mat('#7d9a45'), false), x + 0.05, z + 0.03, 0.02);
    }
    // a tumbleweed rolling across
    const weed = mesh(GEO.weed, mat('#9c7a45', { wireframe: true }), false);
    weed.position.y = top + 0.045;
    g.add(weed);
    movers.push({ kind: 'roll', o: weed, phase: rnd() * 10 });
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

const RES_ICON = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛰️', any: '❓' };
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
  if (kind === 'any') {
    // a 3:1 harbor takes any three alike: show all five
    const icons = ['wood', 'brick', 'wool', 'grain', 'ore'];
    x.font = '40px sans-serif';
    icons.forEach((r, i) => { const a = -Math.PI / 2 + (i - 2) * 0.55; x.fillText(RES_ICON[r], 128 + Math.cos(a) * 66, 112 + Math.sin(a) * 66 + 20); });
  } else {
    x.font = '96px sans-serif';
    x.fillText(RES_ICON[kind], 128, 98);
  }
  x.fillStyle = '#3a2c1d';
  x.font = 'bold 64px Georgia, serif';
  x.fillText(kind === 'any' ? '3:1' : '2:1', 128, kind === 'any' ? 150 : 186);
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

export function buildIsland(world, board, fx = null) {
  const root = new THREE.Group();
  world.scene.add(root);
  const movers = [];
  const tokens = [];
  const tiles = [];     // hex id -> its group, for pulses
  const faces = [];     // hex id -> its token's face material
  const smoke = [];     // kiln chimneys
  const own = [];       // textures, materials and shapes made for this island alone
  const keep = (x) => { own.push(x); return x; };
  const g = G();

  // the island's sandy foot, just under the tiles where they meet the sea
  const footGeo = keep(new THREE.CylinderGeometry(R + 0.06, R + 0.16, 0.3, 6));

  for (const h of g.hexes) {
    const kind = board.terrain[h.id];
    const tile = new THREE.Group();
    tile.position.copy(toWorld(h.x, h.y));
    // a cream board frame with an engraved line, and the terrain slab standing in it
    const frame = mesh(GEO.frame, [mat('#cdb287'), mat('#ead6ad'), mat('#cdb287')]);
    frame.position.y = FRAME_H / 2 - 0.05;
    tile.add(frame);
    const groove = mesh(GEO.groove, mat('#a8845a'), false);
    groove.position.y = FRAME_H - 0.05;
    tile.add(groove);
    const body = mesh(GEO.slab, [mat(TERRAIN[kind].side), groundMat(kind), mat(TERRAIN[kind].side)]);
    body.position.y = TILE_H / 2 - 0.05;
    tile.add(body);
    const foot = mesh(footGeo, mat('#d9c48e'), false);
    foot.position.y = -0.2;
    tile.add(foot);
    const before = smoke.length;
    tile.add(scenery(kind, rand(h.id * 7 + 3), TILE_H - 0.05, movers, smoke));
    for (let k = before; k < smoke.length; k++) smoke[k].add(tile.position);
    tiles[h.id] = tile;
    const n = board.tokens[h.id];
    if (n) {
      const face = keep(new THREE.MeshStandardMaterial({ map: keep(tokenTexture(n)), roughness: 0.7, emissive: '#ffd36b', emissiveIntensity: 0 }));
      faces[h.id] = face;
      const tok = mesh(GEO.token, [mat('#d8c9a3'), face, mat('#d8c9a3')]);
      tok.position.y = TILE_H - 0.03;
      tile.add(tok);
      tokens.push(tok);
    }
    tile.userData = { hex: h.id };
    root.add(tile);
  }

  // harbors: a round sign out in the water showing what it trades, with two little piers
  // running to the two corners that can use it, each marked with a coloured disc
  const pierGeo = keep(new THREE.BoxGeometry(0.07, 0.03, 1));
  const markGeo = keep((() => { const t = new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16); return t; })());
  g.harborSpots.forEach((spot, i) => {
    const kind = board.harbors[i];
    const e = g.edges[spot.edge];
    const out = new THREE.Vector2(e.x, e.y).normalize();
    const at = toWorld(e.x + out.x * 0.72, e.y + out.y * 0.72, -0.02);
    const color = kind === 'any' ? '#f2ead6' : RES_COLOR[kind];
    for (const vid of e.v) {
      const v = g.vertices[vid];
      const to = toWorld(v.x, v.y, -0.02);
      const len = at.distanceTo(to);
      const pier = mesh(pierGeo, mat('#8a6239'));
      pier.scale.z = len;
      pier.position.copy(at).lerp(to, 0.5);
      pier.position.y = -0.02;
      pier.lookAt(to.x, pier.position.y, to.z);
      root.add(pier);
      for (const k of [0.25, 0.75]) {
        const post = mesh(GEO.post, mat('#5b4026'));
        post.position.copy(at).lerp(to, k); post.position.y = -0.08;
        root.add(post);
      }
      // the corner's marker sits on the frame, under any settlement built there
      const mark = mesh(markGeo, mat(color), false);
      mark.position.copy(toWorld(v.x, v.y, PIECE_Y + 0.005));
      root.add(mark);
    }
    const dock = new THREE.Group();
    dock.position.copy(at);
    const sign = mesh(keep(new THREE.CylinderGeometry(0.33, 0.33, 0.04, 24)), [mat('#5b4026'), keep(new THREE.MeshStandardMaterial({ map: keep(signTexture(kind)), roughness: 0.8 })), mat('#5b4026')]);
    sign.position.set(0, 0.07, 0);
    dock.add(sign);
    const pole = mesh(GEO.post, mat('#5b4026'));
    pole.position.y = -0.02;
    dock.add(pole);
    tokens.push(sign);
    root.add(dock);
  });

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

  function setGlow(kind, ids, at = null) {
    glow.clear();
    hits.length = 0;
    glowing = { kind, ids: ids || [], at };
    if (!kind) return;
    for (const id of glowing.ids) {
      const sel = id === at;
      let marker, hit;
      if (kind === 'vertex') {
        marker = new THREE.Mesh(GLOW.ring, sel ? selMat : glowMat);
        marker.rotation.x = Math.PI / 2;
        marker.position.copy(vertexPos(id, TILE_H + 0.02));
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
  // the hex under a screen point (for double-tap close-ups)
  function hexAt(px, py) {
    const r = world.canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1), world.camera);
    const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TILE_H), p)) return null;
    let best = null, bd = 1;
    for (const h of g.hexes) { const d = Math.hypot(h.x - p.x, h.y - p.z); if (d < bd) { bd = d; best = h.id; } }
    return best;
  }

  // a roll: the tiles showing that number pulse
  const pulses = new Map();
  let nextKiln = 0;
  function pulse(hexes) {
    for (const h of hexes) pulses.set(h, world.time);
    if (hexes.length) world.wake(1.8);
  }

  // tokens and signs turn to face whoever's turn it is
  let faceAngle = 0, faceTarget = 0;
  function faceEdge(edge) { faceTarget = [0, -Math.PI / 2, Math.PI, Math.PI / 2][edge] || 0; }

  const off = world.onFrame((t, dt) => {
    for (const m of movers) {
      if (m.kind === 'sway') m.o.rotation.z = Math.sin(t * 1.3 + m.phase) * 0.05;
      else if (m.kind === 'ripple') { m.o.rotation.x = Math.sin(t * 1.3 + m.phase) * 0.012; m.o.rotation.z = Math.sin(t * 1.1 + m.phase * 2) * 0.012; }
      else if (m.kind === 'graze') {
        const a = m.phase + t * m.speed;
        m.o.position.x = Math.cos(a) * m.r;
        m.o.position.z = Math.sin(a) * m.r;
        m.o.rotation.y = -a;
        m.o.position.y = m.top + Math.abs(Math.sin(t * 7 + m.phase)) * 0.012; // a little trot
      } else if (m.kind === 'roll') {
        // across the tile now and then, tumbling
        const c = (t * 0.09 + m.phase) % 1;
        const on = c < 0.45;
        m.o.visible = on;
        if (on) { const a = c / 0.45; m.o.position.x = -0.62 + a * 1.24; m.o.position.z = 0.42 + Math.sin(a * 9) * 0.03; m.o.rotation.z = -a * 20; }
      }
    }
    // kilns smoke now and then
    if (fx && t >= nextKiln) {
      nextKiln = t + 0.8 + Math.random();
      for (const p of smoke) fx.puff(p, { vx: 0.03, vy: 0.14, life: 2.2, from: 0.03, to: 0.16, alpha: 0.4, color: '#d9d4cc' });
    }
    // tiles whose number came up rise and glow
    for (const [hex, start] of pulses) {
      const a = (t - start) / 1.6;
      if (a >= 1) { tiles[hex].position.y = 0; if (faces[hex]) faces[hex].emissiveIntensity = 0; pulses.delete(hex); continue; }
      tiles[hex].position.y = Math.sin(Math.min(1, a * 2) * Math.PI) * 0.08;
      if (faces[hex]) faces[hex].emissiveIntensity = 0.9 * Math.sin(a * Math.PI);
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

  return { root, dispose, pulse, tiles, vertexPos, edgePos, hexPos, edgeAngle, setGlow, pick, hexAt, faceEdge, get glowing() { return glowing; } };
}
