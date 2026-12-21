// Settlers — the camera on the tablet: three snap levels (table, board, close-up),
// glides between them, and turns touches into navigation or taps.
//   pinch in   -> one level closer         pinch out -> one level back (the only way out)
//   one finger -> table view: drag round the island to turn it
//                 board view: pan           close-up: orbit the focus (sideways turns, up/down tilts)
//   two-finger turn -> look from another side
//   double tap -> on a piece or a tile: close-up orbiting it. On the sea: nothing.
//   tap        -> handed to onTap(x, y) unless the camera is still flying
import * as THREE from '../vendor/three.module.min.js';

const RIG = window.RIG;
const FLY = 0.65; // seconds for a glide

export function createCamera(world, island, { onTap, pieceAt = () => null }) {
  const cam = world.camera;
  const view = { level: 0, edge: 0, pan: [0, 0], twist: 0, lookY: 0, tilt: undefined, scale: 1 };
  let from = null, to = null, start = 0, flyingUntil = 0;
  let pinch = 1;
  // a cutscene can borrow the camera: while held, nothing here moves it, and a new
  // turn only changes where it will go once the cutscene hands it back
  let held = false;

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
    if (held) return;
    const next = pose();
    if (instant) { current = next; from = null; apply(current); return; }
    from = { pos: current.pos.clone(), look: current.look.clone(), up: current.up.clone() };
    to = next;
    start = performance.now() / 1000;
    flyingUntil = performance.now() + FLY * 1000;
    world.wake(FLY + 0.2);
  }

  world.onFrame(() => {
    if (held || !from) return;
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
    world.wake(0.4);
    const h = world.canvas.clientHeight || 800;
    const dist = current.pos.distanceTo(current.look);
    const k = (2 * dist * Math.tan((cam.fov * Math.PI) / 360)) / h;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
    const fwd = new THREE.Vector3().subVectors(current.look, current.pos).setY(0).normalize();
    const lim = 4 * view.scale;
    view.pan[0] = Math.max(-lim, Math.min(lim, view.pan[0] - right.x * dx * k + fwd.x * dy * k));
    view.pan[1] = Math.max(-lim, Math.min(lim, view.pan[1] - right.z * dx * k + fwd.z * dy * k));
    const next = pose();
    current = next; from = null; apply(next);
  }

  // a drag in the close-up orbits the focus
  function orbitBy(dx, dy) {
    world.wake(0.4);
    const w = world.canvas.clientWidth || 1200;
    // like turning the board with your finger: drag right and the near side goes right;
    // drag down to look more from above
    view.twist += (dx / w) * Math.PI * 1.6;
    view.tilt = RIG.clampTilt((view.tilt === undefined ? RIG.LEVELS[2].tilt : view.tilt) - dy * 0.25);
    current = pose(); from = null; apply(current);
  }

  // a drag round the middle of the table view turns the island with the finger
  function spinBy(a) {
    const r = world.canvas.getBoundingClientRect();
    const da = RIG.ringAngle(r.left + r.width / 2, r.top + r.height / 2, a.x - a.dx, a.y - a.dy, a.x, a.y);
    if (!da) return;
    world.wake(0.4);
    view.twist += RIG.ringTwist(da);
    current = pose(); from = null; apply(current);
  }

  // at: [x, z] to look at, y: its height (a piece's middle)
  function setLevel(level, at, y = 0) {
    level = Math.max(0, Math.min(2, level));
    if (level === view.level && !at) return;
    view.level = level;
    if (at) { view.pan = at.slice(); view.lookY = y; view.tilt = undefined; }
    if (level === 0) view.pan = [0, 0];
    if (level < 2) { view.lookY = 0; view.tilt = undefined; }
    if (level === 1 && !at) view.pan = [0, 0.4];
    fly();
  }

  // every new turn: back up to the table view if zoomed in, but the board keeps the way it
  // faces (only the number tokens turn toward the player whose turn it is)
  function newTurn(edge) {
    island.faceEdge(edge);
    if (view.level === 0) return;
    view.level = 0;
    view.pan = [0, 0];
    view.lookY = 0;
    view.tilt = undefined;
    fly();
  }

  const gestures = RIG.createGestures({ now: () => performance.now() });
  const el = world.canvas;
  const handle = (actions) => {
    if (held) return;
    for (const a of actions) {
      if (a.t === 'pan') {
        if (view.level === 0) spinBy(a);
        else if (view.level === 2) orbitBy(a.dx, a.dy);
        else panBy(a.dx, a.dy);
      }
      else if (a.t === 'zoom') {
        pinch *= a.scale;
        if (pinch > 1.35) { pinch = 1; setLevel(view.level + 1); }
        else if (pinch < 0.74) { pinch = 1; setLevel(view.level - 1); }
      } else if (a.t === 'twist') {
        view.twist += a.angle;
        world.wake(0.4);
        current = pose(); from = null; apply(current);
      } else if (a.t === 'tap') {
        if (!RIG.busy(flyingUntil, performance.now())) onTap(a.x, a.y);
      } else if (a.t === 'doubletap') {
        const p = pieceAt(a.x, a.y);
        if (p) setLevel(2, [p.x, p.z], p.y);
        else {
          const h = island.hexAt(a.x, a.y);
          if (h !== null) { const q = island.hexPos(h); setLevel(2, [q.x, q.z]); }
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

  // a cutscene takes the camera
  function hold() { held = true; from = null; }
  // ... and gives it back from wherever it left it ({ pos, look, up } as Vector3s): glide home
  function takeBack(p) {
    held = false;
    current = { pos: p.pos.clone(), look: p.look.clone(), up: p.up.clone() };
    fly();
  }
  // where the camera is now and what it looks at, for a cutscene to start from
  const now = () => ({ pos: current.pos.clone(), look: current.look.clone(), up: current.up.clone() });

  // a bigger island (5-6 players): stand further back to see all of it
  function setScale(k) {
    if (k === view.scale) return;
    view.scale = k;
    fly(true);
  }

  return { newTurn, setLevel, setScale, view, hold, takeBack, pose: now, get held() { return held; }, get flying() { return RIG.busy(flyingUntil, performance.now()); } };
}
