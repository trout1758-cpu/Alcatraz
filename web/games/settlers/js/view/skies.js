// Settlers — day, night and weather over the island. js/skies.js says what hour it is and
// what's falling; this moves the sun, colors the light, lights the windows after dark and
// lets the rain and snow through (falling.js). It drifts there slowly after every turn.
// mood.js puts the light on the scene, and cutscenes lay their own over it.
import * as THREE from '../vendor/three.module.min.js';
import { createFalling } from './falling.js';
import { lamp } from './actors.js';
import { snowed } from './kit.js';

// the light through the day. sun and sky: [color, how strong, compared with noon]; ground: the
// light from below; haze: the sea far away
const HOURS = [
  [4.4, { sun: ['#b3c4f2', 0.5], sky: ['#a9b3d2', 0.9], ground: '#343b56', haze: '#0f2540' }],
  [6.4, { sun: ['#ffbf96', 0.75], sky: ['#d6c2d2', 0.98], ground: '#4c4a58', haze: '#3b5d7c' }],
  [7.6, { sun: ['#ffe2b8', 0.92], sky: ['#d6e2f6', 0.97], ground: '#3f553f', haze: '#23658a' }],
  [9.5, null], [15.5, null], // plain daylight
  [17.6, { sun: ['#ffd193', 0.95], sky: ['#dcd8e6', 0.92], ground: '#4d5140', haze: '#28607c' }],
  [19.2, { sun: ['#ffb588', 0.8], sky: ['#d2bccd', 0.95], ground: '#524558', haze: '#3f4d70' }],
  [21, { sun: ['#b3c4f2', 0.5], sky: ['#a9b3d2', 0.9], ground: '#343b56', haze: '#0f2540' }],
  [28.4, { sun: ['#b3c4f2', 0.5], sky: ['#a9b3d2', 0.9], ground: '#343b56', haze: '#0f2540' }],
];
const NOON = 11;
const soft = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

