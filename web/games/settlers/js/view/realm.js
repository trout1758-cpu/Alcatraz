// Settlers — the pieces Cities & Knights adds: knights of three ranks, city walls, the
// metropolis tower, the merchant's tent and the barbarians' longship. pieces.js places them
// with the others; realmShape() makes one.
//   man1r ... man3a   a knight: its rank, and r(esting) or a(ctive). Active knights stand on
//                     gold in bright helmets with their swords up. Studs on the base: the rank.
//   wall              stone round a city, its towers capped in the player's color
//   metro-<track>     a tower in the track's color with a golden dome, over a city's hall
//   merchant          a striped tent flying its owner's pennant
//   longship          the barbarians
import * as THREE from '../vendor/three.module.min.js';
import { woodMaterial, grained } from './grain.js';

export const TRACK_COLOR = { trade: '#e0a92a', politics: '#2f6fd6', science: '#3f9a4b' };
const v2 = (list) => list.map(([x, y]) => new THREE.Vector2(x, y));
const extrude = (s, depth, bevel = 0.006) => { const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -depth / 2); return g; };

const GEO = {
  base: new THREE.CylinderGeometry(0.165, 0.18, 0.04, 28),
  rim: (() => { const g = new THREE.RingGeometry(0.105, 0.158, 32); g.rotateX(-Math.PI / 2); return g; })(),
  stud: new THREE.SphereGeometry(0.021, 10, 8),
  tunic: new THREE.LatheGeometry(v2([[0, 0], [0.1, 0], [0.098, 0.03], [0.066, 0.12], [0.084, 0.19], [0.066, 0.235], [0, 0.25]]), 20),
  belt: new THREE.TorusGeometry(0.069, 0.011, 6, 20).rotateX(Math.PI / 2),
  helm: new THREE.CylinderGeometry(0.06, 0.066, 0.09, 18),
  dome: new THREE.SphereGeometry(0.06, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  slit: new THREE.BoxGeometry(0.078, 0.014, 0.02),
  nose: new THREE.BoxGeometry(0.012, 0.075, 0.016),
  shoulder: new THREE.SphereGeometry(0.036, 12, 8),
  crown: new THREE.CylinderGeometry(0.069, 0.066, 0.026, 18, 1, true),
  plume: (() => { const s = new THREE.Shape(); s.moveTo(-0.02, 0); s.quadraticCurveTo(-0.05, 0.085, 0.03, 0.085); s.quadraticCurveTo(0.1, 0.07, 0.105, -0.03); s.quadraticCurveTo(0.07, 0.02, 0.02, 0); return extrude(s, 0.02).rotateY(Math.PI / 2); })(),
  shield: (() => { const s = new THREE.Shape(); s.moveTo(-0.06, 0.06); s.lineTo(0.06, 0.06); s.lineTo(0.06, 0); s.quadraticCurveTo(0.05, -0.06, 0, -0.09); s.quadraticCurveTo(-0.05, -0.06, -0.06, 0); return extrude(s, 0.014); })(),
  blade: new THREE.BoxGeometry(0.02, 0.25, 0.007),
  guard: new THREE.BoxGeometry(0.075, 0.014, 0.018),
  grip: new THREE.CylinderGeometry(0.008, 0.008, 0.05, 6),
  // walls
  side: new THREE.BoxGeometry(1, 0.1, 0.045),
  merlon: new THREE.BoxGeometry(0.042, 0.032, 0.048),
  turret: new THREE.CylinderGeometry(0.043, 0.05, 0.16, 10),
  cap: new THREE.ConeGeometry(0.062, 0.075, 10),
  // a metropolis
  spire: new THREE.CylinderGeometry(0.066, 0.078, 0.36, 8),
  collar: new THREE.CylinderGeometry(0.115, 0.085, 0.045, 8),
  arch: new THREE.BoxGeometry(0.026, 0.07, 0.01),
  cupola: new THREE.SphereGeometry(0.083, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  finial: new THREE.ConeGeometry(0.014, 0.1, 8),
  // the merchant
  drum: new THREE.CylinderGeometry(0.17, 0.17, 0.16, 16),
  crate: new THREE.BoxGeometry(0.075, 0.06, 0.075),
  pole: new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6),
  flag: (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.075, 0, 0.13, -0.037, 0], 3)); g.computeVertexNormals(); return g; })(),
  // the longship
  keel: (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.4, 0.3); s.quadraticCurveTo(-0.42, 0.06, -0.26, -0.01); s.lineTo(0.26, -0.01); s.quadraticCurveTo(0.42, 0.06, 0.41, 0.36);
    s.lineTo(0.375, 0.36); s.quadraticCurveTo(0.36, 0.15, 0.24, 0.115); s.lineTo(-0.24, 0.115); s.quadraticCurveTo(-0.36, 0.14, -0.365, 0.3);
    return extrude(s, 0.17, 0.014);
  })(),
  head: (() => { const s = new THREE.Shape(); s.moveTo(-0.03, 0); s.lineTo(0.03, 0); s.lineTo(0.05, 0.035); s.lineTo(0.12, 0.03); s.lineTo(0.125, 0.055); s.lineTo(0.05, 0.095); s.lineTo(0.02, 0.13); s.lineTo(0.0, 0.085); s.quadraticCurveTo(-0.04, 0.05, -0.03, 0); return extrude(s, 0.04); })(),
  mast: new THREE.CylinderGeometry(0.013, 0.017, 0.62, 8),
  yard: new THREE.CylinderGeometry(0.01, 0.01, 0.56, 6).rotateX(Math.PI / 2),
  target: new THREE.CylinderGeometry(0.045, 0.045, 0.014, 14).rotateX(Math.PI / 2),
  boss: new THREE.SphereGeometry(0.016, 8, 6),
  oar: new THREE.CylinderGeometry(0.006, 0.006, 0.26, 5),
};
for (const k of ['base', 'tunic', 'shield', 'spire', 'collar', 'turret', 'cap', 'side', 'merlon', 'keel', 'head', 'crate', 'drum']) GEO[k] = grained(GEO[k], { tunic: 1 }[k]);

