// Garbage Band app — gathers what goes in the app from the rest of the repository
// into stage/: the game, the shared files it uses and the local server. The game
// itself lives in web/games/garbageband; there is no second copy to keep up.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const GAME = 'games/garbageband';
const SHARED = ['pack.css', 'pack.js', 'phone.js', 'qrcode.js'];

// Songs between these marks stay in the pack and are not handed out with this app.
const stripPackOnly = (text) => text.replace(/^[ \t]*\/\/ <pack-only>[\s\S]*?\/\/ <\/pack-only>[ \t]*\r?\n/gm, '');

function stage(out = path.join(__dirname, 'stage')) {
  const web = path.join(out, 'web');
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'web', GAME), path.join(web, GAME), { recursive: true });
  fs.mkdirSync(path.join(web, 'shared'), { recursive: true });
  for (const f of SHARED) fs.copyFileSync(path.join(ROOT, 'web/shared', f), path.join(web, 'shared', f));
  // only the fonts this game uses
  const css = fs.readFileSync(path.join(web, GAME, 'css/tv.css'), 'utf8') + fs.readFileSync(path.join(web, 'shared/pack.css'), 'utf8').replace(/@font-face[^}]*}/g, '');
  fs.cpSync(path.join(ROOT, 'web/shared/fonts'), path.join(web, 'shared/fonts'), {
    recursive: true,
    filter: (src) => {
      const m = /^(?:LICENSE-)?(.+?)(?:-\d+)?\.(?:woff2|txt)$/.exec(path.basename(src));
      return !m || css.toLowerCase().includes(m[1].replace(/-/g, ' '));
    },
  });
  const songs = path.join(web, GAME, 'js/songs.js');
  fs.writeFileSync(songs, stripPackOnly(fs.readFileSync(songs, 'utf8')));
  fs.copyFileSync(path.join(ROOT, 'app/lib/server.js'), path.join(out, 'server.js'));
  return out;
}

module.exports = { stage, stripPackOnly };
if (require.main === module) console.log('staged', stage());
