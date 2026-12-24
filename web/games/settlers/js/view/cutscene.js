// Settlers — cutscenes: short moments on the tablet for the big events.
//   robber(hex, seat)                the robber crouches, springs and slams down, the camera after him
//   longest(seat, from, edges)       a spark runs along the winning road, each piece leaping and lighting up
//   army(seat, from, knights)        the player's knights march out of their town and hem the robber in
//   build(seat, kind, at)            builders put up a settlement or a city
//   win(seat, done)                  night falls, the winner's pieces dance, fireworks over the island
//   discover(seat, hex, terrain, token, gains)   Seafarers: the fog blows off a tile and it rises from the sea
//   attack(ev, by)                  Cities & Knights: the barbarians land and meet the active knights
//   pirate(hex, seat)                Seafarers: the pirate's ship sails to its new tile
// One plays at a time; later ones wait in line. A tap anywhere skips the one playing.
// While a scene plays it borrows the camera (camera.hold / takeBack) and asks the
// referee to hold the CPUs, so nobody's move happens off screen.
import * as THREE from '../vendor/three.module.min.js';
import { TILE_H, PIECE_Y } from './island.js';
import { shape } from './pieces.js';
import { createSparks } from './sparks.js';
import { createMood } from './mood.js';
import { soldier, builder, scaffold, createChips, pool, lamp } from './actors.js';

const RIG = window.RIG;
const ROT = [0, 90, 180, -90];                      // a caption turned to face each edge
const ease = (a) => (a <= 0 ? 0 : a >= 1 ? 1 : a < 0.5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2);
// gently away, gently to a stop, at an even pace between; and back from where to when
const ease2 = (a) => { const x = Math.max(0, Math.min(1, a)); return x * x * (3 - 2 * x) * 0.6 + x * 0.4; };
const invEase2 = (y) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (ease2(m) < y) a = m; else b = m; } return (a + b) / 2; };
const bump = (a) => (a <= 0 || a >= 1 ? 0 : Math.sin(a * Math.PI));
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// a shot orbiting `look`: from the side of the board at compass angle `ang`, tilted `tilt`
// degrees from straight down, `dist` away
const orbit = (look, ang, tilt, dist) => ({ look, ang, tilt, dist });
// the same shot as a camera view (rig.js) leaning toward one edge of the tablet: the person
// on that edge sees it the right way up
function filmed(p, edge) {
  const [nx, ny] = RIG.NORMAL[edge];
  return { look: p.look.toArray(), spin: Math.atan2(Math.cos(p.ang), Math.sin(p.ang)) - Math.atan2(ny, nx), dist: p.dist, tilt: RIG.lean(edge, p.tilt) };
}