const std = (color, roughness, metalness = 0, more = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness, metalness }, more));
const BRIGHT = std('#e6ecf1', 0.3, 0.55), DULL = std('#757b84', 0.6, 0.3), GOLD = std('#f0bb3a', 0.32, 0.55), IRONRIM = std('#3f454e', 0.7), DARK = std('#171a20', 0.9);
const STONE = woodMaterial('#b3aca0', { roughness: 0.75 }), WOOD = std('#7a5634', 0.8), CREAM = std('#f3ead2', 0.9, 0, { side: THREE.DoubleSide }), RED = std('#c23a2c', 0.9, 0, { side: THREE.DoubleSide });
const HULL = woodMaterial('#5a3724'), DRAGON = woodMaterial('#a8322a');
const woods = new Map();
const wood = (c) => { if (!woods.has(c)) woods.set(c, woodMaterial(c)); return woods.get(c); };
const flags = new Map();
const cloth = (c) => { if (!flags.has(c)) flags.set(c, std(c, 0.85, 0, { side: THREE.DoubleSide })); return flags.get(c); };
const ghosts = new Map();
const see = (c) => { if (!ghosts.has(c)) ghosts.set(c, std(c, 0.6, 0, { transparent: true, opacity: 0.55, depthWrite: false })); return ghosts.get(c); };

// eight slices of a cone or a drum, by turns red and cream
function striped(add, top, r0, r1, h, y) {
  for (let i = 0; i < 12; i++) {
    const g = new THREE.CylinderGeometry(r0, r1, h, 1, 1, true, (i / 12) * Math.PI * 2, Math.PI / 6);
    add(g, 0, y, 0, i % 2 ? CREAM : RED);
  }
}

export const isRealm = (kind) => /^(man\d|wall$|metro-|merchant$|longship$)/.test(kind);

