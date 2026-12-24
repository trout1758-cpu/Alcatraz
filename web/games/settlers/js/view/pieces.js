// Settlers — the wooden pieces on the board: roads, settlements, cities, the robber,
// and the see-through "ghost" that shows where a piece is about to go.
// New pieces drop onto the board with a little bounce and a puff of dust; built
// houses smoke from their chimneys; the robber hops, lands with a thump and
// casts a shadow over the tile he sits on. With Seafarers: ships rocking on the water,
// and the pirate's black ship, which glides from tile to tile.
import * as THREE from '../vendor/three.module.min.js';
import { TILE_H, PIECE_Y } from './island.js';
import { woodMaterial, grained } from './grain.js';
import { realmShape, isRealm, createVoyage } from './realm.js';
import { fleetShape, isFleet, createFleet } from './fleet.js';

const roofGeo = (w, d, h) => {
  // a pitched roof: a triangular prism
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
};
const bevelBox = (w, h, d, r = 0.012) => {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.6, bevelSegments: 2, curveSegments: 3 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return g;
};

const GEO = {
  road: bevelBox(0.09, 0.075, 0.6),
  house: bevelBox(0.2, 0.15, 0.22),
  roof: roofGeo(0.25, 0.27, 0.13),
  chimney: new THREE.BoxGeometry(0.04, 0.09, 0.04),
  hall: bevelBox(0.34, 0.16, 0.24),
  hallRoof: roofGeo(0.38, 0.28, 0.12),
  tower: bevelBox(0.15, 0.3, 0.15),
  towerRoof: new THREE.ConeGeometry(0.12, 0.14, 4),
  door: new THREE.BoxGeometry(0.05, 0.07, 0.01),
  pawnBody: new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.15, 0.05], [0.09, 0.12], [0.11, 0.3], [0.07, 0.42], [0, 0.46]].map(([x, y]) => new THREE.Vector2(x, y)), 18),
  pawnHead: new THREE.SphereGeometry(0.09, 14, 10),
  shade: (() => { const g = new THREE.CircleGeometry(0.84, 6); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 6); return g; })(),
  // a little wooden boat: a hull with a raised stern, a mast and a square sail
  // a bridge's deck planks and rails, a camel's parts, a raider's helmet and axe
  plank: new THREE.BoxGeometry(0.12, 0.018, 0.075),
  rail: new THREE.BoxGeometry(0.014, 0.016, 0.088),
  pier: new THREE.BoxGeometry(0.11, 0.07, 0.035),
  camelBody: new THREE.SphereGeometry(0.05, 8, 6),
  camelNeck: new THREE.CylinderGeometry(0.013, 0.019, 0.1, 6),
  camelHead: new THREE.BoxGeometry(0.026, 0.026, 0.055),
  camelLeg: new THREE.CylinderGeometry(0.008, 0.007, 0.085, 5),
  rug: new THREE.BoxGeometry(0.085, 0.02, 0.05),
  horn: new THREE.ConeGeometry(0.018, 0.07, 6),
  helm: new THREE.SphereGeometry(0.097, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  haft: new THREE.CylinderGeometry(0.01, 0.01, 0.4, 5),
  axe: new THREE.BoxGeometry(0.1, 0.08, 0.015),
  hull: (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.2, 0.07); s.lineTo(-0.17, 0.0); s.quadraticCurveTo(0, -0.03, 0.17, 0.0); s.lineTo(0.24, 0.09);
    s.lineTo(0.12, 0.06); s.lineTo(-0.12, 0.06); s.lineTo(-0.16, 0.1); s.lineTo(-0.2, 0.1);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1, curveSegments: 4 });
    g.translate(0, 0, -0.05);
    return g;
  })(),
  pointer: new THREE.ConeGeometry(0.13, 0.3, 20),
  mast: new THREE.CylinderGeometry(0.009, 0.012, 0.34, 6),
  sail: (() => {
    // a square sail bellied a little by the wind
    const g = new THREE.PlaneGeometry(0.2, 0.19, 4, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.035 * Math.cos((x / 0.2) * Math.PI) * Math.cos((y / 0.19) * Math.PI)); }
    g.computeVertexNormals();
    g.rotateY(Math.PI / 2);
    return g;
  })(),
  pennant: (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.04, 0, 0.07, -0.02, 0], 3)); g.computeVertexNormals(); return g; })(),
};

