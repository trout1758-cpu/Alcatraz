// Settlers — the camera on the tablet. Two views: the eagle's eye from straight above, and
// the tilted one, where "down" is always the screen edge of the player whose turn it is.
//   double tap   -> from one view to the other (same middle, same zoom)
//   one finger   -> pull the board round; in the tilted view also up and down
//   two fingers  -> pull the board along; spreading and closing them zooms
//   (with board rotation off in Settings, one finger pulls it along and two only zoom)
//   tap          -> handed to onTap(x, y) unless the camera is still gliding
// (a mouse: drag, right-drag to pan, wheel to zoom)
// The math is all in rig.js; this puts it on the real camera.
import * as THREE from '../vendor/three.module.min.js';

const RIG = window.RIG;

export function createCamera(world, island, { onTap }) {
  const cam = world.camera;
  const rig = RIG.createRig();
  // a cutscene can borrow the camera: while held, nothing here moves it, and a new
  // turn only changes where it will go once the cutscene hands it back
  let held = false;
  let dirty = true;

  const target = new THREE.Vector3();
  function put(v) {
    const p = RIG.place(v);
    cam.position.set(...p.pos);
    cam.up.set(...p.up);
    cam.lookAt(target.set(...p.look));
  }
  // the numbers on the tiles read right for the player whose turn it is
  function faceNumbers() {
    const [x, z] = rig.side(rig.state.edge);
    island.faceAngle(Math.atan2(x, z));
  }
  function moved(ms = 0) {
    dirty = true;
    faceNumbers();
    world.wake(ms / 1000 + 0.3);
  }

  const fit = () => { rig.fit({ w: world.canvas.clientWidth || window.innerWidth, h: world.canvas.clientHeight || window.innerHeight }); moved(); };
  window.addEventListener('resize', fit);
  fit();
  put(rig.view(0));

  world.onFrame(() => {
    if (held) return;
    const now = performance.now(), gliding = rig.gliding(now);
    if (!gliding && !dirty) return;
    dirty = gliding; // (one more frame after a glide, to end exactly in place)
    put(rig.view(now));
  });

  // whose turn it is, by their screen edge. Safe to call at any time: only a change does something.
  function setEdge(edge) {
    if (edge !== rig.state.edge) moved(rig.setEdge(edge, performance.now()));
  }

  // Settings > Board rotation
  function setTurns(on) { moved(rig.setTurns(on, performance.now())); }

  const gestures = RIG.createGestures({ now: () => performance.now() });
  const el = world.canvas;
  const handle = (actions) => {
    if (held) return;
    const now = performance.now();
    const r = el.getBoundingClientRect();
    for (const a of actions) {
      const x = a.x - r.left, y = a.y - r.top;
      if (a.t === 'tap') { if (!rig.gliding(now)) onTap(a.x, a.y); continue; }
      if (a.t === 'doubletap') { moved(rig.flip(now)); continue; }
      if (a.t === 'drag') rig.drag(a.dx, a.dy, x, y, now);
      else if (a.t === 'two') rig.two(a.x0 - r.left, a.y0 - r.top, x, y, a.scale, now);
      moved();
    }
  };
  let mouse = null; // a right-button drag: { id, x, y }
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    if (e.button === 2) { mouse = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    handle(gestures.down(e.pointerId, e.clientX, e.clientY));
  });
  el.addEventListener('pointermove', (e) => {
    if (mouse && mouse.id === e.pointerId) {
      handle([{ t: 'two', x0: mouse.x, y0: mouse.y, x: e.clientX, y: e.clientY, scale: 1 }]);
      mouse.x = e.clientX; mouse.y = e.clientY;
    } else handle(gestures.move(e.pointerId, e.clientX, e.clientY));
  });
  el.addEventListener('pointerup', (e) => {
    if (mouse && mouse.id === e.pointerId) { mouse = null; return; }
    handle(gestures.up(e.pointerId, e.clientX, e.clientY));
    setTimeout(() => handle(gestures.poll()), RIG.DOUBLE_TIME + 10);
  });
  el.addEventListener('pointercancel', (e) => { mouse = null; handle(gestures.cancel(e.pointerId)); });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (held) return;
    const r = el.getBoundingClientRect();
    rig.zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top, performance.now());
    moved();
  }, { passive: false });

  // a cutscene takes the camera
  function hold() { held = true; }
  // ... and gives it back from wherever it left it (a view, as in rig.js): glide home
  function takeBack(v) {
    held = false;
    moved(rig.glideFrom(v, performance.now()));
  }

  return {
    setEdge, setTurns, hold, takeBack, put, rig,
    // where the camera is now, for a cutscene to start from
    view: () => rig.view(performance.now()),
    // the board direction [x, z] toward a screen edge
    side: rig.side,
    // a bigger island (5-6 players): stand further back to see all of it
    setScale(scale) { rig.fit({ scale }); moved(); },
    reset() { rig.reset(); moved(); },
    get held() { return held; },
    get flying() { return rig.gliding(performance.now()); },
  };
}
