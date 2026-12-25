// Garbage Band — a player's phone. In the lobby: drag bells from the bank down to
// your bar. In the song: big pads that ring the moment they're touched, from this
// phone's own speaker. The phone times every tap itself, keeps its own list, and
// works out what the time was on the big screen's clock (GB.Clock), so nothing
// about the Wi-Fi changes the score or the recording.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const SOUND = window.GBSound;
  const SHADES = [(c) => c, (c) => tint(c, 255, 0.34), (c) => tint(c, 0, 0.22)]; // the same as the lanes'
  const S = {
    ws: null, joined: false, rejected: false, lastMsg: 0,
    st: null, clock: new GB.Clock(),
    run: null,       // { id, t0, taps: [[n, bell, when]] }: when is on this phone's clock
    tape: null, drag: null, late: false, pads: '',
    load: Math.random().toString(36).slice(2, 6), n: 0, // names each tap, even after a reload
  };

  function tint(hex, to, k) {
    const a = parseInt(hex.slice(1), 16);
    return `rgb(${[16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - k) + to * k)).join(',')})`;
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---- connection -------------------------------------------------------------------------
  function connect() {
    if (S.rejected || !S.joined) return;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${PHONE.query('garbageband')}`);
    ws.binaryType = 'arraybuffer';
    S.ws = ws;
    ws.onopen = () => { S.lastMsg = performance.now(); for (let i = 0; i < 10; i++) setTimeout(ping, 60 + i * 90); };
    ws.onmessage = (e) => {
      const got = performance.now();
      S.lastMsg = got;
      $('offline').classList.add('hidden');
      let m;
      try { m = JSON.parse(typeof e.data === 'string' ? e.data : dec.decode(new Uint8Array(e.data))); } catch (err) { return; }
      onMessage(m, got);
    };
    ws.onclose = () => {
      if (S.ws !== ws) return;
      S.ws = null;
      if (S.joined && !S.rejected) $('offline').classList.remove('hidden');
      setTimeout(connect, 1200);
    };
  }
  function send(obj) { if (S.ws && S.ws.readyState === 1) S.ws.send(enc.encode(JSON.stringify(obj))); }
  const ping = () => send({ t: 'ping', c: performance.now() });

  setInterval(() => {
    if (!S.ws || S.ws.readyState !== 1) return;
    ping();
    if (performance.now() - S.lastMsg > 4500) S.ws.close();
  }, 700);

  function onMessage(m, got) {
    if (m.t === 'pong') { S.clock.add(m.c, m.s, got); return; }
    if (m.t === 'hb') return;
    if (m.t === 'state') { take(m); return; }
    if (m.t === 'finish') { handIn(m.run); return; }
    if (m.t === 'tape') { S.tape = m; $('save').classList.toggle('hidden', !m.taps.length); return; }
    if (PHONE.follow(m)) { S.rejected = true; return; }
    if (m.t === 'reject') {
      S.rejected = true;
      const [title, text] = m.why === 'removed' ? PHONE.REMOVED : m.why === 'full' ? ['The band is full', 'All 12 spots are taken.'] : ['Can’t join', 'The game didn’t let this phone in.'];
      $('note-title').textContent = title;
      $('note-text').textContent = text;
      $('note-retry').textContent = m.why === 'removed' ? 'Join again' : 'Try again';
      $('note-msg').classList.remove('hidden');
      if (S.ws) S.ws.close();
    }
  }

  // ---- the state from the big screen -----------------------------------------------------------
  function take(st) {
    const was = S.st && S.st.phase;
    S.st = st;
    document.documentElement.style.setProperty('--me', st.color);
    if (st.phase === 'lobby') SOUND.prepare(st.bells.map((b) => b.key));
    if (st.phase === 'play') {
      SOUND.prepare(st.pads.map((p) => p.key));
      if (!S.run || S.run.id !== st.run.id) S.run = { id: st.run.id, t0: st.run.t0, taps: [] };
      if (was !== 'play') S.tape = null;
    }
    if (S.drag) { S.late = true; return; }
    render();
  }

  function show(name) { for (const s of ['join', 'wait', 'play', 'after']) $(s).classList.toggle('hidden', s !== name); }

  function render() {
    const st = S.st;
    if (!st) return;
    if (st.phase !== 'play' && st.phase !== 'wait') S.pads = '';
    if (st.phase === 'lobby') { show('wait'); drawLobby(st); }
    else if (st.phase === 'play' || st.phase === 'wait') { show('play'); if (st.phase === 'play') drawPads(st); }
    else { show('after'); drawAfter(st); }
  }

  // ---- the lobby ------------------------------------------------------------------------------------
  function drawLobby(st) {
    $('me-name').textContent = st.name;
    const held = (k) => st.players.filter((p) => p.bells.includes(k)).map((p) => p.color);
    const cell = (b, colors, cls = '') => `<div class="bell ${cls}" data-key="${b.key}">${BELL.card(b, colors, st.opt.real)}</div>`;
    $('bank').classList.toggle('many', st.bells.length > 10);
    $('bank').innerHTML = st.bells.map((b) => cell(b, held(b.key), st.mine.includes(b.key) ? 'mine' : '')).join('');
    $('bar').innerHTML = [0, 1, 2].map((i) => {
      const b = st.bells.find((q) => q.key === st.mine[i]);
      return `<div class="slot ${b ? 'full' : ''}">${b ? cell(b, [st.color]) : ''}</div>`;
    }).join('');
    $('host').classList.toggle('hidden', !st.host);
    $('wait-text').classList.toggle('hidden', st.host);
    $('wait-text').textContent = `${st.title}. ${PHONE.waitText({ host: false, hostName: st.hostName })}`;
    if (!st.host) return;
    $('songs').innerHTML = st.songs.map((s) => `<button class="sw song" role="radio" data-song="${s.id}" aria-checked="${s.id === st.opt.song}">${esc(s.title)}</button>`).join('');
    const pick = $('songs').querySelector('[aria-checked=true]');
    if (pick) $('songs').scrollLeft = pick.offsetLeft - ($('songs').clientWidth - pick.offsetWidth) / 2;
    $('parts').innerHTML = st.parts.map((p) => `<button class="sw" data-part="${p.id}" aria-pressed="${st.opt.parts.includes(p.id)}">${esc(p.name)}</button>`).join('');
    $('bpm-n').textContent = st.opt.bpm;
    $('verses-n').textContent = st.opt.verses;
    $('verses-word').textContent = st.opt.verses === 1 ? 'Verse' : 'Verses';
    $('real').setAttribute('aria-pressed', String(st.opt.real));
    $('key').classList.toggle('hidden', !st.opt.real);
    $('key-n').textContent = st.key;
    $('metro').setAttribute('aria-pressed', String(st.opt.metro));
  }

  function ringCard(el) {
    SOUND.ring(el.dataset.key);
    el.classList.remove('ring'); void el.offsetWidth; el.classList.add('ring');
  }

  // Drag from the bank to the bar to take a bell (onto one of yours to swap it), and
  // off the bar to let it go. A tap just rings it.
  $('wait').addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.bell');
    if (!el || S.drag || !S.st) return;
    SOUND.wake();
    e.preventDefault();
    S.drag = { el, id: e.pointerId, key: el.dataset.key, mine: !!el.closest('#bar'), x: e.clientX, y: e.clientY, ghost: null, slot: null };
  });
  addEventListener('pointermove', (e) => {
    const d = S.drag;
    if (!d || e.pointerId !== d.id) return;
    if (!d.ghost) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 9) return;
      d.ghost = d.el.querySelector('.bell-pic').cloneNode(true);
      d.ghost.classList.add('ghost');
      document.body.appendChild(d.ghost);
      d.el.classList.add('lifted');
    }
    d.ghost.style.left = `${e.clientX}px`;
    d.ghost.style.top = `${e.clientY}px`;
    aim(d, e.clientX, e.clientY);
  });
  function aim(d, x, y) {
    const r = $('bar').getBoundingClientRect();
    // a generous target: anywhere from just above the bar down
    d.over = y > r.top - 24 && y < r.bottom + 40 && x > r.left - 20 && x < r.right + 20;
    $('bar').classList.toggle('over', d.over && !d.mine);
    d.slot = null;
    for (const s of $('bar').children) {
      const q = s.getBoundingClientRect(), on = d.over && !d.mine && x >= q.left - 5 && x < q.right + 5;
      s.classList.toggle('over', on);
      if (on) d.slot = s;
    }
  }
  function drop(e, cancelled) {
    const d = S.drag;
    if (!d || e.pointerId !== d.id) return;
    S.drag = null;
    SOUND.wake();
    if (d.ghost) d.ghost.remove();
    d.el.classList.remove('lifted');
    $('bar').classList.remove('over');
    for (const s of $('bar').children) s.classList.remove('over');
    const st = S.st;
    if (!d.ghost) { if (!cancelled) ringCard(d.el); }
    else if (!cancelled && st.phase === 'lobby') {
      const was = d.slot && d.slot.querySelector('.bell');
      const swap = was ? was.dataset.key : null;
      if (d.mine && !d.over) { GB.dropBell(me(), d.key); send({ t: 'drop', k: d.key }); drawAndRing(null); }
      else if (!d.mine && d.over) { const m = me(); if (GB.takeBell(st.bells, m, d.key, swap)) { send({ t: 'take', k: d.key, swap }); drawAndRing(d.key); } }
    }
    if (S.late) { S.late = false; render(); }
  }
  addEventListener('pointerup', (e) => drop(e, false));
  addEventListener('pointercancel', (e) => drop(e, true));

  // this phone's own bells change at once; the big screen confirms a moment later
  function me() {
    const st = S.st;
    return { get bells() { return st.mine; }, set bells(v) { const p = st.players.find((q) => q.name === st.name && q.color === st.color); if (p) p.bells = v; st.mine = v; } };
  }
  function drawAndRing(key) {
    render();
    const el = key && $('bar').querySelector(`[data-key="${key}"]`);
    if (el) ringCard(el);
  }

  // ---- playing ------------------------------------------------------------------------------------------
  function drawPads(st) {
    const key = st.run.id + st.pads.map((p) => p.key).join();
    if (key === S.pads) return;
    S.pads = key;
    $('pads').className = `pads n${st.pads.length}`;
    $('pads').innerHTML = st.pads.length
      ? st.pads.map((p) => `<div class="pad" role="button" data-key="${p.key}" style="--c:${p.color || SHADES[p.shade](st.color)}"><span>${esc(p.bell).replace(/^(\D+)(\d+)$/, '$1<sub>$2</sub>')}</span></div>`).join('')
      : st.real ? '' : '<p>You’re in for the next song.</p>';
  }

  $('pads').addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.pad');
    if (!el || (S.st && S.st.real)) return; // real chimes: these are just your notes to look at
    SOUND.wake();
    SOUND.ring(el.dataset.key); // first of all, the sound
    // the moment the finger landed, not the moment this code got to run
    const now = performance.now(), when = e.timeStamp > now - 150 && e.timeStamp <= now ? e.timeStamp : now;
    el.classList.add('hit');
    setTimeout(() => el.classList.remove('hit'), 70);
    const r = S.run, st = S.st;
    if (!r || !st || st.phase !== 'play') return;
    const n = `${S.load}${S.n++}`;
    r.taps.push([n, el.dataset.key, when]);
    const at = songTime(when);
    if (at !== null) send({ t: 'tap', run: r.id, n, k: el.dataset.key, at });
  });
  for (const t of ['touchstart', 'contextmenu']) $('pads').addEventListener(t, (e) => e.preventDefault(), { passive: false });

  // this phone's clock -> ms from the song's first beat
  function songTime(when) {
    const off = S.clock.offset;
    return off === null ? null : Math.round((when + off - S.run.t0) * 100) / 100;
  }
  function handIn(run) {
    const r = S.run;
    if (!r || r.id !== run) return;
    send({ t: 'taps', run, list: S.clock.offset === null ? [] : r.taps.map(([n, k, when]) => [n, k, songTime(when)]) });
  }

  // ---- afterwards --------------------------------------------------------------------------------------------
  const STAR = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.600 7.100.8-5.300 4.800 1.500 7L12 17.700 5.700 21.200l1.500-7L1.900 9.400 9 8.600z" fill="${on ? '#ffbe4d' : 'none'}" stroke="#ffbe4d" stroke-width="1.400" stroke-linejoin="round"/></svg>`;
  function drawAfter(st) {
    const listening = st.phase === 'replay', q = st.me;
    $('a-title').textContent = st.title;
    const score = q ? q.score : st.band;
    for (const id of ['a-score', 'a-stars', 'a-counts']) (id === 'a-score' ? $(id).parentNode : $(id)).classList.toggle('hidden', score === undefined);
    if (score !== undefined) {
      $('a-score').textContent = score;
      $('a-stars').innerHTML = Array.from({ length: 5 }, (_, i) => STAR(i < GB.stars(score))).join('');
      $('a-counts').innerHTML = q ? [['Perfect', q.counts.perfect], ['Great', q.counts.great], ['OK', q.counts.ok], ['Missed', q.counts.miss], ['Best streak', q.streak]].map(([a, b]) => `<li>${a} <b>${b}</b></li>`).join('') : '';
    }
    $('save').classList.toggle('hidden', !S.tape || !S.tape.taps.length);
    $('a-host').classList.toggle('hidden', !st.host);
    $('again').classList.toggle('hidden', listening);
    $('lobby').classList.toggle('hidden', listening);
    $('listen').textContent = listening ? 'Stop' : 'Listen to it';
    $('a-wait').classList.toggle('hidden', st.host);
    $('a-wait').textContent = `Waiting for ${st.hostName || 'the host'}.`;
  }

  let saved = null;
  $('save').addEventListener('click', () => {
    const t = S.tape;
    if (!t) return;
    if (!saved || saved.tape !== t) {
      if (saved) URL.revokeObjectURL(saved.url);
      saved = { tape: t, url: URL.createObjectURL(SOUND.wav(SOUND.mix(t.taps), 44100)) };
    }
    const a = document.createElement('a');
    a.href = saved.url;
    a.download = `${t.title} by Garbage Band.wav`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  // ---- buttons --------------------------------------------------------------------------------------------------
  // phones only let a page make sound after a touch has ended
  for (const t of ['touchend', 'pointerup', 'click']) document.addEventListener(t, () => SOUND.wake(), { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { S.clock.reset(); for (let i = 0; i < 8; i++) setTimeout(ping, i * 80); } });

  $('songs').addEventListener('click', (e) => { const b = e.target.closest('[data-song]'); if (b) send({ t: 'opt', song: b.dataset.song }); });
  $('parts').addEventListener('click', (e) => { const b = e.target.closest('[data-part]'); if (b) send({ t: 'opt', part: b.dataset.part }); });
  $('slower').addEventListener('click', () => send({ t: 'opt', bpm: S.st.opt.bpm - 4 }));
  $('faster').addEventListener('click', () => send({ t: 'opt', bpm: S.st.opt.bpm + 4 }));
  $('bpm').addEventListener('click', () => send({ t: 'opt', bpm: 0 }));
  $('fewer').addEventListener('click', () => send({ t: 'opt', verses: Math.max(1, S.st.opt.verses - 1) }));
  $('more').addEventListener('click', () => send({ t: 'opt', verses: S.st.opt.verses + 1 }));
  $('verses').addEventListener('click', () => send({ t: 'opt', verses: 0 }));
  $('metro').addEventListener('click', () => send({ t: 'opt', metro: !S.st.opt.metro }));
  $('real').addEventListener('click', () => send({ t: 'opt', real: !S.st.opt.real }));
  $('lower').addEventListener('click', () => send({ t: 'opt', key: -1 }));
  $('higher').addEventListener('click', () => send({ t: 'opt', key: 1 }));
  $('key-home').addEventListener('click', () => send({ t: 'opt', key: 0 }));
  $('start').addEventListener('click', () => send({ t: 'start' }));
  $('again').addEventListener('click', () => send({ t: 'again' }));
  $('lobby').addEventListener('click', () => send({ t: 'lobby' }));
  $('listen').addEventListener('click', () => send({ t: S.st.phase === 'replay' ? 'stop' : 'listen' }));
  $('info').addEventListener('click', () => $('sheet').classList.remove('hidden'));
  $('sheet-close').addEventListener('click', () => $('sheet').classList.add('hidden'));
  $('note-retry').addEventListener('click', () => { S.rejected = false; $('note-msg').classList.add('hidden'); connect(); });

  const naming = (on) => { $('me').classList.toggle('hidden', on); $('rename-form').classList.toggle('hidden', !on); };
  $('me').addEventListener('click', () => { $('rename').value = S.st.name; naming(true); $('rename').focus(); });
  $('rename-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('rename').value.trim().slice(0, 16);
    if (n) { PHONE.setName(n); send({ t: 'name', name: n }); }
    $('rename').blur();
    naming(false);
  });
  $('join-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('name').value.trim().slice(0, 16);
    if (!n) return;
    PHONE.setName(n);
    S.joined = true;
    $('name').blur();
    connect();
  });

  // a name from any game in the pack: join straight away
  $('name').value = PHONE.name();
  if (PHONE.name()) { S.joined = true; connect(); }
})();
