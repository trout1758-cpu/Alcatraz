// Settlers — the wooden pieces on the board: roads, settlements, cities, the robber,
// and the see-through "ghost" that shows where a piece is about to go.
import * as THREE from '../vendor/three.module.min.js';
import { TILE_H } from './island.js';

const GEO = {
  road: new THREE.BoxGeometry(0.09, 0.09, 0.62),
  house: new THREE.BoxGeometry(0.2, 0.15, 0.24),
  roof: (() => { const g = new THREE.CylinderGeometry(0.0, 0.17, 0.12, 4, 1); g.rotateY(Math.PI / 4); g.scale(1, 1, 1.3); return g; })(),
  hall: new THREE.BoxGeometry(0.34, 0.16, 0.24),
  tower: new THREE.BoxGeometry(0.16, 0.32, 0.16),
  pawnBody: new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.15, 0.05], [0.09, 0.12], [0.11, 0.3], [0.07, 0.42], [0, 0.46]].map(([x, y]) => new THREE.Vector2(x, y)), 14),
  pawnHead: new THREE.SphereGeometry(0.09, 12, 8),
};

const woods = new Map();
function wood(color, ghost) {
  const key = color + (ghost ? 'g' : '');
  if (!woods.has(key)) {
    woods.set(key, new THREE.MeshStandardMaterial({
      color, roughness: 0.62, metalness: 0.02,
      transparent: !!ghost, opacity: ghost ? 0.5 : 1, depthWrite: !ghost,
    }));
  }
  return woods.get(key);
}

function shape(kind, color, ghost) {
  const m = wood(color, ghost);
  const g = new THREE.Group();
  const add = (geo, y, x = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); o.castShadow = !ghost; o.receiveShadow = true; g.add(o); return o; };
  if (kind === 'road') add(GEO.road, 0.045);
  else if (kind === 'settlement') { add(GEO.house, 0.075); add(GEO.roof, 0.21); }
  else if (kind === 'city') { add(GEO.hall, 0.08, 0.05); add(GEO.tower, 0.16, -0.1); add(GEO.roof, 0.38, -0.1).scale.set(0.9, 0.9, 0.7); }
  return g;
}

const GHOST_ROBBER = new THREE.MeshStandardMaterial({ color: '#2b2b30', transparent: true, opacity: 0.45, depthWrite: false });

export function createPieces(world, island) {
  const root = new THREE.Group();
  world.scene.add(root);
  const placed = new Map(); // key -> { obj, born }
  const ghosts = [{ obj: null, key: '' }, { obj: null, key: '' }]; // setup shows a settlement and a road

  const robber = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: '#2b2b30', roughness: 0.5 });
  const body = new THREE.Mesh(GEO.pawnBody, dark); body.castShadow = true;
  const head = new THREE.Mesh(GEO.pawnHead, dark); head.position.y = 0.5; head.castShadow = true;
  robber.add(body, head);
  root.add(robber);
  const hop = { from: null, to: null, start: 0, dur: 0.7 };

  function put(obj, kind, at) {
    if (kind === 'road') { obj.position.copy(island.edgePos(at, TILE_H - 0.05)); obj.rotation.y = island.edgeAngle(at); }
    else obj.position.copy(island.vertexPos(at, TILE_H - 0.05));
  }

  // draw the state's buildings and roads; new ones pop in
  function sync(state, colors) {
    const want = new Map();
    for (const [e, seat] of Object.entries(state.roads)) want.set(`road:${e}:${seat}`, { kind: 'road', at: +e, seat });
    for (const [v, b] of Object.entries(state.buildings)) want.set(`${b.kind}:${v}:${b.seat}`, { kind: b.kind, at: +v, seat: b.seat });
    for (const [k, p] of placed) if (!want.has(k)) { root.remove(p.obj); placed.delete(k); }
    const fresh = [];
    for (const [k, w] of want) {
      if (placed.has(k)) continue;
      const obj = shape(w.kind, colors[w.seat] || '#999', false);
      put(obj, w.kind, w.at);
      obj.scale.setScalar(0.001);
      root.add(obj);
      placed.set(k, { obj, born: performance.now() / 1000 });
      fresh.push(w);
    }
    const target = island.hexPos(state.board.robber, TILE_H - 0.05);
    target.x += 0.45; // beside the token so its number still shows
    if (!hop.to) { robber.position.copy(target); hop.to = target.clone(); }
    else if (!hop.to.equals(target)) { hop.from = robber.position.clone(); hop.to = target.clone(); hop.start = performance.now() / 1000; }
    return fresh;
  }

  function showGhost(kind, at, color, slot = 0) {
    const ghost = ghosts[slot];
    const key = kind ? `${kind}:${at}:${color}` : '';
    if (key === ghost.key) return;
    if (ghost.obj) root.remove(ghost.obj);
    ghost.obj = null;
    ghost.key = key;
    if (!kind || at === null || at === undefined) return;
    if (kind === 'robber') {
      const g = new THREE.Group();
      const m = GHOST_ROBBER;
      const b = new THREE.Mesh(GEO.pawnBody, m), h = new THREE.Mesh(GEO.pawnHead, m);
      h.position.y = 0.5;
      g.add(b, h);
      g.position.copy(island.hexPos(at, TILE_H - 0.05));
      g.position.x += 0.45; // beside the token, so the number still shows
      ghost.obj = g;
    } else {
      ghost.obj = shape(kind, color, true);
      put(ghost.obj, kind, at);
    }
    root.add(ghost.obj);
  }

  const off = world.onFrame((t) => {
    const now = performance.now() / 1000;
    for (const p of placed.values()) {
      const a = Math.min(1, (now - p.born) / 0.35);
      if (a < 1) p.obj.scale.setScalar(a < 0.7 ? (a / 0.7) * 1.15 : 1.15 - ((a - 0.7) / 0.3) * 0.15);
      else if (p.obj.scale.x !== 1) p.obj.scale.setScalar(1);
    }
    for (const ghost of ghosts) if (ghost.obj) ghost.obj.position.y = TILE_H - 0.05 + 0.04 + Math.sin(t * 4) * 0.03;
    if (hop.from) {
      const a = Math.min(1, (now - hop.start) / hop.dur);
      robber.position.lerpVectors(hop.from, hop.to, a);
      robber.position.y += Math.sin(a * Math.PI) * 0.9;
      if (a >= 1) hop.from = null;
    }
  });

  function dispose() { off(); world.scene.remove(root); }

  return { sync, ghost: showGhost, robber, dispose };
}
