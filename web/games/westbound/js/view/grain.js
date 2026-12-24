// Westbound — what the pieces are made of: painted wood. The grain shows through the paint as
// slightly darker streaks and fine grooves that catch the sun, and the paint is a little
// uneven, so a piece looks turned and sanded rather than drawn. The two textures are made
// once, on the spot, and shared by every piece.
import * as THREE from '../vendor/three.module.min.js';

const N = 256;
let maps = null;
function make() {
  let s = 71;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  // smooth noise that repeats every `cu` by `cv` cells, so the texture tiles
  const noise = (cu, cv) => {
    const g = Array.from({ length: cu * cv }, rnd);
    const ease = (t) => t * t * (3 - 2 * t);
    return (u, v) => {
      const x = (((u % 1) + 1) % 1) * cu, y = (((v % 1) + 1) % 1) * cv, x0 = Math.floor(x), y0 = Math.floor(y), a = ease(x - x0), b = ease(y - y0);
      const at = (i, j) => g[((j % cv) * cu) + (i % cu)];
      return (at(x0, y0) * (1 - a) + at(x0 + 1, y0) * a) * (1 - b) + (at(x0, y0 + 1) * (1 - a) + at(x0 + 1, y0 + 1) * a) * b;
    };
  };
  const bend = noise(3, 4), rings = noise(2, 22), fibre = noise(7, 110), paint = noise(6, 6);
  const tint = new ImageData(N, N), bump = new ImageData(N, N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const u = i / N, v = j / N, w = v + (bend(u, v) - 0.5) * 0.09;
      const ring = Math.pow(rings(u, w), 2.2), fine = fibre(u, w);
      const groove = Math.max(0, fine - 0.62) / 0.38; // the open pores of the wood
      const c = 255 * (1 - 0.17 * ring - 0.14 * groove - 0.07 * paint(u, v));
      const h = 255 * (0.85 - 0.3 * ring - 0.5 * groove);
      const k = (j * N + i) * 4;
      tint.data.set([c, c, c, 255], k);
      bump.data.set([h, h, h, 255], k);
    }
  }
  const tex = (img, color) => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    c.getContext('2d').putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: tex(tint, true), bumpMap: tex(bump, false) };
}

// painted wood in a color. o: anything else for the material
export function woodMaterial(color, o = {}) {
  maps = maps || make();
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.52, metalness: 0, bumpScale: 1 }, maps, o));
}

// lays the grain along a shape's longest side (or `along`: 0 x, 1 y, 2 z), the same size on
// every shape: each face takes its place in the texture from its corners' positions
const SIZE = 0.5; // how much of the board one repeat covers
export function grained(geo, along) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeBoundingBox();
  const size = g.boundingBox.getSize(new THREE.Vector3()).toArray();
  const long = along === undefined ? size.indexOf(Math.max(...size)) : along;
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a)).toArray().map(Math.abs);
    const flat = n.indexOf(Math.max(...n)); // the way the face looks
    const rest = [0, 1, 2].filter((k) => k !== flat);
    const u = rest.includes(long) ? long : rest[0], v = rest.find((k) => k !== u);
    [a, b, c].forEach((q, k) => {
      const at = q.toArray();
      uv[(i + k) * 2] = at[u] / SIZE + flat * 0.37;
      uv[(i + k) * 2 + 1] = at[v] / SIZE + flat * 0.21;
    });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
