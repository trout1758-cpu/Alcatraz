'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const GAME = path.join(__dirname, '../../web/games/settlers');
const read = (f) => fs.readFileSync(path.join(GAME, f), 'utf8');
const TAKES = Object.fromEntries([...read('js/view/sfx.js').match(/const TAKES = \{([\s\S]*?)\};/)[1].matchAll(/(\w+): (\d+)/g)].map((m) => [m[1], +m[2]]));
const files = Object.entries(TAKES).flatMap(([name, n]) => (n === 1 ? [name] : Array.from({ length: n }, (_, i) => name + (i + 1))));

test('every sound the game asks for exists', () => {
  let asked = 0;
  for (const f of ['js/tablet.js', 'js/view/cutscene.js']) {
    // the names in play('a') and in play(x ? 'a' : 'b')
    for (const call of read(f).matchAll(/sfx\.play\(((?:[^()]|\([^()]*\))*)\)/g)) {
      const arg = call[1].replace(/[!=]==? *'\w+'/g, '');
      for (const [, name] of arg.matchAll(/'(\w+)'/g)) { asked++; assert.ok(TAKES[name], `${f}: no sound called ${name}`); }
    }
  }
  assert.ok(asked > 40);
});

test('every take is on disk, and nothing on disk is left over', () => {
  const have = fs.readdirSync(path.join(GAME, 'sounds')).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4));
  assert.deepStrictEqual(have.sort(), files.slice().sort());
});

test('the dice knock when the dice you see touch down', () => {
  const DP = require('../../web/games/settlers/js/dicepath.js');
  const build = fs.readFileSync(path.join(__dirname, '../../tools/settlers/sounds/build.py'), 'utf8');
  const touch = [...build.match(/TOUCH = \[(.*)\]/)[1].matchAll(/\(([\d.]+),/g)].map((m) => +m[1]);
  const keys = DP.make({ edge: 0, power: 0.5, angle: 0, faces: [3, 4], seed: 5 })[0].keys;
  const low = keys.filter((k, i) => i && i < keys.length - 1 && k.pos[1] <= keys[i - 1].pos[1] && k.pos[1] < keys[i + 1].pos[1] + 1e-9).map((k) => k.t);
  for (const t of touch) assert.ok(low.some((x) => Math.abs(x - t) < 0.05), `no touchdown near ${t}s: ${low}`);
});
