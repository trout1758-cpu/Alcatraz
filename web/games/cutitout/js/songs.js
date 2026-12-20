// Cut It Out! — the music (original tunes, played by shared/music.js).
//   lobby   "Paste-Up"       a laid-back groove for the lobby and the scores
//   write   "Thinking Cap"   light and plucky while everyone makes a note; hurries in the last 10 seconds
//   read    "Pinboard"       soft, while the notes are read out
//   vote    "Ballot Bounce"  a game-show bounce for the voting
//   stings: round, timeup, tick, tie, win, fanfare
MUSIC.define({
  lobby: {
    bpm: 96, swing: 0.14, vol: 0.9,
    chords: ['Fmaj7', 'Em7', 'Dm7', 'Cmaj7', 'Bbmaj7', 'Am7', 'Gm7', 'C7'],
    keys: '..x-..x-..x..x-.',
    bass: '0 . . 0 . . 2 . 0^ . . 0 . 2 . 1',
    drums: { k: 'x.....x...x.....', s: '....x.......x..o', h: '..x...x...x...x.', sh: 'oooooooooooooooo' },
    lead: [
      'A4 . C5 . E5 - - . D5 . C5 . A4 - . .',
      'G4 . B4 . D5 - - . C5 . B4 . G4 - . .',
      'F4 . A4 . C5 - . A4 D5 - . C5 A4 - . .',
      'E4 - G4 - B4 - - - . . . . . . . .',
      'D5 . D5 . F5 - . D5 . C5 . Bb4 - . A4 .',
      'C5 - . A4 . G4 . E4 - - . . G4 . A4 .',
      'Bb4 . A4 . G4 . F4 . D4 - . F4 . G4 .',
      'E4 - G4 - Bb4 - C5 - E5 - - - . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . E5 . F5 .',
    ],
  },

  write: {
    bpm: 108, swing: 0.08, vol: 0.75,
    chords: ['Dm7', 'G7', 'Cmaj7', 'Am7', 'Dm7', 'G7', 'Em7', 'A7'],
    arp: '0 2 1 3 2 1 0^ 2 0 2 1 3 2 1 3 2',
    bass: '0 . . . 2 . . . 0 . . 0 . . 2 .',
    drums: { k: 'x.......x..x....', c: '....o.......o...', h: 'o.o.o.o.o.o.o.o.' },
    lead: [
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . F5 . E5 . D5 . B4 .',
      'C5 - - - . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . .',
      '. . . . . . . . A4 . B4 . D5 . F5 .',
      'E5 - - - . . . . . . . . . . . .',
      '. . . . . . . . E5 . C#5 . A4 . . .',
    ],
    hurry: { speed: 1.12, drums: { k: 'x...x...x...x...', h: 'xoxoxoxoxoxoxoxo', s: '....x.......x.xx' } },
  },

  read: {
    bpm: 80, swing: 0.1, vol: 0.55,
    chords: ['Cmaj7', 'Am7', 'Fmaj7', 'G6'],
    keys: 'x---------------', pad: true,
    arp: '. . 0^ . . . 2 . . . 1^ . . . 2 .',
    bass: '0 - - - - - - - 2 - - - - - . .',
    drums: { sh: '..o...o...o...o.' },
  },

  vote: {
    bpm: 124, swing: 0, vol: 0.8,
    chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'E7'],
    keys: 'x..x..x...x.x...',
    bass: '0 . 0^ . 0 . 0^ . 0 . 0^ . 0 . 0^ .',
    drums: { k: 'x...x...x...x...', c: '....x.......x...', h: '..x...x...x...x.', sh: 'o.o.o.o.o.o.o.o.' },
    lead: [
      'E5 . E5 . C5 . A4 . E5 - D5 . C5 . B4 .',
      'C5 - . A4 . . F4 . A4 . C5 . D5 - . .',
      'E5 . G5 . E5 . C5 . D5 . E5 . C5 - . .',
      'B4 - . . D5 - . . G5 - - - . . . .',
      'A5 . G5 . E5 . C5 . E5 - D5 . C5 . A4 .',
      'C5 - . A4 . . F4 . A4 . C5 . F5 - . .',
      'E5 . D5 . C5 . G4 . C5 . E5 . G5 - . .',
      'G#5 - - - E5 - - - B4 - - - G#4 - . .',
    ],
  },

  // ---- stings ----
  round: { bpm: 140, notes: [[0, 'pluck', 'C5'], [1, 'pluck', 'E5'], [2, 'pluck', 'G5'], [3, 'lead', 'C6', 3], [3, 'keys', ['C4', 'E4', 'G4'], 4], [3, 'crash']] },
  timeup: { bpm: 150, notes: [[0, 'lead', 'G5'], [1, 'lead', 'E5'], [2, 'lead', 'C5'], [3, 'lead', 'G4', 6], [3, 'keys', ['F3', 'Ab3', 'C4', 'Eb4'], 8], [3, 'kick'], [3, 'crash']] },
  tick: { bpm: 120, vol: 0.6, notes: [[0, 'pluck', 'C6', 0.5]] },
  tie: { bpm: 110, notes: [[0, 'keys', ['C4', 'Eb4', 'Gb4', 'A4'], 6], [0, 'bass', 'C3', 6], [2, 'lead', 'Gb5'], [3, 'lead', 'A5'], [4, 'lead', 'C6', 4]] },
  win: { bpm: 150, notes: [[0, 'lead', 'C5'], [1, 'lead', 'E5'], [2, 'lead', 'G5'], [3, 'lead', 'C6', 2], [5, 'lead', 'G5'], [6, 'lead', 'C6', 6], [6, 'keys', ['C4', 'E4', 'G4', 'B4'], 8], [6, 'bass', 'C3', 8], [0, 'kick'], [6, 'kick'], [6, 'crash']] },
  fanfare: {
    bpm: 130,
    notes: [
      [0, 'lead', 'G4'], [1, 'lead', 'C5'], [2, 'lead', 'E5'], [3, 'lead', 'G5', 3], [6, 'lead', 'E5'], [7, 'lead', 'G5', 2],
      [9, 'lead', 'A5'], [10, 'lead', 'B5'], [11, 'lead', 'C6', 8],
      [0, 'keys', ['C4', 'E4', 'G4'], 3], [3, 'keys', ['C4', 'E4', 'G4'], 3], [6, 'keys', ['F4', 'A4', 'C5'], 5], [11, 'keys', ['C4', 'E4', 'G4', 'C5'], 10],
      [0, 'bass', 'C3', 6], [6, 'bass', 'F2', 5], [11, 'bass', 'C3', 10],
      [0, 'kick'], [3, 'kick'], [6, 'snare'], [9, 'snare'], [10, 'snare'], [11, 'kick'], [11, 'crash'],
    ],
  },
});