// every wooden part gets its grain (the raised corners' normals stay as they were)
for (const k of Object.keys(GEO)) if (!['shade', 'sail', 'pennant', 'door', 'helm', 'axe', 'horn'].includes(k)) GEO[k] = grained(GEO[k], { roof: 2, hallRoof: 2, pawnHead: 1 }[k]);

const woods = new Map();
function wood(color, ghost) {
  const key = color + (ghost ? 'g' : '');
  if (!woods.has(key)) {
    woods.set(key, ghost ? new THREE.MeshStandardMaterial({ color, roughness: 0.6, transparent: true, opacity: 0.5, depthWrite: false }) : woodMaterial(color));
  }
  return woods.get(key);
}
const DOOR = new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.8 });
const CANVAS = new THREE.MeshStandardMaterial({ color: '#f3ead2', roughness: 0.9, side: THREE.DoubleSide });
const BLACK_SAIL = new THREE.MeshStandardMaterial({ color: '#1c1c20', roughness: 0.9, side: THREE.DoubleSide });
const PIRATE_HULL = woodMaterial('#3a3330');
const CAMEL = woodMaterial('#d3a464', { roughness: 0.7 });
const RUG = new THREE.MeshStandardMaterial({ color: '#b8322a', roughness: 0.9 });
const RAIDER = woodMaterial('#8a3526');
const IRON = new THREE.MeshStandardMaterial({ color: '#8b9096', roughness: 0.4, metalness: 0.5 });
const HORN = new THREE.MeshStandardMaterial({ color: '#efe3c8', roughness: 0.7 });
const GHOST_ROBBER = new THREE.MeshStandardMaterial({ color: '#2b2b30', transparent: true, opacity: 0.45, depthWrite: false });

