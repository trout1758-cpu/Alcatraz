// Settlers — cutscenes: short moments on the tablet for the big events.
//   robber(hex, seat)                the camera drops to the tile, the robber leaps in and slams down
//   longest(seat, from, edges)       a sweep along the winning road, each piece lifting in turn
//   army(seat, from, knights)        the player's knights march toward the robber
//   win(seat, done)                  a slow turn round the island, the winner's pieces dance, fireworks
//   discover(seat, hex, terrain, token, gains)   Seafarers: the fog blows off a tile and it rises from the sea
//   attack(ev, by)                  Cities & Knights: the barbarians land and meet the active knights
//   pirate(hex, seat)                Seafarers: the pirate's ship sails to its new tile
// One plays at a time; later ones wait in line. A tap anywhere skips the one playing.
// While a scene plays it borrows the camera (camera.hold / takeBack) and asks the
// referee to hold the CPUs, so nobody's move happens off screen.
import * as THREE from '../vendor/three.module.min.js';
import { woodMaterial, grained } from './grain.js';
import { TILE_H, PIECE_Y } from './island.js';
import { shape } from './pieces.js';

const NORMAL = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // [x, z] toward each edge, as in rig.js
const ROT = [0, 90, 180, -90];                      // a caption turned to face each edge
const UP = new THREE.Vector3(0, 1, 0);
const ease = (a) => (a <= 0 ? 0 : a >= 1 ? 1 : a < 0.5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2);
const bump = (a) => (a <= 0 || a >= 1 ? 0 : Math.sin(a * Math.PI));
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// a camera pose orbiting `look`: from compass angle `ang` (0 = edge 0's side), tilted
// `tilt` degrees from straight down, `dist` away
function orbit(look, ang, tilt, dist) {
  const t = (tilt * Math.PI) / 180;
  const pos = new THREE.Vector3(look.x + Math.sin(ang) * dist * Math.sin(t), look.y + dist * Math.cos(t), look.z + Math.cos(ang) * dist * Math.sin(t));
  return { pos, look: look.clone(), up: UP.clone() };
}
const edgeAngle = (edge) => Math.atan2(NORMAL[edge][0], NORMAL[edge][1]);

// the same shot turned on the screen so that its near side is at one edge of the tablet:
// the person on that edge sees it the right way up
const ROLL = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
function rolled(p, edge) {
  const r = ROLL[edge] || 0;
  if (!r) return p;
  const f = p.look.clone().sub(p.pos).normalize();
  const right = new THREE.Vector3().crossVectors(f, p.up).normalize();
  const up = new THREE.Vector3().crossVectors(right, f).normalize();
  return { pos: p.pos, look: p.look, up: up.multiplyScalar(Math.cos(r)).addScaledVector(right, Math.sin(r)).normalize() };
}

function lerpPose(a, b, k) {
  return {
    pos: a.pos.clone().lerp(b.pos, k),
    look: a.look.clone().lerp(b.look, k),
    up: a.up.clone().lerp(b.up, k).normalize(),
  };
}

// a soft round spark, drawn once
function sparkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 15);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a little wooden knight: a pawn with a helmet crest, a round shield and a spear
const KNIGHT = {
  body: new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.085, 0.03], [0.05, 0.08], [0.06, 0.18], [0.04, 0.25], [0, 0.27]].map(([x, y]) => new THREE.Vector2(x, y)), 12),
  head: new THREE.SphereGeometry(0.05, 10, 8),
  crest: new THREE.BoxGeometry(0.015, 0.05, 0.07),
  shield: (() => { const g = new THREE.CylinderGeometry(0.065, 0.065, 0.015, 14); g.rotateX(Math.PI / 2); return g; })(),
  boss: new THREE.SphereGeometry(0.018, 8, 6),
  spear: new THREE.CylinderGeometry(0.007, 0.007, 0.42, 5),
  tip: new THREE.ConeGeometry(0.016, 0.05, 5),
};
for (const k of ['body', 'head', 'shield']) KNIGHT[k] = grained(KNIGHT[k]);
const METAL = new THREE.MeshStandardMaterial({ color: '#d9d4c4', roughness: 0.35, metalness: 0.6 });
const POLE = new THREE.MeshStandardMaterial({ color: '#7a5634', roughness: 0.8 });
function knight(color) {
  const wood = woodMaterial(color);
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(KNIGHT.body, wood, 0, 0, 0);
  add(KNIGHT.head, wood, 0, 0.29, 0);
  add(KNIGHT.crest, METAL, 0, 0.34, 0);
  add(KNIGHT.shield, wood, -0.075, 0.14, 0.03).rotation.y = -0.5;
  add(KNIGHT.boss, METAL, -0.085, 0.14, 0.045);
  add(KNIGHT.spear, POLE, 0.08, 0.2, 0);
  add(KNIGHT.tip, METAL, 0.08, 0.43, 0);
  g.userData.mat = wood;
  return g;
}

