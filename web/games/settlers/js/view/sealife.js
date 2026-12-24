// Settlers — the sea round the island and the gulls over it. In high graphics it is the ocean
// (ocean.js) and gulls made in Blender; in low, a plain sheet, rings of foam and paper birds.
import * as THREE from '../vendor/three.module.min.js';
import { SEA_Y, toWorld } from './world.js';
import { createOcean } from './ocean.js';
import { single } from './models.js';

// ---- the gulls ------------------------------------------------------------------------------
const FEATHER = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const glow = { value: new THREE.Color() }; // light through the feathers, so the wings aren't black from below
FEATHER.onBeforeCompile = (sh) => {
  sh.uniforms.uGlow = glow;
  sh.fragmentShader = 'uniform vec3 uGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uGlow;');
};
const WRIST = 0.125; // the wing bends here
// a wing on two bones, bending smoothly round the wrist
let wingShape = null;
function wing() {
  if (!wingShape) {
    wingShape = single('gullWing').geometry;
    const at = wingShape.attributes.position, bone = new Uint16Array(at.count * 4), much = new Float32Array(at.count * 4);
    for (let i = 0; i < at.count; i++) {
      const k = THREE.MathUtils.smoothstep(at.getX(i), WRIST - 0.04, WRIST + 0.04);
      bone[i * 4 + 1] = 1;
      much[i * 4] = 1 - k; much[i * 4 + 1] = k;
    }
    wingShape.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
    wingShape.setAttribute('skinWeight', new THREE.BufferAttribute(much, 4));
  }
  const mesh = new THREE.SkinnedMesh(wingShape, FEATHER), arm = new THREE.Bone(), hand = new THREE.Bone();
  hand.position.x = WRIST;
  arm.add(hand);
  mesh.add(arm);
  mesh.bind(new THREE.Skeleton([arm, hand]));
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return { mesh, arm, hand };
}
function gull() {
  const bird = new THREE.Group(), body = single('gullBody');
  body.material = FEATHER;
  body.receiveShadow = false;
  bird.scale.setScalar(0.9);
  bird.rotation.order = 'YXZ'; // which way it heads, then climbing, then leaning into the turn
  bird.add(body);
  const wings = [1, -1].map((side) => {
    const w = wing();
    w.mesh.scale.x = side;
    w.mesh.position.set(side * 0.014, 0.01, 0);
    bird.add(w.mesh);
    return w;
  });
  return { bird, body, wings };
}
// where gull i is at time t: a wide, uneven loop that never quite repeats, out over the water
// and back across the island. k: how big the island is
export function gullPath(i, t, k = 1) {
  const s = t * (0.15 + i * 0.013) * (i % 2 ? -1 : 1) + i * 2.4;
  const cx = Math.cos(i * 2.4 + 0.6) * 2.3, cz = Math.sin(i * 2.4 + 0.6) * 2.3, r = 2.3 + (i % 3) * 0.55;
  return [
    (cx + Math.cos(s) * r + Math.sin(s * 0.37 + i) * 1.3) * k,
    2.15 + (i % 3) * 0.42 + Math.sin(s * 1.3 + i * 1.7) * 0.35,
    (cz + Math.sin(s) * r * 0.85 + Math.cos(s * 0.29 + i * 2) * 1.2) * k,
  ];
}
const FLOCK = 5;
function fly({ bird, body, wings }, i, t, k) {
  const at = gullPath(i, t, k), to = gullPath(i, t + 0.25, k), next = gullPath(i, t + 0.5, k);
  const head = Math.atan2(to[0] - at[0], to[2] - at[2]);
  let turn = Math.atan2(next[0] - to[0], next[2] - to[2]) - head;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  // a few beats, then a long glide, each gull in its own time; more beats on the way up
  const climb = (to[1] - at[1]) / Math.max(0.01, Math.hypot(to[0] - at[0], to[2] - at[2]));
  const mood = Math.sin(t * (0.62 + i * 0.05) + i * 2.1) + Math.sin(t * 0.27 + i * 4.3) * 0.5 + climb * 2.5;
  const work = THREE.MathUtils.smoothstep(mood, -0.1, 0.6), beat = t * (10.5 + i * 0.55) + i * 1.9;
  bird.position.set(at[0], at[1] - Math.sin(beat) * 0.012 * work, at[2]);
  bird.rotation.set(-climb * 0.8, head, Math.max(-0.6, Math.min(0.6, -turn * 5)));
  body.rotation.x = Math.sin(beat - 0.6) * 0.03 * work;
  // gliding, the wings make a flat M; beating, the tips trail behind the shoulders
  const sway = Math.sin(t * 1.7 + i * 3) * 0.03;
  for (const w of wings) {
    w.arm.rotation.z = 0.2 + sway + (Math.sin(beat) * 0.52 + 0.03) * work;
    w.hand.rotation.z = -0.27 - sway + (Math.sin(beat - 1.15) * 0.5 - 0.02) * work;
    w.hand.rotation.y = -0.1 * (1 - work) + Math.max(0, Math.cos(beat)) * -0.22 * work; // folded a little on the way up
  }
}

