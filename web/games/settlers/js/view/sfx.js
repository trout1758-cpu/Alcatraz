// Settlers — tablet sounds, made on the spot with WebAudio (no sound files).
// Browsers keep audio locked until a touch, so the page calls unlock() on taps.
export function createSfx() {
  let ctx = null, master = null;
  // the pack's Settings > Volume
  const vol = () => {
    try { const v = localStorage.getItem('hpp-volume'); return v === null ? 0.8 : Math.max(0, Math.min(1, +v || 0)); } catch (e) { return 0.8; }
  };

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = vol();
    master.connect(ctx.destination);
    startAmbience();
  }

  // ---- the island's own sound: waves washing in and out, now and then a gull or a bird ----
  let amb = null;
  function startAmbience() {
    // a few seconds of brown-ish noise, looped, through a low filter: the sea
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    // slow swells, a wave every seven seconds or so
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = 0.14; depth.gain.value = 0.035;
    lfo.connect(depth).connect(g.gain);
    src.connect(lp).connect(g).connect(master);
    src.start(); lfo.start();
    amb = { g };
    const later = (fn, min, max) => setTimeout(() => { fn(); later(fn, min, max); }, (min + Math.random() * (max - min)) * 1000);
    later(gull, 9, 22);
    later(bird, 5, 13);
  }
  function gull() {
    if (!ctx || ctx.state !== 'running') return;
    const n = 2 + ((Math.random() * 2) | 0);
    for (let i = 0; i < n; i++) tone('sine', [1500 - i * 60, 950], i * 0.26, 0.22, 0.03);
  }
  function bird() {
    if (!ctx || ctx.state !== 'running') return;
    const base = 2600 + Math.random() * 900;
    for (let i = 0; i < 3 + ((Math.random() * 3) | 0); i++) tone('sine', [base, base * 1.25], i * 0.09, 0.06, 0.018);
  }

  // a single note: type, frequency (or [from, to]), start offset, length, loudness
  function tone(type, f, at, len, gain = 0.25) {
    const t0 = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    if (Array.isArray(f)) { o.frequency.setValueAtTime(f[0], t0); o.frequency.exponentialRampToValueAtTime(f[1], t0 + len); }
    else o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    o.connect(g).connect(master);
    o.start(t0);
    o.stop(t0 + len + 0.02);
  }

  // a burst of filtered noise: wood clacks, dice rattles
  function noise(at, len, freq, gain = 0.3, q = 1.5) {
    const t0 = ctx.currentTime + at;
    const n = Math.floor(ctx.sampleRate * len);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(master);
    src.start(t0);
  }

  const SOUNDS = {
    tap: () => tone('sine', 880, 0, 0.07, 0.12),
    dice: () => { for (let i = 0; i < 7; i++) noise(i * 0.09 + Math.random() * 0.03, 0.05, 1800 + Math.random() * 1200, 0.35, 4); },
    land: () => { noise(0, 0.08, 900, 0.5, 3); noise(0.07, 0.06, 1300, 0.3, 3); },
    build: () => { noise(0, 0.06, 600, 0.6, 5); noise(0.11, 0.06, 800, 0.45, 5); tone('triangle', 330, 0.02, 0.18, 0.12); },
    road: () => { noise(0, 0.05, 700, 0.5, 5); },
    gain: () => { tone('triangle', 784, 0, 0.12, 0.13); tone('triangle', 1175, 0.08, 0.18, 0.11); },
    card: () => { noise(0, 0.12, 3000, 0.25, 0.8); tone('sine', 660, 0.05, 0.12, 0.08); },
    steal: () => { tone('square', [500, 220], 0, 0.22, 0.07); },
    robber: () => { tone('sawtooth', 110, 0, 0.5, 0.09); tone('sawtooth', 104, 0.05, 0.5, 0.07); },
    trade: () => { tone('triangle', 523, 0, 0.1, 0.12); tone('triangle', 659, 0.08, 0.1, 0.12); tone('triangle', 784, 0.16, 0.16, 0.12); },
    offer: () => { tone('sine', 988, 0, 0.1, 0.1); tone('sine', 1319, 0.1, 0.14, 0.09); },
    turn: () => { tone('sine', 587, 0, 0.16, 0.1); tone('sine', 880, 0.1, 0.24, 0.1); },
    start: () => { [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, i * 0.1, 0.3, 0.12)); },
    fanfare: () => { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, i * 0.08, 0.25, 0.12)); },
    win: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('triangle', f, i * 0.14, 0.4, 0.14)); },
    // cutscenes
    whoosh: () => { noise(0, 0.5, 500, 0.18, 0.7); noise(0.1, 0.4, 900, 0.12, 0.7); },
    slam: () => { tone('sine', [140, 38], 0, 0.6, 0.5); noise(0, 0.3, 180, 0.9, 1.2); noise(0.02, 0.5, 90, 0.6, 1); },
    lurk: () => { [196, 185, 156].forEach((f, i) => tone('sawtooth', f, i * 0.22, 0.5, 0.05)); tone('sine', 98, 0, 1.2, 0.12); },
    chime: (n = 0) => { const f = 523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, n)] / 12); tone('triangle', f, 0, 0.35, 0.1); tone('sine', f * 2, 0.01, 0.2, 0.04); },
    drum: () => { tone('sine', [120, 60], 0, 0.18, 0.4); noise(0, 0.08, 400, 0.3, 1); },
    pop: () => { noise(0, 0.12, 1500, 0.35, 0.6); tone('sine', [300, 120], 0, 0.15, 0.12); for (let i = 0; i < 6; i++) noise(0.15 + Math.random() * 0.5, 0.03, 4000 + Math.random() * 3000, 0.08, 3); },
    hammer: () => { noise(0, 0.05, 1400 + Math.random() * 300, 0.5, 6); tone('triangle', 520 + Math.random() * 60, 0, 0.06, 0.06); },
    award: () => { [392, 523, 659, 784, 659, 1047].forEach((f, i) => tone('triangle', f, i * 0.11 + (i > 3 ? 0.1 : 0), 0.35, 0.12)); },
  };

  function play(name, arg) {
    if (!ctx || ctx.state !== 'running' || !SOUNDS[name]) return;
    master.gain.value = vol();
    try { SOUNDS[name](arg); } catch (e) { /* never let a sound stop the game */ }
  }

  // the first touch anywhere unlocks sound
  window.addEventListener('pointerdown', unlock, { once: true });
  return { play, unlock };
}
