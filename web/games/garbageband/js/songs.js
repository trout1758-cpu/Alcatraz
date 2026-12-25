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
  ];

  root.GB_SONGS = SONGS;
  if (typeof module !== 'undefined') module.exports = SONGS;
})(typeof window !== 'undefined' ? window : globalThis);
