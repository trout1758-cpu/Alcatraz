// Westbound — the shapes of the painted wooden pieces, built from a few blocks each. The phones'
// pictures of them are photographs of these (tools/westbound/piece-pictures.js).
import * as THREE from '../vendor/three.module.min.js';
import { woodMaterial, grained } from './grain.js';

const roofGeo = (w, d, h) => {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
};
const bevelBox = (w, h, d, r = 0.012) => {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.6, bevelSegments: 2, curveSegments: 3 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return g;
};
const drum = (r, l, n = 18) => new THREE.CylinderGeometry(r, r, l, n).rotateX(Math.PI / 2); // lying along z

export const GEO = {
  // track: a bed in the owner's color, ties across it and two rails
  bed: bevelBox(0.17, 0.05, 0.86),
  tie: new THREE.BoxGeometry(0.21, 0.022, 0.045),
  steel: new THREE.BoxGeometry(0.018, 0.024, 0.94),
  // a town: a hall, a row of shops, and a clock tower
  hall: bevelBox(0.3, 0.17, 0.22), hallRoof: roofGeo(0.34, 0.26, 0.12),
  shop: bevelBox(0.16, 0.13, 0.2), shopRoof: roofGeo(0.2, 0.23, 0.08),
  tower: bevelBox(0.13, 0.34, 0.13), towerRoof: new THREE.ConeGeometry(0.115, 0.17, 4),
  door: new THREE.BoxGeometry(0.05, 0.07, 0.01), clock: new THREE.CylinderGeometry(0.038, 0.038, 0.008, 16).rotateX(Math.PI / 2),
  chimney: new THREE.BoxGeometry(0.035, 0.09, 0.035),
  // a locomotive and its goods wagon
  boiler: drum(0.062, 0.24), nose: drum(0.066, 0.02), cab: bevelBox(0.15, 0.17, 0.11), cabRoof: bevelBox(0.18, 0.02, 0.15, 0.008),
  frame: bevelBox(0.13, 0.035, 0.38), stack: new THREE.CylinderGeometry(0.036, 0.018, 0.1, 14), dome: new THREE.SphereGeometry(0.026, 12, 8),
  wheel: new THREE.CylinderGeometry(0.042, 0.042, 0.018, 16).rotateZ(Math.PI / 2), small: new THREE.CylinderGeometry(0.028, 0.028, 0.016, 14).rotateZ(Math.PI / 2),
  lamp: drum(0.02, 0.03, 12),
  cow: (() => { const g = new THREE.ConeGeometry(0.09, 0.1, 4, 1); g.rotateY(Math.PI / 4); g.scale(1, 0.55, 0.9); return g; })(),
  car: bevelBox(0.13, 0.06, 0.2), crate: bevelBox(0.075, 0.07, 0.075, 0.008),
  // a covered wagon
  bedboard: bevelBox(0.13, 0.055, 0.27), hood: (() => { const g = new THREE.CylinderGeometry(0.085, 0.085, 0.27, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2); g.scale(1, 1.25, 1); return g; })(),
  hoop: new THREE.TorusGeometry(0.087, 0.006, 6, 16, Math.PI), wagonWheel: new THREE.TorusGeometry(0.048, 0.008, 6, 18).rotateY(Math.PI / 2), hub: new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8).rotateZ(Math.PI / 2), spoke: new THREE.BoxGeometry(0.007, 0.09, 0.007), pole: new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6).rotateX(Math.PI / 2),
  // the outlaw: a dark pawn in a wide hat with a red neckerchief
  pawn: new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.15, 0.05], [0.09, 0.12], [0.11, 0.3], [0.07, 0.42], [0, 0.46]].map(([x, y]) => new THREE.Vector2(x, y)), 18),
  head: new THREE.SphereGeometry(0.09, 14, 10), brim: new THREE.CylinderGeometry(0.17, 0.165, 0.016, 22), crown: new THREE.CylinderGeometry(0.075, 0.095, 0.1, 16), scarf: new THREE.CylinderGeometry(0.075, 0.1, 0.06, 14),
  shade: (() => { const g = new THREE.CircleGeometry(0.84, 6); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 6); return g; })(),
  pointer: new THREE.ConeGeometry(0.15, 0.34, 20),
};
const PLAIN = ['shade', 'door', 'clock', 'steel', 'hood', 'hoop', 'wagonWheel', 'hub', 'spoke', 'dome', 'lamp', 'head'];
for (const k of Object.keys(GEO)) if (!PLAIN.includes(k)) GEO[k] = grained(GEO[k], { hallRoof: 2, shopRoof: 2 }[k]);

