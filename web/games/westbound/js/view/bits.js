// Westbound — odds and ends for the cutscenes: flying chips, and soft light in a window.
import * as THREE from '../vendor/three.module.min.js';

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

// ---- soft light: a glow hanging in a window --
let soft = null;
function glowTexture() {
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
// through: seen through the walls it hangs behind
export function lamp(color, size, through = false) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0, depthWrite: false, depthTest: !through, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  s.renderOrder = 4;
  return s;
}
