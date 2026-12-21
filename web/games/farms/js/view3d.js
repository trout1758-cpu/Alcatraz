// Game of Farms — the 3D board on the TV: the ring of 52 weeks, the valley in the middle
// (six farm parcels, a river, roads, the ridges and the timber), every farmer's farm growing
// as they buy, the trucks driving round, the dice, and the camera that flies between them for
// each moment of a turn. tv.js drives it through window.FARM3D_CREATE.
import * as THREE from './vendor/three.module.min.js';

const SQ = window.BF.SQUARES;
const { ICONS, MARKS, SEASON } = window.BF_ART;
const DP = window.DICEPATH;
const T = 1.4;            // a board square, in world units
const N = 14;             // squares along a side (14 x 4 - 4 = 52)
const HALF = (N * T) / 2;
const IN = (N - 2) * T;   // the valley inside the ring
const TILE_Y = 0.32;      // the top of a square
const SEASON_COL = { winter: '#e4edf3', spring: '#d4e8ad', summer: '#f4df92', fall: '#f1bf84' };
const CROP_COL = { hay: '#e2b44a', orchard: '#d8342a', wheat: '#d9a73a', cattle: '#8a5a3a', corn: '#e0b81e' };

// ---- where things are --------------------------------------------------------------------
// squares go clockwise from the top left corner (New Year), seen from the south (+z)
function cell(i) {
  i = ((i % 52) + 52) % 52;
  if (i <= 13) return [i, 0];
  if (i <= 26) return [13, i - 13];
  if (i <= 39) return [13 - (i - 26), 13];
  return [0, 13 - (i - 39)];
}
function squarePos(i) {
  const [c, r] = cell(i);
  return new THREE.Vector3((c - (N - 1) / 2) * T, TILE_Y, (r - (N - 1) / 2) * T);
}
// the way out from the middle, for a square (corners point diagonally)
function outward(i) {
  const p = squarePos(i);
  const edge = HALF - T;
  const v = new THREE.Vector3(Math.abs(p.x) > edge ? Math.sign(p.x) : 0, 0, Math.abs(p.z) > edge ? Math.sign(p.z) : 0);
  return v.normalize();
}
// the valley, in map units: u across (0 west, 1 east), v down (0 north, 1 south)
const uv = (u, v, y = 0) => new THREE.Vector3(-IN / 2 + u * IN, y, -IN / 2 + v * IN);

// ---- textures drawn on a canvas -----------------------------------------------------------
const svgImages = {};
function svgImage(key) {
  if (svgImages[key]) return svgImages[key];
  const img = new Image();
  const svg = ICONS[key].replace('<svg class="ico"', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"');
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  svgImages[key] = img;
  return img;
}

function tileTexture(i) {
  const sq = SQ[i];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const draw = () => {
    const nightly = sq.kind === 'newyear';
    const corner = sq.kind === 'newyear' || sq.kind === 'corner';
    const inSeason = sq.season !== undefined;
    x.fillStyle = nightly ? '#22305a' : SEASON_COL[SEASON(i)];
    x.fillRect(0, 0, 256, 256);
    x.textAlign = 'center';
    if (inSeason) {
      // the harvest season runs along the tiles as a colored band with its name
      x.fillStyle = CROP_COL[sq.crop];
      x.fillRect(0, 0, 256, 50);
      x.fillStyle = '#fff';
      x.font = '800 23px Rubik, sans-serif';
      x.fillText(sq.label.toUpperCase(), 128, 34, 240);
    }
    x.strokeStyle = nightly ? '#121830' : inSeason ? CROP_COL[sq.crop] : '#00000022';
    x.lineWidth = inSeason ? 10 : 6;
    x.strokeRect(5, 5, 246, 246);
    x.fillStyle = nightly ? '#e8b23e' : '#3c2d20';
    if (corner) {
      x.font = '800 34px Rubik, sans-serif';
      x.fillText(sq.name.toUpperCase(), 128, 48, 236);
    } else {
      x.font = '800 26px Rubik, sans-serif';
      x.fillText(sq.month.toUpperCase(), 128, inSeason ? 80 : 42, 230);
      x.font = '600 20px Rubik, sans-serif';
      x.fillText(sq.name.replace(/^.*, /, ''), 128, inSeason ? 102 : 66, 230);
    }
    x.font = '700 25px Rubik, sans-serif';
    x.fillStyle = nightly ? '#dfe6ff' : sq.kind === 'deal' ? '#2f6b25' : sq.kind === 'almanac' ? '#1f3a5c' : '#4a3a2b';
    x.fillText(sq.short, 128, 236, 236);
    x.font = (inSeason ? 72 : 90) + 'px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    x.fillText(sq.icon || MARKS[sq.kind] || '', 128, inSeason ? 186 : 170);
    tex.needsUpdate = true;
  };
  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  return tex;
}

// ---- small models ------------------------------------------------------------------------
const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85 }, o));
const M = {
  pine: mat('#2e6b35'), sage: mat('#8aa070'),
  wood: mat('#7a4a2a'), dirt: mat('#8a6a3e'), grass: mat('#6f9a43'), white: mat('#f7f4ee'), black: mat('#2e2622'),
  hay: mat('#e2b44a'), wheat: mat('#e8c25a'), stalk: mat('#5f9a3c'), cob: mat('#f4cd3d'), leaf: mat('#4f8a34'), trunk: mat('#6b4423'),
  apple: mat('#d8342a', { roughness: 0.5 }), barn: mat('#a8322a'), roof: mat('#5b5f66'), trim: mat('#f7eed6'), glass: mat('#bfe3ff', { roughness: 0.2 }),
  tire: mat('#222222'), hub: mat('#cccccc'), pink: mat('#f2a9a0'), green: mat('#3f9a3c'), red: mat('#d8342a'), gold: mat('#f2c23b', { metalness: 0.6, roughness: 0.3 }),
};
const box = (w, h, d, m) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.castShadow = true; g.receiveShadow = true; return g; };
const cyl = (r, h, m, seg = 12) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); g.castShadow = true; return g; };
const ball = (r, m, seg = 10) => { const g = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), m); g.castShadow = true; return g; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

