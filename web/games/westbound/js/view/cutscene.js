// Westbound — cutscenes: short moments for the big events.
//   outlaw(hex, seat)               he crouches, springs and slams down on another tile
//   found(seat, at, eta, gold)      a wagon rolls in and a town goes up
//   win(seat, done)                 night falls, the winner's towns light up, fireworks over the country
// One plays at a time; later ones wait in line. A tap anywhere skips the one playing. While a scene
// plays it borrows the camera (camera.hold / takeBack) and asks the referee to hold the computer
// players, so nobody's move happens off screen.
import * as THREE from '../vendor/three.module.min.js';
import { TILE_H } from './map.js';
import { createSparks } from './sparks.js';
import { createMood } from './mood.js';
import { createChips, lamp } from './bits.js';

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

// deps: { world, camera, fx, sfx, hud, pieces(), map(), board(), hold(ms), name(seat), color(seat), edge(seat), turnEdge() }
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
  // seconds until everything waiting has played (so an outlaw's leap can be timed to its scene)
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

  // the outlaw: he crouches where he stands, springs, and leaps across the country with the
  // camera after him, and lands so hard that the ground flies. The light goes out of the day.
  const GROUND = { forest: ['#3f6b2f', '#6b4a2a'], pasture: ['#6fa03c', '#7a5a34'], fields: ['#e0b23c', '#8a6428'], hills: ['#6b6742', '#2b2826'], mountains: ['#8b9096', '#5f656d'], desert: ['#e0a850', '#b97b34'] };
  function outlaw(hex, seat) {
    const map = deps.map(), pieces = deps.pieces(), board = deps.board();
    if (!map || !pieces || hex === undefined) return;
    const edge = viewEdge(seat);
    const man = pieces.outlaw, land = pieces.outlawTake(hex);
    const to = map.outlawPos(hex), mid = map.hexPos(hex, TILE_H);
    // from his own side of the tile, so that no mountain stands in the way
    const ang = near(edge, Math.atan2(to.x - mid.x, to.z - mid.z), 1.2);
    const terrain = window.BOARD.KINDS[hex], token = board.tokens[hex];
    const NAME = { forest: 'forest stops', pasture: 'ranch stops', fields: 'wheat field stops', hills: 'coal mine stops', mountains: 'mountains stop' };
    const where = terrain === 'desert' || !token ? 'The outlaw hides out in the desert' : `The ${token} ${NAME[terrain]} paying`;
    const CROUCH = 0.7, JUMP = 1.15, LAND = 2.05;
    let from = to, high = 1.4, slammed = false, sprung = false;
    play({
      len: 4.1, edge, mood: 'gloom',
      begin: () => {
        sfx.play('robber');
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
          caption('The outlaw strikes!', where, edge, '#c8372e');
        }
      },
      finish: () => { shake = 0; man.scale.setScalar(1); man.quaternion.identity(); land(slammed); },
    });
  }

  // a new city: the camera rides in beside the wagon, and the town goes up where it stops
  // eta: seconds until the wagon is there; path: the corners it takes
  function found(seat, at, eta, gold, last) {
    const map = deps.map(), pieces = deps.pieces();
    if (!map || !pieces) return;
    const edge = viewEdge(seat), to = map.vertexPos(at, TILE_H), ang = near(edge, edgeAngle(edge) - 0.35), DOWN = eta + 0.45;
    let up = false;
    const look = raised(edge, to, 0.35); look.y += 0.15;
    play({
      len: DOWN + 2.5, edge, mood: 'gold',
      shots: () => [
        { at: Math.max(0.9, eta * 0.75), pose: orbit(look, ang - 0.12, 50, 5.6) },
        { at: DOWN + 0.5, pose: orbit(look, ang, 54, 4.4) },
        { at: DOWN + 2.5, pose: orbit(look, ang + 0.2, 56, 4.1) },
      ],
      frame: (k) => {
        if (up || k < DOWN) return;
        up = true;
        shake = 0.25;
        sfx.play('build');
        setTimeout(() => sfx.play('award'), 250);
        chips.fly(to, ['#c8965a', '#e9d9b0', deps.color(seat)], 14, { size: 0.03, speed: 1.1, up: 1.8 });
        caption(window.BOARD.SITES[at].name, `Founded by ${deps.name(seat)}${gold ? `  ·  ${gold} gold` : ''}${last ? `  ·  ${last}` : ''}`, edge, deps.color(seat));
      },
      finish: () => { shake = 0; },
    });
  }

  // the win: night falls, the windows light up, and from the winner's own town the camera
  // rises and turns round the whole country while the sky fills with fireworks
  function win(seat, done) {
    const map = deps.map(), pieces = deps.pieces();
    if (!map || !pieces) { if (done) done(); return; }
    const edge = viewEdge(seat), color = deps.color(seat);
    const mine = pieces.ofSeat(seat), bases = new Map();
    const homes = mine.filter((p) => p.kind === 'city'), best = homes[homes.length - 1], size = 1.5;
    const town = best ? best.obj.position.clone() : new THREE.Vector3(0, TILE_H, 0);
    town.y += 0.2;
    const ang = edgeAngle(edge), len = 11.2;
    // a lamp in every window on the map, the winner's brightest
    const lamps = [0, 1, 2, 3].flatMap((k) => pieces.ofSeat(k).filter((p) => p.kind === 'city').map((p) => {
      const l = lamp('#ffa640', 0.6 * (k === seat ? 1.35 : 0.9), true);
      l.position.copy(p.obj.position); l.position.y += 0.12;
      return { l, much: k === seat ? 0.85 : 0.5, on: 0.5 + Math.random() * 0.9, phase: Math.random() * 9 };
    }));
    const pale = '#fff0c0', KIND = ['peony', 'ring', 'willow', 'peony', 'peony', 'willow', 'ring', 'peony', 'willow', 'peony', 'peony', 'willow'];
    const sky = KIND.map((kind, i) => {
      // up all round the far side of the map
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
          p.obj.position.y = bases.get(p.obj) + bump(a) * (p.kind === 'rail' ? 0.1 : 0.26);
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

  // a new game or a resumed one: nothing left over from before
  function reset() {
    queue.length = 0;
    if (scene) { scene.done = null; finish(); }
  }

  return { outlaw, found, win, skip, reset, eta, get playing() { return !!scene; } };
}
