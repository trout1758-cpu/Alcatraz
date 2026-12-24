// Settlers — the pieces Explorers adds: ports, caravels, settlers and crews, and the fleet at
// sea. pieces.js places ports and crews with the others; the caravels are moved here.
//   port      a house on a quay with its lighthouse
//   caravel   two masts with slanting sails striped in the player's color, room for cargo between
//   settler   a covered wagon
//   crew      a sailor in the player's color, hat on, cutlass in hand
//   haul, spice   what a caravel brings home: a crate of fish, a sack of spice
import * as THREE from '../vendor/three.module.min.js';
import { woodMaterial, grained } from './grain.js';

const v2 = (list) => list.map(([x, y]) => new THREE.Vector2(x, y));
// a slanting sail on its long yard, bellied by the wind: the part of it from v0 to v1 (0 at the
// yard, 1 at the loose corner), so that a stripe can be its own cloth
function lateen(w, h, v0, v1) {
  const N = 7, pos = [], idx = [];
  const at = (u, v) => {
    // u along the yard from its low front end, v down from the yard to the sail's loose corner
    const x = -0.62 * w + u * w, y = u * h, X = x + (0.42 * w - x) * v, Y = y + (0.02 * h - y) * v;
    return [0.05 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 1.1 + 0.05)), Y, -X];
  };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const p = at(i / N, v0 + ((v1 - v0) * j) / N); pos.push(...p); }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// the hull, bow toward +z: ribs from the stern forward, each [z, half width, keel, rail]
