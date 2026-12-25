// Garbage Band — the songs, written out by hand.
//
// A song is a set of parts that can each be switched on or off. A part is a string
// of notes, one after the other: "E5" is one beat, "E5:1.5" is a beat and a half,
// "-" is a rest ("-:2" for two beats), and "|" marks a bar (the tests check that
// every bar adds up). inst is the sound: 'chime' or 'bass'.
//
// When two parts strike the same pitch at the same moment it's one tap, so the
// parts share bells wherever they can.
(function (root) {
  'use strict';

  // ---- Jingle Bells (the chorus, twice through): five chimes carry the tune ------
  const JB = {
    melodyA: 'E5 E5 E5:2 | E5 E5 E5:2 | E5 G5 C5:1.5 D5:.5 | E5:4 | F5 F5 F5:1.5 F5:.5 | F5 E5 E5 E5:.5 E5:.5 |',
    melody1: ' E5 D5 D5 E5 | D5:2 G5:2 |',
    melody2: ' G5 G5 F5 D5 | C5:4 |',
    thirdsA: 'E4:2 E4:2 | E4:2 E4:2 | E4:2 E4:2 | E4 - E4 - | A4:2 A4:2 | A4:2 E4:2 |',
    thirds1: ' F4:2 F4:2 | B4:2 B4:2 |',
    thirds2: ' B4:2 B4:2 | E4:4 |',
    fifthsA: 'G4:2 G4:2 | G4:2 G4:2 | G4:2 G4:2 | - G4 - G4 | C5:2 C5:2 | C5:2 G4:2 |',
    fifths1: ' A4:2 A4:2 | G4:2 G4:2 |',
    fifths2: ' D5:2 D5:2 | G4:4 |',
  };
  const twice = (p) => [1, 2].map(() => JB[p + 'A'] + JB[p + '1'] + JB[p + 'A'] + JB[p + '2']).join(' ');

  // ---- Silent Night ----------------------------------------------------------------
  const SN = {
    melody: `G5:1.5 A5:.5 G5 | E5:3 | G5:1.5 A5:.5 G5 | E5:3 | D6:2 D6 | B5:3 | C6:2 C6 | G5:3 |
      A5:2 A5 | C6:1.5 B5:.5 A5 | G5:1.5 A5:.5 G5 | E5:3 | A5:2 A5 | C6:1.5 B5:.5 A5 | G5:1.5 A5:.5 G5 | E5:3 |
      D6:2 D6 | F6:1.5 D6:.5 B5 | C6:3 | E6:3 | C6 G5 E5 | G5:1.5 F5:.5 D5 | C5:3 | -:3 |`,
    thirds: `E4:3 | E4:3 | E4:3 | E4:3 | B4:3 | B4:3 | E4:3 | E4:3 |
      A4:3 | A4:3 | E4:3 | E4:3 | A4:3 | A4:3 | E4:3 | E4:3 |
      B4:3 | B4:3 | E4:3 | E4:3 | E4:3 | B4:3 | E4:3 | E4:3 |`,
    fifths: `G4:3 | - G4:2 | G4:3 | - G4:2 | D5:3 | - D5:2 | G4:3 | - G4:2 |
      C5:3 | C5:3 | G4:3 | - G4:2 | C5:3 | C5:3 | G4:3 | - G4:2 |
      D5:3 | D5:3 | G4:3 | - G4:2 | G4:3 | D5:3 | - G4:2 | G4:3 |`,
  };

  // ---- Santa Claus Is Coming to Town: verse, verse, bridge, verse --------------------
  // The harmonies answer the bass (bass on 1 and 3, chords on 2 and 4), then everyone
  // lands together on the last line.
  const SC = {
    melody: {
      v: `E5:.5 F5:.5 G5 G5 G5 | A5:.5 B5:.5 C6 C6:2 | E5:.5 F5:.5 G5 G5 G5 | A5:.5 G5:.5 F5 F5:2 | E5 G5 C5 E5 | D5:2 F5 B4 | C5:4 |`,
      b: `D6 C6 B5 C6 | A5:2 A5 C6 | D6 C6 B5 C6 | A5:3 D6 | E6 D6 C#6 D6 | B5 B5 B5 B5 | C6 D6 C6 B5:.5 A5:.5 | G5:3 G5 |`,
      up: 'G5 |', turn: ['-:3 G5 |', '-:3 C6 |', 'C6 -:3 |'],
    },
    thirds: {
      v: '- E4 - E4 | - A4 - A4 | - E4 - E4 | - A4 - A4 | E4:2 C5:2 | F4:2 B4:2 | E4:2 C5:2 |',
      b: '- E4 - E4 | - A4 - A4 | - E4 - E4 | - A4 - A4 | - F#4 - F#4 | - B4 - B4 | F4:2 F4:2 | B4:2 B4:2 |',
      up: '- |', turn: ['F4:2 B4:2 |', 'F4:2 B4:2 |', 'E4 -:3 |'],
    },
    fifths: {
      v: '- G4 - G4 | - C5 - C5 | - G4 - G4 | - C5 - C5 | G4:2 E4:2 | A4:2 D5:2 | G4:2 E4:2 |',
      b: '- G4 - G4 | - C5 - C5 | - G4 - G4 | - C5 - C5 | - A4 - A4 | - D5 - D5 | A4:2 A4:2 | D5:2 D5:2 |',
      up: '- |', turn: ['A4:2 D5:2 |', 'A4:2 D5:2 |', 'G4 -:3 |'],
    },
    bass: {
      v: 'C3:1.5 C3:.5 G2:2 | F3:1.5 F3:.5 C3:2 | C3:1.5 C3:.5 G2:2 | F3:1.5 F3:.5 C3:2 | C3:2 A2:2 | D3:2 G2:2 | C3:2 A2:2 |',
      b: 'C3:1.5 C3:.5 G2:2 | F3:1.5 F3:.5 C3:2 | C3:1.5 C3:.5 G2:2 | F3:1.5 F3:.5 C3:2 | D3:1.5 D3:.5 A2:2 | G2:1.5 G2:.5 D3:2 | D3:2 A2:2 | G2:2 G2 G2 |',
      up: '- |', turn: ['D3:2 G2:2 |', 'D3:2 G2:2 |', 'C3 -:3 |'],
    },
  };
  const verses = (p) => { const { v, b, up, turn } = SC[p]; return up + v + turn[0] + v + turn[1] + b + v + turn[2]; };

  const SONGS = [
    {
      id: 'jingle', title: 'Jingle Bells', bpm: 120, meter: 4, pickup: 0,
      look: { a: '#d8342a', b: '#ffcf5a' },
      parts: [
        { id: 'melody', name: 'Melody', inst: 'chime', notes: twice('melody') },
        { id: 'thirds', name: 'Harmony 1', inst: 'chime', notes: twice('thirds') },
        { id: 'fifths', name: 'Harmony 2', inst: 'chime', notes: twice('fifths') },
      ],
    },
    {
      id: 'silent', title: 'Silent Night', bpm: 88, meter: 3, pickup: 0,
      look: { a: '#2d4fa8', b: '#dfe9ff' },
      parts: [
        { id: 'melody', name: 'Melody', inst: 'chime', notes: SN.melody },
        { id: 'thirds', name: 'Harmony 1', inst: 'chime', notes: SN.thirds },
        { id: 'fifths', name: 'Harmony 2', inst: 'chime', notes: SN.fifths },
      ],
    },
    {
      id: 'santa', title: 'Santa Claus Is Coming to Town', bpm: 132, meter: 4, pickup: 1,
      look: { a: '#1d8a56', b: '#d8342a' },
      parts: [
        { id: 'melody', name: 'Melody', inst: 'chime', notes: verses('melody') },
        { id: 'thirds', name: 'Harmony 1', inst: 'chime', notes: verses('thirds') },
        { id: 'fifths', name: 'Harmony 2', inst: 'chime', notes: verses('fifths') },
        { id: 'bass', name: 'Bass', inst: 'bass', notes: verses('bass') },
      ],
    },
  ];

  root.GB_SONGS = SONGS;
  if (typeof module !== 'undefined') module.exports = SONGS;
})(typeof window !== 'undefined' ? window : globalThis);
