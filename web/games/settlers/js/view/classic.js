// Settlers — the island's old looks: simple low-poly scenery made of plain shapes. Shown when
// Settings > Graphics quality is Low; the new looks are in island.js and models.js.
import * as THREE from '../vendor/three.module.min.js';
import { rand, mat, mesh, spot, snowy } from './kit.js';

const PAINT = {
  forest: { base: '#4e7f34', spots: ['#5d8f3c', '#40702c', '#7a8a3e', '#6b5a35'], n: 90 },
  pasture: { base: '#8cc65a', spots: ['#9ad466', '#7cb94f', '#a6d873'], n: 70 },
  fields: { base: '#d9b54a', spots: ['#e6c45a', '#c9a23c', '#a8913f'], n: 50 },
  hills: { base: '#b9653c', spots: ['#c97447', '#a65532', '#8f4a2c'], n: 60 },
  mountains: { base: '#8a8f94', spots: ['#9aa0a6', '#7a7f85', '#6d7a5c'], n: 60 },
  desert: { base: '#e6a75a', spots: ['#f0bd72', '#d8924a'], n: 20, swirl: true },
  lake: { base: '#86b85c', spots: ['#94c667', '#76a850', '#c9b878'], n: 60 },
  gold: { base: '#9c7a45', spots: ['#b08a4e', '#8a6a3a', '#c9a45a'], n: 60, stream: true },
  spice: { base: '#a99a4c', spots: ['#c08a48', '#8f9a42', '#c9925a'], n: 60 },
  lair: { base: '#a8916b', spots: ['#8c7857', '#b8a37c', '#7a6a50'], n: 60 },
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
  if (P.stream) {
    // a winding stream across the tile, with gold glinting in its bed
    x.globalAlpha = 1;
    x.lineCap = 'round';
    for (const [w, col] of [[30, '#7a5a32'], [20, '#3f8fb0'], [9, '#78c3dc']]) {
      x.strokeStyle = col; x.lineWidth = w;
      x.beginPath();
      for (let py = -10; py <= 266; py += 6) { const px = 128 + Math.sin(py * 0.035) * 46 + Math.sin(py * 0.011) * 20; if (py > -10) x.lineTo(px, py); else x.moveTo(px, py); }
      x.stroke();
    }
    for (let i = 0; i < 70; i++) {
      const py = rnd() * 256, px = 128 + Math.sin(py * 0.035) * 46 + Math.sin(py * 0.011) * 20 + (rnd() - 0.5) * 50;
      x.globalAlpha = 0.6 + rnd() * 0.4;
      x.fillStyle = rnd() < 0.5 ? '#ffd84a' : '#fff0a0';
      x.beginPath(); x.arc(px, py, 1 + rnd() * 2.2, 0, Math.PI * 2); x.fill();
    }
  }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  paintCache.set(kind, t);
  return t;
}
const groundMats = new Map();
export function classicGround(kind) {
  if (!groundMats.has(kind)) groundMats.set(kind, snowy(new THREE.MeshStandardMaterial({ map: groundTexture(kind), roughness: 0.95 }), 0.2));
  return groundMats.get(kind);
}

