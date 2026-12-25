// What goes in the app: node --test test/stage.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { stage } = require('../stage');

const out = stage(fs.mkdtempSync(path.join(os.tmpdir(), 'gb-stage-')));
const web = path.join(out, 'web');
test.after(() => fs.rmSync(out, { recursive: true, force: true }));

const files = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));

test('only Garbage Band and the shared files are in it', () => {
  assert.deepEqual(fs.readdirSync(path.join(web, 'games')), ['garbageband']);
  assert.deepEqual(fs.readdirSync(web).sort(), ['games', 'shared']);
  assert.ok(fs.existsSync(path.join(out, 'server.js')));
});

test('every file the pages ask for is there', () => {
  for (const page of files(web).filter((f) => f.endsWith('.html'))) {
    for (const [, ref] of fs.readFileSync(page, 'utf8').matchAll(/(?:src|href)="([^"#:]+)"/g)) {
      assert.ok(fs.existsSync(path.resolve(path.dirname(page), ref)), `${path.relative(web, page)} -> ${ref}`);
    }
  }
});

test('songs marked pack-only are left out, the rest still work', () => {
  const songs = (dir) => {
    const box = { window: {} };
    box.self = box.globalThis = box.window;
    vm.runInNewContext(fs.readFileSync(path.join(dir, 'games/garbageband/js/songs.js'), 'utf8'), box);
    return Array.from((box.window.GB_SONGS || box.GB_SONGS), (s) => s.id);
  };
  const all = songs(path.join(__dirname, '../../web'));
  assert.deepEqual(songs(web), all.filter((id) => id !== 'santa'));
  assert.ok(all.includes('santa'));
  assert.ok(!files(web).some((f) => /\.(js|html)$/.test(f) && /Santa Claus Is|pack-only/.test(fs.readFileSync(f, 'utf8'))));
});
