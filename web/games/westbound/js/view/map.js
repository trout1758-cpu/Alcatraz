// Westbound — the board: the United States as hex tiles standing on a painted map, number tokens
// that move west with the towns, the names of the cities, and the glowing spots a player can tap.
import * as THREE from '../vendor/three.module.min.js';
import { toWorld } from './world.js';
import { garden, settle, breeze } from './models.js';
import { level } from './dunes.js';
import { rand, mat, mesh } from './kit.js';
import { TILE_H, R, SLAB, FRAME_H, PIECE_Y, TERRAIN, groundMat, scenery, tokenTexture, glintTex } from './tiles.js';

export { TILE_H, PIECE_Y };
const { BOARD, USA } = window;
const G = BOARD.GRAPH;

const TILT = Math.PI / 6; // the tiles are modeled with a point at the top: turned this far, they lie flat on top
const GEO = {
  frame: new THREE.CylinderGeometry(R, R, FRAME_H, 6),
  groove: (() => { const t = new THREE.TorusGeometry(R - 0.06, 0.008, 3, 6); t.rotateX(Math.PI / 2); t.rotateY(Math.PI / 2); return t; })(),
  slab: new THREE.CylinderGeometry(SLAB, SLAB, TILE_H, 6),
  token: new THREE.CylinderGeometry(0.33, 0.33, 0.04, 24),
  lit: new THREE.RingGeometry(0.8, 0.95, 6, 1).rotateX(-Math.PI / 2),
  site: new THREE.CylinderGeometry(0.15, 0.165, 0.03, 20),
  siteRing: new THREE.TorusGeometry(0.115, 0.014, 6, 24).rotateX(Math.PI / 2),
};
const GLOW = {
  ring: new THREE.TorusGeometry(0.17, 0.045, 8, 20), ringHit: new THREE.SphereGeometry(0.4, 8, 6),
  bar: new THREE.BoxGeometry(0.1, 0.03, 0.6), barHit: new THREE.BoxGeometry(0.42, 0.3, 0.66),
  hex: new THREE.TorusGeometry(0.66, 0.05, 6, 6), hexHit: new THREE.CylinderGeometry(0.85, 0.85, 0.5, 6),
};

