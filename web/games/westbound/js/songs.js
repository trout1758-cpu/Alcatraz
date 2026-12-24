// Westbound — the music (original tunes, played by shared/music.js).
//   lobby   "Big Sky"      a slow, open tune while everyone sits down
//   trail   "Long Grass"   very soft under a long game: pads, a slow pluck, a few notes that come and go
//   stings: start, win
MUSIC.define({
  // calm, slow and wide: soft pads, a slow pluck, no drums, plenty of space
  lobby: {
    bpm: 62, swing: 0, vol: 0.5,
    chords: ['G', 'Cmaj7', 'G', 'Dsus4', 'Em7', 'Cmaj7', 'Am7', 'D'],
    pad: true,
    keys: 'x---------------',
    arp: '0 . . . 1 . . . 2 . . . 1 . . .',
    bass: '0 . . . . . . . . . . . . . . .',
    lead: [
      'D5 - - - - - G5 - B5 - - - - - - -',
      'A5 - - - G5 - - - E5 - - - - - - -',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      'G5 - - - - - E5 - D5 - - - - - - -',
      'C5 - - - E5 - - - D5 - - - - - - -',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
    ],
  },

  trail: {
    bpm: 56, swing: 0, vol: 0.42,
    chords: ['G', 'Em7', 'Cmaj7', 'G', 'Am7', 'Cmaj7', 'Dsus4', 'D', 'Em7', 'Cmaj7', 'G', 'Bm7', 'Cmaj7', 'Am7', 'Dsus4', 'G'],
    pad: true,
    keys: 'x---------------',
    arp: '0 . . . . . 1 . . . 2 . . . . .',
    bass: '0 . . . . . . . . . . . . . . .',
    lead: [
      'B4 - - - - - D5 - G5 - - - - - - -',
      '. . . . . . . . . . . . . . . .',
      'E5 - - - - - D5 - B4 - - - - - - -',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      'G4 - - - B4 - - - E5 - - - - - - -',
      'D5 - - - - - - - . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      'C5 - - - - - E5 - A5 - - - G5 - - -',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
    ],
  },

  // ---- stings ----
  start: { bpm: 90, vol: 0.6, notes: [[0, 'pluck', 'D5'], [1, 'pluck', 'G5'], [2, 'pluck', 'B5'], [3, 'keys', ['G3', 'D4', 'G4', 'B4'], 6]] },
  win: {
    bpm: 96, vol: 0.7,
    notes: [
      [0, 'pluck', 'D4'], [1, 'pluck', 'G4'], [2, 'pluck', 'B4'], [3, 'lead', 'D5', 3], [6, 'lead', 'G5', 8],
      [6, 'keys', ['G3', 'B3', 'D4', 'G4'], 10], [6, 'bass', 'G2', 10],
    ],
  },
});
