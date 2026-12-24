// Westbound on a TV — aiming a piece from a phone, as plain math (no three.js, no DOM).
// The thumb pushes an unseen point about on the board and the piece holds onto the allowed
// spot closest to it. A quick flick hops to the next spot that way instead.
//
//   create(spots, near)   spots: [{ id, p: [x, z] }]; near: the board point to start by
//   move(p)               the point is at p now -> the spot held
//   flick(toScreen, dx, dy)   hop in a screen direction; toScreen([x, z]) -> [x, y]
//   settle()              the thumb was lifted: the point goes back to the spot held
(function (root) {
  'use strict';
  const HOLD = 0.8;    // another spot takes over once it is this much closer than the held one
  const SPARE = 0.6;   // how far past the outermost spots the point may go
  const WIDE = 0.5;    // a flick reaches spots up to 60 degrees off its direction (cosine)

  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  function create(spots, near) {
    const closest = (p) => spots.reduce((a, b) => (dist(b.p, p) < dist(a.p, p) ? b : a));
    let held = closest(near);
    let point = held.p.slice();
    let from = held; // the spot held when the thumb went down
    const lim = [0, 1].map((k) => [Math.min(...spots.map((s) => s.p[k])) - SPARE, Math.max(...spots.map((s) => s.p[k])) + SPARE]);

    function move(p) {
      point = p.map((x, k) => Math.max(lim[k][0], Math.min(lim[k][1], x)));
      const c = closest(point);
      if (c !== held && dist(c.p, point) < dist(held.p, point) * HOLD) held = c;
      return held.id;
    }
    function settle() { point = held.p.slice(); from = held; return held.id; }
    function flick(toScreen, dx, dy) {
      const n = Math.hypot(dx, dy);
      // (a flick long enough to have carried the piece somewhere already has done its work)
      if (n && held === from) {
        const a = toScreen(held.p);
        let best = null, least = Infinity;
        for (const s of spots) {
          if (s === held) continue;
          const b = toScreen(s.p), d = dist(a, b), cos = ((b[0] - a[0]) * dx + (b[1] - a[1]) * dy) / (d * n || 1);
          if (cos < WIDE) continue;
          const cost = d * (1 + 1.5 * (1 - cos)); // straight ahead beats a little closer to one side
          if (cost < least) { least = cost; best = s; }
        }
        if (best) held = best;
      }
      return settle();
    }
    return { move, flick, settle, get id() { return held.id; }, get at() { return held.p; }, get point() { return point; } };
  }

  const AIM = { create };
  if (typeof module === 'object' && module.exports) module.exports = AIM;
  else root.AIM = AIM;
})(this);