// deps: { world, camera, fx, sfx, hud, pieces(), island(), board(), state(), hold(ms), name(seat), color(seat), edge(seat) }
export function createCutscenes(deps) {
  const { world, camera, fx, sfx, hud } = deps;
  // every scene is filmed for the player whose turn it is: their edge is "down"
  const viewEdge = (seat) => { const e = deps.turnEdge ? deps.turnEdge() : null; return e === null || e === undefined ? deps.edge(seat) : e; };
  // the compass angle of the side of the board that lies toward an edge, however it's turned
  const edgeAngle = (edge) => Math.atan2(...camera.side(edge));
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
    card.style.transform = `translate(-50%, -50%) rotate(${ROT[edge] || 0}deg) translateY(${big ? 31 : 29}vmin)`;
    card.classList.toggle('big', big);
    card.classList.remove('show');
    void card.offsetWidth;
    card.classList.add('show');
  }

  const sparks = createSparks(world), chips = createChips(world), mood = createMood(world);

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
    if (!scene) { document.body.classList.remove('cine'); mood.set(null); return; }
    mood.set(scene.mood || null);
    if (!camera.held) camera.hold();
    pose = pose || camera.view();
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
    mood.set(null, 0.8);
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

  // where a scene's camera is after k seconds. A scene gives either `shots`, a list of
  // { at: seconds, pose } it sweeps through, or `cam(k)`, a pose for any moment (to follow
  // something); it's joined onto wherever the camera was before
  const JOIN = 1.0;
  function filmAt(s, k) {
    if (s.shots) return RIG.sweep([{ at: 0, view: s.from }].concat(s.shots().map((x) => ({ at: x.at, view: filmed(x.pose, s.edge) }))), k);
    const v = filmed(s.cam(k), s.edge);
    return k >= JOIN ? v : RIG.mix(s.from, v, ease(k / JOIN));
  }

  const shakeOff = new THREE.Vector3();
  world.onFrame((t, dt) => {
    if (!scene) return;
    const s = scene;
    const k = t - s.t0;
    world.wake(0.3);
    // keep the CPUs waiting for as long as it really takes (a slow frame rate stretches a scene)
    deps.hold(600);
    pose = filmAt(s, k);
    if (s.frame) s.frame(k, dt);
    if (scene !== s) return; // the frame ended it
    camera.put(pose);
    if (shake > 0) {
      shake -= dt;
      const m = 0.075 * Math.min(1, shake / 0.45) ** 2;
      shakeOff.set((Math.random() - 0.5) * m, (Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
      cam.position.add(shakeOff);
    }
    if (k >= s.len) finish();
  });

  // ---- the scenes ------------------------------------------------------------------------
  // the way round the board (compass angle) to film something from, near the player's own
  // side: `want` if it is within `most` of it, or as near to it as that allows
  // the same spot, higher on the screen by about `up` of the board: clear of the caption
  const raised = (edge, look, up) => { const [x, z] = camera.side(edge); return look.clone().add(new THREE.Vector3(x * up, 0, z * up)); };
  const near = (edge, want, most = 1.1) => { const a = edgeAngle(edge); return a + clamp(Math.atan2(Math.sin(want - a), Math.cos(want - a)), -most, most); };
  const wobble = (a) => (a <= 0 ? 0 : Math.exp(-5.5 * a) * Math.cos(17 * a)); // a landing piece's spring, 1 fading to 0

  // the robber: he crouches where he stands, springs, and leaps across the island with the
  // camera after him, and lands so hard that the ground flies. The light goes out of the day.
  const GROUND = { forest: ['#3f6b2f', '#6b4a2a'], pasture: ['#6fa03c', '#7a5a34'], fields: ['#e0b23c', '#8a6428'], hills: ['#b5532d', '#7d3a22'], mountains: ['#8b9096', '#5f656d'], desert: ['#e0a850', '#b97b34'], gold: ['#f0c040', '#8a6428'], lake: ['#8fc4d8', '#5f93aa'] };
  function robber(hex, seat) {
    const island = deps.island(), pieces = deps.pieces(), board = deps.board();
    if (!island || !pieces || hex === undefined) return;
    const edge = viewEdge(seat);
    const man = pieces.robber, land = pieces.robberTake(hex);
    const to = island.robberPos(hex, TILE_H - 0.05), mid = island.hexPos(hex, TILE_H);
    // from his own side of the tile, so that no mountain stands in the way
    const ang = near(edge, Math.atan2(to.x - mid.x, to.z - mid.z), 1.2);
    const terrain = board.terrain[hex], token = board.tokens[hex];
    const NAME = { forest: 'forest stops', pasture: 'pasture stops', fields: 'wheat field stops', hills: 'hills stop', mountains: 'mountains stop' };
    const where = terrain === 'lake' ? 'No fish from the lake while he camps there' : terrain === 'desert' || !token ? 'The robber retreats to the desert' : `The ${token} ${NAME[terrain] || 'tile stops'} paying`;
    const CROUCH = 0.7, JUMP = 1.15, LAND = 2.05;
    let from = to, high = 1.4, slammed = false, sprung = false;
    play({
      len: 4.1, edge, mood: 'gloom',
      begin: () => {
        sfx.play('lurk');
        from = man.position.clone();
        high = 1.1 + Math.hypot(to.x - from.x, to.z - from.z) * 0.16;
      },
      cam: (k) => {
        const a = ease((k - JUMP + 0.12) / (LAND - JUMP + 0.3)), settle = ease((k - LAND) / 2.4);
        const look = from.clone().lerp(to.clone().lerp(mid, 0.35), a);
        look.y = 0.38 + bump(a) * high * 0.35;
        return orbit(look, ang - 0.28 * (1 - a) + settle * 0.22, 57 - a * 5 + settle * 5, 3.9 + bump(a) * 1.7 - a * 0.45 - settle * 0.55);
      },
      frame: (k) => {
        man.quaternion.identity();
        if (k < JUMP) {
          // he gathers himself: down, and a shiver
          const a = ease((k - CROUCH) / 0.3);
          man.position.copy(from);
          man.scale.set(1 + a * 0.13, 1 - a * 0.26, 1 + a * 0.13);
          man.position.x += a * Math.sin(k * 60) * 0.008;
          return;
        }
        if (!sprung) { sprung = true; sfx.play('whoosh'); fx.dust(from, 9, '#cfc6b4'); chips.fly(from, ['#6b6258', '#948a7a'], 5, { size: 0.02, speed: 0.7, up: 1 }); }
        if (k < LAND) {
          const a = (k - JUMP) / (LAND - JUMP), e = a * a * (3 - 2 * a) * 0.35 + a * 0.65;
          const tall = 1 + 0.2 * (1 - bump(a));
          man.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall));
          man.position.lerpVectors(from, to, e);
          man.position.y += 4 * a * (1 - a) * high;
          return;
        }
        const w = wobble(k - LAND);
        man.position.copy(to);
        man.scale.set(1 + w * 0.2, 1 - w * 0.34, 1 + w * 0.2);
        // and looks about him
        const sly = ease((k - LAND - 0.5) / 0.4) * (1 - ease((k - LAND - 1.5) / 0.4));
        man.rotation.set(0, 0, Math.sin((k - LAND) * 4.2) * 0.09 * sly);
        if (!slammed) {
          slammed = true;
          shake = 0.5;
          land(true);
          sfx.play('slam');
          fx.dust(to, 16, '#bdb3a0');
          fx.dust(to.clone().setY(to.y + 0.05), 10, '#8f8778');
          chips.fly(to, GROUND[terrain] || GROUND.desert, 16, { size: 0.034, speed: 1.2, up: 1.9 });
          caption('The robber strikes!', where, edge, '#c8372e');
        }
      },
      finish: () => { shake = 0; man.scale.setScalar(1); man.quaternion.identity(); land(slammed); },
    });
  }

  // longest road: a spark runs the whole length of it with the camera beside it. Each piece
  // leaps as it goes by and stays lit, and at the end the whole road shines at once.
  // (total: how long it counts, which is more than its pieces when camels walk beside it)
  function longest(seat, from, edges, total) {
    const island = deps.island(), pieces = deps.pieces();
    if (!island || !pieces || !edges || !edges.length) return;
    const edge = viewEdge(seat), color = deps.color(seat), n = edges.length;
    const at = edges.map((e) => island.edgePos(e, PIECE_Y));
    const g = window.BOARD.graph(deps.board().size);
    // corner, road, corner, road ... : where each two roads meet
    const pts = [];
    const shared = (a, b) => g.edges[a].v.find((v) => g.edges[b].v.includes(v));
    edges.forEach((e, i) => {
      const [a, b] = g.edges[e].v, out = i + 1 < n ? shared(e, edges[i + 1]) : (shared(e, edges[i - 1]) === a ? b : a);
      if (!i) pts.push(island.vertexPos(n > 1 ? (out === a ? b : a) : b, PIECE_Y));
      pts.push(at[i], island.vertexPos(n > 1 ? out : a, PIECE_Y));
    });
    const path = new THREE.CatmullRomCurve3(pts.map((p) => p.clone().setY(p.y + 0.16)), false, 'centripetal');
    // the camera's own way: the same, with the corners rounded right off
    const drift = (u) => { const p = new THREE.Vector3(); for (let i = -3; i <= 3; i++) p.add(path.getPoint(clamp(u + i * 0.07, 0, 1))); return p.multiplyScalar(1 / 7); };
    const mid = at.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / n);
    const reach = Math.max(...at.map((p) => p.distanceTo(mid)));
    const far = clamp(3.4 + reach * 1.75, 4.6, 11);
    const RUN = 0.95, STOP = RUN + clamp(n * 0.24, 1.5, 3.4), len = STOP + 2.9;
    const ang = edgeAngle(edge);
    const objs = edges.map((e) => pieces.find('road', e) || pieces.find('bridge', e) || pieces.find('ship', e));
    const base = objs.map((o) => (o ? o.position.y : 0));
    const glows = at.map((p, i) => { const m = pool('#ffae22', 0.55, 1.2); m.position.copy(p); m.position.y += 0.055; m.rotation.y = island.edgeAngle(edges[i]); return m; });
    const runner = lamp('#ffd27a', 0.55);
    const passed = new Set();
    const say = from !== null && from !== undefined && from !== seat ? `${deps.name(seat)} takes it from ${deps.name(from)}  ·  +2 points` : `${deps.name(seat)}: ${total > n ? `${total} long with its camels` : `${n} roads in a row`}  ·  +2 points`;
    // when the spark reaches the middle of each road, in seconds after RUN
    const reached = edges.map((_, i) => invEase2((2 * i + 1) / (2 * n)) * (STOP - RUN));
    let awarded = false, shed = 0;
    const v = new THREE.Vector3();
    play({
      len, edge, mood: 'gold',
      begin: () => { for (const m of glows) world.scene.add(m); world.scene.add(runner); sfx.play('whoosh'); },
      cam: (k) => {
        const u = ease2((k - RUN + 0.1) / (STOP - RUN)), back = ease((k - STOP + 0.35) / 1.5);
        return orbit(raised(edge, drift(u).lerp(mid, back), back * reach * 0.22), ang - 0.3 + 0.35 * u + 0.12 * ease((k - STOP) / 2.8), 56 - 12 * back, 3.3 + (far - 3.3) * back - 0.3 * ease((k - STOP - 1) / 2));
      },
      frame: (k) => {
        const u = ease2((k - RUN) / (STOP - RUN)), going = k > RUN - 0.35 && k < STOP + 0.05;
        runner.visible = going;
        path.getPoint(u, runner.position);
        runner.material.opacity = Math.min(1, (k - RUN + 0.35) * 4) * (0.85 + 0.15 * Math.sin(k * 40));
        if (going && k > shed) {
          shed = k + 0.018;
          sparks.one(runner.position, v.set((Math.random() - 0.5) * 0.5, 0.2 + Math.random() * 0.6, (Math.random() - 0.5) * 0.5), '#ffb03a', { life: 0.45 + Math.random() * 0.4, size: 0.05, g: 1.4 });
        }
        const all = k - STOP - 0.1;
        objs.forEach((o, i) => {
          const a = k - RUN - reached[i];
          if (a < 0) return;
          if (!passed.has(i)) { passed.add(i); sfx.play('chime', i); sparks.glitter(at[i], '#ffd86b', 5, { up: 0.7, wide: 0.35 }); }
          glows[i].material.opacity = 0.85 * Math.min(1, a * 6) + 0.15 * bump(a / 0.5);
          glows[i].scale.x = 0.55 + 0.35 * bump(a / 0.5) + 0.6 * ease(all / 0.5) + 0.35 * bump(all / 0.9);
          if (o) o.position.y = base[i] + bump(a / 0.42) * 0.17 - bump((a - 0.42) / 0.16) * 0.012 + bump((all - i * 0.03) / 0.4) * 0.12;
        });
        if (!awarded && k >= STOP + 0.1) {
          awarded = true;
          sfx.play('award');
          for (const p of at) sparks.glitter(p, color, 5);
          for (const p of [pts[0], pts[pts.length - 1]]) sparks.glitter(p, '#ffd86b', 18, { up: 1.6, wide: 0.7, life: 1.1 });
          caption('Longest road', say, edge, color);
        }
      },
      finish: () => {
        objs.forEach((o, i) => { if (o) o.position.y = base[i]; });
        for (const m of [...glows, runner]) { world.scene.remove(m); m.material.dispose(); }
      },
    });
  }

  // largest army: the player's knights file out of one of their own buildings, march along
  // the borders between the tiles behind their banner, and hem the robber in
  function army(seat, from, knights) {
    const island = deps.island(), pieces = deps.pieces(), board = deps.board(), state = deps.state();
    if (!island || !pieces || !state || board.robber === null) return;
    const g = window.BOARD.graph(board.size);
    const way = window.MARCH.route(g, board, { seat, buildings: state.buildings, roads: state.roads, n: clamp(knights || 3, 3, 8) });
    if (!way || !way.slots.length) return;
    const edge = viewEdge(seat), color = deps.color(seat);
    const foe = island.robberPos(board.robber, PIECE_Y), hub = island.hexPos(board.robber, PIECE_Y);
    // a knight's whole way: corner to corner, climbing onto the roads that lie on it
    const paved = (e) => state.roads[e] !== undefined;
    const soft = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
    function walk(verts, edges, d, out) {
      const i = clamp(Math.floor(d), 0, edges.length - 1), u = clamp(d - i, 0, 1);
      out.lerpVectors(island.vertexPos(verts[i], PIECE_Y), island.vertexPos(verts[i + 1], PIECE_Y), u);
      if (paved(edges[i])) out.y += 0.075 * soft((u - 0.12) / 0.08) * soft((0.88 - u) / 0.08);
      return out;
    }
    const men = way.slots.map((q, i) => ({
      m: soldier(color, i === 0), i,
      verts: way.verts.concat(q.verts.slice(1)), edges: way.edges.concat(q.edges),
      far: way.edges.length + q.edges.length - 1 + q.along, yaw: null, there: false,
    }));
    const GO = 0.75, GAP = 0.36, OUT = 0.3;            // seconds; how far apart they march; out of the door
    const long = Math.max(...men.map((q) => q.far - OUT + q.i * GAP));
    const speed = clamp(long / 3.1, 0.8, 1.9), HERE = GO + long / speed, CHEER = HERE + 0.35, len = CHEER + 2.4;
    const start = island.vertexPos(way.from, PIECE_Y);
    const heading = hub.clone().sub(start).setY(0);
    // beside the column, on whichever flank is nearer the player
    const flank = [1, -1].map((s) => Math.atan2(heading.z * s, -heading.x * s)).sort((a, b) => Math.cos(b - edgeAngle(edge)) - Math.cos(a - edgeAngle(edge)))[0];
    const ang = near(edge, flank, 0.9);
    const group = new THREE.Group();
    for (const q of men) { q.m.visible = false; group.add(q.m); }
    const sayFrom = from !== null && from !== undefined && from !== seat ? `${deps.name(seat)} takes it from ${deps.name(from)}  ·  +2 points` : `${deps.name(seat)}: ${knights} knights  ·  +2 points`;
    let step = 0, cheered = false;
    const p = new THREE.Vector3(), q2 = new THREE.Vector3(), cell = pieces.robber.position.clone();
    const lead = men[0], tail = Math.min(men.length - 1, 3) * GAP * 0.5;
    play({
      len, edge, mood: 'gold',
      begin: () => { world.scene.add(group); sfx.play('whoosh'); },
      cam: (k) => {
        // the middle of the column, smoothed round the corners
        const look = new THREE.Vector3(), d = (k - GO) * speed + OUT - tail;
        for (let j = -4; j <= 4; j++) look.add(walk(lead.verts, lead.edges, clamp(d + j * 0.14, 0, lead.far), q2));
        look.multiplyScalar(1 / 9);
        const e = ease((k - HERE + 0.9) / 1.5);
        look.lerp(hub, e * 0.85).setY(PIECE_Y + 0.15);
        return orbit(raised(edge, look, e * 0.5), ang - 0.2 + 0.3 * clamp(k / len, 0, 1) + e * 0.12, 56 - e * 5, 3.5 + e * 0.75 - 0.3 * ease((k - CHEER) / 2.2));
      },
      frame: (k, dt) => {
        let marching = false;
        for (const q of men) {
          const d = (k - GO) * speed - q.i * GAP + OUT;
          q.m.visible = d > 0.02;
          if (!q.m.visible) continue;
          const at = Math.min(d, q.far), going = d < q.far;
          marching = marching || going;
          walk(q.verts, q.edges, at, p);
          // which way: ahead while marching, then round to face the robber
          walk(q.verts, q.edges, Math.min(at + 0.12, q.far), q2);
          if (!going || q2.distanceToSquared(p) < 1e-5) q2.copy(foe);
          const want = Math.atan2(q2.x - p.x, q2.z - p.z);
          q.yaw = q.yaw === null ? want : q.yaw + Math.atan2(Math.sin(want - q.yaw), Math.cos(want - q.yaw)) * Math.min(1, dt * 9);
          // they walk as pieces do when a hand moves them: rocking from foot to foot
          const beat = k * 9.5 + q.i * 0.35, w = going ? 1 : 0;
          q.m.position.copy(p);
          q.m.position.y += w * Math.abs(Math.sin(beat)) * 0.045 + bump((k - CHEER - q.i * 0.07) / 0.42) * 0.2 + bump((k - CHEER - 0.55 - q.i * 0.07) / 0.36) * 0.12;
          q.m.rotation.set(0, q.yaw, w * Math.sin(beat) * 0.1, 'YXZ');
          q.m.scale.setScalar(0.72 * clamp(0.35 + d * 2.2, 0, 1)); // out of the door
          if (q.m.userData.wave) q.m.userData.wave(k);
          if (!going && !q.there) { q.there = true; fx.dust(p, 4); }
        }
        if (marching && k >= step && k > GO) { step = k + Math.PI / 9.5; sfx.play('drum'); fx.puff(q2.copy(men[Math.floor(Math.random() * men.length)].m.position), { color: '#e9d9b0', vy: 0.08, life: 0.7, from: 0.04, to: 0.14, alpha: 0.5 }); }
        // the robber doesn't like it: he shivers, and shuffles round to look for a way out
        const fear = clamp((k - HERE + 0.6) / 0.5, 0, 1);
        pieces.robber.position.x = cell.x + Math.sin(k * 47) * 0.008 * fear;
        pieces.robber.rotation.z = Math.sin(k * 9) * 0.05 * fear;
        if (!cheered && k >= CHEER) {
          cheered = true;
          sfx.play('award');
          for (const q of men) sparks.glitter(q.m.position.clone().setY(q.m.position.y + 0.35), q.i % 2 ? '#ffd86b' : color, 7, { up: 1.1 });
          caption('Largest army', sayFrom, edge, color);
        }
      },
      finish: () => {
        world.scene.remove(group);
        pieces.robber.position.x = cell.x;
        pieces.robber.rotation.z = 0;
        for (const q of men) { if (q.m.visible) fx.dust(q.m.position, 3); if (q.m.userData.dispose) q.m.userData.dispose(); }
      },
    });
  }

  // the win: night falls, the windows light up, and from the winner's own town the camera
  // rises and turns round the whole island while the sky fills with fireworks
  function win(seat, done) {
    const island = deps.island(), pieces = deps.pieces();
    if (!island || !pieces) { if (done) done(); return; }
    const edge = viewEdge(seat), color = deps.color(seat);
    const mine = pieces.ofSeat(seat), bases = new Map();
    const homes = mine.filter((p) => p.kind === 'city' || p.kind === 'settlement' || p.kind === 'port');
    const best = homes.find((p) => p.kind === 'city' || p.kind === 'port') || homes[0];
    const g = window.BOARD.graph(deps.board().size), size = Math.max(g.reach.x / 4.33, g.reach.y / 4);
    const town = best ? best.obj.position.clone() : new THREE.Vector3(0, TILE_H, 0);
    town.y += 0.2;
    const ang = edgeAngle(edge), len = 11.2;
    // a lamp in every window on the island, the winner's brightest
    const lamps = [0, 1, 2, 3, 4, 5].flatMap((k) => pieces.ofSeat(k).filter((p) => p.kind === 'city' || p.kind === 'settlement' || p.kind === 'port').map((p) => {
      const l = lamp('#ffa640', (p.kind === 'city' ? 0.62 : 0.46) * (k === seat ? 1.35 : 0.9), true);
      l.position.copy(p.obj.position); l.position.y += 0.12;
      return { l, much: k === seat ? 0.85 : 0.5, on: 0.5 + Math.random() * 0.9, phase: Math.random() * 9 };
    }));
    const pale = '#fff0c0', KIND = ['peony', 'ring', 'willow', 'peony', 'peony', 'willow', 'ring', 'peony', 'willow', 'peony', 'peony', 'willow'];
    const sky = KIND.map((kind, i) => {
      // up from the sea all round the far side of the island
      const a = ang + Math.PI + [0.1, -0.75, 0.7, -0.3, 1.15, -1.1, 0.4, -0.55, 0, 0.95, -0.9, 0.25][i], r = (3.1 + (i % 3) * 0.9) * size;
      const high = (2.0 + ((i * 7) % 5) * 0.34) * size;
      return { kind, at: i < 9 ? 3.3 + i * 0.6 : 8.5 + (i - 9) * 0.2, x: Math.sin(a) * r, z: Math.cos(a) * r, high, colors: [[color, pale], ['#ffc93a', color], [color, '#ff8a4a'], ['#7fd0ff', pale]][i % 4], up: false, gone: false };
    });
    const RISE = 0.75, over = new THREE.Vector3(0, 0.35 * size, 0);
    let said = false;
    const v = new THREE.Vector3(), here = new THREE.Vector3();
    play({
      len, edge, mood: 'night',
      begin: () => { for (const x of lamps) world.scene.add(x.l); if (deps.sting) deps.sting(); },
      shots: () => [
        { at: 1.3, pose: orbit(town, ang - 0.5, 60, 3.0) },
        { at: 2.3, pose: orbit(town, ang - 0.38, 61, 2.8) },
        { at: 4.8, pose: orbit(over, ang - 0.12, 65, 12.4 * size) },
        { at: len, pose: orbit(over, ang + 0.5, 67, 11.4 * size) },
      ],
      frame: (k) => {
        for (const x of lamps) x.l.material.opacity = x.much * ease((k - x.on) / 0.5) * (0.92 + 0.08 * Math.sin(k * 7 + x.phase)) * (1 - ease((k - len + 0.5) / 0.5));
        // the pieces jump one after another, round and round
        mine.forEach((p, i) => {
          const s = 1.4 + (i % 12) * 0.08;
          if (k < s) return;
          const a = ((k - s) % 1.5) / 0.5;
          if (!bases.has(p.obj)) bases.set(p.obj, p.obj.position.y);
          p.obj.position.y = bases.get(p.obj) + bump(a) * (p.kind === 'road' ? 0.1 : 0.26);
          const sq = bump((a - 1) / 0.3) * 0.12;
          p.obj.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
        });
        for (const f of sky) {
          if (!f.up && k >= f.at - RISE) {
            f.up = true;
            // the rocket: a line of sparks climbing, each a moment after the one below
            for (let j = 0; j < 26; j++) {
              const a = j / 26;
              here.set(f.x, -0.1 + (f.high + 0.1) * (1 - (1 - a) * (1 - a)), f.z);
              sparks.one(here, v.set((Math.random() - 0.5) * 0.15, -0.2, (Math.random() - 0.5) * 0.15), '#ffb45a', { wait: a * RISE, life: 0.4, size: 0.09, g: 0.3 });
            }
          }
          if (!f.gone && k >= f.at) {
            f.gone = true;
            here.set(f.x, f.high, f.z);
            sparks.burst(here, f.colors, f.kind);
            mood.flare(f.kind === 'willow' ? '#ffc861' : f.colors[0], 0.55);
            sfx.play('pop');
          }
        }
        if (!said && k >= 4.4) {
          said = true;
          caption(`${deps.name(seat)} wins!`, deps.winLine ? deps.winLine(seat) : '', edge, color, true);
        }
      },
      finish: () => {
        for (const [o, y] of bases) { o.position.y = y; o.scale.set(1, 1, 1); }
        for (const x of lamps) { world.scene.remove(x.l); x.l.material.dispose(); }
      },
      done,
    });
  }

  // construction: two little builders run up a scaffold, hammer the building together piece by
  // piece, and the scaffold tips over outward to show it off. A city first knocks down the old
  // settlement.
  function build(seat, kind, at) {
    const island = deps.island(), pieces = deps.pieces();
    if (!island || !pieces || !['settlement', 'city', 'port'].includes(kind)) return;
    pieces.claim(kind, at);
    const edge = viewEdge(seat), color = deps.color(seat), city = kind !== 'settlement'; // (a port goes up in a settlement's place too)
    const spot = island.vertexPos(at, PIECE_Y);
    const look = spot.clone(); look.y += 0.13;
    const ang = edgeAngle(edge) + 0.4;
    const wide = city ? 0.29 : 0.19, rig = scaffold(wide, city ? 0.46 : 0.3);
    rig.position.copy(spot);
    rig.userData.raise(0);
    const old = city ? shape('settlement', color, false) : null;
    // the old house stays standing until its scene comes round
    if (old) { old.position.copy(spot); world.scene.add(old); }
    const crew = [0, 1].map((i) => {
      const m = builder(color), a = ang + (i ? -0.75 : 0.75);
      m.position.set(spot.x + Math.sin(a) * (wide + 0.13), spot.y, spot.z + Math.cos(a) * (wide + 0.13));
      m.rotation.y = a + Math.PI;
      m.visible = false;
      return { m, y: m.position.y };
    });
    const DOWN = 0.75, UP = city ? 1.25 : 0.7, P0 = city ? 1.75 : 1.2, STEP = city ? 0.27 : 0.33;
    let parts = null, obj = null, said = false, fallen = false;
    const done = () => P0 + parts.length * STEP + 0.3;
    const knocked = new Set();
    const scene = {
      len: city ? 5.6 : 4.9, edge,
      cam: (k) => orbit(look, ang - 0.35 + 0.85 * ease2(k / scene.len), 58 - 5 * ease2(k / scene.len), (city ? 2.75 : 2.35) - 0.3 * ease2(k / scene.len)),
      begin: () => {
        world.scene.add(rig);
        for (const q of crew) world.scene.add(q.m);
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
            scene.len = done() + 2.2;
          }
        }
        if (old) {
          // the old house shudders and sinks into its own dust
          const a = clamp((k - DOWN) / 0.55, 0, 1);
          old.visible = a < 1;
          old.position.set(spot.x + (a > 0 ? Math.sin(k * 70) * 0.007 : 0), spot.y - a * a * 0.3, spot.z);
          old.rotation.z = a * 0.12;
          if (a > 0 && !knocked.has('old')) { knocked.add('old'); sfx.play('hammer'); fx.dust(spot, 12); chips.fly(spot, [color, '#d8b98a'], 12, { size: 0.026, speed: 0.7, up: 1.3 }); }
          if (a > 0.55 && !knocked.has('gone')) { knocked.add('gone'); fx.dust(spot, 12); }
        }
        rig.userData.raise((k - UP) / 0.6);
        const end = parts ? done() : 99, work = k > P0 - 0.2 && k < end - 0.2;
        crew.forEach((q, i) => {
          const a = clamp((k - UP - 0.1 - i * 0.12) / 0.3, 0, 1);
          q.m.visible = a > 0;
          q.m.scale.setScalar(Math.max(0.01, ease(a)) * 1.25);
          // a blow on every beat, by turns; and at the end, hats off and a hop
          const b = ((k - P0) / STEP + i * 0.5) % 1;
          q.m.userData.swing(work ? (b < 0.75 ? 0 : (b - 0.75) / 0.25) : k >= end ? -0.6 : 0);
          q.m.position.y = q.y + (work ? bump(b / 0.7) * 0.018 : 0) + bump((k - end - 0.45 - i * 0.1) / 0.36) * 0.11 + bump((k - end - 0.95 - i * 0.1) / 0.36) * 0.09;
        });
        if (!parts) return;
        parts.forEach((p, i) => {
          const a = (k - P0 - i * STEP) / 0.24;
          if (a < 0) return;
          p.m.visible = true;
          // swung in from above, and knocked home
          const e = Math.min(1, a), w = a > 1 ? wobble((a - 1) * 0.24) : 0;
          p.m.position.y = p.y + (1 - e * e) * 0.3;
          p.m.scale.set(p.s.x * (1 + w * 0.12), p.s.y * (1 - w * 0.2), p.s.z * (1 + w * 0.12));
          if (!knocked.has(i) && a >= 1) {
            knocked.add(i);
            sfx.play('hammer');
            const hit = spot.clone(); hit.y += p.y;
            chips.fly(hit, ['#e6cfa0', '#c9a36a', color], 4, { size: 0.014, speed: 0.5, up: 0.8 });
            fx.puff(hit, { color: '#e9d9b0', vx: (Math.random() - 0.5) * 0.4, vz: (Math.random() - 0.5) * 0.4, vy: 0.1, life: 0.6, from: 0.05, to: 0.16, alpha: 0.5 });
          }
        });
        rig.userData.fall((k - end) / 0.6);
        if (!fallen && k >= end + 0.5) { fallen = true; sfx.play('build'); fx.dust(spot, 14); chips.fly(spot, ['#d8b98a', '#c9a36a'], 8, { size: 0.018, speed: 0.9, up: 0.8 }); }
        // the finished building gives a little bounce
        const w = wobble(k - end - 0.45) * (k > end + 0.45 ? 1 : 0);
        obj.scale.set(1 - w * 0.05, 1 + w * 0.1, 1 - w * 0.05);
        if (!said && k >= end + 0.5) {
          said = true;
          sparks.glitter(look.clone().setY(look.y + 0.1), '#ffd86b', 16, { up: 1.1, wide: 0.6, size: 0.035 });
          caption(`A new ${kind}`, `${deps.name(seat)}  ·  +1 point`, edge, color);
        }
      },
      finish: () => {
        world.scene.remove(rig);
        for (const q of crew) { world.scene.remove(q.m); q.m.userData.dispose(); }
        if (old) world.scene.remove(old);
        const o = obj || pieces.find(kind, at);
        if (o) {
          o.visible = true;
          o.scale.set(1, 1, 1);
          if (parts) for (const p of parts) { p.m.visible = true; p.m.position.y = p.y; p.m.scale.copy(p.s); }
        }
      },
    };
    play(scene);
  }

  // Seafarers: a road or ship reaches a fog tile. The camera drops to it, the clouds blow
  // away, and the tile rises out of the sea (or there's only open water)
  const ICON = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛰️', paper: '📜', cloth: '🧵', coin: '💰' };
  const FOUND = { forest: 'a forest', pasture: 'a pasture', fields: 'wheat fields', hills: 'clay hills', mountains: 'mountains', desert: 'a desert', gold: 'a gold field', spice: 'a spice village', lair: 'a pirate lair' };
  function discover(seat, hex, terrain, token, gains) {
    const island = deps.island();
    if (!island) return;
    const edge = viewEdge(seat);
    const color = deps.color(seat);
    const look = island.hexPos(hex, 0);
    const ang = edgeAngle(edge);
    const land = window.BOARD.isLand(terrain);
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
      if (land) { tile.position.y = -0.9; tile.visible = false; } // all of it under water, treetops too
      if (deps.revealed) deps.revealed();
    };
    const gain = gains ? Object.entries(gains).map(([r, n]) => `+${n} ${ICON[r]}`).join(' ') : '';
    const say = terrain === 'shoal' ? ['Fish!', `${deps.name(seat)} finds a shoal${gain ? `  ·  ${gain}` : ''}`]
      : !land ? ['Open sea', `${deps.name(seat)} finds only water`]
      : terrain === 'gold' ? ['Gold!', `${deps.name(seat)} finds a gold field  ·  pick 1 card`]
        : [terrain === 'lair' ? 'Pirates!' : 'Land ho!', `${deps.name(seat)} finds ${FOUND[terrain] || 'new land'}${gain ? `  ·  ${gain}` : ''}`];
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
          // (they thin into wisps rather than shrink to dots)
          q.p.scale.copy(q.s).multiplyScalar(Math.max(0.001, 1 - c * 0.6));
          q.p.visible = c < 0.72;
          if (!q.p.visible && !q.gone) { q.gone = true; for (let i = 0; i < 3; i++) fx.puff(q.p.getWorldPosition(new THREE.Vector3()), { color: '#ffffff', vx: q.out.x * 0.5 + (Math.random() - 0.5) * 0.3, vz: q.out.z * 0.5 + (Math.random() - 0.5) * 0.3, vy: 0.12, life: 1.1, from: 0.42, to: 0.8, alpha: 0.5 }); }
        }
        if (land && tile) {
          const a = clamp((k - RISE0) / (RISE1 - RISE0), 0, 1);
          tile.visible = a > 0;
          tile.position.y = -0.9 * (1 - ease(a)) + bump(clamp((k - RISE1) / 0.3, 0, 1)) * 0.04;
          if (!splashed && a > 0) {
            splashed = true;
            sfx.play('build');
            if (fx) for (let i = 0; i < 3; i++) fx.dust(look.clone().setY(-0.05), 10, '#ffffff');
          }
        }
        if (!said && k >= (land ? RISE1 : CLEAR + 0.6)) {
          said = true;
          sfx.play(terrain === 'gold' ? 'award' : land ? 'chime' : 'tap');
          if (land) sparks.glitter(look.clone().setY(TILE_H + 0.1), terrain === 'gold' ? '#ffd84a' : color, terrain === 'gold' ? 16 : 8);
          caption(say[0], say[1], edge, terrain === 'gold' ? '#ffd84a' : land ? color : '#9fd3e6');
        }
      },
      finish: () => {
        open();
        if (tile) { tile.position.y = 0; tile.visible = true; }
        island.dropFog(fog);
        fog = null;
      },
    });
  }

  // Explorers: the third crew is ashore and the pirates' stockade falls. Behind it, gold.
  function capture(hex, seat, points, token) {
    const island = deps.island();
    if (!island) return;
    const edge = viewEdge(seat), color = deps.color(seat), ang = edgeAngle(edge), look = island.hexPos(hex, TILE_H);
    const BOOM = 2.0, crews = [];
    const band = Object.entries(points).map(([k, n]) => [+k, n]);
    let old = null, won = false, said = false, hits = 0;
    const turn = () => { if (!won) { won = true; island.reveal(hex, 'gold', token); } };
    const words = band.sort((a, b) => b[1] - a[1]).map(([k, n]) => `${deps.name(k)} +${n}`).join('  ·  ');
    play({
      len: 5.0, edge, mood: 'gloom',
      shots: () => [
        { at: 0.9, pose: orbit(look, ang - 0.2, 54, 3.9) },
        { at: BOOM, pose: orbit(look, ang, 57, 3.4) },
        { at: 5.0, pose: orbit(look, ang + 0.4, 52, 3.9) },
      ],
      begin: () => {
        sfx.play('drum');
        old = island.tiles[hex];
        for (let i = 0; i < 6; i++) {
          const m = shape('crew', deps.color(band[i % band.length][0]), false), a = (i / 6) * Math.PI * 2;
          m.position.set(look.x + Math.cos(a) * 0.2, look.y, look.z + Math.sin(a) * 0.2);
          m.rotation.y = Math.PI / 2 - a;
          world.scene.add(m);
          crews.push({ m, a });
        }
      },
      frame: (k) => {
        // they charge outward, come back, and cheer
        const run = bump(clamp((k - 0.7) / 1.6, 0, 1));
        crews.forEach((q, i) => {
          const r = 0.2 + run * 0.2;
          q.m.position.set(look.x + Math.cos(q.a) * r, look.y + 0.01 + (k > 0.6 && k < 2.4 ? Math.abs(Math.sin(k * 11 + i)) * 0.06 : 0) + bump((k - BOOM - 0.9 - i * 0.07) / 0.4) * 0.2, look.z + Math.sin(q.a) * r);
        });
        if (k > 0.9 && k < BOOM && k >= hits) {
          hits = k + 0.22;
          const a = Math.random() * 6.28, at = look.clone().add(new THREE.Vector3(Math.cos(a) * 0.5, 0.12, Math.sin(a) * 0.5));
          sfx.play('hammer'); sparks.strike(at); fx.dust(at, 5);
          if (old) old.position.x = look.x + (Math.random() - 0.5) * 0.012;
        }
        if (k >= BOOM && !won) {
          shake = 0.5;
          sfx.play('slam');
          for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; fx.dust(look.clone().add(new THREE.Vector3(Math.cos(a) * 0.45, 0.1, Math.sin(a) * 0.45)), 14, i % 2 ? '#8f8778' : '#d9cdb4'); }
          chips.fly(look.clone().setY(look.y + 0.15), ['#4a382a', '#7a5f49', '#191a20', '#ffc21f'], 26, { size: 0.036, speed: 1.4, up: 2.1 });
          turn();
        }
        if (!said && k >= BOOM + 0.6) {
          said = true;
          sfx.play('award');
          mood.set('gold', 0.6);
          sparks.glitter(look.clone().setY(look.y + 0.15), '#ffd84a', 22, { up: 1.4, wide: 0.7 });
          caption('The pirate lair falls!', `${words}  ·  they were guarding gold`, edge, color);
        }
      },
      finish: () => { shake = 0; turn(); for (const q of crews) world.scene.remove(q.m); },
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
      len: 3.6, edge, mood: 'gloom',
      shots: () => [
        { at: 0.9, pose: orbit(look, ang, 52, 5.2) },
        { at: 3.6, pose: orbit(look, ang + 0.3, 58, 4.4) },
      ],
      begin: () => { sfx.play('lurk'); pieces.pirateStart(world.time + 0.9); },
      frame: (k) => {
        if (!said && k >= 2.5) {
          said = true;
          sfx.play('slam');
          if ((deps.state() || { expansions: {} }).expansions.explorers) caption(`${deps.name(seat)} sends out a pirate!`, 'Sailing past costs everyone else a coin', edge, deps.color(seat));
          else caption('The pirate sets sail!', 'No ship may be built or moved beside him', edge, '#ff8072');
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
    const [nx, nz] = camera.side(edge);
    const ang = Math.atan2(side.x, side.z) + (nx * side.x + nz * side.z < 0 ? Math.PI : 0); // side on, from the nearer flank
    let hit = 0, said = 0;
    play({
      len, edge, mood: 'storm',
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
          sparks.strike(at);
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
          sparks.glitter(look.clone().setY(look.y + 0.45), '#ffd86b', 18);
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
    mood.set(null, 0.3);
    if (camera.held && pose) camera.takeBack(pose);
    pose = null;
  }

  return { attack, metropolis, robber, longest, army, win, build, discover, capture, pirate, skip, reset, eta, get playing() { return !!scene; } };
}
