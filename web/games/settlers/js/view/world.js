// Settlers — the 3D stage: renderer, lights, the sea, and the frame loop.
// Board coordinates (board.js: x right, y toward the bottom edge) map to world
// x and z; world y is up. The tablet lies flat, so "up" in the world points at the
// ceiling and the bottom edge of the screen (edge 0) is +z.
import * as THREE from '../vendor/three.module.min.js';

export const SEA_Y = -0.12;

export function toWorld(x, y, h = 0) {
  return new THREE.Vector3(x, h, y);
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1d5f80');
  scene.fog = new THREE.Fog('#1d5f80', 14, 30);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 16, 0.001);
  camera.lookAt(0, 0, 0);

  // a warm sun from the top-left, soft sky light, and shadows on the island
  scene.add(new THREE.HemisphereLight('#cfe8ff', '#3b5a3a', 0.9));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
  sun.position.set(-6, 12, -4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  // the sea: a big plane with gentle moving waves
  const seaGeo = new THREE.PlaneGeometry(60, 60, 96, 96);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMat = new THREE.MeshStandardMaterial({ color: '#2a86a8', roughness: 0.6, metalness: 0.05, flatShading: true });
  const sea = new THREE.Mesh(seaGeo, seaMat);
  sea.position.y = SEA_Y;
  sea.receiveShadow = true;
  scene.add(sea);
  const seaPos = seaGeo.attributes.position;
  const seaBase = Float32Array.from(seaPos.array);

  function waves(t) {
    const a = seaPos.array;
    for (let i = 0; i < a.length; i += 3) {
      const x = seaBase[i], z = seaBase[i + 2];
      a[i + 1] = 0.045 * Math.sin(x * 0.9 + t * 0.8) + 0.035 * Math.cos(z * 1.1 + t * 0.6) + 0.02 * Math.sin((x + z) * 2.1 + t * 1.7);
    }
    seaPos.needsUpdate = true;
  }

  const frames = [];
  let last = performance.now(), elapsed = 0;
  function onFrame(fn) { frames.push(fn); return () => { const i = frames.indexOf(fn); if (i >= 0) frames.splice(i, 1); }; }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  function loop() {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    elapsed += dt;
    const t = elapsed;
    waves(t);
    for (const fn of frames) fn(t, dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return { THREE, scene, camera, renderer, sun, sea, onFrame, resize, canvas };
}
