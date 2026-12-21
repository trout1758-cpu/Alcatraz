// Settlers — camera positions and touch gestures, as plain math (no three.js), so
// they can be tested. camera.js applies them to the real camera.
//
// The tablet lies flat; edges are 0 bottom (+z), 1 left (-x), 2 top (-z), 3 right (+x).
//   target({ level, edge, pan:[x,z], twist, aspect, scale }) -> { pos, look, up }
//     scale: how much bigger the island is than the 3-4 player one (the table and board
//     views stand that much further back; the close-up stays as close)
//     level 0  table view: straight down over the whole island, the active edge at the bottom
//     level 1  board view: tilted ~40 degrees from the active player's side
//     level 2  close-up: low and close, orbiting the pan point (lookY high, tilt degrees)
//   createGestures({ now }) -> { down, move, up, cancel } turning pointers into
//     tap / doubletap / pan / zoom / twist
(function (root) {
  'use strict';
  const NORMAL = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // [x, z] toward each edge
  const TAP_MOVE = 12;     // px a tap may wander
  const TAP_TIME = 400;    // ms a tap may last
  const DOUBLE_TIME = 300; // ms between the taps of a double tap
  const DOUBLE_MOVE = 40;  // px between them

  const LEVELS = [
    { dist: 15.5, tilt: 0 },
    { dist: 9.5, tilt: 40 },
    { dist: 3.6, tilt: 58 },
  ];

  function target(o) {
    const level = Math.max(0, Math.min(2, o.level | 0));
    const edge = ((o.edge | 0) % 4 + 4) % 4;
    const twist = o.twist || 0;
    const pan = level === 0 ? [0, 0] : (o.pan || [0, 0]);
    const aspect = o.aspect || 1.6;
    // the player's direction, turned by the twist
    const [nx, nz] = NORMAL[edge];
    const c = Math.cos(twist), s = Math.sin(twist);
    const dx = nx * c - nz * s, dz = nx * s + nz * c;
    const L = LEVELS[level];
    // a narrow screen needs to stand further back to fit the island in
    const dist = L.dist * (level === 0 ? Math.max(1, 1.6 / aspect) : 1) * (level < 2 ? o.scale || 1 : 1);
    const tiltDeg = level === 2 && o.tilt !== undefined ? clampTilt(o.tilt) : L.tilt;
    const t = (tiltDeg * Math.PI) / 180;
    const look = [pan[0], level === 2 ? (o.lookY || 0) : 0, pan[1]];
    if (level === 0) {
      return { pos: [look[0], dist, look[2]], look, up: [-dx, 0, -dz] };
    }
    const pos = [look[0] + dx * dist * Math.sin(t), look[1] + dist * Math.cos(t), look[2] + dz * dist * Math.sin(t)];
    return { pos, look, up: [0, 1, 0] };
  }

  const clampTilt = (deg) => Math.max(20, Math.min(80, deg));

  // how far a finger went round the screen point (cx, cy), in radians, clockwise on
  // screen positive. Near the middle the angle jumps about, so it counts as no turn.
  const RING_MIN = 60; // px
  function ringAngle(cx, cy, ax, ay, bx, by) {
    if (Math.hypot(ax - cx, ay - cy) < RING_MIN || Math.hypot(bx - cx, by - cy) < RING_MIN) return 0;
    const d = Math.atan2(by - cy, bx - cx) - Math.atan2(ay - cy, ax - cx);
    return Math.atan2(Math.sin(d), Math.cos(d));
  }
  // the twist that turns the table view the same way the finger went
  const ringTwist = (angle) => -angle;

  const busy = (flyingUntil, now) => now < flyingUntil;

  function createGestures(deps) {
    const pts = new Map();
    let multi = false;      // two fingers were down during this gesture
    let lastTap = null;     // { t, x, y }
    let pair = null;        // { d, a } distance and angle between two fingers

    function pairOf() {
      const [p, q] = [...pts.values()];
      return { d: Math.hypot(q.x - p.x, q.y - p.y), a: Math.atan2(q.y - p.y, q.x - p.x) };
    }

    function down(id, x, y) {
      pts.set(id, { x0: x, y0: y, x, y, t0: deps.now(), drag: false });
      if (pts.size >= 2) { multi = true; pair = pairOf(); }
      return [];
    }

    function move(id, x, y) {
      const p = pts.get(id);
      if (!p) return [];
      const out = [];
      const px = p.x, py = p.y;
      p.x = x; p.y = y;
      if (pts.size === 1 && !multi) {
        if (!p.drag && Math.hypot(x - p.x0, y - p.y0) > TAP_MOVE) p.drag = true;
        if (p.drag) {
          const first = Math.hypot(px - p.x0, py - p.y0) <= TAP_MOVE;
          out.push(first ? { t: 'pan', dx: x - p.x0, dy: y - p.y0, x, y } : { t: 'pan', dx: x - px, dy: y - py, x, y });
        }
      } else if (pts.size >= 2) {
        const now = pairOf();
        if (pair && pair.d > 0) {
          out.push({ t: 'zoom', scale: now.d / pair.d });
          let da = now.a - pair.a;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) > 1e-4) out.push({ t: 'twist', angle: da });
        }
        pair = now;
      }
      return out;
    }

    function up(id, x, y) {
      const p = pts.get(id);
      pts.delete(id);
      if (pts.size < 2) pair = null;
      if (!p) return [];
      const wasMulti = multi;
      if (!pts.size) multi = false;
      if (wasMulti || p.drag) return [];
      const t = deps.now();
      if (t - p.t0 > TAP_TIME || Math.hypot(x - p.x0, y - p.y0) > TAP_MOVE) return [];
      const out = [{ t: 'tap', x, y }];
      if (lastTap && t - lastTap.t <= DOUBLE_TIME + TAP_TIME && p.t0 - lastTap.t <= DOUBLE_TIME && Math.hypot(x - lastTap.x, y - lastTap.y) <= DOUBLE_MOVE) {
        out.push({ t: 'doubletap', x, y });
        lastTap = null;
      } else lastTap = { t, x, y };
      return out;
    }

    function cancel(id) { pts.delete(id); if (!pts.size) multi = false; pair = null; return []; }

    return { down, move, up, cancel, get count() { return pts.size; } };
  }

  const RIG = { target, busy, ringAngle, ringTwist, clampTilt, createGestures, LEVELS, NORMAL };
  if (typeof module === 'object' && module.exports) module.exports = RIG;
  else root.RIG = RIG;
})(this);