const GEO = {
  tier: new THREE.ConeGeometry(0.1, 0.17, 7),
  blob: new THREE.IcosahedronGeometry(0.075, 1),
  log: (() => { const l = new THREE.CylinderGeometry(0.025, 0.028, 0.3, 7); l.rotateZ(Math.PI / 2); return l; })(),
  fern: new THREE.ConeGeometry(0.05, 0.03, 5),
  stone: new THREE.DodecahedronGeometry(0.06, 0),
  block: new THREE.CylinderGeometry(0.075, 0.09, 0.09, 6),
  tuft: new THREE.ConeGeometry(0.018, 0.05, 4),
  trunk: new THREE.CylinderGeometry(0.025, 0.035, 0.12, 5),
  head: new THREE.BoxGeometry(0.05, 0.05, 0.06),
  wheat: new THREE.BoxGeometry(0.035, 0.12, 0.5),
  mound: new THREE.SphereGeometry(0.16, 7, 5),
  rock: new THREE.ConeGeometry(0.22, 0.45, 5),
  snow: new THREE.ConeGeometry(0.085, 0.13, 5),
  brick: new THREE.BoxGeometry(0.08, 0.04, 0.05),
  post: new THREE.CylinderGeometry(0.02, 0.02, 0.18, 5),
  leg: new THREE.BoxGeometry(0.022, 0.05, 0.022),
  flower: new THREE.SphereGeometry(0.018, 5, 4),
  rail: new THREE.BoxGeometry(0.32, 0.018, 0.018),
  bale: (() => { const b = new THREE.CylinderGeometry(0.055, 0.055, 0.11, 10); b.rotateZ(Math.PI / 2); return b; })(),
  pit: (() => { const c = new THREE.CircleGeometry(0.15, 10); c.rotateX(-Math.PI / 2); return c; })(),
  kiln: new THREE.CylinderGeometry(0.05, 0.07, 0.12, 8),
  kilnTop: new THREE.ConeGeometry(0.05, 0.06, 8),
  mine: new THREE.BoxGeometry(0.12, 0.1, 0.04),
  weed: new THREE.IcosahedronGeometry(0.045, 0),
  nugget: new THREE.IcosahedronGeometry(0.03, 0),
  boulder: new THREE.DodecahedronGeometry(0.1, 0),
  hut: new THREE.CylinderGeometry(0.095, 0.1, 0.09, 10),
  thatch: new THREE.ConeGeometry(0.14, 0.13, 10),
  heap: new THREE.ConeGeometry(0.04, 0.05, 8),
  sluice: new THREE.BoxGeometry(0.34, 0.03, 0.08),
  pan: new THREE.CylinderGeometry(0.06, 0.045, 0.02, 12),
  reed: new THREE.CylinderGeometry(0.006, 0.008, 0.16, 4),
  reedTop: new THREE.CylinderGeometry(0.013, 0.013, 0.05, 6),
  lily: (() => { const c = new THREE.CircleGeometry(0.04, 9, 0.5, 5.6); c.rotateX(-Math.PI / 2); return c; })(),
  fish: (() => { const b = new THREE.SphereGeometry(0.05, 8, 6); b.scale(1.5, 0.75, 0.5); return b; })(),
  fishTail: (() => { const t = new THREE.ConeGeometry(0.035, 0.05, 4); t.rotateZ(-Math.PI / 2); t.scale(1, 1, 0.4); return t; })(),
  pond: (() => {
    // a pond with a wavy shore
    const s = new THREE.Shape();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2, r = 0.55 + Math.sin(a * 3 + 1) * 0.045 + Math.sin(a * 5) * 0.025;
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return g;
  })(),
};
const GOLD = new THREE.MeshStandardMaterial({ color: '#ffc935', metalness: 0.85, roughness: 0.28, emissive: '#a86a00', emissiveIntensity: 0.25, flatShading: true });
const WATER = new THREE.MeshStandardMaterial({ color: '#3f9cc0', roughness: 0.25, metalness: 0.1 });
const SHORE = new THREE.MeshStandardMaterial({ color: '#d9c48e', roughness: 0.95 });

export function littleFish(color) {
  const f = new THREE.Group();
  f.add(mesh(GEO.fish, mat(color), false));
  const tail = mesh(GEO.fishTail, mat(color), false);
  tail.position.x = -0.085;
  f.add(tail);
  return f;
}

