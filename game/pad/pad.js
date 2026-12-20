// Alcatraz — a player's phone. Shows your own cards and your own view of the
// table. You can look around and try cards out any time; the Place button only
// works on your turn, and the TV double-checks every move.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const WHY = {
    overlap: 'Cards can’t overlap.',
    wall: 'A tunnel would run into a dirt wall.',
    detached: 'It has to join an open tunnel.',
    trap: 'That would box a tunnel into a spot no card can fill.',
    'not-your-turn': 'Wait for your turn.',
    'has-a-move': 'One of your cards still fits somewhere.',
  };

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  let id = store.get('alc-id');
  if (!id) { id = Math.random().toString(36).slice(2, 12); store.set('alc-id', id); }

  const S = {
    ws: null, joined: false, lastMsg: 0, st: null, boardKey: '',
    sel: -1, anchor: null, places: [], pi: 0, fitted: false, rejected: false,
  };

  // ---- connection ----------------------------------------------------------------
  function connect() {
    if (S.rejected) return;
    const name = store.get('alc-name') || '';
    const q = `id=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}`;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${q}`);
    ws.binaryType = 'arraybuffer';
    S.ws = ws;
    ws.onopen = () => { S.lastMsg = performance.now(); };
    ws.onmessage = (e) => {
      S.lastMsg = performance.now();
      $('offline').classList.add('hidden');
      let m;
      try { m = JSON.parse(typeof e.data === 'string' ? e.data : dec.decode(new Uint8Array(e.data))); } catch (err) { return; }
      onMessage(m);
    };
    ws.onclose = () => {
      if (S.ws !== ws) return;
      S.ws = null;
      if (S.joined && !S.rejected) $('offline').classList.remove('hidden');
      setTimeout(connect, 1500);
    };
  }

  function send(obj) {
    if (S.ws && S.ws.readyState === 1) S.ws.send(enc.encode(JSON.stringify(obj)));
  }

  setInterval(() => {
    if (!S.ws || S.ws.readyState !== 1) return;
    send({ t: 'hb' });
    // Wi-Fi can drop without closing the socket: the TV sends something every second.
    if (performance.now() - S.lastMsg > 4500) S.ws.close();
  }, 1000);

  function onMessage(m) {
    if (m.t === 'state') { S.st = m; render(); }
    else if (m.t === 'oops') { setWhy(WHY[m.why] || 'That move didn’t work.', 'bad'); }
    else if (m.t === 'reject') {
      S.rejected = true;
      showNote(m.why === 'full' ? 'Table’s full' : 'Game in progress',
        m.why === 'full' ? 'All six seats are taken.' : 'A game is on right now. You can join when it’s back in the lobby.');
      if (S.ws) S.ws.close();
    }
  }

  // ---- screens -------------------------------------------------------------------
  function show(name) {
    for (const s of ['join', 'wait', 'game']) $(s).classList.toggle('hidden', s !== name);
  }

  function showNote(title, text) {
    $('note-title').textContent = title;
    $('note-text').textContent = text;
    $('note').classList.remove('hidden');
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function render() {
    const st = S.st;
    if (!st) return;
    const me = st.players[st.you];
    if (!me) return;
    if (st.phase === 'lobby') {
      show('wait');
      $('end').classList.add('hidden');
      S.fitted = false;
      S.sel = -1;
      S.anchor = null;
      $('you-dot').style.background = me.color;
      $('you-name').textContent = me.name;
      if (document.activeElement !== $('rename')) $('rename').value = me.name;
      $('who').innerHTML = st.players.map((p) =>
        `<li class="${p.online ? '' : 'off'}"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</li>`).join('');
      $('leader-box').classList.toggle('hidden', !st.leader);
      $('side-normal').classList.toggle('on', st.side === 'normal');
      $('side-easy').classList.toggle('on', st.side === 'easy');
      const lead = st.players.find((p) => p.online);
      $('wait-text').textContent = st.leader ? 'Start when everyone’s in. The TV can start it too.' : `Waiting for ${lead ? lead.name : 'the first player'} to start.`;
      return;
    }
    show('game');
    renderGame();
    const over = st.phase === 'won' || st.phase === 'lost';
    $('end').classList.toggle('hidden', !over);
    if (over) {
      $('end').className = 'overlay ' + st.phase;
      $('end-title').textContent = st.phase === 'won' ? 'Locked down!' : 'Escaped!';
      $('end-text').textContent = st.phase === 'won'
        ? `Every tunnel is sealed. ${st.placed} cards placed.`
        : `The inmate got out through ${st.open} open tunnel${st.open === 1 ? '' : 's'}.`;
      $('again').classList.toggle('hidden', !st.leader);
      const lead = st.players.find((p) => p.online);
      $('end-wait').textContent = st.leader ? '' : `${lead ? lead.name : 'The first player'} can start a new game.`;
    }
  }

  function renderGame() {
    const st = S.st;
    const key = JSON.stringify(st.board);
    if (key !== S.boardKey) {
      S.boardKey = key;
      view.setCards(st.board);
      S.anchor = null;
      S.places = [];
      view.ghost = null;
      view.anchor = null;
    }
    if (!S.fitted) { view.resize(); view.fit(0.8, 90); S.fitted = true; }
    const mine = st.turn === st.you && st.phase === 'playing';
    const who = st.players[st.turn];
    $('status').textContent = st.phase !== 'playing' ? (st.phase === 'won' ? 'Locked down' : 'Escaped') : mine ? 'Your turn' : `${who ? who.name : '…'}’s turn`;
    $('status').classList.toggle('mine', mine);
    $('sub').textContent = st.phase !== 'playing' ? '' : mine ? (st.need === 'swap' ? 'None of your cards fit anywhere' : 'Pick a card, then tap the table') : 'Look around and plan your next card';
    $('open').textContent = st.open;
    $('pile').textContent = st.pile;
    if (S.sel >= st.hand.length) S.sel = -1;
    $('hand').innerHTML = st.hand.map((cid, i) =>
      `<button data-i="${i}" class="${i === S.sel ? 'sel' : ''}" aria-label="${esc(ALC.DESIGNS[cid].name)}"><img src="${ART.url(cid)}" alt=""></button>`).join('') +
      '<span class="empty"></span>'.repeat(Math.max(0, 3 - st.hand.length));
    const swap = mine && st.need === 'swap';
    $('swap').classList.toggle('hidden', !swap);
    $('place').classList.toggle('hidden', swap);
    $('turn').classList.toggle('hidden', swap);
    updateGhost();
  }

  // ---- trying a card out on the table ---------------------------------------------
  function updateGhost() {
    const st = S.st;
    const cid = S.sel >= 0 ? st.hand[S.sel] : null;
    view.anchor = S.anchor;
    if (!cid || !S.anchor) {
      view.ghost = null;
      $('turn').disabled = true;
      $('place').disabled = true;
      setWhy(cid ? 'Tap the table where it should go.' : st.turn === st.you && st.need === 'play' ? 'Pick a card from your hand.' : '', '');
      redraw();
      return;
    }
    const p = S.places[S.pi];
    const why = view.board.check(cid, p.r, p.x, p.y);
    view.ghost = { id: cid, r: p.r, x: p.x, y: p.y, ok: !why };
    $('turn').disabled = S.places.length < 2;
    const mine = st.turn === st.you && st.phase === 'playing';
    $('place').disabled = !!why || !mine;
    if (why) setWhy(WHY[why], 'bad');
    else setWhy(mine ? 'It fits. Tap Place.' : 'It fits. Wait for your turn to place it.', 'ok');
    redraw();
  }

  function setWhy(text, cls) {
    const w = $('why');
    w.textContent = text;
    w.className = 'why ' + (cls || '');
  }

  function aim(cell) {
    const cid = S.st.hand[S.sel];
    S.anchor = cell;
    S.places = view.board.placementsCovering(cid, cell[0], cell[1]);
    // start on a way that fits here, if there is one
    const ok = S.places.findIndex((p) => !view.board.check(cid, p.r, p.x, p.y));
    S.pi = ok >= 0 ? ok : 0;
    updateGhost();
  }

  // ---- the table: drag to look around, pinch to zoom, tap to aim -------------------
  const view = new BoardView($('table'), {});
  ART.load(110).then((art) => { view.art = art; redraw(); });
  let drawQueued = false;
  function redraw() {
    if (drawQueued) return;
    drawQueued = true;
    requestAnimationFrame(() => { drawQueued = false; view.draw(); });
  }

  const ptrs = new Map();
  let gesture = null; // { kind: 'pan' | 'ghost' | 'pinch', ... }
  const canvas = $('table');
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  function onGhost(px, py) {
    const g = view.ghost;
    if (!g) return false;
    const [cx, cy] = view.toCell(px, py);
    const o = ALC.orient(g.id, g.r);
    return o.cells.some((c) => g.x + c.dx === cx && g.y + c.dy === cy);
  }

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const [x, y] = local(e);
    ptrs.set(e.pointerId, [x, y]);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      gesture = { kind: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
    } else if (ptrs.size === 1) {
      gesture = { kind: onGhost(x, y) ? 'ghost' : 'pan', sx: x, sy: y, lx: x, ly: y, moved: false };
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId) || !gesture) return;
    const [x, y] = local(e);
    ptrs.set(e.pointerId, [x, y]);
    if (gesture.kind === 'pinch' && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      view.ox += mx - gesture.mx;
      view.oy += my - gesture.my;
      view.zoomAt(mx, my, d / gesture.d);
      Object.assign(gesture, { d, mx, my });
      redraw();
      return;
    }
    if (Math.hypot(x - gesture.sx, y - gesture.sy) > 8) gesture.moved = true;
    if (!gesture.moved) return;
    if (gesture.kind === 'pan') {
      view.ox += x - gesture.lx;
      view.oy += y - gesture.ly;
      redraw();
    } else if (gesture.kind === 'ghost') {
      const cell = view.toCell(x, y);
      if (!S.anchor || cell[0] !== S.anchor[0] || cell[1] !== S.anchor[1]) {
        // keep the same turn of the card while dragging it
        const cur = S.places[S.pi];
        const g = view.ghost;
        const cid = S.st.hand[S.sel];
        const half = ALC.orient(cid, cur.r).cells.findIndex((c) => g.x + c.dx === S.anchor[0] && g.y + c.dy === S.anchor[1]);
        S.anchor = cell;
        S.places = view.board.placementsCovering(cid, cell[0], cell[1]);
        const c = ALC.orient(cid, cur.r).cells[Math.max(0, half)];
        const same = S.places.findIndex((p) => p.r === cur.r && p.x === cell[0] - c.dx && p.y === cell[1] - c.dy);
        S.pi = same >= 0 ? same : 0;
        updateGhost();
      }
    }
    gesture.lx = x;
    gesture.ly = y;
  });

  function end(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (gesture && gesture.kind !== 'pinch' && !gesture.moved && ptrs.size === 0) {
      // a tap: aim the selected card at this cell (tapping the ghost turns it instead)
      if (S.sel >= 0 && S.st && S.st.phase === 'playing') {
        const cell = view.toCell(gesture.sx, gesture.sy);
        if (gesture.kind === 'ghost' && S.places.length > 1) turn();
        else if (!view.board.cells.has(cell[0] + ',' + cell[1])) aim(cell);
      }
    }
    if (ptrs.size === 0) gesture = null;
    else if (ptrs.size === 1) {
      const [x, y] = [...ptrs.values()][0];
      gesture = { kind: 'pan', sx: x, sy: y, lx: x, ly: y, moved: true };
    }
  }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [x, y] = local(e);
    view.zoomAt(x, y, Math.exp(-e.deltaY * 0.0015));
    redraw();
  }, { passive: false });

  function turn() {
    if (S.places.length < 2) return;
    S.pi = (S.pi + 1) % S.places.length;
    updateGhost();
  }

  // ---- buttons ---------------------------------------------------------------------
  $('hand').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (!b) return;
    const i = +b.dataset.i;
    S.sel = S.sel === i ? -1 : i;
    for (const el of $('hand').querySelectorAll('button')) el.classList.toggle('sel', +el.dataset.i === S.sel);
    if (S.sel >= 0 && S.anchor) aim(S.anchor);
    else updateGhost();
  });
  $('turn').onclick = turn;
  $('place').onclick = () => {
    const g = view.ghost;
    if (!g || !g.ok) return;
    send({ t: 'place', h: S.sel, r: g.r, x: g.x, y: g.y });
    S.sel = -1;
    S.anchor = null;
    view.ghost = null;
    $('place').disabled = true;
    setWhy('Placing…', '');
  };
  $('swap').onclick = () => send({ t: 'swap' });
  $('fit').onclick = () => { view.fit(0.8, 90); redraw(); };
  $('again').onclick = () => send({ t: 'again' });
  $('start').onclick = () => send({ t: 'start' });
  $('side-normal').onclick = () => send({ t: 'side', side: 'normal' });
  $('side-easy').onclick = () => send({ t: 'side', side: 'easy' });
  $('note-retry').onclick = () => { S.rejected = false; $('note').classList.add('hidden'); connect(); };

  $('join-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('name').value.trim().slice(0, 16);
    if (!n) return;
    store.set('alc-name', n);
    S.joined = true;
    show('wait');
    $('wait-text').textContent = 'Joining…';
    connect();
  });
  $('rename-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('rename').value.trim().slice(0, 16);
    if (!n) return;
    store.set('alc-name', n);
    send({ t: 'name', name: n });
    $('rename').blur();
  });

  window.addEventListener('resize', () => { view.resize(); redraw(); });

  // Back with a saved name (or a reload mid-game): join straight away.
  const saved = store.get('alc-name');
  if (saved) {
    $('name').value = saved;
    S.joined = true;
    show('wait');
    $('wait-text').textContent = 'Joining…';
    connect();
  }

  window.ALC_PAD = S;
  window.ALC_PAD_VIEW = view;
})();
