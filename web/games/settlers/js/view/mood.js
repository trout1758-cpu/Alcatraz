// Settlers — the light over the island. Cutscenes borrow it for a while: a gloom when the
// robber comes, a storm for the barbarians, nightfall for the winner's fireworks. It drifts
// from one to the next and always comes back to plain daylight.
import * as THREE from '../vendor/three.module.min.js';

const MOODS = {
  // sun and sky: [color, how strong, compared with daylight]; ground: the light from below; haze: far away
  gloom: { sun: ['#cfc4e6', 0.6], sky: ['#b6bccb', 0.78], ground: '#3a3d4e', haze: '#1c3844' },
  storm: { sun: ['#d6deec', 0.62], sky: ['#a3b6c8', 0.85], ground: '#39464a', haze: '#1b3c48' },
  gold: { sun: ['#ffd9a0', 0.95], sky: ['#cdbfd0', 0.82], ground: '#5a4a3c', haze: '#1d4a62' },
  night: { sun: ['#b4c2ee', 0.42], sky: ['#97a2c0', 0.62], ground: '#33304a', haze: '#0d1a30' },
};

export function createMood(world) {
  const { sun, sky, scene } = world;
  const read = () => ({
    sun: sun.color.clone(), sunI: sun.intensity, sky: sky.color.clone(), skyI: sky.intensity,
    ground: sky.groundColor.clone(), haze: scene.fog.color.clone(),
  });
  let day = null;          // daylight, noted just before it first changes
  let from = null, to = null, t0 = 0, dur = 1;
  let flash = 0;           // a firework lighting everything up for a moment
  const lit = new THREE.Color();
  function write(m) {
    sun.color.copy(m.sun); sun.intensity = m.sunI;
    sky.color.copy(m.sky).lerp(lit, Math.min(0.8, flash)); sky.intensity = m.skyI + flash * 1.1;
    sky.groundColor.copy(m.ground);
    scene.fog.color.copy(m.haze);
    scene.background.copy(m.haze);
  }
  const between = (a, b, k) => ({
    sun: a.sun.clone().lerp(b.sun, k), sunI: a.sunI + (b.sunI - a.sunI) * k, sky: a.sky.clone().lerp(b.sky, k), skyI: a.skyI + (b.skyI - a.skyI) * k,
    ground: a.ground.clone().lerp(b.ground, k), haze: a.haze.clone().lerp(b.haze, k),
  });
  const now = () => { const a = Math.min(1, (world.time - t0) / dur); return between(from, to, a * a * (3 - 2 * a)); };

  // name: one of MOODS, or null for daylight
  function set(name, seconds = 0.9) {
    if (!day) { if (!name) return; day = read(); from = to = day; }
    from = now();
    const m = MOODS[name];
    to = m ? { sun: new THREE.Color(m.sun[0]), sunI: day.sunI * m.sun[1], sky: new THREE.Color(m.sky[0]), skyI: day.skyI * m.sky[1], ground: new THREE.Color(m.ground), haze: new THREE.Color(m.haze) } : day;
    t0 = world.time; dur = seconds;
    world.wake(seconds + 0.2);
  }
  function flare(color, much) { flash = Math.max(flash, much); lit.set(color); }

  world.onFrame((t, dt) => {
    if (!day) return;
    flash = Math.max(0, flash - dt * 2.4 * (0.25 + flash));
    write(now());
    if (to === day && t - t0 >= dur && !flash) day = from = to = null; // plain daylight again
  });
  return { set, flare };
}