// returns the group and, for buildings, where the chimney top is (for smoke)
// flown: a pirate under a sail of its owner's colour (Explorers)
export function shape(kind, color, ghost, flown = false) {
  if (isRealm(kind)) return realmShape(kind, color, ghost);
  if (isFleet(kind)) return fleetShape(kind, color, ghost);
  if (kind === 'metropolis' || kind === 'chase') {
    // for the phone's pictures: a city with its tower; a knight facing the robber
    const g = new THREE.Group();
    if (kind === 'metropolis') g.add(shape('city', color, ghost), realmShape('metro-trade', color, ghost));
    else {
      const man = realmShape('man1a', color, ghost), rob = new THREE.Group(), dark = woodMaterial('#4b4b53', { roughness: 0.42 });
      const body = new THREE.Mesh(GEO.pawnBody, dark), head = new THREE.Mesh(GEO.pawnHead, dark);
      body.castShadow = head.castShadow = true;
      head.position.y = 0.5;
      rob.add(body, head);
      rob.position.set(0.24, 0, -0.1);
      man.position.set(-0.16, 0, 0.08);
      man.rotation.y = 0.7;
      g.add(rob, man);
    }
    return g;
  }
  const m = wood(color, ghost);
  const g = new THREE.Group();
  const add = (geo, x, y, z = 0, mm = m) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); o.castShadow = !ghost; o.receiveShadow = true; g.add(o); return o; };
  let chimney = null;
  if (kind === 'road') add(GEO.road, 0, 0.0375);
  else if (kind === 'settlement') {
    add(GEO.house, 0, 0.075);
    add(GEO.roof, 0, 0.15).rotation.y = Math.PI / 2;
    add(GEO.chimney, 0.06, 0.24, -0.05);
    if (!ghost) add(GEO.door, 0, 0.035, 0.111, DOOR);
    chimney = new THREE.Vector3(0.06, 0.3, -0.05);
  } else if (kind === 'city') {
    add(GEO.hall, 0.05, 0.08);
    add(GEO.hallRoof, 0.05, 0.16).rotation.y = Math.PI / 2;
    add(GEO.tower, -0.12, 0.15);
    add(GEO.towerRoof, -0.12, 0.37).rotation.y = Math.PI / 4;
    add(GEO.chimney, 0.14, 0.26, -0.06);
    if (!ghost) { add(GEO.door, 0.05, 0.035, 0.121, DOOR); add(GEO.door, -0.12, 0.2, 0.076, DOOR).scale.set(0.6, 0.5, 1); }
    chimney = new THREE.Vector3(0.14, 0.32, -0.06);
  } else if (kind === 'bridge') {
    // an arched wooden bridge in the player's colour, the length of a road
    const N = 7;
    for (let i = 0; i < N; i++) {
      const z = (i - (N - 1) / 2) * 0.082, k = z / 0.29, y = 0.03 + 0.075 * (1 - k * k), tilt = (0.15 * k) / 0.29;
      add(GEO.plank, 0, y, z).rotation.x = tilt;
      for (const x of [-0.056, 0.056]) add(GEO.rail, x, y + 0.05, z).rotation.x = tilt;
    }
    for (const z of [-0.2, 0.2]) add(GEO.pier, 0, 0.02, z);
  } else if (kind === 'camel') {
    const c = ghost ? m : CAMEL;
    add(GEO.camelBody, 0, 0.115, 0, c).scale.set(0.75, 0.8, 1.35);
    add(GEO.camelBody, 0, 0.155, -0.005, c).scale.set(0.45, 0.75, 0.5);
    add(GEO.camelNeck, 0, 0.155, 0.075, c).rotation.x = 0.5;
    add(GEO.camelHead, 0, 0.205, 0.11, c);
    for (const x of [-0.022, 0.022]) for (const z of [-0.042, 0.042]) add(GEO.camelLeg, x, 0.043, z, c);
    if (!ghost) add(GEO.rug, 0, 0.142, -0.005, RUG);
    g.scale.setScalar(1.25);
  } else if (kind === 'raider') {
    add(GEO.pawnBody, 0, 0, 0, RAIDER);
    add(GEO.pawnHead, 0, 0.5, 0, HORN);
    add(GEO.helm, 0, 0.51, 0, IRON);
    add(GEO.horn, -0.1, 0.56, 0, HORN).rotation.z = 0.7;
    add(GEO.horn, 0.1, 0.56, 0, HORN).rotation.z = -0.7;
    add(GEO.haft, 0.15, 0.24, 0.04, DOOR);
    add(GEO.axe, 0.19, 0.4, 0.04, IRON);
    g.scale.setScalar(0.62);
  } else if (kind === 'pointer') {
    // on a TV, over a spot being picked with no piece to show: an arrow pointing down
    add(GEO.pointer, 0, 0.16).rotation.x = Math.PI;
  } else if (kind === 'ship' || kind === 'pirate') {
    // the hull in the player's colour with a cream sail; the pirate all in black, bigger
    const pirate = kind === 'pirate';
    const hull = pirate ? (ghost ? GHOST_ROBBER : PIRATE_HULL) : m;
    const sailMat = ghost || (pirate && flown) ? m : pirate ? BLACK_SAIL : CANVAS;
    add(GEO.hull, 0, 0, 0, hull).rotation.y = Math.PI / 2;
    add(GEO.mast, 0, 0.22, 0.01, hull);
    add(GEO.sail, 0, 0.25, 0.035, sailMat);
    add(GEO.pennant, 0, 0.39, 0.01, pirate && !flown ? BLACK_SAIL : m).rotation.y = -Math.PI / 2;
    if (pirate) g.scale.setScalar(2);
  }
  g.userData.chimney = chimney;
  return g;
}