export function createSkies(world, { sfx, pieces, fine }) {
  const { ambient, daylight, sun } = world;
  const { night } = window.SKIES;
  const falling = createFalling(world);
  const keys = HOURS.map(([at, m]) => [at, m ? {
    sun: new THREE.Color(m.sun[0]), sunI: daylight.sunI * m.sun[1], sky: new THREE.Color(m.sky[0]), skyI: daylight.skyI * m.sky[1],
    ground: new THREE.Color(m.ground), haze: new THREE.Color(m.haze),
  } : daylight]);
  const CLOUD = new THREE.Color('#aebccb'), DULL = new THREE.Color('#33586b'), PALE = new THREE.Color('#5b7f93'), noonSun = sun.position.clone();

  let hour = NOON, goal = NOON;       // now, and where it's drifting to (counts on past midnight)
  let kind = null, rain = 0, snow = 0, lying = 0; // lying: how white the ground is
  let shown = '';

  function light() {
    const h = ((hour - 4.4) % 24 + 24) % 24 + 4.4;
    let i = 0;
    while (h >= keys[i + 1][0]) i++;
    const [a, from] = keys[i], [b, to] = keys[i + 1], k = soft((h - a) / (b - a));
    ambient.sun.copy(from.sun).lerp(to.sun, k); ambient.sunI = from.sunI + (to.sunI - from.sunI) * k;
    ambient.sky.copy(from.sky).lerp(to.sky, k); ambient.skyI = from.skyI + (to.skyI - from.skyI) * k;
    ambient.ground.copy(from.ground).lerp(to.ground, k); ambient.haze.copy(from.haze).lerp(to.haze, k);
    // the sun crosses from one side to the other, then the moon does. They change places with
    // the light all but out, so no shadow is seen to jump
    const up = h >= 6 && h < 20, u = up ? (h - 6) / 14 : ((h < 6 ? h + 24 : h) - 20) / 10;
    sun.position.set((up ? 11 : 7) * (2 * u - 1), up ? 7.5 + 5.5 * Math.sin(u * Math.PI) : 12, -4);
    if (Math.abs(hour - NOON) < 1e-6) sun.position.copy(noonSun);
    const out = 1 - Math.min(soft(Math.abs(h - 20) / 0.8), soft(Math.abs(h - 6) / 0.8), soft(Math.abs(h - 30) / 0.8));
    ambient.sunI *= 1 - 0.85 * out; ambient.skyI *= 1 + 0.55 * out;
    // under the clouds: less sun, softer shadows, a grey sea
    const grey = Math.max(rain, snow * 0.8), lit = 1 - 0.75 * night(h);
    ambient.sun.lerp(CLOUD, grey * 0.6 * lit); ambient.sunI *= 1 - 0.5 * grey;
    ambient.sky.lerp(CLOUD, grey * 0.6 * lit); ambient.skyI *= 1 + 0.14 * grey;
    ambient.haze.lerp(rain >= snow ? DULL : PALE, grey * 0.65 * lit);
  }

  // ---- windows lit after dark: one glow for each house, city and port ----------------------------
  const lamps = [];
  let checked = -1;
  function windows(t) {
    const dark = night(hour);
    if (dark <= 0 || !pieces()) { for (const l of lamps) l.visible = false; return; }
    if (t - checked > 0.4) {
      checked = t;
      const homes = [0, 1, 2, 3, 4, 5].flatMap((k) => pieces().ofSeat(k)).filter((p) => p.kind === 'city' || p.kind === 'settlement' || p.kind === 'port');
      while (lamps.length < homes.length) {
        const l = lamp('#ff8c26', 1, true);
        l.userData.own = (lamps.length * 0.618) % 1;
        world.scene.add(l);
        lamps.push(l);
      }
      lamps.forEach((l, i) => { l.userData.home = homes[i] || null; });
    }
    for (const l of lamps) {
      const p = l.userData.home;
      l.visible = !!p && p.obj.visible && p.obj.children.every((c) => c.visible); // (not while it's being built)
      if (!l.visible) continue;
      const lantern = p.obj.userData.lantern; // (a port's light is up in its lighthouse)
      if (lantern) p.obj.localToWorld(l.position.copy(lantern));
      else { l.position.copy(p.obj.position); l.position.y += 0.12; }
      l.scale.setScalar(p.kind === 'settlement' ? 0.68 : 0.85);
      const own = l.userData.own;
      l.material.opacity = 0.7 * soft((dark - own * 0.6) / 0.4) * (0.94 + 0.06 * Math.sin(t * (2 + own) + own * 40));
    }
  }

  // now: what js/skies.js needs, { seed, turn, seats }, or null for plain daylight (the lobby,
  // or switched off in Settings). jump: be there at once
  function follow(now, jump = false) {
    const key = now ? `${now.seed}.${now.turn}.${now.seats}` : '';
    if (key === shown && !jump) return;
    shown = key;
    const to = now ? window.SKIES.hour(now.turn, now.seats) : NOON;
    // time only ever runs forward
    goal = hour + ((((to - hour) % 24) + 24) % 24);
    if (goal - hour > 23.999) goal = hour;
    kind = now ? window.SKIES.weather(now.seed, now.turn, now.seats) : null;
    if (jump || !now) hour = goal = to;
    if (jump) { rain = kind === 'rain' ? 1 : 0; snow = kind === 'snow' ? 1 : 0; lying = snow; }
    world.wake(0.2);
  }

  const toward = (x, to, dt, up, down) => (x < to ? Math.min(to, x + dt / up) : Math.max(to, x - dt / down));
  world.onFrame((t, dt) => {
    hour += (goal - hour) * (1 - Math.exp(-dt / 7));
    if (goal - hour < 1e-3) hour = goal;
    rain = toward(rain, kind === 'rain' ? 1 : 0, dt, 7, 9);
    snow = toward(snow, kind === 'snow' ? 1 : 0, dt, 7, 9);
    lying = toward(lying, kind === 'snow' ? 1 : 0, dt, 30, 45);
    light();
    snowed.value = soft(lying);
    world.rough = soft(rain); // the sea gets up
    falling.set(soft(rain), soft(snow), fine());
    windows(t);
    sfx.weather(rain, night(hour));
  });
  return { follow, get hour() { return hour; }, get kind() { return kind; } };
}
