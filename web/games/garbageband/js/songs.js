// Garbage Band — the songs, written out by hand.
//
// A song is a set of parts that can each be switched on or off. A part is a string
// of notes, one after the other: "E5" is one beat, "E5:1.5" is a beat and a half,
// "-" is a rest ("-:2" for two beats), "E5:1/3" is a third of a beat, and "|" marks a bar (the tests check that
// every bar adds up). inst is the sound: 'chime' or 'bass'.
//
// When two parts strike the same pitch at the same moment it's one tap, so the
// parts share bells wherever they can.
//
// Notes are written for one verse. song.verses is how many are played unless someone
// picks another number, and withVerses(song, n) is the same song with n of them.
(function (root) {
  'use strict';

  // The same verse n times, one straight after the other. A pickup comes back at
  // the end of the last bar each time but the final one, so that bar is written a beat short.
  function repeat(verse, up, n, rest = '-') {
    if (!up) return Array(n).fill(verse).join(' ');
    const cut = verse.lastIndexOf('|'), head = verse.slice(0, cut), last = verse.slice(cut + 1);
    return `${up} | ` + Array.from({ length: n }, (_, i) => `${head} | ${last} ${i < n - 1 ? up : rest}`).join(' | ');
  }
  // up: the melody's pickup, if there is one; rest: a rest as long, for the other parts.
  // A part can have a pickup (up) and a last bar ending (end) of its own instead.
  const withVerses = (song, n) => Object.assign({}, song, {
    verses: n,
    parts: song.parts.map((p) => Object.assign({}, p, { notes: repeat(p.verse, song.up && (p.id === 'melody' ? song.up : p.up || song.rest), n, p.end || song.rest) })),
  });

  // ---- Jingle Bells (the chorus, twice through: five chimes carry the tune ------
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
  const chorus = (p) => JB[p + 'A'] + JB[p + '1'] + JB[p + 'A'] + JB[p + '2'];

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

  // <pack-only> (still under copyright, so garbageband-app/stage.js leaves it out)
  // ---- Santa Claus Is Coming to Town: verse, verse, bridge, verse --------------------
  // The harmonies answer the bass (bass on 1 and 3, chords on 2 and 4), then everyone
  // lands together on the last line.
  const SC = {
    melody: {
      v: `E5:.5 F5:.5 G5 G5 G5 | A5:.5 B5:.5 C6 C6:2 | E5:.5 F5:.5 G5 G5 G5 | A5:.5 G5:.5 F5 F5:2 | E5 G5 C5 E5 | D5:2 F5 B4 | C5:4 |`,
      b: `D6 C6 B5 C6 | A5:2 A5 C6 | D6 C6 B5 C6 | A5:3 D6 | E6 D6 C#6 D6 | B5 B5 B5 B5 | C6 D6 C6 B5:.5 A5:.5 | G5:3 G5 |`,
      turn: ['-:3 G5 |', '-:3 C6 |', 'C6 -:2'],
    },
    thirds: {
      v: '- E4 - E4 | - A4 - A4 | - E4 - E4 | - A4 - A4 | E4:2 C5:2 | F4:2 B4:2 | E4:2 C5:2 |',
      b: '- E4 - E4 | - A4 - A4 | - E4 - E4 | - A4 - A4 | - F#4 - F#4 | - B4 - B4 | F4:2 F4:2 | B4:2 B4:2 |',
      turn: ['F4:2 B4:2 |', 'F4:2 B4:2 |', 'E4 -:2'],
    },
    fifths: {
      v: '- G4 - G4 | - C5 - C5 | - G4 - G4 | - C5 - C5 | G4:2 E4:2 | A4:2 D5:2 | G4:2 E4:2 |',
      b: '- G4 - G4 | - C5 - C5 | - G4 - G4 | - C5 - C5 | - A4 - A4 | - D5 - D5 | A4:2 A4:2 | D5:2 D5:2 |',
      turn: ['A4:2 D5:2 |', 'A4:2 D5:2 |', 'G4 -:2'],
    },
    bass: {
      v: 'C3:1.5 C3:.5 G2:2 | F3:1.5 F3:.5 C3:2 | C3:1.5 C3:.5 G2:2 | F3:1.5 F3:.5 C3:2 | C3:2 A2:2 | D3:2 G2:2 | C3:2 A2:2 |',
      b: 'C3:1.5 C3:.5 G2:2 | F3:1.5 F3:.5 C3:2 | C3:1.5 C3:.5 G2:2 | F3:1.5 F3:.5 C3:2 | D3:1.5 D3:.5 A2:2 | G2:1.5 G2:.5 D3:2 | D3:2 A2:2 | G2:2 G2 G2 |',
      turn: ['D3:2 G2:2 |', 'D3:2 G2:2 |', 'C3 -:2'],
    },
  };
  const once = (p) => { const { v, b, turn } = SC[p]; return v + turn[0] + v + turn[1] + b + v + turn[2]; };
  // </pack-only>

  // ---- more carols, all old enough to belong to everyone ------------------------------
  // Their harmonies come from the chords: [third, fifth] for each, struck when the chord
  // is named. "C:2 G:2" is a bar of two chords.
  const CHORDS = { C: ['E4', 'G4'], F: ['A4', 'C5'], G: ['B4', 'D5'], Dm: ['F4', 'A4'], Am: ['C5', 'E4'], D: ['F#4', 'A4'], E: ['G#4', 'B4'] };
  const voice = (chords, i) => chords.replace(/[A-G]m?/g, (c) => CHORDS[c][i]);
  function carol(id, title, bpm, meter, look, verses, tune, chords, up = '') {
    return {
      id, title, bpm, meter, look, verses, up, rest: '-', pickup: up ? 1 : 0,
      parts: [
        { id: 'melody', name: 'Melody', inst: 'chime', verse: tune },
        { id: 'thirds', name: 'Harmony 1', inst: 'chime', verse: voice(chords, 0) },
        { id: 'fifths', name: 'Harmony 2', inst: 'chime', verse: voice(chords, 1) },
      ],
    };
  }
  const CAROLS = [
    carol('nicholas', 'Jolly Old Saint Nicholas', 132, 4, { a: '#c9302a', b: '#f7f1e3' }, 2,
      `E5 E5 E5 E5 | D5 D5 D5:2 | C5 C5 C5 C5 | E5:4 | A4 A4 A4 A4 | G4 G4 C5:2 | D5 C5 D5 E5 | D5:4 |
       E5 E5 E5 E5 | D5 D5 D5:2 | C5 C5 C5 C5 | E5:4 | A4 A4 A4 A4 | G4 G4 C5:2 | D5 C5 D5 E5 | C5:4 |`,
      `C:4 | G:4 | Am:4 | C:4 | F:4 | C:4 | Dm:4 | G:4 | C:4 | G:4 | Am:4 | C:4 | F:4 | C:4 | G:4 | C:4 |`),
    carol('joy', 'Joy to the World', 120, 4, { a: '#e0a100', b: '#fff0b8' }, 1,
      `C6:2 B5:1.5 A5:.5 | G5:3 F5 | E5:2 D5:2 | C5:3 G5 | A5:3 A5 | B5:3 B5 | C6:3 C6 | C6 B5 A5 G5 | G5:1.5 F5:.5 E5 C6 | C6 B5 A5 G5 | G5:1.5 F5:.5 E5 E5 |
       E5 E5 E5 E5:.5 F5:.5 | G5:3 F5:.5 E5:.5 | D5 D5 D5 D5:.5 E5:.5 | F5:3 E5:.5 D5:.5 | C5 C6:2 A5 | G5:1.5 F5:.5 E5 F5 | E5:2 D5:2 | C5:4 |`,
      `C:4 | C:4 | C:2 G:2 | C:4 | F:4 | G:4 | C:4 | C:4 | C:4 | C:4 | C:4 | C:4 | C:4 | G:4 | G:4 | C:4 | C:4 | C:2 G:2 | C:4 |`),
    carol('deck', 'Deck the Halls', 144, 4, { a: '#1d8a56', b: '#ffcf5a' }, 2,
      `G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5 B4 C5:2 | G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5 B4 C5:2 |
       D5:1.5 E5:.5 F5 D5 | E5:1.5 F5:.5 G5 D5 | E5:.5 F#5:.5 G5 A5:.5 B5:.5 C6 | B5 A5 G5:2 | G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 | E5 D5 C5:2 |`,
      `C:4 | C:4 | G:2 C:2 | C G C:2 | C:4 | C:4 | G:2 C:2 | C G C:2 | G:4 | C:4 | C:4 | G D G:2 | C:4 | C:4 | F:2 C:2 | C G C:2 |`),
    carol('wish', 'We Wish You a Merry Christmas', 150, 3, { a: '#b0307a', b: '#ffd9ec' }, 2,
      `C5 C5:.5 D5:.5 C5:.5 B4:.5 | A4 A4 A4 | D5 D5:.5 E5:.5 D5:.5 C5:.5 | B4 G4 G4 | E5 E5:.5 F5:.5 E5:.5 D5:.5 | C5 A4 G4:.5 G4:.5 | A4 D5 B4 | C5:2 G4 |
       C5 C5 C5 | B4:2 B4 | C5 B4 A4 | G4:2 D5 | E5 D5 C5 | G5 G4 G4:.5 G4:.5 | A4 D5 B4 | C5:2`,
      `C:3 | F:3 | D:3 | G:3 | C:3 | Am:3 | Dm:2 G | C:3 | C:3 | G:3 | D:3 | G:3 | C:3 | C:3 | Dm:2 G | C:2`, 'G4'),
    carol('noel', 'The First Noel', 112, 3, { a: '#3a5fc8', b: '#fff3c4' }, 1,
      `C5:1.5 D5:.5 E5:.5 F5:.5 | G5:2 A5:.5 B5:.5 | C6 B5 A5 | G5:2 A5:.5 B5:.5 | C6 B5 A5 | G5 A5 B5 | C6 G5 F5 | E5:2 E5:.5 D5:.5 |
       C5:1.5 D5:.5 E5:.5 F5:.5 | G5:2 A5:.5 B5:.5 | C6 B5 A5 | G5:2 A5:.5 B5:.5 | C6 B5 A5 | G5 A5 B5 | C6 G5 F5 | E5:2 E5:.5 D5:.5 |
       C5:1.5 D5:.5 E5:.5 F5:.5 | G5:2 C6:.5 B5:.5 | A5:2 A5 | G5:3 | C6 B5 A5 | G5 A5 B5 | C6 G5 F5 | E5:2`,
      `C:3 | C:3 | F:3 | C:3 | F:3 | G:3 | C:3 | C:3 | C:3 | C:3 | F:3 | C:3 | F:3 | G:3 | C:3 | C:3 | C:3 | C:3 | F:3 | C:3 | Am:3 | G:3 | C:3 | C:2`, 'E5:.5 D5:.5'),
    carol('wenceslas', 'Good King Wenceslas', 132, 4, { a: '#6a4fb0', b: '#d9d0f5' }, 1,
      `C5 C5 C5 D5 | C5 C5 G4:2 | A4 G4 A4 B4 | C5:2 C5:2 | C5 C5 C5 D5 | C5 C5 G4:2 | A4 G4 A4 B4 | C5:2 C5:2 |
       G5 F5 E5 D5 | E5 D5 C5:2 | A4 G4 A4 B4 | C5:2 C5:2 | G4 G4 A4 B4 | C5 C5 D5:2 | G5 F5 E5 D5 | C5:2 F5:2 | C5:4 |`,
      `C:4 | C:4 | F:2 G:2 | C:4 | C:4 | C:4 | F:2 G:2 | C:4 | C:4 | C:4 | F:2 G:2 | C:4 | C:2 G:2 | C:2 G:2 | C:4 | C:2 F:2 | C:4 |`),
    carol('faithful', 'O Come All Ye Faithful', 120, 4, { a: '#c98a1f', b: '#3a2145' }, 1,
      `C5:2 G4 C5 | D5:2 G4:2 | E5 D5 E5 F5 | E5:2 D5 C5 | C5:2 B4 A4 | B4 C5 D5 E5 | B4:2 A4:1.5 G4:.5 | G4:4 |
       G5:2 F5 E5 | F5:2 E5:2 | D5 E5 C5 D5 | B4:1.5 A4:.5 G4 C5 | C5 B4 C5 D5 | C5:2 G4 E5 | E5 D5 E5 F5 | E5:2 D5 E5 | F5 E5 D5 C5 | B4:2 C5 F5 | E5:2 D5:1.5 C5:.5 | C5:3`,
      `C:4 | G:4 | C:4 | C:2 G:2 | Am:2 D:2 | G:4 | G:2 D:2 | G:4 | C:4 | G:2 C:2 | G:2 C:2 | G:4 | C:4 | C:4 | C:4 | C:2 G:2 | F:4 | G:2 C F | C:2 G:2 | C:3`, 'C5'),
    carol('hark', 'Hark! The Herald Angels Sing', 126, 4, { a: '#2d63c8', b: '#ffcf5a' }, 1,
      `G4 C5 C5:1.5 B4:.5 | C5 E5 E5 D5 | G5 G5 G5:1.5 F5:.5 | E5 D5 E5:2 | G4 C5 C5:1.5 B4:.5 | C5 E5 E5 D5 | G5 D5 D5:1.5 C5:.5 | B4 A4 G4:2 |
       G5 G5 G5 C5 | F5 E5 E5 D5 | G5 G5 G5 C5 | F5 E5 E5 D5 | A5 A5 A5 G5 | F5 E5 F5:2 | D5 E5:.5 F5:.5 G5:1.5 C5:.5 | C5 D5 E5:2 |
       A5:1.5 A5:.5 A5 G5 | F5 E5 F5:2 | D5 E5:.5 F5:.5 G5:1.5 C5:.5 | C5 D5 C5:2 |`,
      `C:4 | C:3 G | C:4 | C G C:2 | C:4 | C:3 G | G:2 D:2 | G D G:2 | C:4 | F C:2 G | C:4 | F C:2 G | F:4 | F C F:2 | G:2 C:2 | C G C:2 | F:4 | F C F:2 | G:2 C:2 | C G C:2 |`),
    carol('tree', 'O Christmas Tree', 108, 3, { a: '#1f7a46', b: '#a9e5b8' }, 2,
      `C5:.75 C5:.25 C5:1.5 D5:.5 | E5:.75 E5:.25 E5:1.5 E5:.5 | D5:.5 E5:.5 F5 B4 | D5 C5 G4 | C5:.75 C5:.25 C5:1.5 D5:.5 | E5:.75 E5:.25 E5:1.5 E5:.5 | D5:.5 E5:.5 F5 B4 | D5 C5 -:.5 G5:.5 |
       G5:.5 E5:.5 A5:1.5 G5:.5 | G5:.5 F5:.5 F5:1.5 F5:.5 | F5:.5 D5:.5 G5:1.5 F5:.5 | F5:.5 E5:.5 E5 G4 | C5:.75 C5:.25 C5:1.5 D5:.5 | E5:.75 E5:.25 E5:1.5 E5:.5 | D5:.5 E5:.5 F5 B4 | D5 C5`,
      `C:3 | C:3 | G:3 | G C:2 | C:3 | C:3 | G:3 | G C:2 | C:3 | Dm:3 | G:3 | - C:2 | C:3 | C:3 | G:3 | G C`, 'G4'),
    carol('manger', 'Away in a Manger', 112, 3, { a: '#7a4a2a', b: '#ffe2a8' }, 2,
      `G5:1.5 F5:.5 E5 | E5 D5 C5 | C5 B4 A4 | G4:2 G4 | G4:1.5 A4:.5 G4 | G4 D5 B4 | A4 G4 C5 | E5:2 G5 |
       G5:1.5 F5:.5 E5 | E5 D5 C5 | C5 B4 A4 | G4:2 G4 | F5:1.5 E5:.5 D5 | E5 D5 C5 | D5 A4 B4 | C5:2`,
      `C:3 | C:3 | F:3 | C:3 | G:3 | G:3 | F:2 C | C:3 | C:3 | C:3 | F:3 | C:3 | G:3 | C:3 | Dm:2 G | C:2`, 'G5'),
    carol('angels', 'Angels We Have Heard on High', 120, 4, { a: '#d9a520', b: '#ffffff' }, 1,
      `E5 E5 E5 G5 | G5:1.5 F5:.5 E5:2 | E5 D5 E5 G5 | E5:1.5 D5:.5 C5:2 | E5 E5 E5 G5 | G5:1.5 F5:.5 E5:2 | E5 D5 E5 G5 | E5:1.5 D5:.5 C5:2 |
       G5:2 A5:.5 G5:.5 F5:.5 E5:.5 | F5:2 G5:.5 F5:.5 E5:.5 D5:.5 | E5:2 F5:.5 E5:.5 D5:.5 C5:.5 | D5:1.5 G4:.5 G4:2 | C5 D5 E5 F5 | E5:2 D5:2 |
       G5:2 A5:.5 G5:.5 F5:.5 E5:.5 | F5:2 G5:.5 F5:.5 E5:.5 D5:.5 | E5:2 F5:.5 E5:.5 D5:.5 C5:.5 | D5:1.5 G4:.5 G4:2 | C5 D5 E5 F5 | E5:3 D5 | C5:4 |`,
      `C:4 | G:2 C:2 | C:4 | G:2 C:2 | C:4 | G:2 C:2 | C:4 | G:2 C:2 | C:4 | Dm:4 | C:4 | G:4 | C:4 | C:2 G:2 | C:4 | Dm:4 | C:4 | G:4 | C:4 | C:3 G | C:4 |`),
    carol('auld', 'Auld Lang Syne', 112, 4, { a: '#24172b', b: '#ffcf5a' }, 1,
      `C5:1.5 C5:.5 C5 E5 | D5:1.5 C5:.5 D5 E5 | C5:1.5 C5:.5 E5 G5 | A5:3 A5 | G5:1.5 E5:.5 E5 C5 | D5:1.5 C5:.5 D5 E5 | C5:1.5 A4:.5 A4 G4 | C5:3 A5 |
       G5:1.5 E5:.5 E5 C5 | D5:1.5 C5:.5 D5 A5 | G5:1.5 E5:.5 E5 G5 | A5:3 A5 | G5:1.5 E5:.5 E5 C5 | D5:1.5 C5:.5 D5 E5 | C5:1.5 A4:.5 A4 G4 | C5:3`,
      `C:4 | G:4 | C:4 | F:4 | C:4 | G:4 | F:2 G:2 | C:4 | C:4 | G:4 | C:4 | F:4 | C:4 | G:4 | F:2 G:2 | C:3`, 'G4'),
    // (six quick beats to the bar in the hymnal; here two bars of three)
    carol('midnight', 'It Came Upon the Midnight Clear', 160, 3, { a: '#1f2f6b', b: '#cfe0ff' }, 1,
      `E5:2 B4 | D5 C5 A4 | G4:2 A4 | G4:2 G4 | A4 B4 C5 | C5 D5 E5 | D5:3 | -:2 G4 | E5:2 B4 | D5 C5 A4 | G4:2 A4 | G4:2 G4 | A4:2 A4 | B4 A4 G4 | C5:3 | -:2 E5 |
       E5:2 E4 | E4 F4 G#4 | A4:2 B4 | C5:2 E5 | D5 C5 B4 | A4 B4 A4 | G4:3 | -:2 G4 | E5:2 B4 | D5 C5 A4 | G4:2 A4 | G4:2 G4 | A4:2 A4 | B4 A4 G4 | C5:3 | -:2`,
      `C:3 | F:3 | C:3 | C:3 | F:3 | D:3 | G:3 | G:3 | C:3 | F:3 | C:3 | C:3 | F:3 | G:3 | C:3 | C:3 |
       E:3 | E:3 | Am:3 | Am:3 | D:3 | D:3 | G:3 | G:3 | C:3 | F:3 | C:3 | C:3 | F:3 | G:3 | C:3 | -:2`, 'G4'),
    carol('bethlehem', 'O Little Town of Bethlehem', 104, 4, { a: '#3a4a8c', b: '#ffe08a' }, 1,
      `E5 E5 D#5 E5 | G5 F5 A4 D5 | C5 B4:.5 C5:.5 D5 G4 | E5:3 E5 | E5 E5 A5 G5 | G5 F5 A4 D5 | C5 B4:.5 C5:.5 E5:1.5 D5:.5 | C5:3 E5 |
       E5 E5 D5 C5 | B4:2 B4 B4 | A4 B4 C5 D5 | E5:3 E5 | E5 E5 D#5 E5 | G5 F5 A4 A5 | G5 C5 E5:1.5 D5:.5 | C5:3`,
      `C:4 | Dm:4 | C:2 G:2 | C:4 | C:4 | Dm:4 | C:3 G | C:4 | Am:4 | E:4 | F:4 | C:4 | C:4 | Dm:4 | C:3 G | C:3`, 'E5'),
    carol('kings', 'We Three Kings', 150, 3, { a: '#6a2fa0', b: '#ffcf5a' }, 1,
      `E5:2 D5 | C5:2 A4 | B4 C5 B4 | A4:3 | E5:2 D5 | C5:2 A4 | B4 C5 B4 | A4:3 | C5:2 C5 | D5:2 D5 | E5:2 E5 | G5 F5 E5 | D5 E5 D5 | C5:2 B4 | A4:3 | B4:3 | D5:3 |
       C5:2 C5 | C5:2 G4 | C5:2 A4 | C5:3 | C5:2 C5 | C5:2 G4 | C5:2 A4 | C5:3 | C5:2 C5 | D5:2 E5 | F5:2 E5 | D5:2 E5 | C5:2 C5 | C5:2 G4 | C5:2 A4 | C5:3 |`,
      `Am:3 | Am:3 | E:3 | Am:3 | Am:3 | Am:3 | E:3 | Am:3 | C:3 | G:3 | C:3 | C:3 | Dm:3 | Am:2 E | Am:3 | G:3 | G:3 |
       C:3 | C:3 | F:3 | C:3 | C:3 | C:3 | F:3 | C:3 | Am:3 | G:3 | F:3 | G:3 | C:3 | C:3 | F:3 | C:3 |`),
    carol('merry', 'God Rest Ye Merry, Gentlemen', 132, 4, { a: '#7a1f2b', b: '#e8c98a' }, 1,
      `A4 E5 E5 D5 | C5 B4 A4 G4 | A4 B4 C5 D5 | E5:3 A4 | A4 E5 E5 D5 | C5 B4 A4 G4 | A4 B4 C5 D5 | E5:3 E5 | F5 D5 E5 F5 | G5 A5 E5 D5 | C5 A4 B4 C5 | D5:2 C5 D5 |
       E5:2 F5 E5 | E5 D5 C5 B4 | A4:2 C5:.5 B4:.5 A4 | D5:2 C5 D5 | E5 F5 G5 A5 | E5 D5 C5 B4 | A4:3`,
      `Am:4 | Am:4 | Am:4 | E:4 | Am:4 | Am:4 | Am:4 | E:4 | Dm:4 | C:4 | Am:4 | G:4 | C:4 | Am:3 E | Am:4 | G:4 | C:4 | Am:3 E | Am:3`, 'A4'),
    carol('mountain', 'Go Tell It on the Mountain', 112, 4, { a: '#2f7a5a', b: '#f7f1e3' }, 1,
      `E5:2 E5:.5 D5:.5 C5:.5 A4:.5 | G4:2 C5:2 | D5:.5 D5 D5:.5 D5 C5 | E5:.5 D5:.5 E5 C5:2 | E5:2 E5:.5 D5:.5 C5:.5 A4:.5 | G4:2 C5:1.5 C5:.5 | E5:.5 E5:1.5 D5:.5 C5:.5 D5 | C5:4 |
       E5 G5 G5 A5 | G5 E5:2 C5 | D5 D5 C5 D5 | E5:2 - C5 | E5 G5 G5 A5 | G5 E5:2 C5 | D5 C5:.5 C5:.5 C5 A4 | G4:4 |
       E5:2 E5:.5 D5:.5 C5:.5 A4:.5 | G4:2 C5:2 | D5:.5 D5 D5:.5 D5 C5 | E5:.5 D5:.5 E5 C5:2 | E5:2 E5:.5 D5:.5 C5:.5 A4:.5 | G4:2 C5:1.5 C5:.5 | E5:.5 E5:1.5 D5:.5 C5:.5 D5 | C5:4 |`,
      `C:4 | C:4 | G:4 | C:4 | C:4 | C:4 | C:2 G:2 | C:4 | C:4 | C:4 | G:4 | C:4 | C:4 | C:4 | F:4 | G:4 | C:4 | C:4 | G:4 | C:4 | C:4 | C:4 | C:2 G:2 | C:4 |`),
    carol('child', 'What Child Is This', 120, 3, { a: '#2f8a4a', b: '#1f2f3b' }, 1,
      `C5:2 D5 | E5:1.5 F#5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 | C5:2 A4 | A4:1.5 G#4:.5 A4 | B4:2 G#4 | E4:2 A4 | C5:2 D5 | E5:1.5 F#5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 | C5:1.5 B4:.5 A4 | G#4:1.5 F#4:.5 G#4 | A4:3 | A4:3 |
       G5:3 | G5:1.5 F#5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 | C5:2 A4 | A4:1.5 G#4:.5 A4 | B4:2 G#4 | E4:3 | G5:3 | G5:1.5 F#5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 | C5:1.5 B4:.5 A4 | G#4:1.5 F#4:.5 G#4 | A4:3 | A4:2`,
      `Am:3 | Am:3 | G:3 | G:3 | Am:3 | Am:3 | E:3 | E:3 | Am:3 | Am:3 | G:3 | G:3 | Am:3 | E:3 | Am:3 | Am:3 |
       C:3 | C:3 | G:3 | G:3 | Am:3 | Am:3 | E:3 | E:3 | C:3 | C:3 | G:3 | G:3 | Am:3 | E:3 | Am:3 | Am:2`, 'A4'),
    carol('torch', 'Bring a Torch, Jeannette, Isabella', 168, 3, { a: '#e0701f', b: '#3a2145' }, 1,
      `G5:2 C5 | C5 B4 C5 | D5 E5 F5 | E5:2 D5 | G5:2 C5 | C5 B4 C5 | D5 E5 D5 | C5:3 | G5:2 G5 | G5 F5 E5 | E5 D5 C5 | C5:2 B4 | A4 B4 C5 |
       G4:2 G4 | F5:2 F5 | E5:2 D5 | C5:3 | D5:3 | E5 F5 E5 | D5:2 G5 | E5:2 D5 | C5:3 | D5:3 | E5 F5 E5 | D5:2 G5 | C5:3 |`,
      `C:3 | Am:3 | Dm:3 | C:2 G | C:3 | Am:3 | G:3 | C:3 | C:3 | C:3 | C:3 | Dm:2 G | F:3 | C:3 | F:3 | C:2 G | Am:3 | G:3 | C:3 | G:3 | C:2 G | Am:3 | G:3 | C:3 | G:3 | C:3 |`),
    carol('ode', 'Ode to Joy', 126, 4, { a: '#e05a1f', b: '#ffe9c9' }, 1,
      `E5 E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | E5:1.5 D5:.5 D5:2 | E5 E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | D5:1.5 C5:.5 C5:2 |
       D5 D5 E5 C5 | D5 E5:.5 F5:.5 E5 C5 | D5 E5:.5 F5:.5 E5 D5 | C5 D5 G4:2 | E5 E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | D5:1.5 C5:.5 C5:2 |`,
      `C:4 | G:4 | C:4 | C:2 G:2 | C:4 | G:4 | C:4 | G:2 C:2 | G:4 | G:4 | G:4 | C G:3 | C:4 | G:4 | C:4 | G:2 C:2 |`),
  ];

  // ---- from MIDI files the family gave us --------------------------------------------
  // Written at the pitches in the files, so the chimes are the ones in their pipe guide.
  // home: the key they're in, in half steps above C.
  function filed(id, title, bpm, meter, home, look, verses, lines, up = '', pickup = 0) {
    return {
      id, title, bpm, meter, home, look, verses, up, pickup, rest: pickup && pickup !== 1 ? '-:' + (pickup < 0.5 ? '1/3' : pickup) : '-',
      parts: lines.map((verse, i) => Object.assign({ id: ['melody', 'thirds', 'fifths', 'sevenths'][i], name: i ? 'Harmony ' + i : 'Melody', inst: 'chime' }, typeof verse === 'string' ? { verse } : verse)),
    };
  }
  const FILES = [
    // two beats to the bar, each in thirds (6/8)
    filed('ships', 'I Saw Three Ships', 80, 2, 4, { a: '#2a7fb8', b: '#f7f1e3' }, 2, [
      `E5:2/3 E5:1/3 F#5:2/3 Ab5:1/3 | B5:2/3 Ab5:1/3 F#5:2/3 A5:1/3 | Ab5:2/3 E5:1/3 E5:2/3 Ab5:1/3 | F#5:2/3 Eb5:1/3 B4:2/3 B4:1/3 |
       E5:2/3 E5:1/3 F#5:2/3 Ab5:1/3 | B5:2/3 Ab5:1/3 F#5:2/3 A5:1/3 | Ab5:2/3 E5:1/3 E5:1/3 F#5:1/3 Ab5:1/3 | F#5 E5:2/3`,
      'B4:2 | E5 Eb5 | E5:2 | Eb5:2 | B4:2 | E5 Eb5 | E5:2 | Eb5 B4:2/3',
      'Ab4:2 | Ab4 B4 | B4:2 | B4:2 | Ab4:2 | Ab4 B4 | B4:2 | B4 Ab4:2/3',
      '-:2 | - A4 | -:2 | -:2 | -:2 | - A4 | -:2 | A4:5/3',
    ], 'B4:1/3', 1 / 3),
    filed('bells', 'Carol of the Bells', 168, 3, 5, { a: '#5a2f8c', b: '#ffcf5a' }, 1, [
      `F5 E5:.5 F5:.5 D5 | F5 E5:.5 F5:.5 D5 | F5 E5:.5 F5:.5 D5 | F5 E5:.5 F5:.5 D5 | F5 E5:.5 F5:.5 D5 | F5 E5:.5 F5:.5 D5 | F5 E5:.5 F5:.5 D5 | F5 E5:.5 F5:.5 D5 |
       D6 D6:.5 D6:.5 C6:.5 Bb5:.5 | A5 A5:.5 A5:.5 G5:.5 F5:.5 | G5 G5:.5 G5:.5 A5:.5 G5:.5 | D5 D5:.5 D5:.5 D5 | A4:.5 B4:.5 C#5:.5 D5:.5 E5:.5 F5:.5 | G5 A5:.5 G5:.5 F5 | A4:.5 B4:.5 C#5:.5 D5:.5 E5:.5 F5:.5 | G5 A5:.5 G5:.5 F5 |
       F5 E5:.5 F5:.5 D5 | F5 E5:.5 F5:.5 D5 | F5 E5:.5 F5:.5 D5 | F5 E5:.5 F5:.5 D5 | A5:3 | G5:3 | A5:3 | D5:3 |`,
      `D5:3 | D5:3 | D5:3 | D5:3 | Bb4:3 | Bb4:3 | D5:3 | D5:3 | G5:3 | F5:3 | C6:3 | F5:3 | C#5:3 | D5:2 D5 | C#5:3 | D5:2 D5 |
       D5:3 | D5:3 | Bb4:3 | D5:3 | F5:2 F5 | D5:2 D5 | C#5:2 C#5 | F5:2 F5 |`,
      `A4:3 | A4:3 | Bb4:3 | Bb4:3 | G4:3 | G4:3 | A4:3 | A4:3 | Bb4:3 | D5:3 | E5:3 | A4:3 | G4:3 | Bb4:2 A4 | G4:3 | Bb4:2 A4 |
       A4:3 | Bb4:3 | G4:3 | A4:3 | D5:2 D5 | Bb4:2 Bb4 | G4:2 G4 | A4:2 A4 |`,
    ]),
    // John Baptiste Calkin's tune, 1872
    filed('calkin', 'I Heard the Bells on Christmas Day', 96, 4, 0, { a: '#b8862a', b: '#e6ecff' }, 2, [
      `E5:1.5 Eb5:.5 E5 E5 | F5:1.5 E5:.5 F5 F#5 | G5 C6 B5 A5 | A5:1.5 G5:.5 G5 G5 | G5:1.5 F5:.5 E5 F5 | E5:1.5 D5:.5 C5 D5 | E5 F5 G5 A5 | B4:1.5 D5:.5 C5`,
      'C5:4 | C5:3 D5 | E5:2 G5 E5 | F#5:1.5 D5:2.5 | E5:3 B4 | C5:2 E5 B4 | C5 B4 E5 F5 | F5:2 E5',
      'G4:4 | A4:3 C5 | C5:2 D5 C5 | D5:1.5 B4:2.5 | C5:3 G4 | G4:2 A4 G4 | G4 G4 C5 C5 | G4:2 G4',
    ], 'C5', 1),
    filed('dingdong', 'Ding Dong Merrily on High', 132, 4, 7, { a: '#d8a324', b: '#1f7a4d' }, 2, [
      `G5 G5 A5:.5 G5:.5 F#5:.5 E5:.5 | D5:3 D5 | E5 G5 G5 F#5 | G5:2 G5:2 | G5 G5 A5:.5 G5:.5 F#5:.5 E5:.5 | D5:3 D5 | E5 G5 G5 F#5 | G5:2 G5:2 |
       D6:1.5 C6:.5 B5:.5 C6:.5 D6:.5 B5:.5 | C6:1.5 B5:.5 A5:.5 B5:.5 C6:.5 A5:.5 | B5:1.5 A5:.5 G5:.5 A5:.5 B5:.5 G5:.5 | A5:1.5 G5:.5 F#5:.5 G5:.5 A5:.5 F#5:.5 | G5:1.5 F#5:.5 E5:.5 F#5:.5 G5:.5 E5:.5 | F#5:1.5 E5:.5 D5 D5 | E5 G5 G5 F#5 | G5:2 G5:2 |`,
      { verse: `D5:2 G5:2 | F#5:2 F#5:2 | G5 D5:2 D5 | D5:4 | D5:2 G5:2 | F#5:2 F#5:2 | G5 D5:2 D5 | D5:4 |
       G5:4 | E5:4 | G5:4 | F#5:4 | E5:4 | D5:4 | G5 D5:2 D5 | D5:4 |` },
      { verse: `B4:2 C#5:2 | A4:2 A4:2 | C5 B4:2 A4 | B4:4 | B4:2 C#5:2 | A4:2 A4:2 | C5 B4:2 A4 | B4:4 |
       B4:4 | A4:4 | E5:4 | D5:4 | C5:4 | A4:4 | C5 B4:2 C5 | B4:4 |` },
    ]),
    // the verse is in 6/8, two beats of this to each of its own
    filed('wassail', 'Here We Come A-Wassailing', 128, 4, 11, { a: '#8c3b2a', b: '#ffd98a' }, 1, [
      `B4:4/3 C#5:2/3 Eb5:4/3 C#5:2/3 | B4:4/3 C#5:2/3 Eb5:4/3 C#5:2/3 | B4:4/3 F#5:2/3 F#5:4/3 F#5:2/3 | F#5:4 | Ab5:4/3 Ab5:2/3 F#5:4/3 Eb5:2/3 | F#5:2 E5:4/3 Eb5:2/3 | C#5:4/3 B4:4/3 C#5:4/3 | Eb5:4/3 E5:8/3 |
       Eb5 E5 F#5:2 | B5 Ab5 F#5:2 | Eb5 E5 F#5 F#5 | B5 Ab5 F#5:2 | Eb5 E5 F#5:2 | Ab5 Eb5 E5 C#5 | B4 Bb4 B4:1.5 C#5:.5 | Eb5 B4 E5:2 |
       Eb5 E5 F#5:2 | Ab5 Eb5 E5 C#5 | B4 Bb4 B4:2 | -:4 |`,
      { verse: `F#5:4 | F#5:4 | F#5:4 | C#5:2 C#5:2 | E5:2 Eb5:2 | C#5:4 | E5:4 | F#5:4/3 B4:4/3 B4:4/3 |
       F#5 F#5 Eb5 Eb5 | Ab5:2 Eb5:2 | - F#5 Eb5:2 | Ab5:2 Eb5:2 | - F#5 Eb5 Eb5 | Eb5:2 C#5:2 | F#5 F#5 F#5:2 | -:2 C#5 C#5 |
       F#5 F#5 Eb5 Eb5 | Eb5:2 C#5:2 | F#5 F#5 F#5:2 | F#5:4 |` },
      { verse: `Eb5:4 | Eb5:4 | Eb5:4 | Bb4:2 Bb4:2 | B4:2 B4:2 | Bb4:4 | Ab4:4 | B4:4/3 Ab4:4/3 Ab4:4/3 |
       B4 Bb4 B4 B4 | E5:2 B4:2 | - Bb4 B4:2 | E5:2 B4:2 | - Bb4 B4 B4 | B4:2 Ab4:2 | C#5 E5 Eb5:2 | -:2 Ab4 Ab4 |
       B4 Bb4 B4 B4 | B4:2 Ab4:2 | C#5 E5 Eb5:2 | Eb5:4 |` },
    ]),
    filed('infant', 'Infant Holy, Infant Lowly', 88, 3, 4, { a: '#3c6fa8', b: '#f3e3c0' }, 2, [
      `E5 E5 Eb5:.5 E5:.5 | F#5 F#5 Ab5:.5 A5:.5 | B5 A5 Ab5:.5 F#5:.5 | E5:2 B4:.5 B4:.5 | E5 E5 Eb5:.5 E5:.5 | F#5 F#5 Ab5:.5 A5:.5 | B5 A5 Ab5:.5 F#5:.5 | E5:2 E5:.5 Eb5:.5 |
       C#5 C#5 F#5:.5 E5:.5 | Eb5 Eb5 Ab5:.5 F#5:.5 | E5 E5 A5:.5 Ab5:.5 | F#5 F#5 Ab5:.5 A5:.5 | B5 A5 A5:.5 Ab5:.5 | E5:2`,
      `B4:3 | Eb5:3 | Ab5 E5 Eb5 | B4:3 | B4:3 | Eb5:3 | Ab5 E5 Eb5 | B4:3 |
       E5:3 | F#5:3 | C#5:2 E5 | Eb5:3 | Ab5 E5 Eb5 | B4:2`,
      `Ab4:3 | B4:3 | E5 C#5 B4 | Ab4:3 | Ab4:3 | B4:3 | E5 C#5 B4 | Ab4:3 |
       Ab4:3 | B4:3 | Ab4:2 C#5 | B4:3 | E5 C#5 B4 | Ab4:2`,
    ], 'B4:.5 B4:.5', 1),
    filed('emmanuel', 'O Come, O Come, Emmanuel', 104, 4, 4, { a: '#4b3a8a', b: '#e9c46a' }, 1, [
      `E5 Ab5 Ab5 Ab5 | F#5 A5 Ab5 F#5 | E5:3 F#5 | Ab5 E5 C#5 E5 | F#5 Eb5 C#5 B4 | C#5:3 F#5 | F#5 C#5 C#5 Eb5 | E5:2 Eb5 C#5 |
       B4:3 E5 | F#5 Ab5 Ab5 Ab5 | F#5 A5 Ab5 F#5 | E5:3 B5 | B5:3 Ab5 | Ab5:3 Ab5 | F#5 A5 Ab5 F#5 | E5:3 F#5 |
       Ab5 E5 C#5 E5 | F#5 Eb5 C#5 B4 | C#5:3`,
      `C#5:2 E5:2 | C#5:2 E5 Eb5 | B4:2 B4 C#5 | E5:4 | Eb5:4 | E5:2 E5 C#5 | C#5:3 F#5 | B4:2 F#5 E5 |
       F#5:2 F#5 C#5 | Eb5 E5:3 | C#5:2 E5 Eb5 | B4:2 B4:2 | F#5:2 F#5 E5 | E5:2 E5:2 | C#5:2 E5 Eb5 | B4:2 B4 C#5 |
       E5:4 | Eb5:4 | E5:2 E5`,
      `Ab4:2 B4:2 | A4:2 B4 B4 | Ab4:2 Ab4 A4 | C#5:4 | B4:4 | Ab4:2 Ab4 A4 | A4:3 B4 | Ab4:2 B4 Ab4 |
       Eb5:2 Eb5 Ab4 | B4 B4:3 | A4:2 B4 B4 | Ab4:2 Ab4:2 | Eb5:2 Eb5 C#5 | C#5:2 C#5:2 | A4:2 B4 B4 | Ab4:2 Ab4 A4 |
       C#5:4 | B4:4 | Ab4:2 Ab4`,
    ], 'C#5', 1),
    // each beat in thirds (12/8)
    filed('holynight', 'O Holy Night', 56, 4, 9, { a: '#1f3f7a', b: '#fff0b8' }, 1, [
      `E5:5/3 E5:1/3 F#5:2/3 F#5:1/3 D5:2/3 F#5:1/3 | A5:2 E5:2/3 E5:1/3 C#5:2/3 B4:1/3 | A4 C#5:2/3 D5:1/3 E5 D5:2/3 B4:1/3 | A4:4 | -:2 C#5 C#5:2/3 C#5:1/3 | E5:5/3 E5:1/3 F#5:2/3 F#5:1/3 D5:2/3 F#5:1/3 | A5:2 E5:2/3 E5:1/3 Eb5:2/3 C#5:1/3 | Ab5 E5:2/3 F#5:1/3 Ab5 A5:2/3 Ab5:1/3 |
       C#5:11/3 E5:1/3 | E5 F#5 B4 E5 | F#5:2/3 E5:1/3 A5:2/3 C#5:1/3 F#5 E5:2/3 E5:1/3 | E5 F#5 B4 E5 | F#5:2/3 E5:1/3 A5:2/3 C#5:1/3 E5:2 | A5:3 Ab5:2/3 F#5:1/3 | Ab5:11/3 Ab5:1/3 | B5:8/3 F#5:1/3 F#5:2/3 F#5:1/3 |
       A5:2 A5:5/3 A5:1/3 | C#6:2 B5:5/3 E5:1/3 | A5:3 Ab5:2/3 F#5:1/3 | E5:8/3 E5:1/3 F#5:2/3 E5:1/3 | E5:11/3 A5:1/3 | B5:11/3 E5:1/3 | C#6:3 B5 | A5:2 Ab5 A5:2/3 B5:1/3 |
       A5:2`,
      { verse: `C#5:2 D5:2 | E5:4 | E5:2 D5:2 | E5 E5:3 | -:2 E5:2 | C#5:2 D5:2 | E5 E5 C#5:2 | E5:2 F#5:2 |
       E5:4 | D5:4 | D5:2/3 C#5:4/3 D5 C#5 | D5:4 | C#5:4 | F#5:2 F#5:2 | E5:2 E5:2 | F#5:4 |
       F#5:4 | A5 A5 Ab5:2 | E5 E5 F#5:2 | C#5 C#5 D5:2 | D5:2 D5:2 | Ab5:2 Ab5:2 | A5:2 A5:2 | E5 E5 E5:2 |
       E5:2`, up: 'E5:2', end: 'E5:2' },
      { verse: `A4:2 A4:2 | C#5:4 | C#5:2 Ab4:2 | C#5 C#5:3 | -:2 A4:2 | A4:2 A4:2 | C#5 C#5 Ab4:2 | C#5:2 C5:2 |
       Ab4:4 | Ab4:4 | A4:2/3 A4:4/3 A4 A4 | Ab4:4 | A4:4 | C#5:2 C#5:2 | C#5:2 C#5:2 | D5:4 |
       C#5:4 | E5 E5 E5:2 | C#5 C#5 D5:2 | A4 A4 Ab4:2 | Ab4:2 Ab4:2 | E5:2 E5:2 | E5:2 E5:2 | C#5 C#5 D5:2 |
       C#5:2`, up: 'A4:2', end: 'C#5:2' },
    ], 'C#5 C#5:2/3 C#5:1/3', 2),
    filed('royal', 'Once in Royal David’s City', 96, 4, 2, { a: '#8a2f6b', b: '#ffdf8f' }, 2, [
      `D5:1.5 D5:.5 D5:.5 C#5:.5 D5:.5 E5:.5 | E5 D5 D5 F#5 | A5:1.5 F#5:.5 F#5:.5 E5:.5 D5:.5 C#5:.5 | D5:2 A4 C#5 | D5:1.5 D5:.5 D5:.5 C#5:.5 D5:.5 E5:.5 | E5 D5 D5 F#5 | A5:1.5 F#5:.5 F#5:.5 E5:.5 D5:.5 C#5:.5 | D5:2 B5 B5 |
       A5:1.5 D5:.5 G5 G5 | F#5:2 B5 B5 | A5:1.5 F#5:.5 F#5:.5 E5:.5 D5:.5 C#5:.5 | D5:2`,
      { verse: `F#5:2 F#5:2 | C#5 F#5 F#5:2 | -:2 D5 C#5 | F#5:2 F#5 E5 | F#5:2 F#5:2 | C#5 F#5 F#5:2 | -:2 D5 C#5 | F#5:2 G5:2 |
       F#5:2 B5:2 | D5:2 G5:2 | F#5:2 D5 C#5 | F#5:2`, up: 'F#5 E5' },
      { verse: `A4:2 A4:2 | A4 A4 A4:2 | -:2 A4 A4 | A4:2 D5 A4 | A4:2 A4:2 | A4 A4 A4:2 | -:2 A4 A4 | A4:2 D5:2 |
       D5:2 D5:2 | A4:2 D5:2 | D5:2 A4 A4 | A4:2`, up: 'D5 A4' },
      `-:4 | G4:4 | -:3 G4 | -:4 | -:4 | G4:4 | -:3 G4 | -:4 |
       -:4 | -:4 | -:3 G4 | -:2`,
    ], 'A4 C#5', 2),
    filed('still', 'Still, Still, Still', 84, 4, 11, { a: '#5b86b0', b: '#f4f8ff' }, 2, [
      `F#5 B5 Eb5 F#5 | B4:3 B4:.5 Eb5:.5 | C#5 C#5:.5 E5:.5 Bb4 Bb4:.5 C#5:.5 | B4:3 Eb5 | C#5 C#5:.5 Eb5:.5 E5 C#5 | Eb5 Eb5:.5 E5:.5 F#5 Eb5 | C#5 C#5:.5 Eb5:.5 E5 C#5 | Eb5 Eb5:.5 E5:.5 F#5 Eb5 |
       F#5 B5 Eb5 F#5 | B4:3 B4:.5 Eb5:.5 | C#5 C#5:.5 E5:.5 Bb4 Bb4:.5 C#5:.5 | B4:4 |`,
      { verse: `Eb5:4 | F#5:2 F#5:2 | F#5:4 | F#5:2 F#5:2 | E5:2 F#5:2 | F#5:4 | E5:2 F#5:2 | B4:2 Eb5:2 |
       Eb5:4 | F#5:2 F#5:2 | F#5:4 | F#5:2 F#5:2 |` },
      { verse: `B4:4 | Eb5:2 Eb5:2 | Bb4:4 | Eb5:2 Eb5:2 | Ab4:2 Bb4:2 | B4:4 | Ab4:2 Bb4:2 | Ab4:2 B4:2 |
       B4:4 | Eb5:2 Eb5:2 | Bb4:4 | Eb5:2 Eb5:2 |` },
    ]),
    filed('holly', 'The Holly and the Ivy', 116, 3, 4, { a: '#2f7d3b', b: '#d4343a' }, 2, [
      `E5:.5 E5:.5 E5 C#6 | B5 Ab5:1.5 E5:.5 | E5:.5 E5:.5 E5 C#6 | B5:2 B5:.5 A5:.5 | Ab5:.5 F#5:.5 E5 Ab5:.5 Ab5:.5 | C#5:.5 C#5:.5 B4 E5:.5 F#5:.5 | Ab5:.5 A5:.5 Ab5 F#5 | E5:2 E5 |
       E5:.5 E5:.5 E5 C#6 | B5 Ab5 E5:.5 E5:.5 | E5:.5 E5:.5 E5 C#6 | B5:2 B5:.5 A5:.5 | Ab5:.5 F#5:.5 E5 Ab5 | C#5:.5 C#5:.5 B4 E5:.5 F#5:.5 | Ab5:.5 A5:.5 Ab5 F#5 | E5:2`,
      { verse: `B4:2 A5 | Ab5:3 | B4:2 A5 | F#5:2 Eb5 | E5:3 | E5 F#5 B4 | E5:2 Eb5 | B4:3 |
       B4:2 A5 | Ab5:3 | B4:2 A5 | F#5:2 Eb5 | E5:2 E5 | E5 F#5 B4 | E5:2 Eb5 | B4:2`, end: 'B4' },
      { verse: `Ab4:2 E5 | E5:3 | Ab4:2 E5 | Eb5:2 A4 | B4:3 | A4 Eb5 Ab4 | B4:2 B4 | Ab4:3 |
       Ab4:2 E5 | E5:3 | Ab4:2 E5 | Eb5:2 A4 | B4:2 C#5 | A4 Eb5 Ab4 | B4:2 B4 | Ab4:2`, end: 'Ab4' },
    ], 'E5', 1),
    filed('housetop', 'Up on the Housetop', 144, 4, 9, { a: '#b5382e', b: '#e8eef5' }, 2, [
      `E5 E5:.5 F#5:.5 E5 C#5 | A4 C#5 E5:2 | F#5 F#5 E5 C#5 | B4 E5 E5:2 | E5 E5:.5 F#5:.5 E5:.5 E5:.5 C#5 | A4 C#5 E5:2 | F#5 F#5:.5 F#5:.5 E5:.5 E5:.5 C#5 | B4 E5 A4:2 |
       D5 D5 F#5:2 | E5 E5:.5 E5:.5 C#5:2 | B4 B4 D5:2 | C#5 E5:.5 E5:.5 A4 C#5 | E5 E5:.5 F#5:.5 E5 C#5 | D5 E5 F#5:2 | E5 E5:.5 F#5:.5 E5:.5 E5:.5 C#5 | B4 E5 A4:2 |`,
      { verse: `C#5:4 | E5:4 | D5:2 C#5:2 | E5:4 | C#5:4 | E5:4 | D5:2 C#5:2 | E5:2 E5:2 |
       F#5:4 | C#5:4 | E5:4 | E5:4 | C#5:4 | F#5 C#5 D5:2 | C#5:4 | E5:2 E5:2 |` },
      { verse: `A4:4 | C#5:4 | A4:2 A4:2 | Ab4:4 | A4:4 | C#5:4 | A4:2 A4:2 | Ab4:2 C#5:2 |
       A4:4 | A4:4 | Ab4:4 | A4:4 | A4:4 | A4 A4 A4:2 | A4:4 | Ab4:2 C#5:2 |` },
    ]),
  ];

  const SONGS = [
    {
      id: 'jingle', title: 'Jingle Bells', bpm: 120, meter: 4, verses: 2, pickup: 0,
      look: { a: '#d8342a', b: '#ffcf5a' },
      parts: [
        { id: 'melody', name: 'Melody', inst: 'chime', verse: chorus('melody') },
        { id: 'thirds', name: 'Harmony 1', inst: 'chime', verse: chorus('thirds') },
        { id: 'fifths', name: 'Harmony 2', inst: 'chime', verse: chorus('fifths') },
      ],
    },
    {
      id: 'silent', title: 'Silent Night', bpm: 88, meter: 3, verses: 1, pickup: 0,
      look: { a: '#2d4fa8', b: '#dfe9ff' },
      parts: [
        { id: 'melody', name: 'Melody', inst: 'chime', verse: SN.melody },
        { id: 'thirds', name: 'Harmony 1', inst: 'chime', verse: SN.thirds },
        { id: 'fifths', name: 'Harmony 2', inst: 'chime', verse: SN.fifths },
      ],
    },
    // <pack-only>
    {
      id: 'santa', title: 'Santa Claus Is Coming to Town', bpm: 132, meter: 4, verses: 1, up: 'G5', rest: '-', pickup: 1,
      look: { a: '#1d8a56', b: '#d8342a' },
      parts: [
        { id: 'melody', name: 'Melody', inst: 'chime', verse: once('melody') },
        { id: 'thirds', name: 'Harmony 1', inst: 'chime', verse: once('thirds') },
        { id: 'fifths', name: 'Harmony 2', inst: 'chime', verse: once('fifths') },
        { id: 'bass', name: 'Bass', inst: 'bass', verse: once('bass') },
      ],
    },
    // </pack-only>
    ...CAROLS,
    ...FILES,
  ].map((s) => withVerses(s, s.verses));
  SONGS.withVerses = withVerses;

  root.GB_SONGS = SONGS;
  if (typeof module !== 'undefined') module.exports = SONGS;
})(typeof window !== 'undefined' ? window : globalThis);
