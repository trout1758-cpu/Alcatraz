// Settlers — life around the island: surf lapping the shore and gulls wheeling overhead.
import * as THREE from '../vendor/three.module.min.js';
import { SEA_Y, toWorld } from './world.js';

export function createSealife(world) {
  const root = new THREE.Group();
  world.scene.add(root);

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
  function setIsland(board) {
    const size = board && board.size ? board.size : 'base';
    const g = window.BOARD.graph(size);
    const land = (h) => (board && board.terrain ? window.BOARD.isLand(board.terrain[h]) : true);
    // every land tile at the water's edge: missing a neighbour, or next to sea or fog
    const coastHexes = g.hexes.filter((h) => land(h.id) && (h.neighbors.length < 6 || h.neighbors.some((n) => !land(n)))).map((h) => h.id);
    const key = size + coastHexes.join(',');
    if (key === foamKey) return;
    foamKey = key;
    if (foam) root.remove(foam);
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
  setIsland(null);

  // gulls: a few white birds circling, wings flapping
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.04, 0, 0, 0.05, 0.22, 0.02, 0], 3));
  wingGeo.computeVertexNormals();
  const gullMat = new THREE.MeshStandardMaterial({ color: '#f7f7f2', side: THREE.DoubleSide, roughness: 0.8 });
  const bodyGeo = new THREE.CapsuleGeometry(0.025, 0.1, 3, 6);
  bodyGeo.rotateX(Math.PI / 2);
  const gulls = [];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(bodyGeo, gullMat));
    const l = new THREE.Mesh(wingGeo, gullMat), r = new THREE.Mesh(wingGeo, gullMat);
    r.scale.x = -1;
    b.add(l, r);
    b.children.forEach((c) => { c.castShadow = true; });
    root.add(b);
    gulls.push({ b, l, r, cx: (i - 1) * 2.5, cz: i === 1 ? -3.5 : 2.5, rad: 2.2 + i * 0.8, h: 2.4 + i * 0.5, speed: 0.22 + i * 0.05, phase: i * 2.1 });
  }

  world.onFrame((t) => {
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
