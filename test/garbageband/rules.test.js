// Run with: node --test test/*/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const SONGS = require('../../web/games/garbageband/js/songs.js');
const GB = require('../../web/games/garbageband/js/rules.js');
const SOUND = require('../../web/games/garbageband/js/sound.js');
const song = (id) => SONGS.find((s) => s.id === id);
const all = (s) => s.parts.map((p) => p.id);

test('every bar of every part adds up, and a song’s parts are the same length', () => {
  for (const s of SONGS) {
    const lengths = new Set();
    for (const p of s.parts) {
      const r = GB.readPart(p.notes);
      const bars = s.pickup ? r.bars.slice(1) : r.bars;
      if (s.pickup) assert.ok(Math.abs(r.bars[0] - s.pickup) < 1e-5, `${s.id} ${p.id} pickup`);
      bars.forEach((b, i) => assert.equal(b, s.meter, `${s.id} ${p.id} bar ${i + 1}`));
      lengths.add(r.beats);
    }
    assert.equal(lengths.size, 1, s.id);
  }
});

test('any number of verses: every bar still adds up, and the tune repeats exactly', () => {
  for (const s of SONGS) {
    const one = SONGS.withVerses(s, 1), three = SONGS.withVerses(s, 3), len = GB.songBeats(one);
    assert.ok(Math.abs(GB.songBeats(three) - len * 3) < 1e-4, s.id);
    for (const p of three.parts) GB.readPart(p.notes).bars.slice(s.pickup ? 1 : 0).forEach((b, i) => assert.equal(b, s.meter, `${s.id} ${p.id} bar ${i + 1}`));
    // (a harmony can end its last bar differently from the way it leads into the next verse)
    const lead = (n) => n.part !== 'melody' && ((n.beat + len * 4) % len) > len - (s.pickup || 0) - 1e-4;
    const strikes = (song) => song.parts.flatMap((p) => GB.strikes(song, [p.id]).filter((n) => !lead({ part: p.id, beat: n.beat })));
    const a = strikes(one), b = strikes(three);
    assert.ok(a.length, s.id);
    assert.deepEqual(b.map((n) => `${n.beat.toFixed(4)} ${n.key}`).sort(), [0, 1, 2].flatMap((v) => a.map((n) => `${(n.beat + v * len).toFixed(4)} ${n.key}`)).sort(), s.id);
  }
});

test('the tune of Jingle Bells needs just five bells', () => {
  const b = GB.bells(song('jingle'), ['melody'], 120);
  assert.deepEqual(b.map((x) => x.name), ['C', 'D', 'E', 'F', 'G']);
  assert.ok(b.every((x) => x.oct === null && x.level >= 1 && x.level <= 5));
  assert.equal(b.reduce((n, x) => n + x.count, 0), GB.strikes(song('jingle'), ['melody']).length);
  assert.equal(Math.max(...b.map((x) => x.level)), 5);
  assert.equal(Math.min(...b.map((x) => x.level)), 1);
});

test('harmonies can join the pickup, and end the last bar their own way', () => {
  const s = SONGS.withVerses(song('holynight'), 2), at = (beat) => GB.strikes(s, ['fifths']).find((n) => Math.abs(n.beat - beat) < 1e-4).midi;
  assert.equal(at(-2), GB.midi('A4'));
  assert.equal(at(98), GB.midi('A4'));
  assert.equal(at(198), GB.midi('C#5'));
});

test('a pickup comes before the first beat', () => {
  const s = song('santa'), all = GB.strikes(s, ['melody']);
  assert.equal(all[0].beat, -1);
  assert.equal(all[1].beat, 0);
  assert.equal(GB.songBeats(s), 128);
});

test('real chimes in another key: the same song, every note moved', () => {
  const s = song('jingle');
  assert.deepEqual(GB.bells(s, ['melody'], 120, 2).map((b) => b.name), ['D', 'E', 'F♯', 'G', 'A']);
  assert.deepEqual(GB.strikes(s, ['melody'], 2).map((n) => n.beat), GB.strikes(s, ['melody']).map((n) => n.beat));
});

test('on the family’s chimes, every note of every song is one they have', () => {
  const { lo, hi } = GB.CHIMES;
  assert.equal(hi - lo + 1, 28);
  assert.deepEqual([GB.midi('G4'), GB.midi('C5'), GB.midi('Bb6')].map(GB.chimeNumber), [1, 6, 28]);
  for (const s of SONGS) {
    for (const parts of [all(s), ...all(s).map((p) => [p])]) for (let k = -12; k <= 14; k++) {
      for (const n of GB.strikes(s, parts, k, GB.CHIMES)) assert.ok(n.midi >= lo && n.midi <= hi && n.inst === 'chime');
    }
    // in the song's own chime key nothing but the bass changes octave
    const parts = all(s).filter((p) => p !== 'bass'), k = GB.chimeKey(s, parts);
    assert.deepEqual(GB.strikes(s, parts, k, GB.CHIMES), GB.strikes(s, parts, k), s.id);
  }
});

test('two parts on the same pitch at the same moment make one strike', () => {
  for (const s of SONGS) {
    const at = GB.strikes(s, all(s)).map((n) => n.beat + n.key);
    assert.equal(new Set(at).size, at.length);
  }
});

