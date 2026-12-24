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
  const sky = new THREE.HemisphereLight('#cfe8ff', '#3b5a3a', 0.9);
  scene.add(sky);
  const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
  sun.position.set(-6, 12, -4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  // the sea: a big plane whose waves are moved on the graphics chip (cheap on the tablet)
  const seaGeo = new THREE.PlaneGeometry(60, 60, 120, 120);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMat = new THREE.MeshStandardMaterial({ color: '#2a86a8', roughness: 0.55, metalness: 0.05, flatShading: true });
  const time = { value: 0 };
  seaMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float x = position.x, z = position.z;
      transformed.y += 0.045 * sin(x * 0.9 + uTime * 0.8) + 0.035 * cos(z * 1.1 + uTime * 0.6) + 0.02 * sin((x + z) * 2.1 + uTime * 1.7);`);
  };
  const sea = new THREE.Mesh(seaGeo, seaMat);
  sea.position.y = SEA_Y;
  sea.receiveShadow = true;
  scene.add(sea);

  // the frame loop. Something moving (the camera, dice, a build) asks for full speed with
  // wake(); otherwise the gentle ambient motion runs at half rate to keep the tablet cool.
  const frames = [];
  let last = performance.now(), elapsed = 0, awakeUntil = 0, tick = 0;
  function onFrame(fn) { frames.push(fn); return () => { const i = frames.indexOf(fn); if (i >= 0) frames.splice(i, 1); }; }
  function wake(seconds = 1) { awakeUntil = Math.max(awakeUntil, performance.now() + seconds * 1000); }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    wake(0.5);
  }
  window.addEventListener('resize', resize);
  resize();
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  function loop() {
    requestAnimationFrame(loop);
    const now = performance.now();
    const awake = now < awakeUntil;
    tick++;
    if (!awake && tick % 2) return; // idle: every other frame
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    elapsed += dt;
    const t = elapsed;
    time.value = t;
    for (const fn of frames) fn(t, dt);
    // shadows follow moving things, but don't need redrawing every frame
    if (awake || tick % 6 === 0) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(loop);

  // the light the hour and the weather give (skies.js) and plain daylight; mood.js puts it on
  // the scene. dim: how bright things that draw their own color should be in it
  const read = () => ({ sun: sun.color.clone(), sunI: sun.intensity, sky: sky.color.clone(), skyI: sky.intensity, ground: sky.groundColor.clone(), haze: scene.fog.color.clone() });
  const daylight = read(), ambient = read(), dim = new THREE.Color('#ffffff');

  // a bigger island: the haze starts further out and the sun's shadows cover it all
  let scale = 1;
  function setScale(k) {
    scale = k;
    scene.fog.near = 14 * k;
    scene.fog.far = 30 * k;
    const r = 7 * Math.max(1, k);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r });
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    wake(0.2);
  }

  return { THREE, scene, camera, renderer, sun, sky, sea, onFrame, wake, resize, setScale, canvas, daylight, ambient, dim, get scale() { return scale; }, get time() { return elapsed; } };
}