export function classicScenery(kind, rnd, top, movers, smoke) {
  const g = new THREE.Group();
  const add = (o, x, z, y = 0) => { o.position.set(x, top + y, z); g.add(o); return o; };
  if (kind === 'forest') {
    // dense mixed woods: tiered pines and cloud-crowned leafy trees, fallen logs, ferns
    const pines = ['#2f6a3a', '#2a5f3f', '#3a7440'], leafy = ['#5b9a3a', '#6aa843', '#7fae45'];
    for (let i = 0; i < 30; i++) {
      const [x, z] = spot(rnd, 0.42, 0.7); // clear of the number token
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
      tree.scale.setScalar(0.6 + rnd() * 0.4);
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
      movers.push({ kind: 'trot', o: sheep, top, phase: rnd() * 6, r: 0.42 + rnd() * 0.22, speed: 0.08 + rnd() * 0.06 });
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
    // rows either side of the token, shorter toward the hex's edge, and a couple of hay bales
    for (const x of [-0.6, -0.48, -0.36, 0.36, 0.48, 0.6]) {
      const row = add(mesh(GEO.wheat, mat('#d8a92a')), x, 0, 0.05);
      row.scale.z = 2.2 - Math.abs(x) * 2;
      movers.push({ kind: 'ripple', o: row, phase: x * 8 });
    }
    add(mesh(GEO.bale, mat('#e9cf72')), 0, 0.5, 0.055).rotation.y = rnd() * 3;
    add(mesh(GEO.bale, mat('#e2c35f')), 0.12, 0.56, 0.055).rotation.y = rnd() * 3;
  } else if (kind === 'hills') {
    for (let i = 0; i < 3; i++) { const [x, z] = spot(rnd); add(mesh(GEO.mound, mat('#a9502f')), x, z, -0.04).scale.set(1, 0.55, 1); }
    const [x, z] = spot(rnd, 0.45, 0.55);
    for (let i = 0; i < 3; i++) add(mesh(GEO.brick, mat('#b8432a')), x + (i % 2) * 0.04, z, 0.02 + i * 0.04);
    // a clay pit and a little brick kiln that smokes
    const [px, pz] = spot(rnd, 0.5, 0.6);
    add(mesh(GEO.pit, mat('#6e3520'), false), px, pz, 0.004);
    const [kx, kz] = [-x * 0.9, -z * 0.9];
    add(mesh(GEO.kiln, mat('#8a3b25')), kx, kz, 0.06);
    add(mesh(GEO.kilnTop, mat('#5a2a1a')), kx, kz, 0.15);
    smoke.push(new THREE.Vector3(kx, top + 0.2, kz));
  } else if (kind === 'mountains') {
    for (let i = 0; i < 3; i++) {
      const [x, z] = spot(rnd, 0.38, 0.62);
      const s = 0.8 + rnd() * 0.5;
      const rock = add(mesh(GEO.rock, mat('#6f757d')), x, z, 0.22 * s);
      rock.scale.setScalar(s);
      add(mesh(GEO.snow, mat('#f4f6f8')), x, z, 0.22 * s + 0.17 * s).scale.setScalar(s);
    }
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
    movers.push({ kind: 'tumble', o: weed, phase: rnd() * 10 });
  } else if (kind === 'gold') {
    // a gold-panning creek: boulders flecked with nuggets, a wooden sluice and a pan
    for (let i = 0; i < 4; i++) {
      const [x, z] = spot(rnd, 0.42, 0.66);
      const b = add(mesh(GEO.boulder, mat(['#7d7468', '#8c8273', '#6c645a'][i % 3])), x, z, 0.05);
      b.scale.set(1 + rnd() * 0.4, 0.7 + rnd() * 0.3, 1 + rnd() * 0.3);
      b.rotation.y = rnd() * 6;
      for (let k = 0; k < 3; k++) {
        const n = add(mesh(GEO.nugget, GOLD, false), x + (rnd() - 0.5) * 0.14, z + (rnd() - 0.5) * 0.14, 0.09 + rnd() * 0.03);
        movers.push({ kind: 'twinkle', o: n, phase: rnd() * 6 });
      }
    }
    const [sx, sz] = spot(rnd, 0.5, 0.58);
    const sl = add(mesh(GEO.sluice, mat('#9a7048')), sx, sz, 0.05);
    sl.rotation.y = Math.atan2(sx, sz) + Math.PI / 2;
    sl.rotation.z = 0.12;
    for (const d of [-0.12, 0.12]) { const pst = mesh(GEO.post, mat('#7a5634')); pst.scale.set(0.7, 0.35, 0.7); pst.position.set(sx + Math.cos(sl.rotation.y) * d, top + 0.02, sz - Math.sin(sl.rotation.y) * d); g.add(pst); }
    const [px, pz] = spot(rnd, 0.4, 0.5);
    add(mesh(GEO.pan, mat('#5b5048')), px, pz, 0.012);
    for (let i = 0; i < 4; i++) add(mesh(GEO.nugget, GOLD, false), px + (rnd() - 0.5) * 0.05, pz + (rnd() - 0.5) * 0.05, 0.03).scale.setScalar(0.5);
    for (let i = 0; i < 5; i++) { const [x, z] = spot(rnd, 0.3, 0.7); add(mesh(GEO.tuft, mat('#7d9a45'), false), x, z, 0.02); }
  } else if (kind === 'lake') {
    // a pond with reeds, lily pads and fish that leap now and then
    const shore = add(mesh(GEO.pond, SHORE, false), 0, 0, 0.003);
    shore.scale.set(1.09, 1, 1.09);
    add(mesh(GEO.pond, WATER, false), 0, 0, 0.007);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rnd() * 0.3, r = 0.58 + rnd() * 0.07;
      const reed = new THREE.Group();
      const stem = mesh(GEO.reed, mat('#5d8f3c')); stem.position.y = 0.08;
      const tip = mesh(GEO.reedTop, mat('#7a4f2a'), false); tip.position.y = 0.15;
      reed.add(stem, tip);
      reed.scale.setScalar(0.7 + rnd() * 0.5);
      add(reed, Math.cos(a) * r, Math.sin(a) * r);
      movers.push({ kind: 'sway', o: reed, phase: rnd() * 6 });
    }
    for (let i = 0; i < 6; i++) { const a = rnd() * 6.28; add(mesh(GEO.lily, mat('#4f9a45', { side: THREE.DoubleSide }), false), Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.012).rotation.y = rnd() * 6; }
    for (let i = 0; i < 2; i++) {
      const a = i * 3 + rnd() * 2;
      const f = add(littleFish('#f0a04a'), Math.cos(a) * 0.43, Math.sin(a) * 0.43);
      movers.push({ kind: 'leap', o: f, base: top, high: 0.16, phase: rnd() * 5, turn: rnd() * 6 });
    }
  } else if (kind === 'spice') {
    // round huts about a green, with heaps of spice before them
    const from = rnd() * 6;
    for (let i = 0; i < 4; i++) {
      const a = from + (i * Math.PI) / 2, x = Math.cos(a) * 0.55, z = Math.sin(a) * 0.55;
      add(mesh(GEO.hut, mat('#d99a63')), x, z, 0.045);
      add(mesh(GEO.thatch, mat('#d9b257')), x, z, 0.15);
      const b = a + 0.75;
      add(mesh(GEO.heap, mat(['#d9481c', '#f0a81a', '#8e2f1a', '#e8c65a'][i])), Math.cos(b) * 0.5, Math.sin(b) * 0.5, 0.025);
    }
    for (let i = 0; i < 10; i++) { const [x, z] = spot(rnd, 0.42, 0.7); add(mesh(GEO.tuft, mat('#7d9a45'), false), x, z, 0.02); }
  } else if (kind === 'lair') {
    // a palisade with a black flag over it, boulders and a gold-filled chest
    const from = rnd() * 6, fx = Math.cos(from) * 0.52, fz = Math.sin(from) * 0.52;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; add(mesh(GEO.post, mat(i % 2 ? '#4a382a' : '#5b4634')), fx + Math.cos(a) * 0.14, fz + Math.sin(a) * 0.14, 0.05); }
    add(mesh(GEO.kiln, mat('#4a382a')), fx, fz, 0.06);
    const pole = add(mesh(GEO.post, mat('#7a5634')), fx, fz, 0.25); pole.scale.y = 1.7;
    const flag = add(mesh(GEO.mine, mat('#191a20')), fx + 0.07, fz, 0.35); flag.scale.set(1.1, 0.8, 0.12);
    const cx = Math.cos(from + 2.4) * 0.5, cz = Math.sin(from + 2.4) * 0.5;
    add(mesh(GEO.brick, mat('#8a4524')), cx, cz, 0.025).scale.set(1.4, 1.2, 1.4);
    for (let i = 0; i < 5; i++) add(mesh(GEO.nugget, GOLD, false), cx + (rnd() - 0.5) * 0.08, cz + (rnd() - 0.5) * 0.05, 0.055).scale.setScalar(0.6);
    for (let i = 0; i < 5; i++) { const a = from + 1 + i * 0.95; const b = add(mesh(GEO.boulder, mat(i % 2 ? '#8c8273' : '#6c645a')), Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.04); b.scale.setScalar(0.6 + rnd() * 0.4); }
  }
  return g;
}

