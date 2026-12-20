// Settlers — the camera on the tablet: three snap levels (table, board, close-up),
// glides between them, and turns touches into navigation or taps.
//   pinch in   -> one level closer         pinch out -> one level back
//   one finger -> pan (board and close-up)  two-finger turn -> look from another side
//   double tap -> close-up on that hex (from close-up: back to the board)
//   tap        -> handed to onTap(x, y) unless the camera is still flying
import * as THREE from '../vendor/three.module.min.js';

const RIG = window.RIG;
const FLY = 0.65; // seconds for a glide

export function createCamera(world, island, { onTap }) {
  const cam = world.camera;
  const view = { level: 0, edge: 0, pan: [0, 0], twist: 0 };
  let from = null, to = null, start = 0, flyingUntil = 0;
  let pinch = 1;

  const vec = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  function pose() {
    const t = RIG.target(Object.assign({ aspect: cam.aspect }, view));
    return { pos: vec(t.pos), look: vec(t.look), up: vec(t.up) };
  }
  function apply(p) {
    cam.position.copy(p.pos);
    cam.up.copy(p.up);
    cam.lookAt(p.look);
  }
  let current = pose();
  apply(current);

  function fly(instant) {
    const next = pose();
    if (instant) { current = next; from = null; apply(current); return; }
    from = { pos: current.pos.clone(), look: current.look.clone(), up: current.up.clone() };
    to = next;
    start = performance.now() / 1000;
    flyingUntil = performance.now() + FLY * 1000;
  }

  world.onFrame(() => {
    if (!from) return;
    let a = Math.min(1, (performance.now() / 1000 - start) / FLY);
    a = a < 0.5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2; // ease in-out
    current = {
      pos: from.pos.clone().lerp(to.pos, a),
      look: from.look.clone().lerp(to.look, a),
      up: from.up.clone().lerp(to.up, a).normalize(),
    };
    apply(current);
    if (a >= 1) from = null;
  });

  // a pan follows the finger: screen pixels to board units at this distance
  function panBy(dx, dy) {
    if (view.level === 0) return;
    const h = world.canvas.clientHeight || 800;
    const dist = current.pos.distanceTo(current.look);
    const k = (2 * dist * Math.tan((cam.fov * Math.PI) / 360)) / h;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
    const fwd = new THREE.Vector3().subVectors(current.look, current.pos).setY(0).normalize();
    view.pan[0] = Math.max(-4, Math.min(4, view.pan[0] - right.x * dx * k + fwd.x * dy * k));
    view.pan[1] = Math.max(-4, Math.min(4, view.pan[1] - right.z * dx * k + fwd.z * dy * k));
    const next = pose();
    current = next; from = null; apply(next);
  }

  function setLevel(level, at) {
    level = Math.max(0, Math.min(2, level));
    if (level === view.level && !at) return;
    view.level = level;
    if (at) view.pan = at.slice();
    if (level === 0) { view.pan = [0, 0]; view.twist = 0; }
    if (level === 1 && !at) view.pan = [0, 0.4];
    fly();
  }

  // every new turn: back to the table view, turned toward that player
  function newTurn(edge) {
    view.edge = edge;
    view.twist = 0;
    view.level = 0;
    view.pan = [0, 0];
    island.faceEdge(edge);
    fly();
  }

  const gestures = RIG.createGestures({ now: () => performance.now() });
  const el = world.canvas;
  const handle = (actions) => {
    for (const a of actions) {
      if (a.t === 'pan') panBy(a.dx, a.dy);
      else if (a.t === 'zoom') {
        pinch *= a.scale;
        if (pinch > 1.35) { pinch = 1; setLevel(view.level + 1); }
        else if (pinch < 0.74) { pinch = 1; setLevel(view.level - 1); }
      } else if (a.t === 'twist' && view.level > 0) {
        view.twist += a.angle;
        current = pose(); from = null; apply(current);
      } else if (a.t === 'tap') {
        if (!RIG.busy(flyingUntil, performance.now())) onTap(a.x, a.y);
      } else if (a.t === 'doubletap') {
        if (view.level === 2) setLevel(1);
        else {
          const h = island.hexAt(a.x, a.y);
          if (h === null) setLevel(view.level + 1);
          else { const p = island.hexPos(h); setLevel(2, [p.x, p.z]); }
        }
      }
    }
  };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); pinch = 1; handle(gestures.down(e.pointerId, e.clientX, e.clientY)); });
  el.addEventListener('pointermove', (e) => handle(gestures.move(e.pointerId, e.clientX, e.clientY)));
  el.addEventListener('pointerup', (e) => handle(gestures.up(e.pointerId, e.clientX, e.clientY)));
  el.addEventListener('pointercancel', (e) => handle(gestures.cancel(e.pointerId)));
  // a mouse wheel works like a pinch (for testing on a computer)
  el.addEventListener('wheel', (e) => { e.preventDefault(); setLevel(view.level + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });

  window.addEventListener('resize', () => fly(true));

  return { newTurn, setLevel, view, get flying() { return RIG.busy(flyingUntil, performance.now()); } };
}
