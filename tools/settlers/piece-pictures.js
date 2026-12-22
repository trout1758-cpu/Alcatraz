// Settlers — makes the pictures of the 3D pieces on the phone's Build screen
// (web/games/settlers/pad/pieces/<color>-<piece>.jpg), one of each piece in every player's
// color, by standing the tablet's own models on a small plain island and photographing them.
// Run it again after changing a piece's model, the terrain or the player colors:
//   node tools/settlers/piece-pictures.js [only this piece]     (needs Playwright)
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const GAME = path.join(__dirname, '../../web/games/settlers');
const OUT = path.join(GAME, 'pad/pieces');
const W = 600, H = 400;
const only = process.argv[2];

// at: what the camera looks at. from: how far round (degrees, 0 = from the bottom of the board),
// down: how steeply it looks down, far: how close it stands
const SHOTS = {
  road: { edge: [0, -1], pieces: [['road', 'edge']], from: 52, down: 36, far: 1.45, lift: 0 },
  settlement: { vertex: [0, -1], pieces: [['settlement', 'vertex']], from: 28, down: 27, far: 1.25, lift: 0.1 },
  city: { vertex: [0, -1], pieces: [['city', 'vertex']], from: 24, down: 25, far: 1.55, lift: 0.14 },
  ship: { sea: true, pieces: [['ship', 'coast']], from: 48, down: 20, far: 1.35, lift: 0.16 },
  bridge: { river: true, pieces: [['bridge', 'river']], from: 30, down: 34, far: 1.55, lift: 0.03 },
  fight: { raider: true, pieces: [], from: 8, down: 24, far: 1.45, lift: 0.14 },
};

const PAGE = `<!DOCTYPE html><style>body{margin:0}canvas{width:${W}px;height:${H}px;display:block}</style><canvas id="c"></canvas>
<script>window.__raf = null; window.requestAnimationFrame = (f) => { window.__raf = f; return 1; };</script>
<script src="/js/board.js"></script><script src="/js/rules.js"></script>
<script type="module">
import { createWorld } from '/js/view/world.js';
import { buildIsland, PIECE_Y, TILE_H } from '/js/view/island.js';
import { shape } from '/js/view/pieces.js';
const world = createWorld(document.getElementById('c'));
world.renderer.setPixelRatio(1);
// the sun over the photographer's left shoulder (on the tablet it is behind the pieces), and
// a little more light from the sky, so the colors read at the size of a button
world.sun.position.set(-5, 10, 8);
world.sun.intensity = 2.5;
world.scene.children.find((o) => o.isHemisphereLight).intensity = 1.5;
let island = null;
window.shoot = (id, s, color) => {
  if (island) island.dispose();
  const ex = s.river ? { rivers: true } : {};
  const board = RULES.newGame({ seats: 4, layout: 'beginner', tokens: 'spiral', seed: 1, expansions: ex }).board;
  board.tokens = board.tokens.map(() => 0);
  BOARD.graph(board.size).harborSpots.length = 0; // no harbor signs in the way
  if (!s.river) board.terrain = board.terrain.map((t, i) => (i === 12 ? 'forest' : i === 13 ? 'fields' : i === 1 ? 'hills' : i === 0 || i === 11 ? 'mountains' : i === 7 || i === 8 || i === 6 ? 'pasture' : 'pasture'));
  board.robber = 0;
  island = buildIsland(world, board, null);
  const g = BOARD.graph(board.size);
  const near = (list, x, y) => list.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a));
  const put = (kind, p, turn = 0) => { const o = shape(kind, color, false); o.position.copy(p); o.rotation.y += turn; island.root.add(o); return o; };
  let at;
  if (s.vertex) { const v = near(g.vertices, ...s.vertex); at = island.vertexPos(v.id, PIECE_Y); put(id, at, s.turn || 0); }
  if (s.edge) { const e = near(g.edges, s.edge[0] + 0.43, s.edge[1] + 0.25); at = island.edgePos(e.id, PIECE_Y); put('road', at, island.edgeAngle(e.id)); }
  if (s.river) { const e = g.edges[board.rivers[0].edges[1]]; at = island.edgePos(e.id, PIECE_Y); put('bridge', at, island.edgeAngle(e.id)); }
  if (s.sea) { const e = near(g.edges.filter((x) => x.coastal), 0, 4); at = island.shipPos(e.id); put('ship', at, island.edgeAngle(e.id)); }
  if (s.raider) {
    const v = near(g.vertices, 0.87, 3.5), h = near(g.hexes, 0, 3);
    const a = island.vertexPos(v.id, PIECE_Y); put('settlement', a);
    at = island.hexPos(h.id, TILE_H - 0.05); at.x += 0.2; at.z += 0.5;
    put('raider', at, 0.3);
    at.x += 0.3;
  }
  const a = s.from * Math.PI / 180, d = s.down * Math.PI / 180;
  world.camera.fov = 34; world.camera.updateProjectionMatrix();
  world.camera.up.set(0, 1, 0);
  world.camera.position.set(at.x + Math.sin(a) * Math.cos(d) * s.far, at.y + s.lift + Math.sin(d) * s.far, at.z + Math.cos(a) * Math.cos(d) * s.far);
  world.camera.lookAt(at.x, at.y + s.lift, at.z);
  world.wake(5);
  window.__raf(); // one frame, shadows and all
  return world.canvas.toDataURL('image/jpeg', 0.84);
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
    if (only && only !== id) continue;
    for (const color of COLORS) {
      const url = await page.evaluate(([i, x, c]) => window.shoot(i, x, c), [id, s, color]);
      fs.writeFileSync(path.join(OUT, `${color.slice(1)}-${id}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }
  await browser.close();
})();