// moves what stands in a river's way. near(x, z): how far the water is; clear(x, z, gap): the
// closest dry spot round the token.
export function classicClear(group, mountains, near, clear, movers, smoke) {
  const trotting = new Set(movers.filter((m) => m.kind === 'trot').map((m) => m.o));
  const gap = mountains ? 0.2 : 0.15;
  for (const o of group.children.slice()) {
    if (trotting.has(o)) continue;
    if (o.geometry === GEO.wheat) {
      // a row of wheat is long: it goes if the river runs anywhere through it
      const half = 0.25 * o.scale.z;
      if ([-1, -0.5, 0, 0.5, 1].some((k) => near(o.position.x, k * half) < 0.13)) group.remove(o);
      continue;
    }
    const p = clear(o.position.x, o.position.z, gap);
    if (!p) { group.remove(o); continue; }
    o.position.x = p.x; o.position.z = p.z; o.rotation.y -= p.d;
  }
  for (const v of smoke) { const p = clear(v.x, v.z, gap); if (p) { v.x = p.x; v.z = p.z; } }
  // sheep keep to one bank
  for (const m of movers) {
    if (m.kind !== 'trot') continue;
    const p = clear(Math.cos(m.phase) * m.r, Math.sin(m.phase) * m.r, 0.26);
    if (!p) { group.remove(m.o); continue; }
    m.kind = 'linger'; m.at = Math.atan2(p.z, p.x);
  }
}

