// Garbage Band — the sounds, made from scratch (no recordings), on the phones and in
// the playback. Every note is worked out once ahead of time, so a tap only has to
// press play: that's what keeps the delay as short as the phone allows.
(function (root) {
  'use strict';
  const freq = (m) => 440 * 2 ** ((m - 69) / 12);
  // [times the note's pitch, loudness, seconds to fade to a third]
  // a chime cut from a metal pipe: a pure note with a short bright clang on top
  const CHIME = [[1, 1, 0.95], [2, 0.16, 0.5], [2.756, 0.2, 0.28], [5.404, 0.1, 0.09], [8.93, 0.05, 0.04]];
  // a plucked washtub bass: mostly overtones, because a phone can't play the low part
  const BASS = [[1, 1, 0.5], [2, 0.75, 0.42], [3, 0.5, 0.3], [4, 0.32, 0.2], [5, 0.2, 0.13], [6, 0.12, 0.09], [8, 0.06, 0.05]];

  function wave(inst, midi, rate) {
    const f = freq(midi), parts = inst === 'bass' ? BASS : CHIME;
    const len = Math.floor(rate * (inst === 'bass' ? 1.6 : 3.2));
    const out = new Float32Array(len);
    // high bells fade sooner than low ones, like real pipes
    const slow = inst === 'bass' ? 1 : Math.min(1.35, Math.max(0.6, (660 / f) ** 0.5));
    for (const [mult, amp, fade] of parts) {
      const w = 2 * Math.PI * f * mult / rate;
      if (f * mult > rate * 0.45 || f * mult > 11000) continue;
      const k = Math.exp(-1 / (fade * slow * rate));
      // small speakers lose the bottom, so low chimes lean on their octave
      let a = mult === 2 && f < 480 && inst !== 'bass' ? amp * 2.2 : amp;
      for (let i = 0; i < len && a > 0.0002; i++) { out[i] += a * Math.sin(w * i); a *= k; }
    }
    const rise = Math.max(1, Math.floor(rate * 0.0015)), end = Math.floor(rate * 0.05);
    let top = 0;
    for (let i = 0; i < len; i++) {
      if (i < rise) out[i] *= i / rise;
      if (i > len - end) out[i] *= (len - i) / end;
      const v = Math.abs(out[i]);
      if (v > top) top = v;
    }
    for (let i = 0; i < len; i++) out[i] *= 0.85 / top;
    return out;
  }

  const parse = (key) => ({ inst: key[0] === 'b' ? 'bass' : 'chime', midi: +key.slice(1) });

  let ctx = null, quiet = null;
  const buffers = new Map(), ringing = new Map();

  // Call from a tap: phones only allow sound after one.
  function wake() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      // an iPhone's silent switch mutes web pages unless they say they're playing music
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }
      ctx = new AC({ latencyHint: 'interactive' });
      for (const k of wanted) load(k);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => { /* needs a tap */ });
    // older iPhones: a silent sound on the page does the same job
    if (!navigator.audioSession && /iPhone|iPad|iPod/.test(navigator.userAgent) && !quiet) {
      quiet = new Audio(URL.createObjectURL(wav(new Float32Array(8000), 8000)));
      quiet.loop = true;
      quiet.play().catch(() => { quiet = null; });
    }
    return ctx;
  }

  let wanted = [];
  function load(key) {
    if (!ctx || buffers.has(key)) return;
    const { inst, midi } = parse(key);
    const data = wave(inst, midi, ctx.sampleRate);
    const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    b.getChannelData(0).set(data);
    buffers.set(key, b);
  }
  // get these ready before they're needed
  function prepare(keys) { wanted = keys.slice(); if (ctx) for (const k of keys) load(k); }

  // ring a bell now, or at a time on the audio clock
  function ring(key, when = 0, gain = 1) {
    if (!ctx) return null;
    load(key);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buffers.get(key);
    g.gain.value = gain;
    src.connect(g).connect(ctx.destination);
    src.start(when);
    const t = when || ctx.currentTime;
    const old = ringing.get(key);
    // striking a bell that's still ringing stops the old sound
    if (old) { old.g.gain.setTargetAtTime(0, t, 0.02); old.src.stop(t + 0.15); }
    const it = { src, g };
    ringing.set(key, it);
    src.onended = () => { if (ringing.get(key) === it) ringing.delete(key); };
    return it;
  }

  // the metronome: a soft wood block
  let block = null;
  function tock(when, strong, gain = 1) {
    if (!ctx) return;
    if (!block) {
      const n = Math.floor(ctx.sampleRate * 0.09);
      block = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = block.getChannelData(0);
      for (let i = 0; i < n; i++) {
        const t = i / ctx.sampleRate;
        d[i] = Math.min(1, t / 0.0015) * (Math.sin(2 * Math.PI * 820 * t) * Math.exp(-t / 0.014) + 0.35 * Math.sin(2 * Math.PI * 1370 * t) * Math.exp(-t / 0.007));
      }
    }
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = block;
    src.playbackRate.value = strong ? 1 : 0.8;
    g.gain.value = (strong ? 0.3 : 0.2) * gain;
    src.connect(g).connect(ctx.destination);
    src.start(when);
    return { src, g };
  }

  // ---- a recording as a sound file -----------------------------------------------------
  // taps: [[key, ms]], exactly as they were played
  function mix(taps, rate = 44100) {
    if (!taps.length) return new Float32Array(rate);
    const first = Math.min(...taps.map((t) => t[1])), last = Math.max(...taps.map((t) => t[1]));
    const lead = 400;
    const out = new Float32Array(Math.ceil((last - first + lead + 3300) / 1000 * rate));
    const waves = new Map();
    const byKey = new Map();
    for (const [k, ms] of taps) { if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(ms); }
    for (const [k, times] of byKey) {
      const { inst, midi } = parse(k);
      const w = waves.get(k) || wave(inst, midi, rate);
      times.sort((a, b) => a - b);
      times.forEach((ms, i) => {
        const at = Math.round((ms - first + lead) / 1000 * rate);
        const cut = i + 1 < times.length ? Math.round((times[i + 1] - ms) / 1000 * rate) : w.length;
        const soft = rate * 0.02;
        for (let j = 0; j < w.length; j++) {
          let v = w[j];
          if (j > cut) { const f = Math.exp(-(j - cut) / soft); if (f < 0.001) break; v *= f; }
          out[at + j] += v;
        }
      });
    }
    let top = 0;
    for (let i = 0; i < out.length; i++) top = Math.max(top, Math.abs(out[i]));
    for (let i = 0; i < out.length; i++) out[i] *= 0.9 / (top || 1);
    return out;
  }

  function wav(samples, rate) {
    const b = new DataView(new ArrayBuffer(44 + samples.length * 2));
    const text = (at, s) => { for (let i = 0; i < s.length; i++) b.setUint8(at + i, s.charCodeAt(i)); };
    text(0, 'RIFF'); b.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVEfmt ');
    b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true);
    text(36, 'data'); b.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
    return new Blob([b.buffer], { type: 'audio/wav' });
  }

  root.GBSound = { wake, prepare, ring, tock, mix, wav, wave, get ctx() { return ctx; } };
  if (typeof module !== 'undefined') module.exports = root.GBSound;
})(typeof window !== 'undefined' ? window : globalThis);
