// Harris Party Pack — what every TV page shares (the home screen and each game).
//   PACK.app            the app around the page (Windows / Mac / Android), or null in a browser
//   PACK.openSettings() the Settings screen: updates, full screen, quit
//   PACK.goHome()       back to the home screen
//   PACK.back()         the Back button / Esc: closes Settings, then asks the page
//                       (PACK.onBack), then goes home; on the home screen a second
//                       press answers 'quit' (the Android app closes)
//   PACK.remote(key)    a TV remote or the arrow keys: moves a highlight between buttons
//   PACK.wrongGame(m, id) for a game's TV: the message that sends a phone which
//                       joined from another page to this game's phone page
//   PACK.toast(text)
//   PACK.bar(parent, opts) the buttons every screen has in the same top-right spot:
//                       All games (not on the home screen), Music (opts.music) and
//                       Settings, always last, so it sits in the same place everywhere
(function () {
  'use strict';
  const app = window.packApp || null;
  const $ = (sel, el = document) => el.querySelector(sel);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  const prefs = Object.assign({ autoCheck: true }, (() => { try { return JSON.parse(store.get('hpp-settings')) || {}; } catch (e) { return {}; } })());
  const savePrefs = () => store.set('hpp-settings', JSON.stringify(prefs));
  const NAME = 'Harris Party Pack';

  const PACK = {
    app,
    isHome: false,       // the home screen sets this
    onBack: null,        // a game can handle Back itself: return true when it did
    nav: true,           // arrow keys / remote move the highlight
    prefs,
  };

  // ---- toast ----------------------------------------------------------------------
  let toastEl = null, toastTimer = 0;
  PACK.toast = (text, ms = 3500) => {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'pack-toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  };

  // ---- phones on the wrong page ----------------------------------------------------
  // Every phone scans the same address (/pad/, the pack's phone page). The TV
  // sends phones that belong somewhere else to the right page for what's on screen.
  PACK.wrongGame = (m, id) => (m.slot === id ? null : { t: 'reject', why: 'game', go: `/games/${id}/pad/` });

  // ---- the top bar: the same buttons in the same place on every screen -----------------
  const ICON = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  };
  function pill(id, icon, label) {
    const b = document.createElement('button');
    b.id = id;
    b.className = 'pack-pill';
    b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[icon]}</svg><span></span>`;
    b.lastChild.textContent = label;
    return b;
  }
  PACK.bar = (parent = document.body, opts = {}) => {
    const bar = document.createElement('div');
    bar.className = 'pack-bar';
    if (!PACK.isHome) {
      const home = pill('pack-home', 'home', 'All games');
      home.addEventListener('click', () => PACK.goHome());
      bar.appendChild(home);
    }
    const M = window.MUSIC;
    if (opts.music && M) {
      const mus = pill('pack-music', 'music', '');
      const show = () => { mus.lastChild.textContent = M.on ? 'Music on' : 'Music off'; mus.setAttribute('aria-pressed', M.on ? 'true' : 'false'); mus.classList.toggle('off', !M.on); };
      const prev = M.onchange;
      M.onchange = (on) => { show(); PACK.toast(on ? 'Music on' : 'Music off', 1500); if (prev) prev(on); };
      mus.addEventListener('click', () => M.toggle());
      document.addEventListener('keydown', (e) => { if ((e.key === 'm' || e.key === 'M') && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) M.toggle(); });
      show();
      bar.appendChild(mus);
    }
    const set = pill('pack-open-settings', 'settings', 'Settings');
    set.addEventListener('click', () => PACK.openSettings());
    bar.appendChild(set);
    parent.appendChild(bar);
    return bar;
  };

  // ---- going home, Back ------------------------------------------------------------
  PACK.goHome = () => { location.href = '/'; };

  let lastBack = 0;
  // esc: the keyboard's Esc, which never closes the app
  PACK.back = (esc = false) => {
    if (settingsOpen()) { closeSettings(); return 'ok'; }
    if (PACK.onBack && PACK.onBack()) return 'ok';
    if (!PACK.isHome) { PACK.goHome(); return 'ok'; }
    if (esc) return 'ok';
    const now = Date.now();
    if (app && now - lastBack < 2500) return 'quit';
    lastBack = now;
    if (app) PACK.toast(`Press Back again to close ${NAME}`, 2500);
    return 'ok';
  };

  // ---- the highlight: TV remotes and arrow keys -----------------------------------
  const FOCUSABLE = 'button, a[href], input, select, [data-nav]';
  function targets() {
    const scope = settingsOpen() ? $('#pack-settings') : document;
    return Array.from(scope.querySelectorAll(FOCUSABLE)).filter((el) => !el.disabled && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  }

  function move(dir) {
    const list = targets();
    if (!list.length) return;
    const cur = document.activeElement;
    if (!list.includes(cur)) { (list.find((el) => el.hasAttribute('data-first')) || list[0]).focus(); return; }
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bestScore = Infinity;
    for (const el of list) {
      if (el === cur) continue;
      const b = el.getBoundingClientRect();
      const dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
      const main = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
      const side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
      if (main <= 1) continue;
      const score = main + side * 2;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (best) best.focus();
  }

  PACK.remote = (key, down = true) => {
    if (!down) return;
    document.body.classList.add('pack-remote');
    if (key === 'ok') {
      const el = document.activeElement;
      if (el && el !== document.body && targets().includes(el)) el.click();
      else move('down');
    } else move(key);
  };
  window.__packRemote = PACK.remote;

  document.addEventListener('keydown', (e) => {
    const typing = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'checkbox';
    if (e.key === 'Escape') { PACK.back(true); e.preventDefault(); return; }
    if (typing || !PACK.nav) return;
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (dir) { e.preventDefault(); PACK.remote(dir); }
  });
  document.addEventListener('pointerdown', () => document.body.classList.remove('pack-remote'));

  // ---- Settings ----------------------------------------------------------------------
  let built = false, pendingUpdate = null, pendingApp = null;

  function build() {
    if (built) return;
    built = true;
    const el = document.createElement('div');
    el.id = 'pack-settings';
    el.className = 'pack-modal hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'pack-set-title');
    el.innerHTML = `
      <div class="pack-sheet">
        <h2 id="pack-set-title">Settings</h2>
        <section>
          <h3>Updates</h3>
          <div class="pack-app-only">
            <p class="pack-ver" id="pack-ver"></p>
            <p class="pack-status" id="pack-status">Games get better between game nights. Check here to get the newest versions.</p>
            <div class="pack-row">
              <button class="pack-btn" id="pack-check" data-first>Check for updates</button>
              <button class="pack-btn go hidden" id="pack-install">Update now</button>
            </div>
            <p class="pack-note hidden" id="pack-app-note"></p>
            <label class="pack-toggle"><input type="checkbox" id="pack-auto"> Check for updates when the app starts</label>
          </div>
          <p class="pack-browser-only">You're playing in a web browser, so this copy updates with <code>git pull</code>.
            Get the <b>${NAME}</b> app for Windows, Mac or Android from the
            <a href="https://github.com/trout1758-cpu/Harris-Party-Pack/releases" target="_blank" rel="noopener">Releases page</a>
            to update every game from this screen.</p>
        </section>
        <section>
          <h3>Screen</h3>
          <div class="pack-row">
            <button class="pack-btn quiet" id="pack-full">Full screen on or off</button>
          </div>
        </section>
        <section class="pack-app-only">
          <h3>If an update causes trouble</h3>
          <p class="pack-small">Go back to the games that came with the app. You can update again any time.</p>
          <div class="pack-row"><button class="pack-btn quiet" id="pack-reset">Undo game updates</button></div>
        </section>
        <div class="pack-row pack-end">
          <button class="pack-btn quiet pack-app-only" id="pack-quit">Quit ${NAME}</button>
          <button class="pack-btn" id="pack-close">Close</button>
        </div>
      </div>`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => { if (e.target === el) closeSettings(); });
    $('#pack-close').addEventListener('click', closeSettings);
    $('#pack-check').addEventListener('click', () => checkForUpdates(false));
    $('#pack-install').addEventListener('click', installUpdate);
    $('#pack-full').addEventListener('click', toggleFullscreen);
    $('#pack-quit').addEventListener('click', () => app && app.quit());
    $('#pack-reset').addEventListener('click', resetGames);
    const auto = $('#pack-auto');
    auto.checked = !!prefs.autoCheck;
    auto.addEventListener('change', () => { prefs.autoCheck = auto.checked; savePrefs(); });
    el.querySelectorAll('.pack-app-only').forEach((x) => x.classList.toggle('hidden', !app));
    el.querySelectorAll('.pack-browser-only').forEach((x) => x.classList.toggle('hidden', !!app));
    if (app) {
      app.onProgress((p) => {
        if (p.step === 'download') setStatus(`Downloading… ${(p.bytes / 1048576).toFixed(1)} MB`);
        else if (p.step === 'unpack') setStatus('Unpacking…');
        else if (p.step === 'failed') setStatus('The update did not install: ' + (p.message || 'cancelled'), 'bad');
      });
    }
  }

  const settingsOpen = () => { const el = $('#pack-settings'); return !!el && !el.classList.contains('hidden'); };
  let returnFocus = null;

  PACK.openSettings = () => {
    build();
    returnFocus = document.activeElement;
    $('#pack-settings').classList.remove('hidden');
    refreshVersion();
    $(app ? '#pack-check' : '#pack-full').focus();
  };

  function closeSettings() {
    $('#pack-settings').classList.add('hidden');
    if (returnFocus && returnFocus.focus) returnFocus.focus();
  }

  function fmtDate(iso) {
    if (!iso) return 'an unknown date';
    try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return iso.slice(0, 10); }
  }

  function setStatus(text, kind) {
    const el = $('#pack-status');
    el.textContent = text;
    el.className = 'pack-status' + (kind ? ' ' + kind : '');
  }

  async function refreshVersion() {
    if (!app) return;
    const info = await app.info();
    const g = info.game;
    $('#pack-ver').textContent = `App ${info.app}. Games from ${fmtDate(g.date)}${g.sha ? ' (' + g.sha.slice(0, 7) + ')' : ''}${g.source === 'downloaded' ? ', updated in the app' : ''}.`;
    $('#pack-reset').disabled = g.source !== 'downloaded';
  }

  function showResult(r) {
    $('#pack-install').classList.add('hidden');
    $('#pack-app-note').classList.add('hidden');
    pendingApp = null;
    pendingUpdate = null;
    if (!r.ok) { setStatus(r.error || 'Could not check for updates.', 'bad'); return; }
    // the Android app can install its own new version, which has the newest games in it too
    if (r.app && r.app.download && app.installApp) {
      pendingApp = r.app;
      setStatus(`A new version of the app is ready (${r.app.version}), with the newest games.`, 'good');
      $('#pack-install').classList.remove('hidden');
      return;
    }
    if (r.available) {
      pendingUpdate = r.latest;
      setStatus(`New games from ${fmtDate(r.latest.date)}: “${r.latest.message}”`, 'good');
      $('#pack-install').classList.remove('hidden');
    } else {
      setStatus('You have the newest games.', 'good');
    }
    if (r.app) {
      const note = $('#pack-app-note');
      note.textContent = `A new version of the app itself (${r.app.version}) is out. `;
      const a = document.createElement('a');
      a.href = '#';
      a.textContent = 'Download it from the Releases page';
      a.addEventListener('click', (e) => { e.preventDefault(); app.openLink(r.app.url); });
      note.append(a, ' and install it over this one.');
      note.classList.remove('hidden');
    }
  }

  async function checkForUpdates(quiet) {
    if (!app) return;
    build();
    if (!quiet) setStatus('Checking…');
    const r = await app.checkForUpdates();
    if (quiet) {
      if (r.ok && (r.available || r.app)) {
        showResult(r);
        PACK.toast('An update is ready. Open Settings to install it.', 7000);
      }
      return;
    }
    showResult(r);
  }

  function busy(on) {
    $('#pack-install').disabled = on;
    $('#pack-check').disabled = on;
  }

  async function installUpdate() {
    if (pendingApp) return installApp();
    if (!pendingUpdate) return;
    busy(true);
    const r = await app.installUpdate(pendingUpdate);
    if (r.ok) {
      setStatus('Updated. Restarting…', 'good');
      setTimeout(() => app.reload(), 900);
    } else {
      setStatus('Update failed: ' + r.error, 'bad');
      busy(false);
    }
  }

  async function installApp() {
    busy(true);
    setStatus('Downloading the new version…');
    const r = await app.installApp(pendingApp);
    if (r.ok) setStatus(`Press Install on the screen that opens, then open ${NAME} again.`, 'good');
    else setStatus(r.error || 'The update did not work.', 'bad');
    busy(false);
  }

  async function resetGames() {
    await app.resetGame();
    setStatus('Back to the games that came with the app. Restarting…', 'good');
    setTimeout(() => app.reload(), 900);
  }

  async function toggleFullscreen() {
    if (app) { await app.toggleFullscreen(); return; }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (e) { PACK.toast('This browser won’t go full screen from here. Try F11.'); }
  }

  // look for updates quietly once, a few seconds after the app starts
  if (app && prefs.autoCheck) {
    let checked = false;
    try { checked = sessionStorage.getItem('hpp-checked') === '1'; sessionStorage.setItem('hpp-checked', '1'); } catch (e) { /* no storage */ }
    if (!checked) setTimeout(() => checkForUpdates(true), 4000);
  }

  window.PACK = PACK;
})();
