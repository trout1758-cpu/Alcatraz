// Settlers — the island: hex tiles with little low-poly scenery, number tokens,
// harbors, and the glowing spots a player can tap.
import * as THREE from '../vendor/three.module.min.js';
import { toWorld } from './world.js';

const G = () => window.BOARD.GRAPH;
export const TILE_H = 0.22;   // how tall a tile stands
const R = 0.965;              // tile radius (a hair under 1 so seams show)

const TERRAIN = {
  forest: { top: '#3f7d3a', side: '#5b4630' },
  pasture: { top: '#8fcf5e', side: '#5b4630' },
  fields: { top: '#e3c14d', side: '#6a5232' },
  hills: { top: '#c2683f', side: '#6a4331' },
  mountains: { top: '#8d939b', side: '#545a62' },
  desert: { top: '#e6cf98', side: '#a88f5d' },
};
const RES_COLOR = { wood: '#2f6b2c', brick: '#b5532e', wool: '#e9f3d8', grain: '#e7bf3a', ore: '#7c8592', any: '#ffffff' };
const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

// the same scenery every time for the same hex
function rand(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

const mats = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, flatShading: true }, opts)));
  return mats.get(key);
}
function mesh(geo, m, shadow = true) {
  const o = new THREE.Mesh(geo, m);
  o.castShadow = shadow;
  o.receiveShadow = true;
  return o;
}

const GEO = {
  tile: new THREE.CylinderGeometry(R, R, TILE_H, 6),
  trunk: new THREE.CylinderGeometry(0.025, 0.035, 0.12, 5),
  cone: new THREE.ConeGeometry(0.11, 0.3, 6),
  sheep: new THREE.BoxGeometry(0.11, 0.08, 0.16),
  head: new THREE.BoxGeometry(0.05, 0.05, 0.06),
  wheat: new THREE.BoxGeometry(0.035, 0.12, 0.5),
  mound: new THREE.SphereGeometry(0.16, 7, 5),
  rock: new THREE.ConeGeometry(0.22, 0.45, 5),
  snow: new THREE.ConeGeometry(0.085, 0.13, 5),
  brick: new THREE.BoxGeometry(0.08, 0.04, 0.05),
  dune: new THREE.SphereGeometry(0.2, 8, 5),
  cactus: new THREE.CylinderGeometry(0.025, 0.03, 0.16, 6),
  token: new THREE.CylinderGeometry(0.27, 0.27, 0.04, 24),
  plank: new THREE.BoxGeometry(0.5, 0.04, 0.22),
  post: new THREE.CylinderGeometry(0.02, 0.02, 0.18, 5),
};

// a point inside the hex, away from the middle (the token) and the corners
function spot(rnd, minR = 0.4, maxR = 0.68) {
  const a = rnd() * Math.PI * 2, r = minR + rnd() * (maxR - minR);
  return [Math.cos(a) * r, Math.sin(a) * r];
}

function scenery(kind, rnd, top, movers) {
  const g = new THREE.Group();
  const add = (o, x, z, y = 0) => { o.position.set(x, top + y, z); g.add(o); return o; };
  if (kind === 'forest') {
    for (let i = 0; i < 7; i++) {
      const [x, z] = spot(rnd, 0.36, 0.72);
      const tree = new THREE.Group();
      const trunk = mesh(GEO.trunk, mat('#6b4a2b'));
      trunk.position.y = 0.06;
      const leaves = mesh(GEO.cone, mat(rnd() < 0.5 ? '#2c6b2f' : '#3c8a3a'));
      leaves.position.y = 0.25;
      tree.add(trunk, leaves);
      tree.scale.setScalar(0.8 + rnd() * 0.5);
      add(tree, x, z);
      movers.push({ kind: 'sway', o: tree, phase: rnd() * 6 });
    }
  } else if (kind === 'pasture') {
    for (let i = 0; i < 3; i++) {
      const sheep = new THREE.Group();
      sheep.add(mesh(GEO.sheep, mat('#f4f1e8')));
      const head = mesh(GEO.head, mat('#2e2a26'));
      head.position.set(0, 0.02, 0.1);
      sheep.add(head);
      sheep.position.y = top + 0.05;
      g.add(sheep);
      movers.push({ kind: 'graze', o: sheep, phase: rnd() * 6, r: 0.42 + rnd() * 0.22, speed: 0.08 + rnd() * 0.06 });
    }
    for (let i = 0; i < 4; i++) { const [x, z] = spot(rnd, 0.3, 0.7); add(mesh(GEO.mound, mat('#79b84f')), x, z, -0.12).scale.set(0.6, 0.35, 0.6); }
  } else if (kind === 'fields') {
    // rows either side of the token, shorter toward the hex's edge
    for (const x of [-0.6, -0.48, -0.36, 0.36, 0.48, 0.6]) {
      const row = add(mesh(GEO.wheat, mat('#d8a92a')), x, 0, 0.05);
      row.scale.z = 2.2 - Math.abs(x) * 2;
      movers.push({ kind: 'ripple', o: row, phase: x * 8 });
    }
  } else if (kind === 'hills') {
    for (let i = 0; i < 3; i++) { const [x, z] = spot(rnd); add(mesh(GEO.mound, mat('#a9502f')), x, z, -0.04).scale.set(1, 0.55, 1); }
    const [x, z] = spot(rnd, 0.45, 0.55);
    for (let i = 0; i < 3; i++) add(mesh(GEO.brick, mat('#b8432a')), x + (i % 2) * 0.04, z, 0.02 + i * 0.04);
  } else if (kind === 'mountains') {
    for (let i = 0; i < 3; i++) {
      const [x, z] = spot(rnd, 0.38, 0.62);
      const s = 0.8 + rnd() * 0.5;
      const rock = add(mesh(GEO.rock, mat('#6f757d')), x, z, 0.22 * s);
      rock.scale.setScalar(s);
      add(mesh(GEO.snow, mat('#f4f6f8')), x, z, 0.22 * s + 0.17 * s).scale.setScalar(s);
    }
  } else if (kind === 'desert') {
    for (let i = 0; i < 3; i++) { const [x, z] = spot(rnd, 0.3, 0.65); add(mesh(GEO.dune, mat('#d9bd7f')), x, z, -0.1).scale.set(1.2, 0.4, 0.8); }
    const [x, z] = spot(rnd, 0.45, 0.6);
    add(mesh(GEO.cactus, mat('#4f8a46')), x, z, 0.08);
  }
  return g;
}