export function realmShape(kind, color, ghost) {
  const g = new THREE.Group();
  const paint = ghost ? see(color) : wood(color);
  const add = (geo, x, y, z, mat, into = g) => { const o = new THREE.Mesh(geo, ghost ? see(color) : mat); o.position.set(x, y, z); o.castShadow = !ghost; o.receiveShadow = true; into.add(o); return o; };
  if (kind.startsWith('man')) {
    const level = +kind[3], active = kind[4] === 'a';
    const steel = active ? BRIGHT : DULL;
    add(GEO.base, 0, 0.02, 0, paint);
    if (!ghost) add(GEO.rim, 0, 0.0415, 0, active ? GOLD : IRONRIM);
    for (let i = 0; i < level; i++) { const a = (i - (level - 1) / 2) * 0.42; add(GEO.stud, Math.sin(a) * 0.133, 0.047, Math.cos(a) * 0.133, active ? DARK : BRIGHT); }
    // the man himself; a resting one leans on his sword
    const m = new THREE.Group();
    m.position.y = 0.04;
    m.scale.setScalar([0, 0.92, 1.06, 1.22][level]);
    g.add(m);
    add(GEO.tunic, 0, 0, 0, paint, m);
    add(GEO.belt, 0, 0.12, 0, WOOD, m);
    if (level > 1) for (const x of [-0.075, 0.075]) add(GEO.shoulder, x, 0.205, 0, level > 2 && active ? GOLD : steel, m);
    const head = new THREE.Group();
    head.position.y = 0.25;
    if (!active) head.rotation.x = 0.2;
    m.add(head);
    add(GEO.helm, 0, 0.04, 0, steel, head);
    add(GEO.dome, 0, 0.085, 0, steel, head);
    if (!ghost) { add(GEO.slit, 0, 0.05, 0.056, DARK, head); add(GEO.nose, 0, 0.045, 0.063, level > 2 ? GOLD : steel, head); }
    if (level > 1) add(GEO.plume, 0, 0.125, 0.02, paint, head);
    if (level > 2) add(GEO.crown, 0, 0.082, 0, GOLD, head);
    add(GEO.shield, -0.088, 0.135, 0.055, paint, m).rotation.y = -0.45;
    if (!ghost) add(GEO.boss, -0.094, 0.135, 0.068, GOLD, m);
    const s = new THREE.Group();
    s.position.set(0.105, active ? 0.17 : 0.2, 0.05);
    s.rotation.set(active ? 0.12 : 0, 0, active ? -0.14 : Math.PI);
    m.add(s);
    add(GEO.blade, 0, active ? 0.155 : 0.1, 0, steel, s).scale.y = active ? 1 : 0.76;
    add(GEO.guard, 0, 0.025, 0, GOLD, s);
    add(GEO.grip, 0, -0.005, 0, WOOD, s);
  } else if (kind === 'wall') {
    // a gate on the near side, merlons along the top, a tower at each corner
    const X = 0.29, Z = 0.215;
    const run = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0);
      const w = add(GEO.side, (x0 + x1) / 2, 0.05, (z0 + z1) / 2, STONE); w.scale.x = len; w.rotation.y = a;
      const n = Math.max(1, Math.round(len / 0.085));
      for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; add(GEO.merlon, x0 + (x1 - x0) * k, 0.114, z0 + (z1 - z0) * k, STONE).rotation.y = a; }
    };
    run(-X, -Z, X, -Z); run(-X, -Z, -X, Z); run(X, -Z, X, Z); run(-X, Z, -0.055, Z); run(0.055, Z, X, Z);
    for (const x of [-X, X]) for (const z of [-Z, Z]) { add(GEO.turret, x, 0.08, z, STONE); add(GEO.cap, x, 0.197, z, paint); }
  } else if (kind.startsWith('metro-')) {
    const tone = wood(TRACK_COLOR[kind.slice(6)]);
    const x = 0.05;
    add(GEO.spire, x, 0.33, 0, tone);
    if (!ghost) for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 8; const o = add(GEO.arch, x + Math.sin(a) * 0.066, 0.42, Math.cos(a) * 0.066, DARK); o.rotation.y = a; }
    add(GEO.collar, x, 0.525, 0, tone);
    add(GEO.cupola, x, 0.547, 0, GOLD);
    add(GEO.finial, x, 0.67, 0, GOLD);
  } else if (kind === 'merchant') {
    add(GEO.drum, 0, 0.08, 0, CREAM);
    if (!ghost) add(new THREE.BoxGeometry(0.1, 0.12, 0.02), 0, 0.06, 0.165, DARK);
    striped(add, null, 0.012, 0.23, 0.17, 0.235);
    striped(add, null, 0.23, 0.225, 0.045, 0.13);
    add(GEO.pole, 0, 0.38, 0, WOOD);
    add(GEO.flag, 0.004, 0.46, 0, cloth(color));
    add(GEO.crate, 0.2, 0.03, 0.15, WOOD).rotation.y = 0.4;
    add(GEO.crate, -0.21, 0.03, 0.13, wood('#b5532d')).rotation.y = -0.3;
    if (!ghost) add(GEO.cupola, -0.21, 0.06, 0.13, GOLD).scale.setScalar(0.38);
  } else if (kind === 'longship') {
    // bow toward +x
    add(GEO.keel, 0, 0, 0, HULL);
    add(GEO.head, 0.385, 0.35, 0, DRAGON);
    add(GEO.mast, 0, 0.38, 0, HULL);
    add(GEO.yard, 0.02, 0.62, 0, HULL);
    // a striped sail, bellied by the wind
    for (let i = 0; i < 6; i++) {
      const w = 0.088, sail = new THREE.PlaneGeometry(w, 0.36, 1, 6), p = sail.attributes.position;
      for (let k = 0; k < p.count; k++) { const z = p.getX(k) + (i - 2.5) * w, y = p.getY(k); p.setXYZ(k, 0.09 * Math.cos((z / 0.56) * Math.PI) * Math.cos((y / 0.44) * Math.PI), y, -z); }
      sail.computeVertexNormals();
      add(sail, 0.03, 0.44, 0, i % 2 ? RED : CREAM);
    }
    const hue = ['#c23a2c', '#e2b93b', '#2f5f8a', '#c23a2c', '#e2b93b'];
    for (const z of [-0.105, 0.105]) for (let i = 0; i < 5; i++) {
      const x = -0.2 + i * 0.1;
      add(GEO.target, x, 0.115, z, wood(hue[i]));
      add(GEO.boss, x, 0.115, z * 1.1, BRIGHT);
      const o = add(GEO.oar, x + 0.03, 0.035, z * 1.95, WOOD); o.rotation.x = z > 0 ? -1.05 : 1.05;
    }
    add(GEO.flag, 0, 0.7, 0, cloth('#1c1c20')).rotation.y = Math.PI;
  }
  return g;
}

