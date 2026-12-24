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

  // a TV: everyone looks from the bottom edge, and the board turns to whoever's turn it is
  function setTv(on) { moved(rig.setTv(on, performance.now())); }
  function turnTo(angle) { if (angle !== rig.state.base) moved(rig.turnTo(angle, performance.now())); }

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
  // the same gestures made on a phone (a TV), in this screen's pixels. A finger on a phone
  // arrives in little steps: they are let out over a few frames so the board moves smoothly.
  const drift = { drag: { dx: 0, dy: 0 }, two: { dx: 0, dy: 0, zoom: 0 } };
  function proxy(a) {
    if (held) return;
    if (a.t === 'doubletap') { moved(rig.flip(performance.now())); return; }
    const d = drift[a.t];
    if (a.t === 'drag') { d.dx += a.dx; d.dy += a.dy; } else { d.dx += a.x - a.x0; d.dy += a.y - a.y0; d.zoom += Math.log(a.scale); }
    d.x = a.x; d.y = a.y;
    world.wake(0.5);
  }
  world.onFrame((t, dt) => {
    const { drag, two } = drift, k = held ? 1 : 1 - Math.exp(-dt / 0.045), now = performance.now();
    const take = (o, key) => { const v = Math.abs(o[key]) < (key === 'zoom' ? 0.0005 : 0.1) ? o[key] : o[key] * k; o[key] -= v; return v; };
    if (drag.dx || drag.dy) {
      const dx = take(drag, 'dx'), dy = take(drag, 'dy');
      if (!held) { rig.drag(dx, dy, drag.x - drag.dx, drag.y - drag.dy, now); moved(); }
    }
    if (two.dx || two.dy || two.zoom) {
      const dx = take(two, 'dx'), dy = take(two, 'dy'), zoom = take(two, 'zoom'), x = two.x - two.dx, y = two.y - two.dy;
      if (!held) { rig.two(x - dx, y - dy, x, y, Math.exp(zoom), now); moved(); }
    }
  });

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
    setEdge, setTurns, setTv, turnTo, proxy, hold, takeBack, put, rig,
    // where the camera is now, for a cutscene to start from
    view: () => rig.view(performance.now()),
    // the board direction [x, z] toward a screen edge
    side: rig.side,
    // bring a spot of the board [x, z] into view; see the whole island for a while
    show(p) { if (!held) { const ms = rig.show(p, performance.now()); if (ms) moved(ms); } },
    wide(on) { const ms = rig.wide(on, performance.now()); if (ms) moved(ms); },
    // a bigger island (5-6 players): stand further back to see all of it
    setScale(scale) { rig.fit({ scale }); moved(); },
    reset() { rig.reset(); moved(); },
    get held() { return held; },
    get flying() { return rig.gliding(performance.now()); },
  };
}
