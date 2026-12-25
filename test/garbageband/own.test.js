'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const SONGS = require('../../web/games/garbageband/js/songs.js');
const GB = require('../../web/games/garbageband/js/rules.js');
const OWN = require('../../web/games/garbageband/js/own.js');
const midis = (r) => r.notes.map((n) => n.midi);
const playable = (s, n = 1) => SONGS.withVerses(OWN.dress(s, 'own-test'), n);

test('typed notes: lengths, rests, sharps and flats, and octaves that hold', () => {
  assert.deepEqual(OWN.readNotes('C C G G | A A G:2').notes, [72, 72, 79, 79, 81, 81, 79].map((midi, beat) => ({ beat, midi })));
  assert.deepEqual(midis(OWN.readNotes('c5 B4 Bb A# F# G c5 b')), [72, 71, 70, 70, 66, 67, 72, 83]);
  const r = OWN.readNotes('E5:.5 - F:1.5 G:1/3');
  assert.deepEqual(r.notes.map((n) => n.beat), [0, 1.5, 3]);
  assert.throws(() => OWN.readNotes('C H D'), /"H"/);
  assert.throws(() => OWN.readNotes('C:0'), /length/);
});

test('chords make the two harmony lines', () => {
  const s = OWN.typed({ title: ' My  song ', bpm: 500, meter: 4, tune: 'C C G G A A G:2', chords: 'C | F:2 Cmaj7:2' });
  assert.equal(s.title, 'My song');
  assert.equal(s.bpm, 240);
  assert.deepEqual(s.parts.map((p) => p.name), ['Melody', 'Harmony 1', 'Harmony 2']);
  assert.deepEqual(midis(GB.readPart(s.parts[1].verse)), [64, 69, 64]);
  assert.deepEqual(midis(GB.readPart(s.parts[2].verse)), [67, 72, 67]);
  assert.deepEqual(midis({ notes: OWN.readChords('Am7 | Bdim', 4).third }), [72, 74]);
});

test('a pickup is filled out to a whole bar, chords start at the first full one, and verses line up', () => {
  const s = OWN.typed({ title: 'x', bpm: 100, meter: 3, pickup: 1, tune: 'G4 C5:2 E5 D5:3', chords: 'C | G' });
  assert.deepEqual(GB.strikes(playable(s), ['melody']).map((n) => n.beat), [2, 3, 5, 6]);
  assert.deepEqual(GB.strikes(playable(s), ['thirds']).map((n) => n.beat), [3, 6]);
  assert.equal(GB.songBeats(playable(s, 3)), 27);
  assert.deepEqual(OWN.check(s), s);
});

// a little MIDI file: running status, a chord, triplets, a drum track
function midi() {
  const chunk = (id, b) => [...Buffer.from(id), ...[24, 16, 8, 0].map((k) => (b.length >> k) & 255), ...b];
  const one = [0, 0xff, 3, 5, ...Buffer.from('Piano'), 0, 0xff, 0x51, 3, 0x09, 0x27, 0xc0, 0, 0xff, 0x58, 4, 3, 2, 24, 8,
    0x82, 0x40, 0x90, 72, 90, 0, 64, 90, 0x60, 72, 0, 0, 64, 0, 0, 74, 90, 32, 76, 90, 32, 77, 90, 0, 0xff, 0x2f, 0];
  const drums = [0, 0x99, 36, 100, 0, 0xff, 0x2f, 0];
  return Uint8Array.from([...chunk('MThd', [0, 1, 0, 2, 0, 96]), ...chunk('MTrk', one), ...chunk('MTrk', drums)]).buffer;
}
test('a MIDI file: tempo, meter, one line for each voice, and no drums', () => {
  const m = OWN.readMidi(midi());
  assert.deepEqual([m.bpm, m.meter, m.lines.map((l) => l.name)], [100, 3, ['Piano', 'Piano 2']]);
  // two beats of silence are kept (they're part of the bar); whole silent bars aren't
  // (0x82 0x40 is 320 ticks: 3 1/3 beats at 96 a beat)
  assert.deepEqual(m.lines[0].notes.map((n) => [Math.round(n.beat * 12), n.midi]), [[4, 72], [16, 74], [20, 76], [24, 77]]);
  const s = OWN.make({ title: 'x', bpm: m.bpm, meter: m.meter, parts: m.lines });
  assert.ok(OWN.check(s));
  const all = GB.strikes(playable(s), ['melody', 'thirds']);
  assert.equal(all.length, 5);
  assert.throws(() => OWN.readMidi(new ArrayBuffer(40)), /MIDI/);
});

test('the big screen turns away songs that make no sense', () => {
  for (const bad of [{}, { title: 'x', parts: [] }, { title: 'x', parts: [{ verse: 'H9' }] }, { title: '', parts: [{ verse: 'C5' }] }, { title: 'x', parts: [{ verse: 'C5:99999' }] }, { title: 'x', parts: [{ verse: 7 }] }]) assert.equal(OWN.check(bad), null);
});
