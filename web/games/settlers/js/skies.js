// Settlers — what hour it is on the island and what falls from the sky, as plain math (no
// three.js), so it can be tested. view/skies.js turns it into light, rain and snow.
//
// Both follow from the game's seed and the turn number alone. So nothing has to be saved, a
// resumed game finds the same sky, and a quick game sees as much of it as a slow one.
//
//   hour(turn, seats)            8..32: from eight in the morning to eight the next
//   weather(seed, turn, seats)   null, 'rain' or 'snow'
//   night(hour)                  0 in daylight .. 1 when it's dark
(function (root) {
  'use strict';
  const DAY = 8;     // rounds of the table from one morning to the next
  const SPELL = 5;   // rounds that share one shower, if there is one
  // [how much of the day has gone, the hour]: the bright hours take their time, the dark ones hurry
  const HOURS = [[0, 8], [0.46, 17], [0.6, 20], [0.68, 22], [0.82, 28], [0.92, 30.5], [1, 32]];
  const round = (seats) => Math.max(3, seats || 0);
  const gone = (turn) => Math.max(0, (turn || 0) - 1); // turns played (the setup is turn 0)

  function hour(turn, seats) {
    const a = (gone(turn) / (DAY * round(seats))) % 1;
    let i = 0;
    while (a >= HOURS[i + 1][0]) i++;
    const [a0, h0] = HOURS[i], [a1, h1] = HOURS[i + 1];
    return h0 + ((h1 - h0) * (a - a0)) / (a1 - a0);
  }

  const step = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  function night(h) {
    h %= 24;
    return h > 12 ? step((h - 18.6) / 2.2) : 1 - step((h - 4.6) / 1.8);
  }

  // 0..1, the same for the same game and number
  function chance(seed, n) {
    let k = Math.imul((seed >>> 0) ^ Math.imul(n + 1, 0x9e3779b1), 0x85ebca6b);
    k = Math.imul(k ^ (k >>> 13), 0xc2b2ae35);
    return ((k ^ (k >>> 16)) >>> 0) / 2 ** 32;
  }

  // Most spells bring one shower of a round or two, never in the first round of a game. Every
  // third is snow, starting anywhere in that count.
  function weather(seed, turn, seats) {
    const n = round(seats), t = gone(turn), k = Math.floor(t / (SPELL * n));
    if (chance(seed, k * 3) > 0.8) return null;
    const from = Math.round((1 + chance(seed, k * 3 + 1) * 2) * n), long = Math.round((1 + chance(seed, k * 3 + 2)) * n);
    const at = t - k * SPELL * n;
    if (at < from || at >= from + long) return null;
    return (k + Math.floor(chance(seed, -2) * 3)) % 3 === 2 ? 'snow' : 'rain';
  }

  const SKIES = { DAY, SPELL, hour, night, weather };
  if (typeof module !== 'undefined' && module.exports) module.exports = SKIES;
  else root.SKIES = SKIES;
})(typeof window !== 'undefined' ? window : globalThis);