// ---- the painted map under the tiles: the sea shows through where there is no land -----------------
const WIDE = 30, TALL = 24;
// land kind -> its color and its flecks
const EDGE = { forest: ['#5f8a4a', '#3f6a35'], fields: ['#d9b64c', '#b98f33'], pasture: ['#9dbb58', '#7d9f43'], hills: ['#a9714a', '#7f5236'], desert: ['#dfc188', '#c9a566'], marsh: ['#8fa565', '#5f98a0'] };
let paper = null;
function mapMaterial() {
  if (paper) return paper;
  const c = document.createElement('canvas');
  c.width = 2400; c.height = 1920;
  const x = c.getContext('2d'), k = c.width / WIDE;
  x.scale(k, k);
  x.translate(WIDE / 2, TALL / 2);
  x.lineJoin = x.lineCap = 'round';
  const trace = (rings) => { x.beginPath(); for (const r of rings) { r.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); } };
  // shallows along every coast
  for (const [w, a] of [[1.1, 0.10], [0.7, 0.14], [0.36, 0.22]]) { x.strokeStyle = `rgba(150, 222, 232, ${a})`; x.lineWidth = w; trace(USA.neighbors); x.stroke(); trace(USA.country); x.stroke(); }
  const land = (rings, color, spots, seed) => {
    x.save();
    trace(rings);
    x.fillStyle = color;
    x.fill('evenodd');
    x.clip('evenodd');
    const rnd = rand(seed);
    for (let i = 0; i < 900; i++) {
      x.globalAlpha = 0.05 + rnd() * 0.1;
      x.fillStyle = spots[i % spots.length];
      x.beginPath();
      x.ellipse((rnd() - 0.5) * WIDE, (rnd() - 0.5) * TALL, 0.2 + rnd() * 0.9, 0.15 + rnd() * 0.5, rnd() * 3, 0, Math.PI * 2);
      x.fill();
    }
    x.restore();
    x.globalAlpha = 1;
    x.strokeStyle = '#7a6238';
    x.lineWidth = 0.035;
    trace(rings);
    x.stroke();
  };
  land(USA.neighbors, '#cbb98c', ['#d8c89e', '#b8a677', '#c0b184'], 5);
  land(USA.country, '#b9ab6c', ['#a7a45e', '#c9b87c', '#9aa05a'], 9);
  // the land at the edges that has no tile of its own shows what it would have grown
  x.save();
  trace(USA.country);
  x.clip('evenodd');
  const rnd = rand(31);
  for (const [a, b, kind] of USA.edge) {
    const [color, spot] = EDGE[kind];
    x.save();
    x.beginPath();
    for (let i = 0; i < 6; i++) x.lineTo(a + Math.cos((i * Math.PI) / 3), b + Math.sin((i * Math.PI) / 3));
    x.closePath();
    x.fillStyle = color; x.fill();
    x.clip();
    x.fillStyle = spot;
    for (let i = 0; i < 90; i++) { x.globalAlpha = 0.25 + rnd() * 0.35; x.beginPath(); x.ellipse(a + (rnd() - 0.5) * 2, b + (rnd() - 0.5) * 2, 0.04 + rnd() * 0.07, 0.03 + rnd() * 0.05, 0, 0, Math.PI * 2); x.fill(); }
    x.restore();
  }
  x.restore();
  x.strokeStyle = '#6d5a35'; x.lineWidth = 0.022; x.setLineDash([0.09, 0.07]); x.globalAlpha = 0.75;
  for (const line of USA.borders) { x.beginPath(); line.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); }
  x.setLineDash([]); x.globalAlpha = 1;
  trace(USA.lakes); x.fillStyle = '#4d9fba'; x.fill(); x.strokeStyle = '#7a6238'; x.lineWidth = 0.025; x.stroke();
  // names on the land and the water round it
  const write = (text, a, b, size, color, gap = 0.2, turn = 0) => {
    x.save(); x.translate(a, b); x.rotate(turn); x.font = `italic 600 ${size}px Georgia, serif`; x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = `${gap}px`;
    x.fillText(text, 0, 0); x.restore();
  };
  write('CANADA', -3.4, -6.7, 0.62, '#6d5a35', 0.5);
  write('MEXICO', -3.2, 6.6, 0.5, '#6d5a35', 0.28, 0.35);
  write('Pacific Ocean', -11.6, 1.2, 0.46, '#d6f0f4', 0.08, -1.45);
  write('Atlantic Ocean', 10.6, 3.6, 0.46, '#d6f0f4', 0.08, -0.9);
  write('Gulf of Mexico', 4.4, 5.7, 0.4, '#d6f0f4', 0.06);
  // it fades into the haze at its own edges
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'destination-out';
  for (const [x0, y0, x1, y1] of [[0, 0, 300, 0], [2400, 0, 2100, 0], [0, 0, 0, 340], [0, 1920, 0, 1640]]) {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 2400, 1920);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return (paper = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.95 }));
}

// ---- a city's name: ink on a paper strip. An open site also shows the gold waiting there, a city the
// crates it has been sent ---------------------------------------------------------------------------
const TALLNESS = 0.23;
function labelTexture(name, gold, tone, goods) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), H = 72, font = '600 44px Rubik, system-ui, sans-serif';
  x.font = font;
  const w = Math.ceil(x.measureText(name).width), coins = (gold + goods) * 26;
  c.width = w + 32 + (coins ? coins + 8 : 0); c.height = H;
  x.font = font;
  x.fillStyle = tone || 'rgba(247, 238, 214, 0.93)';
  x.beginPath(); x.roundRect(2, 6, c.width - 4, H - 12, 16); x.fill();
  if (!tone) { x.strokeStyle = 'rgba(90, 66, 34, 0.7)'; x.lineWidth = 3; x.stroke(); }
  const dark = tone && new THREE.Color(tone).getHSL({}).l < 0.4;
  x.fillStyle = dark ? '#ffffff' : '#2b2118';
  x.textBaseline = 'middle';
  x.fillText(name, 16, H / 2 + 3);
  for (let i = 0; i < gold; i++) {
    const cx = w + 34 + i * 26;
    x.fillStyle = '#e9b21c'; x.strokeStyle = '#8a5f08'; x.lineWidth = 3;
    x.beginPath(); x.arc(cx, H / 2, 11, 0, Math.PI * 2); x.fill(); x.stroke();
  }
  for (let i = 0; i < goods; i++) {
    const cx = w + 34 + i * 26;
    x.fillStyle = '#d9a468'; x.strokeStyle = '#5a3a1e'; x.lineWidth = 3;
    x.fillRect(cx - 10, H / 2 - 10, 20, 20); x.strokeRect(cx - 10, H / 2 - 10, 20, 20);
    x.beginPath(); x.moveTo(cx - 10, H / 2 - 3); x.lineTo(cx + 10, H / 2 - 3); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { t, wide: (c.width / H) * TALLNESS };
}

