// Alcatraz — a player's phone. Shows your own cards floating over your own view
// of the table. Drag a card onto the table to try it there, tap a card (in your
// hand or on the table) to turn it 90 degrees, and press Place to lay it down.
// The TV double-checks every move.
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
  const MOVE = 8; // pixels a finger travels before a press becomes a drag

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  let id = store.get('alc-id');
  if (!id) { id = Math.random().toString(36).slice(2, 12); store.set('alc-id', id); }

  let savedRot = [0, 0, 0];
  try { const r = JSON.parse(store.get('alc-rot')); if (Array.isArray(r) && r.length === 3) savedRot = r.map((n) => (n | 0) & 3); } catch (e) { /* none yet */ }

  const S = {
    ws: null, joined: false, lastMsg: 0, st: null, boardKey: '', lastBoardKey: '', handKey: '',
    fitted: false, rejected: false,
    rot: savedRot,   // how each of the three hand spots is turned (0-3 quarter turns)
    pending: null,   // { h, r, x, y }: a card out on the table, not yet placed
    drag: null,      // a card being dragged (see the pointer code)
    sent: false,     // Place was pressed; waiting for the TV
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
    else if (m.t === 'oops') { S.sent = false; updateGhost(); setWhy(WHY[m.why] || 'That move didn’t work.', 'bad'); }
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

  const myTurn = () => !!S.st && S.st.phase === 'playing' && S.st.turn === S.st.you;

  function render() {
    const st = S.st;
    if (!st) return;
    const me = st.players[st.you];
    if (!me) return;
    if (st.phase === 'lobby') {
      show('wait');
      $('end').classList.add('hidden');
      S.fitted = false;
      S.pending = null;
      S.drag = null;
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
    const boardKey = JSON.stringify(st.board);
    const handKey = JSON.stringify(st.hand);
    if (boardKey !== S.boardKey) {
      S.boardKey = boardKey;
      view.setCards(st.board);
    }
    // a card waiting on the table goes back to the hand if the table, the hand or the turn moved on
    if (boardKey !== S.lastBoardKey || handKey !== S.handKey || !myTurn()) {
      S.pending = null;
      S.sent = false;
      if (S.drag && !myTurn()) cancelDrag();
    }
    S.lastBoardKey = boardKey;
    S.handKey = handKey;
    if (!S.fitted) { view.resize(); fitView(); S.fitted = true; }

    const mine = myTurn();
    const who = st.players[st.turn];
    $('status').textContent = st.phase !== 'playing' ? (st.phase === 'won' ? 'Locked down' : 'Escaped') : mine ? 'Your turn' : `${who ? who.name : '…'}’s turn`;
    $('status').classList.toggle('mine', mine);
    $('sub').textContent = st.phase !== 'playing' ? '' : mine
      ? (st.need === 'swap' ? 'None of your cards fit anywhere' : 'Drag a card onto the table. Tap a card to turn it.')
      : 'Look around the table and plan your move';
    $('open').textContent = st.open;
    $('pile').textContent = st.pile;
    renderHand();
    updateGhost();
  }

  function renderHand() {
    const st = S.st;
    const hand = $('hand');
    hand.classList.toggle('off', !myTurn());
    let html = '';
    for (let h = 0; h < 3; h++) {
      const cid = st.hand[h];
      const out = (S.pending && S.pending.h === h) || (S.drag && S.drag.h === h);
      const cls = !cid ? 'none' : out ? 'out' : '';
      const img = cid ? `<img src="${ART.url(cid)}" alt="${esc(ALC.DESIGNS[cid].name)}" style="--r:${S.rot[h] * 90}deg">` : '';
      html += `<div class="slot ${cls}" data-h="${h}">${img}</div>`;
    }
    hand.innerHTML = html;
  }

  function setRot(h, r) {
    S.rot[h] = r & 3;
    store.set('alc-rot', JSON.stringify(S.rot));
    const img = $('hand').querySelector(`.slot[data-h="${h}"] img`);
    if (img) img.style.setProperty('--r', S.rot[h] * 90 + 'deg');
  }

  // ---- the card out on the table ----------------------------------------------------
  function updateGhost() {
    const st = S.st;
    if (!st || st.phase !== 'playing') { view.ghost = null; hideActions(); redraw(); return; }
    const mine = myTurn();
    const d = S.drag;
    let g = null;
    if (d) g = d.onTable ? d : null;   // held over the hand or the trash: nothing on the table
    else if (S.pending) g = S.pending;
    let why = null;
    if (g) {
      const cid = st.hand[g.h];
      why = view.board.check(cid, g.r, g.x, g.y);
      view.ghost = { id: cid, r: g.r, x: g.x, y: g.y, ok: !why };
    } else {
      view.ghost = null;
    }
    // while another card is dragged, the one waiting on the table stays there, fainter
    view.parked = null;
    if (d && S.pending) {
      const p = S.pending;
      view.parked = { id: st.hand[p.h], r: p.r, x: p.x, y: p.y, ok: !p.why };
    }
    if (S.pending && !d) S.pending.why = why;

    const swap = mine && st.need === 'swap';
    $('swap').classList.toggle('hidden', !swap || !!d);
    $('place').classList.toggle('hidden', !S.pending || !!d || swap);
    if (d) {
      if (d.onTable) setWhy(why ? WHY[why] : 'It fits here.', why ? 'bad' : 'ok');
      else setWhy(inside($('trash'), d.cx, d.cy, 18) || d.from === 'table' ? 'Let go to put it back in your hand.' : '', 'info');
    } else if (S.pending) {
      $('place').disabled = !!why || S.sent;
      if (S.sent) setWhy('Placing…', 'info');
      else if (why) setWhy(WHY[why], 'bad');
      else setWhy('It fits. Tap it to turn it, or press Place.', 'ok');
    } else {
      setWhy('', '');
    }
    redraw();
  }

  function hideActions() {
    $('place').classList.add('hidden');
    $('swap').classList.add('hidden');
    setWhy('', '');
  }

  function setWhy(text, cls) {
    const w = $('why');
    w.textContent = text;
    w.className = 'why ' + (cls || '');
  }

  // Turn a card on the table a quarter turn, keeping the half you tapped where it is.
  function turnPending(cell) {
    const p = S.pending;
    const cid = S.st.hand[p.h];
    let half = ALC.orient(cid, p.r).cells.findIndex((c) => p.x + c.dx === cell[0] && p.y + c.dy === cell[1]);
    if (half < 0) half = 0;
    const r = (p.r + 1) & 3;
    const c = ALC.orient(cid, r).cells[half];
    S.pending = { h: p.h, r, x: cell[0] - c.dx, y: cell[1] - c.dy };
    setRot(p.h, r);
    updateGhost();
  }

  // ---- the table: drag to look around, pinch to zoom --------------------------------
  const view = new BoardView($('table'), {});
  ART.load(110).then((art) => { view.art = art; redraw(); });
  let drawQueued = false;
  function redraw() {
    if (drawQueued) return;
    drawQueued = true;
    requestAnimationFrame(() => { drawQueued = false; view.draw(); });
  }

  function fitView() {
    view.pad = { top: 10, left: 10, right: 10, bottom: $('hand').getBoundingClientRect().height + 30 };
    view.fit(0.6, 90);
  }

  const canvas = $('table');
  const canvasXY = (cx, cy) => { const r = canvas.getBoundingClientRect(); return [cx - r.left, cy - r.top]; };
  function inside(el, x, y, grow = 0) {
    if (el.classList.contains('hidden')) return false;
    const r = el.getBoundingClientRect();
    return x >= r.left - grow && x <= r.right + grow && y >= r.top - grow && y <= r.bottom + grow;
  }

  function onPending(px, py) {
    const p = S.pending;
    if (!p) return null;
    const cell = view.toCell(px, py);
    const cid = S.st.hand[p.h];
    return ALC.orient(cid, p.r).cells.some((c) => p.x + c.dx === cell[0] && p.y + c.dy === cell[1]) ? cell : null;
  }

  // Dragging a card. from: 'hand' or 'table'. grab: where the finger holds the card,
  // in cells from the card's top-left corner, so it doesn't jump under the finger.
  function startDrag(d) {
    S.drag = d;
    $('trash').classList.remove('hidden');
    renderHand();
    moveDrag(d.cx, d.cy);
  }

  function moveDrag(clientX, clientY) {
    const d = S.drag;
    d.cx = clientX;
    d.cy = clientY;
    const overTrash = inside($('trash'), clientX, clientY, 18);
    const overHand = inside($('hand'), clientX, clientY, 6);
    d.onTable = inside(canvas, clientX, clientY) && !overHand && !overTrash;
    $('trash').classList.toggle('hot', overTrash);
    if (d.onTable) {
      const [px, py] = canvasXY(clientX, clientY);
      const fx = (px - view.ox) / view.s, fy = (py - view.oy) / view.s;
      d.x = Math.round(fx - d.grab[0]);
      d.y = Math.round(fy - d.grab[1]);
      dragImg(null);
    } else {
      dragImg(S.st.hand[d.h], d.r, clientX, clientY);
    }
    updateGhost();
  }

  // the card picture that follows the finger over the hand and the trash
  function dragImg(cid, r, x, y) {
    const img = $('dragimg');
    if (!cid) { img.classList.add('hidden'); return; }
    const src = ART.url(cid);
    if (img.getAttribute('src') !== src) img.src = src;
    img.style.transform = `translate(${x - 26}px, ${y - 104}px) rotate(${r * 90}deg)`;
    img.classList.remove('hidden');
  }

  function cancelDrag() {
    S.drag = null;
    $('trash').classList.add('hidden');
    $('trash').classList.remove('hot');
    dragImg(null);
  }

  function endDrag() {
    const d = S.drag;
    cancelDrag();
    if (d.onTable) {
      // the card goes down here; any other card waiting on the table goes back to the hand
      S.pending = { h: d.h, r: d.r, x: d.x, y: d.y };
      setRot(d.h, d.r);
    } else if (d.from === 'table') {
      S.pending = null; // dropped on the trash or the hand: back to the hand
    }
    renderHand();
    updateGhost();
  }

  // ---- pointer handling: one finger at a time on cards, two fingers pinch the table ----
  const ptrs = new Map();
  let press = null;   // { kind: 'hand' | 'ghost' | 'pan' | 'pinch', ... }

  $('hand').addEventListener('pointerdown', (e) => {
    const slot = e.target.closest('.slot');
    if (!slot || press) return;
    const h = +slot.dataset.h;
    if (!S.st || !S.st.hand[h] || (S.pending && S.pending.h === h)) return;
    e.preventDefault();
    press = { kind: 'hand', id: e.pointerId, h, sx: e.clientX, sy: e.clientY };
  });

  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = canvasXY(e.clientX, e.clientY);
    ptrs.set(e.pointerId, [x, y]);
    if (ptrs.size === 2 && (!press || press.kind === 'pan')) {
      const [a, b] = [...ptrs.values()];
      press = { kind: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
      return;
    }
    if (press) return;
    const cell = myTurn() && !S.sent ? onPending(x, y) : null;
    if (cell) {
      const p = S.pending;
      const fx = (x - view.ox) / view.s, fy = (y - view.oy) / view.s;
      press = { kind: 'ghost', id: e.pointerId, sx: e.clientX, sy: e.clientY, cell, grab: [fx - p.x, fy - p.y] };
    } else {
      press = { kind: 'pan', id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: x, ly: y, moved: false };
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!press) return;
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, canvasXY(e.clientX, e.clientY));
    if (press.kind === 'pinch') {
      if (ptrs.size < 2) return;
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      view.ox += mx - press.mx;
      view.oy += my - press.my;
      view.zoomAt(mx, my, d / press.d);
      Object.assign(press, { d, mx, my });
      redraw();
      return;
    }
    if (e.pointerId !== press.id) return;
    const far = Math.hypot(e.clientX - press.sx, e.clientY - press.sy) > MOVE;
    if (press.kind === 'pan') {
      if (!far && !press.moved) return;
      press.moved = true;
      const [x, y] = canvasXY(e.clientX, e.clientY);
      view.ox += x - press.lx;
      view.oy += y - press.ly;
      press.lx = x;
      press.ly = y;
      redraw();
      return;
    }
    if (!S.drag && far && !press.dragless) {
      if (press.kind === 'hand') {
        // the hand is greyed out when it isn't your turn: no dragging cards out then
        if (!myTurn() || S.sent || S.st.need !== 'play') { press.dragless = true; return; }
        const o = ALC.orient(S.st.hand[press.h], S.rot[press.h]);
        // held by the middle, a little above the finger so the finger doesn't hide it
        startDrag({ from: 'hand', h: press.h, r: S.rot[press.h], grab: [o.w / 2, o.h / 2 + 0.6], cx: e.clientX, cy: e.clientY });
      } else if (press.kind === 'ghost') {
        const p = S.pending;
        S.pending = null;
        startDrag({ from: 'table', h: p.h, r: p.r, grab: press.grab, cx: e.clientX, cy: e.clientY });
      }
      return;
    }
    if (S.drag) moveDrag(e.clientX, e.clientY);
  });

  function release(e) {
    ptrs.delete(e.pointerId);
    if (!press) return;
    if (press.kind === 'pinch') {
      if (ptrs.size === 0) press = null;
      else {
        const [id2, [x, y]] = [...ptrs.entries()][0];
        const r = canvas.getBoundingClientRect();
        press = { kind: 'pan', id: id2, sx: x + r.left, sy: y + r.top, lx: x, ly: y, moved: true };
      }
      return;
    }
    if (e.pointerId !== press.id) return;
    const p = press;
    press = null;
    if (S.drag) {
      if (e.type === 'pointercancel' && S.drag.from === 'hand') { cancelDrag(); renderHand(); updateGhost(); }
      else endDrag();
      return;
    }
    if (e.type === 'pointercancel' || p.dragless) return;
    // a tap turns the card a quarter turn
    if (p.kind === 'hand') setRot(p.h, S.rot[p.h] + 1);
    else if (p.kind === 'ghost') turnPending(p.cell);
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [x, y] = canvasXY(e.clientX, e.clientY);
    view.zoomAt(x, y, Math.exp(-e.deltaY * 0.0015));
    redraw();
  }, { passive: false });

  // ---- buttons ---------------------------------------------------------------------
  $('place').onclick = () => {
    const p = S.pending;
    if (!p || p.why || S.sent || !myTurn()) return;
    S.sent = true;
    send({ t: 'place', h: p.h, r: p.r, x: p.x, y: p.y });
    updateGhost();
  };
  $('swap').onclick = () => send({ t: 'swap' });
  $('fit').onclick = () => { fitView(); redraw(); };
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

  // for automated tests
  window.ALC_PAD = S;
  window.ALC_PAD_VIEW = view;
})();
