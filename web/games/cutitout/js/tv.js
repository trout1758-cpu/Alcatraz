// Cut It Out! — the TV. Runs the game: the word bank and everyone's pile, the
// prompt, the clock, the notes, the votes and the score. Each phone is told only
// what it may see: its own pile and its own note, and the notes once they're
// read out (with no names on them until the vote is over).
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const COLORS = ['#d8342a', '#2d63c8', '#3f9a5a', '#e0a100', '#8a4fd6', '#e5609b', '#1aa3a3', '#7a5532'];
  const MAX = 8, MIN = 2;
  const T = {
    intro: 6000,       // the prompt alone on the TV before the clock starts
    write: 180000,     // three minutes
    late: 1200,        // notes still on their way when the clock hits 0
    vote: 45000, revote: 30000, tiebreak: 30000,
    result: 11000,
  };
  // ?fast=10 runs every clock ten times faster (for trying the game out)
  const FAST = Math.max(1, +(new URLSearchParams(location.search).get('fast')) || 1);
  for (const k in T) T[k] /= FAST;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  const TILES = CIO_WORDS.TILES;
  const PROMPTS = CIO_PROMPTS.PROMPTS;
  const word = (id) => ({ id, w: TILES[id].w });
  const KEYS = 'ABCDEFGH';

  const S = {
    ws: null,
    urls: [],
    players: [],   // { id, name, num, online, seen, color, score }
    aud: [],       // the audience: { id, name, num, online, seen }
    phase: 'lobby',
    round: 0,
    prompt: '',
    ends: 0,       // when the clock runs out (performance.now())
    tiles: null,
    deck: null,
    notes: [],     // each player's note this round: ROWS arrays of tile ids
    entries: [],   // the notes being read and voted on: { key, seat, rows: [[{id, w}]] }
    reveal: 0,     // which note is being read out
    voteKeys: [],
    votes: new Map(), // voter id -> key
    revote: false,
    breaker: null, // { id, name } who breaks the tie
    result: null,  // { win, counts, how }
    done: new Set(),      // player ids who submitted their note this round
    exchanged: new Set(), // player ids who traded their pile since the last round
    winner: null,
    timer: 0,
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
      for (const p of everyone()) { p.online = false; p.num = 0; }
      render();
      setTimeout(connect, 2000);
    };
    ws.onerror = () => { $('join-warn').classList.remove('hidden'); };
  }

  const everyone = () => S.players.concat(S.aud);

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
    const p = everyone().find((q) => q.num === u8[0]);
    if (!p) return;
    let m;
    try { m = JSON.parse(dec.decode(u8.subarray(1))); } catch (e) { return; }
    p.seen = performance.now();
    if (!p.online) { p.online = true; render(); sendTo(p); }
    fromPhone(p, m);
  }

  function cleanName(n, fallback) {
    n = String(n || '').replace(/\s+/g, ' ').trim().slice(0, 16);
    return n || fallback;
  }

  function join(m) {
    const elsewhere = PACK.wrongGame(m, 'cutitout');
    if (elsewhere) { send({ num: m.pad }, elsewhere); return; }
    let p = m.id && everyone().find((q) => q.id === m.id);
    if (p) {
      p.num = m.pad;
      p.online = true;
      p.seen = performance.now();
    } else if (S.phase === 'lobby' && S.players.length < MAX) {
      const used = new Set(S.players.map((q) => q.color));
      p = { id: m.id || 'pad' + m.pad, name: cleanName(m.name, 'Player ' + (S.players.length + 1)), num: m.pad, online: true, seen: performance.now(), color: COLORS.find((c) => !used.has(c)), score: 0 };
      S.players.push(p);
    } else {
      // the game is full or already going: watch and vote
      p = { id: m.id || 'pad' + m.pad, name: cleanName(m.name, 'Guest'), num: m.pad, online: true, seen: performance.now() };
      S.aud.push(p);
    }
    render();
    broadcast();
  }

  function leave(num) {
    const p = everyone().find((q) => q.num === num);
    if (!p) return;
    p.online = false;
    p.num = 0;
    if (S.phase === 'lobby' || S.aud.includes(p)) {
      // a phone that drops in the lobby (or in the audience) gets a few seconds to come back
      setTimeout(() => {
        if (p.online) return;
        if (S.aud.includes(p)) S.aud.splice(S.aud.indexOf(p), 1);
        else if (S.phase === 'lobby' && S.players.includes(p)) { S.players.splice(S.players.indexOf(p), 1); fillSeats(); }
        render();
        broadcast();
      }, 8000);
    }
    render();
    broadcast();
  }

  // in the lobby, the audience takes any free seats
  function fillSeats() {
    while (S.players.length < MAX && S.aud.some((a) => a.online)) {
      const a = S.aud.find((q) => q.online);
      S.aud.splice(S.aud.indexOf(a), 1);
      const used = new Set(S.players.map((q) => q.color));
      S.players.push(Object.assign(a, { color: COLORS.find((c) => !used.has(c)), score: 0 }));
    }
  }

  const leader = () => S.players.find((p) => p.online) || null;
  const seatOf = (p) => S.players.indexOf(p);

  function fromPhone(p, m) {
    const seat = seatOf(p);
    switch (m.t) {
      case 'hb': return;
      case 'name':
        if (S.phase !== 'lobby') return;
        p.name = cleanName(m.name, p.name);
        render();
        broadcast();
        return;
      case 'start':
        if (p === leader()) start();
        return;
      case 'again':
        if (p === leader() && S.phase === 'over') backToLobby();
        return;
      case 'note':
        // a note counts as it stands when time runs out (or when its player submits it)
        if (seat < 0 || (S.phase !== 'write' && S.phase !== 'timeup') || S.done.has(p.id)) return;
        S.notes[seat] = CIO.cleanNote(m.rows, S.tiles.hands[seat]);
        renderChips();
        return;
      case 'done':
        // Submit (on: true) locks the note in; "Keep editing" (on: false) unlocks it while the clock runs
        if (seat < 0 || S.phase !== 'write') return;
        if (m.on) {
          if (Array.isArray(m.rows)) S.notes[seat] = CIO.cleanNote(m.rows, S.tiles.hands[seat]);
          S.done.add(p.id);
        } else S.done.delete(p.id);
        sendTo(p);
        renderChips();
        // everyone's done: pens down early
        const allDone = () => S.phase === 'write' && S.players.every((q) => !q.online || S.done.has(q.id));
        if (allDone()) after(700, () => (allDone() ? timeUp() : after(Math.max(0, S.ends - performance.now()), timeUp)));
        return;
      case 'exchange':
        if (seat < 0 || !canExchange(p)) return;
        S.tiles.exchange(seat);
        S.notes[seat] = emptyNote();
        S.exchanged.add(p.id);
        sendTo(p);
        return;
      case 'vote': {
        if (S.phase !== 'vote' && S.phase !== 'revote') return;
        const e = S.entries.find((x) => x.key === m.key);
        if (!e || !S.voteKeys.includes(e.key) || (seat >= 0 && e.seat === seat)) return;
        S.votes.set(p.id, e.key);
        sendTo(p);
        renderChips();
        if (votersLeft() === 0) clearTimeout(S.timer), (S.timer = setTimeout(endVote, 1200));
        return;
      }
      case 'break': {
        if (S.phase !== 'tiebreak' || !S.breaker || S.breaker.id !== p.id) return;
        if (!S.voteKeys.includes(m.key)) return;
        settle(m.key, 'tiebreak');
        return;
      }
    }
  }

  const emptyNote = () => Array.from({ length: CIO.ROWS }, () => []);
  const BREAK = ['intro', 'timeup', 'reveal', 'vote', 'revote', 'tiebreak', 'result'];
  const canExchange = (p) => BREAK.includes(S.phase) && S.phase !== 'timeup' && !S.exchanged.has(p.id) && seatOf(p) >= 0;

  // ---- the game ------------------------------------------------------------------
  function after(ms, fn) {
    clearTimeout(S.timer);
    S.timer = setTimeout(fn, ms);
  }

  function setPhase(ph, ms) {
    S.phase = ph;
    S.ends = ms ? performance.now() + ms : 0;
    render();
    broadcast();
  }

  function start() {
    if (S.phase !== 'lobby' || S.players.filter((p) => p.online).length < MIN) return;
    S.tiles = new CIO.Tiles(TILES.length, rand);
    S.deck = S.deck || new CIO.Deck(PROMPTS.length, rand);
    S.players.forEach((p, i) => { p.score = 0; S.tiles.deal(i); });
    S.round = 0;
    S.winner = null;
    S.exchanged = new Set();
    nextRound();
  }

  function nextRound() {
    S.round++;
    S.prompt = PROMPTS[S.deck.next()];
    S.notes = S.players.map(() => emptyNote());
    S.done = new Set();
    S.entries = [];
    S.result = null;
    setPhase('intro');
    after(T.intro, () => {
      S.exchanged = new Set(); // the clock starts: one trade per break
      setPhase('write', T.write);
      after(T.write, timeUp);
    });
  }

  function timeUp() {
    setPhase('timeup');
    after(T.late, collect);
  }

  // Pens down: every note with at least one word on it is read out, in a random order.
  function collect() {
    const entries = [];
    S.players.forEach((p, seat) => {
      const rows = CIO.cleanNote(S.notes[seat], S.tiles.hands[seat]);
      const ids = rows.flat();
      if (ids.length) entries.push({ seat, rows: rows.map((r) => r.map(word)) });
      S.tiles.used(seat, ids);
      S.notes[seat] = emptyNote();
    });
    CIO.shuffle(entries, rand).forEach((e, i) => { e.key = KEYS[i]; });
    S.entries = entries;
    if (!entries.length) {
      S.result = { win: null, counts: {}, how: 'empty' };
      setPhase('result');
      after(5000 / FAST, nextRound);
      return;
    }
    S.reveal = 0;
    setPhase('reveal');
    revealNext();
  }

  function readTime(e) {
    const n = e.rows.flat().length;
    return Math.max(5000, Math.min(12000, 3500 + n * 450)) / FAST;
  }

  function revealNext() {
    const e = S.entries[S.reveal];
    render();
    broadcast();
    after(readTime(e), () => {
      if (S.reveal + 1 < S.entries.length) { S.reveal++; revealNext(); return; }
      if (S.entries.length === 1) { settle(S.entries[0].key, 'alone'); return; }
      startVote(S.entries.map((x) => x.key), false);
    });
  }

  function startVote(keys, again) {
    S.voteKeys = keys;
    S.votes = new Map();
    S.revote = again;
    setPhase(again ? 'revote' : 'vote', again ? T.revote : T.vote);
    after(again ? T.revote : T.vote, endVote);
  }

  // who can still vote: everyone online who has something to vote for and hasn't yet
  function voters() {
    const out = [];
    for (const p of S.players) {
      const seat = seatOf(p);
      if (S.voteKeys.some((k) => S.entries.find((e) => e.key === k).seat !== seat)) out.push({ id: p.id, seat, p });
    }
    for (const a of S.aud) out.push({ id: a.id, seat: -1, p: a });
    return out;
  }
  const votersLeft = () => voters().filter((v) => v.p.online && !S.votes.has(v.id)).length;

  function endVote() {
    if (S.phase !== 'vote' && S.phase !== 'revote') return;
    const r = CIO.decide(S.voteKeys, [...S.votes.values()], S.revote);
    S.lastCounts = r.counts;
    if (r.win) { settle(r.win, S.revote ? 'revote' : 'vote', r.counts); return; }
    if (r.revote) {
      S.tieNote = 'tie';
      S.phase = 'tie';
      S.voteKeys = r.revote;
      render();
      broadcast();
      after(3500 / FAST, () => startVote(r.revote, true));
      return;
    }
    // a tiebreaker: someone whose note isn't tied, chosen at random
    const tiedSeats = r.tiebreak.map((k) => S.entries.find((e) => e.key === k).seat);
    const pick = CIO.tiebreaker(voters().filter((v) => v.p.online), tiedSeats, rand);
    S.voteKeys = r.tiebreak;
    if (!pick) {
      // nobody left to ask: the game draws one at random
      settle(r.tiebreak[Math.floor(rand() * r.tiebreak.length)], 'coin', r.counts);
      return;
    }
    S.breaker = { id: pick.id, name: pick.p.name };
    setPhase('tiebreak', T.tiebreak);
    after(T.tiebreak, () => settle(r.tiebreak[Math.floor(rand() * r.tiebreak.length)], 'coin'));
  }

  function settle(key, how, counts) {
    const e = S.entries.find((x) => x.key === key);
    const p = S.players[e.seat];
    p.score++;
    S.result = { win: key, counts: counts || S.lastCounts || {}, how, breaker: how === 'tiebreak' ? S.breaker && S.breaker.name : null };
    S.breaker = null;
    setPhase('result', T.result);
    if (p.score >= CIO.WIN) {
      after(T.result, () => { S.winner = seatOf(p); setPhase('over'); });
    } else {
      after(T.result, nextRound);
    }
  }

  function backToLobby() {
    clearTimeout(S.timer);
    S.phase = 'lobby';
    S.round = 0;
    S.tiles = null;
    S.entries = [];
    S.result = null;
    S.winner = null;
    // players who left mid-game give up their seats; the audience fills them
    S.players = S.players.filter((p) => p.online);
    S.players.forEach((p, i) => { p.score = 0; p.color = COLORS[i]; });
    fillSeats();
    render();
    broadcast();
  }

  // ---- what each phone sees ------------------------------------------------------
  const left = () => (S.ends ? Math.max(0, Math.round(S.ends - performance.now())) : 0);

  function stateFor(p) {
    const seat = seatOf(p);
    const st = {
      t: 'state',
      phase: S.phase,
      you: seat,
      name: p.name,
      leader: p === leader(),
      players: S.players.map((q) => ({ name: q.name, color: q.color, online: q.online, score: q.score })),
      aud: S.aud.length,
      round: S.round,
      prompt: S.phase === 'lobby' || S.phase === 'intro' ? '' : S.prompt,
      left: left(),
      win: CIO.WIN,
      min: MIN,
    };
    if (seat >= 0 && S.tiles) {
      st.hand = S.tiles.hands[seat].map(word);
      st.note = S.notes[seat];
      st.done = S.done.has(p.id);
      st.canEx = canExchange(p);
      st.exchanged = S.exchanged.has(p.id) && BREAK.includes(S.phase);
    }
    if (['vote', 'revote', 'tie', 'tiebreak', 'result'].includes(S.phase)) {
      const done = S.phase === 'result';
      st.entries = S.entries.map((e) => ({
        key: e.key, rows: e.rows, mine: e.seat === seat,
        live: S.voteKeys.includes(e.key),
        who: done ? S.players[e.seat].name : undefined,
        votes: done ? S.result.counts[e.key] || 0 : undefined,
      }));
      st.myVote = S.votes.get(p.id) || null;
      st.breaker = S.breaker ? S.breaker.name : null;
      st.youBreak = !!S.breaker && S.breaker.id === p.id;
      if (done) st.result = S.result;
    }
    if (S.phase === 'reveal') st.reading = { n: S.reveal + 1, of: S.entries.length };
    if (S.phase === 'over') st.winner = S.winner;
    return st;
  }

  const sendTo = (p) => send(p, stateFor(p));
  function broadcast() {
    for (const p of everyone()) if (p.online) sendTo(p);
  }

  // Heartbeats: phones notice a dead link, and a phone that stops answering is shown as away.
  setInterval(() => {
    const now = performance.now();
    let changed = false;
    for (const p of everyone()) {
      if (!p.num) continue;
      send(p, { t: 'hb', left: left() });
      const away = now - p.seen > 5000;
      if (away === p.online) { p.online = !away; changed = true; }
    }
    if (changed) { render(); broadcast(); }
  }, 1000);

  // ---- drawing -------------------------------------------------------------------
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

  // the logo, each letter cut from a different magazine
  (function logo() {
    const el = $('logo');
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
  })();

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
    const audN = S.aud.filter((a) => a.online).length;
    $('aud-line').classList.toggle('hidden', !audN);
    $('aud-line').textContent = `${audN} more watching from the audience. They vote too.`;
    const enough = S.players.filter((p) => p.online).length >= MIN;
    $('start').disabled = !enough;
    const l = leader();
    $('start-hint').textContent = enough ? `${l.name} can also start from their phone.` : S.players.length ? 'You need at least 2 players.' : 'Waiting for players. You need 2 to 8.';

    score();
    const playing = S.phase !== 'lobby';
    $('lobby').classList.toggle('hidden', playing);
    $('play').classList.toggle('hidden', !playing);
    if (!playing) return;
    drawPlay();
  }

  let lastStage = '';
  function drawPlay() {
    $('round').innerHTML = S.round ? `Round ${S.round}<small>First to ${CIO.WIN} points</small>` : '';
    const showPrompt = S.phase !== 'intro' && S.phase !== 'over';
    $('prompt').textContent = showPrompt ? S.prompt : '';
    const timed = ['write', 'vote', 'revote', 'tiebreak'].includes(S.phase);
    $('clock').classList.toggle('hidden', !timed);
    tick();

    // only rebuild the stage when what's on it changes
    const key = [S.phase, S.round, S.reveal, S.voteKeys.join(''), S.result && S.result.win, S.breaker && S.breaker.id, S.winner].join('|');
    if (key !== lastStage) {
      lastStage = key;
      drawStage();
    }
    renderChips();
  }

  function drawStage() {
    const st = $('stage');
    st.innerHTML = '';
    const center = (html) => { const d = document.createElement('div'); d.className = 'center'; d.innerHTML = html; st.appendChild(d); return d; };
    switch (S.phase) {
      case 'intro':
        center(`<div><p class="headline">Round ${S.round}</p><div class="big-prompt">${esc(S.prompt)}</div><p class="subline">Get your words ready. The clock starts in a moment.</p></div>`);
        break;
      case 'write':
        center(`<div><p class="headline">Cut it out!</p><p class="subline">Make your note on your phone and press Submit when you're done. When time runs out, whatever's on your paper counts.</p></div>`);
        break;
      case 'timeup':
        center('<div><p class="headline">Time’s up!</p><p class="subline">Hands off the paper.</p></div>');
        break;
      case 'reveal': {
        const e = S.entries[S.reveal];
        grid(st, [e], { reveal: true });
        const c = document.createElement('div');
        c.className = 'counter';
        c.textContent = `Note ${S.reveal + 1} of ${S.entries.length}`;
        st.appendChild(c);
        break;
      }
      case 'vote':
      case 'revote':
        grid(st, S.entries, { badges: true, only: S.voteKeys });
        if (S.phase === 'revote') banner(st, 'Vote again!', 'Only the tied notes are in the running.', 2500);
        break;
      case 'tie':
        grid(st, S.entries, { badges: true, only: S.voteKeys });
        banner(st, 'It’s a tie!', 'Vote again on just these.');
        break;
      case 'tiebreak':
        grid(st, S.entries, { badges: true, only: S.voteKeys });
        banner(st, S.revote ? 'Still tied!' : 'It’s a tie!', `${esc(S.breaker.name)} breaks the tie on their phone.`);
        break;
      case 'result':
        if (S.result.how === 'empty') { center('<div><p class="headline">Blank notes!</p><p class="subline">Nobody put a single word down. On to the next one.</p></div>'); break; }
        grid(st, S.entries, { badges: true, who: true, win: S.result.win });
        break;
      case 'over': {
        const w = S.players[S.winner];
        const d = center(`<div class="final"><p class="headline">${esc(w.name)} wins!</p><p class="subline">First to ${CIO.WIN} points.</p><div class="scores"></div><button id="again" class="big" data-first>Play again</button></div>`);
        d.querySelector('.scores').innerHTML = scoreChips();
        d.querySelector('#again').onclick = backToLobby;
        break;
      }
    }
  }

  function banner(st, title, sub, ms) {
    const b = document.createElement('div');
    b.className = 'banner';
    b.innerHTML = `${title}<small>${sub}</small>`;
    st.appendChild(b);
    if (ms) setTimeout(() => b.remove(), ms);
  }

  // lay notes out as big as they'll go
  function grid(st, entries, opt) {
    const g = document.createElement('div');
    g.className = 'grid';
    st.appendChild(g);
    const W = g.clientWidth, H = g.clientHeight, n = entries.length;
    const pad = 26;
    let best = { s: 0, cols: 1 };
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const s = Math.min((W / cols - pad * 2) / NOTE.W, (H / rows - pad * 2) / NOTE.H);
      if (s > best.s) best = { s, cols };
    }
    const s = Math.min(best.s, opt.reveal ? 2.1 : 1.6);
    const cols = best.cols, rows = Math.ceil(n / cols);
    const cw = NOTE.W * s, ch = NOTE.H * s;
    const gx = (W - cols * cw) / (cols + 1), gy = (H - rows * ch) / (rows + 1);
    entries.forEach((e, i) => {
      const r = Math.floor(i / cols);
      const inRow = Math.min(cols, n - r * cols);
      const gxr = (W - inRow * cw) / (inRow + 1);
      const c = i - r * cols;
      const cell = document.createElement('div');
      cell.className = 'cell' + (opt.reveal ? ' reveal' : '');
      if (opt.only && !opt.only.includes(e.key)) cell.classList.add('out');
      if (opt.win) cell.classList.add(e.key === opt.win ? 'win' : 'out');
      Object.assign(cell.style, { left: `${gxr + c * (cw + gxr)}px`, top: `${gy + r * (ch + gy)}px`, width: `${cw}px`, height: `${ch}px`, transform: `rotate(${((i * 37) % 5) - 2}deg)` });
      const box = document.createElement('div');
      box.className = 'note-box';
      const note = NOTE.make(e.rows);
      box.appendChild(note);
      cell.appendChild(box);
      if (opt.badges) cell.insertAdjacentHTML('beforeend', `<div class="badge">${e.key}</div>`);
      if (opt.who) {
        const p = S.players[e.seat];
        const v = S.result.counts[e.key] || 0;
        cell.insertAdjacentHTML('beforeend', `<div class="who"><span class="dot" style="background:${p.color}"></span>${esc(p.name)} <b>${v} vote${v === 1 ? '' : 's'}</b></div>`);
        if (e.key === opt.win) {
          const how = S.result.how === 'tiebreak' ? `${S.result.breaker} picked it` : S.result.how === 'coin' ? 'by a coin flip' : S.result.how === 'alone' ? 'the only note' : '+1 point';
          cell.insertAdjacentHTML('beforeend', `<div class="stamp">Winner<br><small style="font-size:.45em">${esc(how)}</small></div>`);
        }
      }
      g.appendChild(cell);
      NOTE.fit(note);
      NOTE.place(note, box);
    });
  }

  function scoreChips() {
    return S.players.map((p) => `<div class="chip ${p.online ? '' : 'off'}"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}` +
      `<span class="pts">${Array.from({ length: CIO.WIN }, (_, i) => `<i class="${i < p.score ? 'on' : ''}"></i>`).join('')}</span></div>`).join('');
  }

  function renderChips() {
    const el = $('chips');
    if (S.phase === 'lobby' || S.phase === 'over') { el.innerHTML = ''; return; }
    const voting = S.phase === 'vote' || S.phase === 'revote';
    const can = voting ? new Set(voters().map((v) => v.id)) : null;
    el.innerHTML = S.players.map((p, seat) => {
      let small = '';
      let cls = '';
      if (S.phase === 'write') {
        const n = (S.notes[seat] || []).flat().length;
        small = S.done.has(p.id) ? 'done!' : n ? `${n} word${n === 1 ? '' : 's'}` : 'blank';
        if (S.done.has(p.id)) cls = 'done';
      } else if (voting && can.has(p.id)) {
        if (S.votes.has(p.id)) { small = 'voted'; cls = 'done'; } else small = 'voting…';
      }
      return `<div class="chip ${p.online ? '' : 'off'} ${cls}"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}` +
        `<span class="pts">${Array.from({ length: CIO.WIN }, (_, i) => `<i class="${i < p.score ? 'on' : ''}"></i>`).join('')}</span>` +
        `${small ? `<small>${small}</small>` : ''}</div>`;
    }).join('') + (S.aud.length ? `<div class="chip"><small>Audience</small>${S.aud.length}${voting ? ` <small>· ${S.aud.filter((a) => S.votes.has(a.id)).length} voted</small>` : ''}</div>` : '');
  }

  // ---- music: a song for each part of the game, and a jingle when it changes ----
  const SONG = { lobby: 'lobby', intro: 'write', write: 'write', timeup: null, reveal: 'read', vote: 'vote', revote: 'vote', tie: 'vote', tiebreak: 'read', result: 'lobby', over: 'lobby' };
  const STING = { intro: 'round', timeup: 'timeup', tie: 'tie', tiebreak: 'tie', over: 'fanfare' };
  let scored = '';
  function score() {
    if (S.phase === scored) return;
    scored = S.phase;
    MUSIC.play(SONG[S.phase]);
    MUSIC.hurry(false);
    const sting = S.phase === 'result' ? (S.result && S.result.how !== 'empty' ? 'win' : null) : STING[S.phase];
    if (sting) MUSIC.sting(sting);
  }

  function showMusic() {
    const b = $('to-music');
    b.textContent = MUSIC.on ? 'Music on' : 'Music off';
    b.setAttribute('aria-pressed', MUSIC.on ? 'true' : 'false');
  }
  MUSIC.onchange = (on) => { showMusic(); toast(on ? 'Music on' : 'Music off'); };
  $('to-music').onclick = () => MUSIC.toggle();
  document.addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') MUSIC.toggle(); });
  showMusic();

  let lastSec = 0;
  function tick() {
    if (!S.ends) return;
    const ms = left();
    const s = Math.ceil(ms / 1000);
    // the last ten seconds of writing: the music hurries and the clock ticks
    if (S.phase === 'write') {
      MUSIC.hurry(s <= 10);
      if (s <= 10 && s > 0 && s !== lastSec) MUSIC.sting('tick');
    }
    lastSec = s;
    $('clock-num').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    $('clock').classList.toggle('low', s <= 10);
  }
  setInterval(tick, 250);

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
    ctx.fillStyle = '#1d1a17';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(off + c * cell, off + r * cell, cell, cell);
  }

  window.addEventListener('resize', () => { lastStage = ''; if (S.phase !== 'lobby') drawPlay(); });
  $('start').onclick = start;
  $('to-home').onclick = () => PACK.goHome();
  $('to-settings').onclick = () => PACK.openSettings();

  // Back (the Android button, Esc): the lobby goes to the home screen; in a game,
  // a second press within a few seconds ends it and goes back to the lobby.
  let backAt = 0;
  PACK.onBack = () => {
    if (S.phase === 'lobby') return false;
    if (S.phase === 'over') { backToLobby(); return true; }
    const now = Date.now();
    if (now - backAt < 2500) { backToLobby(); return true; }
    backAt = now;
    toast('Press Back again to end this game');
    return true;
  };

  // notes are measured once the fonts are in
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { lastStage = ''; if (S.phase !== 'lobby') drawPlay(); });

  // for automated tests and debugging
  window.CIO_TV = S;
  window.CIO_TV_DO = { start, backToLobby, endVote, timeUp, skip: () => { const t = S.timer; clearTimeout(t); } };

  drawJoin();
  render();
  connect();
})();
