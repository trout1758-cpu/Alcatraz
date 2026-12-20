// Harris Party Pack — background music for the TV, made live with Web Audio
// (no sound files: every song is a few lines of notes that a game hands over).
//
//   MUSIC.define({ name: song, ... })   a game's songs and stings (see below)
//   MUSIC.play('name')                  crossfade to a looping song ('' or null: fade out)
//   MUSIC.sting('name')                 a one-shot jingle over the music
//   MUSIC.hurry(true)                   the song's hurry-up layer (and a little faster)
//   MUSIC.on / MUSIC.set(bool) / MUSIC.toggle()   remembered on this TV
//   MUSIC.onchange                      called when it's switched on or off
//   MUSIC.setVolume(0..1)               Settings > Sound (remembered on this TV)
//
// A song:
//   { bpm, swing (0..0.3), bars, vol,
//     chords: ['Fmaj7', 'Em7', ...]          one per bar (repeats)
//     keys:  '..x...x...x..x..'             chord hits on 16 steps (x = hit, - = hold, . = rest)
//     pad:   true                           keys play soft and long
//     arp:   '0 1 2 3 2 1 ...'              chord tones played one at a time by a pluck (+12 an octave up: 0^)
//     bass:  '0 . . 0 . 2 . 0^ ...'          chord tones for the bass (0 = root, 1 = third, 2 = fifth, 3 = seventh)
//     drums: { k, s, c, h, o, sh }          kick, snare, clap, hat, open hat, shaker: 16 (or 32) steps
//     lead:  ['A4 . C5 . E5 - - . ...', ...] one string per bar, loops on its own
//     hurry: { drums: {...}, speed: 1.1 } }
// A sting: { bpm, notes: [[step, 'lead'|'pluck'|'keys'|'bass'|'kick'|'snare'|'crash', 'C5' or ['C4','E4'], steps]] }
(function () {
  'use strict';
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  const AC = window.AudioContext || window.webkitAudioContext;
  const SONGS = {};
  let ctx = null, out = null, musicBus = null, noise = null;
  let cur = null;          // the song playing: { name, song, gain, step, at }
  let want = null;         // the song that should be playing
  let hurry = false;
  let timer = 0;

  const MUSIC = {
    on: store.get('hpp-music') !== 'off',
    volume: store.get('hpp-volume') === null ? 0.8 : Math.max(0, Math.min(1, +store.get('hpp-volume') || 0)),
    onchange: null,
    define(songs) { Object.assign(SONGS, songs); },
    play(name) { want = name || null; if (ready()) switchTo(want); },
    sting(name) { if (MUSIC.on && ready() && SONGS[name]) playSting(SONGS[name]); },
    hurry(on) { hurry = !!on; },
    set(on) {
      MUSIC.on = !!on;
      store.set('hpp-music', MUSIC.on ? 'on' : 'off');
      if (ready()) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.08);
      if (MUSIC.onchange) MUSIC.onchange(MUSIC.on);
    },
    // 0 to 1, from Settings > Sound
    setVolume(v) {
      MUSIC.volume = Math.max(0, Math.min(1, +v || 0));
      store.set('hpp-volume', String(MUSIC.volume));
      if (ready()) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.05);
    },
    toggle() { MUSIC.set(!MUSIC.on); },
  };

  // ---- the audio context: browsers only allow sound after a tap or a key press ----------
  function boot() {
    if (ctx || !AC) return;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = level();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    out.connect(comp).connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.connect(out);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    timer = setInterval(tick, 25);
  }
  // at the default 80% it plays exactly as loud as it always has
  function level() { return MUSIC.on ? 0.625 * MUSIC.volume : 0; }
  const ready = () => !!ctx && ctx.state === 'running';
  function wake() {
    boot();
    if (!ctx) return;
    const go = () => { if (ready() && want !== (cur && cur.name)) switchTo(want); };
    if (ctx.state !== 'running') ctx.resume().then(go, () => {}); else go();
  }
  ['pointerdown', 'keydown', 'touchend'].forEach((ev) => document.addEventListener(ev, wake, true));
  // the apps let pages play sound straight away
  setTimeout(wake, 0);

  // ---- notes and chords -------------------------------------------------------------------
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(name) {
    const m = /^([A-G])([b#]?)(-?\d)$/.exec(name);
    if (!m) return null;
    return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const QUAL = {
    '': [0, 4, 7, 12], m: [0, 3, 7, 12], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10],
    6: [0, 4, 7, 9], m6: [0, 3, 7, 9], sus4: [0, 5, 7, 12], sus2: [0, 2, 7, 12], dim: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8, 12],
  };
  const chordCache = {};
  function chord(name) {
    if (chordCache[name]) return chordCache[name];
    const m = /^([A-G][b#]?)(.*)$/.exec(name);
    let root = midi(m[1] + '3');
    if (root < midi('E3')) root += 12;                 // keep the bass and the voicing in a comfy range
    const iv = QUAL[m[2]] || QUAL[''];
    return (chordCache[name] = { root, tones: iv.map((i) => root + i) });
  }

  // "x . - 0^ A4" token strings: 16 per bar, spaces optional for single-character patterns
  const toks = (s) => (/\s/.test(s.trim()) ? s.trim().split(/\s+/) : s.split(''));
  // how many steps a token at i lasts: itself plus the holds after it
  function len(arr, i) {
    let n = 1;
    while (arr[(i + n) % arr.length] === '-' && n < arr.length) n++;
    return n;
  }

  // ---- instruments -------------------------------------------------------------------------
  function env(g, t, a, peak, d, sus, end, r) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(peak * sus, t + a, d);
    g.gain.setTargetAtTime(0.0001, end, r);
  }
  function osc(type, f, t, stop, to, detune = 0) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    o.connect(to);
    o.start(t);
    o.stop(stop);
    return o;
  }
  function filter(type, f, q = 0.7) {
    const x = ctx.createBiquadFilter();
    x.type = type;
    x.frequency.value = f;
    x.Q.value = q;
    return x;
  }

  const INST = {
    keys(t, notes, dur, v, to, soft) {
      const lp = filter('lowpass', soft ? 1400 : 2600);
      lp.connect(to);
      for (const n of notes) {
        const g = ctx.createGain();
        g.connect(lp);
        env(g, t, soft ? 0.25 : 0.008, v * 0.11, soft ? 1.2 : 0.25, soft ? 0.8 : 0.45, t + dur, soft ? 0.5 : 0.12);
        osc('triangle', hz(n), t, t + dur + 2, g, -4);
        osc('sine', hz(n + 12), t, t + dur + 2, g, 3);
      }
    },
    pluck(t, n, dur, v, to) {
      const lp = filter('lowpass', 3200, 2);
      lp.frequency.setValueAtTime(3600, t);
      lp.frequency.exponentialRampToValueAtTime(500, t + 0.25);
      const g = ctx.createGain();
      lp.connect(g).connect(to);
      env(g, t, 0.004, v * 0.12, 0.12, 0.2, t + dur, 0.06);
      osc('square', hz(n), t, t + dur + 0.6, lp);
    },
    bass(t, n, dur, v, to) {
      const lp = filter('lowpass', 520, 3);
      lp.frequency.setValueAtTime(900, t);
      lp.frequency.exponentialRampToValueAtTime(320, t + 0.18);
      const g = ctx.createGain();
      lp.connect(g).connect(to);
      env(g, t, 0.006, v * 0.34, 0.18, 0.6, t + dur * 0.92, 0.05);
      osc('sawtooth', hz(n), t, t + dur + 0.4, lp);
      osc('sine', hz(n), t, t + dur + 0.4, g);
    },
    lead(t, n, dur, v, to) {
      const lp = filter('lowpass', 2800);
      const g = ctx.createGain();
      lp.connect(g).connect(to);
      env(g, t, 0.012, v * 0.12, 0.3, 0.7, t + dur, 0.08);
      const a = osc('triangle', hz(n), t, t + dur + 0.5, lp);
      const b = osc('square', hz(n), t, t + dur + 0.5, lp, 6);
      b.disconnect();
      const bg = ctx.createGain();
      bg.gain.value = 0.25;
      b.connect(bg).connect(lp);
      // a little vibrato on long notes
      if (dur > 0.35) {
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = 5.5;
        lg.gain.setValueAtTime(0, t);
        lg.gain.linearRampToValueAtTime(12, t + 0.35);
        lfo.connect(lg);
        lg.connect(a.detune);
        lg.connect(b.detune);
        lfo.start(t);
        lfo.stop(t + dur + 0.5);
      }
    },
    kick(t, v, to) {
      const g = ctx.createGain();
      g.connect(to);
      env(g, t, 0.002, v * 0.9, 0.08, 0.3, t + 0.12, 0.05);
      const o = osc('sine', 140, t, t + 0.4, g);
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.14);
    },
    hit(t, v, to, type, f, q, dur, gain) {
      const s = ctx.createBufferSource();
      s.buffer = noise;
      const x = filter(type, f, q);
      const g = ctx.createGain();
      s.connect(x).connect(g).connect(to);
      env(g, t, 0.001, v * gain, dur * 0.4, 0.2, t + dur * 0.5, dur * 0.3);
      s.start(t, Math.random() * 0.5);
      s.stop(t + dur + 0.2);
    },
    snare(t, v, to) {
      INST.hit(t, v, to, 'bandpass', 1800, 0.8, 0.18, 0.5);
      const g = ctx.createGain();
      g.connect(to);
      env(g, t, 0.001, v * 0.18, 0.04, 0.1, t + 0.05, 0.03);
      osc('triangle', 190, t, t + 0.15, g);
    },
    clap(t, v, to) { for (const d of [0, 0.012, 0.026]) INST.hit(t + d, v, to, 'bandpass', 1300, 1.2, 0.14, 0.35); },
    hat(t, v, to) { INST.hit(t, v, to, 'highpass', 7500, 0.7, 0.05, 0.16); },
    open(t, v, to) { INST.hit(t, v, to, 'highpass', 6500, 0.7, 0.3, 0.12); },
    shaker(t, v, to) { INST.hit(t, v, to, 'bandpass', 5200, 1.5, 0.06, 0.09); },
    crash(t, v, to) { INST.hit(t, v, to, 'highpass', 4000, 0.5, 1.6, 0.22); },
  };

  // ---- playing a song ----------------------------------------------------------------------
  function prep(song) {
    if (song._p) return song._p;
    const p = {
      keys: song.keys ? toks(song.keys) : null,
      arp: song.arp ? toks(song.arp) : null,
      bass: song.bass ? toks(song.bass) : null,
      drums: {},
      hurryDrums: {},
      lead: (song.lead || []).map(toks),
    };
    for (const [k, v] of Object.entries(song.drums || {})) p.drums[k] = toks(v);
    for (const [k, v] of Object.entries((song.hurry && song.hurry.drums) || {})) p.hurryDrums[k] = toks(v);
    return (song._p = p);
  }

  function switchTo(name) {
    const now = ctx.currentTime;
    if (cur && cur.name === name) return;
    if (cur) {
      cur.gain.gain.setTargetAtTime(0.0001, now, 0.25);
      const old = cur.gain;
      setTimeout(() => old.disconnect(), 2500);
      cur = null;
    }
    const song = name && SONGS[name];
    if (!song) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.setTargetAtTime(song.vol == null ? 1 : song.vol, now + 0.05, 0.3);
    g.connect(musicBus);
    cur = { name, song, p: prep(song), gain: g, step: 0, at: now + 0.1 };
  }

  function stepLen(song) {
    const speed = hurry && song.hurry ? song.hurry.speed || 1 : 1;
    return 60 / (song.bpm * speed) / 4;
  }

  function tick() {
    if (!cur || !ready()) return;
    const ahead = ctx.currentTime + 0.15;
    while (cur.at < ahead) {
      const sl = stepLen(cur.song);
      const swing = cur.step % 2 ? (cur.song.swing || 0) * sl : 0;
      playStep(cur, cur.step, Math.max(cur.at + swing, ctx.currentTime), sl);
      cur.at += sl;
      cur.step++;
    }
  }

  function playStep(c, step, t, sl) {
    const { song, p, gain } = c;
    const s16 = step % 16;
    const bars = song.bars || song.chords.length;
    const bar = Math.floor(step / 16) % bars;
    const ch = chord(song.chords[bar % song.chords.length]);
    const at = (arr) => arr[step % arr.length];
    if (p.keys) {
      const tk = at(p.keys);
      if (tk === 'x') INST.keys(t, ch.tones.slice(0, 4).map((n) => n + 12), len(p.keys, step % p.keys.length) * sl, 1, gain, song.pad);
    }
    if (p.arp) {
      const tk = at(p.arp);
      if (tk !== '.' && tk !== '-') {
        const up = tk.endsWith('^') ? 12 : 0;
        const n = ch.tones[(+tk.replace('^', '')) % ch.tones.length] + 12 + up;
        INST.pluck(t, n, len(p.arp, step % p.arp.length) * sl, s16 % 4 === 0 ? 1 : 0.7, gain);
      }
    }
    if (p.bass) {
      const tk = at(p.bass);
      if (tk !== '.' && tk !== '-') {
        const up = tk.endsWith('^') ? 12 : 0;
        const n = ch.tones[(+tk.replace('^', '')) % ch.tones.length] - 12 + up;
        INST.bass(t, n, len(p.bass, step % p.bass.length) * sl, 1, gain);
      }
    }
    const drums = hurry && song.hurry ? Object.assign({}, p.drums, p.hurryDrums) : p.drums;
    for (const [k, arr] of Object.entries(drums)) {
      const tk = at(arr);
      if (tk === '.' || tk === '-') continue;
      const v = tk === 'X' ? 1 : tk === 'x' ? 0.75 : 0.4;
      const fn = { k: 'kick', s: 'snare', c: 'clap', h: 'hat', o: 'open', sh: 'shaker' }[k];
      if (fn) INST[fn](t, v * (k === 'k' ? 1 : 0.9), gain);
    }
    if (p.lead.length) {
      const line = p.lead[Math.floor(step / 16) % p.lead.length];
      const tk = line[s16];
      const n = tk && midi(tk);
      if (n != null) {
        // holds can run on into the next bar's line
        let d = 1;
        for (let i = s16 + 1; i < 16 && line[i] === '-'; i++) d++;
        INST.lead(t, n, d * sl, 1, gain);
      }
    }
  }

  function playSting(st) {
    const sl = 60 / st.bpm / 4;
    const t0 = ctx.currentTime + 0.03;
    const g = ctx.createGain();
    g.gain.value = 0.8 * (st.vol == null ? 1 : st.vol);
    g.connect(out);
    // duck the music under the sting
    if (cur) {
      const len16 = Math.max(...st.notes.map((n) => n[0] + (n[3] || 1)));
      musicBus.gain.setTargetAtTime(0.35, t0, 0.05);
      musicBus.gain.setTargetAtTime(1, t0 + len16 * sl, 0.4);
    }
    for (const [step, inst, note, steps = 1] of st.notes) {
      const t = t0 + step * sl;
      const d = steps * sl;
      const notes = (Array.isArray(note) ? note : [note]).map(midi);
      if (inst === 'keys') INST.keys(t, notes, d, 1.2, g);
      else if (inst === 'kick' || inst === 'snare' || inst === 'crash' || inst === 'clap' || inst === 'hat' || inst === 'open') INST[inst](t, 1, g);
      else for (const n of notes) INST[inst](t, n, d, 1.1, g);
    }
    setTimeout(() => g.disconnect(), 8000);
  }

  // for tests: what's playing, and how loud it is right now
  MUSIC.debug = () => {
    if (!ctx) return { state: 'none' };
    if (!MUSIC._an) { MUSIC._an = ctx.createAnalyser(); out.connect(MUSIC._an); }
    const a = new Float32Array(2048);
    MUSIC._an.getFloatTimeDomainData(a);
    let peak = 0, sum = 0;
    for (const x of a) { peak = Math.max(peak, Math.abs(x)); sum += x * x; }
    return { state: ctx.state, song: cur && cur.name, hurry, peak, rms: Math.sqrt(sum / a.length) };
  };

  window.MUSIC = MUSIC;
})();