function truck(color) {
  const g = new THREE.Group();
  const paint = mat(color, { roughness: 0.45, metalness: 0.15 });
  g.add(at(box(0.9, 0.26, 0.5, paint), 0, 0.27, 0));         // bed and body
  g.add(at(box(0.42, 0.26, 0.46, paint), 0.12, 0.52, 0));    // cab
  g.add(at(box(0.05, 0.18, 0.4, M.glass), 0.34, 0.54, 0));    // windscreen
  g.add(at(box(0.3, 0.16, 0.47, M.glass), 0.1, 0.54, 0));     // side windows
  for (const [x, z] of [[0.28, 0.26], [0.28, -0.26], [-0.28, 0.26], [-0.28, -0.26]]) {
    const w = cyl(0.13, 0.1, M.tire);
    w.rotation.x = Math.PI / 2;
    g.add(at(w, x, 0.14, z));
  }
  // a hay bale in the back
  const bale = cyl(0.12, 0.3, M.hay);
  bale.rotation.x = Math.PI / 2;
  g.add(at(bale, -0.26, 0.5, 0));
  g.scale.setScalar(0.95);
  return g;
}

function cow() {
  const g = new THREE.Group();
  g.add(at(box(0.44, 0.22, 0.22, M.white), 0, 0.26, 0));
  g.add(at(box(0.16, 0.1, 0.23, M.black), -0.06, 0.34, 0));
  g.add(at(box(0.16, 0.16, 0.16, M.white), 0.27, 0.32, 0));
  g.add(at(box(0.06, 0.08, 0.14, M.pink), 0.36, 0.28, 0));
  for (const [x, z] of [[0.15, 0.07], [0.15, -0.07], [-0.15, 0.07], [-0.15, -0.07]]) g.add(at(box(0.05, 0.16, 0.05, M.black), x, 0.08, z));
  return g;
}
function tree() {
  const g = new THREE.Group();
  g.add(at(cyl(0.05, 0.32, M.trunk, 6), 0, 0.16, 0));
  g.add(at(ball(0.22, M.leaf), 0, 0.44, 0));
  for (let k = 0; k < 5; k++) { const a = k * 1.3; g.add(at(ball(0.04, M.apple, 6), Math.cos(a) * 0.18, 0.4 + (k % 2) * 0.12, Math.sin(a) * 0.18)); }
  return g;
}
function tractor() {
  const g = new THREE.Group();
  g.add(at(box(0.5, 0.18, 0.28, M.green), 0.05, 0.22, 0));
  g.add(at(box(0.2, 0.26, 0.26, M.green), -0.08, 0.42, 0));
  g.add(at(box(0.18, 0.16, 0.27, M.glass), -0.08, 0.46, 0));
  for (const [x, z, r] of [[-0.14, 0.17, 0.16], [-0.14, -0.17, 0.16], [0.22, 0.15, 0.09], [0.22, -0.15, 0.09]]) { const w = cyl(r, 0.08, M.tire); w.rotation.x = Math.PI / 2; g.add(at(w, x, r, z)); }
  return g;
}
function harvester() {
  const g = new THREE.Group();
  g.add(at(box(0.56, 0.3, 0.34, M.red), 0, 0.3, 0));
  g.add(at(box(0.18, 0.18, 0.26, M.glass), 0.14, 0.54, 0));
  g.add(at(box(0.12, 0.1, 0.62, M.gold), 0.38, 0.14, 0));
  for (const [x, z, r] of [[0.08, 0.2, 0.14], [0.08, -0.2, 0.14], [-0.2, 0.18, 0.09], [-0.2, -0.18, 0.09]]) { const w = cyl(r, 0.08, M.tire); w.rotation.x = Math.PI / 2; g.add(at(w, x, r, z)); }
  return g;
}

// one 10-acre field on a farm: a patch of ground with its crop on it
function patch(kind, size) {
  const g = new THREE.Group();
  const s = size * 0.92;
  const ground = { hay: '#c9a64a', wheat: '#d9b25a', corn: '#6a5a3a', orchard: '#7aa24c' }[kind];
  g.add(at(box(s, 0.06, s, mat(ground)), 0, 0.03, 0));
  const rows = 3;
  for (let a = 0; a < rows; a++) {
    for (let b = 0; b < rows; b++) {
      const x = (a - 1) * s * 0.3, z = (b - 1) * s * 0.3;
      if (kind === 'hay') {
        if ((a + b) % 2) continue;
        const bale = cyl(0.11, 0.18, M.hay);
        bale.rotation.z = Math.PI / 2;
        g.add(at(bale, x, 0.17, z));
      } else if (kind === 'wheat') {
        // a standing sheaf: a cone of stalks with a band round its middle
        const sheaf = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 7), M.wheat);
        sheaf.castShadow = true;
        g.add(at(sheaf, x, 0.23, z));
        g.add(at(cyl(0.06, 0.03, M.trunk, 7), x, 0.2, z));
      } else if (kind === 'corn') {
        const st = box(0.06, 0.46, 0.06, M.stalk);
        g.add(at(st, x, 0.26, z));
        g.add(at(box(0.07, 0.12, 0.07, M.cob), x + 0.05, 0.3, z));
      } else if (kind === 'orchard') {
        if ((a + b) % 2) continue;
        g.add(at(tree(), x, 0.06, z));
      }
    }
  }
  return g;
}

// ---- the valley in the middle of the board --------------------------------------------------
// Laid out like a classic farm board: six farm parcels between a winding river and two dirt
// roads, timber down the west side, grazing ridges along the north and south, and the game's
// sign in the south-east corner. Map units: u across, v down, both 0 to 1.
const PARCELS = [
  { name: 'west', poly: [[0.17, 0.13], [0.41, 0.13], [0.41, 0.555], [0.17, 0.555]], yard: { u: 0.29, v: 0.345, w: 0.22, d: 0.39 } },
  { name: 'southwest', poly: [[0.17, 0.595], [0.53, 0.595], [0.6, 0.86], [0.17, 0.86]], yard: { u: 0.365, v: 0.73, w: 0.33, d: 0.24 } },
  { name: 'southeast', poly: [[0.63, 0.595], [0.97, 0.595], [0.97, 0.74], [0.85, 0.86], [0.66, 0.86]], yard: { u: 0.79, v: 0.69, w: 0.28, d: 0.16 } },
  { name: 'east', poly: [[0.6, 0.13], [0.66, 0.13], [0.79, 0.305], [0.97, 0.305], [0.97, 0.555], [0.75, 0.555]], yard: { u: 0.845, v: 0.43, w: 0.21, d: 0.2 } },
  { name: 'northeast', poly: [[0.7, 0.13], [0.97, 0.13], [0.97, 0.265], [0.8, 0.265]], yard: { u: 0.865, v: 0.197, w: 0.18, d: 0.12 } },
  { name: 'middle', poly: [[0.44, 0.13], [0.5, 0.13], [0.7, 0.555], [0.44, 0.555]], yard: { u: 0.535, v: 0.41, w: 0.15, d: 0.24 } },
];
const PARCEL_ORDER = [0, 1, 2, 3, 5, 4];   // seat -> parcel: the roomiest first
const RIVER = [[0.5, -0.02], [0.53, 0.1], [0.58, 0.22], [0.66, 0.36], [0.73, 0.5], [0.8, 0.575], [0.9, 0.57], [1.02, 0.55]];
const CANAL = [[0.73, 0.52], [0.62, 0.6], [0.6, 0.72], [0.63, 0.86], [0.66, 1.02]];
const ROADS = [
  [[0.14, 0.575], [1.0, 0.575]],     // across the valley
  [[0.425, 0.12], [0.425, 0.575]],   // north from the crossroads
  [[0.77, 0.285], [1.0, 0.285]],     // out to the east road
];

