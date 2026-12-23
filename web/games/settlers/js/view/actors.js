// Settlers — who and what appears only in the cutscenes: the marching knights and their
// banner, the little builders, the scaffolding, chips that fly when something hits the
// ground, and the glow that runs along the longest road.
import * as THREE from '../vendor/three.module.min.js';
import { woodMaterial, grained } from './grain.js';
import { shape } from './pieces.js';

const mesh = (into, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; into.add(m); return m; };
const PINE = woodMaterial('#d8b98a', { roughness: 0.8 }), POLE = new THREE.MeshStandardMaterial({ color: '#7a5634', roughness: 0.8 });
const IRON = new THREE.MeshStandardMaterial({ color: '#8b9096', roughness: 0.4, metalness: 0.5 });
const GILT = new THREE.MeshStandardMaterial({ color: '#f0bb3a', roughness: 0.32, metalness: 0.55 });

// ---- the army ----------------------------------------------------------------------------
const STAFF = new THREE.CylinderGeometry(0.009, 0.011, 0.72, 6), FINIAL = new THREE.SphereGeometry(0.022, 10, 8);
// one knight, as Cities & Knights has them. The first carries the player's banner.
export function soldier(color, first) {
  const g = new THREE.Group(), man = shape(first ? 'man3a' : 'man2a', color, false);
  g.add(man);
  g.scale.setScalar(0.72);
  if (first) {
    mesh(g, STAFF, POLE, -0.16, 0.42, -0.06);
    mesh(g, FINIAL, GILT, -0.16, 0.79, -0.06);
    const cloth = new THREE.PlaneGeometry(0.3, 0.19, 8, 2);
    cloth.translate(0.15, 0, 0);
    cloth.rotateY(Math.PI / 2);        // streams out behind
    const home = Float32Array.from(cloth.attributes.position.array);
    const flag = mesh(g, cloth, new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide }), -0.16, 0.66, -0.06);
    g.userData.wave = (t) => {
      const p = cloth.attributes.position;
      for (let i = 0; i < p.count; i++) { const far = -home[i * 3 + 2]; p.setX(i, Math.sin(t * 9 - far * 17) * far * 0.17); p.setY(i, home[i * 3 + 1] - far * far * 0.35); }
      p.needsUpdate = true;
      cloth.computeVertexNormals();
    };
    g.userData.dispose = () => { cloth.dispose(); flag.material.dispose(); };
  }
  return g;
}

// ---- the building site ----------------------------------------------------------------------
const WORKER = {
  body: grained(new THREE.LatheGeometry([[0, 0], [0.036, 0], [0.034, 0.012], [0.019, 0.032], [0.026, 0.07], [0.016, 0.094], [0, 0.098]].map(([x, y]) => new THREE.Vector2(x, y)), 14)),
  head: new THREE.SphereGeometry(0.021, 12, 9),
  brim: new THREE.CylinderGeometry(0.034, 0.036, 0.006, 14),
  hat: new THREE.CylinderGeometry(0.015, 0.02, 0.018, 12),
  haft: new THREE.CylinderGeometry(0.004, 0.004, 0.07, 5),
  iron: new THREE.BoxGeometry(0.016, 0.018, 0.036),
};
const STRAW = new THREE.MeshStandardMaterial({ color: '#e6c46a', roughness: 0.95 });
// a builder in a straw hat. userData.swing(a): the hammer up (0) or down (1)
export function builder(color) {
  const g = new THREE.Group(), wood = woodMaterial(color);
  mesh(g, WORKER.body, wood);
  mesh(g, WORKER.head, PINE, 0, 0.112, 0);
  mesh(g, WORKER.brim, STRAW, 0, 0.122, 0);
  mesh(g, WORKER.hat, STRAW, 0, 0.133, 0);
  const arm = new THREE.Group();
  arm.position.set(0.03, 0.07, 0.012);
  mesh(arm, WORKER.haft, POLE, 0, 0.035, 0);
  mesh(arm, WORKER.iron, IRON, 0, 0.07, 0.006);
  g.add(arm);
  g.userData.swing = (a) => { arm.rotation.x = -0.5 + a * 1.9; };
  g.userData.dispose = () => wood.dispose();
  g.userData.swing(0);
  return g;
}

