// Settlers — resource cards that fly from a tile to the player who earned them.
// They spring up off the tile, hang there a moment to be seen, then swoop to the player's badge.
import * as THREE from '../vendor/three.module.min.js';

const ICON = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛰️', paper: '📜', cloth: '🧵', coin: '💰' };
const { CARDART } = window;
const COLOR = { wood: '#2f6b34', brick: '#b5532d', wool: '#8fbf5a', grain: '#e2b93b', ore: '#7d8a97', paper: '#a08a55', cloth: '#a8385a', coin: '#c28a1c' };

// photo: the card's picture, or null for the flat one with an icon (Graphics quality: Low)
function paint(c, res, photo) {
  const x = c.getContext('2d');
  // cream stock, a line engraved round it, and the picture on a lit panel
  x.fillStyle = '#f6ecd6';
  x.beginPath(); x.roundRect(0, 0, 160, 224, 22); x.fill();
  x.strokeStyle = '#8a6a44'; x.lineWidth = 3;
  x.beginPath(); x.roundRect(7, 7, 146, 210, 16); x.stroke();
  if (photo) {
    x.save();
    x.beginPath(); x.roundRect(12, 12, 136, 200, 13); x.clip();
    x.drawImage(photo, 0, photo.height * 0.02, photo.width, photo.width * 200 / 136, 12, 12, 136, 200);
    x.restore();
    return;
  }
  const g = x.createRadialGradient(80, 90, 8, 80, 112, 130);
  g.addColorStop(0, '#fff3cf'); g.addColorStop(0.28, COLOR[res]); g.addColorStop(1, '#1c1a16');
  x.fillStyle = COLOR[res];
  x.beginPath(); x.roundRect(14, 14, 132, 196, 12); x.fill();
  x.globalAlpha = 0.55; x.fillStyle = g; x.fill(); x.globalAlpha = 1;
  x.font = '84px sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.shadowColor = '#0008'; x.shadowBlur = 10; x.shadowOffsetY = 5;
  x.fillText(ICON[res], 80, 116);
  x.shadowColor = 'transparent';
}

function cardTexture(res) {
  const c = document.createElement('canvas');
  c.width = 160; c.height = 224;
  paint(c, res, null);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createCards(world, size = 40) {
  const mats = {};
  for (const r of Object.keys(ICON)) mats[r] = new THREE.MeshBasicMaterial({ map: cardTexture(r), transparent: true, depthTest: false, side: THREE.DoubleSide });
  // a card's picture arrived, or Graphics quality changed
  function repaint(res) {
    if (!mats[res]) return;
    const draw = (photo) => { const t = mats[res].map; t.image.getContext('2d').clearRect(0, 0, 160, 224); paint(t.image, res, photo); t.needsUpdate = true; };
    const url = CARDART.url(res);
    if (!url) { draw(null); return; }
    const img = new Image();
    img.onload = () => { if (CARDART.url(res)) draw(img); };
    img.src = url;
  }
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
      flying.push({ c, from: from.clone(), to, start: world.time + delay + i * 0.12, dur: 1.25, bend: (flying.length % 2 ? 1 : -1) * (0.35 + 0.25 * ((flying.length * 0.37) % 1)) });
    }
    world.wake(delay + n * 0.12 + 1.45);
  }

  const mid = new THREE.Vector3(), side = new THREE.Vector3();
  world.onFrame((t) => {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      const a = (t - f.start) / f.dur;
      if (a < 0) continue;
      const m = f.c.m;
      if (a >= 1) { m.visible = false; f.c.busy = false; flying.splice(i, 1); continue; }
      m.visible = true;
      // a spring up off the tile with a flourish, a moment to be read, then the swoop: off
      // to one side and round, leaning into the turn
      const up = Math.min(1, a / 0.34), pop = 1 + 2.7 * (up - 1) ** 3 + 1.7 * (up - 1) ** 2; // a little too far, and back
      const w = Math.max(0, (a - 0.42) / 0.58), e = w * w * (1.7 - 0.7 * w);
      mid.lerpVectors(f.from, f.to, e);
      mid.y += pop * 0.75 * (1 - e) + Math.sin(e * Math.PI) * 0.35;
      side.subVectors(f.to, f.from).setY(0);
      const far = side.length() || 1;
      side.set(-side.z / far, 0, side.x / far);
      mid.addScaledVector(side, Math.sin(e * Math.PI) * f.bend * Math.min(1.4, far * 0.35));
      m.position.copy(mid);
      m.quaternion.copy(world.camera.quaternion);
      m.rotateY((1 - up) * (1 - up) * Math.PI);                     // it turns over as it comes up
      m.rotateZ(f.bend * (0.35 * Math.sin(up * Math.PI) - 1.1 * Math.sin(e * Math.PI)));
      // as big on the screen from high up as from close by
      const big = Math.min(1.5, Math.max(0.85, world.camera.position.distanceTo(mid) / 10));
      m.scale.setScalar(big * Math.max(0.01, pop) * (e > 0.82 ? 1 - ((e - 0.82) / 0.18) * 0.75 : 1));
    }
  });

  return { fly, repaint };
}
