// Garbage Band — the TV. Runs the lobby (song, parts, tempo, who has which bell),
// the clock everyone plays to, the picture, the scores and the recording.
// It makes no music while you play: every bell rings on the phone that tapped it.
// A tap arrives with the time the phone measured, already on this page's clock, so
// Wi-Fi delay never counts against anyone, and it's recorded exactly as it was.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const COLORS = ['#ff5148', '#4a93ff', '#3fcf6a', '#ffd12e', '#b06cff', '#ff8a24', '#2ed3cb', '#ff7fc0', '#a8e03a', '#c98a55', '#93b4ff', '#efe6f5'];
  const ME = 'garbageband', TAPES = 'gb-tapes', PREFS = 'gb-prefs';
  const SOUND = window.GBSound;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };

  const S = {
    ws: null, urls: [],
    players: [],      // { id, name, num, online, seen, color, bells: [keys] }
    phase: 'lobby',   // lobby, ready (real chimes: everyone finds their lane), play, wait (phones hand in their taps), over, replay
    opt: { song: GB_SONGS[0].id, parts: ['melody'], bpm: GB_SONGS[0].bpm, verses: GB_SONGS[0].verses, metro: true, real: !PACK.solo, shift: null, seen: 2 },
    bells: [],        // the chosen parts' bells
    run: null,        // the song being played (see begin)
    result: null, tape: null, kept: false,
    timer: 0,
  };
  // songs added from a phone (js/own.js), kept on this screen only
  const OWN_SONGS = 'gb-songs', OWN = window.GB_OWN;
  const own = store.get(OWN_SONGS, []).map((s) => { const ok = s && OWN.check(s); return ok && OWN.dress(ok, String(s.id)); }).filter(Boolean);
  GB_SONGS.push(...own.map((s) => GB_SONGS.withVerses(s, 1)));
  const adders = new Set(); // phones on the page that adds a song: they aren't players
  const MAX_VERSES = 8;
  const home = () => GB_SONGS.find((s) => s.id === S.opt.song); // the song as it comes
  let made = null;
  (function remember() {
    const o = store.get(PREFS, null);
    if (!o || !GB_SONGS.some((s) => s.id === o.song)) return;
    S.opt.song = o.song;
    S.opt.parts = song().parts.map((p) => p.id).filter((id) => (o.parts || []).includes(id));
    if (!S.opt.parts.length) S.opt.parts = ['melody'];
    S.opt.bpm = clampBpm(o.bpm) || song().bpm;
    S.opt.verses = clampVerses(o.verses) || home().verses;
    S.opt.metro = o.metro !== false;
    // (seen: screens from before the chimes had numbers start with Real chimes on)
    S.opt.real = o.seen === 2 ? o.real === true : !PACK.solo;
  })();

  function song() { // with the number of verses picked
    const s = home(), n = S.opt.verses;
    if (!made || made.id !== s.id || made.verses !== n) made = GB_SONGS.withVerses(s, n);
    return made;
  }
  function clampVerses(n) { n = Math.round(+n); return n ? Math.max(1, Math.min(MAX_VERSES, n)) : 0; }
  function clampBpm(n) { n = Math.round(+n); return n ? Math.max(GB.BPM[0], Math.min(GB.BPM[1], n)) : 0; }
  // Real chimes: the family plays its own chimes along with the picture. Phones stay
  // silent and nothing is scored or recorded. Every note lands on a chime they have
  // (GB.CHIMES); opt.shift is a key picked by hand, or null to let the song choose.
  const shift = () => (!S.opt.real ? 0 : S.opt.shift === null ? GB.chimeKey(song(), S.opt.parts) : S.opt.shift);
  const chimes = () => (S.opt.real ? GB.CHIMES : null);
  const keyName = () => GB.NAMES[(((shift() + (home().home || 0)) % 12) + 12) % 12]; // songs are written in C unless they say so
  // Every chime has its own color, the same in every song: letters next to each other
  // look nothing alike, low ones are darker and high ones paler.
  const LETTER = ['#ff4a42', '#f3ecf8', '#ffd21f', '#ff74bd', '#3f8cff', '#37cc62', '#c4854f', '#a95cff', '#b4ee3c', '#ff8b1f', '#8ea6ff', '#22d3cc'];
  function chimeColor(midi) {
    const c = parseInt(LETTER[midi % 12].slice(1), 16), oct = Math.floor(midi / 12) - 1;
    const [to, k] = oct <= 4 ? [0, 0.28] : oct === 5 ? [0, 0] : [255, 0.5];
    return '#' + [16, 8, 0].map((s) => Math.round(((c >> s) & 255) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const host = () => S.players.find((p) => p.online) || null;
  const label = (b) => b.name + (b.oct === null ? '' : b.oct);

  // ---- connection to the local server ----------------------------------------------------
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
    const got = performance.now();
    if (typeof data === 'string') {
      let m;
      try { m = JSON.parse(data); } catch (e) { return; }
      if (m.t === 'hello') { S.urls = m.urls || []; $('join-warn').classList.add('hidden'); drawJoin(); }
      else if (m.t === 'join') join(m);
      else if (m.t === 'leave') leave(m.pad);
      return;
    }
    const u8 = new Uint8Array(data);
    const p = S.players.find((q) => q.num === u8[0]);
    if (!p && !adders.has(u8[0])) return;
    let m;
    try { m = JSON.parse(dec.decode(u8.subarray(1))); } catch (e) { return; }
    if (!p) { if (m.t === 'song') send({ num: u8[0] }, addSong(m.song)); return; }
    p.seen = got;
    if (!p.online) { p.online = true; render(); broadcast(); }
    fromPhone(p, m, got);
  }

  const cleanName = (n, fallback) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 16) || fallback;

  function join(m) {
    const elsewhere = PACK.wrongGame(m, ME);
    if (elsewhere) { send({ num: m.pad }, elsewhere); return; }
    if (String(m.id).startsWith('add-')) { adders.add(m.pad); send({ num: m.pad }, { t: 'ready' }); return; }
    let p = m.id && S.players.find((q) => q.id === m.id);
    if (p) Object.assign(p, { num: m.pad, online: true, seen: performance.now() });
    else {
      if (S.players.length >= GB.MAX_PLAYERS) { send({ num: m.pad }, { t: 'reject', why: 'full' }); return; }
      const used = new Set(S.players.map((q) => q.color));
      p = { id: m.id || 'pad' + m.pad, name: cleanName(m.name, 'Player ' + (S.players.length + 1)), num: m.pad, online: true, seen: performance.now(), color: COLORS.find((c) => !used.has(c)), bells: [] };
      const k = GB.nextBell(S.bells, S.players);
      S.players.push(p);
      if (k) p.bells = [k];
    }
    render();
    broadcast();
    if (S.phase === 'over' && S.tape) sendTape(p);
  }

  function leave(num) {
    adders.delete(num);
    const p = S.players.find((q) => q.num === num);
    if (!p) return;
    p.online = false;
    p.num = 0;
    // a phone that drops in the lobby gets a few seconds to come back
    setTimeout(() => { if (!p.online && S.phase === 'lobby') drop(p); }, 8000);
    render();
    broadcast();
  }

  function drop(p) {
    const i = S.players.indexOf(p);
    if (i < 0) return;
    S.players.splice(i, 1);
    render();
    broadcast();
  }

  function removePlayer(id) {
    const p = S.players.find((q) => q.id === id);
    if (!p || S.phase !== 'lobby') return;
    send(p, { t: 'reject', why: 'removed' });
    drop(p);
  }

  function fromPhone(p, m, got) {
    switch (m.t) {
      case 'hb': return;
      case 'ping': send(p, { t: 'pong', c: m.c, s: got }); return;
      case 'tap': tap(p, m); return;
      case 'taps': handIn(p, m); return;
      case 'name': p.name = cleanName(m.name, p.name); render(); broadcast(); return;
      case 'take':
        if (S.phase === 'lobby' && GB.takeBell(S.bells, p, m.k, m.swap)) { render(); broadcast(); } else sendTo(p);
        return;
      case 'drop':
        if (S.phase === 'lobby' && GB.dropBell(p, m.k)) { render(); broadcast(); } else sendTo(p);
        return;
    }
    if (p !== host()) return;
    if (m.t === 'opt') setOpt(m);
    else if (m.t === 'start') start();
    else if (m.t === 'again' && S.phase === 'over') again();
    else if (m.t === 'lobby' && (S.phase === 'over' || S.phase === 'replay')) toLobby();
    else if (m.t === 'listen' && S.phase === 'over') replay(S.tape, 'over');
    else if (m.t === 'stop' && S.phase === 'replay') stopReplay();
  }

  // ---- songs people add ------------------------------------------------------------------
  function addSong(raw) {
    if (S.phase !== 'lobby') return { t: 'no', why: 'busy' };
    const ok = OWN.check(raw || {});
    if (!ok) return { t: 'no', why: 'bad' };
    // the same name again replaces the old one
    const old = own.find((s) => s.title.toLowerCase() === ok.title.toLowerCase());
    if (!old && own.length >= OWN.MAX) return { t: 'no', why: 'full' };
    const s = OWN.dress(ok, old ? old.id : 'own-' + Math.random().toString(36).slice(2, 9));
    const list = old ? own.map((q) => (q === old ? s : q)) : own.concat(s);
    if (!store.set(OWN_SONGS, list)) return { t: 'no', why: 'full' };
    ownSongs(list);
    if (S.opt.song === s.id) setOpt({ song: GB_SONGS[0].id }); // so its bells are worked out afresh
    setOpt({ song: s.id });
    $('add-box').classList.add('hidden');
    PACK.toast(`${s.title} is in`);
    return { t: 'added' };
  }
  function ownSongs(list) {
    own.splice(0, own.length, ...list);
    const rest = GB_SONGS.filter((s) => !s.own);
    GB_SONGS.splice(0, GB_SONGS.length, ...rest, ...own.map((s) => GB_SONGS.withVerses(s, 1)));
    made = null;
    built = '';
  }
  function dropSong(id) {
    if (S.opt.song === id) setOpt({ song: GB_SONGS[0].id });
    const list = own.filter((s) => s.id !== id);
    store.set(OWN_SONGS, list);
    ownSongs(list);
    render();
    broadcast();
  }
  function drawOwn() {
    $('own-list').innerHTML = own.map((s) => `<li><b>${esc(s.title)}</b><button class="pack-remove" data-del="${esc(s.id)}" aria-label="Delete ${esc(s.title)}">✕</button></li>`).join('');
    const url = PACK.joinUrl(S.urls[0], ME).replace(/pad\/$/, 'add/');
    $('add-url').textContent = url.replace(/^http:\/\//, '') || '…';
    drawQr($('add-qr'), url);
  }

  // ---- the lobby's options, from the TV or the host's phone -------------------------------
  function setOpt(m) {
    if (S.phase !== 'lobby') return;
    const o = S.opt, was = shift();
    if (m.song && m.song !== o.song && GB_SONGS.some((s) => s.id === m.song)) {
      o.song = m.song;
      o.bpm = song().bpm;
      o.verses = home().verses;
      o.shift = null;
      // the same parts as before, where this song has them
      o.parts = song().parts.map((p) => p.id).filter((id) => o.parts.includes(id));
      if (!o.parts.length) o.parts = [song().parts[0].id];
    }
    if (m.part) {
      const on = !o.parts.includes(m.part);
      const next = song().parts.map((p) => p.id).filter((id) => (id === m.part ? on : o.parts.includes(id)));
      if (next.length) o.parts = next;
    }
    if (m.bpm !== undefined) o.bpm = clampBpm(m.bpm) || song().bpm;
    if (m.verses !== undefined) o.verses = clampVerses(m.verses) || home().verses;
    if (typeof m.metro === 'boolean') o.metro = m.metro;
    if (typeof m.real === 'boolean') o.real = m.real;
    if (m.key === 0) o.shift = null;
    else if (m.key) o.shift = Math.max(-12, Math.min(14, shift() + Math.sign(m.key)));
    // a new key moves everyone's bells along with the song
    const by = shift() - was;
    if (by) for (const p of S.players) p.bells = p.bells.map((k) => k[0] + (+k.slice(1) + by));
    store.set(PREFS, o);
    refreshBells();
    render();
    broadcast();
  }
  function refreshBells() {
    S.bells = GB.bells(song(), S.opt.parts, S.opt.bpm, shift(), chimes());
    // the family's chimes go by number, not by letter
    if (S.opt.real) for (const b of S.bells) Object.assign(b, { name: String(GB.chimeNumber(b.midi)), oct: null });
    GB.reassign(S.bells, S.players);
  }

  // ---- playing -------------------------------------------------------------------------------
  const road = new Highway($('road'));
  // Real chimes with a lot of them get a second road under the first, so lanes stay wide:
  // the higher chimes on top, the lower ones below.
  const road2 = new Highway($('road2')), ROW = 10;
  let cut = Infinity; // with two roads, the first lane on the top one
  function layRoads(lanes, look) {
    const two = look.big && lanes.length > ROW;
    cut = two ? Math.ceil(lanes.length / 2) : Infinity;
    $('stage').classList.toggle('two', !!two);
    road.setup(two ? lanes.slice(cut) : lanes, Object.assign({ rows: two ? 2 : 1 }, look));
    if (two) road2.setup(lanes.slice(0, cut), Object.assign({ rows: 2 }, look, { title: '' }));
  }
  function drawRoads(now) { road.draw(now); if (cut < Infinity) road2.draw(now); }

  // the lanes: one for each player's each bell, side by side, low to high
  function makeLanes(sng, parts, bpm, holders) {
    const ms = 60000 / bpm, all = GB.strikes(sng, parts), bells = GB.bells(sng, parts, bpm);
    const lanes = [];
    holders.forEach((h) => h.bells.forEach((key, i) => {
      const b = bells.find((q) => q.key === key);
      if (b) lanes.push({ who: h.id, name: h.name, color: h.color, key, bell: label(b), shade: i, notes: all.filter((n) => n.key === key).map((n) => n.beat * ms) });
    }));
    return lanes;
  }

  function start() {
    if (S.phase === 'ready') { begin(S.players.filter((p) => p.online), true); return; }
    if (S.phase !== 'lobby' && S.phase !== 'over') return;
    const here = S.players.filter((p) => p.online);
    if (!here.length && !S.opt.real) return;
    GB.reassign(S.bells, S.players);
    begin(here);
  }

  // Real chimes stop first at a preview of the lanes, for as long as it takes;
  // `go` is the press that starts the song.
  function begin(here, go) {
    const s = song(), beat = 60000 / S.opt.bpm;
    const lanes = !S.opt.real ? makeLanes(s, S.opt.parts, S.opt.bpm, here) : S.bells.map((b) => ({
      who: b.key, key: b.key, name: label(b), bell: label(b), sub: here.filter((p) => p.bells.includes(b.key)).map((p) => p.name).join(', '), color: chimeColor(b.midi), shade: 0, next: 0,
      notes: GB.strikes(s, S.opt.parts, shift(), chimes()).filter((n) => n.key === b.key).map((n) => n.beat * beat),
    }));
    const last = Math.max(...GB.strikes(s, S.opt.parts).map((n) => n.beat)) * beat;
    // a bar to count everyone in (two when it's quick), after a moment to look up
    const bars = s.meter * beat < 1700 ? 2 : 1, count = s.meter * bars;
    // (with real chimes, whoever pressed it needs time to pick theirs up)
    const lead = Math.max(count * beat + 900, Highway.LEAD + (S.opt.real ? 3500 : 400));
    const first = Math.min(...lanes.map((l) => l.notes[0]));
    const look = { title: s.title, length: last, beat, meter: s.meter, count, big: S.opt.real, signs: S.opt.real ? first - Highway.LEAD : null };
    if (S.opt.real && !go) {
      S.phase = 'ready';
      SOUND.wake();
      render();
      layRoads(lanes, look);
      broadcast();
      $('go').focus();
      return;
    }
    S.run = {
      id: Math.random().toString(36).slice(2, 9), t0: performance.now() + lead, beat, meter: s.meter, count,
      first, end: last + Math.max(1800, beat * 2), lanes, real: S.opt.real, metro: S.opt.metro, bpm: S.opt.bpm, title: s.title, song: s.id, verses: s.verses, parts: S.opt.parts.slice(),
      taps: new Map(),         // player id -> Map(tap id -> [bell, ms])
      errs: [], lag: 0, done: new Set(), band: 0, streaks: {}, tick: -count,
    };
    S.phase = 'play';
    S.result = S.tape = null;
    layRoads(lanes, look);
    SOUND.wake();
    render();
    broadcast();
    if (S.opt.real) $('pause').focus();
    if (S.opt.metro) setTimeout(() => { if (S.phase === 'play' && SOUND.ctx && SOUND.ctx.state !== 'running') PACK.toast('Click once to hear the metronome', 5000); }, 500);
  }

  // Pausing a song on real chimes. It comes back in on the next beat, after counting
  // everyone in again; what has already landed doesn't land twice. (Not in the phone
  // game: its recording is one unbroken take.)
  function pause() {
    const r = S.run;
    if (S.phase !== 'play' || !r.real || r.paused !== undefined) return;
    r.paused = performance.now() - r.t0;
    render();
    $('resume').focus();
  }
  function resume() {
    const r = S.run;
    if (S.phase !== 'play' || r.paused === undefined) return;
    const from = Math.max(0, Math.ceil(r.paused / r.beat));
    r.tick = from - r.count;
    r.t0 = performance.now() - r.tick * r.beat + 900;
    road.o.from = from;
    if (cut < Infinity) road2.o.from = from;
    delete r.paused;
    SOUND.wake();
    render();
    $('pause').focus();
  }

  const SHOUTS = [5, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200];

  // A tap: { run, n: tap id, k: bell, at: ms from the first beat }
  function tap(p, m) {
    const r = S.run;
    if (!r || r.real || m.run !== r.id || S.phase !== 'play' || !keepTap(r, p, m.n, m.k, m.at)) return;
    const i = r.lanes.findIndex((l) => l.who === p.id && l.key === m.k);
    const lane = r.lanes[i], view = road.lanes[i], now = performance.now() - r.t0;
    // what everyone's timing says about how late this screen runs (see GB.screenLag)
    const near = GB.nearest(lane.notes, [m.at], 220);
    if (near.length) { r.errs.push(near[0]); if (r.errs.length > 40) r.errs.shift(); r.lag = GB.screenLag(r.errs); }
    let best = -1, err = 0;
    lane.notes.forEach((t, k) => {
      const e = m.at - r.lag - t;
      if (Math.abs(e) <= GB.REACH && !view.state.has(k) && (best < 0 || Math.abs(e) < Math.abs(err))) { best = k; err = e; }
    });
    if (best >= 0) {
      road.mark(i, best, 'hit');
      road.strike(i, now, GB.rate(err).id, err);
      const n = r.streaks[p.id] = (r.streaks[p.id] || 0) + 1;
      road.streak(p.id, n, now, SHOUTS.includes(n));
      r.band++;
      if (r.band >= 25 && r.band % 25 === 0) road.shout(`${r.band} in a row, band!`, now);
    } else {
      road.strike(i, now, null, 0);
      // bells rung before the song starts don't break anything
      if (m.at > lane.notes[0] - 400) slip(p.id, now);
    }
    road.bandStreak = r.band;
  }

  function slip(id, now) {
    const r = S.run;
    r.streaks[id] = 0;
    r.band = 0;
    road.streak(id, 0, now, false);
    road.bandStreak = 0;
  }

  // Into the recording, exactly when it was tapped. False if we have it already.
  function keepTap(r, p, n, k, at) {
    if (typeof at !== 'number' || !isFinite(at) || at < r.first - 600 || at > r.end + 500) return false;
    if (!r.lanes.some((l) => l.who === p.id && l.key === k)) return false;
    if (!r.taps.has(p.id)) r.taps.set(p.id, new Map());
    const mine = r.taps.get(p.id), fresh = !mine.has(n);
    if (mine.size < 4000 || !fresh) mine.set(String(n), [k, at]);
    return fresh;
  }

  // At the end each phone hands in its own list of taps, timed with everything it has
  // learned about our clock. Taps lost to bad Wi-Fi turn up here too.
  function handIn(p, m) {
    const r = S.run;
    if (!r || m.run !== r.id || !Array.isArray(m.list) || (S.phase !== 'play' && S.phase !== 'wait')) return;
    for (const t of m.list) if (Array.isArray(t)) keepTap(r, p, t[0], t[1], t[2]);
    if (S.phase !== 'wait') return;
    r.done.add(p.id);
    if (S.players.every((q) => !q.online || r.done.has(q.id) || !r.lanes.some((l) => l.who === q.id))) finish();
  }

  function songOver() {
    S.phase = 'wait';
    for (const p of S.players) send(p, { t: 'finish', run: S.run.id });
    S.timer = setTimeout(finish, 1800);
  }

  function finish() {
    if (S.phase !== 'wait') return;
    clearTimeout(S.timer);
    const r = S.run;
    const taps = [];
    const lanes = r.lanes.map((l, i) => {
      const mine = [...(r.taps.get(l.who) || new Map()).values()].filter((t) => t[0] === l.key).map((t) => t[1]).sort((a, b) => a - b);
      for (const ms of mine) taps.push([i, ms]);
      return { who: l.who, notes: l.notes, taps: mine };
    });
    taps.sort((a, b) => a[1] - b[1]);
    S.result = GB.results(lanes);
    S.kept = false;
    // the recording: who had which bell, and every tap to a tenth of a millisecond
    S.tape = {
      id: r.id, at: Date.now(), song: r.song, title: r.title, bpm: r.bpm, verses: r.verses, parts: r.parts, score: S.result.band.score,
      band: S.players.filter((p) => r.lanes.some((l) => l.who === p.id)).map((p) => ({ id: p.id, name: p.name, color: p.color, bells: r.lanes.filter((l) => l.who === p.id).map((l) => l.key) })),
      taps: taps.map(([i, ms]) => [i, Math.round(ms * 10) / 10]),
    };
    S.run = null;
    S.phase = 'over';
    render();
    broadcast();
    for (const p of S.players) sendTape(p);
    $('listen').focus();
  }

  // so a phone can keep the recording too: [bell, ms] for every tap
  function sendTape(p) {
    const keys = S.tape.band.flatMap((b) => b.bells);
    send(p, { t: 'tape', title: S.tape.title, taps: S.tape.taps.map(([i, ms]) => [keys[i], ms]) });
  }

  function again() { S.phase = 'over'; start(); }

  function toLobby() {
    clearTimeout(S.timer);
    hush();
    S.phase = 'lobby';
    S.run = S.result = S.tape = null;
    S.players = S.players.filter((p) => p.online);
    GB.reassign(S.bells, S.players);
    render();
    broadcast();
    $('start').focus();
  }

  // ---- listening back: the same road, the real taps, out of the TV -----------------------------
  let playing = [];
  function hush() { for (const n of playing) { try { n.src.stop(); } catch (e) { /* done */ } } playing = []; }

  function replay(tape, from) {
    if (!tape || !tape.taps.length) { PACK.toast('Nobody rang a bell that time.'); return; }
    let sng = GB_SONGS.find((s) => s.id === tape.song);
    if (!sng) { PACK.toast('That song isn’t here any more.'); return; }
    if (tape.verses) sng = GB_SONGS.withVerses(sng, tape.verses); // (older recordings have the usual number)
    const lanes = makeLanes(sng, tape.parts, tape.bpm, tape.band), beat = 60000 / tape.bpm;
    SOUND.wake();
    SOUND.prepare([...new Set(lanes.map((l) => l.key))]);
    const last = Math.max(...GB.strikes(sng, tape.parts).map((n) => n.beat)) * beat;
    layRoads(lanes, { title: sng.title, length: last, beat, meter: sng.meter, count: 0 });
    S.run = { t0: performance.now() + 1600, beat, meter: sng.meter, count: 0, lanes, tape, next: 0, shown: 0, from, end: Math.max(last, tape.taps[tape.taps.length - 1][1]) + 2600 };
    S.phase = 'replay';
    render();
    broadcast();
  }
  function stopReplay() {
    hush();
    const from = S.run ? S.run.from : 'over';
    S.run = null;
    S.phase = from;
    render();
    broadcast();
    (from === 'over' ? $('listen') : $('start')).focus();
  }

  // ms on the song's clock -> a time on the sound card's
  const audioAt = (ms) => { const c = SOUND.ctx; return Math.max(c.currentTime, c.currentTime + (S.run.t0 + ms - performance.now()) / 1000 - (c.outputLatency || 0)); };

  // the sound side runs on a timer of its own, a little ahead of the picture
  setInterval(() => {
    const r = S.run, c = SOUND.ctx;
    if (!r || r.paused !== undefined) return;
    const now = performance.now() - r.t0;
    if (S.phase === 'play') {
      while (r.tick * r.beat < now + 200) {
        const ms = r.tick * r.beat;
        if (r.metro && c && c.state === 'running' && ms > now - 30 && ms < r.end - 1200) SOUND.tock(audioAt(ms), ((r.tick % r.meter) + r.meter) % r.meter === 0);
        r.tick++;
      }
      if (!r.real) misses(r, now);
      if (now > r.end) { if (r.real) toLobby(); else songOver(); }
    } else if (S.phase === 'replay') {
      const taps = r.tape.taps;
      while (r.next < taps.length && taps[r.next][1] < now + 200) {
        const [i, ms] = taps[r.next++];
        if (c && c.state === 'running' && ms > now - 60) { playing.push(SOUND.ring(r.lanes[i].key, audioAt(ms), 0.45)); if (playing.length > 60) playing.shift(); }
      }
      if (now > r.end) stopReplay();
    }
  }, 40);

  // tiles nobody tapped in time (with a moment's grace for taps still on their way)
  function misses(r, now) {
    r.lanes.forEach((l, i) => {
      const st = road.lanes[i].state;
      for (let k = l.seen || 0; k < l.notes.length && l.notes[k] < now - GB.REACH - Math.max(0, r.lag) - 120; k++) {
        l.seen = k + 1;
        if (!st.has(k)) { road.miss(i, k); slip(l.who, now); }
      }
    });
  }

  (function frame() {
    requestAnimationFrame(frame);
    const r = S.run;
    if (S.phase === 'ready') drawRoads(performance.now() - 1e8); // long before the first beat
    if (!r || (S.phase !== 'play' && S.phase !== 'replay' && S.phase !== 'wait')) return;
    const now = r.paused !== undefined ? r.paused : performance.now() - r.t0;
    if (S.phase === 'replay') {
      const taps = r.tape.taps;
      while (r.shown < taps.length && taps[r.shown][1] <= now) {
        const [i, ms] = taps[r.shown++], st = road.lanes[i].state;
        const k = r.lanes[i].notes.findIndex((t, j) => !st.has(j) && Math.abs(ms - t) <= 200);
        if (k >= 0) road.mark(i, k, 'hit');
        road.strike(i, now, null, 0);
      }
    }
    if (r.real) r.lanes.forEach((l, i) => { while (l.next < l.notes.length && l.notes[l.next] <= now) (cut === Infinity ? road.land(i, l.next++, now) : i < cut ? road2.land(i, l.next++, now) : road.land(i - cut, l.next++, now)); });
    drawRoads(now);
  })();

  // ---- what phones see ---------------------------------------------------------------------------
  function stateFor(p) {
    const h = host(), r = S.run, s = song();
    const st = {
      t: 'state', phase: S.phase === 'ready' ? 'lobby' : S.phase, name: p.name, color: p.color, mine: p.bells, host: p === h, hostName: h ? h.name : '',
      title: s.title,
    };
    if (st.phase === 'lobby') {
      st.opt = S.opt;
      st.key = keyName();
      st.songs = GB_SONGS.map((q) => ({ id: q.id, title: q.title }));
      st.parts = s.parts.map((q) => ({ id: q.id, name: q.name }));
      st.bells = S.bells;
      st.players = S.players.map((q) => ({ name: q.name, color: q.color, bells: q.bells, online: q.online }));
    }
    if (S.phase === 'play') {
      st.run = { id: r.id, t0: r.t0, end: r.end };
      st.real = r.real;
      st.pads = r.real ? S.bells.filter((b) => p.bells.includes(b.key)).map((b, i) => ({ key: b.key, bell: label(b), color: chimeColor(b.midi) })) : r.lanes.filter((l) => l.who === p.id).map((l) => ({ key: l.key, bell: l.bell, shade: l.shade }));
    }
    if (S.phase === 'over' && S.result) {
      st.band = S.result.band.score;
      const q = S.result.players[p.id];
      if (q) st.me = { score: q.score, streak: q.streak, counts: q.counts, stars: GB.stars(q.score) };
    }
    return st;
  }
  const sendTo = (p) => send(p, stateFor(p));
  function broadcast() { for (const p of S.players) if (p.online) sendTo(p); }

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

  // ---- drawing the lobby and the results --------------------------------------------------------------
  function drawJoin() {
    const url = PACK.joinUrl(S.urls[0], ME);
    $('join-url').textContent = url.replace(/^http:\/\//, '') || '…';
    drawQr($('qr'), url);
  }
  function drawQr(cv, url) {
    const g = cv.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, cv.width, cv.height);
    if (!url) return;
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount(), cell = Math.floor(cv.width / (n + 4)), off = Math.floor((cv.width - cell * n) / 2);
    g.fillStyle = '#24172b';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(off + c * cell, off + r * cell, cell, cell);
  }

  let built = '';
  function render() {
    $('lobby').classList.toggle('hidden', S.phase !== 'lobby');
    $('stage').classList.toggle('hidden', !['ready', 'play', 'wait', 'replay'].includes(S.phase));
    $('ready').classList.toggle('hidden', S.phase !== 'ready');
    const live = S.phase === 'play' && S.run.real, held = live && S.run.paused !== undefined;
    $('pause').classList.toggle('hidden', !live || held);
    $('paused').classList.toggle('hidden', !held);
    $('after').classList.toggle('hidden', S.phase !== 'over');
    document.body.classList.toggle('on-stage', ['ready', 'play', 'wait', 'replay'].includes(S.phase));
    if (S.phase === 'over') drawAfter();
    if (S.phase !== 'lobby') return;
    const o = S.opt, s = song();
    if (built !== s.id) {
      built = s.id;
      const had = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.song : null;
      $('songs').innerHTML = GB_SONGS.map((q, i) => `<button class="flyer" role="radio" data-song="${q.id}" style="--tilt:${[-1.6, 1.2, -0.7][i % 3]}deg;--a:${q.look.a};--b:${q.look.b}"><span class="art"></span>${esc(q.title)}</button>`).join('');
      $('parts').innerHTML = s.parts.map((q) => `<button class="can" data-part="${q.id}"><i></i>${esc(q.name)}</button>`).join('');
      $('songs').classList.toggle('many', GB_SONGS.length > 4);
      $('songs').classList.toggle('lots', GB_SONGS.length > 10);
      $('songs').classList.toggle('packed', GB_SONGS.length > 15);
      $('songs').classList.toggle('stuffed', GB_SONGS.length > 24);
      $('songs').classList.toggle('crammed', GB_SONGS.length > 35);
      if (had) $('songs').querySelector(`[data-song="${had}"]`).focus();
    }
    for (const b of $('songs').children) b.setAttribute('aria-checked', String(b.dataset.song === o.song));
    for (const b of $('parts').children) b.setAttribute('aria-pressed', String(o.parts.includes(b.dataset.part)));
    $('bpm-n').textContent = o.bpm;
    $('verses-n').textContent = o.verses;
    $('verses-word').textContent = o.verses === 1 ? 'Verse' : 'Verses';
    $('metro').setAttribute('aria-pressed', String(o.metro));
    $('tapes').classList.toggle('hidden', !store.get(TAPES, []).length);

    const h = host();
    $('band').innerHTML = S.players.map((p) => `<li class="${p.online ? '' : 'off'}"><span class="dot" style="background:${p.color}"></span><span class="pack-seat-name">${esc(p.name)}</span>${p === h ? PACK.CROWN : ''}` +
      `<button class="pack-remove" data-id="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">✕</button></li>`).join('');
    $('band').classList.toggle('many', S.players.length > 8);
    $('start').disabled = !h && !o.real;
    $('lobby').classList.toggle('live', o.real); // real chimes: nobody joins, so no QR code or band list
    $('real').setAttribute('aria-pressed', String(o.real));
    $('key').classList.toggle('hidden', !o.real);
    $('key-n').textContent = keyName();

    $('get-out').classList.toggle('hidden', !o.real);
    $('get-out').textContent = `Get out these ${S.bells.length} chimes`;
    $('rack').classList.toggle('plain', o.real);
    $('bell-info').classList.toggle('hidden', o.real);
    $('rack').classList.toggle('many', S.bells.length > 14);
    $('rack').innerHTML = S.bells.map((b) => {
      const who = S.players.filter((p) => p.bells.includes(b.key));
      return `<div class="bell">${BELL.card(b, o.real ? [chimeColor(b.midi)] : who.map((p) => p.color), o.real)}<span class="who">${who.map((p) => esc(p.name)).join(', ')}</span></div>`;
    }).join('');
  }

  const STAR = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.600 7.100.8-5.300 4.800 1.500 7L12 17.700 5.700 21.200l1.500-7L1.900 9.400 9 8.600z" fill="${on ? '#ffb01f' : 'none'}" stroke="#24172b" stroke-width="1.600" stroke-linejoin="round"/></svg>`;
  const starRow = (score) => Array.from({ length: 5 }, (_, i) => STAR(i < GB.stars(score))).join('');

  function drawAfter() {
    const r = S.result;
    if (!r || !S.tape) return;
    $('r-song').textContent = S.tape.title;
    $('r-score').textContent = r.band.score;
    $('r-stars').innerHTML = starRow(r.band.score);
    const rows = S.tape.band.map((p) => Object.assign({ name: p.name, color: p.color }, r.players[p.id])).sort((a, b) => b.score - a.score);
    const streak = Math.max(...rows.map((q) => q.streak));
    const tight = Math.min(...rows.map((q) => (q.spread !== null && q.counts.miss <= q.notes / 2 ? q.spread : Infinity)));
    $('r-list').innerHTML = rows.map((q) => {
      const b = [];
      if (rows.length > 1 && q.streak === streak && streak >= 5) b.push(`<span class="badge">${streak} in a row</span>`);
      if (rows.length > 1 && q.spread === tight) b.push('<span class="badge" style="background:#d8342a">Best timing</span>');
      return `<li><span class="dot" style="background:${q.color}"></span><span>${esc(q.name)}</span><span>${b.join(' ')}</span><span class="stars">${starRow(q.score)}</span><span class="pct">${q.score}%</span></li>`;
    }).join('');
    $('keep').disabled = S.kept;
    $('keep').textContent = S.kept ? 'Saved' : 'Save recording';
  }

  // ---- saved recordings, kept on this screen ------------------------------------------------------------
  function keep() {
    if (!S.tape || S.kept) return;
    const list = store.get(TAPES, []);
    list.unshift(S.tape);
    if (!store.set(TAPES, list.slice(0, 40))) { PACK.toast('There’s no room left to save it.'); return; }
    S.kept = true;
    render();
  }
  function drawTapes() {
    const list = store.get(TAPES, []);
    $('tape-list').innerHTML = list.map((t) => `<li><button class="play" data-play="${esc(t.id)}">▶ <b>${esc(t.title)}</b> <small>${new Date(t.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}, ${esc(t.band.map((b) => b.name).join(', '))}</small></button><span>${t.score}%</span><button class="pack-remove" data-del="${esc(t.id)}" aria-label="Delete">✕</button></li>`).join('');
    if (!list.length) $('tape-box').classList.add('hidden');
  }
  $('add').addEventListener('click', () => { drawOwn(); $('add-box').classList.remove('hidden'); $('add-close').focus(); });
  $('add-close').addEventListener('click', () => { $('add-box').classList.add('hidden'); $('add').focus(); });
  $('own-list').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.sure) { dropSong(b.dataset.del); drawOwn(); }
    else { b.dataset.sure = '1'; b.textContent = 'Delete?'; b.style.width = 'auto'; b.style.padding = '0 10px'; }
  });
  $('tapes').addEventListener('click', () => { drawTapes(); $('tape-box').classList.remove('hidden'); $('tape-close').focus(); });
  $('tape-close').addEventListener('click', () => { $('tape-box').classList.add('hidden'); $('tapes').focus(); });
  $('tape-list').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const list = store.get(TAPES, []);
    if (b.dataset.play) { $('tape-box').classList.add('hidden'); replay(list.find((t) => t.id === b.dataset.play), 'lobby'); }
    else if (b.dataset.sure) { store.set(TAPES, list.filter((t) => t.id !== b.dataset.del)); drawTapes(); render(); }
    else { b.dataset.sure = '1'; b.textContent = 'Delete?'; b.style.width = 'auto'; b.style.padding = '0 10px'; }
  });

  // ---- buttons ---------------------------------------------------------------------------------------------
  $('songs').addEventListener('click', (e) => { const b = e.target.closest('[data-song]'); if (b) setOpt({ song: b.dataset.song }); });
  $('parts').addEventListener('click', (e) => { const b = e.target.closest('[data-part]'); if (b) setOpt({ part: b.dataset.part }); });
  $('slower').addEventListener('click', () => setOpt({ bpm: S.opt.bpm - 4 }));
  $('faster').addEventListener('click', () => setOpt({ bpm: S.opt.bpm + 4 }));
  $('bpm').addEventListener('click', () => setOpt({ bpm: 0 }));
  $('fewer').addEventListener('click', () => setOpt({ verses: Math.max(1, S.opt.verses - 1) }));
  $('more').addEventListener('click', () => setOpt({ verses: S.opt.verses + 1 }));
  $('verses').addEventListener('click', () => setOpt({ verses: 0 }));
  $('metro').addEventListener('click', () => setOpt({ metro: !S.opt.metro }));
  $('real').addEventListener('click', () => setOpt({ real: !S.opt.real }));
  $('lower').addEventListener('click', () => setOpt({ key: -1 }));
  $('higher').addEventListener('click', () => setOpt({ key: 1 }));
  $('key-home').addEventListener('click', () => setOpt({ key: 0 }));
  $('band').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) removePlayer(b.dataset.id); });
  $('go').addEventListener('click', start);
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', resume);
  $('quit').addEventListener('click', toLobby);
  $('start').addEventListener('click', start);
  $('listen').addEventListener('click', () => replay(S.tape, 'over'));
  $('keep').addEventListener('click', keep);
  $('bell-info').addEventListener('click', (e) => { e.stopPropagation(); $('tip').classList.toggle('hidden'); });
  $('tip').appendChild($('bell-rules').content.cloneNode(true));
  document.addEventListener('click', () => $('tip').classList.add('hidden'));
  for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => SOUND.wake());

  PACK.bar($('lobby'), { rules: $('rules') });
  PACK.endButtons($('end-buttons'), { again, lobby: toLobby });
  $('end-buttons').querySelector('[data-first]').removeAttribute('data-first');
  PACK.gameBack({
    where: () => (S.phase === 'play' || S.phase === 'wait' ? 'game' : S.phase === 'over' || S.phase === 'replay' || S.phase === 'ready' ? 'end' : $('tape-box').classList.contains('hidden') && $('add-box').classList.contains('hidden') ? 'lobby' : 'end'),
    end: () => {
      if (S.phase === 'replay') stopReplay();
      else if (S.phase === 'lobby') { $('tape-box').classList.add('hidden'); $('add-box').classList.add('hidden'); }
      else toLobby();
    },
  });

  refreshBells();
  render();
  connect();
  // the marker letters on the road need their font loaded first
  if (document.fonts) document.fonts.load("20px 'Permanent Marker'");
  window.GB_TV = S;
})();
