// Ricochet Rumble's own headless tests (simulation, arenas, controller protocol),
// unchanged from the Ricochet Rumble repository: see run.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

test('Ricochet Rumble: simulation, arenas and controller tests', () => {
  const r = spawnSync(process.execPath, [path.join(__dirname, 'run.js')], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
});