function hull() {
  const ribs = [[-0.27, 0.07, 0.05, 0.19], [-0.235, 0.088, 0.02, 0.18], [-0.14, 0.1, -0.012, 0.13], [0, 0.104, -0.02, 0.105], [0.12, 0.088, -0.014, 0.115], [0.21, 0.05, 0.012, 0.145], [0.275, 0.006, 0.09, 0.18]];
  const cut = 6, pos = [], idx = [];
  for (const [z, w, k, r] of ribs) for (let i = 0; i <= cut; i++) { const a = (i / cut) * Math.PI; pos.push(-Math.cos(a) * w * (0.72 + 0.28 * Math.abs(Math.cos(a))), k + (r - k) * Math.pow(Math.abs(Math.cos(a)), 1.7), z); }
  const n = cut + 1;
  for (let j = 0; j + 1 < ribs.length; j++) for (let i = 0; i < cut; i++) { const a = j * n + i, b = a + n; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  for (let i = 1; i < cut; i++) idx.push(0, i + 1, i); // the flat stern
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const f = grained(g, 2);
  f.computeVertexNormals();
  return f;
}
function deck() {
  const s = new THREE.Shape(v2([[-0.06, -0.225], [0.06, -0.225], [0.096, -0.1], [0.096, 0.02], [0.08, 0.13], [0, 0.245], [-0.08, 0.13], [-0.096, 0.02], [-0.096, -0.1]]));
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(Math.PI / 2);
  g.scale(0.84, 1, 0.94);
  return grained(g, 2);
}
const box = (w, h, d) => grained(new THREE.BoxGeometry(w, h, d));

const GEO = {
  // port
  quay: box(0.37, 0.085, 0.27),
  house: box(0.17, 0.13, 0.19),
  roof: (() => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(v2([[-0.11, 0], [0.11, 0], [0, 0.11]])), { depth: 0.23, bevelEnabled: false }); g.translate(0, 0, -0.115); return grained(g, 2); })(),
  door: new THREE.BoxGeometry(0.05, 0.07, 0.01),
  tower: grained(new THREE.CylinderGeometry(0.046, 0.064, 0.3, 16), 1),
  band: new THREE.CylinderGeometry(0.0565, 0.0595, 0.055, 16, 1, true),
  gallery: grained(new THREE.CylinderGeometry(0.068, 0.056, 0.022, 16)),
  lantern: new THREE.CylinderGeometry(0.034, 0.034, 0.055, 12),
  dome: grained(new THREE.ConeGeometry(0.06, 0.07, 16), 1),
  barrel: grained(new THREE.LatheGeometry(v2([[0, 0], [0.022, 0], [0.028, 0.025], [0.022, 0.05], [0, 0.05]]), 12), 1),
  // caravel
  hull: hull(), deck: deck(),
  castle: box(0.13, 0.055, 0.09),
  mast: grained(new THREE.CylinderGeometry(0.008, 0.012, 0.46, 8), 1),
  yard: grained(new THREE.CylinderGeometry(0.005, 0.0075, 1, 6), 1),
  sail: [[0, 0.3], [0.3, 0.56], [0.56, 0.98]].map(([a, b]) => lateen(0.36, 0.34, a, b)),
  flag: (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.045, 0, 0, -0.022, -0.09], 3)); g.computeVertexNormals(); return g; })(),
  // settler
  bed: box(0.13, 0.045, 0.21),
  hood: (() => { const g = new THREE.CylinderGeometry(0.072, 0.072, 0.18, 16, 1, true, -Math.PI / 2, Math.PI); g.rotateX(-Math.PI / 2); return g; })(),
  hoop: (() => { const g = new THREE.TorusGeometry(0.073, 0.0055, 5, 14, Math.PI); return g; })(),
  wheel: (() => { const g = new THREE.CylinderGeometry(0.043, 0.043, 0.014, 18); g.rotateZ(Math.PI / 2); return grained(g); })(),
  hub: (() => { const g = new THREE.CylinderGeometry(0.013, 0.013, 0.02, 8); g.rotateZ(Math.PI / 2); return g; })(),
  shaft: box(0.012, 0.012, 0.12),
  // crew
  body: grained(new THREE.LatheGeometry(v2([[0, 0], [0.085, 0], [0.085, 0.025], [0.05, 0.09], [0.066, 0.16], [0.045, 0.2], [0, 0.21]]), 18), 1),
  head: new THREE.SphereGeometry(0.047, 14, 10),
  brim: grained((() => { const s = new THREE.Shape(); for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, r = 0.066 + 0.017 * Math.cos(3 * a); if (i) s.lineTo(Math.sin(a) * r, Math.cos(a) * r); else s.moveTo(0, r); } const g = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }); g.rotateX(-Math.PI / 2); return g; })()),
  crown: grained(new THREE.CylinderGeometry(0.03, 0.044, 0.045, 14), 1),
  blade: (() => { const s = new THREE.Shape(); s.moveTo(-0.008, 0); s.quadraticCurveTo(0.03, 0.07, 0.0, 0.15); s.quadraticCurveTo(0.004, 0.07, -0.022, 0); const g = new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false }); return g; })(),
  guard: new THREE.SphereGeometry(0.013, 8, 6),
  // cargo
  crate: box(0.09, 0.05, 0.075),
  fish: (() => { const b = new THREE.SphereGeometry(0.02, 8, 6); b.scale(2, 0.7, 0.8); return b; })(),
  sack: grained(new THREE.LatheGeometry(v2([[0, 0], [0.032, 0], [0.042, 0.022], [0.034, 0.05], [0.012, 0.065], [0.022, 0.082], [0, 0.078]]), 14), 1),
  tie: new THREE.TorusGeometry(0.0135, 0.0045, 5, 12).rotateX(Math.PI / 2),
};
const std = (color, roughness, more = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness }, more));
const CANVAS = std('#f6edd6', 0.9, { side: THREE.DoubleSide }), DOOR = std('#3a2a1c', 0.8), SKIN = woodMaterial('#e8c79a'), PLANK = woodMaterial('#b98a55'), DECK = woodMaterial('#b98a55', { side: THREE.DoubleSide }), DARK = woodMaterial('#6e4a2c'), WHITE = woodMaterial('#f4ecda');
const LIT = std('#ffe39a', 0.5, { emissive: '#ffb52e', emissiveIntensity: 0.9 }), STEEL = std('#dfe5ea', 0.3, { metalness: 0.5 }), GOLD = std('#f0bb3a', 0.32, { metalness: 0.5 }), SILVER = std('#a9c4d2', 0.35, { metalness: 0.3 }), JUTE = woodMaterial('#d8b984', { roughness: 0.85 }), SPICE = std('#d9561f', 0.95);
const kept = new Map();
const once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };

