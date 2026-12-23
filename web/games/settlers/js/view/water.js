// Settlers — the lake and the gold creek: where their water lies, how the ground rises to
// meet it, and their painting, worked out from the same shape. Each comes in four versions.
import { level } from './dunes.js';

const soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---- the lake ---------------------------------------------------------------------------
// The shore all round the token. It comes in close where the robber and raiders stand, so
// they have dry land under them.
const SHORES = [
  { a: 1, b: 0, c: 2.2 }, { a: 2.6, b: 2.1, c: 0.4 }, { a: 4.4, b: 3.9, c: 5.1 }, { a: 5.6, b: 1.2, c: 3.6 },
];
export function shore(a, v = 0) {
  const s = SHORES[v % 4];
  const r = 0.565 + Math.sin(a * 3 + s.a) * 0.028 + Math.sin(a * 5 + s.b) * 0.018 + Math.sin(a * 8 + s.c) * 0.007;
  const dip = (at, wide, to) => { const d = turn(a - at) / wide; return (r - to) * Math.exp(-(d ** 4)); };
  return r - dip(0, 0.36, 0.365) - dip(Math.PI, 0.52, 0.385);
}
// how far a spot is from the water's edge: less than 0 in the water
export const offshore = (x, z, v = 0) => Math.hypot(x, z) - shore(Math.atan2(z, x), v);
// low grassy banks round it
export const banks = (v = 0) => (x, z) => {
  const d = offshore(x, z, v);
  return d <= 0 ? 0 : soft(0, 0.075, d) * (0.03 + 0.008 * Math.sin(x * 9 + z * 6)) * (0.35 + 0.65 * level(x, z));
};

// ---- the creek --------------------------------------------------------------------------
// From the foot of the bluff to a pool, off the tile, or (the last) nothing but the pool.
// course: [angle, how far out]; pool: [angle, how far out, how big]
const CREEKS = [
  { course: [[-1.95, 0.5], [-1.7, 0.47], [-1.4, 0.55], [-1.08, 0.61], [-0.78, 0.56], [-0.62, 0.53]], pool: [-0.6, 0.545, 0.085] },
  { course: [[-1.15, 0.5], [-1.45, 0.47], [-1.75, 0.55], [-2.05, 0.6], [-2.3, 0.55]], pool: [-2.36, 0.55, 0.08] },
  { course: [[-2.05, 0.5], [-1.8, 0.46], [-1.5, 0.49], [-1.25, 0.58], [-1.13, 0.65], [-1.06, 0.735]], pool: null },
  { course: null, pool: [-0.95, 0.55, 0.105] },
];
const xy = ([a, r]) => ({ x: Math.cos(a) * r, z: Math.sin(a) * r });
// a smooth line through the course's points
export const creekLine = CREEKS.map(({ course }) => {
  if (!course) return null;
  const p = course.map(xy), out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    for (let k = 0; k < 8; k++) {
      const t = k / 8, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
      out.push({ x: f('x'), z: f('z') });
    }
  }
  out.push(p[p.length - 1]);
  return out.map((q, i) => ({ ...q, w: 0.75 + 0.25 * Math.sin(i * 0.8) + (i / out.length) * 0.25 }));
});
export const creekPool = CREEKS.map(({ pool }) => pool && { ...xy(pool), r: pool[2] });
export const CREEK = 0.034; // half the creek's width
// how far a spot is from the creek's or pool's water
export function offcreek(x, z, v = 0) {
  let d = 9;
  for (const p of creekLine[v % 4] || []) d = Math.min(d, Math.hypot(p.x - x, p.z - z) - CREEK);
  const q = creekPool[v % 4];
  if (q) d = Math.min(d, Math.hypot(q.x - x, q.z - z) - q.r);
  return d;
}
// gravel banks thrown up along it, and a rolling floor to the diggings
export const diggings = (v = 0) => (x, z) => {
  const d = offcreek(x, z, v);
  if (d <= 0.012) return 0;
  return soft(0.012, 0.07, d) * (0.02 * (1 - soft(0.09, 0.22, d)) + 0.014 + 0.012 * Math.sin(x * 11 + z * 5 + v) * Math.sin(z * 9 - x * 4)) * (0.2 + 0.8 * level(x, z));
};

// ---- the painting: on a canvas 256 units across, reaching `slab` each way from the tile's
// middle, laid out as the ground's texture is (island.js, settle() in models.js) -----------
const place = (slab) => (x, z) => [(z / slab / 2 + 0.5) * 256, (0.5 - x / slab / 2) * 256];

