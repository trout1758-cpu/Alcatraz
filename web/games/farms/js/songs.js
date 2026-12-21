// Game of Farms — the music (original tunes, played by shared/music.js). Slow and easy.
//   lobby  "Front Porch"   a lazy front-porch strum while everyone joins
//   farm   "Long Furrow"   gentle and steady under the whole game
//   stings: start, dice, step, land, turn, newyear, harvest, bumper, bill, almanac, coin, deal, buy, fanfare
MUSIC.define({
  lobby: {
    bpm: 80, swing: 0.16, vol: 0.75,
    chords: ['G', 'G', 'C', 'G', 'Em', 'C', 'D', 'D7'],
    arp: '0 . 2 . 1^ . 2 . 0 . 2 . 1^ . 2 .',
    bass: '0 . . . 2 . . . 0 . . . 2 . . .',
    drums: { sh: '..o...o...o...o.' },
    lead: [
      'B4 - - . D5 - . B4 A4 - G4 - . . . .',
      'D4 - - - E4 - G4 - . . . . . . . .',
      'E5 - - . D5 - . C5 B4 - A4 - . . . .',
      'G4 - - - - - - - . . . . . . . .',
      'G4 - - . B4 - . E5 D5 - B4 - . . . .',
      'C5 - - . B4 - . A4 G4 - E4 - . . . .',
      'D4 - - . F#4 - . A4 . . . . . . . .',
      'C5 - - . B4 - . A4 F#4 - - - . . . .',
    ],
  },

  farm: {
    bpm: 72, swing: 0.12, vol: 0.55,
    chords: ['D', 'Bm', 'G', 'A', 'D', 'G', 'Em7', 'A7'],
    keys: 'x---------------', pad: true,
    arp: '0 . 2 . 1^ . . . 0 . 2 . 1 . . .',
    bass: '0 - - - - - - - 2 - - - - - . .',
    drums: { sh: '....o.......o...' },
    lead: [
      '. . . . . . . . . . . . . . . .',
      'F#5 - - - E5 - D5 - B4 - - - . . . .',
      '. . . . . . . . . . . . . . . .',
      'E5 - - - C#5 - - - A4 - - - . . . .',
      '. . . . . . . . . . . . . . . .',
      'D5 - - - B4 - G4 - B4 - - - . . . .',
      '. . . . . . . . . . . . . . . .',
      'A4 - - - - - - - . . . . . . . .',
    ],
  },

  // ---- stings ----
  start: { bpm: 120, notes: [[0, 'pluck', 'G4'], [1, 'pluck', 'B4'], [2, 'pluck', 'D5'], [3, 'lead', 'G5', 4], [3, 'keys', ['G3', 'B3', 'D4'], 5]] },
  dice: { bpm: 220, vol: 0.5, notes: [[0, 'pluck', 'E5', 0.5], [1, 'pluck', 'C5', 0.5], [2, 'pluck', 'F5', 0.5], [3, 'pluck', 'D5', 0.5], [5, 'pluck', 'G5', 1]] },
  step: { bpm: 120, vol: 0.35, notes: [[0, 'pluck', 'D5', 0.4]] },
  land: { bpm: 120, vol: 0.5, notes: [[0, 'pluck', 'G4', 0.6], [0, 'bass', 'G2', 1]] },
  turn: { bpm: 120, vol: 0.5, notes: [[0, 'pluck', 'D5', 0.6], [1, 'pluck', 'G5', 1.2]] },
  newyear: { bpm: 110, notes: [[0, 'lead', 'D5'], [1, 'lead', 'G5'], [2, 'lead', 'B5'], [3, 'lead', 'D6', 4], [3, 'keys', ['G3', 'B3', 'D4', 'G4'], 6], [3, 'crash']] },
  harvest: { bpm: 140, vol: 0.7, notes: [[0, 'pluck', 'G4'], [1, 'pluck', 'B4'], [2, 'pluck', 'D5', 2]] },
  bumper: { bpm: 140, vol: 0.8, notes: [[0, 'pluck', 'G4'], [1, 'pluck', 'B4'], [2, 'pluck', 'D5'], [3, 'lead', 'G5', 3], [3, 'keys', ['G3', 'B3', 'D4'], 4]] },
  bill: { bpm: 100, vol: 0.6, notes: [[0, 'pluck', 'D4'], [1, 'pluck', 'C#4'], [2, 'pluck', 'C4', 3], [2, 'bass', 'F#2', 3]] },
  almanac: { bpm: 110, vol: 0.6, notes: [[0, 'keys', ['A3', 'D4', 'F#4'], 3], [0, 'pluck', 'A5'], [1, 'pluck', 'F#5'], [2, 'pluck', 'D5', 2]] },
  coin: { bpm: 200, vol: 0.45, notes: [[0, 'pluck', 'B5', 0.5], [1, 'pluck', 'E6', 1]] },
  deal: { bpm: 150, vol: 0.55, notes: [[0, 'pluck', 'A4'], [1, 'pluck', 'D5'], [2, 'pluck', 'F#5', 1.5]] },
  buy: { bpm: 130, vol: 0.75, notes: [[0, 'pluck', 'D5'], [1, 'pluck', 'F#5'], [2, 'pluck', 'A5'], [3, 'lead', 'D6', 3], [3, 'keys', ['D4', 'F#4', 'A4'], 4], [3, 'bass', 'D3', 4]] },
  fanfare: {
    bpm: 120,
    notes: [
      [0, 'lead', 'D5'], [1, 'lead', 'G5'], [2, 'lead', 'B5'], [3, 'lead', 'D6', 3], [6, 'lead', 'B5'], [7, 'lead', 'D6', 2],
      [9, 'lead', 'E6'], [10, 'lead', 'F#6'], [11, 'lead', 'G6', 8],
      [0, 'keys', ['G3', 'B3', 'D4'], 3], [3, 'keys', ['G3', 'B3', 'D4'], 3], [6, 'keys', ['C4', 'E4', 'G4'], 5], [11, 'keys', ['G3', 'B3', 'D4', 'G4'], 10],
      [0, 'bass', 'G2', 6], [6, 'bass', 'C3', 5], [11, 'bass', 'G2', 10],
      [11, 'crash'],
    ],
  },
});
