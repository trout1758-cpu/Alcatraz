// Game of Farms — the 3D board on the TV: the ring of 24 months, every farmer's farm in the
// middle (it grows as they buy), the trucks, the dice, and the camera that flies between
// them for each moment of a turn. tv.js drives it through window.FARM3D.
import * as THREE from './vendor/three.module.min.js';

const SQ = window.BF.SQUARES;
const { ICONS, MARKS, SEASON } = window.BF_ART;
const DP = window.DICEPATH;
const T = 2;              // a board square, in world units
const N = 7;              // squares along a side (7 x 4 - 4 = 24)
const HALF = (N * T) / 2; // 7
const TILE_Y = 0.32;      // the top of a square
const SEASON_COL = { winter: '#e4edf3', spring: '#d4e8ad', summer: '#f4df92', fall: '#f1bf84' };

// ---- where things are --------------------------------------------------------------------
// squares go clockwise from the top left corner (New Year), seen from the south (+z)
function cell(i) {
  i = ((i % 24) + 24) % 24;
  if (i <= 6) return [i, 0];
  if (i <= 12) return [6, i - 6];
  if (i <= 18) return [6 - (i - 12), 6];
  return [0, 6 - (i - 18)];
}
function squarePos(i) {
  const [c, r] = cell(i);
  return new THREE.Vector3((c - 3) * T, TILE_Y, (r - 3) * T);
}
// the way out from the middle, for a square (corners point diagonally)
function outward(i) {
  const p = squarePos(i);
  const v = new THREE.Vector3(Math.abs(p.x) > 5.9 ? Math.sign(p.x) : 0, 0, Math.abs(p.z) > 5.9 ? Math.sign(p.z) : 0);
  return v.normalize();
}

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
    const bg = nightly ? '#22305a' : SEASON_COL[SEASON(i)];
    x.fillStyle = bg;
    x.fillRect(0, 0, 256, 256);
    x.strokeStyle = sq.kind === 'harvest' ? '#e8b23e' : nightly ? '#121830' : '#00000022';
    x.lineWidth = sq.kind === 'harvest' ? 14 : 6;
    x.strokeRect(7, 7, 242, 242);
    x.textAlign = 'center';
    x.fillStyle = nightly ? '#e8b23e' : '#3c2d20';
    x.font = '800 28px Rubik, sans-serif';
    x.fillText((sq.kind === 'newyear' ? 'NEW YEAR' : sq.name.toUpperCase()), 128, 46, 230);
    const label = sq.kind === 'harvest' ? sq.label : sq.kind === 'almanac' ? 'Almanac' : sq.kind === 'deal' ? 'Deal card' : sq.kind === 'newyear' ? '+$5k · pay interest' : ({ 'Late January': 'Cold snap', 'Early March': 'Spring seed', 'Early April': 'Calving', 'Early June': 'June rains', 'Late August': 'County fair' })[sq.name];
    x.font = (sq.kind === 'harvest' ? '800 ' : '600 ') + '25px Rubik, sans-serif';
    x.fillStyle = nightly ? '#dfe6ff' : sq.kind === 'harvest' ? '#7a4c06' : sq.kind === 'deal' ? '#2f6b25' : sq.kind === 'almanac' ? '#1f3a5c' : '#4a3a2b';
    x.fillText(label, 128, 228, 236);
    if (sq.kind === 'harvest') {
      const img = svgImage(sq.crop);
      if (img.complete && img.naturalWidth) x.drawImage(img, 68, 64, 120, 120);
      else img.addEventListener('load', () => { draw(); tex.needsUpdate = true; }, { once: true });
    } else {
      x.font = '92px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      x.fillText(MARKS[sq.name] || MARKS[sq.kind] || '', 128, 160);
    }
    tex.needsUpdate = true;
  };
  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  return tex;
}

