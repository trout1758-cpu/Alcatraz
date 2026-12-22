// Settlers — how thrown dice fly, bounce and come to rest showing the rolled faces.
// The roll is decided first (by the rules); this only plans a convincing tumble
// that ends on it. Plain math (no three.js) so it can be tested.
//   make({ edge, from?:[x,z], power 0..1, angle -1..1, faces:[a,b], seed }) -> a die for each face
//     (a third is Cities & Knights' event die, which lands behind the other two), each
//     { keys: [{ t seconds, pos:[x,y,z], quat:[x,y,z,w] }] }
//   faceUp(quat) -> the number on top
(function (root) {
  'use strict';
  const NORMAL = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // [x, z] toward each edge
  const DUR = 1.7;       // seconds from throw to rest
  const STEPS = 60;
  const REST_Y = 0.4;    // a die's centre when lying on a tile
  // which way each face points on an unturned die (opposite faces add to 7)
  const FACE = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [1, 0, 0], 5: [-1, 0, 0], 3: [0, 0, 1], 4: [0, 0, -1] };

  // ---- quaternions [x, y, z, w] ------------------------------------------------------
  const qmul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
  function qaxis(ax, ang) {
    const s = Math.sin(ang / 2), n = Math.hypot(ax[0], ax[1], ax[2]) || 1;
    return [ax[0] / n * s, ax[1] / n * s, ax[2] / n * s, Math.cos(ang / 2)];
  }
  function qnorm(q) { const n = Math.hypot(q[0], q[1], q[2], q[3]); return q.map((x) => x / n); }
  function rotate(q, v) {
    const p = qmul(qmul(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]]);
    return [p[0], p[1], p[2]];
  }
  // the turn that points unit vector a along unit vector b
  function qbetween(a, b) {
    const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    if (d < -0.999999) return qaxis(Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], Math.PI);
    const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    return qnorm([c[0], c[1], c[2], 1 + d]);
  }

  function faceUp(q) {
    let best = 1, top = -2;
    for (const [n, v] of Object.entries(FACE)) {
      const y = rotate(q, v)[1];
      if (y > top) { top = y; best = Number(n); }
    }
    return best;
  }

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  // height over time: a fall in, then three smaller bounces
  const HOPS = [[0, 0.34, 2.2], [0.34, 0.6, 0.55], [0.6, 0.78, 0.2], [0.78, 0.9, 0.06]];
  function height(u) {
    if (u >= 0.9) return 0;
    const [a, b, h] = HOPS.find(([x, y]) => u < y);
    const k = (u - a) / (b - a);
    if (a === 0) return h * (1 - k * k); // falling in from the throw
    return 4 * h * k * (1 - k);
  }

  function make(o) {
    const r = rng(o.seed);
    // from: the thrower's side as a world direction [x, z] (the tablet works it out from
    // the camera); without it, the edge's direction with the board unturned
    const [nx, nz] = o.from ? (() => { const l = Math.hypot(o.from[0], o.from[1]) || 1; return [o.from[0] / l, o.from[1] / l]; })() : NORMAL[((o.edge | 0) % 4 + 4) % 4];
    const power = Math.max(0, Math.min(1, o.power));
    const swing = Math.max(-1, Math.min(1, o.angle || 0)) * 0.45;
    // aim from the thrower's edge toward (and past) the middle
    const dir = [-nx * Math.cos(swing) + nz * Math.sin(swing), -nz * Math.cos(swing) - nx * Math.sin(swing)];
    const side = [-dir[1], dir[0]];
    const reach = 4.4 + power * 4.5;
    return o.faces.map((_, i) => {
      const off = [-0.34, 0.34, 0][i], back = i === 2 ? 0.75 : 0;
      const start = [nx * 7 + side[0] * off, REST_Y + 2.2, nz * 7 + side[1] * off];
      let end = [start[0] + dir[0] * reach + side[0] * off * 0.6, REST_Y, start[2] + dir[1] * reach + side[1] * off * 0.6];
      // stay on the island
      const d = Math.hypot(end[0], end[2]);
      if (d > 3.6) { end = [end[0] * 3.6 / d, REST_Y, end[2] * 3.6 / d]; }
      if (back) end = [end[0] - dir[0] * back, REST_Y, end[2] - dir[1] * back];
      // the last orientation: the rolled face up, turned any way around
      const finalQ = qmul(qaxis([0, 1, 0], r() * Math.PI * 2), qbetween(FACE[o.faces[i]], [0, 1, 0]));
      const axis = [r() - 0.5, r() - 0.5, r() - 0.5];
      const spin = (5 + power * 6 + r() * 3) * Math.PI;
      const keys = [];
      for (let k = 0; k <= STEPS; k++) {
        const u = k / STEPS;
        const s = 1 - (1 - u) * (1 - u); // fast then slowing
        const pos = [start[0] + (end[0] - start[0]) * s, REST_Y + height(u), start[2] + (end[2] - start[2]) * s];
        const left = spin * Math.pow(1 - Math.min(1, u / 0.9), 2);
        keys.push({ t: u * DUR, pos, quat: qnorm(qmul(finalQ, qaxis(axis, left))) });
      }
      return { keys };
    }).map((d, i, both) => {
      // keep the two dice apart where they stop
      if (i === 1) {
        const a = both[0].keys[STEPS].pos, b = d.keys[STEPS].pos;
        const gap = Math.hypot(a[0] - b[0], a[2] - b[2]);
        if (gap < 0.5) {
          const push = (0.5 - gap) + 0.02;
          for (const k of d.keys) { k.pos[0] += side[0] * push; k.pos[2] += side[1] * push; }
        }
      }
      return d;
    });
  }

  const DICEPATH = { make, faceUp, DUR, FACE };
  if (typeof module === 'object' && module.exports) module.exports = DICEPATH;
  else root.DICEPATH = DICEPATH;
})(this);