export function createPieces(world, island, fx) {
  const root = new THREE.Group();
  world.scene.add(root);
  const placed = new Map(); // key -> { obj, born, kind, base, landed, nextSmoke }
  const ghosts = [{ obj: null, key: '' }, { obj: null, key: '' }]; // setup shows a settlement and a road

  const robber = new THREE.Group();
  const dark = woodMaterial('#4b4b53', { roughness: 0.42 });
  const body = new THREE.Mesh(GEO.pawnBody, dark); body.castShadow = true;
  const head = new THREE.Mesh(GEO.pawnHead, dark); head.position.y = 0.5; head.castShadow = true;
  robber.add(body, head);
  root.add(robber);
  const hop = { from: null, to: null, start: 0, dur: 0.75, high: 0.9 };
  let taken = 0; // how many cutscenes are moving him themselves, or waiting to
  // the robber's tile goes a little dark
  const shade = new THREE.Mesh(GEO.shade, new THREE.MeshBasicMaterial({ color: '#10141c', transparent: true, opacity: 0.28, depthWrite: false }));
  shade.renderOrder = 1;
  root.add(shade);
  let shadeHex = -1, shadeFrom = 0;

  function put(obj, kind, at, seat = null) {
    if (kind === 'road' || kind === 'bridge') { obj.position.copy(island.edgePos(at, PIECE_Y)); obj.rotation.y = island.edgeAngle(at); }
    else if (kind === 'camel') {
      // walks beside the road, if there is one
      const a = island.edgeAngle(at);
      obj.position.copy(island.edgePos(at, PIECE_Y));
      const side = island.landSide(at);
      obj.position.x += side.x; obj.position.z += side.z;
      obj.rotation.y = a;
    } else if (kind === 'raider') {
      const [hex, i] = at.split('.').map(Number);
      obj.position.copy(island.raiderPos(hex, i));
      obj.rotation.y = i ? 0.5 : -0.3;
    }
    else if (kind === 'merchant') { obj.position.copy(merchantPos(at)); }
    else if (kind === 'caravel') { obj.position.copy(island.berth(at, fleet.boats.filter((b) => b.hex === at && b.berth).map((b) => b.berth), pirateAt.includes(at))); obj.rotation.y = Math.atan2(-obj.position.x, -obj.position.z) + 1.1; }
    // (a settler or a crew bought: over the caravel it goes aboard)
    else if (kind === 'settler' || kind === 'crew') {
      if (typeof at === 'string') { const [hex, i] = at.split('.').map(Number); obj.position.copy(island.crewPos(hex, i)); obj.rotation.y = i * 1.1; } else {
        const b = fleet.boats.find((x) => x.hex === at && x.seat === seat);
        obj.position.copy(b ? b.obj.position : island.hexPos(at, 0));
        obj.position.y = 0.42;
      }
    }
    else if (kind === 'ship') { obj.position.copy(island.shipPos(at)); obj.rotation.y = island.edgeAngle(at); }
    else obj.position.copy(island.vertexPos(at, PIECE_Y));
  }

  // Explorers: the caravels, and who has crews ashore. hex -> [seat, ...]: a place each, kept
  // for as long as they stay
  const fleet = createFleet(world, root, island, fx);
  let pirateAt = [];
  const camps = {};
  function wantCrews(state, want) {
    const now = {};
    for (const [h, band] of Object.entries(state.lairs || {})) now[h] = Object.entries(band).flatMap(([k, n]) => Array(n).fill(+k));
    for (const [h, seats] of Object.entries(state.friends || {})) now[h] = seats.slice();
    for (const h of Object.keys(camps)) if (!now[h]) delete camps[h];
    for (const [h, list] of Object.entries(now)) {
      const old = camps[h] || [], left = list.slice();
      const kept = old.map((k) => { const i = left.indexOf(k); if (i < 0) return null; left.splice(i, 1); return k; });
      for (const k of left) { const gap = kept.indexOf(null); if (gap < 0) kept.push(k); else kept[gap] = k; }
      camps[h] = kept;
      kept.forEach((k, i) => { if (k !== null) want.set(`crew:${h}.${i}:${k}`, { kind: 'crew', at: `${h}.${i}`, seat: k }); });
    }
  }

  // the merchant's tent: in front of the number, clear of the robber beside it
  const merchantPos = (hex) => island.merchantPos(hex, TILE_H - 0.05);
  // Cities & Knights: the barbarians' ship (made when the game has one)
  let voyage = null;

  // tiles the raiders have overrun (Barbarian raids) are scorched red
  const scorch = new Map();
  const SCORCH = new THREE.MeshBasicMaterial({ color: '#7a1408', transparent: true, opacity: 0.36, depthWrite: false });
  function syncScorch(state) {
    const now = new Set(Object.keys(state.raids || {}).filter((h) => window.RULES.overrun(state, h)));
    for (const [h, o] of scorch) if (!now.has(h)) { root.remove(o); scorch.delete(h); }
    for (const h of now) {
      if (scorch.has(h)) continue;
      const o = new THREE.Mesh(GEO.shade, SCORCH);
      o.renderOrder = 1;
      o.position.copy(island.hexPos(+h, TILE_H - 0.036));
      root.add(o);
      scorch.set(h, o);
    }
  }

  // the pirates: off the board until a 7 sends one somewhere, then he sails over. Seafarers
  // has one, all in black (key 'all'); in Explorers every seat has its own, under a sail in
  // its colour. Their tiles go dark (or that colour) too, so they can be seen from high up.
  const pirates = new Map(); // key -> { obj, shade, from, to, start, dur }
  function pirateShip(key, color) {
    const had = pirates.get(key);
    if (had && had.color === color) return had;
    if (had) root.remove(had.obj, had.shade);
    const obj = shape('pirate', color || '#222', false, !!color);
    const shade = new THREE.Mesh(GEO.shade, new THREE.MeshBasicMaterial({ color: color || '#0a0d14', transparent: true, opacity: color ? 0.38 : 0.3, depthWrite: false }));
    shade.renderOrder = 1;
    obj.visible = shade.visible = false;
    root.add(obj, shade);
    const p = { obj, shade, color, from: null, to: null, start: 0, dur: 1.6 };
    pirates.set(key, p);
    return p;
  }
  let sailWait = 0; // a cutscene can ask the next voyage to wait for the camera
  const pirateSpot = (hex) => island.hexPos(hex, -0.07);

  // draw the state's buildings and roads. New ones drop in, unless instant (a resumed game).
  // a cutscene builds these itself: they arrive hidden, with no drop, and it reveals them
  const claims = new Set();
  function claim(kind, at) { claims.add(`${kind}:${at}`); }

  // what Cities & Knights has on the board
  function wantRealm(state, want) {
    for (const [v, m] of Object.entries(state.men || {})) want.set(`man${m.level}${m.active ? 'a' : 'r'}:${v}:${m.seat}`, { kind: `man${m.level}${m.active ? 'a' : 'r'}`, at: +v, seat: m.seat });
    for (const [v, b] of Object.entries(state.buildings)) if (b.wall) want.set(`wall:${v}:${b.seat}`, { kind: 'wall', at: +v, seat: b.seat });
    for (const [t, x] of Object.entries(state.metro || {})) if (x && state.buildings[x.v]) want.set(`metro-${t}:${x.v}:${x.seat}`, { kind: `metro-${t}`, at: x.v, seat: x.seat });
    if (state.merchant) want.set(`merchant:${state.merchant.hex}:${state.merchant.seat}`, { kind: 'merchant', at: state.merchant.hex, seat: state.merchant.seat });
  }

  function sync(state, colors, instant = false) {
    const want = new Map();
    for (const [e, seat] of Object.entries(state.roads)) {
      const kind = state.bridges && state.bridges[e] !== undefined ? 'bridge' : 'road';
      want.set(`${kind}:${e}:${seat}`, { kind, at: +e, seat });
    }
    for (const e of state.camels || []) want.set(`camel:${e}:-`, { kind: 'camel', at: e, seat: null });
    for (const [h, n] of Object.entries(state.raids || {})) for (let k = 0; k < n; k++) want.set(`raider:${h}.${k}:-`, { kind: 'raider', at: `${h}.${k}`, seat: null });
    syncScorch(state);
    for (const [e, seat] of Object.entries(state.ships || {})) want.set(`ship:${e}:${seat}`, { kind: 'ship', at: +e, seat });
    for (const [v, b] of Object.entries(state.buildings)) want.set(`${b.kind}:${v}:${b.seat}`, { kind: b.kind, at: +v, seat: b.seat });
    if (state.caravels) wantCrews(state, want);
    if (state.men) {
      wantRealm(state, want);
      if (!voyage) voyage = createVoyage(world, root, window.BOARD.graph(state.board.size).reach, fx);
      voyage.sync(state.ship, instant);
    }
    const left = []; // knights that are gone from where they stood: moved, or changed there
    for (const [k, p] of placed) if (!want.has(k)) { root.remove(p.obj); placed.delete(k); if (p.man) left.push(p); }
    const fresh = [];
    const now = world.time;
    let i = 0;
    for (const [k, w] of want) {
      if (placed.has(k)) continue;
      const obj = shape(w.kind, colors[w.seat] || '#999', false);
      put(obj, w.kind, w.at);
      const base = obj.position.y;
      const claimed = !instant && claims.delete(`${w.kind}:${w.at}`);
      if (claimed) obj.visible = false;
      // a few new at once (setup's pair) land one after the other
      const born = instant || claimed ? now - 10 : now + 0.12 * i++;
      root.add(obj);
      const man = w.kind.startsWith('man') ? w : null;
      // a knight that woke, stood down or rose a rank changes where it stands; one that moved walks over
      const was = man && !instant && (left.find((p) => p.man.at === w.at && p.man.seat === w.seat) || left.find((p) => p.man.seat === w.seat && p.man.kind[3] === w.kind[3] && !want.has(`${p.man.kind}:${p.man.at}:${p.man.seat}`)));
      if (was) {
        left.splice(left.indexOf(was), 1);
        placed.set(k, { obj, born: now, kind: w.kind, base, landed: true, man, step: { from: was.obj.position.clone(), to: obj.position.clone(), start: now, dur: was.man.at === w.at ? 0.4 : 0.9 } });
        obj.position.copy(was.obj.position);
        fresh.push(w);
        continue;
      }
      if (!instant && !claimed) obj.position.y = base + 1.4;
      placed.set(k, { obj, born, kind: w.kind, base, landed: instant || claimed, thumped: claimed, nextSmoke: now + Math.random() * 2, phase: Math.random() * 6, man });
      fresh.push(w);
    }
    if (fresh.length) world.wake(1.2);
    pirateAt = state.pirates ? Object.values(state.pirates) : [state.board.pirate];
    if (state.caravels) { fleet.sync(state, colors, instant); island.setShoals(state.shoals); }
    // the pirates
    const out = state.pirates || (state.board.pirate === null || state.board.pirate === undefined ? {} : { all: state.board.pirate });
    for (const [key, p] of pirates) if (!(key in out)) { p.obj.visible = p.shade.visible = false; p.to = p.from = null; }
    for (const [key, hex] of Object.entries(out)) {
      const p = pirateShip(key, state.pirates ? colors[key] : null), to = pirateSpot(hex);
      if (instant) { p.obj.visible = true; p.obj.position.copy(to); p.to = to; p.from = null; continue; }
      if (p.obj.visible && p.to && p.to.equals(to)) continue;
      // the first time he sails in from beyond the edge of the board
      const from = p.obj.visible && p.to ? p.obj.position.clone() : to.clone().add(new THREE.Vector3(to.x >= 0 ? 4 : -4, 0, 0));
      p.obj.visible = true;
      if (!p.from) p.obj.position.copy(from);
      p.from = from; p.to = to; p.start = now + sailWait;
      sailWait = 0;
      world.wake(p.start - now + p.dur + 0.5);
    }
    // (Explorers has no robber)
    robber.visible = state.board.robber !== null;
    if (!robber.visible) { hop.to = null; shadeHex = -1; return fresh; }
    const target = island.robberPos(state.board.robber, TILE_H - 0.05);
    if (!hop.to || instant) { robber.position.copy(target); hop.to = target.clone(); hop.from = null; setShade(state.board.robber, true); }
    else if (taken) { hop.from = null; hop.to = target.clone(); }
    else if (!hop.to.equals(target)) {
      hop.from = robber.position.clone(); hop.to = target.clone(); hop.start = now; hop.hex = state.board.robber;
      world.wake(hop.start - now + hop.dur + 0.5);
    }
    return fresh;
  }

  function setShade(hex, instant) {
    shadeHex = hex;
    shade.position.copy(island.hexPos(hex, TILE_H - 0.045));
    shadeFrom = instant ? -10 : world.time;
  }

  function showGhost(kind, at, color, slot = 0, seat = null) {
    // slots 0-1: the actor's piece (setup: a settlement and its road); 2+: one per seat
    // placing in the building window between turns
    if (!ghosts[slot]) ghosts[slot] = { obj: null, key: '' };
    const ghost = ghosts[slot];
    const key = kind ? `${kind}:${at}:${color}` : '';
    if (key === ghost.key) return;
    if (ghost.obj) root.remove(ghost.obj);
    ghost.obj = null;
    ghost.key = key;
    if (!kind || at === null || at === undefined) return;
    if (kind === 'pirate') {
      ghost.obj = shape('pirate', '#222', true);
      ghost.obj.position.copy(pirateSpot(at));
    } else if (kind === 'robber') {
      const g = new THREE.Group();
      const b = new THREE.Mesh(GEO.pawnBody, GHOST_ROBBER), h = new THREE.Mesh(GEO.pawnHead, GHOST_ROBBER);
      h.position.y = 0.5;
      g.add(b, h);
      g.position.copy(island.robberPos(at, TILE_H - 0.05));
      ghost.obj = g;
    } else {
      ghost.obj = shape(kind, color, true);
      put(ghost.obj, kind, at, seat);
    }
    ghost.base = ghost.obj.position.y;
    root.add(ghost.obj);
    world.wake(0.3);
  }

  // On a TV a piece being aimed from a phone is held up over its spot, solid, with a thread down
  // to the board. It glides from spot to spot and leans the way the thumb pulls it.
  // pull(): [x, z] on the board
  const helds = [];
  const HIGH = 0.36;
  const thread = new THREE.CylinderGeometry(0.008, 0.008, 1, 6);
  const threadMat = new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0.7, depthWrite: false });
  function hold(kind, at, color, slot, pull) {
    const h = helds[slot];
    if (h && (h.kind !== kind || h.color !== color)) { root.remove(h.obj, h.line); helds[slot] = null; }
    if (!kind) return;
    const to = new THREE.Object3D();
    if (kind === 'robber') to.position.copy(island.robberPos(at, TILE_H - 0.05));
    else if (kind === 'pirate') to.position.copy(pirateSpot(at));
    else if (kind === 'pointer') to.position.copy(at);
    else put(to, kind, at, slot);
    let x = helds[slot];
    if (!x) {
      let obj;
      if (kind === 'robber') { obj = robber.clone(); obj.rotation.set(0, 0, 0); obj.scale.setScalar(1); obj.visible = true; } else obj = shape(kind, color || '#ffcf6b', false);
      x = helds[slot] = { kind, color, obj, line: new THREE.Mesh(thread, threadMat), at: (h ? h.at : to.position).clone(), turn: to.rotation.y };
      root.add(obj, x.line);
    }
    x.to = to;
    x.pull = pull;
    world.wake(1);
  }
  const frameHeld = (t, dt) => {
    for (const x of helds) {
      if (!x) continue;
      const k = 1 - Math.exp(-dt / 0.07), [px, pz] = x.pull(), n = Math.hypot(px, pz) || 1, lean = Math.min(0.2, n * 0.35) / n;
      x.at.lerp(x.to.position, k);
      // (a road looks the same from both ends, so it takes the shorter way round)
      let d = x.to.rotation.y - x.turn;
      d -= Math.PI * Math.round(d / Math.PI);
      x.turn += d * k;
      const up = HIGH + Math.sin(t * 3) * 0.03;
      x.obj.position.set(x.at.x + px * lean, x.at.y + up, x.at.z + pz * lean);
      x.obj.rotation.y = x.turn;
      x.line.position.set(x.at.x, x.at.y + up / 2, x.at.z);
      x.line.scale.y = up;
      world.wake(0.2);
    }
  };

  const smokeAt = new THREE.Vector3();
  const off = world.onFrame((t, dt) => {
    frameHeld(t, dt);
    fleet.frame(t, dt);
    if (voyage) voyage.frame(t);
    for (const p of placed.values()) {
      if (p.step) {
        const a = Math.min(1, (t - p.step.start) / p.step.dur);
        p.obj.position.lerpVectors(p.step.from, p.step.to, a);
        p.obj.position.y += Math.sin(a * Math.PI) * (p.step.dur < 0.5 ? 0.14 : 0.45);
        if (a >= 1) { p.step = null; if (fx) fx.dust(p.obj.position, 6); }
        continue;
      }
      if (!p.landed) {
        // falls a little askew, lands on one end, squashes, hops once and settles
        const FALL = 0.4, a = (t - p.born) / FALL;
        if (a < 0) continue;
        const turn = p.tip || (p.tip = [(p.phase % 1 - 0.5) * 0.7, (p.phase * 7 % 1 - 0.5) * 0.7]);
        const wood = (k) => p.obj.rotation.set(turn[0] * k, p.obj.rotation.y, turn[1] * k, 'YXZ');
        if (a < 1) { p.obj.position.y = p.base + 1.4 * (1 - a * a); wood(1 - a * 0.6); continue; }
        const b = (t - p.born - FALL) / 0.42;
        if (b < 1) {
          p.obj.position.y = p.base + (b < 0.7 ? 4 * (b / 0.7) * (1 - b / 0.7) * 0.075 : 4 * ((b - 0.7) / 0.3) * (1 - (b - 0.7) / 0.3) * 0.014);
          wood(b < 0.7 ? 0.4 * (1 - b / 0.7) * Math.cos(b * 9) : 0);
          const sq = 0.2 * Math.exp(-b * 6) * Math.cos(b * 16);
          p.obj.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
          if (!p.thumped) { p.thumped = true; if (fx) fx.dust(p.obj.position, p.kind === 'road' ? 7 : 9); }
          continue;
        }
        p.obj.position.y = p.base;
        wood(0);
        p.obj.scale.set(1, 1, 1);
        p.landed = true;
      }
      // ships rock on the waves
      if (p.kind === 'ship') { p.obj.position.y = p.base + Math.sin(t * 1.7 + p.phase) * 0.012; p.obj.rotation.z = Math.sin(t * 1.3 + p.phase) * 0.06; }
      // chimney smoke from settlements and cities
      const c = p.obj.userData.chimney;
      if (c && fx && p.obj.visible && t >= p.nextSmoke) {
        p.nextSmoke = t + (p.kind === 'city' ? 0.9 : 1.4) + Math.random() * 0.6;
        smokeAt.copy(c).applyMatrix4(p.obj.matrixWorld);
        fx.puff(smokeAt, { vx: 0.04, vz: -0.02, vy: 0.16, life: 2.6, from: 0.04, to: 0.2, alpha: 0.45 });
      }
    }
    for (const ghost of ghosts) if (ghost.obj) ghost.obj.position.y = ghost.base + 0.04 + Math.sin(t * 4) * 0.03;
    if (hop.from && t >= hop.start) {
      const a = Math.min(1, (t - hop.start) / hop.dur);
      robber.position.lerpVectors(hop.from, hop.to, a);
      robber.position.y += Math.sin(a * Math.PI) * hop.high;
      robber.rotation.y = a * Math.PI * 2;
      if (a >= 1) {
        hop.from = null;
        robber.rotation.y = 0;
        if (fx) fx.dust(robber.position, 10, '#cfc6b4');
        setShade(hop.hex, false);
      }
    }
    // a pirate sails across, then rides the swell
    for (const { 1: p } of pirates) {
      if (!p.obj.visible) continue;
      if (p.from && t >= p.start) {
        const a = Math.min(1, (t - p.start) / p.dur);
        const e = a < 0.5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2;
        p.obj.position.lerpVectors(p.from, p.to, e);
        const dx = p.to.x - p.from.x, dz = p.to.z - p.from.z;
        if (dx || dz) p.obj.rotation.y = Math.atan2(dx, dz) + Math.PI; // (her bow is at -z)
        p.shade.visible = false;
        if (a >= 1) { p.from = null; if (fx) fx.dust(p.obj.position, 8, '#ffffff'); }
      } else if (!p.from) {
        p.obj.position.y = p.to.y + Math.sin(t * 1.2) * 0.015;
        p.shade.visible = true;
        p.shade.position.set(p.to.x, -0.04, p.to.z);
      }
      p.obj.rotation.z = Math.sin(t * 1.1) * 0.05;
    }
    // the shade fades in on the robber's tile
    shade.material.opacity = 0.28 * Math.min(1, (t - shadeFrom) / 0.5);
    shade.visible = shadeHex >= 0;
  });

  function dispose() { off(); world.scene.remove(root); }

  // the placed piece of a kind at a spot (cutscenes lift and light them)
  function find(kind, at) {
    for (const [k, p] of placed) if (k.startsWith(`${kind}:${at}:`)) return p.obj;
    return null;
  }
  // every placed piece of one seat
  function ofSeat(seat) {
    const out = [];
    for (const [k, p] of placed) if (k.endsWith(`:${seat}`)) out.push({ kind: p.kind, obj: p.obj });
    return out.concat(fleet.ofSeat(seat));
  }
  // the pirate's next voyage waits `wait` seconds (a cutscene's camera gets there first);
  // a voyage already waiting starts at world time t instead
  function pirateWait(wait) { sailWait = wait; }
  function pirateStart(t) { for (const { 1: p } of pirates) if (p.from && world.time < p.start) { p.start = t; world.wake(t - world.time + p.dur + 0.5); } }
  // a cutscene takes the robber to a tile itself. Hands back what to call when he lands
  // (true) and when the scene is over (either way: it leaves him standing there)
  function robberTake(hex) {
    taken++;
    let held = true, landed = false;
    return (down) => {
      if (down && !landed) { landed = true; setShade(hex, false); return; }
      if (!held) return;
      held = false;
      taken--;
      robber.position.copy(island.robberPos(hex, TILE_H - 0.05));
      if (!landed) setShade(hex, false);
    };
  }

  return { get voyage() { return voyage; }, claim, sync, fleet, ghost: showGhost, hold, robber, pirateWait, pirateStart, dispose, find, ofSeat, robberTake };
}
