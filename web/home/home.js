// Harris Party Pack — the home screen. Tapping a game on the shelf only picks it:
// the big panel changes to that game, and its "Play <game> now" button opens the
// lobby. (With a TV remote, OK on a box jumps to that button.) Phones can join here already: they wait on the pack's
// phone page (/pad/) and follow the TV into the game that's picked.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const GAMES = window.PACK_GAMES || [];
  const enc = new TextEncoder();
  PACK.isHome = true;

  let picked = 0;
  try { picked = Math.max(0, GAMES.findIndex((g) => g.id === localStorage.getItem('hpp-last'))); } catch (e) { /* none */ }

  // ---- the shelf -------------------------------------------------------------------
  const boxes = $('boxes');
  GAMES.forEach((g, i) => {
    const b = document.createElement('button');
    b.className = 'box';
    b.style.background = g.box.bg;
    b.style.color = g.box.ink;
    b.style.setProperty('--edge', g.box.edge);
    b.setAttribute('aria-label', `${g.title}: ${g.kind}`);
    const t = document.createElement('span');
    t.className = 'box-title';
    t.style.fontFamily = g.box.font;
    t.textContent = g.title;
    const img = document.createElement('img');
    img.src = g.cover;
    img.alt = '';
    b.append(t, img);
    b.addEventListener('focus', () => pick(i));
    b.addEventListener('click', () => { pick(i); $('play').focus(); });
    boxes.appendChild(b);
  });
  // room for what's next
  const slot = document.createElement('div');
  slot.className = 'slot';
  slot.innerHTML = '<span>Room for the next game</span>';
  boxes.appendChild(slot);

  function pick(i) {
    picked = i;
    const g = GAMES[i];
    if (!g) return;
    Array.from(boxes.children).forEach((b, k) => b.classList.toggle('on', k === i));
    $('f-cover').src = g.cover;
    $('f-title').textContent = g.title;
    $('f-title').style.fontFamily = g.box.font;
    $('f-title').style.color = g.box.ink;
    $('f-kind').textContent = g.kind;
    const [lo, hi] = g.players;
    $('f-facts').textContent = `${lo === hi ? lo : `${lo} to ${hi}`} players, about ${g.minutes} minutes, phones as controllers`;
    $('f-about').textContent = g.about;
    $('play').textContent = `Play ${g.title} now`;
    try { localStorage.setItem('hpp-last', g.id); } catch (e) { /* private mode */ }
  }

  function play() {
    const g = GAMES[picked];
    if (g) location.href = `games/${g.id}/`;
  }

  $('play').addEventListener('click', play);
  PACK.bar(document.body); // Settings, in the same place as in every game's lobby
  pick(picked);
  $('play').focus();

  // ---- phones waiting on the couch ----------------------------------------------------
  const S = { ws: null, urls: [], pads: new Map() }; // pad number -> name

  function connect() {
    if (!/^https?:$/.test(location.protocol)) { $('join-url').textContent = 'Start the pack with start-game so phones can join.'; return; }
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?role=game`);
    ws.binaryType = 'arraybuffer';
    S.ws = ws;
    ws.onmessage = (e) => {
      if (typeof e.data !== 'string') return; // phones on the menu page only listen
      let m;
      try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t === 'hello') { S.urls = m.urls || []; drawJoin(); }
      else if (m.t === 'join') {
        // a phone still on a game's page comes back to the menu page
        if (m.slot) { send(m.pad, { t: 'reject', why: 'game', go: '/pad/' }); return; }
        S.pads.set(m.pad, String(m.name || 'Someone').slice(0, 16));
        send(m.pad, menuMsg());
        drawCouch();
      } else if (m.t === 'leave') { S.pads.delete(m.pad); drawCouch(); }
    };
    ws.onclose = () => {
      if (S.ws !== ws) return;
      S.ws = null;
      S.pads.clear();
      drawCouch();
      setTimeout(connect, 2000);
    };
  }

  const menuMsg = () => ({ t: 'menu', game: GAMES[picked] ? GAMES[picked].title : '' });

  function send(num, obj) {
    if (!S.ws || S.ws.readyState !== 1) return;
    const body = enc.encode(JSON.stringify(obj));
    const out = new Uint8Array(body.length + 1);
    out[0] = num;
    out.set(body, 1);
    S.ws.send(out);
  }

  // phones notice a dead link when the TV goes quiet, so say something every second
  setInterval(() => { for (const num of S.pads.keys()) send(num, menuMsg()); }, 1000);

  function drawCouch() {
    const names = Array.from(S.pads.values());
    $('couch-list').textContent = names.length ? `Ready to play: ${names.join(', ')}` : '';
  }

  function drawJoin() {
    const url = S.urls[0];
    $('join-url').textContent = url || 'No Wi-Fi network found';
    document.querySelector('.couch').classList.toggle('off', !url);
    if (!url) return;
    const canvas = $('qr');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    const cell = Math.floor(canvas.width / (n + 4));
    const off = Math.floor((canvas.width - cell * n) / 2);
    ctx.fillStyle = '#1a2133';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(off + c * cell, off + r * cell, cell, cell);
  }

  window.HPP_HOME = S; // for tests
  connect();
})();