// words lying on the ground (or on a sign)
function textPlane(text, w, h, o = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * h / w);
  const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    x.clearRect(0, 0, c.width, c.height);
    if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, c.width, c.height); }
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = o.color || '#3c2d20';
    const lines = String(text).split('\n');
    const fs = o.size || Math.min(c.height / lines.length * 0.7, 90);
    x.font = `${o.weight || 800} ${fs}px ${o.font || 'Rubik, sans-serif'}`;
    lines.forEach((l, k) => x.fillText(l, 256, (c.height / lines.length) * (k + 0.5), 490));
    tex.needsUpdate = true;
  };
  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: !o.bg, roughness: 0.9 }));
  if (!o.upright) m.rotation.x = -Math.PI / 2;
  return m;
}

// a flat shape on the ground from a map polygon
function ground(poly, color, y) {
  const sh = new THREE.Shape(poly.map(([u, v]) => { const p = uv(u, v); return new THREE.Vector2(p.x, -p.z); }));
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat(color));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}

// a ribbon along a smooth line through map points (the river, the canal, the roads)
function ribbon(points, width, color, y, smooth = true) {
  const pts = points.map(([u, v]) => uv(u, v, y));
  const curve = smooth ? new THREE.CatmullRomCurve3(pts) : null;
  const along = smooth ? curve.getSpacedPoints(90) : pts;
  const pos = [];
  for (let k = 0; k < along.length; k++) {
    const a = along[Math.max(0, k - 1)], b = along[Math.min(along.length - 1, k + 1)];
    const dir = b.clone().sub(a).setY(0).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(width / 2);
    const p = along[k];
    pos.push(p.x + side.x, y, p.z + side.z, p.x - side.x, y, p.z - side.z);
  }
  const idx = [];
  for (let k = 0; k < along.length - 1; k++) { const q = k * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(color, { roughness: 0.5, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  return m;
}

function pine(s = 1) {
  const g = new THREE.Group();
  g.add(at(cyl(0.05 * s, 0.2 * s, M.trunk, 5), 0, 0.1 * s, 0));
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.3 * s, 0.55 * s, 7), M.pine);
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.22 * s, 0.45 * s, 7), M.pine);
  c1.castShadow = c2.castShadow = true;
  g.add(at(c1, 0, 0.42 * s, 0), at(c2, 0, 0.72 * s, 0));
  return g;
}
function hill(w, h, d, color) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(color));
  m.scale.set(w, h, d);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// where each ridge's renter puts up a flag and grazes cattle: [u, v] spots, the first for the flag
const RIDGE_SPOTS = [
  [[0.2, 0.03], [0.06, 0.04], [0.1, 0.02], [0.17, 0.07], [0.04, 0.08]],
  [[0.36, 0.03], [0.45, 0.04], [0.55, 0.025], [0.72, 0.035], [0.83, 0.03], [0.92, 0.04], [0.5, 0.085], [0.77, 0.085]],
  [[0.03, 0.3], [0.03, 0.42], [0.12, 0.6], [0.04, 0.7], [0.11, 0.78], [0.03, 0.85], [0.12, 0.36], [0.05, 0.57]],
  [[0.2, 0.965], [0.26, 0.97], [0.34, 0.905], [0.4, 0.975], [0.55, 0.9], [0.6, 0.97], [0.68, 0.91], [0.72, 0.97], [0.3, 0.92], [0.5, 0.97]],
];