const UPRIGHT = grained(new THREE.CylinderGeometry(0.0085, 0.01, 1, 6)), BAR = new THREE.CylinderGeometry(0.006, 0.006, 1, 5).rotateZ(Math.PI / 2), DECK = grained(new THREE.BoxGeometry(1, 0.009, 0.045));
// scaffolding round a building of half-width w and height h: uprights with rails between
// them, boards to stand on and a brace on each side.
// userData.raise(k): 0 nothing there, 1 all up; userData.fall(k): 0 standing, 1 every side
// tipped outward and gone
export function scaffold(w, h) {
  const g = new THREE.Group(), sides = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Group();     // one side: x along it, z outward
    s.rotation.y = (i * Math.PI) / 2;
    const tip = new THREE.Group();
    tip.position.z = w;
    s.add(tip);
    const parts = [];
    const post = mesh(tip, UPRIGHT, PINE, -w, h / 2, 0); post.scale.y = h; parts.push(post);
    for (const y of [0.45, 0.93]) { const b = mesh(tip, BAR, PINE, 0, h * y, 0.008); b.scale.x = 2 * w + 0.05; parts.push(b); }
    const d = mesh(tip, DECK, PINE, 0, h * 0.45 + 0.01, -0.025); d.scale.x = 2 * w - 0.03; parts.push(d);
    const x = mesh(tip, BAR, PINE, 0, h * 0.69, 0.012); x.scale.x = Math.hypot(2 * w, h * 0.48); x.rotation.z = Math.atan2(h * 0.48, 2 * w) * (i % 2 ? 1 : -1); parts.push(x);
    g.add(s);
    sides.push({ tip, parts: parts.map((m) => ({ m, y: m.position.y, s: m.scale.clone() })) });
  }
  g.userData.raise = (k) => {
    sides.forEach((s, i) => s.parts.forEach((p, j) => {
      const a = Math.min(1, Math.max(0, k * 2.6 - i * 0.18 - j * 0.24));
      p.m.visible = a > 0;
      const e = 1 - (1 - a) ** 3;
      p.m.position.y = p.y + (1 - e) * 0.16;
      p.m.scale.copy(p.s).multiplyScalar(0.5 + 0.5 * e);
    }));
  };
  g.userData.fall = (k) => sides.forEach((s, i) => {
    const a = Math.min(1, Math.max(0, k * 1.35 - i * 0.11));
    s.tip.rotation.x = a * a * 1.5;                     // tips over, faster and faster
    s.tip.scale.setScalar(Math.max(0.001, a < 0.85 ? 1 : 1 - (a - 0.85) / 0.15));
    s.tip.visible = a < 1;
  });
  return g;
}

// ---- chips: a fixed handful of splinters and stones ---------------------------------------------
export function createChips(world) {
  const geo = new THREE.TetrahedronGeometry(1, 0);
  const pool = Array.from({ length: 36 }, () => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }));
    m.visible = false; m.castShadow = true;
    world.scene.add(m);
    return { m, born: -1, v: new THREE.Vector3(), spin: new THREE.Vector3(), floor: 0, size: 1 };
  });
  // o: size, speed (outward), up
  function fly(at, colors, n = 8, o = {}) {
    for (let i = 0; i < n; i++) {
      const c = pool.find((x) => x.born < 0);
      if (!c) return;
      const a = ((i + Math.random()) / n) * Math.PI * 2, r = (o.speed || 1) * (0.5 + Math.random() * 0.7);
      c.born = world.time; c.floor = at.y; c.size = (o.size || 0.03) * (0.6 + Math.random() * 0.7);
      c.v.set(Math.cos(a) * r, (o.up || 1.5) * (0.6 + Math.random() * 0.7), Math.sin(a) * r);
      c.spin.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
      c.m.position.copy(at); c.m.position.y += 0.03;
      c.m.material.color.set(colors[i % colors.length]);
      c.m.scale.setScalar(c.size);
      c.m.visible = true;
    }
    world.wake(1.3);
  }
  world.onFrame((t, dt) => {
    for (const c of pool) {
      if (c.born < 0) continue;
      const a = t - c.born;
      if (a > 1.2) { c.born = -1; c.m.visible = false; continue; }
      c.v.y -= 5.5 * dt;
      c.m.position.addScaledVector(c.v, dt);
      if (c.m.position.y < c.floor + 0.01 && c.v.y < 0) { c.m.position.y = c.floor + 0.01; c.v.y *= -0.35; c.v.x *= 0.5; c.v.z *= 0.5; c.spin.multiplyScalar(0.4); }
      c.m.rotation.x += c.spin.x * dt; c.m.rotation.y += c.spin.y * dt; c.m.rotation.z += c.spin.z * dt;
      if (a > 0.9) c.m.scale.setScalar(c.size * Math.max(0.001, 1 - (a - 0.9) / 0.3));
    }
  });
  return { fly };
}

// ---- soft light: a glow lying on the ground (long and thin along a road) or hanging in a window --
let soft = null;
export function glowTexture() {
  if (soft) return soft;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  soft = new THREE.CanvasTexture(c);
  soft.colorSpace = THREE.SRGBColorSpace;
  return soft;
}
const FLAT = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export function pool(color, w, l) {
  const m = new THREE.Mesh(FLAT, new THREE.MeshBasicMaterial({ map: glowTexture(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.scale.set(w, 1, l);
  m.renderOrder = 3;
  return m;
}
// through: seen through the walls it hangs behind
export function lamp(color, size, through = false) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0, depthWrite: false, depthTest: !through, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  s.renderOrder = 4;
  return s;
}
