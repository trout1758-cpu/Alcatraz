// Settlers — little effects drawn from a fixed pool, so a long game never piles up
// objects: chimney smoke, dust when something lands, and the sparkle of a payout.
import * as THREE from '../vendor/three.module.min.js';

// a soft round puff, drawn once
function puffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const RING = new THREE.RingGeometry(0.6, 1, 28);
RING.rotateX(-Math.PI / 2);

export function createFx(world, size = 90) {
  const tex = puffTexture();
  const free = [];
  const live = [];
  for (let i = 0; i < size; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    m.visible = false;
    world.scene.add(m);
    free.push(m);
  }
  const rings = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: '#f3e3bd', transparent: true, depthWrite: false, opacity: 0 }));
    m.visible = false;
    world.scene.add(m);
    rings.push({ m, born: -1 });
  }

  // one puff: where, which way it drifts, how long it lives, how big it grows, its color
  function puff(pos, o = {}) {
    const s = free.pop();
    if (!s) return;
    s.visible = true;
    s.position.copy(pos);
    s.material.color.set(o.color || '#f2f0ea').multiply(world.dim);
    live.push({
      s, born: world.time, life: o.life || 2.4,
      vx: o.vx || 0, vy: o.vy === undefined ? 0.18 : o.vy, vz: o.vz || 0,
      from: o.from || 0.05, to: o.to || 0.22, alpha: o.alpha || 0.55,
    });
  }

  // dust kicked up when something lands
  function dust(pos, n = 7, color = '#e9d9b0') {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const p = pos.clone();
      p.y += 0.03;
      puff(p, { color, vx: Math.cos(a) * 0.35, vz: Math.sin(a) * 0.35, vy: 0.06, life: 0.7, from: 0.06, to: 0.16, alpha: 0.7 });
    }
    const r = rings.find((x) => x.born < 0 || world.time - x.born > 0.6);
    if (r) { r.born = world.time; r.m.position.copy(pos); r.m.position.y += 0.02; r.m.visible = true; }
    world.wake(0.8);
  }

  world.onFrame((t, dt) => {
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i];
      const a = (t - p.born) / p.life;
      if (a >= 1) { p.s.visible = false; free.push(p.s); live.splice(i, 1); continue; }
      p.s.position.x += p.vx * dt;
      p.s.position.y += p.vy * dt;
      p.s.position.z += p.vz * dt;
      p.vx *= 0.96; p.vz *= 0.96;
      p.s.scale.setScalar(p.from + (p.to - p.from) * a);
      p.s.material.opacity = p.alpha * (a < 0.15 ? a / 0.15 : 1 - (a - 0.15) / 0.85);
    }
    for (const r of rings) {
      if (r.born < 0) continue;
      const a = (t - r.born) / 0.6;
      if (a >= 1) { r.born = -1; r.m.visible = false; continue; }
      r.m.scale.setScalar(0.1 + a * 0.45);
      r.m.material.opacity = 0.6 * (1 - a);
    }
  });

  return { puff, dust };
}