// one frame of whatever only the old looks have moving; false if it isn't one of theirs
export function classicMove(m, t) {
  if (m.kind === 'linger') {
    const a = m.at + Math.sin(t * 0.25 + m.phase) * 0.16;
    m.o.position.set(Math.cos(a) * m.r, m.top, Math.sin(a) * m.r);
    m.o.rotation.y = -a + (Math.cos(t * 0.25 + m.phase) > 0 ? 0 : Math.PI);
  } else if (m.kind === 'trot') {
    const a = m.phase + t * m.speed;
    m.o.position.set(Math.cos(a) * m.r, m.top + Math.abs(Math.sin(t * 7 + m.phase)) * 0.012, Math.sin(a) * m.r);
    m.o.rotation.y = -a;
  } else if (m.kind === 'ripple') {
    m.o.rotation.x = Math.sin(t * 1.6 + m.phase * 0.5) * 0.06;
  } else if (m.kind === 'tumble') {
    // across the tile now and then
    const c = (t * 0.09 + m.phase) % 1, a = c / 0.45;
    m.o.visible = a < 1;
    if (a < 1) { m.o.position.x = -0.62 + a * 1.24; m.o.position.z = 0.42 + Math.sin(a * 9) * 0.03; m.o.rotation.z = -a * 20; }
  } else return false;
  return true;
}