test('new players fill the tune first, then double up', () => {
  const list = GB.bells(song('jingle'), ['melody'], 120);
  const players = [];
  for (let i = 0; i < 8; i++) { const k = GB.nextBell(list, players); players.push({ bells: [k] }); }
  assert.equal(new Set(players.slice(0, 5).map((p) => p.bells[0])).size, 5);
  assert.equal(new Set(players.slice(5).map((p) => p.bells[0])).size, 3);
});

test('up to three bells each, kept low to high; dropping on a bell swaps it', () => {
  const list = GB.bells(song('jingle'), ['melody'], 120);
  const [c, d, e, f, g] = list.map((b) => b.key);
  const p = { bells: [e] };
  assert.ok(GB.takeBell(list, p, g));
  assert.ok(GB.takeBell(list, p, c));
  assert.deepEqual(p.bells, [c, e, g]);
  assert.ok(!GB.takeBell(list, p, d), 'full');
  assert.ok(GB.takeBell(list, p, d, e));
  assert.deepEqual(p.bells, [c, d, g]);
  assert.ok(!GB.takeBell(list, p, 'c999', c));
  assert.ok(GB.dropBell(p, d));
  assert.ok(!GB.dropBell(p, f));
  assert.deepEqual(p.bells, [c, g]);
});

test('changing the parts drops bells that are gone and nobody is left with none', () => {
  const s = song('jingle');
  const players = [{ bells: [] }, { bells: ['c64'] }, { bells: ['c76', 'c64'] }];
  const list = GB.bells(s, ['melody'], 120);
  GB.reassign(list, players);
  for (const p of players) { assert.ok(p.bells.length); assert.ok(p.bells.every((k) => list.some((b) => b.key === k))); }
  assert.deepEqual(players[2].bells, ['c76']);
});

test('adding a harmony moves people who were doubling up, unless they chose to', () => {
  const s = song('jingle'), players = [];
  const tune = GB.bells(s, ['melody'], 120);
  for (let i = 0; i < 8; i++) players.push({ bells: [GB.nextBell(tune, players)] });
  const chose = { bells: [] };
  GB.takeBell(tune, chose, tune[0].key);
  players.push(chose);
  const list = GB.bells(s, all(s), 120);
  GB.reassign(list, players);
  assert.deepEqual(chose.bells, [tune[0].key]);
  assert.ok(new Set(players.flatMap((p) => p.bells)).size >= 8);
});

test('taps go to the closest free note and the rest are extra', () => {
  const r = GB.judge([0, 500, 1000], [20, 480, 560, 1300]);
  assert.deepEqual(r.hits.map((h) => [h.note, h.tap, h.rate]), [[0, 0, 'perfect'], [1, 1, 'perfect']]);
  assert.deepEqual(r.missed, [2]);
  assert.deepEqual(r.extra, [2, 3]);
});

test('a slow screen delays everyone the same, and that is taken off the scores', () => {
  const notes = Array.from({ length: 16 }, (_, i) => i * 500);
  const late = GB.results([{ who: 0, notes, taps: notes.map((n) => n + 90) }, { who: 1, notes, taps: notes.map((n) => n + 95) }]);
  assert.ok(Math.abs(late.lag - 92) < 5);
  assert.equal(late.band.score, 100);
  assert.equal(late.players[0].streak, 16);
  assert.equal(late.band.streak, 32);
});

test('misses, and mashing the button, cost points and streaks', () => {
  const notes = Array.from({ length: 10 }, (_, i) => i * 1000);
  const half = GB.results([{ who: 0, notes, taps: notes.slice(0, 5).concat(notes.slice(6)) }]);
  assert.equal(half.players[0].score, 90);
  assert.equal(half.players[0].streak, 5);
  const mash = Array.from({ length: 100 }, (_, i) => i * 100);
  assert.equal(GB.results([{ who: 0, notes, taps: mash }]).players[0].score, 0);
  assert.equal(GB.results([{ who: 0, notes, taps: [] }]).band.score, 0);
});

test('the clock believes the quickest ping', () => {
  const c = new GB.Clock();
  assert.equal(c.offset, null);
  c.add(0, 1100, 180);
  c.add(200, 1204, 208);
  c.add(300, 1420, 340);
  assert.equal(c.offset, 1000);
});

test('the recording keeps every tap exactly where it was', async () => {
  const rate = 8000;
  const out = SOUND.mix([['c76', 1000], ['c84', 1937]], rate);
  // silence until the first tap, 400 ms in
  const first = out.findIndex((v) => Math.abs(v) > 0.001);
  assert.ok(Math.abs(first - 0.4 * rate) < 20, String(first));
  const one = SOUND.mix([['c76', 1000]], rate);
  const scale = out[3300] / one[3300];
  let second = -1;
  for (let i = first; i < one.length; i++) if (Math.abs(out[i] - one[i] * scale) > 0.002) { second = i; break; }
  assert.ok(Math.abs(second - (0.4 + 0.937) * rate) < 20, String(second));
  const file = Buffer.from(await SOUND.wav(out, rate).arrayBuffer());
  assert.equal(file.toString('latin1', 0, 4), 'RIFF');
  assert.equal(file.length, 44 + out.length * 2);
});
