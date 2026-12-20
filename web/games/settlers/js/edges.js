// Settlers — where things sit around the tablet's four edges.
// Edges, seen from above: 0 bottom, 1 left, 2 top, 3 right. pos runs 0..1 clockwise
// along an edge. rot turns a label so it reads right for the person sitting there.
(function (root) {
  'use strict';

  function point(edge, pos, W, H) {
    switch (edge) {
      case 1: return { x: 0, y: (1 - pos) * H, rot: 90 };
      case 2: return { x: pos * W, y: 0, rot: 180 };
      case 3: return { x: W, y: pos * H, rot: -90 };
      default: return { x: (1 - pos) * W, y: H, rot: 0 };
    }
  }

  // people sharing an edge get evenly spaced spots, in their order along it
  function spread(list) {
    const out = {};
    for (let edge = 0; edge < 4; edge++) {
      const on = list.filter((e) => e.edge === edge).sort((a, b) => a.pos - b.pos || a.seat - b.seat);
      on.forEach((e, i) => { out[e.seat] = { edge, pos: (i + 1) / (on.length + 1) }; });
    }
    return out;
  }

  // a name tag dropped at (x, y) goes to the closest edge
  function nearest(x, y, W, H) {
    const d = [H - y, x, y, W - x];
    const edge = d.indexOf(Math.min(...d));
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const pos = [1 - x / W, 1 - y / H, x / W, y / H][edge];
    return { edge, pos: clamp(pos) };
  }

  const EDGES = { point, spread, nearest };
  if (typeof module === 'object' && module.exports) module.exports = EDGES;
  else root.EDGES = EDGES;
})(this);
