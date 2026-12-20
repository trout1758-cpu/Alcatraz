'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

test('toWorld keeps the island centred and maps board y to world z', async () => {
  const { toWorld } = await import(pathToFileURL(path.join(__dirname, '../../web/games/settlers/js/view/world.js')).href);
  const p = toWorld(1.5, -2, 0.3);
  assert.deepEqual([p.x, p.y, p.z], [1.5, 0.3, -2]);
  const o = toWorld(0, 0);
  assert.deepEqual([o.x, o.y, o.z], [0, 0, 0]);
});
