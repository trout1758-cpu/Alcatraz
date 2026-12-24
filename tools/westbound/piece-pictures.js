// Westbound — makes the pictures of the 3D pieces on the phone's tiles
// (web/games/westbound/pad/pieces/<color>-<piece>.png), one of each piece in every player's
// color: the shared screen's own models and materials, on their own on a clear background.
// Run it again after changing a piece's model, its texture or the player colors:
//   node tools/westbound/piece-pictures.js [only these pieces]    (needs Playwright)
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const GAME = path.join(__dirname, '../../web/games/westbound');
const OUT = path.join(GAME, 'pad/pieces');
const W = 420, H = 336;
const only = process.argv.slice(2);

// turn: how far round the piece is turned (degrees), down: how steeply the camera looks down
const SHOTS = {
  rail: { turn: 58, down: 30 },
  city: { turn: -28, down: 22 },
  train: { turn: 118, down: 20 },
  settler: { turn: 122, down: 18 },
};

const PAGE = `<!DOCTYPE html><style>body{margin:0;background:none}</style><canvas id="c" width="${W}" height="${H}"></canvas>
<script type="module">
import * as THREE from '/js/vendor/three.module.min.js';
import { shape } from '/js/view/shapes.js';
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; // as on the shared screen
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
// the shared screen's sky and sun, but with the sun over the photographer's left shoulder
scene.add(new THREE.HemisphereLight('#e4f1ff', '#7d7466', 1.7));
const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
sun.position.set(-3, 5, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -0.8, right: 0.8, top: 0.8, bottom: -0.8, near: 1, far: 12 });
sun.shadow.normalBias = 0.012;
sun.shadow.bias = -0.001;
sun.shadow.radius = 5;
scene.add(sun);
// nothing under the piece but its own shadow
const ground = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.3 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const camera = new THREE.PerspectiveCamera(24, ${W} / ${H}, 0.1, 20);
window.shoot = (id, s, color) => {
  const o = shape(id, color, false, true);
  o.rotation.y = s.turn * Math.PI / 180;
  scene.add(o);
  o.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(o, true);
  ground.position.y = box.min.y;
  const mid = box.getCenter(new THREE.Vector3());
  const d = s.down * Math.PI / 180;
  // stand back until every corner of the piece is in the picture, with a little room for the shadow
  const pts = [];
  o.traverse((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); });
  const at = mid.clone();
  let far = 1;
  for (let k = 0; k < 12; k++) {
    camera.position.set(at.x, at.y + Math.sin(d) * far, at.z + Math.cos(d) * far);
    camera.lookAt(at);
    camera.updateMatrixWorld(true);
    const q = pts.map((p) => p.clone().project(camera));
    const xs = q.map((p) => p.x), ys = q.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const h = far * Math.tan(12 * Math.PI / 180);
    at.x += (x0 + x1) / 2 * h * camera.aspect;
    at.y += (y0 + y1) / 2 * h;
    far *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / 0.88;
  }
  renderer.render(scene, camera);
  scene.remove(o);
  return renderer.domElement.toDataURL('image/png');
};
window.ready = true;
</script>`;

(async () => {
  const { COLORS } = require(path.join(GAME, 'js/seats.js'));
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
  await page.route('http://pieces.local/**', (r) => {
    const p = new URL(r.request().url()).pathname;
    if (p === '/') return r.fulfill({ contentType: 'text/html', body: PAGE });
    const f = path.join(GAME, p);
    return fs.existsSync(f) ? r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.goto('http://pieces.local/');
  await page.waitForFunction('window.ready');
  for (const [id, s] of Object.entries(SHOTS)) {
    if (only.length && !only.includes(id)) continue;
    for (const color of COLORS) {
      const url = await page.evaluate(([i, x, c]) => window.shoot(i, x, c), [id, s, color]);
      fs.writeFileSync(path.join(OUT, `${color.slice(1)}-${id}.png`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }
  await browser.close();
})();