// deps: { world, camera, fx, sfx, hud, pieces(), island(), board(), hold(ms), name(seat), color(seat), edge(seat) }
export function createCutscenes(deps) {
  const { world, camera, fx, sfx, hud } = deps;
  // every scene is filmed for the player whose turn it is: their edge is "down"
  const viewEdge = (seat) => { const e = deps.turnEdge ? deps.turnEdge() : null; return e === null || e === undefined ? deps.edge(seat) : e; };
  const queue = [];
  let scene = null;      // the one playing: { len, t0, shots, frame, finish, edge, caption }
  let pose = null;       // the last pose put on the camera
  let shake = 0;         // seconds of shake left
  const cam = world.camera;

  // ---- what lies over the board while a scene plays ------------------------------------
  const veil = document.createElement('div');
  veil.className = 'cine-veil';
  const card = document.createElement('div');
  card.className = 'cine-card';
  const title = document.createElement('div');
  title.className = 'cine-title';
  const sub = document.createElement('div');
  sub.className = 'cine-sub';
  const skipHint = document.createElement('div');
  skipHint.className = 'cine-skip';
  skipHint.textContent = 'Tap to skip';
  card.append(title, sub, skipHint);
  veil.append(card);
  hud.appendChild(veil);
  // a tap anywhere skips (the veil sits over the board and the badges)
  veil.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); skip(); });

  function caption(text, small, edge, color, big = false) {
    title.textContent = text;
    sub.textContent = small || '';
    card.style.setProperty('--seat', color || '#ffcf6b');
    // below the middle, toward the player it's about
    card.style.transform = `translate(-50%, -50%) rotate(${ROT[edge] || 0}deg) translateY(${big ? 20 : 24}vmin)`;
    card.classList.toggle('big', big);
    card.classList.remove('show');
    void card.offsetWidth;
    card.classList.add('show');
  }

  // ---- fireworks and sparkles: a fixed pool of glowing sprites ---------------------------
  const sparkTex = sparkTexture();
  const sparks = [];
  for (let i = 0; i < 260; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    s.visible = false;
    s.renderOrder = 5;
    world.scene.add(s);
    sparks.push({ s, born: -1, life: 1, v: new THREE.Vector3(), g: 0, size: 0.1 });
  }
  function spark(pos, vel, color, life = 1.2, size = 0.12, gravity = 1.6) {
    const p = sparks.find((x) => x.born < 0);
    if (!p) return;
    p.born = world.time;
    p.life = life;
    p.size = size;
    p.g = gravity;
    p.v.copy(vel);
    p.s.position.copy(pos);
    p.s.material.color.set(color);
    p.s.visible = true;
  }
  function burst(at, colors, n = 70, speed = 2.6) {
    for (let i = 0; i < n; i++) {
      // even-ish directions over a sphere
      const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      const v = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(speed * (0.85 + Math.random() * 0.3));
      spark(at, v, colors[i % colors.length], 1.3 + Math.random() * 0.5, 0.3, 1.4);
    }
  }
  function glitter(at, color = '#ffd86b', n = 8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      spark(at, new THREE.Vector3(Math.cos(a) * 0.5, 0.8 + Math.random() * 0.6, Math.sin(a) * 0.5), color, 0.8, 0.09, 1.2);
    }
  }
  world.onFrame((t, dt) => {
    for (const p of sparks) {
      if (p.born < 0) continue;
      const a = (t - p.born) / p.life;
      if (a >= 1) { p.born = -1; p.s.visible = false; continue; }
      p.v.y -= p.g * dt;
      p.v.multiplyScalar(1 - 1.2 * dt);
      p.s.position.addScaledVector(p.v, dt);
      p.s.scale.setScalar(p.size * (1 - a * 0.5));
      p.s.material.opacity = a < 0.1 ? a * 10 : 1 - (a - 0.1) / 0.9;
    }
  });

  // ---- the director --------------------------------------------------------------------
  function play(s) {
    queue.push(s);
    if (!scene) next();
  }
  // seconds until everything waiting has played (so a robber leap can be timed to its scene)
  function eta() {
    let left = scene ? Math.max(0, scene.len - (world.time - scene.t0)) : 0;
    for (const s of queue) left += s.len;
    return left;
  }

  function next() {
    scene = queue.shift() || null;
    if (!scene) { document.body.classList.remove('cine'); return; }
    if (!camera.held) camera.hold();
    pose = pose || camera.pose();
    scene.from = pose;
    scene.t0 = world.time;
    deps.hold(scene.len * 1000 + 800);
    document.body.classList.add('cine');
    world.wake(scene.len + 1);
    if (scene.begin) scene.begin();
  }

  function finish() {
    const s = scene;
    if (!s) return;
    scene = null;
    if (s.finish) s.finish();
    card.classList.remove('show');
    if (queue.length) { next(); return; }
    document.body.classList.remove('cine');
    camera.takeBack(pose);
    pose = null;
    if (s.done) s.done();
  }

  function skip() {
    if (!scene) return;
    // the rest of the line plays too, unless it's skipped as well
    deps.hold(900);
    finish();
  }

  // camera keyframes: [{ at: seconds, pose }], the first is where the scene started
  function shotAt(shots, t) {
    let i = 0;
    while (i < shots.length - 1 && t >= shots[i + 1].at) i++;
    const a = shots[i], b = shots[Math.min(i + 1, shots.length - 1)];
    if (a === b) return a.pose;
    return lerpPose(a.pose, b.pose, ease((t - a.at) / (b.at - a.at)));
  }

  const shakeOff = new THREE.Vector3();
  world.onFrame((t, dt) => {
    if (!scene) return;
    const s = scene;
    const k = t - s.t0;
    world.wake(0.3);
    // keep the CPUs waiting for as long as it really takes (a slow frame rate stretches a scene)
    deps.hold(600);
    const shots = [{ at: 0, pose: s.from }].concat(s.shots(k).map((x) => ({ at: x.at, pose: rolled(x.pose, s.edge) })));
    pose = shotAt(shots, k);
    if (s.frame) s.frame(k, dt);
    if (scene !== s) return; // the frame ended it
    cam.position.copy(pose.pos);
    if (shake > 0) {
      shake -= dt;
      const m = 0.06 * Math.min(1, shake / 0.35);
      shakeOff.set((Math.random() - 0.5) * m, (Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
      cam.position.add(shakeOff);
    }
    cam.up.copy(pose.up);
    cam.lookAt(pose.look);
    if (k >= s.len) finish();
  });

  // ---- the scenes ------------------------------------------------------------------------
  // the robber arrives: the camera drops to the tile from the mover's side, he leaps in and slams down
  function robber(hex, seat) {
    const island = deps.island(), pieces = deps.pieces(), board = deps.board();
    if (!island || !pieces || hex === undefined) return;
    const edge = viewEdge(seat);
    const look = island.hexPos(hex, TILE_H);
    look.x += 0.2;
    const ang = edgeAngle(edge);
    const wait = eta() + 0.9;
    pieces.robberLeap(wait, 1.1, 1.8);
    const land = 2.0;
    const terrain = board.terrain[hex];
    const token = board.tokens[hex];
    const NAME = { forest: 'forest', pasture: 'pasture', fields: 'wheat field', hills: 'hills', mountains: 'mountains', desert: 'desert' };
    const where = terrain === 'lake' ? 'No fish from the lake while he camps there' : terrain === 'desert' || !token ? 'The robber retreats to the desert' : `The ${token} ${NAME[terrain] || 'tile'} stops paying`;
    let slammed = false;
    play({
      len: 3.5, edge,
      shots: () => [
        { at: 0.9, pose: orbit(look, ang, 52, 4.6) },
        { at: land, pose: orbit(look, ang + 0.12, 56, 4.2) },
        { at: 3.5, pose: orbit(look, ang + 0.3, 60, 3.7) },
      ],
      begin: () => { sfx.play('lurk'); pieces.robberStart(world.time + 0.9); },
      frame: (k) => {
        if (!slammed && k >= land) {
          slammed = true;
          shake = 0.4;
          sfx.play('slam');
          const at = island.hexPos(hex, TILE_H);
          at.x += 0.45;
          fx.dust(at, 14, '#bdb3a0');
          caption('The robber strikes!', where, edge, '#ff8072');
        }
      },
      finish: () => { shake = 0; pieces.robberStart(world.time); },
    });
  }

  // longest road: sweep along the road, each piece lifting and sparkling in turn
  // (total: how long it counts, which is more than its pieces when camels walk beside it)
  function longest(seat, from, edges, total) {
    const island = deps.island(), pieces = deps.pieces();
    if (!island || !pieces || !edges || !edges.length) return;
    const edge = viewEdge(seat);
    const color = deps.color(seat);
    const pts = edges.map((e) => island.edgePos(e, PIECE_Y));
    const mid = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    const reach = Math.max(...pts.map((p) => p.distanceTo(mid)));
    const dist = clamp(3.8 + reach * 1.7, 5, 10);
    const ang = edgeAngle(edge);
    const STEP = 0.16, W0 = 1.0;
    const waveEnd = W0 + edges.length * STEP + 0.4;
    const len = waveEnd + 2.2;
    const lifted = new Map(); // obj -> base y
    let awarded = false;
    const objs = edges.map((e) => pieces.find('road', e) || pieces.find('bridge', e) || pieces.find('ship', e));
    const sayFrom = from !== null && from !== undefined && from !== seat ? `${deps.name(seat)} takes it from ${deps.name(from)}  ·  +2 points` : `${deps.name(seat)}: ${total > edges.length ? `${total} long with its camels` : `${edges.length} roads in a row`}  ·  +2 points`;
    play({
      len, edge,
      shots: () => [
        { at: 0.9, pose: orbit(mid, ang - 0.25, 48, dist) },
        { at: len, pose: orbit(mid, ang + 0.25, 44, dist * 0.92) },
      ],
      begin: () => sfx.play('whoosh'),
      frame: (k) => {
        objs.forEach((o, i) => {
          if (!o) return;
          const a = (k - W0 - i * STEP) / 0.4;
          if (a < 0) return;
          if (!lifted.has(o)) { lifted.set(o, o.position.y); sfx.play('chime', i); glitter(pts[i], '#ffd86b', 6); }
          o.position.y = lifted.get(o) + bump(a) * 0.2;
        });
        if (!awarded && k >= waveEnd - 0.2) {
          awarded = true;
          sfx.play('award');
          for (const p of pts) glitter(p, color, 3);
          caption('Longest road', sayFrom, edge, color);
        }
      },
      finish: () => { for (const [o, y] of lifted) o.position.y = y; },
    });
  }

  // largest army: the player's knights march across the board toward the robber, then cheer
  function army(seat, from, knights) {
    const island = deps.island(), pieces = deps.pieces(), board = deps.board();
    if (!island || !pieces) return;
    const edge = viewEdge(seat);
    const color = deps.color(seat);
    const n = clamp(knights || 3, 3, 8);
    const foe = island.hexPos(board.robber, PIECE_Y);
    foe.x += 0.45;
    const [nx, nz] = NORMAL[edge];
    const toward = new THREE.Vector3(-nx, 0, -nz); // from the player's side toward the robber
    const side = new THREE.Vector3(-toward.z, 0, toward.x);
    const stop = foe.clone().addScaledVector(toward, -1.0);
    const startAt = stop.clone().addScaledVector(toward, -2.6);
    const group = new THREE.Group();
    const men = [];
    for (let i = 0; i < n; i++) {
      const m = knight(color);
      const row = Math.floor(i / 2), col = i % 2;
      const off = side.clone().multiplyScalar((col - 0.5) * 0.42 + (n % 2 && i === n - 1 ? 0.21 : 0)).addScaledVector(toward, -row * 0.45);
      m.rotation.y = Math.atan2(toward.x, toward.z);
      m.scale.setScalar(1.5);
      m.visible = false;
      group.add(m);
      men.push({ m, off });
    }
    const MARCH0 = 0.8, MARCH1 = 2.7, CHEER = 3.0;
    const len = 4.6;
    let step = 0, cheered = false;
    const midShot = stop.clone().addScaledVector(toward, -1.1);
    const ang = edgeAngle(edge) + 1.0; // from the side, to see the column
    const sayFrom = from !== null && from !== undefined && from !== seat ? `${deps.name(seat)} takes it from ${deps.name(from)}  ·  +2 points` : `${deps.name(seat)}: ${n} knights  ·  +2 points`;
    play({
      len, edge,
      shots: () => [
        { at: 0.8, pose: orbit(midShot, ang, 55, 4.8) },
        { at: len, pose: orbit(midShot, ang + 0.35, 50, 4.3) },
      ],
      begin: () => { world.scene.add(group); sfx.play('whoosh'); },
      frame: (k) => {
        const a = clamp((k - MARCH0) / (MARCH1 - MARCH0), 0, 1);
        const head = startAt.clone().lerp(stop, a);
        for (const { m, off } of men) {
          m.visible = k >= MARCH0 - 0.1;
          m.position.copy(head).add(off);
          // a little stomp as they walk, and a jump for joy at the end
          const walking = a > 0 && a < 1;
          m.position.y = PIECE_Y + (walking ? Math.abs(Math.sin(k * 11)) * 0.035 : 0) + bump((k - CHEER) / 0.45) * 0.28 + bump((k - CHEER - 0.5) / 0.45) * 0.2;
          m.rotation.z = walking ? Math.sin(k * 11) * 0.08 : 0;
        }
        if (a > 0 && a < 1 && k >= step) { step = k + 0.3; sfx.play('drum'); }
        if (!cheered && k >= CHEER) {
          cheered = true;
          sfx.play('award');
          for (const { m } of men) glitter(m.position.clone().setY(PIECE_Y + 0.4), color, 4);
          caption('Largest army', sayFrom, edge, color);
        }
      },
      finish: () => {
        world.scene.remove(group);
        for (const { m } of men) { if (fx) fx.dust(m.position, 3, '#e9d9b0'); m.userData.mat.dispose(); }
      },
    });
  }

  // the win: a slow turn round the island, the winner's pieces jumping in a wave, fireworks
  function win(seat, done) {
    const island = deps.island(), pieces = deps.pieces();
    if (!island || !pieces) { if (done) done(); return; }
    const edge = viewEdge(seat);
    const color = deps.color(seat);
    const mine = pieces.ofSeat(seat);
    const center = new THREE.Vector3(0, 0, 0);
    const ang = edgeAngle(edge);
    const len = 6.5;
    const bases = new Map();
    const shots = [0.9, 1.7, 2.4, 3.2, 3.8, 4.5, 5.1];
    let fired = 0, said = false;
    const colors = [color, '#ffc93a', color, '#ff7a4a'];
    play({
      len, edge,
      shots: () => [
        { at: 1.2, pose: orbit(center, ang - 0.5, 42, 11) },
        { at: len, pose: orbit(center, ang + 0.6, 38, 10) },
      ],
      begin: () => { if (deps.sting) deps.sting(); },
      frame: (k) => {
        // the pieces jump one after another, round and round
        mine.forEach((p, i) => {
          const start = 1.0 + (i % 12) * 0.09;
          const a = ((k - start) % 1.4) / 0.45;
          if (k < start) return;
          if (!bases.has(p.obj)) bases.set(p.obj, p.obj.position.y);
          p.obj.position.y = bases.get(p.obj) + bump(a) * (p.kind === 'road' ? 0.12 : 0.3);
        });
        while (fired < shots.length && k >= shots[fired]) {
          const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 2.6;
          burst(new THREE.Vector3(Math.cos(a) * r, 2.6 + Math.random() * 1.4, Math.sin(a) * r), colors);
          sfx.play('pop');
          fired++;
        }
        if (!said && k >= 1.0) {
          said = true;
          caption(`${deps.name(seat)} wins!`, deps.winLine ? deps.winLine(seat) : '', edge, color, true);
        }
      },
      finish: () => { for (const [o, y] of bases) o.position.y = y; },
      done,
    });
  }

  // construction: scaffolding goes up round the corner, the building is put together piece
  // by piece with hammer knocks, the scaffolding comes down and the chimney starts to smoke.
  // A city first takes the old settlement down.
  const POLE = new THREE.BoxGeometry(0.014, 0.42, 0.014);
  const BAR = new THREE.BoxGeometry(1, 0.012, 0.012);
  const PLANK = new THREE.MeshStandardMaterial({ color: '#d8b98a', roughness: 0.85 });
  function scaffold(w) {
    const g = new THREE.Group();
    const c = [[-w, -w], [w, -w], [w, w], [-w, w]];
    for (const [x, z] of c) { const m = new THREE.Mesh(POLE, PLANK); m.position.set(x, 0.21, z); m.castShadow = true; g.add(m); }
    for (let i = 0; i < 4; i++) {
      for (const y of [0.16, 0.32]) {
        const [x0, z0] = c[i], [x1, z1] = c[(i + 1) % 4];
        const m = new THREE.Mesh(BAR, PLANK);
        m.scale.x = 2 * w;
        m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
        m.rotation.y = x0 === x1 ? Math.PI / 2 : 0;
        g.add(m);
      }
    }
    return g;
  }
  function build(seat, kind, at) {
    const island = deps.island(), pieces = deps.pieces();
    if (!island || !pieces || (kind !== 'settlement' && kind !== 'city')) return;
    pieces.claim(kind, at);
    const edge = viewEdge(seat);
    const color = deps.color(seat);
    const spot = island.vertexPos(at, PIECE_Y);
    const look = spot.clone(); look.y += 0.12;
    const ang = edgeAngle(edge) + 0.55;
    const city = kind === 'city';
    const rig = scaffold(city ? 0.26 : 0.18);
    rig.position.copy(spot);
    const old = city ? shape('settlement', color, false) : null;
    // the old house stays standing until its scene comes round
    if (old) { old.position.copy(spot); world.scene.add(old); }
    const UP0 = 0.8, UP1 = 1.15;                 // the scaffolding rises
    const DOWN0 = city ? 1.2 : null;             // the old house comes down
    const P0 = city ? 1.75 : 1.25, STEP = 0.28;  // then the parts go up, one a beat
    let parts = null, obj = null, said = false;
    const len = () => (parts ? P0 + parts.length * STEP + 1.5 : 99);
    const knocked = new Set();
    const scene = {
      len: city ? 4.9 : 4.0, edge,
      shots: () => [
        { at: 0.8, pose: orbit(look, ang, 56, city ? 3.0 : 2.6) },
        { at: scene.len, pose: orbit(look, ang + 0.6, 50, city ? 2.7 : 2.3) },
      ],
      begin: () => {
        world.scene.add(rig);
        rig.scale.set(1, 0.001, 1);
        sfx.play('whoosh');
      },
      frame: (k) => {
        // the new building, once the board has it, taken apart to be put together
        if (!obj) {
          obj = pieces.find(kind, at);
          if (obj) {
            parts = obj.children.map((m) => ({ m, y: m.position.y, s: m.scale.clone() })); // in the order they were made: walls first
            for (const p of parts) p.m.visible = false;
            obj.visible = true;
            scene.len = len();
          }
        }
        rig.scale.y = Math.max(0.001, ease((k - UP0) / (UP1 - UP0)));
        if (old) {
          const a = clamp((k - DOWN0) / 0.45, 0, 1);
          old.scale.setScalar(Math.max(0.001, 1 - ease(a)));
          old.position.y = spot.y + a * 0.1;
          if (a > 0 && !knocked.has('old')) { knocked.add('old'); if (fx) fx.dust(spot, 9, '#e9d9b0'); sfx.play('hammer'); }
        }
        if (parts) {
          parts.forEach((p, i) => {
            const a = (k - P0 - i * STEP) / 0.26;
            if (a < 0) return;
            p.m.visible = true;
            const e = Math.min(1, a);
            // drops into place and settles with a little overshoot
            p.m.position.y = p.y + (1 - ease(e)) * 0.22;
            const pop = a < 1 ? 0.6 + 0.4 * e : 1 + bump((a - 1) / 0.5) * 0.08;
            p.m.scale.copy(p.s).multiplyScalar(pop);
            if (!knocked.has(i) && a >= 1) {
              knocked.add(i);
              sfx.play('hammer');
              const at2 = spot.clone(); at2.y += p.y;
              if (fx) fx.puff(at2, { color: '#e9d9b0', vx: (Math.random() - 0.5) * 0.4, vz: (Math.random() - 0.5) * 0.4, vy: 0.1, life: 0.6, from: 0.05, to: 0.14, alpha: 0.6 });
            }
          });
          const done = P0 + parts.length * STEP + 0.3;
          if (k >= done) rig.scale.y = Math.max(0.001, 1 - ease((k - done) / 0.35));
          if (!said && k >= done) {
            said = true;
            sfx.play('build');
            glitter(look, color, 10);
            caption(city ? 'A new city' : 'A new settlement', `${deps.name(seat)}  ·  +1 point`, edge, color);
          }
        }
      },
      finish: () => {
        world.scene.remove(rig);
        if (old) world.scene.remove(old);
        const o = obj || pieces.find(kind, at);
        if (o) {
          o.visible = true;
          if (parts) for (const p of parts) { p.m.visible = true; p.m.position.y = p.y; p.m.scale.copy(p.s); }
        }
      },
    };
    play(scene);
  }

  // Seafarers: a road or ship reaches a fog tile. The camera drops to it, the clouds blow
  // away, and the tile rises out of the sea (or there's only open water)
  const ICON = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛰️', paper: '📜', cloth: '🧵', coin: '💰' };
  const FOUND = { forest: 'a forest', pasture: 'a pasture', fields: 'wheat fields', hills: 'clay hills', mountains: 'mountains', desert: 'a desert', gold: 'a gold field' };
  function discover(seat, hex, terrain, token, gains) {
    const island = deps.island();
    if (!island) return;
    const edge = viewEdge(seat);
    const color = deps.color(seat);
    const look = island.hexPos(hex, 0);
    const ang = edgeAngle(edge);
    const land = terrain !== 'sea';
    const CLEAR = 0.9, RISE0 = 1.5, RISE1 = 2.3;
    let tile = null, fog = null, said = false, splashed = false;
    const puffs = [];
    const open = () => {
      if (tile) return;
      const r = island.reveal(hex, terrain, token);
      tile = r.tile; fog = r.fog;
      if (fog) for (const p of fog.children) {
        const out = p.position.clone().setY(0);
        if (out.lengthSq() < 1e-4) out.set(Math.random() - 0.5, 0, Math.random() - 0.5);
        out.normalize();
        puffs.push({ p, out, home: p.position.clone(), s: p.scale.clone() });
      }
      if (land) tile.position.y = -0.55;
      if (deps.revealed) deps.revealed();
    };
    const gain = gains ? Object.entries(gains).map(([r, n]) => `+${n} ${ICON[r]}`).join(' ') : '';
    const say = !land ? ['Open sea', `${deps.name(seat)} finds only water`]
      : terrain === 'gold' ? ['Gold!', `${deps.name(seat)} finds a gold field  ·  pick 1 card`]
        : ['Land ho!', `${deps.name(seat)} finds ${FOUND[terrain] || 'new land'}${gain ? `  ·  ${gain}` : ''}`];
    play({
      len: land ? 4.0 : 3.0, edge,
      shots: () => [
        { at: 0.9, pose: orbit(look, ang, 50, 4.4) },
        { at: 4.0, pose: orbit(look, ang + 0.35, 56, 3.8) },
      ],
      begin: () => { open(); sfx.play('whoosh'); },
      frame: (k) => {
        // the clouds roll outward, lift and thin away
        const c = clamp((k - CLEAR) / 1.0, 0, 1);
        for (const q of puffs) {
          q.p.position.copy(q.home).addScaledVector(q.out, ease(c) * 1.3);
          q.p.position.y += c * 0.4;
          q.p.scale.copy(q.s).multiplyScalar(Math.max(0.001, 1 - c));
        }
        if (land && tile) {
          const a = clamp((k - RISE0) / (RISE1 - RISE0), 0, 1);
          tile.position.y = -0.55 * (1 - ease(a)) + bump(clamp((k - RISE1) / 0.3, 0, 1)) * 0.04;
          if (!splashed && a > 0) {
            splashed = true;
            sfx.play('build');
            if (fx) for (let i = 0; i < 3; i++) fx.dust(look.clone().setY(-0.05), 10, '#ffffff');
          }
        }
        if (!said && k >= (land ? RISE1 : CLEAR + 0.6)) {
          said = true;
          sfx.play(terrain === 'gold' ? 'award' : land ? 'chime' : 'tap');
          if (land) glitter(look.clone().setY(TILE_H + 0.1), terrain === 'gold' ? '#ffd84a' : color, terrain === 'gold' ? 16 : 8);
          caption(say[0], say[1], edge, terrain === 'gold' ? '#ffd84a' : land ? color : '#9fd3e6');
        }
      },
      finish: () => {
        open();
        if (tile) tile.position.y = 0;
        island.dropFog(fog);
        fog = null;
      },
    });
  }

  // Seafarers: the pirate sails to a sea tile; ships round it are stuck there
  function pirate(hex, seat) {
    const island = deps.island(), pieces = deps.pieces();
    if (!island || !pieces) return;
    const edge = viewEdge(seat);
    const look = island.hexPos(hex, 0);
    const ang = edgeAngle(edge);
    const wait = eta() + 0.9;
    pieces.pirateWait(wait);
    let said = false;
    play({
      len: 3.6, edge,
      shots: () => [
        { at: 0.9, pose: orbit(look, ang, 52, 5.2) },
        { at: 3.6, pose: orbit(look, ang + 0.3, 58, 4.4) },
      ],
      begin: () => { sfx.play('lurk'); pieces.pirateStart(world.time + 0.9); },
      frame: (k) => {
        if (!said && k >= 2.5) {
          said = true;
          sfx.play('slam');
          caption('The pirate sets sail!', 'No ship may be built or moved beside him', edge, '#ff8072');
        }
      },
      finish: () => pieces.pirateStart(world.time),
    });
  }

  // Cities & Knights: the longship runs onto the beach, the raiders storm ashore and meet the
  // knights who were active. They are thrown back into the sea, or they break through.
  // ev: the attack event; by: [{ seat, n }] each player's active strength; done: after it
  function attack(ev, by, done) {
    const island = deps.island(), pieces = deps.pieces(), v = pieces && pieces.voyage;
    if (!island || !v) { if (done) done(); return; }
    const edge = viewEdge(ev.hero);
    const beach = v.spot(window.CITIES.SAIL);
    const inland = v.dir.clone().negate(), side = new THREE.Vector3(-inland.z, 0, inland.x);
    // the battle is on the tile nearest to where they land
    const board = deps.board(), g = window.BOARD.graph(board.size);
    let field = null, near = 1e9;
    for (const h of g.hexes) {
      if (!window.BOARD.isLand(board.terrain[h.id])) continue;
      const p = island.hexPos(h.id, TILE_H - 0.03), d = p.distanceTo(beach);
      if (d < near) { near = d; field = p; }
    }
    if (!field) { v.leave(); if (done) done(); return; }
    const group = new THREE.Group();
    const row = (n, i, wide) => { const per = Math.min(n, wide), r = Math.floor(i / per), inRow = Math.min(per, n - r * per); return { x: (i % per) - (inRow - 1) / 2, r }; };
    const foes = [], men = [];
    const nf = clamp(ev.strength, 2, 9), total = by.reduce((n, x) => n + x.n, 0);
    const line = field.clone().addScaledVector(inland, -0.12);
    for (let i = 0; i < nf; i++) {
      const m = shape('raider', '#fff', false), q = row(nf, i, 5);
      m.rotation.y = Math.atan2(inland.x, inland.z);
      const off = side.clone().multiplyScalar(q.x * 0.27).addScaledVector(inland, -q.r * 0.27);
      foes.push({ m, stand: line.clone().addScaledVector(inland, -0.17).add(off), off, fly: new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.4 + Math.random(), (Math.random() - 0.5) * 1.2) });
      group.add(m);
    }
    const nm = Math.min(9, total);
    const colors = by.flatMap((x) => Array(x.n).fill(deps.color(x.seat)));
    for (let i = 0; i < nm; i++) {
      const m = shape('man1a', colors[Math.floor((i * total) / nm)], false), q = row(nm, i, 5);
      m.rotation.y = Math.atan2(-inland.x, -inland.z);
      m.scale.setScalar(0.95);
      men.push({ m, stand: line.clone().addScaledVector(inland, 0.2).add(side.clone().multiplyScalar(q.x * 0.31)).addScaledVector(inland, q.r * 0.3) });
      group.add(m);
    }
    for (const x of foes.concat(men)) x.m.visible = false;
    const SAILS = 0.9, LAND = 2.2, MEET = 3.3, BREAK = 4.6, len = 7.2;
    const start = v.ship.position.clone();
    const mid = field.clone().lerp(beach, 0.3).setY(0.15);
    const ang = Math.atan2(side.x, side.z) + (NORMAL[edge][0] * side.x + NORMAL[edge][1] * side.z < 0 ? Math.PI : 0); // side on, from the nearer flank
    let hit = 0, said = 0;
    play({
      len, edge,
      shots: () => [
        { at: 1.0, pose: orbit(beach.clone().lerp(field, 0.25), ang + 0.2, 58, 6.2) },
        { at: MEET, pose: orbit(mid, ang, 60, 4.7) },
        { at: len, pose: orbit(mid, ang - 0.25, 56, 4.4) },
      ],
      begin: () => { world.scene.add(group); sfx.play('lurk'); caption('The barbarians attack!', `Strength ${ev.strength} against ${ev.defence}`, edge, '#ff8072'); },
      frame: (k) => {
        v.ship.position.lerpVectors(start, beach, ease((k - SAILS) / (LAND - SAILS)));
        if (said === 0 && k > LAND) { said = 1; card.classList.remove('show'); shake = 0.3; sfx.play('slam'); if (fx) fx.dust(beach.clone().setY(0), 12, '#ffffff'); }
        foes.forEach((f, i) => {
          const a = clamp((k - LAND - i * 0.06) / 0.9, 0, 1);
          f.m.visible = a > 0;
          f.m.position.copy(beach).add(f.off).lerp(f.stand, a).setY(a < 0.4 ? 0.05 : f.stand.y);
          f.m.position.y = 0.05 + (f.stand.y - 0.05) * Math.min(1, a * 1.6) + (a < 1 ? Math.abs(Math.sin(k * 10 + i)) * 0.07 : 0);
          if (k > MEET && k < BREAK) f.m.position.addScaledVector(inland, Math.sin((k - MEET) * 14 + i * 1.3) * 0.035);
          if (k >= BREAK) {
            const b = k - BREAK - i * 0.05;
            if (b > 0) {
              if (ev.won) { // back into the sea
                f.m.position.addScaledVector(inland, -b * 2.6).add(f.fly.clone().multiplyScalar(Math.min(1, b) * 0.5));
                f.m.position.y = f.stand.y + b * 2.6 - b * b * 3.4;
                f.m.rotation.x = -b * 6;
                if (f.m.position.y < -0.25) f.m.visible = false;
              } else f.m.position.addScaledVector(inland, Math.min(1.7, b * 1.5)).setY(f.stand.y + Math.abs(Math.sin(k * 11 + i)) * 0.06);
            }
          }
        });
        men.forEach((q, i) => {
          const a = clamp((k - LAND + 0.2 - i * 0.05) / 0.6, 0, 1);
          q.m.visible = a > 0;
          q.m.position.copy(q.stand).addScaledVector(inland, (1 - ease(a)) * 0.9);
          if (a < 1) q.m.position.y += Math.abs(Math.sin(k * 11 + i)) * 0.06;
          if (k > MEET && k < BREAK) q.m.position.addScaledVector(inland, -Math.sin((k - MEET) * 14 + i * 1.7) * 0.04);
          if (k >= BREAK) {
            const b = k - BREAK - i * 0.05;
            if (ev.won) q.m.position.y += bump((k - BREAK - 0.5 - i * 0.05) / 0.45) * 0.26 + bump((k - BREAK - 1.1 - i * 0.05) / 0.45) * 0.18;
            else if (b > 0) { q.m.rotation.order = 'YXZ'; q.m.rotation.x = -Math.min(1.45, b * 4); }
          }
        });
        if (k > MEET && k < BREAK && k >= hit) {
          hit = k + 0.24;
          sfx.play('hammer');
          const at = line.clone().addScaledVector(side, (Math.random() - 0.5) * 1.1).setY(field.y + 0.25);
          glitter(at, '#fff0c0', 4);
          if (fx) fx.dust(at.clone().setY(field.y), 5);
        }
        if (said === 1 && k >= BREAK + 0.5) {
          said = 2;
          sfx.play(ev.won ? 'award' : 'robber');
          const names = (list) => list.map(deps.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
          if (ev.won) caption('The island holds!', ev.hero !== null ? `${deps.name(ev.hero)} is Defender of the Island  ·  +1 point` : ev.tied.length ? `${names(ev.tied)} each draw a progress card` : 'There was nothing to defend', edge, ev.hero !== null ? deps.color(ev.hero) : '#7fd88f');
          else caption('The barbarians break through!', ev.lost.length ? `${names(ev.lost)} ${ev.lost.length > 1 ? 'lose' : 'loses'} a city` : 'They find no city to pillage', edge, '#ff8072');
        }
      },
      finish: () => { world.scene.remove(group); shake = 0; v.leave(); if (done) done(); },
    });
  }

  // Cities & Knights: a metropolis rises. The tower goes up over the city's roof
  function metropolis(seat, track, at, from) {
    const island = deps.island(), pieces = deps.pieces();
    if (!island || !pieces) return;
    const kind = `metro-${track}`, edge = viewEdge(seat), color = deps.color(seat);
    pieces.claim(kind, at);
    const spot = island.vertexPos(at, PIECE_Y), look = spot.clone();
    look.y += 0.28;
    const ang = edgeAngle(edge) + 0.5;
    let obj = null, said = false, knocks = 0;
    const T = window.CITIES.TRACKS[track];
    play({
      len: 4.4, edge,
      shots: () => [{ at: 0.8, pose: orbit(look, ang, 58, 3.1) }, { at: 4.4, pose: orbit(look, ang + 0.8, 62, 2.7) }],
      begin: () => sfx.play('whoosh'),
      frame: (k) => {
        if (!obj) { obj = pieces.find(kind, at); if (obj) { obj.visible = true; } }
        const a = clamp((k - 0.9) / 1.5, 0, 1);
        if (obj) { obj.visible = a > 0; obj.position.y = spot.y - 0.42 * (1 - ease(a)); }
        if (a > 0 && a < 1 && k > knocks) { knocks = k + 0.25; sfx.play('hammer'); if (fx) fx.dust(spot, 5); }
        if (!said && k >= 2.5) {
          said = true;
          sfx.play('award');
          glitter(look.clone().setY(look.y + 0.45), '#ffd86b', 18);
          caption(`${T.name} metropolis`, from !== null && from !== undefined ? `${deps.name(seat)} takes it from ${deps.name(from)}  ·  +2 points` : `${deps.name(seat)}  ·  +2 points`, edge, color);
        }
      },
      finish: () => { const o = obj || pieces.find(kind, at); if (o) { o.visible = true; o.position.y = spot.y; } },
    });
  }

  // a new game or a resumed one: drop anything still playing
  function reset() {
    // a waiting construction still has to show its building
    for (const s of queue.splice(0)) if (s.finish) s.finish();
    if (scene) { const s = scene; scene = null; if (s.finish) s.finish(); }
    card.classList.remove('show');
    document.body.classList.remove('cine');
    if (camera.held && pose) camera.takeBack(pose);
    pose = null;
  }

  return { attack, metropolis, robber, longest, army, win, build, discover, pirate, skip, reset, eta, get playing() { return !!scene; } };
}
