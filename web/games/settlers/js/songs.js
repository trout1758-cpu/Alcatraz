// Settlers — the music (original tunes, played by shared/music.js).
//   lobby   "Still Harbour"  slow and gentle while everyone sits down
//   island  "Green Hills"    very soft under a long game: pads, a slow pluck, a few notes
//                            of tune that come and go so it never wears thin
//   stings: start, win
MUSIC.define({
  // calm, slow and gentle (Nathan asked for relaxing music): soft pads, a slow pluck,
  // no drums, and a few quiet notes of tune that leave plenty of space
  lobby: {
    bpm: 66, swing: 0, vol: 0.5,
    chords: ['Dmaj7', 'Bm7', 'Gmaj7', 'Asus4', 'Dmaj7', 'F#m7', 'Gmaj7', 'A'],
    pad: true,
    keys: 'x---------------',
    arp: '0 . . . 2 . . . 1 . . . 2 . . .',
    bass: '0 . . . . . . . . . . . . . . .',
    lead: [
      'F#5 - - - E5 - - - D5 - - - - - - -',
      '. . . . . . . . . . . . . . . .',
      'B4 - - - D5 - - - G5 - - - F#5 - - -',
      'E5 - - - - - - - . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
    ],
  },

  island: {
    bpm: 60, swing: 0, vol: 0.42,
    chords: ['Cmaj7', 'Am7', 'Fmaj7', 'Gsus4', 'Cmaj7', 'Em7', 'Fmaj7', 'G', 'Am7', 'Em7', 'Fmaj7', 'Cmaj7', 'Dm7', 'Gsus4', 'Fmaj7', 'Cmaj7'],
    pad: true,
    keys: 'x---------------',
    arp: '0 . . . . . 2 . . . 1 . . . . .',
    bass: '0 . . . . . . . . . . . . . . .',
    lead: [
      'E5 - - - - - - - G5 - - - - - - -',
      '. . . . . . . . . . . . . . . .',
      'A5 - - - - - - - G5 - - - E5 - - -',
      'D5 - - - - - - - - - - - . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      'C5 - - - - - - - E5 - - - - - - -',
      '. . . . . . . . . . . . . . . .',
      'A4 - - - C5 - - - F5 - - - - - - -',
      'E5 - - - - - - - - - - - . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
    ],
  },

  // ---- stings ----
  start: { bpm: 90, vol: 0.6, notes: [[0, 'pluck', 'C5'], [1, 'pluck', 'E5'], [2, 'pluck', 'G5'], [3, 'keys', ['C4', 'E4', 'G4', 'B4'], 6]] },
  win: {
    bpm: 100, vol: 0.7,
    notes: [
      [0, 'pluck', 'G4'], [1, 'pluck', 'C5'], [2, 'pluck', 'E5'], [3, 'lead', 'G5', 3], [6, 'lead', 'C6', 8],
      [6, 'keys', ['C4', 'E4', 'G4', 'B4'], 10], [6, 'bass', 'C3', 10],
    ],
  },
});
