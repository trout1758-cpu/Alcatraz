// Settlers — scenery modelled in Blender (tools/settlers/scenery), planted by the hundred.
// Each model is one painted mesh; every copy on a tile is drawn in one go, and the graphics
// chip bends the trees in the breeze, so a whole wood costs less to draw than a few
// separate trees would.
import * as THREE from '../vendor/three.module.min.js';
import forest from './models/forest.js';
import mountains from './models/mountains.js';
import hills from './models/hills.js';

const MODELS = { ...forest, ...mountains, ...hills };

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;

function unpack(m) {
  const g = new THREE.BufferGeometry();
  const p = Float32Array.from(new Int16Array(bytes(m.position)), (v) => (v / 32767) * m.size);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(bytes(m.normal)), (v) => v / 127), 3));
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(bytes(m.color)), (v) => (v / 255) ** 2), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.index)), 1));
  return g;
}

const geos = {};
const geo = (name) => geos[name] || (geos[name] = unpack(MODELS[name]));

// the breeze: each tree leans from its foot, in its own time (from where it stands)
export const breeze = { value: 0 };
function bend(material) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uBreeze = breeze;
    sh.vertexShader = 'uniform float uBreeze;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float lean = sin(uBreeze * 1.3 + instanceMatrix[3].x * 9.0 + instanceMatrix[3].z * 7.0 + modelMatrix[3].x * 3.0);
        transformed.x += transformed.y * lean * 0.05;
        transformed.z += transformed.y * lean * 0.02;
      #endif`);
  };
  return material;
}
const PAINTED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const LEAFY = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
const FROND = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
const LEAFY_SHADOW = bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
const LOOK = {
  fern: { m: FROND, flat: true }, dryBush: { m: FROND, flat: true },
};
// everything that doesn't bend in the wind
for (const n of ['log', 'mushrooms', ...Object.keys(mountains), ...Object.keys(hills)]) LOOK[n] = LOOK[n] || { m: PAINTED };

// a stand-in for one copy: scenery() places it and rivers may move it, then plant() draws it
export function sprout(name, tint) {
  const o = new THREE.Object3D();
  o.userData.model = name;
  o.userData.tint = tint;
  return o;
}

// swaps a tile's stand-ins for the real thing, one instanced mesh per model (handed back,
// to dispose of with the island)
export function plant(group) {
  const by = new Map(), made = [];
  for (const o of group.children.slice()) {
    const name = o.userData.model;
    if (!name) continue;
    if (!by.has(name)) by.set(name, []);
    by.get(name).push(o);
    group.remove(o);
  }
  const white = new THREE.Color('#ffffff');
  for (const [name, list] of by) {
    const look = LOOK[name] || { m: LEAFY };
    const im = new THREE.InstancedMesh(geo(name), look.m, list.length);
    list.forEach((o, i) => {
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, o.userData.tint || white);
    });
    im.castShadow = !look.flat;
    im.receiveShadow = true;
    if (look.m === LEAFY) im.customDepthMaterial = LEAFY_SHADOW;
    group.add(im);
    made.push(im);
  }
  return made;
}
