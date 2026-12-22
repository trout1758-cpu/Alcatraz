// Settlers — the two dice (three with Cities & Knights: one of the two is red, and the third
// shows the barbarian ship or a progress deck) that fly in from the thrower's side of the table and
// tumble to a stop on the rolled numbers. They stay on the board until the next
// roll, then fade out.
import * as THREE from '../vendor/three.module.min.js';

const DP = window.DICEPATH;
const SIZE = 0.36;

// a die face: ivory with dark pips
function faceTexture(n, ground = '#fbf6ea', ink) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = ground;
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = ink || (n === 1 ? '#b3261e' : '#1f1b16');
  const P = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]],
    5: [[30, 30], [98, 30], [64, 64], [30, 98], [98, 98]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] };
  for (const [px, py] of P[n]) { x.beginPath(); x.arc(px, py, n === 1 ? 15 : 11, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// the event die: a black ship on three faces, a deck's color and mark on the others
export const EVENT_FACE = { 1: 'ship', 2: 'ship', 3: 'ship', 4: 'trade', 5: 'politics', 6: 'science' };
function eventTexture(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), what = EVENT_FACE[n];
  x.fillStyle = { ship: '#e8dfc8', trade: '#d99b1c', politics: '#2f6fd6', science: '#3f9a4b' }[what];
  x.fillRect(0, 0, 128, 128);
  const path = (d, fill) => { x.fillStyle = fill; x.fill(new Path2D(d)); };
  if (what === 'ship') {
    path('M62 18h5v66h-5z', '#1c1c20');
    path('M34 28q30 10 60 0-8 22 2 46-32-9-64 0 10-24 2-46z', '#b3261e');
    path('M48 32l10 2v37l-10 1zM70 34l10-2v40l-10-1z', '#e8dfc8');
    path('M14 66q4 22 18 22h64q14 0 18-26l5-4-3-8-12 8q-3 16-14 18H38Q24 76 22 62l-6-6z', '#1c1c20');
    path('M22 100q10-8 20 0t20 0 20 0 20 0 8 4v6H22z', '#2f7fa3');
  } else if (what === 'trade') {
    x.fillStyle = '#fff3cf'; x.beginPath(); x.arc(64, 64, 38, 0, 7); x.fill();
    x.strokeStyle = '#a87410'; x.lineWidth = 6; x.beginPath(); x.arc(64, 64, 29, 0, 7); x.stroke();
    path('M64 44l17 10v20l-17 10-17-10V54z', '#a87410');
  } else if (what === 'politics') {
    path('M30 28h68v34q0 32-34 46-34-14-34-46z', '#fff3cf');
    path('M38 36h52v26q0 26-26 37-26-11-26-37z', '#1f4f86');
    path('M64 46l14 8v17l-14 8-14-8V54z', '#ffcf6b');
  } else {
    x.fillStyle = '#fff3cf'; x.beginPath();
    for (let i = 0; i < 32; i++) { const a = ((i - 0.5) / 32) * Math.PI * 2, r = i % 4 < 2 ? 42 : 32; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
    x.fill();
    x.fillStyle = '#2f6b34'; x.beginPath(); x.arc(64, 64, 14, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createDice(world) {
  // BoxGeometry faces are +x, -x, +y, -y, +z, -z: match dicepath's FACE table
  const order = [2, 5, 1, 6, 3, 4];
  const faces = (tex) => order.map((n) => new THREE.MeshStandardMaterial({ map: tex(n), roughness: 0.4, transparent: true }));
  const mats = faces((n) => faceTexture(n));
  let redMats = null, eventMats = null; // made for the first game that needs them
  const geo = new THREE.BoxGeometry(SIZE, SIZE, SIZE);
  const dice = [0, 1, 2].map(() => {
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

  // throw: { edge, power, angle, dice:[a,b], event: 'ship', a deck's name or nothing } -> resolves when the dice stop
  function roll(o) {
    const values = o.dice.slice();
    if (o.event) {
      redMats = redMats || faces((n) => faceTexture(n, '#c8372e', '#ffe7a3'));
      eventMats = eventMats || faces(eventTexture);
      values.push(o.event === 'ship' ? 1 + Math.floor(Math.random() * 3) : +Object.keys(EVENT_FACE).find((n) => EVENT_FACE[n] === o.event));
    }
    dice[0].material = o.event ? redMats : mats;
    dice[2].material = eventMats || mats;
    dice.forEach((d, i) => { d.visible = i < values.length; });
    path = DP.make({ edge: o.edge, from: sideOf(o.edge), power: o.power, angle: o.angle, faces: values, seed: (o.dice[0] * 31 + o.dice[1] * 7 + Math.floor(performance.now())) >>> 0 });
    start = performance.now() / 1000;
    world.wake(DP.DUR + 0.3);
    return new Promise((res) => { done = res; });
  }

  function clear() { for (const d of dice) d.visible = false; }

  return { roll, clear, get rolling() { return !!path; } };
}