function buildValley(scene) {
  const group = new THREE.Group();
  scene.add(group);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // dry grass under everything, then the parcels
  const base = box(IN - 0.06, 0.26, IN - 0.06, mat('#d9c46e'));
  base.position.y = 0.13;
  base.receiveShadow = true;
  group.add(base);
  for (const p of PARCELS) {
    group.add(ground(p.poly, '#3f7a2e', 0.262));
    const inset = shrink(p.poly, 0.006);
    group.add(ground(inset, '#9cc95a', 0.266));
  }
  // the river, the canal and the roads
  group.add(ribbon(RIVER, 0.62, '#2f6e3a', 0.268), ribbon(RIVER, 0.42, '#3d8fd0', 0.272));
  group.add(ribbon(CANAL, 0.4, '#2f6e3a', 0.268), ribbon(CANAL, 0.24, '#3d8fd0', 0.272));
  for (const r of ROADS) group.add(ribbon(r, 0.2, '#b5533c', 0.27, false));
  // bridges where the roads cross the water
  for (const [u, v, rot] of [[0.775, 0.575, 0], [0.6, 0.575, 0], [0.743, 0.285, 0]]) {
    const b = at(box(0.6, 0.06, 0.34, M.wood), uv(u, v).x, 0.3, uv(u, v).z);
    b.rotation.y = rot;
    group.add(b);
  }
  // timber all down the west side, with a knob of pines in the north-west corner
  group.add(ground([[0, 0], [0.22, 0], [0.22, 0.1], [0.15, 0.12], [0.15, 0.92], [0, 0.92]], '#2f6b2a', 0.264));
  for (let k = 0; k < 70; k++) {
    const u = 0.02 + rnd() * 0.11, v = 0.03 + rnd() * 0.86;
    const pnt = uv(u, v);
    group.add(at(pine(0.9 + rnd() * 0.6), pnt.x, 0.26, pnt.z));
  }
  for (let k = 0; k < 10; k++) { const pnt = uv(0.13 + rnd() * 0.08, 0.02 + rnd() * 0.07); group.add(at(pine(0.8 + rnd() * 0.4), pnt.x, 0.26, pnt.z)); }
  // the grazing ridges: low hills and sagebrush along the north and the south
  for (const [u0, u1, v0, v1, n] of [[0.26, 0.98, 0.015, 0.1, 9], [0.17, 0.78, 0.89, 0.985, 8]]) {
    for (let k = 0; k < n; k++) {
      const u = u0 + ((k + 0.5) / n) * (u1 - u0), v = (v0 + v1) / 2 + (rnd() - 0.5) * 0.02;
      const h = hill(0.9 + rnd() * 0.5, 0.35 + rnd() * 0.3, 0.55 + rnd() * 0.2, k % 2 ? '#c9b064' : '#bba257');
      const pnt = uv(u, v);
      h.position.set(pnt.x, 0.26, pnt.z);
      group.add(h);
    }
    for (let k = 0; k < 26; k++) {
      const pnt = uv(u0 + rnd() * (u1 - u0), v0 + rnd() * (v1 - v0));
      group.add(at(ball(0.08 + rnd() * 0.05, M.sage, 6), pnt.x, 0.3, pnt.z));
    }
  }
  // each label reads the right way up from its own edge of the board
  const label = (text, u, v, w, color, rot = 0, y = 0.95) => { const t = textPlane(text, w, w / 6, { color, weight: 800 }); const pnt = uv(u, v); t.position.set(pnt.x, y, pnt.z); t.rotation.z = rot; group.add(t); };
  // the four ridges you can rent for grazing (rules.js RIDGES, in the same order)
  label('North Ridge · 30 head', 0.62, 0.06, 4.6, '#6a4f1c', Math.PI);
  label('South Ridge · 50 head', 0.46, 0.935, 4.6, '#6a4f1c');
  label('Timberline · 40 head', 0.07, 0.5, 4.6, '#eaf3d2', -Math.PI / 2);
  label('Pine Knob · 20 head', 0.11, 0.105, 2.6, '#eaf3d2', Math.PI, 1.7);
  // the game's sign in the south-east corner
  const sign = new THREE.Group();
  sign.add(at(box(0.08, 1.2, 0.08, M.wood), -0.9, 0.6, 0), at(box(0.08, 1.2, 0.08, M.wood), 0.9, 0.6, 0));
  sign.add(at(box(2.3, 1.0, 0.08, M.barn), 0, 1.15, 0));
  const words = textPlane('Game of\nFarms', 2.1, 0.86, { upright: true, color: '#fff3d6', font: '"Abril Fatface", Georgia, serif', weight: 400 });
  words.position.set(0, 1.15, 0.05);
  sign.add(words);
  const sp = uv(0.89, 0.93);
  sign.position.set(sp.x, 0.26, sp.z);
  sign.rotation.y = -0.35;
  group.add(sign);
  return { group };
}

// a polygon pulled in toward its middle (for the parcels' dark green edges)
function shrink(poly, by) {
  const cu = poly.reduce((a, p) => a + p[0], 0) / poly.length, cv = poly.reduce((a, p) => a + p[1], 0) / poly.length;
  return poly.map(([u, v]) => { const du = u - cu, dv = v - cv, l = Math.hypot(du, dv) || 1; return [u - (du / l) * by * 1.4, v - (dv / l) * by * 1.4]; });
}

// a fence of posts and rails round a parcel, in the farmer's color
function fenceAround(poly, paint) {
  const g = new THREE.Group();
  const pts = shrink(poly, 0.01).map(([u, v]) => uv(u, v, 0.27));
  for (let k = 0; k < pts.length; k++) {
    const a = pts[k], b = pts[(k + 1) % pts.length];
    const len = a.distanceTo(b);
    const rail = box(len, 0.06, 0.05, paint);
    rail.position.copy(a.clone().lerp(b, 0.5)).setY(0.45);
    rail.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
    g.add(rail);
    const posts = Math.max(1, Math.round(len / 0.9));
    for (let q = 0; q < posts; q++) g.add(at(box(0.08, 0.32, 0.08, M.wood), a.x + (b.x - a.x) * q / posts, 0.42, a.z + (b.z - a.z) * q / posts));
  }
  return g;
}

// the farmer's name on a little sign by the house
function nameSign(name, color) {
  const g = new THREE.Group();
  g.add(at(box(0.05, 0.5, 0.05, M.wood), -0.45, 0.25, 0), at(box(0.05, 0.5, 0.05, M.wood), 0.45, 0.25, 0));
  g.add(at(box(1.1, 0.34, 0.05, mat(color)), 0, 0.5, 0));
  const t = textPlane(name, 1.04, 0.3, { upright: true, color: '#fff', bg: color });
  t.position.set(0, 0.5, 0.03);
  g.add(t);
  return g;
}

