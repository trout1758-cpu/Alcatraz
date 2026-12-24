// Settlers — tablet sounds: short recordings of wood, cards, dice and acoustic instruments
// (../../sounds, built by tools/settlers/sounds/build.py; who made them: sounds/CREDITS.md).
// Browsers keep audio locked until a touch, so the page calls unlock() on taps.
//
//   play(name)       a sound; ones with several takes never play the same take twice running
//   play('chime', n) n 0..10 climbs the scale
const DIR = new URL('../../sounds/', import.meta.url);

// how many takes of each there are (name1.mp3, name2.mp3...; a single one is name.mp3)
const TAKES = {
  // pieces and cards on the table
  tap: 3, road: 4, build: 4, ship: 3, hammer: 4, dice: 4, land: 3,
  card: 3, gain: 3, steal: 2, trade: 3, coin: 2, offer: 2,
  // played on instruments
  turn: 1, robber: 1, start: 1, fanfare: 1, award: 1, win: 1, chime: 11,
  // cutscenes
  whoosh: 2, slam: 2, lurk: 1, warhorn: 1, drum: 3, pop: 3,
  // the island, all the time
  sea: 1, birds: 1, rain: 1,
};
const TUNED = new Set(['turn', 'robber', 'start', 'fanfare', 'award', 'win', 'chime', 'lurk', 'warhorn']); // these stay in tune
const LOOP_PAD = 0.5; // the loops carry half a second of themselves at both ends (see build.py)

export function createSfx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let ctx = null, master = null;
  const clips = {};  // file -> decoded sound, once it has arrived
  const last = {};   // name -> { take, at }
  // the pack's Settings > Volume
  const vol = () => {
    try { const v = localStorage.getItem('hpp-volume'); return v === null ? 0.8 : Math.max(0, Math.min(1, +v || 0)); } catch (e) { return 0.8; }
  };

  // fetched and decoded straight away, so the first touch already has its sound
  const files = Object.entries(TAKES).flatMap(([name, n]) => (n === 1 ? [name] : Array.from({ length: n }, (_, i) => name + (i + 1))));
  const decoder = Offline ? new Offline(2, 1, 44100) : null;
  const ready = Promise.all(files.map(async (f) => {
    try {
      const r = await fetch(new URL(`${f}.mp3`, DIR));
      if (!r.ok || !decoder) return;
      const data = await r.arrayBuffer();
      clips[f] = await new Promise((ok, no) => { const p = decoder.decodeAudioData(data, ok, no); if (p) p.catch(no); });
      if (f in level) ambience();
    } catch (e) { /* a missing sound never stops the game */ }
  }));

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = vol();
    // several things landing at once stay clear instead of crackling
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -8; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.15;
    master.connect(limit).connect(ctx.destination);
    ambience();
  }

  // waves and a few birds, very quietly under the game, and rain when it rains
  const looping = {}, level = { sea: 1, birds: 1, rain: 0 }; // level: how much of each, 0 to 1
  function ambience() {
    if (!ctx) return;
    for (const f of Object.keys(level)) {
      if (looping[f] || !clips[f] || !level[f]) continue;
      const src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
      looping[f] = { g, at: level[f] };
      src.buffer = clips[f]; src.loop = true;
      src.loopStart = LOOP_PAD; src.loopEnd = clips[f].duration - LOOP_PAD;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level[f], t + 4);
      src.connect(g).connect(master);
      src.start(t, LOOP_PAD + Math.random() * (src.loopEnd - LOOP_PAD));
    }
  }

  // how hard it rains and how dark it is, 0 to 1: the birds keep quiet at night and in the wet
  function weather(rain, night) {
    level.rain = rain;
    level.birds = (1 - night) * (1 - rain);
    if (!ctx) return;
    for (const [f, l] of Object.entries(looping)) {
      if (Math.abs(level[f] - l.at) < 0.02 && (level[f] > 0 || !l.at)) continue;
      l.at = level[f];
      l.g.gain.cancelScheduledValues(ctx.currentTime);
      l.g.gain.setTargetAtTime(l.at, ctx.currentTime, 0.6);
    }
    ambience();
  }

  function play(name, arg) {
    const n = TAKES[name];
    if (!ctx || ctx.state !== 'running' || !n) return;
    const was = last[name] || { take: -1, at: -1 }, now = ctx.currentTime;
    let take = 0;
    if (name === 'chime') take = Math.max(0, Math.min(n - 1, Math.floor(arg) || 0));
    else {
      if (now - was.at < 0.05) return; // two at the very same moment are just one, louder
      if (n > 1) { take = Math.floor(Math.random() * (n - (was.take < 0 ? 0 : 1))); if (was.take >= 0 && take >= was.take) take++; }
    }
    const clip = clips[n === 1 ? name : name + (take + 1)];
    if (!clip) return;
    last[name] = { take, at: now };
    master.gain.value = vol();
    const src = ctx.createBufferSource();
    src.buffer = clip;
    // no two knocks are quite alike (the dice keep time with the dice you see)
    if (!TUNED.has(name) && name !== 'dice') src.playbackRate.value = 0.97 + Math.random() * 0.06;
    src.connect(master);
    src.start();
  }

  // the first touch anywhere unlocks sound
  window.addEventListener('pointerdown', unlock, { once: true });
  return { play, weather, unlock, ready };
}