const woods = new Map();
function wood(color, ghost) {
  const key = color + (ghost ? 'g' : '');
  if (!woods.has(key)) woods.set(key, ghost ? new THREE.MeshStandardMaterial({ color, roughness: 0.6, transparent: true, opacity: 0.5, depthWrite: false }) : woodMaterial(color));
  return woods.get(key);
}
const plain = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7 }, o));
const IRON = plain('#33363c', { roughness: 0.45, metalness: 0.35 }), STEEL = plain('#b9c0c7', { roughness: 0.3, metalness: 0.7 }), BRASS = plain('#e0a93a', { roughness: 0.3, metalness: 0.5 });
const TIE = plain('#6a4a2c'), DOOR = plain('#3a2a1c'), PALE = plain('#f6ecd2'), CANVAS = plain('#f3ead2', { roughness: 0.95, side: THREE.DoubleSide }), HOOP = plain('#8a6a42'), RED = plain('#b8322a');
const CRATE = woodMaterial('#c8965a'), DARK = woodMaterial('#4b4b53', { roughness: 0.42 }), HAT = woodMaterial('#3b2a20');

// a piece, standing on the ground at the middle, its front toward +z. more: a train with goods aboard
export function shape(kind, color, ghost, more) {
  const m = wood(color, ghost), g = new THREE.Group();
  const add = (geo, x, y, z = 0, mm = m) => { const o = new THREE.Mesh(geo, ghost ? m : mm); o.position.set(x, y, z); o.castShadow = !ghost; o.receiveShadow = true; g.add(o); return o; };
  if (kind === 'rail') {
    add(GEO.bed, 0, 0.025);
    for (let i = 0; i < 7; i++) add(GEO.tie, 0, 0.056, (i - 3) * 0.125, TIE);
    for (const x of [-0.055, 0.055]) add(GEO.steel, x, 0.076, 0, STEEL);
  } else if (kind === 'city') {
    add(GEO.hall, 0.06, 0.085, 0.02); add(GEO.hallRoof, 0.06, 0.17, 0.02).rotation.y = Math.PI / 2;
    add(GEO.shop, 0.05, 0.065, -0.17); add(GEO.shopRoof, 0.05, 0.13, -0.17);
    add(GEO.tower, -0.13, 0.17, 0.03); add(GEO.towerRoof, -0.13, 0.425, 0.03).rotation.y = Math.PI / 4;
    add(GEO.chimney, 0.15, 0.27, -0.03);
    if (!ghost) { add(GEO.door, 0.06, 0.035, 0.131, DOOR); add(GEO.clock, -0.13, 0.27, 0.097, PALE); add(GEO.door, -0.13, 0.05, 0.096, DOOR).scale.set(0.8, 1.1, 1); }
    g.userData.chimney = new THREE.Vector3(0.15, 0.33, -0.03);
  } else if (kind === 'train') {
    add(GEO.frame, 0, 0.055, 0.02, IRON);
    add(GEO.boiler, 0, 0.128, 0.09); add(GEO.nose, 0, 0.128, 0.216, IRON);
    for (const z of [0.03, 0.14]) add(GEO.nose, 0, 0.128, z, BRASS).scale.setScalar(0.96);
    add(GEO.cab, 0, 0.155, -0.085); add(GEO.cabRoof, 0, 0.25, -0.085, IRON);
    add(GEO.stack, 0, 0.225, 0.165, IRON); add(GEO.dome, 0, 0.19, 0.075, BRASS); add(GEO.lamp, 0, 0.2, 0.215, BRASS);
    add(GEO.cow, 0, 0.035, 0.235, RED);
    for (const x of [-0.074, 0.074]) { for (const z of [-0.09, 0.005]) add(GEO.wheel, x, 0.042, z, IRON); for (const z of [0.1, 0.165]) add(GEO.small, x, 0.028, z, IRON); }
    add(GEO.car, 0, 0.085, -0.3);
    for (const x of [-0.066, 0.066]) for (const z of [-0.36, -0.24]) add(GEO.small, x, 0.028, z, IRON);
    if (more) for (const [x, z] of [[-0.022, -0.34], [0.02, -0.255]]) add(GEO.crate, x, 0.15, z, CRATE);
    g.userData.stack = new THREE.Vector3(0, 0.3, 0.165);
  } else if (kind === 'settler') {
    add(GEO.bedboard, 0, 0.09);
    add(GEO.hood, 0, 0.118, 0, CANVAS);
    for (const z of [-0.133, 0, 0.133]) add(GEO.hoop, 0, 0.118, z, HOOP).scale.set(1, 1.25, 1);
    for (const x of [-0.082, 0.082]) for (const z of [-0.09, 0.09]) { add(GEO.wagonWheel, x, 0.05, z); add(GEO.hub, x, 0.05, z, HOOP); for (const a of [0, Math.PI / 3, -Math.PI / 3]) add(GEO.spoke, x, 0.05, z, HOOP).rotation.x = a; }
    add(GEO.pole, 0, 0.07, 0.2, HOOP);
    g.scale.setScalar(1.12);
  } else if (kind === 'outlaw') {
    add(GEO.pawn, 0, 0, 0, DARK); add(GEO.scarf, 0, 0.415, 0, RED); add(GEO.head, 0, 0.5, 0, DARK);
    add(GEO.brim, 0, 0.55, 0, HAT); add(GEO.crown, 0, 0.605, 0, HAT);
  } else if (kind === 'crate') add(GEO.crate, 0, 0.035, 0, CRATE).scale.setScalar(1.3);
  else if (kind === 'pointer') add(GEO.pointer, 0, 0.18).rotation.x = Math.PI;
  return g;
}