export const isFleet = (kind) => ['port', 'caravel', 'settler', 'crew', 'haul', 'spice'].includes(kind);

export function fleetShape(kind, color, ghost) {
  const g = new THREE.Group();
  const see = ghost && once(`g${color}`, () => std(color, 0.6, { transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  const paint = once(`w${color}`, () => woodMaterial(color)), cloth = once(`c${color}`, () => std(color, 0.85, { side: THREE.DoubleSide }));
  const add = (geo, x, y, z, mat = paint, into = g) => { const o = new THREE.Mesh(geo, see || mat); o.position.set(x, y, z); o.castShadow = !ghost; o.receiveShadow = true; into.add(o); return o; };
  if (kind === 'port') {
    add(GEO.quay, 0, 0.0425, 0, PLANK);
    add(GEO.house, 0.09, 0.15, 0);
    add(GEO.roof, 0.09, 0.215, 0);
    add(GEO.door, 0.09, 0.12, 0.096, DOOR);
    add(GEO.tower, -0.105, 0.235, -0.02);
    add(GEO.band, -0.105, 0.24, -0.02, WHITE);
    add(GEO.gallery, -0.105, 0.395, -0.02, WHITE);
    add(GEO.lantern, -0.105, 0.433, -0.02, LIT);
    add(GEO.dome, -0.105, 0.495, -0.02);
    if (!ghost) { add(GEO.barrel, -0.03, 0.085, 0.095, DARK); add(GEO.barrel, -0.09, 0.085, 0.1, DARK); }
    g.userData.lantern = new THREE.Vector3(-0.105, 0.433, -0.02);
    g.userData.chimney = new THREE.Vector3(0.09, 0.34, -0.05);
  } else if (kind === 'caravel') {
    const h = add(GEO.hull, 0, 0, 0);
    h.material.side = THREE.DoubleSide;
    h.receiveShadow = false; // (so thin that its shadow would fall through it)
    add(GEO.deck, 0, 0.078, 0, DECK);
    add(GEO.castle, 0, 0.165, -0.2);
    const rig = (z, k) => {
      const m = add(GEO.mast, 0, 0.09 + 0.23 * k, z, DARK);
      m.scale.y = k;
      const s = new THREE.Group();
      s.position.set(0.014, 0.17, z);
      s.scale.setScalar(k);
      g.add(s);
      GEO.sail.forEach((part, i) => add(part, 0, 0, 0, i === 1 ? cloth : CANVAS, s)); // striped
      const y = add(GEO.yard, 0, 0.17, 0.043, DARK, s);
      y.scale.y = 0.52;
      y.rotation.x = -Math.atan2(0.36, 0.34);
    };
    rig(0.075, 1);
    rig(-0.15, 0.74);
    add(GEO.flag, 0, 0.6, 0.075, cloth);
    g.scale.setScalar(1.25);
  } else if (kind === 'settler') {
    add(GEO.bed, 0, 0.072, 0);
    add(GEO.hood, 0, 0.093, 0, CANVAS);
    for (const z of [-0.09, 0, 0.09]) add(GEO.hoop, 0, 0.093, z, DARK);
    for (const x of [-0.074, 0.074]) for (const z of [-0.066, 0.066]) { add(GEO.wheel, x, 0.043, z, DARK); if (!ghost) add(GEO.hub, x, 0.043, z, GOLD); }
    for (const x of [-0.04, 0.04]) add(GEO.shaft, x, 0.062, 0.155, DARK);
    g.scale.setScalar(1.25);
  } else if (kind === 'crew') {
    add(GEO.body, 0, 0, 0);
    add(GEO.head, 0, 0.245, 0, SKIN);
    add(GEO.brim, 0, 0.268, 0, DARK);
    add(GEO.crown, 0, 0.3, 0);
    add(GEO.blade, 0.082, 0.12, 0.03, STEEL).rotation.z = -0.2;
    add(GEO.guard, 0.076, 0.12, 0.032, GOLD);
    g.scale.setScalar(1.1);
  } else if (kind === 'haul') {
    add(GEO.crate, 0, 0.025, 0, PLANK);
    for (const [x, z, r] of [[-0.02, -0.018, 0.4], [0.018, -0.006, -0.3], [-0.008, 0.02, 0.1], [0.024, 0.02, 0.9]]) add(GEO.fish, x, 0.056, z, SILVER).rotation.y = r;
  } else if (kind === 'spice') {
    add(GEO.sack, 0, 0, 0, JUTE);
    add(GEO.tie, 0, 0.0635, 0, SPICE);
    add(GEO.head, 0, 0.074, 0, SPICE).scale.set(0.38, 0.22, 0.38);
  }
  return g;
}

// ---- the fleet at sea -----------------------------------------------------------------------
const LEG = 0.5; // seconds from one tile to the next
const FLOAT = -0.05;
// state.caravels say where everyone is; course() says which way one went to get there
export function createFleet(world, root, island, fx) {
  const boats = []; // { seat, hex, obj, cargo, legs, t0, at, turn, phase }
  const courses = [];
  let arrive = null; // a cutscene is lifting the fog off this tile: nobody sails in before `until`

  function load(b, cargo, color) {
    const key = cargo.join();
    if (b.cargo === key) return;
    b.cargo = key;
    for (const o of b.hold) b.obj.remove(o);
    b.hold = [];
    let z = 0.025;
    for (const what of cargo) {
      const o = fleetShape(what, color, false), big = what === 'settler';
      o.scale.setScalar({ settler: 0.62, crew: 0.72 }[what] || 1);
      o.position.set(0, 0.08, big ? -0.02 : z);
      z -= 0.085;
      b.obj.add(o);
      b.hold.push(o);
    }
  }
  function sync(state, colors, instant) {
    const list = (state.caravels || []).slice(), now = world.time;
    // they sail first: the tiles on the way, then where they lie now
    for (const c of courses.splice(0)) {
      const b = boats.find((x) => x.seat === c.seat && x.hex === c.path[0]);
      if (!b) continue;
      b.hex = c.path[c.path.length - 1];
      b.way = (b.way || []).concat(c.path.slice(1));
    }
    const left = boats.slice(), pairs = [];
    const take = (c, test) => { const i = left.findIndex((b) => b.seat === c.seat && test(b)); return i < 0 ? null : left.splice(i, 1)[0]; };
    const rest = list.filter((c) => { const b = take(c, (x) => x.hex === c.hex); if (b) pairs.push([c, b]); return !b; });
    for (const c of rest) {
      let b = take(c, () => true);
      if (b) { b.way = (b.way || []).concat([c.hex]); b.hex = c.hex; } else {
        const obj = fleetShape('caravel', colors[c.seat] || '#999', false);
        root.add(obj);
        b = { seat: c.seat, hex: c.hex, obj, hold: [], cargo: '', way: null, legs: [], turn: null, phase: (c.seat * 2.3 + c.hex) % 6, born: instant ? -9 : now };
        boats.push(b);
        world.wake(1.5);
      }
      pairs.push([c, b]);
    }
    for (const b of left) { root.remove(b.obj); boats.splice(boats.indexOf(b), 1); }
    // everyone finds a berth on their tile, clear of signs, the pirate and each other
    const crowd = {};
    for (const [c, b] of pairs.sort((x, y) => x[0].hex - y[0].hex || x[0].seat - y[0].seat)) {
      const others = crowd[c.hex] || (crowd[c.hex] = []);
      const berth = island.berth(c.hex, others, Object.values(state.pirates || {}).includes(c.hex));
      others.push(berth);
      load(b, c.cargo, colors[c.seat] || '#999');
      const moved = !b.berth || berth.distanceTo(b.berth) > 0.01;
      b.berth = berth;
      if (instant || !b.at) { b.at = berth.clone(); b.legs = []; b.way = null; if (b.turn === null) b.turn = Math.atan2(-berth.x, -berth.z) + 1.1; continue; }
      if (!moved && !b.way) continue;
      const stops = (b.way || []).slice(0, -1).map((h) => island.hexPos(h, FLOAT)).concat([berth]);
      // (still under way: from wherever it is now)
      let at = b.at.clone(), t = now;
      b.legs = [];
      stops.forEach((to, i) => {
        if (arrive && i === stops.length - 1 && arrive.hex === c.hex) t = Math.max(t, arrive.until);
        const dur = Math.max(0.3, LEG * Math.min(1.3, at.distanceTo(to) / 1.73));
        b.legs.push({ from: at, to, t0: t, dur });
        at = to; t += dur;
      });
      b.way = null;
      world.wake(t - now + 0.5);
    }
    arrive = null;
  }
  const course = (seat, path) => { if (path.length > 1) courses.push({ seat, path }); };
  const fogAhead = (hex, seconds) => { arrive = { hex, until: world.time + seconds }; };

  let foam = 0;
  function frame(t, dt) {
    for (const b of boats) {
      let speed = 0;
      while (b.legs.length && t >= b.legs[0].t0) {
        const l = b.legs[0], a = Math.min(1, (t - l.t0) / l.dur), last = b.legs.length === 1 || b.legs[1].t0 > l.t0 + l.dur + 0.01;
        b.at.lerpVectors(l.from, l.to, last ? 1 - (1 - a) * (1 - a) : a);
        const dx = l.to.x - l.from.x, dz = l.to.z - l.from.z;
        if (Math.hypot(dx, dz) > 0.35) {
          const d = Math.atan2(dx, dz) - b.turn;
          b.turn += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 7);
          speed = 1;
        }
        if (a < 1) break;
        b.legs.shift();
      }
      if (speed && fx && t > foam) { foam = t + 0.07; fx.puff(b.obj.position.clone().add(new THREE.Vector3(-Math.sin(b.turn) * 0.3, 0.02, -Math.cos(b.turn) * 0.3)), { color: '#ffffff', vy: 0.02, life: 0.9, from: 0.05, to: 0.18, alpha: 0.5 }); }
      const age = Math.min(1, (t - b.born) / 0.7); // a new one slides down into the water
      b.obj.position.set(b.at.x, b.at.y + Math.sin(t * 1.6 + b.phase) * 0.012 + (1 - age) * (1 - age) * 0.8, b.at.z);
      b.obj.rotation.set(Math.sin(t * 1.1 + b.phase) * 0.035 - speed * 0.04, b.turn, Math.sin(t * 1.35 + b.phase) * 0.05, 'YXZ');
      if (age >= 1 && !b.splashed) { b.splashed = true; if (fx && t - b.born < 2) fx.dust(b.obj.position, 8, '#ffffff'); }
    }
  }
  const find = (seat, hex) => { const b = boats.find((x) => x.seat === seat && x.hex === hex); return b ? b.obj : null; };
  const ofSeat = (seat) => boats.filter((b) => b.seat === seat).map((b) => ({ kind: 'caravel', obj: b.obj }));
  return { sync, course, fogAhead, frame, find, ofSeat, get boats() { return boats; } };
}