// ---- the world ---------------------------------------------------------------------------
export function createFarm3D(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#a9d6ee');
  scene.fog = new THREE.Fog('#cfe8f2', 40, 95);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight('#dff1ff', '#56703a', 1.0));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.3);
  sun.position.set(-12, 22, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  // the countryside around the board: rolling grass and a patchwork of far fields
  const land = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mat('#78a648'));
  land.rotation.x = -Math.PI / 2;
  land.receiveShadow = true;
  scene.add(land);
  const patchCols = ['#8fb85a', '#c9b25a', '#6a9440', '#a8c070', '#d8c27a'];
  for (let k = 0; k < 60; k++) {
    const a = (k / 60) * Math.PI * 2 + (k % 3) * 0.2, d = 18 + (k % 5) * 6;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(5 + (k % 4), 4 + (k % 3)), mat(patchCols[k % patchCols.length]));
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = a;
    p.position.set(Math.cos(a) * d, 0.01 + k * 0.0004, Math.sin(a) * d);
    p.receiveShadow = true;
    scene.add(p);
  }
  // trees and a windmill out past the board
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2 + 0.13, d = 15 + (k % 4) * 1.4;
    const t = tree();
    t.scale.setScalar(2.2 + (k % 3) * 0.5);
    t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    scene.add(t);
  }
  const mill = new THREE.Group();
  mill.add(at(cyl(0.12, 4, M.wood, 6), 0, 2, 0));
  const blades = new THREE.Group();
  for (let k = 0; k < 8; k++) { const b = box(0.12, 1.2, 0.02, M.trim); b.position.y = 0.6; const arm = new THREE.Group(); arm.add(b); arm.rotation.z = (k / 8) * Math.PI * 2; blades.add(arm); }
  blades.position.set(0, 4, 0.12);
  mill.add(blades);
  mill.position.set(-14, 0, -13);
  scene.add(mill);
  const barnBig = new THREE.Group();
  barnBig.add(at(box(2.4, 1.6, 1.8, M.barn), 0, 0.8, 0));
  const roofG = new THREE.CylinderGeometry(1.3, 1.3, 2.6, 3, 1);
  const roof = new THREE.Mesh(roofG, M.roof);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.x = Math.PI / 6;
  roof.position.y = 1.9;
  roof.castShadow = true;
  barnBig.add(roof);
  barnBig.add(at(box(0.8, 1, 0.05, M.trim), 0, 0.5, 0.92));
  barnBig.add(at(cyl(0.5, 3.2, mat('#cfd6d9'), 14), 1.8, 1.6, 0));
  barnBig.position.set(14, 0, -13);
  barnBig.rotation.y = -0.6;
  scene.add(barnBig);

  // the board: a wooden frame with the 52 weeks on it
  const rim = box(N * T + 0.6, 0.2, N * T + 0.6, mat('#6a3f22'));
  rim.position.y = 0.1;
  scene.add(rim);
  const tiles = [];
  for (let i = 0; i < 52; i++) {
    const top = new THREE.MeshStandardMaterial({ map: tileTexture(i), roughness: 0.8 });
    const side = mat(SQ[i].season !== undefined ? CROP_COL[SQ[i].crop] : '#e6d6ae');
    const t = new THREE.Mesh(new THREE.BoxGeometry(T * 0.95, 0.16, T * 0.95), [side, side, top, side, side, side]);
    const p = squarePos(i);
    t.position.set(p.x, TILE_Y - 0.08, p.z);
    // the words read the right way up from outside the board, where the camera follows the trucks
    t.rotation.y = i < 13 ? Math.PI : i < 26 ? Math.PI / 2 : i < 39 ? 0 : -Math.PI / 2;
    t.receiveShadow = true;
    t.castShadow = true;
    scene.add(t);
    tiles.push(t);
  }
  const valley = buildValley(scene);

  // ---- the farms in the middle -----------------------------------------------------------
  const farms = [];   // per seat: { group, plot: {x, z, w, d}, own, items }
  function setPlayers(list) {
    for (const f of farms) { scene.remove(f.group); if (f.fence) valley.group.remove(f.fence); }
    farms.length = 0;
    for (const t of trucks) scene.remove(t.obj);
    trucks.length = 0;
    list.forEach((p, i) => {
      const parcel = PARCELS[PARCEL_ORDER[i]];
      const y = parcel.yard;
      const c = uv(y.u, y.v);
      const plot = { x: c.x, z: c.z, w: y.w * IN, d: y.d * IN };
      const group = new THREE.Group();
      group.position.set(plot.x, 0.3, plot.z);
      group.rotation.y = y.rot || 0;
      const paint = mat(p.color);
      const fx = plot.w / 2, fz = plot.d / 2;
      // the farmer's fence goes all the way round the parcel, in their color
      const fence = fenceAround(parcel.poly, paint);
      valley.group.add(fence);
      // the farmhouse, a flag and a sign with the farmer's name
      const house = new THREE.Group();
      house.add(at(box(0.7, 0.5, 0.55, M.trim), 0, 0.25, 0));
      const hr = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.36, 4), paint);
      hr.rotation.y = Math.PI / 4;
      hr.position.y = 0.68;
      hr.castShadow = true;
      house.add(hr);
      house.position.set(-fx + 0.55, 0, -fz + 0.5);
      group.add(house);
      group.add(at(cyl(0.025, 0.9, M.wood, 6), fx - 0.25, 0.45, -fz + 0.25));
      group.add(at(box(0.36, 0.22, 0.02, paint), fx - 0.07, 0.78, -fz + 0.25));
      const sign = nameSign(p.name, p.color);
      sign.position.set(-fx + 1.5, 0, -fz + 0.35);
      group.add(sign);
      scene.add(group);
      farms.push({ group, plot, own: null, items: new THREE.Group(), color: p.color, fence });
      group.add(farms[i].items);
      const tk = truck(p.color);
      scene.add(tk);
      trucks.push({ obj: tk, pos: 0, drive: null });
    });
    placeTrucks(true);
  }

  // what a farm owns, drawn: one patch per field, cattle in the pasture, machines by the house
  function setFarm(seat, own, grow) {
    const f = farms[seat];
    if (!f) return;
    const prev = f.own;
    f.own = Object.assign({}, own);
    f.group.remove(f.items);
    f.items = new THREE.Group();
    f.group.add(f.items);
    const { w, d } = f.plot;
    const list = [];
    for (const k of ['hay', 'wheat', 'corn', 'orchard']) for (let n = 0; n < own[k]; n++) list.push({ k, n, fresh: prev && n >= prev[k] });
    // fields fill a grid to the right of the house; cattle get the bottom strip
    const cows = Math.min(own.cattle, 14);
    const pasture = cows ? Math.min(1.1, d * 0.3) : 0;
    const areaW = w - 0.3, areaD = Math.max(0.7, d - 1.1 - pasture);
    const n = Math.max(1, list.length);
    let cols = Math.ceil(Math.sqrt(n * areaW / Math.max(0.5, areaD)));
    cols = Math.max(1, Math.min(n, cols));
    const rows = Math.ceil(n / cols);
    const size = Math.min(areaW / cols, areaD / rows, 1.3);
    list.forEach((it, i) => {
      const p = patch(it.k, size);
      const cx = -areaW / 2 + size * ((i % cols) + 0.5) + (areaW - cols * size) / 2;
      const cz = -d / 2 + 1.05 + size * (Math.floor(i / cols) + 0.5);
      p.position.set(cx, 0, cz);
      if (it.fresh && grow) pop(p);
      f.items.add(p);
    });
    for (let k = 0; k < cows; k++) {
      const c = cow();
      c.position.set(-w / 2 + 0.35 + ((k * 0.61) % (w - 0.7)), 0, d / 2 - pasture / 2 - 0.1 + ((k % 3) - 1) * pasture * 0.25);
      c.rotation.y = (k * 2.1) % (Math.PI * 2);
      c.userData.wander = k * 0.7;
      if (prev && k >= Math.min(prev.cattle, 14) && grow) pop(c);
      f.items.add(c);
    }
    if (own.tractor) { const t = tractor(); t.position.set(-w / 2 + 1.4, 0, -d / 2 + 0.45); if (prev && !prev.tractor && grow) pop(t); f.items.add(t); }
    if (own.harvester) { const h = harvester(); h.position.set(-w / 2 + 2.1, 0, -d / 2 + 0.45); if (prev && !prev.harvester && grow) pop(h); f.items.add(h); }
    renderer.shadowMap.needsUpdate = true;
  }

  // something new drops onto the farm with a bounce and a puff of dust
  const pops = [];
  function pop(o) { o.scale.setScalar(0.01); pops.push({ o, t0: now() }); }

  // ---- the ridges: a flag and grazing cattle for whoever rents each one -------------------------
  const ridgeGroups = RIDGE_SPOTS.map(() => { const g = new THREE.Group(); scene.add(g); return g; });
  const ridgeKey = [];
  // the height of the ground (hills included) at a spot in the valley
  const ray = new THREE.Raycaster();
  function groundAt(p) {
    ray.set(new THREE.Vector3(p.x, 20, p.z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObjects(valley.group.children, true).find((h) => !(h.object.geometry instanceof THREE.ConeGeometry));
    return hit ? hit.point.y : 0.27;
  }
  function setRidges(list, grow) {
    list.forEach((who, r) => {
      const key = who ? who.color : '';
      if (ridgeKey[r] === key) return;
      ridgeKey[r] = key;
      const g = ridgeGroups[r];
      while (g.children.length) g.remove(g.children[0]);
      if (!who) return;
      const spots = RIDGE_SPOTS[r];
      const [fu, fv] = spots[0];
      const fp = uv(fu, fv);
      const flag = new THREE.Group();
      flag.add(at(cyl(0.03, 1.3, M.wood, 6), 0, 0.65, 0));
      flag.add(at(box(0.5, 0.3, 0.02, mat(who.color)), 0.26, 1.12, 0));
      flag.position.set(fp.x, groundAt(fp) - 0.05, fp.z);
      g.add(flag);
      if (grow) pop(flag);
      spots.slice(1).forEach(([u, v], k) => {
        const c = cow();
        const p = uv(u, v);
        c.position.set(p.x, groundAt(p) - 0.04, p.z);
        c.rotation.y = (k * 2.3) % (Math.PI * 2);
        c.userData.wander = k * 0.9;
        g.add(c);
        if (grow) pop(c);
      });
    });
    renderer.shadowMap.needsUpdate = true;
  }
  function ridge(r) {
    if (look.on) return;
    const spots = RIDGE_SPOTS[r];
    const c = spots.reduce((a, [u, v]) => a.add(uv(u, v)), new THREE.Vector3()).multiplyScalar(1 / spots.length);
    const out = new THREE.Vector3(Math.abs(c.x) > Math.abs(c.z) ? Math.sign(c.x) : 0, 0, Math.abs(c.z) >= Math.abs(c.x) ? Math.sign(c.z) : 0);
    // from outside the board, looking in over the ridge (its name reads the right way up from there)
    aim(c.clone().addScaledVector(out, 6).setY(7), c.clone().addScaledVector(out, -2).setY(0.4), 2.4);
  }

  // ---- trucks --------------------------------------------------------------------------------
  const trucks = [];
  function slotOffset(seat, pos) {
    const here = trucks.map((t, i) => (t.pos === pos ? i : -1)).filter((i) => i >= 0);
    const k = here.indexOf(seat), n = here.length;
    if (n <= 1) return new THREE.Vector3();
    const a = (k / n) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
  }
  function heading(pos) {
    // the way along the ring, clockwise
    const a = squarePos(pos), b = squarePos(pos + 1);
    return Math.atan2(-(b.z - a.z), b.x - a.x);
  }
  function placeTrucks(instant) {
    trucks.forEach((t, i) => {
      if (t.drive) return;
      const p = squarePos(t.pos).add(slotOffset(i, t.pos));
      if (instant) { t.obj.position.copy(p); t.obj.rotation.y = heading(t.pos); }
      else t.rest = p;
    });
  }
  // drive along the road to square `to` (one square or many), in ms.
  // ease: 'in' pulls away, 'out' pulls up, 'both' does both, 'none' keeps rolling at speed.
  // Speeding up and slowing down take twice as long as cruising one square, so a run of
  // steps (in, none, none, ..., out) is one smooth drive.
  function drive(seat, to, ms, ease = 'both') {
    const t = trucks[seat];
    if (!t) return;
    const pts = [t.obj.position.clone()];
    let i = t.pos;
    for (let guard = 0; i !== to && guard < 60; guard++) { i = (i + 1) % 52; if (i !== to) pts.push(squarePos(i)); }
    t.pos = to;
    pts.push(squarePos(to).add(slotOffset(seat, to)));
    const lens = [0];
    for (let k = 1; k < pts.length; k++) lens.push(lens[k - 1] + pts[k].distanceTo(pts[k - 1]));
    t.drive = { pts, lens, total: lens[lens.length - 1] || 1e-6, t0: now(), dur: ms / 1000, ease, yaw: heading(to) };
    wake(ms / 1000 + 0.6);
  }
  function setPos(seat, pos) { if (trucks[seat]) { trucks[seat].pos = pos; trucks[seat].drive = null; placeTrucks(true); } }

  // ---- dice ---------------------------------------------------------------------------------
  const DIE = 0.75;
  function dieFace(n) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#fffdf6';
    x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#a8322a';
    const P = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]], 5: [[30, 30], [98, 30], [64, 64], [30, 98], [98, 98]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] };
    for (const [px, py] of P[n]) { x.beginPath(); x.arc(px, py, n === 1 ? 16 : 12, 0, Math.PI * 2); x.fill(); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const dieMats = [2, 5, 1, 6, 3, 4].map((n) => new THREE.MeshStandardMaterial({ map: dieFace(n), roughness: 0.35 }));
  const dice = [0, 1].map(() => {
    const d = new THREE.Mesh(new THREE.BoxGeometry(DIE, DIE, DIE), dieMats);
    d.castShadow = true;
    d.visible = false;
    scene.add(d);
    return d;
  });
  const DK = 2.1; // dice paths are planned on a smaller table: scale them up to the board
  let diePaths = null, dieStart = 0, dieCenter = new THREE.Vector3();
  function roll(o) {
    // the dice come in from the bottom of the screen, whichever way the camera faces
    camera.updateMatrixWorld();
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).setY(0).normalize();
    const from = [-up.x, -up.z];
    dieCenter = o.center ? o.center.clone().setY(0) : new THREE.Vector3();
    diePaths = DP.make({ from, power: o.power, angle: o.angle, faces: o.dice, seed: (o.dice[0] * 977 + o.dice[1] * 131 + Math.floor(performance.now())) >>> 0 });
    dieStart = now();
    dice.forEach((d, i) => { d.visible = i < diePaths.length; });
    wake(DP.DUR + 0.5);
  }
  function hideDie() { for (const d of dice) d.visible = false; }

  // ---- effects: coins, crops, fireworks, weather --------------------------------------------
  const parts = [];
  const pgeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  const coinGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12);
  function burst(center, n, opts) {
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(opts.coin ? coinGeo : pgeo, opts.mats[k % opts.mats.length]);
      m.position.copy(center);
      const a = Math.random() * Math.PI * 2, s = (opts.spread || 1.6) * (0.4 + Math.random() * 0.6);
      m.userData.v = new THREE.Vector3(Math.cos(a) * s, (opts.up || 4) * (0.7 + Math.random() * 0.6), Math.sin(a) * s);
      m.userData.spin = new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8);
      m.userData.life = opts.life || 1.8;
      m.userData.g = opts.g === undefined ? 9 : opts.g;
      m.userData.t0 = now() + (opts.stagger ? Math.random() * opts.stagger : 0);
      m.visible = false;
      scene.add(m);
      parts.push(m);
    }
    wake((opts.life || 1.8) + 0.5);
  }
  const fireMats = ['#ff6b6b', '#ffd84a', '#7fd88f', '#6bb8ff', '#d98cff', '#ffffff'].map((c) => new THREE.MeshBasicMaterial({ color: c }));
  function fireworks(center = new THREE.Vector3(0, 0, 0), shots = 5) {
    for (let s = 0; s < shots; s++) {
      setTimeout(() => {
        const c = center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, 5 + Math.random() * 3, (Math.random() - 0.5) * 6));
        burst(c, 40, { mats: [fireMats[s % fireMats.length], fireMats[(s + 2) % fireMats.length]], up: 2.5, spread: 3.2, g: 2.5, life: 1.6 });
      }, s * 380);
    }
  }
  const cropMat = { hay: [M.hay], wheat: [M.wheat], corn: [M.cob, M.stalk], orchard: [M.apple, M.leaf], cattle: [M.white, M.black] };
  function harvest(seat, crop) {
    const f = farms[seat];
    if (!f) return;
    const c = f.group.position.clone().add(new THREE.Vector3(0, 0.6, 0));
    burst(c, 26, { mats: cropMat[crop] || [M.hay], up: 4.5, spread: 1.4 });
    setTimeout(() => burst(c, 18, { coin: true, mats: [M.gold], up: 5.5, spread: 1.2, stagger: 0.5 }), 500);
  }
  function coins(seat) {
    const f = farms[seat];
    if (f) burst(f.group.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 12, { coin: true, mats: [M.gold], up: 4.5, spread: 1 });
  }
  // weather over a farm (or over everyone): rain, hail, frost
  const dropMat = { rain: new THREE.MeshBasicMaterial({ color: '#6bb8ff' }), hail: new THREE.MeshBasicMaterial({ color: '#ffffff' }), bugs: new THREE.MeshBasicMaterial({ color: '#4a6b1f' }) };
  function weather(kind, seat) {
    const centers = seat === null || seat === undefined ? farms.map((f) => f.group.position) : [farms[seat] && farms[seat].group.position].filter(Boolean);
    for (const c of centers) {
      for (let k = 0; k < 40; k++) {
        const m = new THREE.Mesh(kind === 'rain' ? new THREE.BoxGeometry(0.02, 0.22, 0.02) : pgeo, dropMat[kind] || dropMat.rain);
        m.position.set(c.x + (Math.random() - 0.5) * 3, 4 + Math.random() * 3, c.z + (Math.random() - 0.5) * 3);
        m.userData.v = new THREE.Vector3(0, kind === 'bugs' ? -1 : -7, 0);
        m.userData.spin = new THREE.Vector3();
        m.userData.life = 1.4;
        m.userData.g = 0;
        m.userData.t0 = now() + Math.random() * 1;
        m.userData.floor = 0.3;
        m.visible = false;
        scene.add(m);
        parts.push(m);
      }
    }
    wake(3);
  }

  // ---- the camera: it glides toward wherever the current moment wants it --------------------
  const cam = { pos: new THREE.Vector3(0, 25, 22), look: new THREE.Vector3(0, 0, 1), tPos: new THREE.Vector3(0, 25, 22), tLook: new THREE.Vector3(0, 0, 1), speed: 2.2 };
  const look = { on: false, yaw: 0, pitch: 0.85, dist: 22 };
  let follow = null; // a seat whose truck the camera keeps up with
  function aim(pos, lookAt, speed = 2.2) { cam.tPos.copy(pos); cam.tLook.copy(lookAt); cam.speed = speed; follow = null; wake(2.5); }
  function wide() { if (look.on) return; aim(new THREE.Vector3(3.2, 25, 21), new THREE.Vector3(3.2, 0, 1.2), 1.6); }
  function followTruck(seat) { if (look.on) return; follow = seat; wake(2); }
  function truckPose(seat) {
    const t = trucks[seat];
    const p = t.obj.position;
    const out = outward(t.pos);
    // behind and above the truck, outside the board, looking in across it
    const pos = p.clone().add(out.clone().multiplyScalar(6.5)).add(new THREE.Vector3(0, 6.5, 0));
    const lookAt = p.clone().add(out.clone().multiplyScalar(-2.2));
    return { pos, lookAt };
  }
  function plot(seat, close = false) {
    if (look.on) return;
    const f = farms[seat];
    if (!f) return;
    const c = f.group.position;
    const dist = close ? 4.2 : 6;
    aim(new THREE.Vector3(c.x * 0.6, dist * 1.05, c.z + dist), c.clone().add(new THREE.Vector3(0, 0.2, 0)), 2.6);
  }
  function lookAround(on) {
    look.on = on;
    if (on) {
      // start from where the camera is now
      const v = cam.pos.clone();
      look.dist = Math.max(10, Math.min(40, v.length()));
      look.yaw = Math.atan2(v.x, v.z);
      look.pitch = Math.max(0.35, Math.min(1.3, Math.asin(Math.min(1, v.y / look.dist))));
    }
    follow = null;
    wake(1);
  }
  function lookMove(dx, dy, zoom) {
    if (!look.on) return;
    look.yaw -= dx * 0.006;
    look.pitch = Math.max(0.35, Math.min(1.3, look.pitch + dy * 0.004));
    if (zoom) look.dist = Math.max(8, Math.min(40, look.dist / zoom));
    wake(1.5);
  }

  // ---- the frame loop ------------------------------------------------------------------------
  const clock0 = performance.now();
  const now = () => (performance.now() - clock0) / 1000;
  let awakeUntil = 0, tick = 0, last = now();
  function wake(s = 1) { awakeUntil = Math.max(awakeUntil, now() + s); }

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    wake(0.5);
  }
  addEventListener('resize', resize);
  resize();
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  function frame() {
    requestAnimationFrame(frame);
    const t = now();
    const awake = t < awakeUntil;
    tick++;
    if (!awake && tick % 2) return; // idle: half rate keeps a TV box or tablet cool
    const dt = Math.min(0.1, t - last);
    last = t;

    blades.rotation.z += dt * 0.8;
    // trucks driving round the road
    for (const tk of trucks) {
      const d = tk.drive;
      if (!d) continue;
      const u = Math.min(1, (t - d.t0) / d.dur);
      const e = d.ease === 'in' ? u * u : d.ease === 'out' ? 1 - (1 - u) * (1 - u) : d.ease === 'both' ? u * u * (3 - 2 * u) : u;
      const s = e * d.total;
      let k = 1;
      while (k < d.lens.length - 1 && d.lens[k] < s) k++;
      const a = d.pts[k - 1], b = d.pts[k];
      const f = Math.max(0, Math.min(1, (s - d.lens[k - 1]) / Math.max(1e-6, d.lens[k] - d.lens[k - 1])));
      tk.obj.position.lerpVectors(a, b, f);
      // a little rumble from the road while it's moving
      const moving = u < 1 && d.ease !== 'out' ? 1 : 1 - u;
      tk.obj.position.y = TILE_Y + Math.abs(Math.sin(t * 38)) * 0.018 * moving;
      // turn smoothly toward the way it's going (it swings round the corners)
      let want = b.distanceToSquared(a) > 1e-6 && u < 1 ? Math.atan2(-(b.z - a.z), b.x - a.x) : d.yaw;
      let dy = want - tk.obj.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      tk.obj.rotation.y += dy * (1 - Math.exp(-dt * 9));
      tk.obj.rotation.x = Math.max(-0.12, Math.min(0.12, -dy * 0.25)); // leans into the turn
      if (u >= 1 && Math.abs(dy) < 0.01) { tk.drive = null; tk.obj.rotation.x = 0; tk.obj.rotation.y = d.yaw; }
      else if (u >= 1) wake(0.2);
    }
    // cows graze about
    for (const f of farms) for (const o of f.items.children) if (o.userData.wander !== undefined) o.rotation.y += Math.sin(t * 0.5 + o.userData.wander) * dt * 0.3;
    for (const g of ridgeGroups) for (const o of g.children) if (o.userData.wander !== undefined) o.rotation.y += Math.sin(t * 0.5 + o.userData.wander) * dt * 0.3;
    // pops
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      const u = Math.min(1, (t - p.t0) / 0.6);
      const b = u - 1;
      p.o.scale.setScalar(Math.max(0.01, 1 + 2.7 * b * b * b + 1.7 * b * b)); // overshoots, then settles
      if (u >= 1) { p.o.scale.setScalar(1); pops.splice(i, 1); }
    }
    // the dice
    if (diePaths) {
      const el = t - dieStart;
      diePaths.forEach((path, i) => {
        const k = path.keys, die = dice[i];
        let j = 0;
        while (j < k.length - 2 && k[j + 1].t < el) j++;
        const a = k[j], b = k[j + 1];
        const f = Math.max(0, Math.min(1, (el - a.t) / (b.t - a.t)));
        die.position.set(dieCenter.x + (a.pos[0] + (b.pos[0] - a.pos[0]) * f) * DK, 0.32 + (a.pos[1] + (b.pos[1] - a.pos[1]) * f) * DK - 0.4 * DK + DIE / 2, dieCenter.z + (a.pos[2] + (b.pos[2] - a.pos[2]) * f) * DK);
        die.quaternion.set(...a.quat).slerp(new THREE.Quaternion(...b.quat), f);
      });
      if (el >= DP.DUR) diePaths = null;
    }
    // particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const m = parts[i];
      const u = m.userData;
      if (t < u.t0) continue;
      m.visible = true;
      u.v.y -= u.g * dt;
      m.position.addScaledVector(u.v, dt);
      m.rotation.x += u.spin.x * dt; m.rotation.y += u.spin.y * dt;
      if (u.floor !== undefined && m.position.y < u.floor) { m.position.y = u.floor; u.v.set(0, 0, 0); }
      if (t - u.t0 > u.life) { scene.remove(m); if (m.geometry !== pgeo && m.geometry !== coinGeo) m.geometry.dispose(); parts.splice(i, 1); }
    }
    // the camera
    if (look.on) {
      cam.tPos.set(Math.sin(look.yaw) * Math.cos(look.pitch) * look.dist, Math.sin(look.pitch) * look.dist, Math.cos(look.yaw) * Math.cos(look.pitch) * look.dist);
      cam.tLook.set(0, 0, 0);
      cam.speed = 6;
    } else if (follow !== null && trucks[follow]) {
      const p = truckPose(follow);
      cam.tPos.copy(p.pos);
      cam.tLook.copy(p.lookAt);
      cam.speed = 3.2;
    }
    const k = 1 - Math.exp(-cam.speed * dt);
    cam.pos.lerp(cam.tPos, k);
    cam.look.lerp(cam.tLook, k);
    if (cam.pos.distanceToSquared(cam.tPos) > 0.0004) wake(0.3);
    camera.position.copy(cam.pos);
    camera.lookAt(cam.look);
    if (awake || tick % 8 === 0) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  // for screenshots and tests: show the camera's target straight away
  function settle() { cam.pos.copy(cam.tPos); cam.look.copy(cam.tLook); wake(0.5); }

  return { setPlayers, setFarm, setRidges, ridge, setPos, drive, roll, hideDie, harvest, coins, fireworks, weather, wide, followTruck, plot, lookAround, lookMove, settle, wake, squarePos, renderer };
}

window.FARM3D_CREATE = createFarm3D;
window.dispatchEvent(new Event('farm3d-ready'));
