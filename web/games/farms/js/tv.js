// Game of Farms — the TV. It runs the game (js/rules.js), draws the board and the farms,
// and plays each turn out step by step: the die, the truck driving square by square,
// every harvest and every card. Phones only hear about a result once the TV has shown it.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { ICONS, MARKS, SEASON, money, kmoney, times, bundle } = BF_ART;
  const COLORS = ['#d8342a', '#2d63c8', '#e0a100', '#3f9a5a', '#8a4fd6', '#e5609b'];
  const CPU_NAMES = ['Clem', 'Dottie', 'Earl', 'Hattie', 'Otis', 'Mabel'];
  const MAX = 6, MIN = 2;
  const FAST = Math.max(1, +(new URLSearchParams(location.search).get('fast')) || 1);
  // how long each kind of moment stays on screen (ms)
  const D = {
    roll: 1300, step: 260, land: 420, newyear: 2600, harvest: 2900, card: 1900, cash: 700, sold: 1400, loan: 500,
    herd: 600, mod: 300, deal: 1500, skipnext: 500, skipped: 1900, turn: 500, buy: 2400, repay: 400, none: 700, square: 2300, trade: 4200,
  };
  const STEP = 230;           // a truck cruising one square, in 3D (pulling away or up takes twice that)
  const CPU_ANSWER = 2200;    // a CPU looks an offer over before it answers
  const CPU_THINK = 1100;     // a CPU's pause before each move
  const AWAY_GRACE = 12000;   // a farmer whose phone is gone for this long gets their turn played for them
  const enc = new TextEncoder(), dec = new TextDecoder();
  const SQ = BF.SQUARES;

  const S = {
    ws: null, urls: [],
    players: [],    // seats: { id, name, num, online, seen, color, cpu }
    watchers: [],   // phones that aren't a farmer: { id, name, num, online, seen }
    phase: 'lobby', // lobby | play | over
    goal: 'standard',
    g: null,        // the game (rules.js)
    view: null,     // what the TV has shown so far, per seat: { cash, loan, own, pos, year, hand, mods }
    queue: [],      // events still to play
    busy: false,
    timer: 0, botTimer: 0, offerTimer: 0,
    said: null,     // who turned the last offer down: { to: whose offer it was, name }
    stage: null,    // what's on the stage (for phones): { k, ... }
    awaySince: 0,
  };

  // ---- connection ------------------------------------------------------------------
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
  const humans = () => S.players.filter((p) => !p.cpu);
  const everyone = () => humans().concat(S.watchers);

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

  const cleanName = (n, fallback) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 16) || fallback;
  function freeColor() {
    const used = new Set(S.players.map((q) => q.color));
    return COLORS.find((c) => !used.has(c));
  }

  function join(m) {
    const elsewhere = PACK.wrongGame(m, 'farms');
    if (elsewhere) { send({ num: m.pad }, elsewhere); return; }
    // the same phone coming back (by its id): same farm, whatever happened meanwhile
    let p = m.id && everyone().find((q) => q.id === m.id);
    if (p) {
      p.num = m.pad; p.online = true; p.seen = performance.now();
    } else if (S.phase === 'lobby' && S.players.length < MAX) {
      p = { id: m.id || 'pad' + m.pad, name: cleanName(m.name, 'Farmer ' + (S.players.length + 1)), num: m.pad, online: true, seen: performance.now(), color: freeColor(), cpu: false };
      S.players.push(p);
    } else if (S.phase === 'lobby' && S.players.some((q) => q.cpu)) {
      // a full table: a new phone takes a CPU's seat
      const cpu = S.players.find((q) => q.cpu);
      p = Object.assign(cpu, { id: m.id || 'pad' + m.pad, name: cleanName(m.name, cpu.name), num: m.pad, online: true, seen: performance.now(), cpu: false });
    } else {
      p = { id: m.id || 'pad' + m.pad, name: cleanName(m.name, 'Guest'), num: m.pad, online: true, seen: performance.now() };
      S.watchers.push(p);
    }
    render();
    broadcast();
  }

  function leave(num) {
    const p = everyone().find((q) => q.num === num);
    if (!p) return;
    p.online = false;
    p.num = 0;
    if (S.phase === 'lobby' || S.watchers.includes(p)) {
      setTimeout(() => {
        if (p.online) return;
        if (S.watchers.includes(p)) S.watchers.splice(S.watchers.indexOf(p), 1);
        else if (S.phase === 'lobby' && S.players.includes(p)) S.players.splice(S.players.indexOf(p), 1);
        render();
        broadcast();
      }, 8000);
    }
    render();
    broadcast();
  }

  const leader = () => S.players.find((p) => !p.cpu && p.online) || null;
  const seatOf = (p) => S.players.indexOf(p);

  function fromPhone(p, m) {
    const seat = seatOf(p);
    switch (m.t) {
      case 'hb': return;
      case 'name':
        if (S.phase !== 'lobby' || seat < 0) return;
        p.name = cleanName(m.name, p.name);
        render(); broadcast();
        return;
      case 'start': if (p === leader()) start(); return;
      case 'again': if (p === leader() && S.phase === 'over') playAgain(); return;
      case 'lobby': if (p === leader() && S.phase === 'over') backToLobby(); return;
      case 'claim': {
        // "Are you one of these?": a phone takes over a farm whose phone is gone, or a CPU's
        if (S.phase === 'lobby' || seat >= 0) return;
        const q = S.players[m.seat];
        if (!q || (!q.cpu && q.online)) return;
        S.watchers.splice(S.watchers.indexOf(p), 1);
        Object.assign(q, { id: p.id, name: q.cpu ? p.name : q.name, num: p.num, online: true, seen: p.seen, cpu: false });
        if (S.g) { S.g.players[m.seat].cpu = false; S.g.players[m.seat].name = q.name; }
        PACK.toast(`${q.name} is back at the farm`);
        render(); broadcast(); drive();
        return;
      }
    }
    if (S.phase !== 'play' || seat < 0 || S.busy) return;
    act(seat, m);
  }

  // ---- the lobby ---------------------------------------------------------------------
  function addCpu() {
    if (S.phase !== 'lobby' || S.players.length >= MAX) return;
    const used = new Set(S.players.map((q) => q.name));
    const name = CPU_NAMES.find((n) => !used.has(n)) || 'CPU';
    S.players.push({ id: 'cpu-' + Math.random().toString(36).slice(2, 8), name, num: 0, online: true, seen: 0, color: freeColor(), cpu: true });
    render(); broadcast();
  }

  function removePlayer(id) {
    if (S.phase !== 'lobby') return;
    const p = S.players.find((q) => q.id === id);
    if (!p) return;
    if (!p.cpu) send(p, { t: 'reject', why: 'removed' });
    S.players.splice(S.players.indexOf(p), 1);
    render(); broadcast();
  }

  function setGoal(k) {
    if (!BF.TARGETS[k] || S.phase !== 'lobby') return;
    S.goal = k;
    render(); broadcast();
  }

  // ---- the game ---------------------------------------------------------------------
  function start() {
    if (S.phase !== 'lobby') return;
    const ready = S.players.filter((p) => p.cpu || p.online);
    if (ready.length < MIN || !S.players.some((p) => !p.cpu)) return;
    // phones that dropped in the lobby give up their seat
    S.players = ready;
    S.g = new BF.Game({ players: S.players.map((p) => ({ name: p.name, cpu: p.cpu })), target: BF.TARGETS[S.goal] });
    S.view = S.g.players.map(snap);
    S.phase = 'play';
    S.queue = [];
    S.busy = false;
    S.stage = { k: 'turn', seat: 0 };
    S.looking = false;
    S.said = null;
    lastBoard = '';
    MUSIC.sting('start');
    setup3d();
    render();
    broadcast();
    drive();
  }

  const snap = (p) => ({ cash: p.cash, loan: p.loan, own: Object.assign({}, p.own), pos: p.pos, year: p.year, hand: p.hand.slice(), mods: Object.assign({}, p.mods), skip: p.skip, ridges: p.ridges.slice() });

  function playAgain() { backToLobby(); start(); }

  function backToLobby() {
    clearTimeout(S.timer); clearTimeout(S.botTimer); clearTimeout(S.offerTimer);
    S.phase = 'lobby';
    S.g = null; S.view = null; S.queue = []; S.busy = false; S.stage = null;
    S.players = S.players.filter((p) => p.cpu || p.online);
    // watchers take any free seats
    while (S.players.length < MAX && S.watchers.some((w) => w.online)) {
      const w = S.watchers.find((q) => q.online);
      S.watchers.splice(S.watchers.indexOf(w), 1);
      S.players.push(Object.assign(w, { color: freeColor(), cpu: false }));
    }
    $('over').classList.add('hidden');
    render(); broadcast();
  }

  // a farmer (or the CPU, or the TV on a missing phone's behalf) does something
  // true if it did something
  function act(seat, m) {
    const g = S.g;
    if (!g || S.busy) return false;
    if (TRADES.includes(m.t)) return haggle(seat, m);
    if (g.turn !== seat) {
      // besides answering an offer, throwing a deal away is all you can do on someone else's turn
      const ev = m.t === 'pass' ? g.pass(seat, m.card) : null;
      if (ev) play(ev);
      return !!ev;
    }
    let ev = null;
    switch (m.t) {
      case 'roll':
        // a flick on the phone: how hard and which way, for the die's flight on the TV
        S.throw = { power: Math.max(0, Math.min(1, +m.power || 0.6)), angle: Math.max(-1, Math.min(1, +m.angle || 0)) };
        stopLooking();
        S.said = null;
        ev = g.roll(seat);
        break;
      case 'end': stopLooking(); ev = g.end(seat); break;
      case 'look':
        // Look Around: the phone steers the camera (only between moves on your own turn)
        if (!V3) return false;
        S.looking = !!m.on;
        V3.lookAround(S.looking);
        if (!S.looking) V3.followTruck(seat);
        $('look-tag').classList.toggle('hidden', !S.looking);
        broadcast();
        return true;
      case 'lk':
        if (V3 && S.looking) V3.lookMove(+m.dx || 0, +m.dy || 0, +m.z || 0);
        return true;
      case 'buy': ev = g.buy(seat, m.card); break;
      case 'pass': ev = g.pass(seat, m.card); break;
      case 'borrow': ev = g.borrow(seat, +m.n || 0); break;
      case 'repay': ev = g.repay(seat, +m.n || 0); break;
      case 'rent': ev = g.rent(seat, +m.ridge); break;
      case 'unrent': ev = g.unrent(seat, +m.ridge); break;
    }
    if (ev) play(ev);
    return !!ev;
  }

  // ---- trading: an offer stays up on the board until somebody answers it or it's taken back ------
  const TRADES = ['offer', 'counter', 'accept', 'decline', 'withdraw'];
  function haggle(seat, m) {
    const g = S.g;
    const ev = m.t === 'offer' ? (S.players[+m.to] && (S.players[+m.to].cpu || S.players[+m.to].online) ? g.propose(seat, +m.to, m.give, m.get) : null)
      : m.t === 'counter' ? g.counter(seat, m.id, m.give, m.get)
      : m.t === 'accept' ? g.accept(seat, m.id)
      : m.t === 'decline' ? g.decline(seat, m.id) : g.withdraw(seat, m.id);
    if (!ev) { sendTo(S.players[seat]); return false; }   // (their phone may be behind: show it how things stand)
    clearTimeout(S.offerTimer);
    S.said = null;
    if (ev[0].k === 'trade') { stopLooking(); play(ev); return true; }
    if (ev[0].k === 'offer') {
      stage({ k: 'offer', seat, offer: ev[0].offer });
      MUSIC.sting('deal');
      const id = g.offer.id, to = g.offer.to;
      if (S.players[to].cpu) S.offerTimer = setTimeout(() => cpuAnswer(id, to), CPU_ANSWER / FAST);
    } else {
      const { from } = ev[0].offer;
      if (m.t === 'decline') S.said = { to: from, name: S.players[seat].name };
      stampStage(m.t === 'decline' ? 'No deal' : 'Taken back');
      const shown = S.stage;
      setTimeout(() => {
        if (S.stage !== shown || S.busy || S.phase !== 'play') return;
        if (V3) $('stage').innerHTML = ''; else stage({ k: 'turn', seat: g.turn });
      }, 1600 / FAST);
    }
    broadcast();
    return true;
  }
  function cpuAnswer(id, seat) {
    const g = S.g;
    if (!g || S.phase !== 'play' || !g.offer || g.offer.id !== id || !S.players[seat].cpu) return;
    if (S.busy) { S.offerTimer = setTimeout(() => cpuAnswer(id, seat), 500 / FAST); return; }
    haggle(seat, BF_CPU.answer(g, seat));
  }

  // ---- playing events out on the screen -----------------------------------------------
  function play(ev) {
    S.queue.push(...ev);
    if (!S.busy) { S.busy = true; broadcast(); pump(); }
  }

  function pump() {
    clearTimeout(S.timer);
    const e = S.queue.shift();
    if (!e) {
      S.busy = false;
      // the screen has caught up with the game
      S.view = S.g.players.map(snap);
      renderFarms(); placeTokens(); sync3d();
      broadcast();
      if (S.g.phase === 'over') { finish(); return; }
      drive();
      return;
    }
    const ms = show(e);
    S.timer = setTimeout(pump, ms / FAST);
  }

  // show one event; returns how long to leave it up
  function show(e) {
    const ms = flat(e);
    if (!V3) return ms;
    const ms3 = three(e);
    return ms3 === null || ms3 === undefined ? ms : ms3;
  }

  function flat(e) {
    const v = S.view[e.seat];
    switch (e.k) {
      case 'roll':
        stage({ k: 'roll', seat: e.seat, dice: e.dice });
        MUSIC.sting('dice');
        return D.roll;
      case 'drive':
        return 0;
      case 'jump':
        v.pos = e.pos;
        placeTokens();
        MUSIC.sting('land');
        return D.land * 2;
      case 'step':
        v.pos = e.pos;
        placeTokens();
        MUSIC.sting(e.land ? 'land' : 'step');
        return e.land ? D.land : D.step;
      case 'land': {
        const sq = SQ[e.pos];
        if (sq.text && sq.kind !== 'newyear') { stage({ k: 'square', seat: e.seat, pos: e.pos }); return D.square; }
        return 100;
      }
      case 'newyear':
        v.year = e.year;
        stage({ k: 'newyear', seat: e.seat, year: e.year, wages: e.wages, interest: e.interest });
        MUSIC.sting('newyear');
        renderYear();
        return D.newyear;
      case 'harvest':
        stage({ k: 'harvest', seat: e.seat, e });
        MUSIC.sting(e.die >= 4 ? 'bumper' : 'harvest');
        return D.harvest;
      case 'card':
        stage({ k: 'card', seat: e.seat, deck: e.deck, card: e.card });
        MUSIC.sting(e.deck === 'bills' ? 'bill' : 'almanac');
        return D.card;
      case 'none':
        stampStage('Not this time');
        return D.none;
      case 'cash':
        v.cash += e.n;
        floatOn(e.seat, (e.n > 0 ? '+' : '') + money(e.n), e.n > 0 ? 'good' : 'bad');
        if (e.n > 0) MUSIC.sting('coin');
        renderFarms();
        return D.cash;
      case 'loan':
        v.loan += e.n; v.cash += e.n;
        floatOn(e.seat, `Borrowed ${money(e.n)}`, 'loan');
        renderFarms();
        return D.loan;
      case 'repay':
        v.loan -= e.n; v.cash -= e.n;
        floatOn(e.seat, `Paid back ${money(e.n)}`, 'good');
        renderFarms();
        return D.repay;
      case 'sold': {
        v.own[e.what] -= e.lot; v.cash += e.got;
        const what = e.what === 'cattle' ? `${e.lot} head of cattle` : e.what === 'tractor' || e.what === 'harvester' ? `the ${e.what}` : `10 acres of ${BF.CROPS[e.what].name.toLowerCase()}`;
        floatOn(e.seat, `Sold ${what} for ${money(e.got)}`, 'bad');
        MUSIC.sting('bill');
        renderFarms();
        return D.sold;
      }
      case 'rent':
        v.cash -= e.cost;
        v.ridges.push(e.ridge);
        stage({ k: 'rent', seat: e.seat, ridge: e.ridge, cost: e.cost });
        MUSIC.sting('coin');
        renderFarms();
        return D.buy;
      case 'unrent':
        v.ridges = v.ridges.filter((r) => r !== e.ridge);
        floatOn(e.seat, `Gave back ${BF.RIDGES[e.ridge].name}`, 'loan');
        renderFarms();
        return D.repay * 2;
      case 'herd':
        v.own.cattle += e.n;
        floatOn(e.seat, `${e.n > 0 ? '+' : '−'}${Math.abs(e.n)} cattle`, e.n > 0 ? 'good' : 'bad');
        renderFarms();
        return D.herd;
      case 'mod':
        for (let s = 0; s < S.view.length; s++) {
          if (!e.all && s !== e.seat) continue;
          for (const [c, x] of Object.entries(e.mod)) S.view[s].mods[c] = (S.view[s].mods[c] || 1) * x;
        }
        renderFarms();
        return D.mod;
      case 'deal':
        v.hand.push(e.card);
        floatOn(e.seat, '+1 Deal card', 'deal');
        MUSIC.sting('deal');
        renderFarms();
        return D.deal;
      case 'pass':
        v.hand.splice(v.hand.indexOf(e.card), 1);
        renderFarms();
        return 0;
      case 'buy': {
        const d = BF.DEALS[e.card];
        v.cash -= e.down; v.loan += e.borrowed;
        for (const [k, n] of Object.entries(d.gets)) v.own[k] += n;
        v.hand.splice(v.hand.indexOf(e.card), 1);
        stage({ k: 'buy', seat: e.seat, card: e.card, down: e.down, borrowed: e.borrowed });
        MUSIC.sting('buy');
        renderFarms();
        return D.buy;
      }
      case 'trade': {
        const w = S.view[e.with];
        BF.handOver(v, w, e.give);
        BF.handOver(w, v, e.get);
        stage({ k: 'trade', seat: e.seat, offer: { from: e.seat, to: e.with, give: e.give, get: e.get } });
        MUSIC.sting('buy');
        renderFarms();
        return D.trade;
      }
      case 'skipnext':
        v.skip = true;
        floatOn(e.seat, 'Misses next turn', 'bad');
        return D.skipnext;
      case 'skipped':
        v.skip = false;
        stage({ k: 'skipped', seat: e.seat });
        return D.skipped;
      case 'turn':
        stage({ k: 'turn', seat: e.seat });
        renderFarms(); renderYear();
        if (!S.players[e.seat].cpu) MUSIC.sting('turn');
        return D.turn;
      case 'win':
        return 600;
    }
    return 0;
  }

  // ---- whose move is it: CPUs play, and a missing phone's turn is played for it ----------
  function drive() {
    clearTimeout(S.botTimer);
    const g = S.g;
    if (!g || S.phase !== 'play' || S.busy || g.phase === 'over') return;
    const seat = g.turn;
    const p = S.players[seat];
    if (p.cpu) { S.botTimer = setTimeout(() => botMove(seat, true), CPU_THINK / FAST); return; }
    if (!p.online) {
      const wait = Math.max(500, AWAY_GRACE - (performance.now() - (S.awaySince || performance.now())));
      S.botTimer = setTimeout(() => { if (!S.players[seat].online) botMove(seat, false); else drive(); }, wait / FAST);
    }
  }

  // full: a CPU (buys and pays back too); otherwise just roll and end the turn
  function botMove(seat, full) {
    const g = S.g;
    if (!g || S.busy || g.turn !== seat || g.phase === 'over') return;
    const m = full ? BF_CPU.nextMove(g, seat) : null;
    if (m && act(seat, m)) return;
    act(seat, g.phase === 'office' ? { t: 'roll', power: 0.4 + Math.random() * 0.6, angle: Math.random() * 1.2 - 0.6 } : { t: 'end' });
  }

  function finish() {
    S.phase = 'over';
    clearTimeout(S.botTimer);
    const g = S.g;
    const w = S.players[g.winner];
    $('win-name').textContent = `${w.name} wins!`;
    $('win-sub').textContent = `Their farm is worth ${money(BF.netWorth(g.players[g.winner]))}, past the ${kmoney(g.target)} goal, in year ${g.players[g.winner].year}.`;
    const order = g.players.slice().sort((a, b) => BF.netWorth(b) - BF.netWorth(a));
    $('standings').innerHTML = order.map((q, i) => `<div class="stand ${q.seat === g.winner ? 'win' : ''}"><b>${i + 1}</b><span class="dot" style="background:${S.players[q.seat].color}"></span>` +
      `<span class="nm">${esc(S.players[q.seat].name)}</span><span class="nw">${money(BF.netWorth(q))}</span>${holdings(q.own, true)}</div>`).join('');
    PACK.endButtons($('end-buttons'), { again: playAgain, lobby: backToLobby });
    MUSIC.play('lobby');
    MUSIC.sting('fanfare');
    render();
    broadcast();
    const first = $('end-buttons').querySelector('[data-first]');
    if (first) first.focus();
  }

  // ---- what each phone sees ---------------------------------------------------------------
  function farmFor(i) {
    const v = S.view[i];
    const p = S.players[i];
    return { name: p.name, color: p.color, cpu: p.cpu, online: p.cpu || p.online, cash: v.cash, loan: v.loan, own: v.own, pos: v.pos, year: v.year, worth: worth(v), deals: v.hand.length, mods: v.mods, skip: v.skip, ridges: v.ridges, feeds: feedsOf(v) };
  }
  const worth = (v) => v.cash + BF.assets(v) - v.loan;
  const feedsOf = (v) => v.own.hay * BF.HAY_FEEDS + v.ridges.reduce((n, r) => n + BF.RIDGES[r].head, 0);
  // who has each ridge, as far as the TV has shown it
  const ridgeRenters = () => BF.RIDGES.map((_, r) => S.view.findIndex((v) => v.ridges.includes(r)));

  function stateFor(p) {
    const seat = seatOf(p);
    const l = leader();
    const st = {
      t: 'state', phase: S.phase, you: seat, name: p.name,
      leader: p === l, hostName: l ? l.name : '',
      players: S.players.map((q) => ({ name: q.name, color: q.color, online: q.cpu || q.online, cpu: q.cpu })),
      goal: S.goal, target: BF.TARGETS[S.goal], min: MIN, max: MAX,
    };
    if (S.phase === 'lobby') return st;
    const g = S.g;
    st.busy = S.busy;
    st.turn = g.turn;
    st.looking = !!S.looking;
    st.can3d = !!V3;
    st.step = g.phase;           // office | after | over
    st.farms = S.players.map((q, i) => farmFor(i));
    st.limit = BF.LIMIT;
    st.ridges = ridgeRenters();
    st.offer = g.offer ? Object.assign({}, g.offer, { why: g.stuck() }) : null;
    st.said = S.said && S.said.to === seat ? S.said.name : null;
    if (seat >= 0) {
      const me = g.players[seat];
      // your deals, as far as the TV has shown them
      st.hand = S.view[seat].hand.map((c) => {
        const d = BF.DEALS[c];
        return { card: c, title: d.title, text: d.text, price: d.price, down: BF.downPayment(d.price), gets: d.gets, why: S.busy ? null : BF.cantBuy(me, d) };
      });
    } else {
      // "Are you one of these?": farms whose phone is gone, and CPU farms
      st.claim = S.players.map((q, i) => ({ seat: i, name: q.name, color: q.color, cpu: q.cpu, open: q.cpu || !q.online })).filter((c) => c.open);
    }
    if (S.phase === 'over') st.winner = g.winner;
    return st;
  }

  const sendTo = (p) => send(p, stateFor(p));
  function broadcast() { for (const p of everyone()) if (p.online) sendTo(p); }

  setInterval(() => {
    const now = performance.now();
    let changed = false;
    for (const p of everyone()) {
      if (!p.num) continue;
      send(p, { t: 'hb' });
      const away = now - p.seen > 5000;
      if (away === p.online) { p.online = !away; changed = true; }
    }
    // the farmer whose turn it is has gone: start the clock on playing it for them
    if (S.phase === 'play' && S.g) {
      const p = S.players[S.g.turn];
      if (!p.cpu && !p.online) { if (!S.awaySince) { S.awaySince = now; drive(); } } else S.awaySince = 0;
    }
    if (changed) { render(); broadcast(); if (S.phase === 'play') drive(); }
  }, 1000);

  // ---- drawing -------------------------------------------------------------------------------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function render() {
    const l = leader();
    PACK.seats($('slots'), { players: S.players.map((p) => Object.assign({}, p, { name: p.cpu ? `${p.name} (CPU)` : p.name, online: p.cpu || p.online })), max: MAX, host: l && l.id, remove: removePlayer });
    $('count').textContent = `${S.players.length} / ${MAX}`;
    const ready = S.players.filter((p) => p.cpu || p.online).length;
    $('start').disabled = ready < MIN || !S.players.some((p) => !p.cpu && p.online);
    $('start-hint').textContent = !S.players.some((p) => !p.cpu) && S.players.length ? 'At least one farmer needs to join from a phone.' :
      PACK.lobbyHint({ online: ready, min: MIN, max: MAX, host: l && l.name });
    $('add-cpu').disabled = S.players.length >= MAX;
    for (const b of document.querySelectorAll('[data-goal]')) b.classList.toggle('on', b.dataset.goal === S.goal);
    music();
    $('lobby').classList.toggle('hidden', S.phase !== 'lobby');
    $('play').classList.toggle('hidden', S.phase === 'lobby');
    $('over').classList.toggle('hidden', S.phase !== 'over');
    if (S.phase === 'lobby') return;
    if (!V3) drawBoard();
    renderFarms();
    renderYear();
    placeTokens();
  }

  // the board: 52 weeks around the edge, 14 squares a side, New Year at the top left, going clockwise
  let rects = [];
  let lastBoard = '';
  function layout() {
    const W = innerWidth, H = innerHeight;
    const m = Math.round(Math.min(W, H) * 0.012);
    const sw = (W - 2 * m) / 14;
    const rh = Math.min(sw * 0.9, H * 0.13);
    const sh = (H - 2 * m - 2 * rh) / 12;
    rects = SQ.map((_, i) => {
      if (i <= 13) return { x: m + i * sw, y: m, w: sw, h: rh };
      if (i <= 25) return { x: W - m - sw, y: m + rh + (i - 14) * sh, w: sw, h: sh, side: true };
      if (i <= 39) return { x: W - m - sw - (i - 26) * sw, y: H - m - rh, w: sw, h: rh };
      return { x: m, y: H - m - rh - (i - 39) * sh, w: sw, h: sh, side: true };
    });
    const mid = $('middle');
    Object.assign(mid.style, { left: `${m + sw}px`, top: `${m + rh}px`, width: `${W - 2 * m - 2 * sw}px`, height: `${H - 2 * m - 2 * rh}px` });
    document.documentElement.style.setProperty('--sq', `${Math.min(sw, rh)}px`);
    document.documentElement.style.setProperty('--sqh', `${sh}px`);
  }

  function drawBoard() {
    const key = `${innerWidth}x${innerHeight}`;
    if (key === lastBoard) return;
    lastBoard = key;
    layout();
    $('board').innerHTML = SQ.map((sq, i) => {
      const r = rects[i];
      const icon = `<span class="emo">${sq.icon || MARKS[sq.kind] || ''}</span>`;
      const month = sq.kind === 'newyear' || sq.kind === 'corner' ? sq.name : `${sq.month.slice(0, 3)} ${sq.name.slice(-1)}`;
      const band = sq.season !== undefined ? `<div class="band c-${sq.crop}">${esc(sq.label)}</div>` : '';
      return `<div class="sq ${SEASON(i)} k-${sq.kind}${r.side ? ' side' : ''}${band ? ' in-season' : ''}" data-i="${i}" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px">` +
        `${band}<div class="words"><div class="mo">${esc(month)}</div><div class="lb">${esc(sq.short)}</div></div><div class="pic">${icon}</div></div>`;
    }).join('');
  }

  function placeTokens() {
    if (!S.view || !rects.length) return;
    const box = $('tokens');
    if (box.children.length !== S.players.length) {
      box.innerHTML = S.players.map((p, i) => `<div class="tok" data-s="${i}" style="--c:${p.color}"><svg viewBox="0 0 40 28" aria-hidden="true"><path d="M3 20v-7l4-1 4-7h12l3 7h9q2 0 2 2v6z" fill="var(--c)" stroke="#0007" stroke-width="1.5"/><path d="M13 7h8l2 5h-12z" fill="#cfeaff"/><circle cx="11" cy="21" r="4.2" fill="#222"/><circle cx="31" cy="21" r="4.2" fill="#222"/><circle cx="11" cy="21" r="1.6" fill="#ccc"/><circle cx="31" cy="21" r="1.6" fill="#ccc"/></svg></div>`).join('');
    }
    const at = {};
    S.view.forEach((v, i) => { (at[v.pos] = at[v.pos] || []).push(i); });
    const turn = S.g ? S.g.turn : -1;
    for (const el of box.children) {
      const i = +el.dataset.s;
      const v = S.view[i];
      const r = rects[v.pos];
      const here = at[v.pos];
      const k = here.indexOf(i), n = here.length;
      const size = Math.min(r.w, r.h) * 0.34;
      const cols = n > 3 ? 3 : n, rowsN = Math.ceil(n / cols);
      const cx = r.x + r.w * ((k % cols) + 0.5) / cols;
      const cy = r.y + r.h * 0.7 + ((Math.floor(k / cols) - (rowsN - 1) / 2) * size * 0.75);
      el.style.width = `${size * 1.4}px`;
      el.style.transform = `translate(${cx - size * 0.7}px, ${cy - size * 0.5}px)`;
      el.classList.toggle('now', i === turn);
    }
  }

  function renderYear() {
    if (!S.g || !S.view) return;
    const t = S.g.turn;
    $('year').innerHTML = `Year ${S.view[t].year} · Goal <b>${kmoney(S.g.target)}</b>`;
  }

  // icons and counts for what a farm owns
  function holdings(own, small) {
    const out = [];
    for (const k of BF.FIELDS) if (own[k]) out.push(`<span class="hold">${ICONS[k]}<b>${own[k] * 10}</b><small>ac</small></span>`);
    if (own.cattle) out.push(`<span class="hold">${ICONS.cattle}<b>${own.cattle}</b><small>head</small></span>`);
    if (own.tractor) out.push(`<span class="hold">${ICONS.tractor}</span>`);
    if (own.harvester) out.push(`<span class="hold">${ICONS.harvester}</span>`);
    return `<span class="holds ${small ? 'small' : ''}">${out.join('')}</span>`;
  }

  function renderFarms() {
    if (!S.view || !S.g) return;
    const g = S.g;
    const el = $('farms');
    if (el.children.length !== S.players.length) {
      el.innerHTML = S.players.map((p, i) => `<div class="farm" data-s="${i}"><div class="f-top"><span class="dot"></span><span class="nm"></span><span class="tag"></span><span class="nw"></span></div>` +
        `<div class="bar"><i></i></div><div class="f-bot"><span class="money"></span><span class="hl"></span></div><div class="floats"></div></div>`).join('');
    }
    S.players.forEach((p, i) => {
      const v = S.view[i];
      const row = el.children[i];
      const w = worth(v);
      row.classList.toggle('now', g.turn === i && g.phase !== 'over');
      row.classList.toggle('off', !p.cpu && !p.online);
      row.querySelector('.dot').style.background = p.color;
      row.querySelector('.nm').textContent = p.name;
      const tags = [];
      if (p.cpu) tags.push('CPU');
      else if (!p.online) tags.push('phone away');
      if (v.skip) tags.push('misses a turn');
      row.querySelector('.tag').textContent = tags.join(' · ');
      row.querySelector('.nw').textContent = money(w);
      const bar = row.querySelector('.bar i');
      bar.style.width = `${Math.max(0, Math.min(100, (w / g.target) * 100))}%`;
      bar.style.background = p.color;
      const mods = Object.entries(v.mods).filter(([, x]) => x !== 1).map(([c, x]) => `<span class="mod ${x > 1 ? 'up' : 'down'}">${BF.CROPS[c].name} ${times(x)}</span>`).join('');
      row.querySelector('.money').innerHTML = `Cash <b>${money(v.cash)}</b> · Loan <b>${money(v.loan)}</b>${v.hand.length ? ` · <span class="dealn">🤝${v.hand.length}</span>` : ''}`;
      row.querySelector('.hl').innerHTML = holdings(v.own) + mods;
    });
  }

  function floatOn(seat, text, kind) {
    const row = $('farms').children[seat];
    if (!row) return;
    const f = document.createElement('div');
    f.className = `float ${kind}`;
    f.textContent = text;
    row.querySelector('.floats').appendChild(f);
    setTimeout(() => f.remove(), 2400);
  }

  // ---- the stage: the middle of the board, where each moment is shown ------------------------
  function dieFace(n) {
    const pips = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[n];
    return `<div class="die">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<i class="${pips.includes(k) ? 'on' : ''}"></i>`).join('')}</div>`;
  }

  function stage(s) {
    S.stage = s;
    const el = $('stage');
    const p = S.players[s.seat];
    const who = `<div class="who"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</div>`;
    let html = '';
    switch (s.k) {
      case 'turn': {
        const v = S.view[s.seat];
        html = `<div class="card turn">${who}<p class="big-line">${p.cpu ? 'is thinking…' : 'Your turn! Roll on your phone.'}</p>` +
          `<p class="sub">${esc(SQ[v.pos].kind === 'newyear' ? 'New Year' : SQ[v.pos].name)}, year ${v.year}</p></div>`;
        break;
      }
      case 'roll':
        html = `<div class="card roll">${who}${s.dice.map((n) => `<div class="die-wrap rolling" data-n="${n}">${dieFace(1 + Math.floor(Math.random() * 6))}</div>`).join('')}</div>`;
        break;
      case 'square': {
        const sq = SQ[s.pos];
        html = `<div class="card square ${SEASON(s.pos)}">${who}<div class="sq-head"><span class="emo">${sq.icon || MARKS[sq.kind] || ''}</span>${esc(sq.name)}</div><p class="txt">${esc(sq.text)}</p></div>`;
        break;
      }
      case 'newyear':
        html = `<div class="card newyear">${who}<p class="big-line">Happy New Year!</p><p class="sub">Year ${s.year} on the farm</p>` +
          `<div class="lines"><div><span>Winter job</span><b class="good">+${money(s.wages)}</b></div><div><span>10% interest on the loan</span><b class="bad">${s.interest ? '−' + money(s.interest) : '$0'}</b></div></div></div>`;
        break;
      case 'harvest': {
        const e = s.e;
        const unit = e.crop === 'cattle' ? `${e.units} head` : `${e.units * 10} acres`;
        const modTxt = e.mod !== 1 ? ` <span class="mod ${e.mod > 1 ? 'up' : 'down'}">${times(e.mod)}</span>` : '';
        html = `<div class="card harvest">${who}<div class="hv-head">${ICONS[e.crop]}<div><p class="big-line">${esc(e.label)}</p><p class="sub">${unit}</p></div>${dieFace(e.die)}</div>` +
          `<div class="lines"><div><span>${money(e.per)} ${e.crop === 'cattle' ? 'a head' : 'a field'} × ${e.units}${modTxt}</span><b class="good">+${money(e.gross)}</b></div>` +
          (e.hire ? `<div><span>${e.crop === 'hay' ? 'Hired a tractor' : 'Hired a harvest crew'}</span><b class="bad">−${money(e.hire)}</b></div>` : '') + '</div></div>';
        break;
      }
      case 'card': {
        const c = (s.deck === 'bills' ? BF.BILLS : BF.ALMANAC)[s.card];
        html = s.deck === 'bills'
          ? `<div class="card bill">${who}<div class="bill-head">Bill</div><p class="txt">${esc(c.text)}</p></div>`
          : `<div class="card almanac">${who}<div class="alm-head">Almanac</div><p class="txt">${esc(c.text)}</p></div>`;
        break;
      }
      case 'buy': {
        const d = BF.DEALS[s.card];
        const pics = Object.keys(d.gets).map((k) => ICONS[k]).join('');
        html = `<div class="card buy">${who}<p class="sub">bought</p><div class="buy-pics">${pics}</div><p class="big-line">${esc(d.title)}</p>` +
          `<div class="lines"><div><span>Price</span><b>${money(d.price)}</b></div><div><span>Down payment</span><b class="bad">−${money(s.down)}</b></div><div><span>Added to the loan</span><b>${money(s.borrowed)}</b></div></div></div>`;
        break;
      }
      case 'offer':
      case 'trade': {
        const { from, to, give, get } = s.offer;
        const name = (i) => `<span class="dot" style="background:${S.players[i].color}"></span>${esc(S.players[i].name)}`;
        const col = (i, x) => `<div style="--c:${S.players[i].color}"><p>${esc(S.players[i].name)} gives</p>${bundle(x)}</div>`;
        html = `<div class="card trade ${s.k === 'trade' ? 'done' : ''}"><div class="tr-head">${name(from)}<i>${s.k === 'trade' ? 'and' : 'to'}</i>${name(to)}</div>` +
          `<p class="big-line" style="text-align:center">${s.k === 'trade' ? 'It’s a deal!' : 'How about a trade?'}</p><div class="tr-cols">${col(from, give)}${col(to, get)}</div></div>`;
        break;
      }
      case 'rent': {
        const r = BF.RIDGES[s.ridge];
        html = `<div class="card buy">${who}<p class="sub">rented</p><div class="buy-pics">${ICONS.cattle}</div><p class="big-line">${esc(r.name)}</p>` +
          `<div class="lines"><div><span>Grazing for</span><b>${r.head} head</b></div><div><span>Rent, now and every New Year</span><b class="bad">−${money(s.cost)}</b></div></div></div>`;
        break;
      }
      case 'skipped':
        html = `<div class="card turn">${who}<p class="big-line">misses this turn.</p><p class="sub">Resting that bad back.</p></div>`;
        break;
    }
    el.innerHTML = html;
    for (const d of el.querySelectorAll('.die-wrap.rolling')) {
      // the die tumbles, then settles on the number the game already rolled
      let n = 0;
      const spin = setInterval(() => {
        n++;
        if (n >= 8) { clearInterval(spin); d.innerHTML = dieFace(+d.dataset.n); d.classList.remove('rolling'); d.classList.add('landed'); return; }
        d.innerHTML = dieFace(1 + Math.floor(Math.random() * 6));
      }, 90 / FAST);
    }
  }

  function stampStage(text) {
    const c = $('stage').querySelector('.card');
    if (c) c.insertAdjacentHTML('beforeend', `<div class="stamp">${esc(text)}</div>`);
  }

  // ---- the 3D board (js/view3d.js) ------------------------------------------------------
  let V3 = null;        // the 3D view, or null on a screen that can't draw it (the flat board then)
  let own3 = [];        // what each farm looked like last time it was drawn
  function setup3d() {
    if (!V3 && window.FARM3D_CREATE && !/flat/.test(location.search)) {
      try { V3 = window.FARM3D_CREATE($('world')); } catch (err) { V3 = null; }
    }
    document.body.classList.toggle('three', !!V3);
    for (const id of ['world', 'hud']) $(id).classList.toggle('hidden', !V3);
    for (const id of ['board', 'tokens']) $(id).classList.toggle('hidden', !!V3);
    if (!V3) return;
    $('middle').removeAttribute('style');
    V3.setPlayers(S.players.map((p) => ({ color: p.color, name: p.name })));
    own3 = [];
    sync3d();
    V3.followTruck(S.g.turn);
    banner(S.g.turn);
  }

  function sync3d() {
    if (!V3 || !S.view) return;
    S.view.forEach((v, i) => {
      const k = JSON.stringify(v.own);
      if (own3[i] !== k) { V3.setFarm(i, v.own, false); own3[i] = k; }
      V3.setPos(i, v.pos);
    });
    ridges3();
    $('year3').innerHTML = $('year').innerHTML;
  }
  // flags and grazing cattle on the ridges, in each renter's color
  function ridges3(grow) {
    V3.setRidges(ridgeRenters().map((seat) => (seat < 0 ? null : { color: S.players[seat].color, name: S.players[seat].name })), grow);
  }
  function farm3(seat, grow) {
    const v = S.view[seat];
    own3[seat] = JSON.stringify(v.own);
    V3.setFarm(seat, v.own, grow);
  }

  function banner(seat) {
    const p = S.players[seat];
    const b = $('banner');
    if (seat === null || !p) { b.classList.add('hidden'); return; }
    b.innerHTML = `<span class="dot" style="background:${p.color}"></span><b>${esc(p.name)}</b> ${p.cpu ? 'is thinking…' : '· flick the die on your phone'}`;
    b.classList.remove('hidden');
  }

  function stopLooking() {
    if (!S.looking) return;
    S.looking = false;
    if (V3) V3.lookAround(false);
    $('look-tag').classList.add('hidden');
  }

  const after = (ms, fn) => setTimeout(fn, ms / FAST);
  function three(e) {
    $('year3').innerHTML = $('year').innerHTML;
    switch (e.k) {
      case 'roll': {
        $('stage').innerHTML = '';
        banner(null);
        const t = S.throw || { power: 0.6, angle: 0 };
        S.throw = null;
        V3.roll({ dice: e.dice, power: t.power, angle: t.angle });
        after(DICEPATH.DUR * 1000, () => { $('stage').innerHTML = `<div class="rolled">${e.dice.map(dieFace).join('')}<b>${e.n}</b></div>`; MUSIC.sting('land'); });
        return DICEPATH.DUR * 1000 + 900;
      }
      case 'drive':
        S.rolling = false;
        return 0;
      case 'jump':
        // a square sends the truck ahead: it puts its foot down and drives straight there
        V3.followTruck(e.seat);
        V3.drive(e.seat, e.pos, 1700 / FAST, 'both');
        return 1900;
      case 'step': {
        if ($('stage').querySelector('.rolled') || $('stage').querySelector('.card')) $('stage').innerHTML = '';
        V3.hideDie();
        V3.followTruck(e.seat);
        // one smooth drive: pull away on the first square, cruise, and pull up where it stops
        // (or where a harvest stops it for a moment)
        const next = S.queue[0];
        const goesOn = next && next.k === 'step';
        const ease = !S.rolling ? (goesOn ? 'in' : 'both') : goesOn ? 'none' : 'out';
        S.rolling = goesOn;
        const ms = (ease === 'none' ? STEP : ease === 'both' ? STEP * 2.5 : STEP * 2);
        V3.drive(e.seat, e.pos, ms / FAST, ease);
        return ms + (goesOn ? 0 : 150);
      }
      case 'newyear':
        V3.wide();
        after(500, () => V3.fireworks());
        return 3200;
      case 'harvest':
        V3.plot(e.seat);
        after(700, () => V3.harvest(e.seat, e.crop));
        return 3300;
      case 'card': {
        const c = (e.deck === 'bills' ? BF.BILLS : BF.ALMANAC)[e.card];
        if (e.deck === 'almanac') {
          const kind = /hail/i.test(c.text) ? 'hail' : /rain|flood/i.test(c.text) ? 'rain' : /grasshopper|rootworm|raccoon/i.test(c.text) ? 'bugs' : null;
          if (kind) { if (c.all) V3.wide(); else V3.plot(e.seat); V3.weather(kind, c.all ? null : e.seat); }
          return 2400;
        }
        return null;
      }
      case 'cash':
        if (e.n >= 1000 && e.why !== 'harvest') V3.coins(e.seat);
        return null;
      case 'buy':
        V3.plot(e.seat, true);
        after(900, () => { farm3(e.seat, true); MUSIC.sting('coin'); });
        return 3200;
      case 'trade': {
        // over to one farm and then the other, as what each of them got arrives
        const got = (seat, x) => { farm3(seat, true); if (x.cash) V3.coins(seat); MUSIC.sting('coin'); };
        banner(null);
        V3.plot(e.seat);
        after(900, () => got(e.seat, e.get));
        after(2500, () => V3.plot(e.with));
        after(3300, () => { got(e.with, e.give); if (e.give.ridges.length || e.get.ridges.length) ridges3(true); });
        // (the banner comes back with the camera, if this wasn't the winning deal)
        after(5000, () => { if (S.g && S.g.phase !== 'over') { V3.followTruck(S.g.turn); banner(S.g.turn); $('stage').innerHTML = ''; } });
        return 5100;
      }
      case 'sold':
        V3.plot(e.seat);
        farm3(e.seat, false);
        return null;
      case 'rent':
        V3.ridge(e.ridge);
        after(1000, () => { ridges3(true); MUSIC.sting('coin'); });
        return 3200;
      case 'unrent':
        V3.ridge(e.ridge);
        after(600, () => ridges3(false));
        return 1600;
      case 'herd':
        V3.plot(e.seat);
        after(400, () => farm3(e.seat, e.n > 0));
        return 1400;
      case 'turn':
        $('stage').innerHTML = '';
        V3.hideDie();
        V3.followTruck(e.seat);
        banner(e.seat);
        return 1000;
      case 'skipped':
        banner(null);
        return null;
      case 'win':
        V3.plot(e.seat, true);
        after(300, () => V3.fireworks(undefined, 8));
        return 2600;
    }
    return null;
  }

  // ---- music --------------------------------------------------------------------------------
  let scored = '';
  function music() {
    const want = S.phase === 'play' ? 'farm' : 'lobby';
    if (want === scored) return;
    scored = want;
    MUSIC.play(want);
  }

  PACK.bar($('lobby'), { music: true, rules: $('rules') });

  function drawJoin() {
    const url = PACK.joinUrl(S.urls[0], 'farms');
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
    ctx.fillStyle = '#2a1d12';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(off + c * cell, off + r * cell, cell, cell);
  }

  window.addEventListener('resize', () => { if (S.phase !== 'lobby' && !V3) { lastBoard = ''; drawBoard(); placeTokens(); } });
  $('start').onclick = start;
  $('add-cpu').onclick = addCpu;
  for (const b of document.querySelectorAll('[data-goal]')) b.onclick = () => setGoal(b.dataset.goal);

  PACK.gameBack({ where: () => (S.phase === 'lobby' ? 'lobby' : S.phase === 'over' ? 'end' : 'game'), end: backToLobby });

  // for automated tests and debugging
  window.BF_TV = S;
  window.BF_TV_V3 = () => V3;
  window.BF_TV_DO = { start, addCpu, backToLobby, playAgain, act, render, broadcast };

  drawJoin();
  render();
  connect();
})();
