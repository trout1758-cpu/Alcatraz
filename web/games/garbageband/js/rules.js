// Garbage Band — the rules, with no screen and no sound: turning a song into bells,
// how hard each bell is, who gets which, and judging taps against the notes.
// Times are milliseconds from the song's first beat. Nothing here ever moves a tap.
(function (root) {
  'use strict';
  const MAX_PLAYERS = 12, MAX_BELLS = 3;
  const BPM = [40, 240];
  const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  // how close a tap has to be, in ms either side of the note, and what it's worth
  const WINDOWS = [{ id: 'perfect', ms: 50, pts: 100 }, { id: 'great', ms: 95, pts: 75 }, { id: 'ok', ms: 150, pts: 45 }];
  const REACH = WINDOWS[WINDOWS.length - 1].ms;
  const EXTRA = 15; // points a tap with no note near it costs

  // 'F#4' -> 66
  function midi(name) {
    const m = /^([A-G])([#b]?)(\d)$/.exec(name);
    if (!m) throw new Error('not a note: ' + name);
    return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }

  // a part's string -> { notes: [{ beat, midi }], beats, bars: [length of each bar] }
  function readPart(text) {
    const notes = [], bars = [];
    let beat = 0, bar = 0;
    // (thirds of a beat don't add up exactly, so everything is rounded to a millionth)
    const near = (n) => Math.round(n * 1e6) / 1e6;
    for (const tok of text.replace(/\|/g, ' | ').trim().split(/\s+/)) {
      if (tok === '|') { bars.push(near(beat - bar)); bar = beat; continue; }
      const [n, d] = tok.split(':');
      if (n !== '-') notes.push({ beat: near(beat), midi: midi(n) });
      const [a, b] = (d || '1').split('/');
      beat += b ? a / b : +a;
    }
    if (near(beat - bar) > 0) bars.push(near(beat - bar));
    return { notes, beats: near(beat), bars };
  }

  // every strike in the chosen parts, in order: [{ beat, key, midi, inst }]
  // (beat 0 is the first full bar; a pickup comes before it)
  // shift: semitones up or down. set: the real chimes there are, { lo, hi }; every note
  // lands on one of them, a whole part moving by octaves where it can.
  function strikes(song, partIds, shift = 0, set = null) {
    const seen = new Map();
    for (const p of song.parts) {
      if (!partIds.includes(p.id)) continue;
      const notes = readPart(p.notes).notes, inst = set ? 'chime' : p.inst;
      const fit = set ? fitter(notes.map((n) => n.midi + shift), set) : (m) => m;
      for (const n of notes) {
        const midi = fit(n.midi + shift), key = inst[0] + midi;
        const beat = Math.round((n.beat - (song.pickup || 0)) * 1e6) / 1e6;
        const at = `${beat}/${key}`;
        if (!seen.has(at)) seen.set(at, { beat, key, midi, inst, main: p.id === 'melody' });
      }
    }
    return [...seen.values()].sort((a, b) => a.beat - b.beat || a.midi - b.midi);
  }
  function fitter(ms, { lo, hi }) {
    const min = Math.min(...ms), max = Math.max(...ms);
    for (const o of [0, 12, -12, 24, -24, 36]) if (min + o >= lo && max + o <= hi) return (m) => m + o;
    return (m) => { while (m < lo) m += 12; while (m > hi) m -= 12; return m; };
  }
  // the family's chimes: 28 of them, every half step up from G4
  // They're numbered from the lowest: 1 to 28.
  const CHIMES = { lo: 67, hi: 94 };
  const chimeNumber = (midi) => midi - CHIMES.lo + 1;
  // The key that puts the chosen parts on the chimes as written, as close to home as
  // it can be (C, then F, G, D and so on). A bass line may move octaves on its own.
  function chimeKey(song, partIds, set = CHIMES) {
    const ms = song.parts.filter((p) => partIds.includes(p.id) && p.inst !== 'bass').flatMap((p) => readPart(p.notes).notes.map((n) => n.midi));
    if (!ms.length) return 0;
    const min = Math.min(...ms), max = Math.max(...ms);
    const k = [0, 5, 7, 2, -5, 3, -2, 4, 1, 6, 8, 9, 10, 11, 12].find((n) => min + n >= set.lo && max + n <= set.hi);
    return k === undefined ? 0 : k;
  }
  const songBeats = (song) => Math.max(...song.parts.map((p) => readPart(p.notes).beats)) - (song.pickup || 0);

  // How hard one bell is to play, on no particular scale: how fast its notes come,
  // its quickest repeat, notes off the beat, and gaps that keep changing.
  function hardness(beats, bpm) {
    const ms = 60000 / bpm;
    const gaps = beats.slice(1).map((b, i) => (b - beats[i]) * ms);
    const quick = gaps.length ? Math.min(...gaps) : 4000;
    const span = Math.max(4000, (beats[beats.length - 1] - beats[0]) * ms);
    const off = beats.filter((b) => Math.abs(b - Math.round(b)) > 0.01).length / beats.length;
    let changes = 0;
    for (let i = 1; i < gaps.length; i++) if (Math.abs(gaps[i] - gaps[i - 1]) > ms * 0.1) changes++;
    const uneven = gaps.length > 1 ? changes / (gaps.length - 1) : 0;
    return 3 * Math.min(3, (beats.length / span) * 1000) + 3 * Math.min(1, 300 / quick) + 2.5 * off + 1.5 * uneven + Math.min(1.5, beats.length / 30);
  }

  // the song's bells, low to high: [{ key, midi, inst, name, oct, count, level 1-5, main }]
  function bells(song, partIds, bpm, shift = 0, set = null) {
    const by = new Map();
    for (const s of strikes(song, partIds, shift, set)) {
      if (!by.has(s.key)) by.set(s.key, { key: s.key, midi: s.midi, inst: s.inst, name: NAMES[s.midi % 12], oct: Math.floor(s.midi / 12) - 1, beats: [], main: false });
      const b = by.get(s.key);
      b.beats.push(s.beat);
      b.main = b.main || s.main;
    }
    const list = [...by.values()].sort((a, b) => a.midi - b.midi);
    const hard = list.map((b) => hardness(b.beats, bpm));
    const lo = Math.min(...hard), hi = Math.max(...hard);
    return list.map((b, i) => ({
      key: b.key, midi: b.midi, inst: b.inst, name: b.name, main: b.main, count: b.beats.length,
      // the octave only matters when the song has two bells with the same letter
      oct: list.some((c) => c !== b && c.name === b.name) ? b.oct : null,
      level: hi - lo < 0.5 ? 3 : 1 + Math.min(4, Math.floor(((hard[i] - lo) / (hi - lo)) * 5)),
    }));
  }

  // ---- who plays what: players are { bells: [keys] } ------------------------------
  // The bell a new player gets: one nobody has, the tune before the harmonies and the
  // busiest first; when they're all taken, double up on the one with the fewest players.
  function nextBell(list, players, not = []) {
    const held = (k) => players.reduce((n, p) => n + (p.bells.includes(k) ? 1 : 0), 0);
    const pool = list.filter((b) => !not.includes(b.key))
      .sort((a, b) => held(a.key) - held(b.key) || (b.main - a.main) || b.count - a.count || a.midi - b.midi);
    return pool.length ? pool[0].key : null;
  }

  // after the song or its parts change: drop bells it doesn't have, and nobody sits out
  function reassign(list, players) {
    const have = new Set(list.map((b) => b.key));
    for (const p of players) p.bells = p.bells.filter((k) => have.has(k)).slice(0, MAX_BELLS);
    // someone doubling up on a bell they were dealt moves to one nobody has
    for (const p of players) {
      const k = !p.picked && p.bells.length === 1 && players.some((q) => q !== p && q.bells.includes(p.bells[0])) ? nextBell(list, players) : null;
      if (k && !players.some((q) => q.bells.includes(k))) p.bells = [k];
    }
    for (const p of players) if (!p.bells.length) { const k = nextBell(list, players); if (k) p.bells = [k]; }
  }

  // Take a bell from the bank (onto the bell `swap`, if it was dropped on one). True if it changed.
  function takeBell(list, p, key, swap) {
    if (!list.some((b) => b.key === key) || p.bells.includes(key)) return false;
    const i = swap ? p.bells.indexOf(swap) : -1;
    if (i >= 0) p.bells = p.bells.map((k, j) => (j === i ? key : k));
    else if (p.bells.length < MAX_BELLS) p.bells = p.bells.concat(key);
    else return false;
    p.picked = true; // chosen, not dealt: reassign leaves it alone
    const order = list.map((b) => b.key);
    p.bells.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    return true;
  }
  function dropBell(p, key) {
    if (!p.bells.includes(key)) return false;
    p.bells = p.bells.filter((k) => k !== key);
    p.picked = p.bells.length > 0;
    return true;
  }

  // ---- judging ----------------------------------------------------------------------
  const rate = (err) => WINDOWS.find((w) => Math.abs(err) <= w.ms) || null;

  // One lane: notes are times, taps are times (both sorted). Each tap goes to the
  // closest note that's still free. Returns { hits: [{ note, tap, err, rate }], missed, extra }.
  // shift is how late the picture runs on this screen (see screenLag).
  function judge(notes, taps, shift = 0) {
    const pairs = [];
    taps.forEach((t, j) => notes.forEach((n, i) => {
      const err = t - shift - n;
      if (Math.abs(err) <= REACH) pairs.push({ i, j, err });
    }));
    pairs.sort((a, b) => Math.abs(a.err) - Math.abs(b.err) || a.i - b.i);
    const noteOf = new Map(), tapOf = new Map();
    for (const p of pairs) if (!noteOf.has(p.i) && !tapOf.has(p.j)) { noteOf.set(p.i, p); tapOf.set(p.j, p); }
    return {
      hits: [...noteOf.values()].sort((a, b) => a.i - b.i).map((p) => ({ note: p.i, tap: p.j, err: p.err, rate: rate(p.err).id })),
      missed: notes.map((_, i) => i).filter((i) => !noteOf.has(i)),
      extra: taps.map((_, j) => j).filter((j) => !tapOf.has(j)),
    };
  }

  // TVs show the picture a little late, by the same amount for the whole room. The
  // middle of everyone's timing errors is that delay; it's taken off when judging
  // (never in the recording). Too few taps to tell: no correction.
  function screenLag(errs) {
    if (errs.length < 6) return 0;
    const s = errs.slice().sort((a, b) => a - b);
    const mid = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
    return Math.max(-120, Math.min(160, mid));
  }

  // The whole song. lanes: [{ who, notes: [ms], taps: [ms] }], who is a player's index.
  // Returns { lag, band: { score, streak }, players: { who: { score, streak, counts, notes, spread } } }
  function results(lanes) {
    const wide = [];
    // a first pass that lets everyone be late together, to find the screen's delay
    for (const l of lanes) for (const h of nearest(l.notes, l.taps, 220)) wide.push(h);
    const lag = screenLag(wide);
    const players = {}, events = [];
    for (const l of lanes) {
      const p = players[l.who] = players[l.who] || { pts: 0, notes: 0, counts: { perfect: 0, great: 0, ok: 0, miss: 0, extra: 0 }, errs: [], ev: [] };
      const taps = l.taps.slice().sort((a, b) => a - b);
      const r = judge(l.notes, taps, lag);
      p.notes += l.notes.length;
      for (const h of r.hits) {
        p.counts[h.rate]++;
        p.pts += WINDOWS.find((w) => w.id === h.rate).pts;
        p.errs.push(h.err);
        p.ev.push({ t: l.notes[h.note], good: true });
      }
      for (const i of r.missed) { p.counts.miss++; p.ev.push({ t: l.notes[i], good: false }); }
      for (const j of r.extra) { p.counts.extra++; p.pts -= EXTRA; p.ev.push({ t: taps[j] - lag, good: false }); }
    }
    let pts = 0, notes = 0;
    for (const p of Object.values(players)) {
      events.push(...p.ev);
      pts += Math.max(0, p.pts);
      notes += p.notes;
      p.score = p.notes ? Math.round(Math.max(0, p.pts) / p.notes) : 0;
      p.streak = longest(p.ev);
      p.spread = p.errs.length ? Math.sqrt(p.errs.reduce((a, e) => a + e * e, 0) / p.errs.length) : null;
      delete p.errs; delete p.ev;
    }
    return { lag, band: { score: notes ? Math.round(pts / notes) : 0, streak: longest(events) }, players };
  }

  function nearest(notes, taps, reach) {
    const out = [];
    for (const t of taps) {
      let best = null;
      for (const n of notes) if (best === null || Math.abs(t - n) < Math.abs(best)) best = t - n;
      if (best !== null && Math.abs(best) <= reach) out.push(best);
    }
    return out;
  }

  function longest(ev) {
    let run = 0, best = 0;
    for (const e of ev.slice().sort((a, b) => a.t - b.t)) { run = e.good ? run + 1 : 0; best = Math.max(best, run); }
    return best;
  }

  const stars = (score) => (score >= 90 ? 5 : score >= 75 ? 4 : score >= 55 ? 3 : score >= 35 ? 2 : score > 0 ? 1 : 0);

  // ---- the phone's idea of the big screen's clock -------------------------------------
  // Each ping gives the offset to within half its round trip, so the quickest one of
  // the last while is the one to believe.
  class Clock {
    constructor(keep = 40) { this.keep = keep; this.s = []; }
    add(sent, theirs, got) {
      this.s.push({ rtt: got - sent, off: theirs - (sent + got) / 2 });
      if (this.s.length > this.keep) this.s.shift();
    }
    get offset() { return this.s.length ? this.s.reduce((a, b) => (b.rtt < a.rtt ? b : a)).off : null; }
    reset() { this.s = []; }
  }

  const GB = { NAMES, CHIMES, chimeNumber, chimeKey, MAX_PLAYERS, MAX_BELLS, BPM, WINDOWS, REACH, midi, readPart, strikes, songBeats, bells, nextBell, reassign, takeBell, dropBell, rate, judge, screenLag, results, nearest, stars, Clock };
  root.GB = GB;
  if (typeof module !== 'undefined') module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
