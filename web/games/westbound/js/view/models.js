// Westbound — scenery modelled in Blender (tools/settlers/scenery), planted by the hundred.
// Each model is one painted mesh; every copy on a tile is drawn in one go, and the graphics
// chip bends the trees in the breeze, so a whole wood costs less to draw than a few
// separate trees would.
import * as THREE from '../vendor/three.module.min.js';
import forest from './models/forest.js';
import mountains from './models/mountains.js';
import hills from './models/hills.js';
import fields from './models/fields.js';
import pasture from './models/pasture.js';
import desert from './models/desert.js';
import { mergeColored } from './made.js';

const MODELS = { ...forest, ...mountains, ...hills, ...fields, ...pasture, ...desert };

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

// what the other game has no model for, put together from simple shapes (made.js):
// [shape, color, x, y, z, stretch x, y, z, turned about x, y, z]
const MADE = {
  // a Hereford: red-brown, with a white face and socks. It looks along +z.
  cow: [
    ['ball', '#8c4526', 0, 0.074, -0.004, 0.04, 0.041, 0.077], ['ball', '#8c4526', 0, 0.079, 0.046, 0.034, 0.036, 0.036], ['ball', '#9a4f2d', 0, 0.079, -0.056, 0.037, 0.036, 0.034],
    ['ball', '#f1e6d4', 0, 0.056, 0.012, 0.03, 0.026, 0.062],
    ...[[-0.022, 0.046], [0.022, 0.046], [-0.022, -0.056], [0.022, -0.056]].flatMap(([x, z]) => [['post', '#7c3b20', x, 0.034, z, 0.0105, 0.04, 0.0105], ['post', '#f1e6d4', x, 0.012, z, 0.009, 0.024, 0.009]]),
    ['post', '#7c3b20', 0, 0.066, -0.092, 0.004, 0.056, 0.004, 0.12], ['ball', '#f1e6d4', 0, 0.036, -0.096, 0.008, 0.013, 0.008],
  ],
  cowHead: [
    ['ball', '#8c4526', 0, 0, 0.006, 0.021, 0.024, 0.03], ['ball', '#f6eee0', 0, 0.002, 0.034, 0.018, 0.019, 0.028], ['ball', '#d9a28c', 0, -0.006, 0.058, 0.0135, 0.0115, 0.009],
    ['ball', '#8c4526', -0.028, 0.01, 0.012, 0.014, 0.006, 0.008], ['ball', '#8c4526', 0.028, 0.01, 0.012, 0.014, 0.006, 0.008],
    ['cone', '#e9dcc0', -0.019, 0.026, 0.014, 0.0042, 0.02, 0.0042, 0, 0, 0.7], ['cone', '#e9dcc0', 0.019, 0.026, 0.014, 0.0042, 0.02, 0.0042, 0, 0, -0.7],
    ['ball', '#1d1512', -0.0155, 0.008, 0.036, 0.003, 0.0034, 0.0034], ['ball', '#1d1512', 0.0155, 0.008, 0.036, 0.003, 0.0034, 0.0034],
  ],
  // a heap of coal
  coalPile: [
    ['ball', '#24211f', 0, 0, 0, 0.068, 0.046, 0.06],
    ...Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, d = 0.066 * Math.sqrt((i + 0.5) / 26), h = 0.046 * Math.sqrt(Math.max(0, 1 - (d / 0.07) ** 2)); return ['lump', ['#2b2826', '#3b3835', '#1a1817', '#4a4744'][i % 4], Math.cos(a) * d, h, Math.sin(a) * d * 0.9, 0.013, 0.011, 0.013, i, i * 2, 0]; }),
  ],
};
const geos = {};
const geo = (name) => { if (!MADE[name] && !MODELS[name]) throw new Error(`No model ${name}`); return geos[name] || (geos[name] = MADE[name] ? mergeColored(MADE[name]) : unpack(MODELS[name])); };