// ---- small models ------------------------------------------------------------------------
const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85 }, o));
const M = {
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
  g.scale.setScalar(1.15);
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
  scene.fog = new THREE.Fog('#cfe8f2', 30, 70);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight('#dff1ff', '#56703a', 1.0));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.3);
  sun.position.set(-10, 18, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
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
    const a = (k / 60) * Math.PI * 2 + (k % 3) * 0.2, d = 14 + (k % 5) * 6;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(5 + (k % 4), 4 + (k % 3)), mat(patchCols[k % patchCols.length]));
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = a;
    p.position.set(Math.cos(a) * d, 0.01 + k * 0.0004, Math.sin(a) * d);
    p.receiveShadow = true;
    scene.add(p);
  }
  // trees and a windmill out past the board
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2 + 0.13, d = 11.5 + (k % 4) * 1.4;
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
  mill.position.set(-10.5, 0, -9.5);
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
  barnBig.position.set(10.5, 0, -9.5);
  barnBig.rotation.y = -0.6;
  scene.add(barnBig);

  // the board: a wooden frame with the 24 squares on it
  const rim = box(N * T + 0.6, 0.2, N * T + 0.6, mat('#6a3f22'));
  rim.position.y = 0.1;
  scene.add(rim);
  const inner = box((N - 2) * T - 0.1, 0.24, (N - 2) * T - 0.1, mat('#86b052'));
  inner.position.y = 0.12;
  scene.add(inner);
  const tiles = [];
  for (let i = 0; i < 24; i++) {
    const top = new THREE.MeshStandardMaterial({ map: tileTexture(i), roughness: 0.8 });
    const side = mat(SQ[i].kind === 'harvest' ? '#b8892a' : '#e6d6ae');
    const t = new THREE.Mesh(new THREE.BoxGeometry(T * 0.95, 0.16, T * 0.95), [side, side, top, side, side, side]);
    const p = squarePos(i);
    t.position.set(p.x, TILE_Y - 0.08, p.z);
    // the words read the right way up from outside the board, where the camera follows the trucks
    t.rotation.y = i < 6 ? Math.PI : i < 12 ? Math.PI / 2 : i < 18 ? 0 : -Math.PI / 2;
    t.receiveShadow = true;
    t.castShadow = true;
    scene.add(t);
    tiles.push(t);
  }

  // ---- the farms in the middle -----------------------------------------------------------
  const farms = [];   // per seat: { group, plot: {x, z, w, d}, own, items }
  function layoutPlots(n) {
    const cols = n <= 2 ? n : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
    const W = (N - 2) * T - 0.6, D = (N - 2) * T - 0.6;
    const w = W / cols, d = D / rows;
    return Array.from({ length: n }, (_, i) => ({ x: -W / 2 + w * ((i % cols) + 0.5), z: -D / 2 + d * (Math.floor(i / cols) + 0.5), w: w - 0.3, d: d - 0.3 }));
  }

  function setPlayers(list) {
    for (const f of farms) scene.remove(f.group);
    farms.length = 0;
    for (const t of trucks) scene.remove(t.obj);
    trucks.length = 0;
    const plots = layoutPlots(list.length);
    list.forEach((p, i) => {
      const plot = plots[i];
      const group = new THREE.Group();
      group.position.set(plot.x, 0.24, plot.z);
      // fence posts and rails in the farmer's color
      const paint = mat(p.color);
      const fx = plot.w / 2, fz = plot.d / 2;
      for (const [x, z, w, d] of [[0, -fz, plot.w, 0.05], [0, fz, plot.w, 0.05], [-fx, 0, 0.05, plot.d], [fx, 0, 0.05, plot.d]]) group.add(at(box(w, 0.08, d, paint), x, 0.2, z));
      for (const [x, z] of [[-fx, -fz], [fx, -fz], [-fx, fz], [fx, fz]]) group.add(at(box(0.1, 0.34, 0.1, M.wood), x, 0.17, z));
      // the farmhouse and a flag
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
      scene.add(group);
      farms.push({ group, plot, own: null, items: new THREE.Group(), color: p.color });
      group.add(farms[i].items);
      const tk = truck(p.color);
      scene.add(tk);
      trucks.push({ obj: tk, pos: 0, hop: null });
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
    const areaW = w - 0.3, areaD = d - 1.1 - pasture;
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
      if (t.hop) return;
      const p = squarePos(t.pos).add(slotOffset(i, t.pos));
      if (instant) { t.obj.position.copy(p); t.obj.rotation.y = heading(t.pos); }
      else t.rest = p;
    });
  }
  // one hop to the next square (ms)
  function hop(seat, to, ms) {
    const t = trucks[seat];
    if (!t) return;
    const from = t.obj.position.clone();
    t.pos = to;
    const end = squarePos(to).add(slotOffset(seat, to));
    t.hop = { from, end, t0: now(), dur: ms / 1000, yaw0: t.obj.rotation.y, yaw1: heading(to) };
    wake(ms / 1000 + 0.3);
  }
  function setPos(seat, pos) { if (trucks[seat]) { trucks[seat].pos = pos; trucks[seat].hop = null; placeTrucks(true); } }

  // ---- dice ---------------------------------------------------------------------------------
  const DIE = 0.62;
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
  const die = new THREE.Mesh(new THREE.BoxGeometry(DIE, DIE, DIE), dieMats);
  die.castShadow = true;
  die.visible = false;
  scene.add(die);
  const DK = 1.5; // dice paths are planned on a smaller table: scale them up to the board
  let diePath = null, dieStart = 0, dieCenter = new THREE.Vector3();
  function roll(o) {
    // the dice come in from the bottom of the screen, whichever way the camera faces
    camera.updateMatrixWorld();
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).setY(0).normalize();
    const from = [-up.x, -up.z];
    dieCenter = o.center ? o.center.clone().setY(0) : new THREE.Vector3();
    diePath = DP.make({ from, power: o.power, angle: o.angle, faces: [o.die], seed: (o.die * 977 + Math.floor(performance.now())) >>> 0 })[0];
    dieStart = now();
    die.visible = true;
    wake(DP.DUR + 0.5);
  }
  function hideDie() { die.visible = false; }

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
  const cam = { pos: new THREE.Vector3(0, 19, 17), look: new THREE.Vector3(0, 0, 1), tPos: new THREE.Vector3(0, 19, 17), tLook: new THREE.Vector3(0, 0, 1), speed: 2.2 };
  const look = { on: false, yaw: 0, pitch: 0.85, dist: 22 };
  let follow = null; // a seat whose truck the camera keeps up with
  function aim(pos, lookAt, speed = 2.2) { cam.tPos.copy(pos); cam.tLook.copy(lookAt); cam.speed = speed; follow = null; wake(2.5); }
  function wide() { if (look.on) return; aim(new THREE.Vector3(0, 19, 17), new THREE.Vector3(0, 0, 0.8), 1.6); }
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
      look.dist = Math.max(10, Math.min(32, v.length()));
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
    if (zoom) look.dist = Math.max(8, Math.min(32, look.dist / zoom));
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
    // trucks hopping square to square
    for (const tk of trucks) {
      if (!tk.hop) continue;
      const h = tk.hop;
      const u = Math.min(1, (t - h.t0) / h.dur);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      tk.obj.position.lerpVectors(h.from, h.end, e);
      tk.obj.position.y = h.end.y + Math.sin(u * Math.PI) * 0.55;
      let dy = h.yaw1 - h.yaw0;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      tk.obj.rotation.y = h.yaw0 + dy * Math.min(1, u * 1.6);
      tk.obj.rotation.z = Math.sin(u * Math.PI * 2) * 0.12;
      if (u >= 1) { tk.hop = null; tk.obj.rotation.z = 0; }
    }
    // cows graze about
    for (const f of farms) for (const o of f.items.children) if (o.userData.wander !== undefined) o.rotation.y += Math.sin(t * 0.5 + o.userData.wander) * dt * 0.3;
    // pops
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      const u = Math.min(1, (t - p.t0) / 0.6);
      const b = u - 1;
      p.o.scale.setScalar(Math.max(0.01, 1 + 2.7 * b * b * b + 1.7 * b * b)); // overshoots, then settles
      if (u >= 1) { p.o.scale.setScalar(1); pops.splice(i, 1); }
    }
    // the die
    if (diePath) {
      const k = diePath.keys, el = t - dieStart;
      let j = 0;
      while (j < k.length - 2 && k[j + 1].t < el) j++;
      const a = k[j], b = k[j + 1];
      const f = Math.max(0, Math.min(1, (el - a.t) / (b.t - a.t)));
      die.position.set(dieCenter.x + (a.pos[0] + (b.pos[0] - a.pos[0]) * f) * DK, 0.32 + (a.pos[1] + (b.pos[1] - a.pos[1]) * f) * DK - 0.4 * DK + DIE / 2, dieCenter.z + (a.pos[2] + (b.pos[2] - a.pos[2]) * f) * DK);
      die.quaternion.set(...a.quat).slerp(new THREE.Quaternion(...b.quat), f);
      if (el >= DP.DUR) diePath = null;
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

  return { setPlayers, setFarm, setPos, hop, roll, hideDie, harvest, coins, fireworks, weather, wide, followTruck, plot, lookAround, lookMove, settle, wake, squarePos, renderer };
}

window.FARM3D_CREATE = createFarm3D;
window.dispatchEvent(new Event('farm3d-ready'));
