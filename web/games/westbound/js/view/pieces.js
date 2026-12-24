// Westbound — the painted wooden pieces: track, towns, trains, covered wagons and the outlaw, the
// see-through "ghost" that shows where one is about to go, and the piece a TV holds up over its spot.
// New pieces drop onto the board with a bounce and a puff of dust. Trains and wagons travel the way
// they were sent, corner by corner, and a town goes up when its wagon gets there.
import * as THREE from '../vendor/three.module.min.js';
import { TILE_H, PIECE_Y } from './map.js';
import { shape, GEO } from './shapes.js';

const G = window.BOARD.GRAPH;

const MARCH = { train: 0.3, settler: 0.42 }; // seconds a corner

export function createPieces(world, map, fx) {
  const root = new THREE.Group();
  world.scene.add(root);
  const placed = new Map();   // key -> { obj, born, kind, base, landed }
  const units = new Map();    // id -> { obj, unit, at, trip }
  const arriving = new Map(); // corner -> when the wagon that founds a town there arrives
  const coming = new Map();   // corner -> when the train that is on its way passes it
  const ghosts = [];
  let state = null, colors = [];

  const outlaw = shape('outlaw', '#222');
  root.add(outlaw);
  const hop = { from: null, to: null, start: 0, dur: 0.75 };
  let taken = 0; // how many cutscenes are moving him themselves, or waiting to
  const shade = new THREE.Mesh(GEO.shade, new THREE.MeshBasicMaterial({ color: '#10141c', transparent: true, opacity: 0.3, depthWrite: false }));
  shade.renderOrder = 1;
  root.add(shade);
  let shadeFrom = 0;
  function setShade(hex, instant) { shade.position.copy(map.hexPos(hex, TILE_H - 0.045)); shadeFrom = instant ? -10 : world.time; }

  // ---- where a train or a wagon stands --------------------------------------------------------------
  // On a bare corner it stands on the corner. At a town it waits just outside, a train on the track.
  // Several at one corner each take their own way in.
  function berth(unit) {
    const v = G.vertices[unit.at], here = state.units.filter((u) => u.at === unit.at), i = here.findIndex((u) => u.id === unit.id);
    const city = !!state.cities[unit.at] || !!window.BOARD.SITES[unit.at];
    let ways = v.edges.map((e, k) => ({ e, to: G.vertices[v.adj[k]] }));
    if (unit.kind === 'train') { const on = ways.filter((w) => state.rails[w.e] !== undefined); if (on.length) ways = on; } else { const off = ways.filter((w) => state.rails[w.e] === undefined); if (off.length) ways = off; }
    ways.sort((a, b) => (state.rails[b.e] === unit.seat) - (state.rails[a.e] === unit.seat) || a.to.x - b.to.x);
    const w = ways[Math.max(0, i) % ways.length], dx = w.to.x - v.x, dy = w.to.y - v.y, round = Math.floor(Math.max(0, i) / ways.length);
    const out = city || i > 0 ? 0.47 + round * 0.3 : 0;
    const p = map.vertexPos(unit.at, height(unit.kind, unit.kind === 'train' && state.rails[w.e] !== undefined));
    p.x += dx * out; p.z += dy * out;
    return { p, turn: Math.atan2(dx, dy) };
  }
  const height = (kind, onTrack) => PIECE_Y + (onTrack ? 0.085 : 0);

  function put(obj, kind, at) {
    if (kind === 'rail') { obj.position.copy(map.edgePos(at, PIECE_Y)); obj.rotation.y = map.edgeAngle(at); }
    else if (kind === 'crate') {
      const [v, i] = String(at).split('.').map(Number);
      obj.position.copy(map.vertexPos(v, PIECE_Y)); // beside the town, to the right of it
      obj.position.x += 0.3; obj.position.z -= 0.12 * i + 0.02;
      obj.rotation.y = 0.3 + i;
    } else if (kind === 'outlaw') obj.position.copy(map.outlawPos(at));
    else if (kind === 'train' || kind === 'settler') { obj.position.copy(map.vertexPos(at, PIECE_Y + (kind === 'train' ? 0.085 : 0))); }
    else { obj.position.copy(map.vertexPos(at, PIECE_Y)); if (kind === 'city') obj.position.y += 0.02; }
  }

  // Send a unit along its way (rules' 'move'). It is on the road until travel's end, whatever the
  // state says; returns how many seconds that takes.
  function travel(e) {
    const x = units.get(e.id);
    if (!x) return 0;
    const pts = e.path.map((v) => map.vertexPos(v, x.obj.position.y)), dur = 0.35 + (e.path.length - 1) * MARCH[e.kind];
    pts[0] = x.obj.position.clone();
    x.trip = { pts, start: world.time, dur, to: e.path[e.path.length - 1], puff: 0 };
    if (e.kind === 'train') e.path.forEach((v, i) => coming.set(v, world.time + dur * i / (e.path.length - 1)));
    if (e.kind === 'settler' && window.BOARD.SITES[x.trip.to]) arriving.set(x.trip.to, world.time + dur);
    world.wake(dur + 1);
    return dur;
  }

  // draw the state. New pieces drop in, unless instant (a resumed game)
  function sync(s, cols, instant = false) {
    state = s; colors = cols;
    const want = new Map(), now = world.time;
    for (const [e, seat] of Object.entries(s.rails)) want.set(`rail:${e}:${seat}`, { kind: 'rail', at: +e, seat });
    for (const [v, c] of Object.entries(s.cities)) {
      want.set(`city:${v}:${c.seat}`, { kind: 'city', at: +v, seat: c.seat });
      for (let i = 0; i < Math.min(3, c.goods); i++) want.set(`crate:${v}.${i}:`, { kind: 'crate', at: `${v}.${i}`, seat: null });
    }
    for (const [k, p] of placed) if (!want.has(k)) { root.remove(p.obj); placed.delete(k); }
    let i = 0;
    for (const [k, w] of want) {
      if (placed.has(k)) continue;
      const obj = shape(w.kind, w.seat === null ? '#b9b2a3' : colors[w.seat] || '#b9b2a3', false);
      put(obj, w.kind, w.at);
      const base = obj.position.y, wait = w.kind === 'city' && arriving.has(w.at) ? Math.max(0, arriving.get(w.at) - now) : w.kind === 'crate' ? Math.max(0.2, (coming.get(+w.at.split('.')[0]) || 0) - now) : 0;
      arriving.delete(w.at);
      const born = instant ? now - 10 : now + wait + 0.12 * i++;
      root.add(obj);
      if (!instant) { obj.position.y = base + 1.5; obj.visible = false; }
      placed.set(k, { obj, born, kind: w.kind, at: w.at, seat: w.seat, base, landed: instant, nextSmoke: now + Math.random() * 3, phase: Math.random() * 6 });
      world.wake(wait + 1.6);
    }
    // trains and wagons
    const live = new Set(s.units.map((u) => u.id));
    for (const [id, x] of units) if (!live.has(id)) { if (x.trip) x.gone = true; else { root.remove(x.obj); units.delete(id); } }
    for (const u of s.units) {
      const aboard = u.kind === 'train' && s.seats[u.seat].ready > 0;
      let x = units.get(u.id);
      if (!x || x.aboard !== aboard) {
        const obj = shape(u.kind, colors[u.seat] || '#999', false, aboard);
        if (x) { obj.position.copy(x.obj.position); obj.rotation.copy(x.obj.rotation); root.remove(x.obj); x.obj = obj; x.aboard = aboard; }
        else { x = { obj, id: u.id, aboard, born: instant ? -10 : now, phase: Math.random() * 6 }; units.set(u.id, x); obj.visible = instant; const b = berth(u); obj.position.copy(b.p); obj.rotation.y = b.turn; world.wake(1.5); }
        root.add(obj);
      }
      x.seat = u.seat; x.kind = u.kind;
      x.home = berth(u);
      world.wake(0.6);
    }
    const target = map.outlawPos(s.board.outlaw);
    if (!hop.to || instant) { outlaw.position.copy(target); hop.to = target.clone(); hop.from = null; setShade(s.board.outlaw, true); }
    else if (taken) { hop.from = null; hop.to = target.clone(); }
    else if (!hop.to.equals(target)) { Object.assign(hop, { from: outlaw.position.clone(), to: target.clone(), start: now, hex: s.board.outlaw }); world.wake(hop.dur + 0.5); }
  }

  function ghost(kind, at, color, slot = 0) {
    const was = ghosts[slot] || (ghosts[slot] = { obj: null, key: '' }), key = kind ? `${kind}:${at}:${color}` : '';
    if (key === was.key) return;
    if (was.obj) root.remove(was.obj);
    was.obj = null; was.key = key;
    if (!kind || at === null || at === undefined) return;
    was.obj = shape(kind, kind === 'outlaw' ? '#2b2b30' : color, true);
    put(was.obj, kind, at);
    was.base = was.obj.position.y;
    root.add(was.obj);
    world.wake(0.3);
  }

  // On a TV a piece being aimed from a phone is held up over its spot, solid, with a thread down to
  // the board. It glides from spot to spot and leans the way the thumb pulls it. pull(): [x, z]
  const HIGH = 0.42, thread = new THREE.CylinderGeometry(0.01, 0.01, 1, 6), threadMat = new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0.7, depthWrite: false });
  let held = null;
  function hold(kind, at, color, pull) {
    if (held && (held.kind !== kind || held.color !== color)) { root.remove(held.obj, held.line); if (!kind) held = null; }
    if (!kind) return;
    const to = new THREE.Object3D();
    put(to, kind, at);
    if (!held || held.kind !== kind || held.color !== color) {
      held = { kind, color, obj: shape(kind, color, false), line: new THREE.Mesh(thread, threadMat), at: (held ? held.at : to.position).clone(), turn: to.rotation.y };
      root.add(held.obj, held.line);
    }
    Object.assign(held, { to, pull });
    world.wake(1);
  }
  function frameHeld(t, dt) {
    if (!held) return;
    const x = held, k = 1 - Math.exp(-dt / 0.07), [px, pz] = x.pull(), n = Math.hypot(px, pz) || 1, lean = Math.min(0.24, n * 0.35) / n;
    x.at.lerp(x.to.position, k);
    let d = x.to.rotation.y - x.turn;
    d -= Math.PI * Math.round(d / Math.PI); // (track looks the same from both ends: the shorter way round)
    x.turn += d * k;
    const up = HIGH + Math.sin(t * 3) * 0.03;
    x.obj.position.set(x.at.x + px * lean, x.at.y + up, x.at.z + pz * lean);
    x.obj.rotation.y = x.turn;
    x.line.position.set(x.at.x, x.at.y + up / 2, x.at.z);
    x.line.scale.y = up;
    world.wake(0.2);
  }

  // the falling, squashing landing of a new piece; true while it lasts
  function drop(p, t) {
    const FALL = 0.4, a = (t - p.born) / FALL;
    if (a < 0) return;
    p.obj.visible = true;
    const turn = p.tip || (p.tip = [(p.phase % 1 - 0.5) * 0.7, (p.phase * 7 % 1 - 0.5) * 0.7]);
    const tilt = (k) => p.obj.rotation.set(turn[0] * k, p.obj.rotation.y, turn[1] * k, 'YXZ');
    if (a < 1) { p.obj.position.y = p.base + 1.5 * (1 - a * a); tilt(1 - a * 0.6); return; }
    const b = (t - p.born - FALL) / 0.42;
    if (b < 1) {
      p.obj.position.y = p.base + (b < 0.7 ? 4 * (b / 0.7) * (1 - b / 0.7) * 0.075 : 4 * ((b - 0.7) / 0.3) * (1 - (b - 0.7) / 0.3) * 0.014);
      tilt(b < 0.7 ? 0.4 * (1 - b / 0.7) * Math.cos(b * 9) : 0);
      const sq = 0.2 * Math.exp(-b * 6) * Math.cos(b * 16);
      p.obj.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      if (!p.thumped) { p.thumped = true; if (fx) fx.dust(p.obj.position, p.kind === 'city' ? 10 : 6); }
      return;
    }
    p.obj.position.y = p.base;
    tilt(0);
    p.obj.scale.set(1, 1, 1);
    p.landed = true;
  }

  const at = new THREE.Vector3(), ahead = new THREE.Vector3();
  // a point some way (0..1) along a trip
  const along = (pts, k, out) => { const n = pts.length - 1, f = Math.max(0, Math.min(0.99999, k)) * n, i = Math.floor(f); return out.lerpVectors(pts[i], pts[i + 1], f - i); };
  const off = world.onFrame((t, dt) => {
    frameHeld(t, dt);
    for (const p of placed.values()) {
      if (!p.landed) { drop(p, t); continue; }
      const c = p.obj.userData.chimney;
      if (c && fx && p.obj.visible && p.seat !== null && t >= p.nextSmoke) {
        p.nextSmoke = t + 2 + Math.random() * 1.6;
        fx.puff(at.copy(c).applyMatrix4(p.obj.matrixWorld), { vx: 0.04, vz: -0.02, vy: 0.16, life: 2.4, from: 0.04, to: 0.18, alpha: 0.4 });
      }
    }
    for (const [id, x] of units) {
      const trip = x.trip;
      if (trip) {
        const a = (t - trip.start) / trip.dur, e = a < 0.5 ? 2 * a * a : 1 - (-2 * a + 2) ** 2 / 2;
        if (a < 1) {
          along(trip.pts, e, at); along(trip.pts, e + 0.06 / trip.pts.length, ahead);
          x.obj.position.copy(at);
          let d = Math.atan2(ahead.x - at.x, ahead.z - at.z) - x.obj.rotation.y;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          if (e < 0.99) x.obj.rotation.y += d * Math.min(1, dt * 12);
          if (x.kind === 'settler') { x.obj.position.y += Math.abs(Math.sin(t * 11)) * 0.018; x.obj.rotation.z = Math.sin(t * 9) * 0.05; }
          if (fx && t > trip.puff) {
            trip.puff = t + (x.kind === 'train' ? 0.09 : 0.16);
            if (x.kind === 'train') fx.puff(at.copy(x.obj.userData.stack).applyMatrix4(x.obj.matrixWorld), { vy: 0.35, life: 1.3, from: 0.06, to: 0.34, alpha: 0.7, color: '#f4f1ea' });
            else fx.puff(x.obj.position.clone().setY(PIECE_Y + 0.04), { vy: 0.05, life: 0.8, from: 0.05, to: 0.16, alpha: 0.5, color: '#d9c49b' });
          }
          world.wake(0.2);
          continue;
        }
        x.trip = null;
        x.obj.rotation.z = 0;
        if (x.gone) { root.remove(x.obj); units.delete(id); continue; }
      }
      if (!x.landed) {
        // it rolls up out of its town, growing into place
        const a = Math.min(1, (t - x.born) / 0.45), k = 1 + 2.2 * (a - 1) ** 3 + 1.2 * (a - 1) ** 2;
        x.obj.visible = true;
        x.size = x.size || x.obj.scale.x;
        x.obj.scale.setScalar(Math.max(0.01, k) * x.size);
        if (a >= 1) { x.landed = true; x.obj.scale.setScalar(x.size); }
        world.wake(0.2);
      }
      // settle where it waits (someone else may have come or gone)
      if (x.home && x.obj.position.distanceToSquared(x.home.p) > 1e-6) {
        const k = 1 - Math.exp(-dt / 0.12);
        x.obj.position.lerp(x.home.p, k);
        let d = x.home.turn - x.obj.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        x.obj.rotation.y += d * k;
        world.wake(0.2);
      }
    }
    for (const g of ghosts) if (g && g.obj) g.obj.position.y = g.base + 0.04 + Math.sin(t * 4) * 0.03;
    if (hop.from) {
      const a = Math.min(1, (t - hop.start) / hop.dur);
      outlaw.position.lerpVectors(hop.from, hop.to, a);
      outlaw.position.y += Math.sin(a * Math.PI) * 0.9;
      outlaw.rotation.y = a * Math.PI * 2;
      if (a >= 1) { hop.from = null; outlaw.rotation.y = 0; if (fx) fx.dust(outlaw.position, 10, '#cfc6b4'); setShade(hop.hex, false); }
    }
    shade.material.opacity = 0.3 * Math.min(1, (t - shadeFrom) / 0.5);
  });

  function dispose() { off(); world.scene.remove(root); }
  const find = (kind, v) => { for (const p of placed.values()) if (p.kind === kind && p.at === v) return p.obj; return null; };
  const ofSeat = (seat) => [...placed.values()].filter((p) => p.seat === seat).map((p) => ({ kind: p.kind, obj: p.obj })).concat([...units.values()].filter((x) => x.seat === seat).map((x) => ({ kind: x.kind, obj: x.obj })));
  // a cutscene takes the outlaw to a tile itself. Hands back what to call when he lands (true) and
  // when the scene is over (either way it leaves him standing there)
  function outlawTake(hex) {
    taken++;
    let mine = true, landed = false;
    return (down) => {
      if (down && !landed) { landed = true; setShade(hex, false); return; }
      if (!mine) return;
      mine = false;
      taken--;
      outlaw.position.copy(map.outlawPos(hex));
      if (!landed) setShade(hex, false);
    };
  }
  return { sync, travel, ghost, hold, outlaw, outlawTake, find, ofSeat, dispose, unit: (id) => (units.get(id) || {}).obj || null };
}
