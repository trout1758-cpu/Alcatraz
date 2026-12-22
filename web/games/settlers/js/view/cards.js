// Settlers — resource cards that fly from a tile to the player who earned them.
// They lift off the tile, arc up toward the camera and fly to the player's badge.
import * as THREE from '../vendor/three.module.min.js';

const ICON = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛰️', paper: '📜', cloth: '🧵', coin: '💰' };
const COLOR = { wood: '#2f6b34', brick: '#b5532d', wool: '#8fbf5a', grain: '#e2b93b', ore: '#7d8a97', paper: '#a08a55', cloth: '#a8385a', coin: '#c28a1c' };

function cardTexture(res) {
  const c = document.createElement('canvas');
  c.width = 80; c.height = 112;
  const x = c.getContext('2d');
  x.fillStyle = '#f4ecd8';
  x.beginPath(); x.roundRect(0, 0, 80, 112, 12); x.fill();
  x.fillStyle = COLOR[res];
  x.beginPath(); x.roundRect(6, 6, 68, 100, 9); x.fill();
  x.font = '44px sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(ICON[res], 40, 58);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createCards(world, size = 40) {
  const mats = {};
  for (const r of Object.keys(ICON)) mats[r] = new THREE.MeshBasicMaterial({ map: cardTexture(r), transparent: true, depthTest: false });
  const geo = new THREE.PlaneGeometry(0.32, 0.45);
  const pool = [];
  for (let i = 0; i < size; i++) {
    const m = new THREE.Mesh(geo, mats.wood);
    m.visible = false;
    m.renderOrder = 10;
    world.scene.add(m);
    pool.push({ m, busy: false });
  }
  const flying = [];
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.2);

  // where a screen point (pixels) meets a level a little above the board
  function screenToWorld(px, py) {
    const r = world.canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1), world.camera);
    const out = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, out) ? out : null;
  }

  // n cards of res fly from a world point to a screen point
  function fly(from, toPx, res, n, delay = 0) {
    const to = screenToWorld(toPx.x, toPx.y);
    if (!to) return;
    for (let i = 0; i < n; i++) {
      const c = pool.find((p) => !p.busy);
      if (!c) return;
      c.busy = true;
      c.m.material = mats[res];
      flying.push({ c, from: from.clone(), to, start: world.time + delay + i * 0.12, dur: 1.0 });
    }
    world.wake(delay + n * 0.12 + 1.2);
  }

  const mid = new THREE.Vector3();
  world.onFrame((t) => {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      const a = (t - f.start) / f.dur;
      if (a < 0) continue;
      const m = f.c.m;
      if (a >= 1) { m.visible = false; f.c.busy = false; flying.splice(i, 1); continue; }
      m.visible = true;
      // a quick hop up, then a curve to the badge
      const e = a < 0.5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2;
      mid.lerpVectors(f.from, f.to, e);
      mid.y += Math.sin(a * Math.PI) * 0.9;
      m.position.copy(mid);
      m.quaternion.copy(world.camera.quaternion);
      m.rotateZ(Math.sin(a * 6) * 0.3);
      m.scale.setScalar(a < 0.15 ? a / 0.15 : a > 0.85 ? (1 - a) / 0.15 : 1);
    }
  });

  return { fly };
}
