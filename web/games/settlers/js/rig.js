// Settlers — where the camera is and how touches move it, as plain math (no three.js), so
// it can be tested. camera.js puts the result on the real camera.
//
// The tablet lies flat with people all round it. Edges are 0 bottom, 1 left, 2 top, 3 right
// of the SCREEN. A view is described by four things that never get mixed up:
//   look  [x, y, z]  the point of the board in the middle of the screen
//   spin  radians    how the board lies on the screen, seen from straight above
//   dist             how far the camera is from that point (the zoom)
//   tilt  [x, y]     which way, in degrees, the camera leans over toward a SCREEN edge
//                    (screen x right, y down). [0, 0] is the eagle's eye view.
// Leaning toward an edge makes that edge "down" and the opposite one "up", whatever the spin.
// That is why the turn never touches the spin: a new player only changes where the lean goes.
//
//   createRig()      the state: two views (eagle's eye, tilted), gestures, turns and glides
// On a TV everyone looks from the same side, so there "down" is always the bottom edge and a
// turn does the opposite: it leaves the lean alone and turns the board (setTv, turnTo).
//
//   createGestures({ now }) -> { down, move, up, cancel, poll } turning pointers into
//     tap / doubletap / drag (one finger) / two (two fingers: pan and zoom together)
(function (root) {
  'use strict';
  const NORMAL = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // [x, y] on screen toward each edge
  const RAD = Math.PI / 180;
  const FOV = 38;                  // the camera's vertical field of view, degrees
  const HALF = Math.tan((FOV * RAD) / 2);
  const TILE_W = Math.sqrt(3);     // a tile, flat side to flat side

  const EAGLE_FAR = 15.5;          // the whole island (the bigger ones: times the scale)
  const EAGLE_NEAR = 2.5;          // tile widths across the short side of the screen
  const TILT_FAR = 9.5, TILT_NEAR = 1.8;
  const TILT = 40, TILT_MIN = 20, TILT_MAX = 75;
  const CLEAR = 0.93;              // the camera never leans lower than this over the board: above the peaks
  const TV_FAR = 14.5;             // the tilted view on a TV: the whole island
  const PAN = 4;                   // how far the middle of the screen may leave the island's

  const FLY = 650;                 // ms for a glide
  const FLY_TURN = 800;            // ms for one to another player's edge
  const FLY_BOARD = 1200;          // ms for the board to turn to another player (a TV)
  const FLY_SHOW = 450;            // ms to bring a spot into view

  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const ease = (a) => (a <= 0 ? 0 : a >= 1 ? 1 : a < 0.5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2);

  // the direction on the board ([x, z]) that lies toward a screen edge
  const side = (edge, spin) => rot(NORMAL[edge], spin);
  // the lean toward an edge
  const lean = (edge, deg) => [NORMAL[edge][0] * deg, NORMAL[edge][1] * deg];

  // a view -> where the camera stands: { pos, look, up, right }
  function place(v) {
    const deg = Math.hypot(v.tilt[0], v.tilt[1]);
    const n = deg > 1e-9 ? [v.tilt[0] / deg, v.tilt[1] / deg] : [0, 1];
    const [dx, dz] = rot(n, v.spin);
    const s = Math.sin(deg * RAD), c = Math.cos(deg * RAD);
    // a screen direction seen from straight above, carried along as the camera leans over
    const carry = (dir) => {
      const [x, z] = rot(dir, v.spin);
      const k = x * dx + z * dz;
      return [x - k * dx + k * c * dx, -k * s, z - k * dz + k * c * dz];
    };
    return {
      pos: [v.look[0] + dx * v.dist * s, v.look[1] + v.dist * c, v.look[2] + dz * v.dist * s],
      look: v.look.slice(),
      up: carry([0, -1]),
      right: carry([1, 0]),
    };
  }

  // part way (k 0..1) from one view to another. The lean goes straight across, so a turn
  // passing to the next edge swings the camera there directly (easing up a little on the way),
  // and one passing to the opposite edge goes straight over the board.
  function mix(a, b, k) {
    const l = (x, y) => x + (y - x) * k;
    return { look: a.look.map((x, i) => l(x, b.look[i])), spin: a.spin + wrap(b.spin - a.spin) * k, dist: l(a.dist, b.dist), tilt: a.tilt.map((x, i) => l(x, b.tilt[i])) };
  }

  // a camera move through several views at given times, in one smooth sweep: it starts and
  // ends at rest and passes the ones between without stopping. keys: [{ at, view }]
  function sweep(keys, t) {
    const n = keys.length - 1;
    if (t <= keys[0].at || !n) return keys[0].view;
    if (t >= keys[n].at) return keys[n].view;
    const flat = keys.map((k) => [...k.view.look, k.view.spin, k.view.dist, ...k.view.tilt]);
    for (let i = 1; i <= n; i++) flat[i][3] = flat[i - 1][3] + wrap(flat[i][3] - flat[i - 1][3]); // the short way round
    let i = 0;
    while (t >= keys[i + 1].at) i++;
    const slope = (j, c) => (flat[j + 1][c] - flat[j][c]) / (keys[j + 1].at - keys[j].at);
    // how fast it passes a view: in between the speeds before and after, and at rest where
    // it turns back, so it never swings past one
    const speed = (j, c) => {
      if (j === 0 || j === n) return 0;
      const a = slope(j - 1, c), b = slope(j, c);
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    };
    const h = keys[i + 1].at - keys[i].at, u = (t - keys[i].at) / h, u2 = u * u, u3 = u2 * u;
    const v = flat[i].map((a, c) => a * (2 * u3 - 3 * u2 + 1) + flat[i + 1][c] * (3 * u2 - 2 * u3) + (u3 - 2 * u2 + u) * h * speed(i, c) + (u3 - u2) * h * speed(i + 1, c));
    return { look: v.slice(0, 3), spin: v[3], dist: v[4], tilt: v.slice(5) };
  }

  function createRig() {
    const s = { tilted: false, edge: 0, spin: 0, focus: [0, 0], dist: EAGLE_FAR, tilt: TILT, turns: true, scale: 1, tv: false, base: 0, w: 1600, h: 1000 };
    let glide = null; // { from, at, ms }

    // how close and how far each view can zoom
    function range(tilted = s.tilted) {
      const aspect = s.w / s.h;
      if (tilted) return [TILT_NEAR, (s.tv ? TV_FAR * Math.max(1, 1.6 / aspect) : TILT_FAR) * s.scale];
      // (a narrow screen stands further back to fit the island in)
      const far = EAGLE_FAR * s.scale * Math.max(1, 1.6 / aspect);
      return [Math.min(far, (EAGLE_NEAR * TILE_W) / (2 * HALF * Math.min(1, aspect))), far];
    }
    // how far it can lean over at this zoom: close in, a low view would be inside a mountain
    const lowest = () => Math.min(TILT_MAX, Math.acos(Math.min(1, CLEAR / s.dist)) / RAD);
    const goal = () => ({ look: [s.focus[0], 0, s.focus[1]], spin: s.spin, dist: s.dist, tilt: s.tilted ? lean(s.edge, Math.min(s.tilt, lowest())) : [0, 0] });

    function view(now) {
      if (!glide) return goal();
      const to = goal(), t = (now - glide.at) / glide.ms;
      if (t >= 1) { glide = null; return to; }
      return mix(glide.from, to, ease(t));
    }
    // glide from a view to where the state now says
    function glideFrom(from, now, ms = FLY) {
      glide = { from, at: now, ms };
      return glide.ms;
    }

    // whose turn it is: their screen edge is "down" from here on
    function setEdge(edge, now) {
      if (edge === s.edge) return 0;
      const from = view(now);
      s.edge = edge;
      return s.tilted ? glideFrom(from, now, FLY_TURN) : 0;
    }

    // a TV: the board itself turns until `angle` of it (radians) is at the bottom of the
    // screen, whichever view it's in. However the players have turned it by hand stays on top.
    function turnTo(angle, now) {
      if (!wrap(angle - s.base)) return 0;
      const from = view(now);
      s.spin += wrap(angle - s.base);
      s.base = angle;
      return glideFrom(from, now, FLY_BOARD);
    }

    // played on a TV, or on a tablet lying flat
    function setTv(on, now) {
      if (on === s.tv) return 0;
      const from = view(now), out = s.dist >= range()[1] - 1e-6;
      s.spin -= s.base;
      s.base = 0;
      s.edge = 0;
      s.tv = on;
      const [near, far] = range();
      s.dist = out ? far : clamp(s.dist, near, far);
      return glideFrom(from, now);
    }

    // where a point of the board [x, z] is on the screen, once any glide is over
    function screen(p, v = goal()) {
      const cam = place(v), f = cam.look.map((q, i) => (q - cam.pos[i]) / v.dist);
      const d = [p[0] - cam.pos[0], -cam.pos[1], p[1] - cam.pos[2]];
      const dot = (a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
      const k = s.h / 2 / HALF / Math.max(1e-6, dot(f));
      return [s.w / 2 + dot(cam.right) * k, s.h / 2 - dot(cam.up) * k];
    }
    // the point of the board that a move of (dx, dy) pixels on the screen leads to from p
    function along(p, dx, dy) {
      const [x, y] = screen(p), cam = place(goal());
      const a = ground(cam, x, y), b = ground(cam, x + dx, y + dy);
      return a && b ? [p[0] + b[0] - a[0], p[1] + b[1] - a[1]] : p;
    }
    // slide the board just enough to have p well inside the screen
    function show(p, now) {
      const [x, y] = screen(p);
      const tx = clamp(x, s.w * 0.22, s.w * 0.78), ty = clamp(y, s.h * 0.2, s.h * 0.84);
      if (Math.hypot(tx - x, ty - y) < 1) return 0;
      const from = view(now), to = along(p, tx - x, ty - y);
      shift([p[0] - to[0], p[1] - to[1]]);
      return glideFrom(from, now, FLY_SHOW);
    }
    // all the way out over the middle of the island, and back to how it was
    let was = null;
    function wide(on, now) {
      if (on === !!was) return 0;
      const from = view(now);
      if (on) { was = { focus: s.focus, dist: s.dist }; s.focus = [0, 0]; s.dist = range()[1]; } else {
        const [near, far] = range();
        s.focus = was.focus;
        s.dist = clamp(was.dist, near, far);
        was = null;
      }
      return glideFrom(from, now);
    }

    // eagle's eye <-> tilted: the same middle and the same zoom, or the closest there is
    function flip(now) {
      const from = view(now);
      s.tilted = !s.tilted;
      s.tilt = TILT;
      const [near, far] = range();
      s.dist = clamp(from.dist, near, far);
      return glideFrom(from, now);
    }

    // the board under a screen point. Points up near the horizon count as lower on the
    // screen, or the board would race away under a finger there.
    function ground(cam, x, y) {
      const a = ((x / s.w) * 2 - 1) * HALF * (s.w / s.h), b = (1 - (y / s.h) * 2) * HALF;
      const f = cam.look.map((q, i) => q - cam.pos[i]);
      const n = Math.hypot(...f);
      const d = f.map((q, i) => q / n + cam.right[i] * a + cam.up[i] * b);
      if (-d[1] / Math.hypot(...d) < 0.3) return null;
      const k = -cam.pos[1] / d[1];
      return [cam.pos[0] + d[0] * k, cam.pos[2] + d[2] * k];
    }

    function shift(by) {
      const lim = PAN * s.scale;
      const to = [clamp(s.focus[0] + by[0], -lim, lim), clamp(s.focus[1] + by[1], -lim, lim)];
      if (glide) { glide.from.look[0] += to[0] - s.focus[0]; glide.from.look[2] += to[1] - s.focus[1]; }
      s.focus = to;
    }

    // zoom by a factor (over 1 is closer); the board under (x, y) stays there
    function zoom(factor, x, y, now) {
      const [near, far] = range();
      const dist = clamp(s.dist / factor, near, far), k = dist / s.dist;
      if (k === 1) return;
      const v = view(now), g = ground(place(v), x, y) || [v.look[0], v.look[2]];
      s.dist = dist;
      if (glide) glide.from.dist *= k;
      shift([(g[0] - v.look[0]) * (1 - k), (g[1] - v.look[2]) * (1 - k)]);
    }

    // the board follows the fingers from (x0, y0) to (x1, y1)
    function pan(x0, y0, x1, y1, now) {
      const cam = place(view(now));
      const [nx, ny] = s.tilted ? NORMAL[s.edge] : [0, 0];
      for (let i = 0; i < 25; i++) {
        const ox = nx * i * 0.04 * s.w, oy = ny * i * 0.04 * s.h;
        const a = ground(cam, x0 + ox, y0 + oy), b = ground(cam, x1 + ox, y1 + oy);
        if (a && b) { shift([a[0] - b[0], a[1] - b[1]]); return; }
      }
    }

    // one finger pulls the board round the middle of the screen
    function orbit(dx, dy, x, y) {
      let turn;
      if (s.tilted) {
        // sideways, as the player whose turn it is sees it: the near side comes with the
        // finger. Toward them looks more from above, away looks lower.
        const [nx, ny] = NORMAL[s.edge];
        turn = (dx * ny - dy * nx) / (0.32 * Math.min(s.w, s.h));
        if (!glide) s.tilt = clamp(Math.min(s.tilt, lowest()) - (dx * nx + dy * ny) * 0.12, TILT_MIN, lowest());
      } else {
        // from above: the spot under the finger goes round with it (gently, close to the middle)
        const ax = x - dx - s.w / 2, ay = y - dy - s.h / 2, bx = ax + dx, by = ay + dy, soft = 80;
        const cross = ax * by - ay * bx;
        turn = -(Math.min(Math.hypot(ax, ay), Math.hypot(bx, by)) > soft ? Math.atan2(cross, ax * bx + ay * by) : cross / (soft * soft));
      }
      s.spin += turn;
      if (glide) glide.from.spin += turn;
    }

    // Settings > Board rotation. Off: the board lies straight again, and stays that way.
    function setTurns(on, now) {
      s.turns = on;
      if (on || (!wrap(s.spin - s.base) && s.tilt === TILT)) return 0;
      const from = view(now);
      s.spin = s.base;
      s.tilt = TILT;
      return glideFrom(from, now);
    }

    // what the fingers do: one turns the board and two pull it along, or with board rotation
    // off, one pulls it along. Two always zoom.
    function drag(dx, dy, x, y, now) {
      if (s.turns) orbit(dx, dy, x, y); else pan(x - dx, y - dy, x, y, now);
    }
    function two(x0, y0, x, y, scale, now) {
      if (s.turns) pan(x0, y0, x, y, now);
      if (scale !== 1) zoom(scale, x, y, now);
    }

    // a different screen or island: all the way out stays all the way out
    function fit(change) {
      const out = s.dist >= range()[1] - 1e-6;
      Object.assign(s, change);
      const [near, far] = range();
      s.dist = out ? far : clamp(s.dist, near, far);
      shift([0, 0]);
    }

    // a new game starts from the eagle's eye view of the whole island (a TV: the tilted one)
    function reset() {
      Object.assign(s, { tilted: s.tv, spin: s.base, focus: [0, 0], tilt: TILT });
      was = null;
      s.dist = range()[1];
      glide = null;
    }

    return {
      state: s, view, range, setEdge, setTurns, flip, zoom, pan, orbit, drag, two, fit, reset, glideFrom, turnTo, setTv, screen, along, show, wide,
      // the board direction [x, z] toward a screen edge, as the board lies now
      side: (edge) => side(edge, s.spin),
      gliding: (now) => !!glide && now < glide.at + glide.ms,
    };
  }

  // ---- touches ---------------------------------------------------------------------------
  const TAP_MOVE = 12;     // px a tap may wander
  const TAP_TIME = 400;    // ms a tap may last
  const DOUBLE_TIME = 280; // ms between the taps of a double tap
  const DOUBLE_MOVE = 40;  // px between them
  const PINCH_MIN = 24;    // px two fingers must spread or close before it's a zoom

  // A single tap is only reported once no second one can follow (ask with poll()), so a
  // double tap on a glowing spot changes the view and never picks the spot.
  function createGestures(deps) {
    const pts = new Map();
    let multi = false;      // two fingers were down during this gesture
    let waiting = null;     // { t, x, y } a tap that may become a double tap
    let pair = null;        // { x, y, d, zooming } the middle of two fingers and their distance

    function pairNow() {
      const [p, q] = [...pts.values()];
      return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, d: Math.hypot(q.x - p.x, q.y - p.y) };
    }
    const newPair = () => { pair = pts.size >= 2 ? Object.assign(pairNow(), { zooming: false }) : null; };
    function release() {
      if (!waiting) return [];
      const w = waiting;
      waiting = null;
      return [{ t: 'tap', x: w.x, y: w.y }];
    }

    function down(id, x, y) {
      const t = deps.now();
      const second = !pts.size && !!waiting && t - waiting.t <= DOUBLE_TIME && Math.hypot(x - waiting.x, y - waiting.y) <= DOUBLE_MOVE;
      const out = second ? [] : release();
      pts.set(id, { x0: x, y0: y, x, y, t0: t, drag: false, second });
      if (pts.size >= 2) { multi = true; newPair(); }
      return out;
    }

    function move(id, x, y) {
      const p = pts.get(id);
      if (!p) return [];
      const px = p.x, py = p.y;
      p.x = x; p.y = y;
      if (pts.size === 1 && !multi) {
        if (p.drag) return [{ t: 'drag', dx: x - px, dy: y - py, x, y }];
        if (Math.hypot(x - p.x0, y - p.y0) <= TAP_MOVE) return [];
        p.drag = true;
        return release().concat([{ t: 'drag', dx: x - p.x0, dy: y - p.y0, x, y }]);
      }
      if (pts.size < 2) return [];
      const was = pair, is = pairNow();
      let scale = 1;
      if (was.zooming) { scale = is.d / Math.max(1, was.d); } else if (Math.abs(is.d - was.d) > PINCH_MIN) { is.zooming = true; } else is.d = was.d;
      pair = { x: is.x, y: is.y, d: is.d, zooming: was.zooming || !!is.zooming };
      return [{ t: 'two', x0: was.x, y0: was.y, x: is.x, y: is.y, scale }];
    }

    function up(id, x, y) {
      const p = pts.get(id);
      pts.delete(id);
      if (!p) return [];
      const wasMulti = multi;
      newPair();
      if (!pts.size) multi = false;
      const t = deps.now();
      if (wasMulti || p.drag || t - p.t0 > TAP_TIME || Math.hypot(x - p.x0, y - p.y0) > TAP_MOVE) return release();
      if (p.second && waiting) { waiting = null; return [{ t: 'doubletap', x, y }]; }
      waiting = { t, x, y };
      return [];
    }

    function cancel(id) { pts.delete(id); newPair(); if (!pts.size) multi = false; return release(); }

    // a tap nothing followed
    const poll = () => (waiting && !pts.size && deps.now() - waiting.t > DOUBLE_TIME ? release() : []);

    return { down, move, up, cancel, poll, get count() { return pts.size; } };
  }

  const RIG = { NORMAL, FOV, TILE_W, TILT, DOUBLE_TIME, side, lean, place, mix, sweep, createRig, createGestures };
  if (typeof module === 'object' && module.exports) module.exports = RIG;
  else root.RIG = RIG;
})(this);
