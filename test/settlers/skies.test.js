'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const SKIES = require('../../web/games/settlers/js/skies.js');

test('a game starts in the morning, and a day goes by in eight rounds, never backwards', () => {
  for (const seats of [2, 3, 4, 6]) {
    const day = SKIES.DAY * Math.max(3, seats);
    assert.equal(SKIES.hour(0, seats), 8);
    assert.equal(SKIES.hour(1, seats), 8);
    assert.equal(SKIES.hour(1 + day, seats), 8);
    for (let t = 1; t < day; t++) assert.ok(SKIES.hour(t + 1, seats) > SKIES.hour(t, seats));
  }
});

test('it is light for most of the day', () => {
  assert.equal(SKIES.night(11), 0);
  assert.equal(SKIES.night(23), 1);
  assert.equal(SKIES.night(27), 1);
  let dark = 0;
  for (let t = 1; t <= 320; t++) dark += SKIES.night(SKIES.hour(t, 4)) > 0.5 ? 1 : 0;
  assert.ok(dark > 60 && dark < 110, String(dark));
});

test('showers pass: the first round is dry, most of a game is too, and both kinds come', () => {
  const seen = { rain: 0, snow: 0, null: 0 };
  for (let seed = 1; seed <= 300; seed++) {
    for (let t = 0; t <= 80; t++) {
      const w = SKIES.weather(seed, t, 4);
      if (t <= 4) assert.equal(w, null);
      assert.equal(w, SKIES.weather(seed, t, 4)); // a resumed game finds the same sky
      seen[w]++;
    }
  }
  assert.ok(seen.null > (seen.rain + seen.snow) * 1.5, JSON.stringify(seen));
  assert.ok(seen.rain > seen.snow && seen.snow > 500, JSON.stringify(seen));
});

test('a shower lasts a round or two', () => {
  for (let seed = 1; seed <= 100; seed++) {
    let run = 0;
    for (let t = 1; t <= 200; t++) {
      if (SKIES.weather(seed, t, 4)) { run++; continue; }
      if (run) assert.ok(run >= 4 && run <= 8, String(run));
      run = 0;
    }
  }
});
