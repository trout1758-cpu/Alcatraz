// Alcatraz — the TV. Runs the game: keeps the deck and everyone's hands, checks
// every move with rules.js, and tells each phone what it may see (the table, the
// turn, and only that player's own cards).
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const COLORS = ['#f5c84b', '#4fc1c6', '#f27aa8', '#a5d65a', '#ff8a3d', '#a98bff'];
  const MAX = 6;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

  const S = {
    ws: null,
    urls: [],
    players: [],   // { id, name, num, online, seen, color }
    phase: 'lobby',
    side: 'normal',
    game: null,
    toastTimer: 0,
  };

  // ---- connection to the local server -------------------------------------------
  function connect() {
    if (!/^https?:$/.test(location.protocol)) { $('join-warn').classList.remove('hidden'); return; }
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?role=game`);
    ws.binaryType = 'arraybuffer';
    S.ws = ws;
    ws.onmessage = (e) => onMessage(e.data);
    ws.onclose = () => {
      if (S.ws !== ws) return;
      S.ws = null;
      for (const p of S.players) { p.online = false; p.num = 0; }
      render();
      setTimeout(connect, 2000);
    };
    ws.onerror = () => { $('join-warn').classList.remove('hidden'); };
  }

  function send(p, obj) {
    if (!p.num || !S.ws || S.ws.readyState !== 1) return;
    const body = enc.encode(JSON.stringify(obj));
    const out = new Uint8Array(body.length + 1);
    out[0] = p.num;
    out.set(body, 1);
    S.ws.send(out);
  }

  function onMessage(data) {
    if (typeof data === 'string') {
      let m;
      try { m = JSON.parse(data); } catch (e) { return; }
      if (m.t === 'hello') { S.urls = m.urls || []; drawJoin(); }
      else if (m.t === 'join') join(m);
      else if (m.t === 'leave') leave(m.pad);
      return;
    }
    const u8 = new Uint8Array(data);
    const p = S.players.find((q) => q.num === u8[0]);
    if (!p) return;
    let m;
    try { m = JSON.parse(dec.decode(u8.subarray(1))); } catch (e) { return; }
    p.seen = performance.now();
    if (!p.online) { p.online = true; render(); broadcast(); }
    fromPhone(p, m);
  }

  function cleanName(n, fallback) {
    n = String(n || '').replace(/\s+/g, ' ').trim().slice(0, 16);
    return n || fallback;
  }

  function join(m) {
    // phones that scanned the pack's QR code (or were in another game) come to this game's phone page
    const elsewhere = PACK.wrongGame(m, 'alcatraz');
    if (elsewhere) { send({ num: m.pad }, elsewhere); return; }
    let p = m.id && S.players.find((q) => q.id === m.id);
    if (p) {
      p.num = m.pad;
      p.online = true;
      p.seen = performance.now();
    } else if (S.phase !== 'lobby' || S.players.length >= MAX) {
      // tell this phone why, using a throwaway record
      send({ num: m.pad }, { t: 'reject', why: S.phase !== 'lobby' ? 'playing' : 'full' });
      return;
    } else {
      const used = new Set(S.players.map((q) => q.color));
      p = { id: m.id || 'pad' + m.pad, name: cleanName(m.name, 'Player ' + (S.players.length + 1)), num: m.pad, online: true, seen: performance.now(), color: COLORS.find((c) => !used.has(c)) };
      S.players.push(p);
    }
    render();
    broadcast();
  }

  function leave(num) {
    const p = S.players.find((q) => q.num === num);
    if (!p) return;
    p.online = false;
    p.num = 0;
    if (S.phase === 'lobby') {
      // a phone that drops in the lobby gets a few seconds to come back
      setTimeout(() => {
        if (!p.online && S.phase === 'lobby') {
          S.players.splice(S.players.indexOf(p), 1);
          render();
          broadcast();
        }
      }, 8000);
    }
    render();
    broadcast();
  }

  const leader = () => S.players.find((p) => p.online) || null;

  function fromPhone(p, m) {
    const seat = S.players.indexOf(p);
    const g = S.game;
    switch (m.t) {
      case 'hb': return;
      case 'name':
        p.name = cleanName(m.name, p.name);
        break;
      case 'side':
        if (S.phase === 'lobby' && p === leader()) S.side = m.side === 'easy' ? 'easy' : 'normal';
        break;
      case 'start':
        if (S.phase === 'lobby' && p === leader()) start();
        return;
      case 'again':
        if (S.phase !== 'lobby' && S.phase !== 'playing' && p === leader()) backToLobby();
        return;
      case 'place': {
        if (S.phase !== 'playing') return;
        const why = g.place(seat, m.h | 0, m.r | 0, m.x | 0, m.y | 0);
        if (why) { broadcast(); send(p, { t: 'oops', why }); return; }
        afterMove();
        return;
      }
      case 'swap': {
        if (S.phase !== 'playing') return;
        const why = g.swap(seat);
        if (why) { broadcast(); send(p, { t: 'oops', why }); return; }
        afterMove();
        return;
      }
      default: return;
    }
    render();
    broadcast();
  }

  // ---- game flow -----------------------------------------------------------------
  function start() {
    S.players = S.players.filter((p) => p.online);
    if (!S.players.length) return;
    S.game = new ALC.Game(S.players.length, S.side, rand);
    S.phase = S.game.phase;
    view.setCards(S.game.board.cards);
    view.lastCard = null;
    showScreen();
    view.resize();
    view.fit(1.2, 150);
    toast(`${S.players[S.game.turn].name} goes first`);
    render();
    broadcast();
  }

  function afterMove() {
    const g = S.game;
    view.setCards(g.board.cards);
    S.phase = g.phase;
    const l = g.last;
    if (l && l.kind === 'place') {
      const d = ALC.DESIGNS[l.id];
      toast(`${S.players[l.seat].name} placed ${d.kind === 'dead' ? 'a flashlight dead end' : 'a tunnel'}`);
    } else if (l && l.kind === 'swap') {
      toast(`Nothing fit for ${S.players[l.seat].name}: new hand`);
    }
    if (g.phase === 'playing' && g.last && g.last.kind === 'pass') toast(`${S.players[g.last.seat].name} has no card that fits and passes`);
    showScreen();
    render();
    broadcast();
  }

  function backToLobby() {
    S.phase = 'lobby';
    S.game = null;
    S.players = S.players.filter((p) => p.online);
    showScreen();
    render();
    broadcast();
  }

  // What one phone is told: everything public, plus its own hand.
  function stateFor(p) {
    const seat = S.players.indexOf(p);
    const g = S.game;
    const st = {
      t: 'state',
      phase: S.phase,
      side: S.side,
      you: seat,
      leader: p === leader(),
      players: S.players.map((q, i) => ({ name: q.name, color: q.color, online: q.online, cards: g ? g.hands[i].filter(Boolean).length : 0 })),
    };
    if (g) {
      st.board = g.board.cards.map((c) => ({ id: c.id, x: c.x, y: c.y, r: c.r }));
      st.turn = g.turn;
      st.pile = g.deck.length;
      st.open = g.openCount();
      st.hand = g.hands[seat] || [];
      st.need = g.phase === 'playing' && g.turn === seat ? g.need() : null;
      st.last = g.last;
      st.placed = g.board.cards.length - 1;
    }
    return st;
  }

  function broadcast() {
    for (const p of S.players) if (p.online) send(p, stateFor(p));
  }

  // Heartbeats: phones notice a dead link, and a phone that stops answering is shown as away.
  setInterval(() => {
    const now = performance.now();
    let changed = false;
    for (const p of S.players) {
      if (!p.num) continue;
      send(p, { t: 'hb' });
      const away = now - p.seen > 5000;
      if (away === p.online) { p.online = !away; changed = true; }
    }
    if (changed) { render(); broadcast(); }
  }, 1000);

  // ---- drawing -------------------------------------------------------------------
  const view = new BoardView($('table'), {});
  ART.load(160).then((art) => { view.art = art; });
  $('lobby-super').src = ART.url('SUPER');

  function showScreen() {
    const playing = S.phase !== 'lobby';
    $('lobby').classList.toggle('hidden', playing);
    $('play').classList.toggle('hidden', !playing);
    const end = $('end');
    end.classList.toggle('hidden', S.phase !== 'won' && S.phase !== 'lost');
    end.classList.toggle('won', S.phase === 'won');
    end.classList.toggle('lost', S.phase === 'lost');
    if (S.phase === 'won' || S.phase === 'lost') {
      const g = S.game;
      const placed = g.board.cards.length - 1;
      $('end-title').textContent = S.phase === 'won' ? 'Locked down!' : 'Escaped!';
      $('end-text').textContent = S.phase === 'won'
        ? `Every tunnel is sealed. The team placed ${placed} cards with ${g.deck.length} left in the pile.`
        : `The inmate slipped out through ${g.openCount()} open tunnel${g.openCount() === 1 ? '' : 's'} after ${placed} cards. No card left could stop it.`;
    }
  }

  function render() {
    // lobby
    const slots = [];
    for (let i = 0; i < MAX; i++) {
      const p = S.players[i];
      slots.push(p
        ? `<li class="${p.online ? '' : 'off'}"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}${p.online ? '' : ' <small>(reconnecting)</small>'}</li>`
        : '<li class="empty">Open seat</li>');
    }
    $('slots').innerHTML = slots.join('');
    $('count').textContent = `${S.players.length} / ${MAX}`;
    $('side-normal').classList.toggle('on', S.side === 'normal');
    $('side-easy').classList.toggle('on', S.side === 'easy');
    const anyone = S.players.some((p) => p.online);
    $('start').disabled = !anyone;
    const l = leader();
    $('start-hint').textContent = anyone ? `${l.name} can also start from their phone.` : 'Waiting for someone to join.';

    // game HUD
    const g = S.game;
    if (!g) return;
    $('open').textContent = g.openCount();
    $('pile').textContent = g.deck.length;
    $('side-label').textContent = S.side === 'easy' ? 'Easy side' : 'Normal side';
    $('players').innerHTML = S.players.map((p, i) => {
      const n = g.hands[i].filter(Boolean).length;
      const turn = g.phase === 'playing' && g.turn === i;
      const status = !p.online ? 'reconnecting…' : turn ? (g.need() === 'swap' ? 'no card fits' : 'placing…') : '';
      return `<div class="chip ${turn ? 'turn' : ''} ${p.online ? '' : 'off'}"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}` +
        `<span class="cards">${'<i></i>'.repeat(n)}</span>${status ? `<small>${status}</small>` : ''}</div>`;
    }).join('');
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
  }

  function drawJoin() {
    const url = S.urls[0];
    $('join-url').textContent = url || 'No network found';
    $('join-warn').classList.toggle('hidden', !!url);
    const canvas = $('qr');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!url) return;
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    const cell = Math.floor(canvas.width / (n + 4));
    const off = Math.floor((canvas.width - cell * n) / 2);
    ctx.fillStyle = '#14161c';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(off + c * cell, off + r * cell, cell, cell);
  }

  function frame() {
    if (S.phase !== 'lobby') {
      view.pulse += 0.06;
      const hudTop = 0.16 * view.h, hudBottom = 0.14 * view.h;
      view.pad = { top: hudTop, bottom: hudBottom, left: 0.04 * view.w, right: 0.04 * view.w };
      view.easeToFit(0.06, 0.9, 150);
      view.draw();
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => view.resize());
  $('side-normal').onclick = () => { S.side = 'normal'; render(); broadcast(); };
  $('side-easy').onclick = () => { S.side = 'easy'; render(); broadcast(); };
  $('start').onclick = start;
  $('again').onclick = backToLobby;
  $('to-home').onclick = () => PACK.goHome();
  $('to-settings').onclick = () => PACK.openSettings();

  // Back (the Android button, Esc): the lobby goes to the home screen; in a game,
  // a second press within a few seconds ends it and goes back to the lobby.
  let backAt = 0;
  PACK.onBack = () => {
    if (S.phase === 'lobby') return false;
    if (S.phase !== 'playing') { backToLobby(); return true; }
    const now = Date.now();
    if (now - backAt < 2500) { backToLobby(); return true; }
    backAt = now;
    toast('Press Back again to end this game');
    return true;
  };

  // for automated tests and debugging
  window.ALC_TV = S;

  drawJoin();
  render();
  connect();
  requestAnimationFrame(frame);
})();