export function createSealife(world) {
  const root = new THREE.Group();
  world.scene.add(root);
  const plain = world.sea.material;
  let ocean = null, fine = false;

  const flock = new THREE.Group();
  root.add(flock);
  let birds = [];

  // surf: a band of foam around every coastal tile that swells and fades like waves
  // coming in. Only the part outside the island shows; the tiles cover the rest.
  const time = { value: 0 };
  const foamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false });
  foamMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = 'varying vec2 vUv2;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vUv2 = uv;');
    sh.fragmentShader = 'uniform float uTime;\nvarying vec2 vUv2;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float r = length(vUv2 - 0.5) * 2.0;               // 0 at the tile's middle, 1 at the band's outside
      float band = smoothstep(1.0, 0.86, r) * smoothstep(0.62, 0.74, r);
      float wave = 0.5 + 0.5 * sin(uTime * 1.3 + r * 18.0);
      diffuseColor.a *= band * (0.35 + 0.5 * wave);`);
  };
  const ring = new THREE.CircleGeometry(1.45, 6);
  ring.rotateX(-Math.PI / 2);
  ring.rotateY(Math.PI / 6);
  // the foam goes round whichever island is out (3-4 or 5-6 players, or the land found at sea)
  let foam = null, foamKey = null;
  function setIsland(board, high = false) {
    look(high);
    const size = board && board.size ? board.size : 'base';
    const g = window.BOARD.graph(size);
    const land = (h) => (board && board.terrain ? window.BOARD.isLand(board.terrain[h]) : true);
    // every land tile at the water's edge: missing a neighbour, or next to sea or fog
    const coastHexes = g.hexes.filter((h) => land(h.id) && (h.neighbors.length < 6 || h.neighbors.some((n) => !land(n)))).map((h) => h.id);
    const key = fine + size + coastHexes.join(',');
    if (key === foamKey) return;
    foamKey = key;
    if (foam) root.remove(foam);
    foam = null;
    if (fine) { ocean.setCoast(g.hexes.filter((h) => land(h.id)).map((h) => { const p = toWorld(h.x, h.y); return [p.x, p.z]; })); return; }
    foam = new THREE.Group();
    root.add(foam);
    for (const id of coastHexes) {
      const h = g.hexes[id];
      const m = new THREE.Mesh(ring, foamMat);
      m.position.copy(toWorld(h.x, h.y, SEA_Y + 0.07));
      m.renderOrder = 2;
      foam.add(m);
    }
  }

  // gulls: a few white birds circling, wings flapping
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.04, 0, 0, 0.05, 0.22, 0.02, 0], 3));
  wingGeo.computeVertexNormals();
  const gullMat = new THREE.MeshStandardMaterial({ color: '#f7f7f2', side: THREE.DoubleSide, roughness: 0.8 });
  const bodyGeo = new THREE.CapsuleGeometry(0.025, 0.1, 3, 6);
  bodyGeo.rotateX(Math.PI / 2);
  const paper = new THREE.Group();
  root.add(paper);
  const gulls = [];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(bodyGeo, gullMat));
    const l = new THREE.Mesh(wingGeo, gullMat), r = new THREE.Mesh(wingGeo, gullMat);
    r.scale.x = -1;
    b.add(l, r);
    b.children.forEach((c) => { c.castShadow = true; });
    paper.add(b);
    gulls.push({ b, l, r, cx: (i - 1) * 2.5, cz: i === 1 ? -3.5 : 2.5, rad: 2.2 + i * 0.8, h: 2.4 + i * 0.5, speed: 0.22 + i * 0.05, phase: i * 2.1 });
  }

  // high or low graphics
  function look(high) {
    fine = high;
    if (fine && !ocean) {
      ocean = createOcean(world);
      birds = Array.from({ length: FLOCK }, gull);
      for (const b of birds) flock.add(b.bird);
    }
    world.sea.material = fine ? ocean.material : plain;
    flock.visible = fine;
    paper.visible = !fine;
  }
  setIsland(null);

  world.onFrame((t) => {
    if (fine) {
      ocean.frame(t, world.rough || 0);
      glow.value.copy(world.sky.color).multiplyScalar(world.sky.intensity * 0.3);
      birds.forEach((b, i) => fly(b, i, t, world.scale));
      return;
    }
    time.value = t;
    foamMat.color.copy(world.dim);
    for (const q of gulls) {
      const a = q.phase + t * q.speed;
      q.b.position.set(q.cx + Math.cos(a) * q.rad, q.h + Math.sin(t * 0.7 + q.phase) * 0.15, q.cz + Math.sin(a) * q.rad);
      q.b.rotation.y = -a;
      q.b.rotation.z = -0.25; // banking into the turn
      // flap for a bit, then glide
      const flap = Math.sin(t * 9 + q.phase) * (Math.sin(t * 0.8 + q.phase) > 0 ? 0.6 : 0.1);
      q.l.rotation.z = flap;
      q.r.rotation.z = -flap;
    }
  });
  return { root, setIsland };
}
