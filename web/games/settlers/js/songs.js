// Settlers — the music (original tunes, played by shared/music.js).
//   lobby   "Harbour Morning"  a light seaside jig while everyone sits down
//   island  "Green Hills"      soft and unhurried under a long game: pads, a gentle pluck,
//                              a tune that comes and goes so it never wears thin
//   stings: start, win
MUSIC.define({
  lobby: {
    bpm: 104, swing: 0.18, vol: 0.85,
    chords: ['G', 'C', 'G', 'D', 'Em', 'C', 'G', 'D'],
    keys: 'x..x..x...x..x..',
    bass: '0 . . 2 . . 0 . 2 . . 0 . . 2 .',
    drums: { k: 'x.....x...x.....', h: '..x..x..x..x..x.', sh: 'o.o.o.o.o.o.o.o.' },
    lead: [
      'D5 . B4 . G4 . B4 . D5 - . E5 D5 . B4 .',
      'C5 . E5 . G5 - . E5 D5 . C5 . E5 - . .',
      'B4 . D5 . G5 - . F#5 E5 . D5 . B4 - . .',
      'A4 . D5 . F#5 - . E5 D5 - . . A4 . . .',
      'B4 . E5 . G5 - . E5 F#5 . G5 . E5 - . .',
      'C5 . E5 . G5 - . A5 G5 . E5 . C5 - . .',
      'D5 . G5 . B4 . D5 . G5 - . F#5 E5 . D5 .',
      'A4 - . . D5 - . . F#5 - . . A5 - . .',
    ],
  },

  island: {
    bpm: 84, swing: 0.1, vol: 0.6,
    chords: ['Cmaj7', 'Am7', 'Fmaj7', 'G', 'Cmaj7', 'Em7', 'Fmaj7', 'Gsus4', 'Am7', 'Em7', 'Fmaj7', 'Cmaj7', 'Dm7', 'G', 'Fmaj7', 'G'],
    pad: true,
    keys: 'x-------x-------',
    arp: '0 . 2 . 1 . 2 . 0^ . 2 . 1 . 2 .',
    bass: '0 . . . . . . . 2 . . . . . . .',
    drums: { sh: '..o...o...o...o.' },
    lead: [
      'E5 - - . D5 . C5 - . . G4 - - - . .',
      'A4 - - . C5 . E5 - - - . . . . . .',
      'F5 - . E5 . D5 . C5 - - . A4 - - . .',
      'B4 - - - . . D5 - - - . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . G4 .',
      'C5 - . E5 . A5 - - G5 - . E5 - - . .',
      'G5 - . F5 . E5 - . D5 - - - . . . .',
      'C5 - . A4 . F4 - . A4 . C5 - F5 - . .',
      'E5 - - - - - . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
    ],
  },

  // ---- stings ----
  start: { bpm: 130, notes: [[0, 'pluck', 'G4'], [1, 'pluck', 'B4'], [2, 'pluck', 'D5'], [3, 'lead', 'G5', 4], [3, 'keys', ['G3', 'B3', 'D4'], 5]] },
  win: {
    bpm: 140,
    notes: [
      [0, 'lead', 'G4'], [1, 'lead', 'C5'], [2, 'lead', 'E5'], [3, 'lead', 'G5', 2], [5, 'lead', 'E5'], [6, 'lead', 'G5'], [7, 'lead', 'C6', 8],
      [7, 'keys', ['C4', 'E4', 'G4', 'C5'], 9], [7, 'bass', 'C3', 9], [0, 'kick'], [3, 'kick'], [7, 'kick'], [7, 'crash'],
    ],
  },
});
