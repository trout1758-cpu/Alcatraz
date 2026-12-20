// Cut It Out! — a player's phone (or tablet, or computer).
// The note paper is on top and your pile of 50 words is under it. Drag a word
// onto any line of the paper; the words on that line move over to make room.
// Drag a word off the paper to put it back. A tap on a word in the pile adds it
// to the end of your last line. There's no submit button: when the TV's clock
// runs out, whatever is on your paper is your note.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const ROWS = CIO.ROWS;
  const TOP = 26, ROW_H = 44; // where the lines are on the note (note pixels)
  const empty = () => Array.from({ length: ROWS }, () => []);

  const S = {
    ws: null, joined: false, rejected: false, lastMsg: 0,
    st: null,
    deadline: 0,        // when the clock runs out (performance.now())
    hand: [],           // [{ id, w }] from the TV
    rows: empty(),      // this phone's note: ROWS arrays of tile ids
    noteRound: -1,      // the round S.rows belongs to
    noteEl: null, scale: 1,
    drag: null,
    dirty: false,       // a state came in during a drag; draw it after
    lastSent: 0,
    panelKey: '',
  };

  // ---- connection ----------------------------------------------------------------
  function connect() {
    if (S.rejected) return;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${PHONE.query('cutitout')}`);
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
    // keep the TV's copy of the note fresh, in case a message got lost
    if (writing() && performance.now() - S.lastSent > 3000) sendNote();
    // Wi-Fi can drop without closing the socket: the TV sends something every second.
    if (performance.now() - S.lastMsg > 4500) S.ws.close();
  }, 1000);

  function onMessage(m) {
    if (m.t === 'state') { take(m); return; }
    if (m.t === 'hb') { if (typeof m.left === 'number' && m.left) S.deadline = performance.now() + m.left; return; }
    if (PHONE.follow(m)) { S.rejected = true; return; }
    if (m.t === 'reject') {
      S.rejected = true;
      showMsg('Can’t join', 'The game didn’t let this phone in.');
      if (S.ws) S.ws.close();
    }
  }

  const isPlayer = () => !!S.st && S.st.you >= 0;
  const writing = () => !!S.st && S.st.phase === 'write' && isPlayer();

  function take(st) {
    const prev = S.st;
    S.st = st;
    S.deadline = st.left ? performance.now() + st.left : 0;
    if (st.hand) S.hand = st.hand;
    // a new round starts with blank paper; coming back mid-round picks up the TV's copy
    if (st.phase === 'intro' || st.phase === 'lobby') { S.rows = empty(); S.noteRound = -1; }
    else if (st.phase === 'write' && S.noteRound !== st.round) {
      S.rows = Array.isArray(st.note) ? st.note.map((r) => r.slice()) : empty();
      S.noteRound = st.round;
    }
    // pens down: drop whatever is being dragged back where it came from
    if (S.drag && st.phase !== 'write') cancelDrag();
    if (S.drag) { S.dirty = true; return; }
    render(prev);
  }

  // ---- screens -------------------------------------------------------------------
  function show(name) {
    for (const s of ['join', 'wait', 'game']) $(s).classList.toggle('hidden', s !== name);
  }

  function showMsg(title, text) {
    $('note-title').textContent = title;
    $('note-text').textContent = text;
    $('note-msg').classList.remove('hidden');
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  const pts = (n, of) => `<span class="pts">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

  function render() {
    const st = S.st;
    if (!st) return;
    if (st.phase === 'lobby') { renderLobby(st); return; }
    show('game');
    $('p-round').textContent = st.round ? `Round ${st.round}` : '';
    $('p-prompt').textContent = st.prompt || (st.phase === 'intro' ? 'Look at the TV for the prompt…' : '');
    const player = isPlayer();
    $('pile').classList.toggle('hidden', !player);
    const w = writing();
    const choosing = st.phase === 'vote' || st.phase === 'revote' || (st.phase === 'tiebreak' && st.youBreak);
    $('game').classList.toggle('tall', choosing && player);
    $('game').classList.toggle('aud', !player);
    $('note-box').classList.toggle('hidden', !w);
    $('panel').classList.toggle('hidden', w);
    if (w) renderNote(); else renderPanel(st);
    if (player) renderBank();
    renderFoot();
  }

  function renderLobby(st) {
    show('wait');
    const me = st.you >= 0 ? st.players[st.you] : null;
    $('you-dot').style.background = me ? me.color : '#1d1a17';
    $('you-line-text').innerHTML = me ? `You're in as <b>${esc(me.name)}</b>` : `You're in the audience as <b>${esc(st.name)}</b>`;
    $('rename-form').classList.toggle('hidden', !me);
    if (me && document.activeElement !== $('rename')) $('rename').value = me.name;
    $('who').innerHTML = st.players.map((p) => `<li class="${p.online ? '' : 'off'}"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</li>`).join('');
    $('aud-note').classList.toggle('hidden', !st.aud);
    $('aud-note').textContent = me ? `${st.aud} in the audience.` : 'All 8 seats are taken. You can still vote on every note.';
    const enough = st.players.filter((p) => p.online).length >= 2;
    $('start').classList.toggle('hidden', !st.leader);
    $('start').disabled = !enough;
    const lead = st.players.find((p) => p.online);
    $('wait-text').textContent = st.leader
      ? (enough ? 'Start when everyone’s in. The TV can start it too.' : 'You need at least 2 players.')
      : `Waiting for ${lead ? lead.name : 'the first player'} to start.`;
  }

  // ---- the note ------------------------------------------------------------------
  const byId = (id) => S.hand.find((t) => t.id === id);

  function cleanRows() {
    const have = new Set(S.hand.map((t) => t.id));
    S.rows = S.rows.map((r) => r.filter((id) => have.has(id)));
  }

  function renderNote() {
    cleanRows();
    const box = $('note-box');
    const note = NOTE.make(S.rows.map((r) => r.map(byId)));
    box.innerHTML = '';
    box.appendChild(note);
    S.noteEl = note;
    NOTE.fit(note);
    S.scale = NOTE.place(note, box);
    document.documentElement.style.setProperty('--note-scale', S.scale);
  }

  function sendNote() {
    if (!writing()) return;
    S.lastSent = performance.now();
    send({ t: 'note', rows: S.rows });
  }

  // ---- the pile ------------------------------------------------------------------
  function renderBank() {
    const bank = $('bank');
    const placed = new Set(S.rows.flat());
    const tiles = S.hand.filter((t) => !placed.has(t.id));
    bank.classList.toggle('locked', !writing());
    // pile words a bit bigger than on the paper on a phone, so they're easy to grab
    const font = Math.max(17, Math.min(24, 23 * (writing() ? S.scale : 0.85) * 1.05));
    bank.style.setProperty('--bank-font', `${font.toFixed(1)}px`);
    bank.innerHTML = '';
    if (!tiles.length) { bank.innerHTML = '<p class="empty">Every word is on your paper.</p>'; return; }
    // spread the words over as many lines as fit, shortest line first
    const lineH = font * 1.7 + 8;
    const n = Math.max(1, Math.floor((bank.clientHeight - 14) / lineH));
    const lines = [];
    for (let i = 0; i < n; i++) {
      const l = document.createElement('div');
      l.className = 'line';
      bank.appendChild(l);
      lines.push({ el: l, w: 0 });
    }
    const els = tiles.map((t) => NOTE.tile(t));
    els.forEach((el) => lines[0].el.appendChild(el));
    const widths = els.map((el) => el.offsetWidth + 6);
    els.forEach((el, i) => {
      const l = lines.reduce((a, b) => (b.w < a.w ? b : a));
      l.el.appendChild(el);
      l.w += widths[i];
    });
  }

  function renderFoot() {
    const st = S.st;
    const ex = $('exchange');
    const between = isPlayer() && st.phase !== 'write' && st.phase !== 'over';
    ex.classList.toggle('hidden', !between || !(st.canEx || st.exchanged));
    ex.disabled = !st.canEx;
    ex.textContent = st.exchanged ? 'Exchanged' : 'Exchange';
    const left = S.hand.length - S.rows.flat().length;
    $('pile-hint').textContent = writing()
      ? `${left} word${left === 1 ? '' : 's'} left · drag one up onto the paper`
      : `Your ${S.hand.length} words`;
  }

  $('exchange').onclick = () => {
    if (!S.st || !S.st.canEx) return;
    send({ t: 'exchange' });
    $('exchange').disabled = true;
  };

  // ---- the panel: everything that isn't writing ----------------------------------
  function renderPanel(st) {
    const panel = $('panel');
    const key = JSON.stringify([st.phase, st.round, st.myVote, st.reading, st.youBreak, st.breaker, st.result && st.result.win, st.winner, st.leader, st.entries && st.entries.map((e) => e.live)]);
    if (key === S.panelKey) return;
    S.panelKey = key;
    panel.className = 'panel';
    const solo = (title, text) => { panel.classList.add('solo'); panel.innerHTML = `<div><h2>${title}</h2><p class="lead">${text}</p></div>`; };
    const me = st.you >= 0 ? st.players[st.you] : null;
    switch (st.phase) {
      case 'intro': solo(`Round ${st.round}`, 'Here comes the prompt. Look at the TV!'); break;
      case 'write': solo('Watch the TV', 'The players are making their notes.'); break;
      case 'timeup': solo('Time’s up!', 'Hands off the paper.'); break;
      case 'reveal': solo('Look at the TV', `Reading note ${st.reading.n} of ${st.reading.of}.`); break;
      case 'tie': solo('It’s a tie!', 'Get ready to vote again on just the tied notes.'); break;
      case 'vote':
      case 'revote':
        votePanel(panel, st, st.phase === 'revote' ? 'Vote again' : 'Vote for the best note', 'vote');
        break;
      case 'tiebreak':
        if (st.youBreak) votePanel(panel, st, 'You break the tie!', 'break');
        else solo('It’s a tie!', `${esc(st.breaker || 'Someone')} is breaking the tie.`);
        break;
      case 'result': {
        const r = st.result;
        if (r.how === 'empty') { solo('Blank notes!', 'Nobody put a word down.'); break; }
        const win = st.entries.find((e) => e.key === r.win);
        const mine = st.entries.find((e) => e.mine);
        panel.innerHTML = `<h2>${win.mine ? 'Your note won!' : `${esc(win.who)} wins the round`}</h2>` +
          `<p class="lead">${mine ? `Your note got ${mine.votes} vote${mine.votes === 1 ? '' : 's'}.` : me ? 'You didn’t make a note this round.' : ''}</p>` +
          `<div class="scores">${st.players.map((p) => `<span class="score"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}${pts(p.score, st.win)}</span>`).join('')}</div>`;
        break;
      }
      case 'over': {
        const w = st.players[st.winner];
        panel.classList.add('solo');
        panel.innerHTML = `<div><h2>${st.winner === st.you ? 'You win!' : `${esc(w.name)} wins!`}</h2>` +
          `<div class="scores">${st.players.map((p) => `<span class="score"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}${pts(p.score, st.win)}</span>`).join('')}</div>` +
          (st.leader ? '<p><button class="big" id="again">Play again</button></p>' : '<p class="dim">Play again from the TV.</p>') + '</div>';
        const again = panel.querySelector('#again');
        if (again) again.onclick = () => send({ t: 'again' });
        break;
      }
      default: solo('Look at the TV', '');
    }
  }

  function votePanel(panel, st, title, kind) {
    const live = st.entries.filter((e) => e.live);
    const picked = kind === 'vote' ? st.myVote : null;
    const can = live.some((e) => !e.mine);
    panel.innerHTML = `<h2>${title}</h2><p>${can ? (picked ? 'Got it. You can change your vote until time’s up.' : 'Tap the note you like best. The letters match the TV.') : 'Your note is the only one left, so sit this one out.'}</p><div class="votes"></div>`;
    const list = panel.querySelector('.votes');
    if (live.length <= 2) list.classList.add('wide');
    for (const e of live) {
      const b = document.createElement('button');
      b.className = 'vote' + (picked === e.key ? ' on' : '');
      b.disabled = e.mine;
      b.innerHTML = `<span class="lbl"><b>${e.key}</b>${e.mine ? 'Yours' : picked === e.key ? 'Your vote' : ''}</span><div class="mini"></div>`;
      b.onclick = () => send(kind === 'break' ? { t: 'break', key: e.key } : { t: 'vote', key: e.key });
      list.appendChild(b);
      const mini = b.querySelector('.mini');
      const note = NOTE.make(e.rows);
      mini.appendChild(note);
      requestAnimationFrame(() => { NOTE.fit(note); NOTE.place(note, mini); });
    }
  }

  // ---- dragging words --------------------------------------------------------------
  const MOVE = 7; // pixels a finger travels before a press becomes a drag

  function tileAt(e) {
    const el = e.target.closest && e.target.closest('.tile');
    if (!el || el.classList.contains('gap')) return null;
    if (el.closest('#bank')) return { el, src: 'bank' };
    if (el.closest('#note-box')) return { el, src: 'note' };
    return null;
  }

  document.addEventListener('pointerdown', (e) => {
    if (!writing() || S.drag) return;
    const hit = tileAt(e);
    if (!hit) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const id = +hit.el.dataset.id;
    S.drag = { id, src: hit.src, el: hit.el, pid: e.pointerId, x0: e.clientX, y0: e.clientY, touch: e.pointerType !== 'mouse', on: false, hover: null, ghost: null, from: null };
    if (hit.src === 'note') e.preventDefault();
  });

  document.addEventListener('pointermove', (e) => {
    const d = S.drag;
    if (!d || e.pointerId !== d.pid) return;
    if (!d.on) {
      const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
      if (Math.hypot(dx, dy) < MOVE) return;
      // in the pile a sideways swipe scrolls; up or down picks the word up
      if (d.src === 'bank' && d.touch && Math.abs(dx) > Math.abs(dy) * 1.2) { S.drag = null; return; }
      beginDrag(d);
    }
    e.preventDefault();
    moveDrag(d, e.clientX, e.clientY);
  }, { passive: false });

  document.addEventListener('pointerup', (e) => {
    const d = S.drag;
    if (!d || e.pointerId !== d.pid) return;
    if (!d.on) {
      S.drag = null;
      if (d.src === 'bank') quickAdd(d.id);
      return;
    }
    endDrag(d);
  });

  document.addEventListener('pointercancel', (e) => {
    const d = S.drag;
    if (!d || e.pointerId !== d.pid) return;
    if (d.on) cancelDrag(); else S.drag = null;
  });

  // stop the page scrolling or zooming while a word is being dragged
  document.addEventListener('touchmove', (e) => { if (S.drag && S.drag.on) e.preventDefault(); }, { passive: false });

  function beginDrag(d) {
    d.on = true;
    const t = byId(d.id);
    if (!t) { S.drag = null; return; }
    if (d.src === 'note') {
      // lift it off the paper; the line closes up behind it
      for (let r = 0; r < ROWS; r++) {
        const i = S.rows[r].indexOf(d.id);
        if (i >= 0) { d.from = { r, i }; S.rows[r].splice(i, 1); break; }
      }
      renderNote();
    } else {
      d.el.classList.add('lifted');
    }
    const g = document.createElement('div');
    g.className = 'ghost';
    g.style.fontSize = `${23 * S.scale}px`;
    g.appendChild(NOTE.tile(t));
    document.body.appendChild(g);
    d.ghost = g;
    d.gw = g.offsetWidth;
    d.gh = g.offsetHeight;
    if (navigator.vibrate) try { navigator.vibrate(8); } catch (err) { /* not allowed */ }
  }

  function moveDrag(d, x, y) {
    // on a touch screen the word floats just above the finger, so you can see where it goes
    const lift = d.touch ? Math.max(28, d.gh * 0.9) : 0;
    const cx = x, cy = y - lift;
    d.ghost.style.transform = `translate(${cx - d.gw / 2}px, ${cy - d.gh / 2}px)`;
    setHover(d, hoverAt(d, cx, cy));
  }

  // which line of the paper, and where on it, a point is over
  function hoverAt(d, cx, cy) {
    const note = S.noteEl;
    if (!note) return null;
    const box = note.getBoundingClientRect();
    const lx = (cx - box.left) / S.scale, ly = (cy - box.top) / S.scale;
    if (lx < -30 || lx > NOTE.W + 30 || ly < -24 || ly > NOTE.H + 12) return null;
    const r = Math.max(0, Math.min(ROWS - 1, Math.floor((ly - TOP) / ROW_H)));
    const row = note.querySelectorAll('.row')[r];
    let i = 0;
    for (const el of row.querySelectorAll('.tile:not(.gap)')) {
      const b = el.getBoundingClientRect();
      if (cx > b.left + b.width / 2) i++;
    }
    return { r, i };
  }

  function clearGap() {
    if (!S.noteEl) return;
    S.noteEl.querySelectorAll('.tile.gap').forEach((g) => g.remove());
    S.noteEl.querySelectorAll('.row.no').forEach((r) => r.classList.remove('no'));
  }

  // open a space on the line for the word, if the line has room for it
  function setHover(d, h) {
    const same = h && d.hover && h.r === d.hover.r && h.i === d.hover.i;
    if (same) return;
    clearGap();
    d.hover = null;
    if (!h) { NOTE.fit(S.noteEl); return; }
    const row = S.noteEl.querySelectorAll('.row')[h.r];
    const gap = NOTE.tile(byId(d.id));
    gap.classList.add('gap');
    const real = row.querySelectorAll('.tile:not(.gap)');
    row.insertBefore(gap, real[h.i] || null);
    if (!fits(row, gap)) {
      gap.remove();
      row.classList.add('no');
      NOTE.fit(S.noteEl);
      d.hover = { r: h.r, i: h.i, no: true };
      return;
    }
    d.hover = h;
    NOTE.fit(S.noteEl);
  }

  function fits(row, add) {
    const widths = [];
    for (const el of row.children) if (el !== add) widths.push(el.offsetWidth + NOTE.GAP);
    return CIO.fitsRow(widths, add.offsetWidth + NOTE.GAP, NOTE.INNER + NOTE.GAP);
  }

  function endDrag(d) {
    const h = d.hover;
    finishDrag();
    if (h && !h.no) S.rows[h.r].splice(h.i, 0, d.id);
    else if (h && h.no && d.from) S.rows[d.from.r].splice(d.from.i, 0, d.id); // no room there: back where it was
    // dropped off the paper: a word from the paper goes back to the pile
    afterChange();
  }

  function cancelDrag() {
    const d = S.drag;
    if (!d) return;
    finishDrag();
    if (d.from) S.rows[d.from.r].splice(d.from.i, 0, d.id);
    afterChange();
  }

  function finishDrag() {
    const d = S.drag;
    S.drag = null;
    if (d && d.ghost) d.ghost.remove();
    clearGap();
  }

  function afterChange() {
    S.dirty = false;
    render();
    sendNote();
  }

  // a tap on a word in the pile puts it at the end of your last line (or the next one)
  function quickAdd(id) {
    if (!writing() || !S.noteEl) return;
    let r = 0;
    for (let i = 0; i < ROWS; i++) if (S.rows[i].length) r = i;
    const rows = S.noteEl.querySelectorAll('.row');
    for (; r < ROWS; r++) {
      const gap = NOTE.tile(byId(id));
      gap.classList.add('gap');
      rows[r].appendChild(gap);
      const ok = fits(rows[r], gap);
      gap.remove();
      if (ok) { S.rows[r].push(id); afterChange(); return; }
    }
  }

  // the mouse wheel scrolls the pile sideways
  $('bank').addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $('bank').scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });

  // ---- the last ten seconds ----------------------------------------------------------
  setInterval(() => {
    const el = $('countdown');
    const s = writing() && S.deadline ? Math.ceil((S.deadline - performance.now()) / 1000) : 0;
    const on = s > 0 && s <= 10;
    el.classList.toggle('hidden', !on);
    if (on && el.textContent !== String(s)) el.textContent = s;
  }, 200);

  // ---- joining -----------------------------------------------------------------------
  document.querySelectorAll('.logo').forEach((el) => {
    const looks = [3, 0, 4, 9, 2, 5, 1, 6, 10, 7, 11];
    let i = 0, word = null;
    for (const ch of 'CUT IT OUT! ') {
      if (ch === ' ') { if (word) el.appendChild(word); word = null; continue; }
      if (!word) { word = document.createElement('span'); word.className = 'word'; }
      const t = document.createElement('span');
      t.className = `tile lk${looks[i % looks.length]}`;
      t.style.setProperty('--tilt', `${[-5, 3, -2, 6, -4, 2, -6, 4, -3, 5][i % 10]}deg`);
      t.textContent = ch;
      t.setAttribute('aria-hidden', 'true');
      word.appendChild(t);
      i++;
    }
  });

  window.addEventListener('resize', () => { if (!S.drag) { S.panelKey = ''; render(); } });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!S.drag) render(); });

  $('note-retry').onclick = () => { S.rejected = false; $('note-msg').classList.add('hidden'); connect(); };

  $('join-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('name').value.trim().slice(0, 16);
    if (!n) return;
    PHONE.setName(n);
    S.joined = true;
    $('name').blur();
    connect();
  });

  $('rename-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('rename').value.trim().slice(0, 16);
    if (!n) return;
    PHONE.setName(n);
    send({ t: 'name', name: n });
    $('rename').blur();
  });

  $('start').onclick = () => send({ t: 'start' });

  // a name from any game in the pack: join straight away
  $('name').value = PHONE.name();
  if (PHONE.name()) {
    S.joined = true;
    connect();
  }

  // for automated tests and debugging
  window.CIO_PAD = S;
})();