// the breeze: each tree leans from its foot, in its own time (from where it stands). A wheat
// field bows further, in waves that roll across it.
export const breeze = { value: 0 };
// Every tile keeps its own time: `own` is a number from 0 to 1 drawn from where it lies.
const TREE = 'sin(uBreeze * (1.15 + own * 0.35) + root.x * 9.0 + root.z * 7.0 + own * 40.0) * 0.05 * (0.65 + 0.35 * sin(uBreeze * 0.27 + own * 17.0))';
const WAVE = '(sin(uBreeze * (1.45 + own * 0.5) - root.x * 5.0 - root.z * 3.0 + own * 40.0) * 0.13 + sin(uBreeze * 3.1 + root.x * 31.0 + root.z * 23.0) * 0.05) * (0.6 + 0.4 * sin(uBreeze * 0.31 + own * 17.0))';
function bend(material, lean = TREE) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uBreeze = breeze;
    sh.vertexShader = 'uniform float uBreeze;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 root = instanceMatrix[3].xyz;
        float own = fract(sin(dot(modelMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
        float lean = ${lean};
        // the lean is the same way for every copy, whichever way it or its tile is turned
        vec2 wind = vec2(1.0, 0.4) * lean * transformed.y;
        vec2 to = vec2(dot(wind, normalize(modelMatrix[0].xz)), dot(wind, normalize(modelMatrix[2].xz)));
        transformed.x += dot(to, normalize(instanceMatrix[0].xz));
        transformed.z += dot(to, normalize(instanceMatrix[2].xz));
      #endif`);
  };
  return material;
}
const PAINTED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const LEAFY = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
const FROND = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
// wheat and grass: both sides of a blade catch the light alike
function blades(lean, key) {
  const m = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), lean);
  const bow = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    bow(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  m.customProgramCacheKey = () => key;
  return m;
}
const WHEAT = blades(WAVE, 'wheat'), GRASS = blades(TREE, 'grass');
const LEAFY_SHADOW = bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
const LOOK = {
  fern: { m: FROND, flat: true }, dryBush: { m: FROND, flat: true },
  grassTuft: { m: GRASS, flat: true }, daisies: { m: GRASS, flat: true }, desertGrass: { m: GRASS, flat: true },
  wheat: { m: WHEAT, flat: true }, stubble: { m: WHEAT, flat: true },
};
// everything that doesn't bend in the wind
for (const n of ['log', 'mushrooms', ...Object.keys(mountains), ...Object.keys(hills), ...Object.keys(fields), ...Object.keys(pasture), ...Object.keys(desert), ...Object.keys(MADE)]) LOOK[n] = LOOK[n] || { m: PAINTED };

// a stand-in for one copy: scenery() places it and rivers may move it, then plant() draws it
export function sprout(name, tint) {
  const o = new THREE.Object3D();
  o.userData.model = name;
  o.userData.tint = tint;
  return o;
}

// one copy of a model on its own, for something that moves (a windmill's sails)
export function single(name) {
  const o = new THREE.Mesh(geo(name), PAINTED);
  o.castShadow = o.receiveShadow = true;
  return o;
}

// Gathers the stand-ins of many tiles and draws them together: one instanced mesh for each model
// in each stretch of the map, so what is off the screen isn't drawn. collect() takes them off a
// tile (whose group is already in place), grow() makes the meshes (to dispose of with the map).
export function garden(wide = 4.4) {
  const by = new Map();
  function collect(group) {
    group.updateWorldMatrix(true, false);
    for (const o of group.children.slice()) {
      const name = o.userData.model;
      if (!name) continue;
      o.updateMatrix();
      const m = group.matrixWorld.clone().multiply(o.matrix), key = `${name} ${Math.floor(m.elements[12] / wide)}`;
      if (!by.has(key)) by.set(key, []);
      by.get(key).push({ m, tint: o.userData.tint });
      group.remove(o);
    }
  }
  function grow(root) {
    const white = new THREE.Color('#ffffff'), made = [];
    for (const [key, list] of by) {
      const name = key.split(' ')[0], look = LOOK[name] || { m: LEAFY };
      const im = new THREE.InstancedMesh(geo(name), look.m, list.length);
      list.forEach((o, i) => { im.setMatrixAt(i, o.m); im.setColorAt(i, o.tint || white); });
      im.castShadow = !look.flat;
      im.receiveShadow = true;
      if (look.m === LEAFY) im.customDepthMaterial = LEAFY_SHADOW;
      root.add(im);
      made.push(im);
    }
    by.clear();
    return made;
  }
  return { collect, grow };
}

