'use strict';
// The cards' painted pictures: there is one for every card, they show on High once they have
// arrived, and Low goes back to the flat drawings.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PICS = require('../../web/games/settlers/js/cardart.js');
const DEV = require('../../web/games/settlers/js/devcards.js');
const PROG = require('../../web/games/settlers/js/progresscards.js');
const RULES = require('../../web/games/settlers/js/rules.js');
const CITIES = require('../../web/games/settlers/js/cities.js');

const settle = () => new Promise((r) => setTimeout(r, 5));

test('every card has a picture, small enough to send to a phone', () => {
  assert.deepEqual([...PICS.GOODS].sort(), [...RULES.RES, ...CITIES.COM].sort());
  for (const c of new Set([...PICS.GOODS, ...DEV.ORDER, ...PROG.ORDER])) {
    const f = path.join(__dirname, '../../web/games/settlers/cards', `${c}.jpg`);
    assert.ok(fs.existsSync(f), c);
    assert.ok(fs.statSync(f).size < 250000, `${c} is too big`);
  }
});

test('High shows a picture once it is here, Low the flat drawing', async (t) => {
  const asked = [];
  t.mock.method(globalThis, 'fetch', async (u) => { asked.push(u); return { ok: true, blob: async () => new Blob(['x']) }; });
  const came = [];
  PICS.onChange((n) => came.push(n));

  PICS.setFine(false);
  PICS.load('cards/', ['knight']);
  await settle();
  assert.deepEqual(asked, [], 'Low fetches nothing');

  assert.equal(PICS.setFine(true), true);
  assert.equal(PICS.setFine(true), false, 'no change the second time');
  assert.match(DEV.html('knight'), /<svg class="dc-art"/, 'drawn until the picture arrives');
  PICS.load('cards/', ['knight', 'spy']);
  PICS.load('cards/', ['knight']);
  await settle();
  assert.deepEqual(asked, ['cards/knight.jpg', 'cards/spy.jpg'], 'each is fetched once');
  assert.deepEqual(came, ['knight', 'spy']);
  assert.match(DEV.html('knight'), /<img class="dc-art"/);
  assert.match(PROG.html('spy', { full: true }), /<img class="dc-art"/);
  assert.match(DEV.html('monopoly'), /<svg class="dc-art"/);

  PICS.setFine(false);
  assert.match(DEV.html('knight'), /<svg class="dc-art"/);
  PICS.setFine(true);
});