// ---- the longship's voyage: seven buoys from the horizon to the shore ---------------------------
export function createVoyage(world, root, reach, fx) {
  const SAIL = window.CITIES.SAIL;
  const k = Math.max(reach.x / 4.33, reach.y / 4);
  const dir = new THREE.Vector3(0.735, 0, -0.678);
  const FAR = 6.75 * k, NEAR = 4.55 * k;
  const spot = (step) => dir.clone().multiplyScalar(FAR + (NEAR - FAR) * (step / SAIL)).setY(-0.1);
  const ship = realmShape('longship', '#000', false);
  ship.scale.setScalar(1.25);
  ship.rotation.y = Math.atan2(dir.z, -dir.x); // bow to the island
  const home = ship.rotation.y;
  ship.position.copy(spot(0));
  root.add(ship);
  const ringGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.03, 14);
  const NEXT = std('#fff6e0', 0.8), PASSED = std('#c23a2c', 0.8);
  const buoys = Array.from({ length: SAIL }, (_, i) => {
    const b = new THREE.Mesh(ringGeo, NEXT);
    // beside the ship's course, so she doesn't cover them
    b.position.copy(spot(i + 1)).addScaledVector(new THREE.Vector3(-dir.z, 0, dir.x), 0.36).setY(-0.06);
    root.add(b);
    return b;
  });
  let at = 0, from = null, to = null, t0 = 0, dur = 1.5, ashore = 0;
  function go(step, seconds = 1.5) {
    from = ship.position.clone(); to = spot(step); t0 = world.time; dur = seconds; at = step;
    world.wake(seconds + 0.4);
  }
  function sync(step, instant) {
    buoys.forEach((b, i) => { b.material = i < (ashore ? SAIL : step) ? PASSED : NEXT; });
    if (instant) { at = step; from = to = null; ashore = 0; ship.position.copy(spot(step)); ship.rotation.y = home; return; }
    if (step === at || ashore) return;
    // back to 0 is an attack: she stays by the shore until the battle has been shown
    if (step < at) { ashore = world.time; return; }
    go(step);
  }
  function leave() { // the battle is over: turn round and row back out
    if (ashore) { ashore = 0; go(0, 3); ship.rotation.y = home + Math.PI; buoys.forEach((b) => { b.material = NEXT; }); }
  }
  function frame(t) {
    if (ashore && t - ashore > 14) leave();
    if (to) {
      const a = Math.min(1, (t - t0) / dur), e = a < 0.5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2;
      ship.position.lerpVectors(from, to, e);
      if (a >= 1) { from = to = null; ship.rotation.y = home; }
    }
    ship.position.y = -0.1 + Math.sin(t * 1.4) * 0.02;
    ship.rotation.z = Math.sin(t * 1.1) * 0.04;
  }
  return { ship, sync, leave, go, frame, spot, dir };
}