// a number token's face: the number, its pips, red for 6 and 8
function tokenTexture(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#f3e6c4';
  x.fillRect(0, 0, 128, 128);
  const red = n === 6 || n === 8;
  x.fillStyle = red ? '#b3261e' : '#2b2118';
  x.font = `bold ${red ? 62 : 56}px Georgia, serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(String(n), 64, 56);
  const p = PIPS[n];
  for (let i = 0; i < p; i++) { x.beginPath(); x.arc(64 + (i - (p - 1) / 2) * 11, 100, 4, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function signTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#f7f0dc';
  x.beginPath(); x.arc(64, 64, 62, 0, Math.PI * 2); x.fill();
  x.fillStyle = RES_COLOR[kind];
  x.strokeStyle = '#3a2c1d';
  x.lineWidth = 4;
  x.beginPath(); x.arc(64, 40, 22, 0, Math.PI * 2); x.fill(); x.stroke();
  x.fillStyle = '#3a2c1d';
  x.font = 'bold 40px Georgia, serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(kind === 'any' ? '3:1' : '2:1', 64, 94);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// glowing spots and their (invisible) touch targets: made once, shared by every island
const GLOW = {
  ring: new THREE.TorusGeometry(0.13, 0.035, 8, 20), ringHit: new THREE.SphereGeometry(0.26, 8, 6),
  bar: new THREE.BoxGeometry(0.07, 0.03, 0.55), barHit: new THREE.BoxGeometry(0.3, 0.3, 0.6),
  hex: new THREE.TorusGeometry(0.62, 0.04, 6, 6), hexHit: new THREE.CylinderGeometry(0.85, 0.85, 0.5, 6),
};

export function buildIsland(world, board) {
  const root = new THREE.Group();
  world.scene.add(root);
  const movers = [];
  const tokens = [];
  const g = G();

  // the island's sandy foot, just under the tiles where they meet the sea
  const footGeo = new THREE.CylinderGeometry(R + 0.06, R + 0.16, 0.3, 6);

  for (const h of g.hexes) {
    const kind = board.terrain[h.id];
    const tile = new THREE.Group();
    tile.position.copy(toWorld(h.x, h.y));
    const body = mesh(GEO.tile, [mat(TERRAIN[kind].side), mat(TERRAIN[kind].top), mat(TERRAIN[kind].side)]);
    body.position.y = TILE_H / 2 - 0.05;
    tile.add(body);
    const foot = mesh(footGeo, mat('#d9c48e'), false);
    foot.position.y = -0.2;
    tile.add(foot);
    tile.add(scenery(kind, rand(h.id * 7 + 3), TILE_H - 0.05, movers));
    const n = board.tokens[h.id];
    if (n) {
      const face = new THREE.MeshStandardMaterial({ map: tokenTexture(n), roughness: 0.7 });
      const tok = mesh(GEO.token, [mat('#d8c9a3'), face, mat('#d8c9a3')]);
      tok.position.y = TILE_H - 0.03;
      tile.add(tok);
      tokens.push(tok);
    }
    tile.userData = { hex: h.id };
    root.add(tile);
  }

  // harbors: a little dock reaching out from the coast with its rate on a sign
  g.harborSpots.forEach((spot, i) => {
    const kind = board.harbors[i];
    const e = g.edges[spot.edge];
    const out = new THREE.Vector2(e.x, e.y).normalize();
    const dock = new THREE.Group();
    dock.position.copy(toWorld(e.x + out.x * 0.42, e.y + out.y * 0.42, -0.03));
    dock.rotation.y = Math.atan2(out.x, out.y);
    dock.add(mesh(GEO.plank, mat('#8a6239')));
    for (const sx of [-0.2, 0.2]) { const p = mesh(GEO.post, mat('#5b4026')); p.position.set(sx, -0.05, 0.08); dock.add(p); }
    const sign = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 20), [mat('#5b4026'), new THREE.MeshStandardMaterial({ map: signTexture(kind), roughness: 0.8 }), mat('#5b4026')]);
    sign.position.set(0, 0.06, 0.02);
    dock.add(sign);
    tokens.push(sign);
    root.add(dock);
  });

  // ---- glowing spots ----------------------------------------------------------------
  const glow = new THREE.Group();
  root.add(glow);
  const hits = [];
  const glowMat = new THREE.MeshBasicMaterial({ color: '#fff4b0', transparent: true, opacity: 0.85, depthWrite: false });
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const selMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1, depthWrite: false });
  let glowing = { kind: null, ids: [], at: null };

  function vertexPos(id, h = TILE_H - 0.04) { const v = g.vertices[id]; return toWorld(v.x, v.y, h); }
  function edgePos(id, h = TILE_H - 0.04) { const e = g.edges[id]; return toWorld(e.x, e.y, h); }
  function hexPos(id, h = TILE_H - 0.04) { const x = g.hexes[id]; return toWorld(x.x, x.y, h); }
  function edgeAngle(id) {
    const [a, b] = g.edges[id].v.map((v) => g.vertices[v]);
    return Math.atan2(b.x - a.x, b.y - a.y);
  }

  function setGlow(kind, ids, at = null) {
    glow.clear();
    hits.length = 0;
    glowing = { kind, ids: ids || [], at };
    if (!kind) return;
    for (const id of glowing.ids) {
      const sel = id === at;
      let marker, hit;
      if (kind === 'vertex') {
        marker = new THREE.Mesh(GLOW.ring, sel ? selMat : glowMat);
        marker.rotation.x = Math.PI / 2;
        marker.position.copy(vertexPos(id, TILE_H + 0.02));
        hit = new THREE.Mesh(GLOW.ringHit, pickMat);
        hit.position.copy(marker.position);
      } else if (kind === 'edge') {
        marker = new THREE.Mesh(GLOW.bar, sel ? selMat : glowMat);
        marker.position.copy(edgePos(id, TILE_H + 0.02));
        marker.rotation.y = edgeAngle(id);
        hit = new THREE.Mesh(GLOW.barHit, pickMat);
        hit.position.copy(marker.position);
        hit.rotation.y = marker.rotation.y;
      } else {
        marker = new THREE.Mesh(GLOW.hex, sel ? selMat : glowMat);
        marker.rotation.x = Math.PI / 2;
        marker.rotation.z = Math.PI / 6;
        marker.position.copy(hexPos(id, TILE_H + 0.02));
        hit = new THREE.Mesh(GLOW.hexHit, pickMat);
        hit.position.copy(hexPos(id, TILE_H));
      }
      marker.userData = { sel };
      glow.add(marker);
      hit.userData = { kind, id };
      glow.add(hit);
      hits.push(hit);
    }
  }

  const ray = new THREE.Raycaster();
  // what glowing spot is under a screen point (pixels in the canvas)
  function pick(px, py) {
    if (!hits.length) return null;
    const r = world.canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1), world.camera);
    const hit = ray.intersectObjects(hits, false)[0];
    return hit ? hit.object.userData : null;
  }
  // the hex under a screen point (for double-tap close-ups)
  function hexAt(px, py) {
    const r = world.canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1), world.camera);
    const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TILE_H), p)) return null;
    let best = null, bd = 1;
    for (const h of g.hexes) { const d = Math.hypot(h.x - p.x, h.y - p.z); if (d < bd) { bd = d; best = h.id; } }
    return best;
  }

  // tokens and signs turn to face whoever's turn it is
  let faceAngle = 0, faceTarget = 0;
  function faceEdge(edge) { faceTarget = [0, -Math.PI / 2, Math.PI, Math.PI / 2][edge] || 0; }

  const off = world.onFrame((t, dt) => {
    for (const m of movers) {
      if (m.kind === 'sway') m.o.rotation.z = Math.sin(t * 1.3 + m.phase) * 0.05;
      else if (m.kind === 'ripple') m.o.rotation.x = Math.sin(t * 1.6 + m.phase * 0.5) * 0.06;
      else if (m.kind === 'graze') {
        const a = m.phase + t * m.speed;
        m.o.position.x = Math.cos(a) * m.r;
        m.o.position.z = Math.sin(a) * m.r;
        m.o.rotation.y = -a;
      }
    }
    const pulse = 0.55 + 0.4 * Math.sin(t * 5);
    glowMat.opacity = pulse;
    // turn tokens smoothly the short way round
    let d = faceTarget - faceAngle;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    faceAngle += d * Math.min(1, dt * 4);
    for (const tok of tokens) tok.rotation.y = faceAngle + Math.PI / 2;
  });

  // take this island off the table (a new game builds a fresh one)
  function dispose() {
    off();
    world.scene.remove(root);
  }

  return { root, dispose, vertexPos, edgePos, hexPos, edgeAngle, setGlow, pick, hexAt, faceEdge, get glowing() { return glowing; } };
}
