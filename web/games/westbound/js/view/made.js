// Westbound — small models put together from simple shapes and colors, joined into one mesh so a
// whole cow, or a locomotive's worth of brass, costs a single draw.
import * as THREE from '../vendor/three.module.min.js';

const SHAPES = {
  ball: new THREE.SphereGeometry(1, 14, 10),
  lump: new THREE.IcosahedronGeometry(1, 0),
  post: new THREE.CylinderGeometry(1, 1, 1, 10),
  drum: new THREE.CylinderGeometry(1, 1, 1, 20),
  cone: new THREE.ConeGeometry(1, 1, 12),
  box: new THREE.BoxGeometry(1, 1, 1),
};

// parts: [shape, color, x, y, z, stretch x, y, z, turned about x, y, z]
export function mergeColored(parts) {
  const pos = [], nor = [], col = [], c = new THREE.Color(), m = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const [shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0] of parts) {
    const g = SHAPES[shape].index ? SHAPES[shape].toNonIndexed() : SHAPES[shape];
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    n3.getNormalMatrix(m);
    c.set(color);
    for (let i = 0; i < g.attributes.position.count; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m).toArray(pos, pos.length);
      v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(n3).normalize().toArray(nor, nor.length);
      col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