// high: everything that grows on the tiles; otherwise only the big things (Settings > Graphics quality)
export function buildMap(world, board, fx = null, high = true) {
  const root = new THREE.Group();
  world.scene.add(root);
  const movers = [], smoke = [], own = [], keep = (x) => { own.push(x); return x; };
  const faces = [], tokens = []; // hex id -> its token's face material, its token
  let faceAngle = 0, faceTarget = 0;

  const paperMesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(WIDE, TALL).rotateX(-Math.PI / 2)), mapMaterial());
  paperMesh.position.y = -0.012;
  paperMesh.receiveShadow = true;
  root.add(paperMesh);

  // ---- the tiles. No two of a kind alike: each is turned its own way and has one of four looks, the
  // same ones every time, since the map is always the same.
  const seen = {}, all = [], SIXTH = Math.PI / 3, plants = garden();
  const copies = (geo, m, list, shadow) => {
    const im = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D();
    list.forEach(({ x, y, z, turn = 0 }, i) => { o.position.set(x, y, z); o.rotation.y = turn; o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.castShadow = !!shadow; im.receiveShadow = true;
    root.add(im); keep(im);
  };
  const bodies = new Map();
  let smoking = 0;
  for (const h of G.hexes) {
    const kind = BOARD.KINDS[h.id], n = (seen[kind] = (seen[kind] || 0) + 1), version = (n * 3 + (n >> 2)) % 4, turn = ((n * 5 + (n >> 1)) % 6) * SIXTH + TILT;
    all.push({ x: h.x, z: h.y, turn, kind });
    const soil = groundMat(kind, version), key = `${kind}${kind === 'desert' ? version : ''}`;
    if (!bodies.has(key)) bodies.set(key, { kind, soil, list: [] });
    bodies.get(key).list.push({ x: h.x, y: TILE_H / 2 - 0.05, z: h.y, turn });
    const land = scenery(kind, rand(h.id * 131 + 17), TILE_H - 0.05, movers, smoke, version);
    land.position.copy(toWorld(h.x, h.y));
    land.rotation.y = turn;
    root.add(land);
    // the big board has room for less on each tile: small plants thin out, and go altogether on Low
    const luck = rand(h.id * 7 + 5);
    const FEWER = { wheat: 0.72, stubble: 0.72, grassTuft: 0.55, fern: 0.5, daisies: 0.5, dryBush: 0.7, scree: 0.6, bush: 0.7, pineTall: 0.68, pineWide: 0.68, leafyRound: 0.68, leafyTwin: 0.68 };
    for (const o of land.children.slice()) {
      const name = o.userData.model, k = high ? (name in FEWER ? FEWER[name] : 1) : /^(grass|fern|daisies|dry|scree|bush|mushrooms|clod|desertGrass|stubble)/.test(name || '') ? 0 : /^(pine|leafy|wheat)/.test(name || '') ? 0.3 : 1;
      if (name && k < 1 && luck() > k) land.remove(o);
    }
    for (const m of settle(land, TILE_H - 0.05, soil, { slab: SLAB, token: kind === 'desert' ? -1 : 0.33, dry: () => 9, level })) keep(m.geometry);
    for (const m of movers) if (m.o.parent === land) m.rise = land.userData.rise;
    plants.collect(land);
    for (; smoking < smoke.length; smoking++) smoke[smoking].applyMatrix4(land.matrixWorld);
  }
  for (const s of smoke) s.next = Math.random() * 4;
  plants.grow(root).forEach(keep);
  copies(GEO.frame, [mat('#cdb287'), mat('#ead6ad'), mat('#cdb287')], all.map((a) => ({ x: a.x, y: FRAME_H / 2 - 0.05, z: a.z, turn: TILT })), true);
  copies(GEO.groove, mat('#a8845a'), all.map((a) => ({ x: a.x, y: FRAME_H - 0.05, z: a.z, turn: TILT })));
  for (const b of bodies.values()) copies(GEO.slab, [mat(TERRAIN[b.kind].side), b.soil, mat(TERRAIN[b.kind].side)], b.list, true);

  // ---- the train tracks: a rail laid on one brings a second for free ----------------------------------
  const ties = [], steel = [];
  for (const id of BOARD.TRACKS) {
    const e = G.edges[id], turn = edgeAngle(id), at = (across, along) => ({ x: e.x + Math.cos(turn) * across + Math.sin(turn) * along, z: e.y - Math.sin(turn) * across + Math.cos(turn) * along, turn });
    for (let i = -3; i <= 3; i++) ties.push(Object.assign(at(0, i * 0.11), { y: FRAME_H - 0.032 }));
    for (const x of [-0.05, 0.05]) steel.push(Object.assign(at(x, 0), { y: FRAME_H - 0.018 }));
  }
  copies(keep(new THREE.BoxGeometry(0.19, 0.02, 0.05)), mat('#5a3d28'), ties);
  copies(keep(new THREE.BoxGeometry(0.02, 0.016, 0.8)), mat('#4c5058'), steel);

  // ---- number tokens ------------------------------------------------------------------------------
  const TOKEN_Y = TILE_H - 0.03;
  const flights = [];
  function addToken(hex, n) {
    const face = keep(new THREE.MeshStandardMaterial({ map: keep(tokenTexture(n)), roughness: 0.7, emissive: '#ffd36b', emissiveIntensity: 0 }));
    const tok = mesh(GEO.token, [mat('#d8c9a3'), face, mat('#d8c9a3')]);
    tok.position.copy(hexPos(hex, TOKEN_Y));
    tok.rotation.y = faceAngle + Math.PI / 2;
    root.add(tok);
    tokens[hex] = tok; faces[hex] = face;
  }
  board.tokens.forEach((n, hex) => { if (n) addToken(hex, n); });
  // a number follows the settlers west: it rises off its tile, crosses the country and settles
  function moveToken(from, to, wait = 0) {
    const tok = tokens[from];
    if (!tok) return;
    tokens[to] = tok; faces[to] = faces[from];
    tokens[from] = faces[from] = undefined;
    const a = tok.position.clone(), b = hexPos(to, TOKEN_Y);
    flights.push({ tok, a, b, start: world.time + wait, dur: 1.1 + a.distanceTo(b) * 0.06 });
    world.wake(wait + 3);
  }

  // ---- the cities' names and sites ---------------------------------------------------------------------
  const sites = Object.entries(BOARD.SITES).map(([v, s]) => ({ v: +v, s }));
  copies(GEO.site, mat('#efe2c2'), sites.map(({ v }) => { const p = vertexPos(v, PIECE_Y + 0.012); return { x: p.x, y: p.y, z: p.z }; }));
  copies(GEO.siteRing, mat('#8a6a3c'), sites.map(({ v }) => { const p = vertexPos(v, PIECE_Y + 0.03); return { x: p.x, y: p.y, z: p.z }; }));
  const flat = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), labels = new Map();
  function label(v, tone, goods = 0) {
    const was = labels.get(v), key = `${tone || ''} ${goods}`;
    if (was && was.key === key) return;
    if (was) { root.remove(was.o); was.o.material.map.dispose(); was.o.material.dispose(); }
    const s = BOARD.SITES[v], { t, wide } = labelTexture(s.name, tone ? 0 : s.gold, tone, goods);
    const o = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    o.scale.set(wide, 1, TALLNESS);
    o.renderOrder = 4;
    root.add(o);
    labels.set(v, { o, key, tone, goods });
    layLabel(v);
  }
  function layLabel(v) {
    const { o } = labels.get(v), p = vertexPos(v, TILE_H + 0.05);
    o.position.set(p.x + Math.sin(faceAngle) * 0.34, p.y, p.z + Math.cos(faceAngle) * 0.34);
    o.rotation.y = faceAngle;
  }
  for (const { v } of sites) label(v, null);
  // founded: the owner's color behind the name (nobody's: plain gray)
  function sync(state, colors) {
    for (const { v } of sites) { const c = state.cities[v]; label(v, c ? (c.seat === null ? '#b9b2a3' : colors[c.seat]) : null, c ? c.goods : 0); }
  }
  if (document.fonts && document.fonts.load) document.fonts.load('600 44px Rubik').then(() => { for (const { v } of sites) { const l = labels.get(v); l.key = ''; label(v, l.tone, l.goods); } world.wake(0.2); }).catch(() => {});

  // ---- what glows ---------------------------------------------------------------------------------------
  const glow = new THREE.Group(), hits = [];
  root.add(glow);
  const glowMat = keep(new THREE.MeshBasicMaterial({ color: '#fff4b0', transparent: true, opacity: 0.85, depthWrite: false }));
  const pickMat = keep(new THREE.MeshBasicMaterial({ visible: false }));
  const selMat = keep(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1, depthWrite: false }));
  let glowing = { kind: null, ids: [], at: null };

  function vertexPos(id, h = TILE_H - 0.04) { const v = G.vertices[id]; return toWorld(v.x, v.y, h); }
  function edgePos(id, h = TILE_H - 0.04) { const e = G.edges[id]; return toWorld(e.x, e.y, h); }
  function hexPos(id, h = TILE_H - 0.04) { const x = G.hexes[id]; return toWorld(x.x, x.y, h); }
  function edgeAngle(id) {
    const [a, b] = G.edges[id].v.map((v) => G.vertices[v]);
    return Math.atan2(b.x - a.x, b.y - a.y);
  }
  // the outlaw stands beside the number, on the side away from whoever is looking at it
  function outlawPos(id, h = TILE_H - 0.05) { const p = hexPos(id, h); p.x += 0.46; return p; }

  // taken: is a piece standing on that corner? (its ring goes round the piece, not under it)
  // tone: a TV shows the spot a piece is held over bigger, in this color
  function setGlow(kind, ids, at = null, taken = null, tone = null) {
    selMat.color.set(tone || '#ffffff');
    glow.clear();
    hits.length = 0;
    glowing = { kind, ids: ids || [], at };
    if (!kind) return;
    for (const id of glowing.ids) {
      const sel = Array.isArray(at) ? at.includes(id) : id === at;
      const shape = kind === 'vertex' ? 'ring' : kind === 'edge' ? 'bar' : 'hex';
      const marker = new THREE.Mesh(GLOW[shape], sel ? selMat : glowMat), hit = new THREE.Mesh(GLOW[`${shape}Hit`], pickMat);
      if (kind === 'vertex') {
        const wide = !!taken && taken(id);
        marker.rotation.x = Math.PI / 2;
        marker.position.copy(vertexPos(id, TILE_H + (wide ? 0.06 : 0.02)));
        if (wide) marker.scale.set(1.75, 1.75, 1.2);
      } else if (kind === 'edge') {
        marker.position.copy(edgePos(id, TILE_H + 0.02));
        marker.rotation.y = hit.rotation.y = edgeAngle(id);
      } else {
        marker.rotation.x = Math.PI / 2;
        hit.rotation.y = TILT;
        marker.position.copy(hexPos(id, TILE_H + 0.02));
      }
      hit.position.copy(marker.position);
      if (sel && tone) marker.scale.multiplyScalar(kind === 'hex' ? 1.06 : 1.5);
      hit.userData = { kind, id };
      glow.add(marker, hit);
      hits.push(hit);
    }
  }

  const ray = new THREE.Raycaster();
  // what glowing spot is under a screen point (pixels in the canvas)
  function pick(px, py) {
    if (!hits.length) return null;
    const r = world.canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1), world.camera);
    const on = ray.intersectObjects(hits, false);
    if (!on.length) return null;
    // the targets are generous and overlap: the one whose middle is nearest the finger wins
    const flatGap = (h) => Math.hypot(h.point.x - h.object.position.x, h.point.z - h.object.position.z);
    return on.sort((a, b) => flatGap(a) - flatGap(b))[0].object.userData;
  }

  // a roll: the tiles showing that number light up and their tokens jump
  const pulses = new Map(), litMat = keep(new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0, depthWrite: false }));
  function pulse(hexes) {
    for (const h of hexes) {
      if (pulses.has(h)) root.remove(pulses.get(h).ring);
      const ring = new THREE.Mesh(GEO.lit, litMat);
      ring.position.copy(hexPos(h, TILE_H - 0.03));
      ring.renderOrder = 2;
      root.add(ring);
      pulses.set(h, { start: world.time, ring });
    }
    if (hexes.length) world.wake(2);
  }

  // tokens and names turn to face whoever's turn it is (an angle on the board, 0 = toward +z)
  function face(angle) { faceTarget = angle; }

  const off = world.onFrame((t, dt) => {
    breeze.value = t;
    glintTex.offset.set((t * 0.012 + Math.sin(t * 0.21) * 0.02) % 1, (t * 0.007) % 1);
    for (const m of movers) {
      if (m.kind === 'mill') m.o.rotation.z = -m.phase - t * m.speed;
      else if (m.kind === 'graze') {
        // amble to one end of its stretch, stop there with its head down, turn and amble back
        const q = t * m.speed + m.phase, c = Math.cos(q), far = Math.sin(q) > 0;
        const a = m.at + Math.max(-1, Math.min(1, Math.sin(q) * 1.5)) * m.swing;
        const walking = Math.min(1, Math.max(0, (Math.abs(c) - 0.72) * 12)), turned = Math.min(1, Math.max(0, 0.5 - c * (far ? 2.5 : -2.5)));
        const x = Math.cos(a) * m.r, z = Math.sin(a) * m.r;
        m.o.position.set(x, m.top + (m.rise ? m.rise(x, z) : 0) + walking * Math.abs(Math.sin(t * 5 + m.phase)) * 0.004, z);
        m.o.rotation.y = -a + Math.PI * (turned * turned * (3 - 2 * turned) + (far ? 0 : 1));
        m.head.rotation.x = (1 - walking) * Math.min(1, Math.abs(Math.abs(c) - 0.36) * 8) * (0.95 + Math.sin(t * 3 + m.phase) * 0.08);
      } else if (m.kind === 'roll') {
        // a tumbleweed across the tile now and then
        const c = (t * 0.09 + m.phase) % 1, on = c < 0.45;
        m.o.visible = on;
        if (on) { const a = c / 0.45; m.o.position.x = -0.62 + a * 1.24; m.o.position.z = 0.34 + Math.sin(a * 9) * 0.03; m.o.position.y = m.top + 0.045 + (m.rise ? m.rise(m.o.position.x, m.o.position.z) : 0) + Math.abs(Math.sin(a * 22)) * 0.015; m.o.rotation.z = -a * 27; }
      }
    }
    for (const p of fx ? smoke : []) {
      if (t < p.next) continue;
      p.next = t + 1.6 + Math.random() * 1.6;
      fx.puff(p, { vx: 0.03, vy: 0.14, life: 2.2, from: 0.03, to: 0.16, alpha: 0.4, color: '#cfcac2' });
    }
    let bright = 0;
    for (const [hex, p] of pulses) {
      const a = (t - p.start) / 1.8, tok = tokens[hex];
      if (a >= 1) { root.remove(p.ring); if (faces[hex]) faces[hex].emissiveIntensity = 0; if (tok) tok.position.y = TOKEN_Y; pulses.delete(hex); continue; }
      bright = Math.max(bright, Math.sin(a * Math.PI));
      if (faces[hex]) faces[hex].emissiveIntensity = 0.9 * Math.sin(a * Math.PI);
      if (tok) tok.position.y = TOKEN_Y + Math.abs(Math.sin(Math.min(1, a * 1.6) * Math.PI * 2)) * 0.12 * (1 - a);
    }
    litMat.opacity = bright * 0.85;
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i], a = Math.min(1, (t - f.start) / f.dur);
      if (a < 0) continue;
      f.tok.position.lerpVectors(f.a, f.b, a * a * (3 - 2 * a));
      f.tok.position.y += Math.sin(a * Math.PI) * 1.3;
      if (a >= 1) { flights.splice(i, 1); if (fx) fx.dust(f.b, 6); }
    }
    glowMat.opacity = 0.55 + 0.4 * Math.sin(t * 5);
    // turn the numbers and names smoothly the short way round
    let d = faceTarget - faceAngle;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > 1e-4) {
      faceAngle += d * Math.min(1, dt * 4);
      for (const tok of tokens) if (tok) tok.rotation.y = faceAngle + Math.PI / 2;
      for (const f of flights) f.tok.rotation.y = faceAngle + Math.PI / 2;
      for (const v of labels.keys()) layLabel(v);
    }
  });

  function dispose() {
    off();
    world.scene.remove(root);
    for (const x of own) x.dispose();
    for (const { o } of labels.values()) { o.material.map.dispose(); o.material.dispose(); }
  }

  return { root, dispose, sync, pulse, moveToken, vertexPos, edgePos, hexPos, edgeAngle, outlawPos, setGlow, pick, face, tokens, get glowing() { return glowing; } };
}
