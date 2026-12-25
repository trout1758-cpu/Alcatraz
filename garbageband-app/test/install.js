// The real thing, on a real Windows machine (GitHub runs it before publishing):
// installs an old build, lets it update itself to the new one both ways (on closing,
// and with Settings > Update now), and checks the game is there each time.
//   node test/install.js <folder with the old installer> <folder with the new one> <new version>
'use strict';
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');

const [OLD, NEW, VERSION] = process.argv.slice(2);
const SETUP = 'GarbageBand-Setup.exe';
const HOME = path.join(process.env.LOCALAPPDATA, 'Programs', 'garbage-band');
const EXE = path.join(HOME, 'Garbage Band.exe');
const GAME = 'http://127.0.0.1:8100/games/garbageband/';
const CDP = 9333;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function until(what, fn, ms = 120000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    try { const v = await fn(); if (v) { log('ok:', what); return v; } } catch (e) { last = e; }
    await wait(1000);
  }
  throw new Error(`timed out: ${what}${last ? ` (${last.message})` : ''}`);
}
const running = () => /Garbage Band\.exe/.test(execFileSync('tasklist', ['/FI', 'IMAGENAME eq Garbage Band.exe']).toString());
const version = () => execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Item '${EXE}').VersionInfo.ProductVersion`]).toString().trim();
const isVersion = (v) => { const got = version(); return got === v || got === `${v}.0`; };
const serving = async () => (await fetch(GAME, { headers: { connection: 'close' } })).status === 200;

// run a line in the app's page
async function page(code, method = 'Runtime.evaluate') {
  const tabs = await (await fetch(`http://127.0.0.1:${CDP}/json`)).json();
  const ws = new WebSocket(tabs.find((t) => t.url.includes('/games/garbageband/')).webSocketDebuggerUrl);
  await new Promise((r, no) => { ws.onopen = r; ws.onerror = () => no(new Error('no page')); });
  const params = method === 'Runtime.evaluate' ? { expression: code, awaitPromise: true, returnByValue: true, userGesture: true } : {};
  const answer = new Promise((r) => { ws.onmessage = (e) => r(JSON.parse(e.data)); });
  ws.send(JSON.stringify({ id: 1, method, params }));
  const a = await Promise.race([answer, wait(20000).then(() => { throw new Error('page did not answer'); })]);
  ws.close();
  if (a.error || a.result.exceptionDetails) throw new Error(JSON.stringify(a.error || a.result.exceptionDetails));
  return method === 'Runtime.evaluate' ? a.result.result.value : a.result.data;
}
const picture = async (name) => fs.writeFileSync(`${name}.png`, Buffer.from(await page('', 'Page.captureScreenshot'), 'base64'));

async function installOld() {
  execFileSync(path.join(OLD, SETUP), ['/S']);
  await until('old version installed', () => fs.existsSync(EXE) && isVersion('0.0.1'));
  // look for updates on this machine instead of GitHub
  const yml = path.join(HOME, 'resources', 'app-update.yml');
  const text = fs.readFileSync(yml, 'utf8');
  if (!/releases\/download\/garbage-band-latest/.test(text)) throw new Error('wrong update address: ' + text);
  fs.writeFileSync(yml, text.replace(/^url:.*$/m, 'url: http://127.0.0.1:9000'));
  spawn(EXE, [`--remote-debugging-port=${CDP}`], { detached: true, stdio: 'ignore' }).unref();
  await until('the game is up', async () => (await serving()) && page('!!window.PACK && document.querySelectorAll("#songs > *").length > 10'));
}

(async () => {
  let sent = 0;
  const feed = http.createServer((req, res) => {
    const file = path.join(NEW, path.basename(new URL(req.url, 'http://x').pathname));
    if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Length': fs.statSync(file).size });
    fs.createReadStream(file).pipe(res).on('finish', () => { if (file.endsWith('.exe')) sent++; });
  }).listen(9000, '127.0.0.1');

  log('--- updates when it closes');
  await installOld();
  await picture('lobby');
  await until('it found and fetched the update by itself', () => sent > 0);
  await wait(8000); // checking the file it fetched
  await picture('toast');
  await page('packApp.quit(), 1');
  await until('new version after closing', () => !running() && isVersion(VERSION));
  await wait(3000);

  log('--- Settings > Update now');
  await installOld();
  await page('document.getElementById("pack-open-settings").click(), document.getElementById("pack-check").click(), 1');
  await until('Settings offers it', () => page('!document.getElementById("pack-install").classList.contains("hidden")'));
  await picture('settings');
  await page('document.getElementById("pack-install").click(), 1');
  await until('new version', () => isVersion(VERSION));
  await until('it opened again by itself', async () => running() && serving());

  execFileSync('taskkill', ['/F', '/IM', 'Garbage Band.exe']);
  feed.close();
  log('all good');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