// Some scenery is the land itself: how far the ground swells to meet each model's foot, and
// the circles it swells round ([x, z, radius], as the model stands before it is turned)
const LAND = {
  peakTall: { rise: 0.055, round: [[0, 0, 0.19], [0.12, -0.03, 0.12], [-0.12, 0.02, 0.11]] },
  peakTwin: { rise: 0.05, round: [[-0.06, 0, 0.16], [0.09, -0.02, 0.14]] },
  peakHorn: { rise: 0.055, round: [[0.02, 0, 0.17], [-0.13, -0.02, 0.11], [0.13, 0.04, 0.1]] },
  peakRidge: { rise: 0.05, round: [[-0.16, 0, 0.12], [-0.02, -0.02, 0.14], [0.11, 0, 0.13], [0.2, 0.03, 0.1]] },
  foothill: { rise: 0.036, round: [[0, 0, 0.12], [0.08, -0.03, 0.08]] },
  crag: { rise: 0.026, round: [[0, 0, 0.07], [0.06, -0.02, 0.055], [-0.055, -0.02, 0.05]] },
  cragLow: { rise: 0.018, round: [[0, 0, 0.055], [0.05, 0, 0.045], [-0.045, -0.015, 0.04]] },
  mine: { rise: 0.012, round: [[0, -0.06, 0.09]] },
  hillBig: { rise: 0.05, round: [[0, 0, 0.18], [0.14, -0.03, 0.13], [-0.13, 0.02, 0.12]] },
  hillMesa: { rise: 0.05, round: [[-0.05, 0, 0.16], [0.06, 0, 0.16], [0.17, 0.03, 0.1], [-0.17, 0, 0.1]] },
  hillTwin: { rise: 0.045, round: [[-0.07, 0, 0.155], [0.1, -0.02, 0.13]] },
  // nothing but the swell itself: a grassy knoll
  knoll: { rise: 0.085, round: [[0, 0, 0.03]] },
  // sand drifted up round the red rocks
  arch: { rise: 0.03, round: [[0.12, 0, 0.06], [-0.12, 0, 0.06]] },
  butte: { rise: 0.045, round: [[0, 0, 0.12]] },
  spire: { rise: 0.03, round: [[0, 0, 0.06]] },
  hillLow: { rise: 0.026, round: [[0, 0, 0.12], [0.09, -0.02, 0.08]] },
};
const MADE_OF_ROCK = new Set(['mine']);
const soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Settles a tile's hills and crags into its ground, before collect(). The ground swells up to
// meet them, they become one mesh draped over it and cut off cleanly at the token and the
// slab's sides, and whatever stands on the swell is lifted with it.
// group.userData.field(x, z), if there is one, is the lie of the land they stand on (dunes).
// level(x, z): 0 where a piece will stand, so that a bare knoll leaves it flat ground, up to 1.
// group.userData.rise(x, z) then tells how far the ground is lifted there.
// slab: the slab's corner radius. token: the token's radius. dry(x, z): distance to the
// nearest river. Returns the meshes made (added to the group), or none on a flat tile.
export function settle(group, top, material, { slab, token, dry, level = () => 1 }) {
  const { field, tone = [1, 1, 1] } = group.userData; // tone: the hills' own colors, times this
  const land = group.children.filter((o) => LAND[o.userData.model]);
  if (!land.length && !field) return [];
  const side = slab * Math.cos(Math.PI / 6);
  const normals = [0, 1, 2, 3, 4, 5].map((k) => [Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)]);
  const swells = [];
  for (const o of land) {
    const { rise, round } = LAND[o.userData.model], k = o.scale.x, c = Math.cos(o.rotation.y) * k, s = Math.sin(o.rotation.y) * k;
    for (const [x, z, r] of round) swells.push([o.position.x + x * c + z * s, o.position.z - x * s + z * c, r * k, rise * k, !MODELS[o.userData.model]]);
  }
  const height = (x, z) => {
    let h = field ? field(x, z) : 0;
    for (const [sx, sz, r, rise, bare] of swells) {
      const out = Math.max(0, Math.hypot(x - sx, z - sz) - r) / 0.12;
      if (out >= 3) continue;
      const up = rise * Math.exp(-out * out * 0.9) * (bare ? level(x, z) : 1);
      h = Math.max(h, up) + Math.min(h, up) * 0.2;
    }
    if (!h) return 0;
    const edge = side - Math.max(...normals.map(([a, b]) => x * a + z * b));
    return h * soft(0, 0.09, edge) * soft(token, token + 0.09, Math.hypot(x, z)) * soft(0.09, 0.2, dry(x, z));
  };

  // the hills, in one piece
  const solid = land.filter((o) => MODELS[o.userData.model]);
  const geosIn = solid.map((o) => geo(o.userData.model));
  const total = geosIn.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), idx = [];
  const p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let at = 0;
  land.forEach((o) => group.remove(o));
  solid.forEach((o, i) => {
    const g = geosIn[i], { position, normal, color } = g.attributes;
    const sink = o.userData.model === 'mine' ? 0.003 : -0.005; // a hill's thin edge goes just under the ground, the mine's rails don't
    o.updateMatrix();
    for (const k of g.index.array) idx.push(k + at);
    for (let k = 0; k < position.count; k++, at++) {
      p.fromBufferAttribute(position, k).applyMatrix4(o.matrix);
      for (const [a, b] of normals) { const over = p.x * a + p.z * b - (side - 0.004); if (over > 0) { p.x -= a * over; p.z -= b * over; } }
      const d = Math.hypot(p.x, p.z), least = token + 0.004;
      if (d < least) { p.x *= least / d; p.z *= least / d; }
      p.y += height(p.x, p.z) + sink; // draped over the swell
      p.toArray(pos, at * 3);
      p.fromBufferAttribute(normal, k).applyAxisAngle(up, o.rotation.y).toArray(nor, at * 3);
      { const own = MADE_OF_ROCK.has(o.userData.model) ? [1, 1, 1] : tone; col.set([color.getX(k) * own[0], color.getY(k) * own[1], color.getZ(k) * own[2]], at * 3); }
    }
  });
  const hills = new THREE.BufferGeometry();
  hills.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  hills.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  hills.setAttribute('color', new THREE.BufferAttribute(col, 3));
  hills.setIndex(idx);

  // the ground: a fine skin over the slab's top, painted with the same picture in the same place
  const N = field ? 56 : 24, gp = [], uv = [], gi = [];
  for (let k = 0; k < 6; k++) {
    const corner = (j) => [Math.sin(j * Math.PI / 3) * slab, Math.cos(j * Math.PI / 3) * slab];
    const [ax, az] = corner(k), [bx, bz] = corner(k + 1), first = gp.length / 3;
    for (let i = 0; i <= N; i++) {
      for (let j = 0; j <= i; j++) {
        const x = (ax * (i - j) + bx * j) / N, z = (az * (i - j) + bz * j) / N;
        gp.push(x, top + 0.002 + height(x, z), z);
        uv.push(z / slab / 2 + 0.5, x / slab / 2 + 0.5);
        if (i === N) continue;
        const a = first + (i * (i + 1)) / 2 + j, b = a + i + 1;
        gi.push(a, b, b + 1);
        if (j < i) gi.push(a, b + 1, a + 1);
      }
    }
  }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
  ground.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  ground.setIndex(gi);
  ground.computeVertexNormals();

  for (const o of group.children) o.position.y += height(o.position.x, o.position.z);
  group.userData.rise = height;
  const made = [new THREE.Mesh(ground, material)];
  if (solid.length) { made.unshift(new THREE.Mesh(hills, PAINTED)); made[0].castShadow = true; }
  for (const m of made) { m.receiveShadow = true; group.add(m); }
  return made;
}