export function paintLake(ctx, rnd, slab, v) {
  const at = place(slab), k = 128 / slab;
  const outline = (grow) => {
    ctx.beginPath();
    for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2, r = shore(a, v) + grow; ctx.lineTo(...at(Math.cos(a) * r, Math.sin(a) * r)); }
    ctx.closePath();
  };
  // a strip of sand, wet at the edge, then water going from clear shallows to deep green-blue
  for (const [grow, col, alpha] of [[0.05, '#b9a765', 0.35], [0.036, '#d6bf83', 0.7], [0.024, '#dcc68c', 1], [0.008, '#a98f58', 1], [0, '#8fd0c4', 1], [-0.018, '#5fbcc0', 1], [-0.04, '#3fa3b8', 1], [-0.066, '#2f8cab', 1], [-0.1, '#25789c', 1], [-0.14, '#1f6a90', 1]]) {
    ctx.globalAlpha = alpha; ctx.fillStyle = col;
    outline(grow); ctx.fill();
  }
  // pebbles along the strand, stones seen through the shallows, and long soft brush marks
  for (let i = 0; i < 420; i++) {
    const a = rnd() * Math.PI * 2, d = (rnd() + rnd() - 1) * 0.045, r = shore(a, v) + d, [px, py] = at(Math.cos(a) * r, Math.sin(a) * r), q = 0.5 + rnd() * 1.5;
    ctx.globalAlpha = d > 0 ? 0.85 : 0.35;
    ctx.fillStyle = ['#8f8268', '#c9bb98', '#a89a80', '#efe3c0'][(rnd() * 4) | 0];
    ctx.beginPath(); ctx.ellipse(px, py, q, q * 0.75, rnd() * 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  outline(-0.02); ctx.clip();
  ctx.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2, r = 0.33 + rnd() * 0.28, long = 0.05 + rnd() * 0.16;
    ctx.globalAlpha = 0.1 + rnd() * 0.16; ctx.lineWidth = 0.6 + rnd() * 1.6;
    ctx.strokeStyle = rnd() < 0.6 ? '#7fd0d8' : '#17567c';
    ctx.beginPath();
    for (let j = 0; j <= 6; j++) { const b = a + (long * j) / 6, q = r + Math.sin(j * 1.1 + i) * 0.006; ctx.lineTo(...at(Math.cos(b) * q, Math.sin(b) * q)); }
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  return k;
}

export function paintCreek(ctx, rnd, slab, v) {
  const at = place(slab), k = 128 / slab, line = creekLine[v % 4], pool = creekPool[v % 4];
  // the gold country floor: raked gravel, each stone with a lit top
  for (let i = 0; i < 1500; i++) {
    const px = rnd() * 256, py = rnd() * 256, r = 0.6 + rnd() ** 3 * 3.4, a = rnd() * 3;
    ctx.globalAlpha = 0.45; ctx.fillStyle = '#5f452a';
    ctx.beginPath(); ctx.ellipse(px + 0.4, py + 0.6, r * 1.1, r * 0.85, a, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.fillStyle = ['#b0905f', '#8d7250', '#c7a974', '#9d8462', '#a37d47'][(rnd() * 5) | 0];
    ctx.beginPath(); ctx.ellipse(px, py, r, r * 0.75, a, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 90; i++) {
    const px = rnd() * 256, py = rnd() * 256;
    ctx.globalAlpha = 0.65; ctx.strokeStyle = i % 2 ? '#8a9a48' : '#a8a452'; ctx.lineWidth = 0.7;
    for (let j = 0; j < 7; j++) { const a = rnd() * 6.28; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * 3.6, py + Math.sin(a) * 3.6); ctx.stroke(); }
  }
  // wet gravel either side, then the bed
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [grow, col, alpha] of [[0.055, '#6f5230', 0.35], [0.034, '#6a4d2c', 0.6], [0.016, '#d3bb83', 1], [0.004, '#8b7347', 1], [0, '#3f9cc0', 1]]) {
    ctx.globalAlpha = alpha; ctx.strokeStyle = ctx.fillStyle = col;
    if (line) { ctx.lineWidth = (CREEK + grow) * 2 * k; ctx.beginPath(); for (const p of line) ctx.lineTo(...at(p.x, p.z)); ctx.stroke(); }
    if (pool) { ctx.beginPath(); ctx.arc(...at(pool.x, pool.z), (pool.r + grow) * k, 0, Math.PI * 2); ctx.fill(); }
  }
  if (pool) for (const [q, col] of [[0.75, '#338bb0'], [0.5, '#2a7a9f']]) { ctx.globalAlpha = 0.8; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(...at(pool.x, pool.z), pool.r * q * k, 0, Math.PI * 2); ctx.fill(); }
  // colour in the gravel: gold dust, thickest at the water's edge
  for (let i = 0, n = 0; i < 6000 && n < 230; i++) {
    const x = (rnd() - 0.5) * 1.6, z = (rnd() - 0.5) * 1.6, d = offcreek(x, z, v);
    if (d < 0.002 || rnd() > Math.exp(-d / 0.03)) continue;
    n++;
    const [px, py] = at(x, z), r = 0.45 + rnd() * 0.9;
    ctx.globalAlpha = 0.95; ctx.fillStyle = rnd() < 0.6 ? '#ffc928' : '#fff0a0';
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
