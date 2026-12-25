// Garbage Band — songs people add themselves, typed in or read from a MIDI file.
// Used by the page that adds them (add/) and by the big screen, which checks every
// song again before it keeps it. A song that's added stays on that screen only.
(function (root) {
  'use strict';
  const GB = root.GB || require('./rules.js');
  const MAX_NOTES = 3000, IDS = ['melody', 'thirds', 'fifths', 'bass'];
  const LOOKS = [['#c9302a', '#ffe08a'], ['#1d8a76', '#f7f1e3'], ['#3a5fc8', '#ffd9ec'], ['#b0307a', '#cfe0ff'], ['#e0701f', '#24172b']];
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const name = (m) => SHARP[m % 12] + (Math.floor(m / 12) - 1);
  const num = (n) => String(+n.toFixed(9));
  class Oops extends Error {}
  const tokens = (text) => String(text).replace(/\|/g, ' | ').replace(/[♯]/g, '#').replace(/[♭]/g, 'b').trim().split(/\s+/).filter(Boolean);
  function length(tok, d, usual) {
    if (d === undefined) return usual;
    const m = /^(\d*\.?\d+)(?:\/(\d+))?$/.exec(d), n = m ? +m[1] / (+m[2] || 1) : 0;
    if (!(n > 0 && n <= 64)) throw new Oops(`I can't read the length in "${tok}"`);
    return n;
  }

  // Typed notes -> [{ beat, midi }]. "E5:2" is two beats. The octave number
  // holds until the next one: "B4 A C5 D" is B4 A4 C5 D5. It starts at 5.
  function readNotes(text) {
    const notes = [];
    let beat = 0, oct = 5;
    for (const tok of tokens(text)) {
      if (tok === '|') continue;
      const [n, d, more] = tok.split(':');
      const m = /^([A-Ga-g])([#b]?)(\d?)$/.exec(n);
      if ((!m && !/^[-–—rR]$/.test(n)) || more !== undefined) throw new Oops(`I can't read the note "${tok}"`);
      if (m) {
        const pc = STEP[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
        if (m[3]) oct = +m[3];
        notes.push({ beat, midi: 12 * (oct + 1) + pc });
      }
      beat += length(tok, d, 1);
    }
    return { notes, beats: beat };
  }

  // Typed chords -> the two harmony lines, each chord's third and fifth, struck when it
  // changes. "C | G7 | Am:2 F:2": a chord lasts a bar unless it says otherwise.
  function readChords(text, meter) {
    const third = [], fifth = [];
    let beat = 0;
    for (const tok of tokens(text)) {
      if (tok === '|') continue;
      const [c, d] = tok.split(':');
      const m = /^([A-G])([#b]?)(m(?!aj)|min|-|dim|°)?/.exec(c);
      if (!m && !/^[-–—]$/.test(c)) throw new Oops(`I can't read the chord "${tok}"`);
      if (m) {
        const r = STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), dim = /dim|°/.test(m[3] || '');
        // from E4 up, where they sit under most tunes
        const at = (pc) => { let n = 60 + (((pc % 12) + 12) % 12); if (n < 64) n += 12; return n; };
        third.push({ beat, midi: at(r + (m[3] ? 3 : 4)) });
        fifth.push({ beat, midi: at(r + (dim ? 6 : 7)) });
      }
      beat += length(tok, d, meter);
    }
    return { third, fifth, beats: beat };
  }

  // notes on a timeline -> the string songs.js uses, filled out to `beats`
  function write(notes, beats) {
    const out = [];
    let at = 0;
    notes.forEach((n, i) => {
      if (n.beat > at + 1e-6) out.push('-:' + num(n.beat - at));
      const end = i + 1 < notes.length ? notes[i + 1].beat : beats;
      out.push(`${name(n.midi)}:${num(end - n.beat)}`);
      at = end;
    });
    if (!notes.length) out.push('-:' + num(beats));
    return out.join(' ');
  }

  // parts: [{ name, bass, notes: [{ beat, midi }] }], the tune first.
  // pickup: beats before the first full bar.
  function make({ title, bpm, meter, pickup = 0, beats = 0, parts }) {
    title = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!title) throw new Oops('The song needs a name');
    meter = Math.max(2, Math.min(12, Math.round(+meter) || 4));
    bpm = Math.max(GB.BPM[0], Math.min(GB.BPM[1], Math.round(+bpm) || 120));
    parts = parts.filter((p) => p.notes.length).slice(0, IDS.length);
    if (!parts.length) throw new Oops('There are no notes yet');
    if (parts.reduce((n, p) => n + p.notes.length, 0) > MAX_NOTES) throw new Oops('That song is too long');
    const lead = pickup > 0 ? meter - (pickup % meter || meter) : 0;
    let end = beats + lead;
    for (const p of parts) for (const n of p.notes) end = Math.max(end, n.beat + lead + 0.25);
    end = Math.ceil(end / meter - 1e-6) * meter;
    return {
      title, bpm, meter,
      parts: parts.map((p, i) => ({ id: IDS[i], name: i ? String(p.name || 'Harmony ' + i).slice(0, 18) : 'Melody', inst: p.bass ? 'bass' : 'chime', verse: write(p.notes.map((n) => ({ beat: n.beat + lead, midi: n.midi })), end) })),
    };
  }

  function typed({ title, bpm, meter, pickup, tune, chords }) {
    const t = readNotes(tune), m = Math.round(+meter) || 4, up = Math.max(0, Math.min(m - 1, +pickup || 0));
    const c = readChords(chords || '', m), late = (l) => l.map((n) => ({ beat: n.beat + up, midi: n.midi }));
    return make({ title, bpm, meter: m, pickup: up, beats: t.beats, parts: [{ notes: t.notes }, { name: 'Harmony 1', notes: late(c.third) }, { name: 'Harmony 2', notes: late(c.fifth) }] });
  }

  // ---- MIDI files ------------------------------------------------------------------
  // -> { bpm, meter, lines: [{ name, notes }] }. Each track becomes one line, or two or
  // three (highest first) where it plays chords. Drums are left out. Times snap to
  // twelfths of a beat, which fits both sixteenths and triplets.
  function readMidi(buffer) {
    const b = new DataView(buffer), text = (at, n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(b.getUint8(at + i)); return s; };
    if (b.byteLength < 14 || text(0, 4) !== 'MThd') throw new Oops('That isn’t a MIDI file');
    const div = b.getUint16(12);
    if (div & 0x8000 || !div) throw new Oops('I can’t read this kind of MIDI file');
    let at = 8 + b.getUint32(4), bpm = 0, meter = 0, track = 0;
    const voices = new Map(), names = {};
    while (at + 8 <= b.byteLength) {
      const id = text(at, 4), end = Math.min(b.byteLength, at + 8 + b.getUint32(at + 4));
      at += 8;
      if (id !== 'MTrk') { at = end; continue; }
      let t = 0, run = 0;
      const vary = () => { let v = 0, c; do { c = b.getUint8(at++); v = v * 128 + (c & 127); } while (c & 128); return v; };
      while (at < end) {
        t += vary();
        let s = b.getUint8(at);
        if (s & 128) at++; else s = run;
        if (s === 0xff) {
          const type = b.getUint8(at++), n = vary();
          if (type === 3 && !names[track]) names[track] = text(at, Math.min(n, 40)).replace(/[^\x20-\x7e]/g, '').trim();
          if (type === 0x51 && !bpm) bpm = Math.round(6e7 / ((b.getUint8(at) << 16) | (b.getUint8(at + 1) << 8) | b.getUint8(at + 2)));
          if (type === 0x58 && !meter) meter = b.getUint8(at) * 4 / 2 ** b.getUint8(at + 1);
          at += n;
        } else if (s === 0xf0 || s === 0xf7) at += vary();
        else if (s >= 0x80 && s < 0xf0) {
          run = s;
          const kind = s >> 4, ch = s & 15, n = b.getUint8(at++), v = kind === 12 || kind === 13 ? 0 : b.getUint8(at++);
          if (kind === 9 && v && ch !== 9) {
            const key = track + '/' + ch, beat = Math.round((t / div) * 12) / 12;
            if (!voices.has(key)) voices.set(key, { track, at: new Map() });
            const on = voices.get(key).at;
            if (!on.has(beat)) on.set(beat, new Set());
            on.get(beat).add(n);
          }
        } else throw new Oops('This MIDI file is damaged');
      }
      at = end;
      track++;
    }
    const lines = [];
    let first = Infinity;
    for (const v of voices.values()) {
      const beats = [...v.at.keys()].sort((x, y) => x - y), label = names[v.track] || 'Track ' + (v.track + 1);
      first = Math.min(first, beats[0]);
      for (let i = 0; i < 3; i++) {
        const notes = beats.flatMap((beat) => { const m = [...v.at.get(beat)].sort((x, y) => y - x)[i]; return m === undefined ? [] : [{ beat, midi: m }]; });
        // a line under the top one only counts if it's there a fair part of the time
        if (notes.length && (!i || notes.length >= beats.length * 0.1)) lines.push({ name: i ? `${label} ${i + 1}` : label, notes });
      }
    }
    if (!lines.length) throw new Oops('There are no notes in that file');
    meter = meter >= 2 && meter === Math.round(meter) ? meter : 4;
    // skip whole bars of silence at the start
    const skip = Math.floor(first / meter) * meter;
    for (const l of lines) for (const n of l.notes) n.beat -= skip;
    return { bpm: bpm || 120, meter, lines };
  }

  // A song from somewhere else -> the same song if every bit of it makes sense, or null.
  function check(s) {
    try {
      const parts = s.parts.slice(0, IDS.length).map((p) => {
        if (typeof p.verse !== 'string' || p.verse.length > 90000) throw new Oops('too long');
        const r = GB.readPart(p.verse);
        if (r.notes.some((n) => !(n.midi >= 21 && n.midi <= 108)) || !(r.beats > 0 && r.beats < 4000)) throw new Oops('out of range');
        return { name: p.name, bass: p.inst === 'bass', notes: r.notes, beats: r.beats };
      });
      return make({ title: s.title, bpm: s.bpm, meter: s.meter, beats: Math.max(...parts.map((p) => p.beats)), parts });
    } catch (e) { return null; }
  }

  // what the lobby needs on top: an id, a look and the usual number of verses
  function dress(song, id) {
    let n = 0;
    for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 997;
    const [a, b] = LOOKS[n % LOOKS.length];
    return Object.assign({}, song, { id, verses: 1, pickup: 0, own: true, look: { a, b } });
  }

  const OWN = { typed, readMidi, make, check, dress, readNotes, readChords, Oops, MAX: 12 };
  root.GB_OWN = OWN;
  if (typeof module !== 'undefined') module.exports = OWN;
})(typeof window !== 'undefined' ? window : globalThis);
