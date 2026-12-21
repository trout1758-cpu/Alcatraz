// Settlers — the two dice that fly in from the thrower's side of the table and
// tumble to a stop on the rolled numbers. They stay on the board until the next
// roll, then fade out.
import * as THREE from '../vendor/three.module.min.js';

const DP = window.DICEPATH;
const SIZE = 0.36;

// a die face: ivory with dark pips
function faceTexture(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#fbf6ea';
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = n === 1 ? '#b3261e' : '#1f1b16';
  const P = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]],
    5: [[30, 30], [98, 30], [64, 64], [30, 98], [98, 98]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] };
  for (const [px, py] of P[n]) { x.beginPath(); x.arc(px, py, n === 1 ? 15 : 11, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createDice(world) {
  // BoxGeometry faces are +x, -x, +y, -y, +z, -z: match dicepath's FACE table
  const order = [2, 5, 1, 6, 3, 4];
  const mats = order.map((n) => new THREE.MeshStandardMaterial({ map: faceTexture(n), roughness: 0.4, transparent: true }));
  const geo = new THREE.BoxGeometry(SIZE, SIZE, SIZE);
  const dice = [0, 1].map(() => {
    const m = new THREE.Mesh(geo, mats);
    m.castShadow = true;
    m.visible = false;
    world.scene.add(m);
    return m;
  });
  let path = null, start = 0, done = null;

  world.onFrame(() => {
    if (!path) return;
    const t = performance.now() / 1000 - start;
    path.forEach((d, i) => {
      const k = d.keys;
      let j = 0;
      while (j < k.length - 2 && k[j + 1].t < t) j++;
      const a = k[j], b = k[j + 1];
      const f = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
      dice[i].position.set(a.pos[0] + (b.pos[0] - a.pos[0]) * f, a.pos[1] + (b.pos[1] - a.pos[1]) * f, a.pos[2] + (b.pos[2] - a.pos[2]) * f);
      dice[i].quaternion.set(...a.quat).slerp(new THREE.Quaternion(...b.quat), f);
    });
    if (t >= DP.DUR) { path = null; if (done) { const d = done; done = null; d(); } }
  });

  // which way on the table is the thrower's side of the screen, however the board is turned:
  // the camera's own right and up, laid flat. Edges: 0 bottom, 1 left, 2 top, 3 right.
  function sideOf(edge) {
    const cam = world.camera;
    cam.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1).setY(0).normalize();
    const v = [up.clone().negate(), right.clone().negate(), up, right][((edge | 0) % 4 + 4) % 4];
    return [v.x, v.z];
  }

  // throw: { edge, power, angle, dice:[a,b] } -> resolves when the dice stop
  function roll(o) {
    for (const m of mats) m.opacity = 1;
    for (const d of dice) d.visible = true;
    path = DP.make({ edge: o.edge, from: sideOf(o.edge), power: o.power, angle: o.angle, faces: o.dice, seed: (o.dice[0] * 31 + o.dice[1] * 7 + Math.floor(performance.now())) >>> 0 });
    start = performance.now() / 1000;
    world.wake(DP.DUR + 0.3);
    return new Promise((res) => { done = res; });
  }

  function clear() { for (const d of dice) d.visible = false; }

  return { roll, clear, get rolling() { return !!path; } };
}
