// Settlers — small helpers the island's scenery shares, new looks (island.js) and old (classic.js).
import * as THREE from '../vendor/three.module.min.js';

// the same scenery every time for the same hex
export function rand(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

const mats = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, flatShading: true }, opts)));
  return mats.get(key);
}
export function mesh(geo, m, shadow = true) {
  const o = new THREE.Mesh(geo, m);
  o.castShadow = shadow;
  o.receiveShadow = true;
  return o;
}

// how far a point is from the tile's middle, measured to its nearest side
export const inTile = (x, z) => Math.max(...[0, 60, 120, 180, 240, 300].map((d) => x * Math.cos((d * Math.PI) / 180) + z * Math.sin((d * Math.PI) / 180)));

// a point inside the hex, away from the middle (the token) and the corners
export function spot(rnd, minR = 0.4, maxR = 0.68) {
  maxR = Math.min(maxR, 0.68); minR = Math.min(minR, maxR);
  const a = rnd() * Math.PI * 2, r = minR + rnd() * (maxR - minR);
  return [Math.cos(a) * r, Math.sin(a) * r];
}
