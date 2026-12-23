// Settlers — the desert's dunes: how high the sand lies anywhere on the tile, and its
// painting, worked out from the same shape so light and shadow fall where the dunes are.

// Each dune is a winding crest: a long gentle slope up to it from behind, a short steep one
// down in front. turn: which way the crest runs; off: how far out it lies; from/to: where
// along it the dune fades away; back/front: how long its two slopes are.
const DUNES = [
  { turn: -0.5, off: 0.43, wave: 0.085, beat: 5.2, shift: 0.6, mid: -0.12, reach: 0.62, high: 0.115, back: 0.4, front: 0.13 },
  { turn: -0.62, off: 0.1, wave: 0.075, beat: 5.8, shift: 2.4, mid: 0.02, reach: 0.6, high: 0.105, back: 0.3, front: 0.12 },
  { turn: -0.35, off: -0.28, wave: 0.06, beat: 6.5, shift: 4.4, mid: 0.4, reach: 0.4, high: 0.085, back: 0.26, front: 0.11 },
];
// where pieces stand the sand lies level: the robber, raiders, the merchant, a caravan camp
const spots = [[0.45, 0], [-0.459, 0.173], [-0.459, -0.173], [0.06, 0.52]];
const tents = [0, 1, 2].map((i) => Math.PI / 6 + (i * Math.PI * 2) / 3 + 0.5).map((a) => [Math.cos(a) * 0.62, Math.sin(a) * 0.62]);
const soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const level = (x, z, among = spots, wide = 0.2) => among.reduce((k, [a, b]) => k * soft(wide * 0.35, wide, Math.hypot(x - a, z - b)), 1);

// the dune that lies highest here: its height, and how far in front of its crest we are
function lie(x, z) {
  let best = 0, ahead = 1;
  DUNES.forEach((d) => {
    const c = Math.cos(d.turn), s = Math.sin(d.turn), u = x * c + z * s, v = z * c - x * s;
    const f = v - d.off - Math.sin(u * d.beat + d.shift) * d.wave;
    const along = 1 - soft(0.45, 1, Math.abs(u - d.mid) / d.reach);
    const p = f < 0 ? Math.max(0, 1 + f / d.back) ** 1.7 : (1 - soft(0, 1, f / d.front)) * 0.75 + Math.max(0, 1 - f / d.front) * 0.25;
    const h = d.high * along * p;
    if (h > best) { best = h; ahead = f; }
  });
  return { h: best, ahead };
}
// (averaged a little, so a crest is rounded rather than a saw edge)
const NEAR = [[0, 0], [0.013, 0], [-0.013, 0], [0, 0.013], [0, -0.013]];
export const dune = (x, z) => (NEAR.reduce((sum, [a, b]) => sum + lie(x + a, z + b).h, 0) / 5) * level(x, z) * level(x, z, tents, 0.13);

// paints a square canvas reaching `slab` each way from the tile's middle, laid out as the
// ground's texture is (island.js, settle() in models.js)
export function paintSand(ctx, size, slab) {
  const img = ctx.createImageData(size, size), step = (2 * slab) / size;
  const tone = [[204, 98, 36], [234, 138, 48], [252, 188, 88], [255, 230, 150]];
  // the lie of the sand under every pixel first, then its slopes from the neighbours
  const at = (px, py) => [(0.5 - (py + 0.5) / size) * 2 * slab, ((px + 0.5) / size - 0.5) * 2 * slab];
  const high = new Float32Array(size * size), ahead = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const [x, z] = at(i % size, Math.floor(i / size)), here = lie(x, z);
    high[i] = here.h && here.h * level(x, z) * level(x, z, tents, 0.13);
    ahead[i] = here.ahead;
  }
  const D = Math.max(1, Math.round(0.012 / step)), get = (px, py) => high[Math.min(size - 1, Math.max(0, py)) * size + Math.min(size - 1, Math.max(0, px))];
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const [x, z] = at(px, py), h = get(px, py), before = ahead[py * size + px];
      const sx = (get(px, py - D) - get(px, py + D)) / (2 * D * step), sz = (get(px + D, py) - get(px - D, py)) / (2 * D * step);
      // light from behind and to the left, so the steep fronts lie in shade
      let t = 1.35 + sx * 0.5 + Math.max(-0.8, sz * 1.1);
      // broad brushed swirls that follow the crests, and fine wind ripples across them
      const bend = Math.sin(x * 4.1 + Math.sin(z * 5.3 + 1) * 1.1) * 0.16 + Math.sin(z * 3.1 - x * 2.3) * 0.12;
      const flow = z + x * 0.55 + bend;
      t += Math.sin(flow * 21 + Math.sin(x * 7) * 0.8) * 0.36 * (before > 0 && h > 0.01 ? 0.3 : 1);
      t += Math.sin(flow * 190 + Math.sin(x * 23 + z * 9) * 1.4) * 0.05;
      if (before < 0) t += Math.max(0, 1 + before / 0.05) * 0.8 * soft(0.012, 0.045, h); // the crest catches the sun
      t += (((px * 7919 + py * 104729 + px * py * 31) % 97) / 97 - 0.5) * 0.09;
      t = Math.min(2.999, Math.max(0, t));
      const i = Math.floor(t), g = t - i, o = (py * size + px) * 4;
      for (let c = 0; c < 3; c++) img.data[o + c] = tone[i][c] + (tone[i + 1][c] - tone[i][c]) * g;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}
