// Settlers — the phone: your hand of cards and your choices. The board is on the tablet;
// this page never shows a map. Pieces are placed by tapping the tablet, then Confirm here; with
// the board on a TV (m.tv) this phone is a touchpad that moves the view and the pieces (touch.js).
// The resource cards always stay across the top; only the middle of the screen changes.
// Nothing on the phone explains the tablet or sends people to it (Nathan's wish). The ? at the top
// opens the playbook, and the play-along tutorial shows only to players who want it (book.js).
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const { RES, COST, FISH_COST, FIGHT, RAID } = window.RULES;
  const { COM, COST: CITY_COST, BOARD_TASKS } = window.CITIES; // Cities & Knights: v.cities is set when it's on
  const ALL = RES.concat(COM);
  const ICON = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛰️', paper: '📜', cloth: '🧵', coin: '💰' };
  const RES_NAME = { wood: 'Wood', brick: 'Brick', wool: 'Wool', grain: 'Grain', ore: 'Ore', paper: 'Paper', cloth: 'Cloth', coin: 'Coin' };
  const DEV = window.DEVCARDS, PROG = window.PROGRESSCARDS, BUILDART = window.BUILDART;
  const PIECE = { road: 'road', settlement: 'settlement', city: 'city', robber: 'robber', ship: 'ship', bridge: 'bridge', camel: 'camel', port: 'port', caravel: 'caravel' };
  // what fish buy: name and what happens
  const FISH = {
    robber: ['Send the robber home', 'He goes back to the desert or the lake.'],
    steal: ['Take a card', 'A random card from a player you pick.'],
    bank: ['Any card from the bank', 'You pick which.'],
    road: ['A free road', 'Placed at no cost.'],
    dev: ['A development card', 'You can play it from your next turn.'],
  };
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const total = (c) => ALL.reduce((n, r) => n + ((c && c[r]) || 0), 0);
  const zero = () => ({ wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 });

  const S = {
    ws: null, lastMsg: 0, rejected: false, joined: false,
    m: null,          // the last lobby or state message
    sheet: null,      // what the middle shows instead of the action tiles: 'build', 'cards', 'trade', 'fish', 'voyage', 'upgrades' or 'knights'
    view: null,       // the development card opened up to read (see openViewer)
    discard: zero(),
    gold: zero(),     // gold picks (Seafarers)
    victim: null,     // steal: who
    fishUse: null,    // the fish sheet: 'steal', 'bank' or 'deck' while picking who or what
    looking: false,   // on a TV: the touchpad moves the view, not the piece
    screen: null,     // which of the page's screens is up
    later: null,      // an offer put aside with Back, to look at something else first: its id
  };

  // ---- connection ----------------------------------------------------------------
  function connect() {
    if (S.rejected) return;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${PHONE.query('settlers')}`);
    ws.binaryType = 'arraybuffer';
    S.ws = ws;
    ws.onopen = () => { S.lastMsg = performance.now(); sameVersion(); };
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
  // the tablet updated its games while this page was open: load the page again so the two match
  // (it goes straight back to its seat). A server without build.json has no version to compare.
  let version = null;
  function sameVersion() {
    fetch('/build.json', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : null)).then((v) => {
      if (v && version && v !== version) location.reload();
      version = version || v;
    }).catch(() => { /* asked again the next time it connects */ });
  }
  function send(obj) { if (S.ws && S.ws.readyState === 1) S.ws.send(enc.encode(JSON.stringify(obj))); }
  const act = (a) => send({ t: 'act', a });

  setInterval(() => {
    if (!S.ws || S.ws.readyState !== 1) return;
    send({ t: 'hb' });
    // Wi-Fi can drop without closing the socket: the tablet sends something every second
    if (performance.now() - S.lastMsg > 4500) S.ws.close();
  }, 1000);

  function onMessage(m) {
    if (m.t === 'hb') return;
    if (PHONE.follow(m)) { S.rejected = true; return; }
    if (m.t === 'reject') {
      S.rejected = true;
      try { sessionStorage.removeItem('settlers-joined'); } catch (e) { /* fine */ }
      if (m.why === 'removed') showMsg(...PHONE.REMOVED);
      else showMsg('Can’t join', 'This phone wasn’t let in.');
      if (S.ws) S.ws.close();
      return;
    }
    if (m.t === 'oops') { toast(m.why); if (thrown) resetDice(); return; }
    if (m.t === 'ask') { showAsk(m.choices || []); return; }
    if (m.t === 'watch') { show('watch'); return; }
    if (m.t === 'lobby') { S.m = m; S.sheet = null; closeViewer(); drawLobby(); return; }
    if (m.t === 'snap') { buzz(8); return; }
    if (m.t === 'cine') { $('skip').classList.toggle('hidden', !m.on); return; }
    if (m.t === 'news') { toast(m.text); buzz(25); return; }
    if (m.t === 'state') { take(m); }
  }

  // ---- screens -------------------------------------------------------------------
  function show(name) {
    for (const s of ['join', 'wait', 'ask', 'watch', 'msg', 'game']) $(s).classList.toggle('hidden', s !== name);
    if (name !== 'game') { $('skip').classList.add('hidden'); $('touch').classList.add('hidden'); $('body').classList.remove('touching'); S.looking = false; $('tray').classList.add('hidden'); closeViewer(); }
    S.screen = name;
    if (name !== 'game') BK.draw();
  }
  function showMsg(title, text) {
    $('msg-title').textContent = title;
    $('msg-text').textContent = text;
    show('msg');
  }
  let toastT = 0;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }
  const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* no buzz */ } };

  // ---- joining -------------------------------------------------------------------
  $('name').value = PHONE.name();
  $('join-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('name').value.replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!n) return;
    PHONE.setName(n);
    join();
  });
  function join() {
    S.joined = true;
    S.rejected = false;
    try { sessionStorage.setItem('settlers-joined', '1'); } catch (e) { /* fine */ }
    if (S.ws) S.ws.close(); else connect();
  }
  $('msg-retry').addEventListener('click', join);

  $('rename-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('rename').value.replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!n) return;
    PHONE.setName(n);
    send({ t: 'name', name: n });
    $('rename').blur();
  });
  $('wait-start').addEventListener('click', () => send({ t: 'start' }));

  function drawLobby() {
    const m = S.m;
    show('wait');
    preload(m.you.color);
    $('you-name').textContent = m.you.name;
    $('you-dot').style.background = m.you.color;
    if (document.activeElement !== $('rename')) $('rename').value = m.you.name;
    $('wait-seats').innerHTML = m.seats.map((p) => `<li><span class="dot" style="background:${esc(p.color)}"></span>${esc(p.name)}${p.cpu ? ' <small>CPU</small>' : ''}</li>`).join('');
    const least = m.least || 2, need = m.seats.length < least;
    $('wait-text').textContent = need ? `Waiting for players. You need ${least} to ${m.most || 4} (CPUs can fill in).` : m.host ? m.tv ? 'You’re the host. Start when everyone’s in.' : 'You’re the host. Start when everyone’s sitting where their tag is.' : 'Waiting for the game to start.';
    $('wait-start').classList.toggle('hidden', !m.host);
    $('wait-start').disabled = !m.canStart;
  }

  function showAsk(choices) {
    show('ask');
    const list = $('ask-list');
    list.innerHTML = '';
    for (const c of choices) {
      const b = document.createElement('button');
      b.className = 'big';
      b.textContent = c.name;
      b.addEventListener('click', () => send({ t: 'claim', seat: c.seat }));
      list.appendChild(b);
    }
  }
  $('ask-none').addEventListener('click', () => show('watch'));

  // ---- the game ------------------------------------------------------------------
  function take(m) {
    const prev = S.m && S.m.t === 'state' ? S.m : null;
    S.m = m;
    const v = m.view;
    // things that no longer make sense close by themselves
    const answers = TR.ready(v);
    TR.take(v, m.names);
    if (S.sheet === 'trade' && !TR.mode(v)) S.sheet = null;
    if (S.sheet === 'fish' && !v.options.trade) S.sheet = null;
    if (!v.owe) S.discard = zero();
    if (!v.gold) S.gold = zero();
    if (v.phase !== 'steal') S.victim = null;
    // looking about ends with the turn, and with each piece put down
    if (!canLook(v) || (prev && JSON.stringify(prev.pending) !== JSON.stringify(m.pending))) S.looking = false;
    if (prev && prev.view.mine !== v.mine && v.mine) { buzz([30, 60, 30]); S.sheet = null; }
    if (prev && v.offers.some((o) => !prev.view.offers.some((p) => p.id === o.id) && o.from !== v.seat)) {
      buzz(25);
      if (!v.mine) { S.sheet = null; closeViewer(); } // someone is waiting for an answer
    } else if (prev && answers > TR.ready(prev.view)) buzz(25);
    // something needs doing: the card being read goes back in the hand
    const busy = (x) => !!(x && (x.view.owe || (x.view.cities && x.view.cities.task) || (x.pending && BOARD_TASKS.includes(x.pending.piece)) || x.view.gold || x.view.phase === 'over' || (x.view.mine && ['robber', 'steal', 'roadBuilding', 'caravan'].includes(x.view.phase))));
    if (S.view && busy(m) && !busy(prev)) closeViewer();
    draw();
    // a card you just bought turns over in front of you (not in the short building window, where it would be in the way)
    if (prev && v.mine && v.phase === 'main' && v.newDevs.length > prev.view.newDevs.length) {
      const had = prev.view.newDevs.slice();
      const got = v.newDevs.find((c) => { const i = had.indexOf(c); if (i < 0) return true; had.splice(i, 1); return false; });
      if (got) openViewer(got, true, true);
    }
    // the same for a progress card someone's roll just gave you
    if (prev && v.cities && prev.view.cities && !busy(m)) {
      const had = prev.view.cities.prog.concat(prev.view.cities.open);
      const got = v.cities.prog.concat(v.cities.open).filter((c) => { const i = had.indexOf(c); if (i < 0) return true; had.splice(i, 1); return false; });
      if (got.length) { openViewer(got[0], false, true); buzz(30); }
    }
  }

  function nameOf(seat) { const n = S.m.names[seat]; return n ? n.name : 'Someone'; }
  function colorOf(seat) { const n = S.m.names[seat]; return n ? n.color : '#888'; }
  const who = (seat) => `<span class="who"><span class="dot" style="background:${esc(colorOf(seat))}"></span>${esc(nameOf(seat))}</span>`;

  // whose turn it is, and nothing more
  function status(v) {
    if (v.phase === 'over') return v.winner === v.seat ? 'You win!' : `${nameOf(v.winner)} wins`;
    if (v.phase === 'special') return 'Building time';
    const seat = v.phase === 'setup' ? v.actor : v.turn;
    return seat === v.seat ? 'Your turn' : `${nameOf(seat)}’s turn`;
  }

  function draw() {
    const m = S.m, v = m.view;
    show('game');
    $('game').style.setProperty('--me', m.you.color);
    preload(m.you.color);
    $('me-name').textContent = m.you.name;
    $('me-dot').style.background = m.you.color;
    $('status').textContent = status(v);
    document.body.classList.toggle('my-turn', v.mine && v.phase !== 'over');
    drawHand(v);
    drawMiddle(v);
    drawViewer(v);
    BK.draw();
  }
  // the pieces' pictures: fetched once, as soon as this phone has a color, and kept in the page.
  // From then on they show even while the tablet is away; one that fails is tried again until it comes.
  const pics = {}; // file -> an address inside this page
  const asked = new Set();
  function preload(color) {
    const v = (S.m && S.m.view) || {};
    for (const f of BUILDART.files(color, !!v.cities, !!v.explorers)) if (!asked.has(f)) { asked.add(f); fetchPic(f, 1000); }
  }
  function fetchPic(f, wait) {
    fetch(f).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => {
      pics[f] = URL.createObjectURL(b);
      if (S.m && S.m.t === 'state') draw(); else BK.draw();
    }).catch(() => setTimeout(() => fetchPic(f, Math.min(wait * 1.5, 8000)), wait));
  }
  const m = () => S.m;
  // put HTML in a place only when it changed, so pictures don't blink and scrolling stays put
  function fill(el, html) { if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; } }
  function fillWith(el, node) { delete el.dataset.html; el.replaceChildren(node); }

  // the middle of the screen: the one thing to do right now, an opened screen, or the action tiles
  let middle = '';
  function drawMiddle(v) {
    const p = $('panel'), main = $('main'), foot = $('foot'), pend = m().pending;
    const rolling = v.options.roll && !v.owe && !pend && !m().rolling;
    $('tray').classList.toggle('hidden', !rolling);
    $('body').classList.toggle('rolling', !!rolling);
    if (!!v.cities === dice[2].classList.contains('hidden')) {
      dice[0].classList.toggle('red', !!v.cities);
      dice[2].classList.toggle('hidden', !v.cities);
      resetDice();
    }
    if (rolling && v.cities && v.cities.fixed && !thrown && !grab) v.cities.fixed.forEach((n, i) => face(dice[i], n)); // set by the Alchemist
    if (!rolling) resetDice();
    let shown = '', box = null, html = '', end = '';
    if (v.phase === 'over') { shown = 'over'; html = `<div class="box win"><h2>${v.winner === v.seat ? 'You win!' : `${esc(nameOf(v.winner))} wins!`}</h2></div>`; }
    else if (v.owe) { shown = 'owe'; box = discardBox(v); }
    else if (v.gold) { shown = 'gold'; box = goldBox(v); }
    else if (v.cities && v.cities.task) { shown = 'task'; box = CP.taskBox(v); }
    else if (pend && m().tv) { shown = 'aim'; }
    else if (pend) { shown = 'place'; box = placeBox(v, pend); }
    else if (S.looking) { shown = 'look'; }
    else if (v.mine && v.phase === 'steal') { shown = 'steal'; box = stealBox(v); }
    else if (rolling) {
      shown = 'roll';
      if (v.cities) html = v.cities.prog.includes('alchemist') && !v.cities.cardWhy.alchemist ? `<div class="pre-roll"><button class="peek" data-read="alchemist" aria-label="Read the Alchemist card">${PROG.html('alchemist')}</button><p>The Alchemist may be played before rolling the dice.</p><button class="small" data-read="alchemist">Play</button></div>` : '';
      else if (v.options.playable.includes('knight')) html = `<div class="pre-roll"><button class="peek" data-read="knight" aria-label="Read the knight card">${DEV.html('knight')}</button><p>A Knight may be played before rolling the dice.</p><button class="small" data-play="knight">Play Knight</button></div>`;
    } else if (trading(v)) { shown = 'trade'; drawTrade(v); }
    else if (S.sheet === 'fish') { shown = 'fish'; box = fishBox(v); }
    drawTouch(v, shown === 'aim' ? pend : null, shown === 'look');
    if (shown !== 'trade') { tradeKey = null; if (box) fillWith(p, box); else fill(p, html); }

    if (shown) fill(main, '');
    else if (v.mine && v.phase === 'special') {
      // between turns: only what can be built now, and the way out. Once everyone who could
      // build has skipped (or finished), the next turn starts without waiting out the clock.
      shown = 'window';
      fill(main, buildScreen(v, true) + (v.cities ? CP.upgrades(v) : ''));
      end = `<button class="big" data-do="pass">${v.builtInWindow ? 'Done' : 'Skip'}</button>`;
    } else if (S.sheet === 'build') { shown = 'build'; fill(main, buildScreen(v)); }
    else if (S.sheet === 'cards') { shown = 'cards'; fill(main, v.cities ? CP.cardsScreen(v) : cardsScreen(v)); }
    else if (S.sheet === 'voyage' && v.explorers) { shown = 'voyage'; fill(main, VP.screen(v)); }
    else if (S.sheet === 'upgrades' && v.cities) { shown = 'upgrades'; fill(main, CP.upgradesScreen(v)); }
    else if (S.sheet === 'knights' && v.cities) { shown = 'knights'; fill(main, CP.knightsScreen(v)); }
    else {
      shown = 'home';
      fill(main, homeScreen(v));
      if (v.options.endTurn) end = '<button class="big" data-do="end">End turn</button>';
    }
    if (shown !== 'trade') fill(foot, end);
    $('mid').classList.toggle('home', shown === 'home');
    if (shown !== middle) { middle = shown; $('mid').scrollTop = 0; }
  }

  // ---- trading: trade.js draws the middle, and marks the hand above it ------------------
  const TR = TRADE.create({ act, buzz, toast, redraw: () => draw() });
  function trading(v) {
    if (m().pending || m().rolling || v.owe) return false;
    const mode = TR.mode(v);
    if (mode === 'reply') return S.sheet === 'trade' || (!S.sheet && S.later !== TRADE.incoming(v).id);
    return !!mode && S.sheet === 'trade';
  }
  let tradeKey = null;
  function drawTrade(v) {
    const { box, foot } = TR.draw(v);
    box.insertAdjacentHTML('afterbegin', nav(esc(TR.title(v))));
    // left alone while nothing changed, so a tap is never lost to a redraw
    const key = JSON.stringify([box.outerHTML, foot.outerHTML, v.hand, v.bank, v.options, v.offers]).replace(/ new\b/g, '');
    if (key === tradeKey) return;
    tradeKey = key;
    // a different face of the panel starts at its top
    if (!$('panel').querySelector(`.trade-${TR.mode(v)}`)) $('mid').scrollTop = 0;
    fillWith($('panel'), box);
    fillWith($('foot'), foot);
  }
  $('hand').addEventListener('click', (e) => {
    const b = e.target.closest('[data-res]');
    if (b && trading(S.m.view)) TR.tapHand(S.m.view, b.dataset.res);
  });

  // ---- Cities & Knights: cities.js draws its screens ----------------------------------------
  const CP = CITIESPAD.create({
    act, send, buzz, esc, who, nameOf, total,
    redraw: () => draw(), nav: (t) => nav(t), art: (id) => BUILDART.html(id, m().you.color, pics),
    chips: (cost, hand) => costChips(cost, hand), resourceRow: (...a) => resourceRow(...a), steppers: (...a) => steppers(...a), pips: (n) => pips(n),
  });

  // ---- the playbook and the tutorial: book.js draws them ----------------------------------------
  const BK = BOOK.create({
    message: () => (['wait', 'game'].includes(S.screen) ? S.m : null), fill, nav: (t) => nav(t), chips: (cost) => `<span class="cost">${costChips(cost, cost)}</span>`,
    sheet: () => (S.view ? 'card' : trading(S.m.view) ? 'trade' : S.sheet),
    offer: (v) => { const o = TRADE.incoming(v); return !!o && !o.answers[v.seat]; },
    // (a page about an expansion that isn't being played needs pictures nobody has fetched yet)
    art: (id) => {
      const color = S.m && S.m.you ? S.m.you.color : '#2f6fd6', f = BUILDART.DRAWN[id] ? null : BUILDART.file(id, color);
      if (f && !asked.has(f)) { asked.add(f); fetchPic(f, 1000); }
      return BUILDART.html(id, color, pics);
    },
  });
  const VP = VOYAGEPAD.create({ nav: (t) => nav(t), art: (id) => BUILDART.html(id, m().you.color, pics), chips: (cost, hand) => (cost ? costChips(cost, hand) : '') });

  // ---- the action tiles --------------------------------------------------------------
  const busy = (v) => !!m().pending || !!m().rolling || !!v.owe || v.phase !== 'main' || !v.mine;
  // why nothing can be done with a tile right now
  const notNow = (v) => (m().rolling ? 'The dice are still rolling.' : !v.mine ? 'It’s not your turn.' : v.phase === 'roll' ? 'Roll the dice first.' : 'Finish what you are doing first.');
  const canTrade = (v) => !m().pending && !m().rolling && !v.owe && !!TR.mode(v);
  function homeScreen(v) {
    const cards = v.cities ? v.cities.prog.length + v.cities.open.length : v.devs.length + v.newDevs.length;
    const others = v.cities ? v.cities.waiting.filter((k) => k !== v.seat) : [];
    const wait = v.mine && v.phase === 'discard' ? 'Waiting for others to give back cards' : v.phase === 'gold' ? (v.cities ? 'Waiting for cards to be picked' : 'Waiting for gold to be picked') : others.length ? `Waiting for ${esc(nameOf(others[0]))}` : '';
    const tiles = [
      { id: 'build', art: 'settlement', label: 'Build', on: true },
      { id: 'trade', art: 'trade', label: 'Trade', on: canTrade(v), n: TR.mode(v) === 'reply' ? 1 : TR.ready(v) },
      v.explorers && { id: 'voyage', art: 'caravel', label: 'Voyage', on: true },
      (v.cities || !v.explorers) && { id: 'cards', art: v.cities ? 'progress' : 'dev', label: v.cities ? 'Cards' : 'Dev Cards', on: true, n: cards },
      v.cities && { id: 'upgrades', art: 'metropolis', label: 'Upgrades', on: true },
      v.cities && { id: 'knights', art: 'knight', label: 'Knights', on: true },
      v.expansions.fishermen && { id: 'fish', art: 'fish', label: 'Fish', on: !busy(v) && (v.options.fish.length > 0 || v.boot), n: v.fish },
    ].filter(Boolean);
    return `${wait ? `<p class="wait-line">${wait}</p>` : ''}<div class="tiles n${tiles.length}">${tiles.map((t) =>
      `<button class="tile tile-${t.id}${t.on ? '' : ' off'}" data-open="${t.id}"${t.on ? '' : ' aria-disabled="true"'}>${BUILDART.html(t.art, m().you.color, pics)}<b>${t.label}</b>${t.n ? `<span class="count">${t.n}</span>` : ''}</button>`).join('')}</div>${canLook(v) ? '<button class="small quiet look-btn" data-look="1">Look around</button>' : ''}`;
  }
  const nav = (title) => `<div class="nav"><button class="back-btn" data-open="home" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><h2>${title}</h2></div>`;

  // ---- the Build screen: every piece with its cost, its points and how many are left -----
  const points = (n) => `${n} point${n === 1 ? '' : 's'}`;
  function buildItems(v, between) {
    const o = v.options, x = v.expansions, w = o.buildWhy || {};
    const piece = (id, label, worth) => ({ id, label, cost: COST[id], worth: points(worth), left: `${v.pieces[id]} left`, on: o.buildable[id] && (v.phase === 'main' || v.phase === 'special'), why: w[id] });
    const devWhy = !v.mine ? 'It’s not your turn.' : v.phase !== 'main' && v.phase !== 'special' ? notNow(v) : !v.devLeft ? 'No development cards are left.' : 'You need 1 wool, 1 grain, 1 ore.';
    return [
      !between && piece('road', 'Road', 0),
      !between && v.seafarers && piece('ship', 'Ship', 0),
      piece('settlement', 'Settlement', 1),
      (x.cities || !x.explorers) && piece('city', 'City', 2),
      !between && x.explorers && piece('port', 'Port', 2),
      !between && x.explorers && piece('caravel', 'Caravel', 0),
      !between && x.explorers && Object.assign(piece('settler', 'Settler', 0), { worth: 'Goes aboard' }),
      !between && x.explorers && Object.assign(piece('crew', 'Crew', 0), { worth: 'Goes aboard' }),
      !between && x.rivers && piece('bridge', 'Bridge', 0),
      x.cities && !between && { id: 'wall', label: 'City wall', cost: CITY_COST.wall, worth: 'Hold 2 more', left: `${v.pieces.wall} left`, on: !v.cities.why.wall, why: v.cities.why.wall },
      !x.cities && !x.explorers && { id: 'dev', label: 'Dev Card', cost: COST.dev, worth: '0 or 1 point', left: `${v.devLeft} left`, on: o.buyDev, why: devWhy },
      !between && v.seafarers && { id: 'moveShip', label: 'Move ship', cost: null, worth: 'Once a turn', left: '', on: o.moveShip && !busy(v), why: o.moveWhy },
      !between && x.raids && { id: 'fight', label: 'Fight raiders', cost: FIGHT, worth: `${RAID.trophies} for 1 point`, left: `${v.trophies} won`, on: o.fight && !busy(v), why: o.fightWhy },
    ].filter(Boolean);
  }
  // a cost as little resource cards; the ones you don't hold yet are hollow
  const costChips = (cost, hand) => (cost && total(cost) ? ALL.filter((r) => cost[r]).map((r) => `<span class="chip-res ${hand[r] >= cost[r] ? `res-${r}` : 'short'}" aria-label="${cost[r]} ${r}">${cost[r] > 1 ? `<b>${cost[r]}</b>` : ''}${ICON[r]}</span>`).join('') : '<span class="free">Free</span>');
  function buildScreen(v, between) {
    return `${between ? '' : nav('Build')}<div class="grid">${buildItems(v, between).map((it) =>
      `<button class="tile piece${it.on ? '' : ' off'}" data-build="${it.id}"${it.on ? '' : ' aria-disabled="true"'}>${BUILDART.html(it.id, m().you.color, pics)}<b>${it.label}</b>` +
      `<span class="cost">${costChips(it.cost, v.hand)}</span><span class="facts"><span>${it.worth}</span><span>${it.left}</span></span></button>`).join('')}</div>`;
  }

  // ---- the Dev Cards screen: your cards, two to a row; tap one to read and play it --------
  function cardsScreen(v) {
    const list = DEV.stacks(v.devs, v.newDevs);
    return `${nav('Dev Cards')}${list.length ? `<div class="grid cards">${list.map((c) =>
      `<button class="dev" data-card="${c.card}" data-fresh="${c.fresh ? 1 : ''}" aria-label="${DEV.CARDS[c.card].name}: read it">${DEV.html(c.card, { n: c.n, fresh: c.fresh, seafarers: v.seafarers })}</button>`).join('')}</div>`
      : `<div class="empty">${DEV.back()}<p>You have no development cards.</p></div>`}`;
  }

  $('body').addEventListener('click', (e) => {
    const b = e.target.closest('[data-look], [data-open], [data-build], [data-card], [data-do], [data-play], [data-read], [data-improve], [data-man], [data-sea]');
    if (!b) return;
    const v = S.m.view, d = b.dataset;
    if (d.look) { S.looking = true; draw(); return; }
    if (d.open) {
      if (d.open === 'trade') { if (canTrade(v)) { S.sheet = 'trade'; draw(); } else toast(busy(v) ? notNow(v) : 'You have no cards to trade.'); return; }
      if (d.open === 'fish') {
        if (busy(v)) { toast(notNow(v)); return; }
        if (!v.options.fish.length && !v.boot) { toast('You need at least 2 fish. They come from fishing grounds and the lake.'); return; }
        S.fishUse = null;
      }
      if (d.open === 'home' && TR.mode(v) === 'reply') S.later = TRADE.incoming(v).id;
      S.sheet = d.open === 'home' ? null : d.open;
      draw();
    } else if (d.build) {
      const it = buildItems(v, v.phase === 'special').find((x) => x.id === d.build);
      if (!it.on) toast(it.why || notNow(v));
      else if (it.id === 'dev') { act({ t: 'buyDev' }); buzz(15); }
      else send({ t: 'want', piece: it.id });
    } else if (d.improve) {
      const t = v.cities.tracks.find((x) => x.track === d.improve);
      if (t.on) { act({ t: 'improve', track: t.track }); buzz(20); } else toast(t.why || notNow(v));
    } else if (d.sea) {
      const why = v.explorers.why[d.sea];
      if (why || busy(v)) toast(why || notNow(v));
      else if (d.sea === 'wind') { act({ t: 'wind' }); buzz(20); } else send({ t: 'want', piece: d.sea });
    } else if (d.man) {
      if (v.cities.why[d.man]) toast(v.cities.why[d.man]); else send({ t: 'want', piece: d.man });
    } else if (d.card) openViewer(d.card, !!d.fresh, false, b.querySelector('.dc'));
    else if (d.play) act({ t: 'play', card: d.play });
    else if (d.read) openViewer(d.read, false, false, b.querySelector('.dc'));
    else if (d.do) { S.sheet = null; act({ t: d.do === 'pass' ? 'passBuild' : 'endTurn' }); }
  });

  // ---- the board on a TV: a touchpad for the view and for the piece being placed ---------
  const pad = TOUCH.create({ el: $('touchpad'), piece: $('touch-art'), send });
  // the player whose turn it is may move the view (not between turns, when others are building)
  const canLook = (v) => !!m().tv && !m().rolling && v.phase !== 'over' && v.phase !== 'special' && (v.phase === 'setup' ? v.actor === v.seat : v.mine || !!m().pending);
  let stepped = 0, stepKey = '';
  function drawTouch(v, pend, looking) {
    const on = !!pend || looking;
    $('touch').classList.toggle('hidden', !on);
    $('body').classList.toggle('touching', on);
    if (!on) { stepKey = ''; return; }
    const two = !!pend && canLook(v), view = looking || (two && S.looking);
    pad.aiming = !view;
    $('touchpad').classList.toggle('looking', view);
    const key = pend ? `${v.actor} ${pend.piece} ${pend.nth}` : 'look';
    if (key !== stepKey) { stepKey = key; stepped = performance.now(); }
    if (!pend) {
      fill($('touch-head'), nav('Look around'));
      fill($('touch-art'), EYE);
      fill($('touch-foot'), '<button class="big" data-touch="done">Done</button>');
      return;
    }
    const second = pend.nth === 2;
    const title = pend.piece === 'setup' ? (second ? 'Place a road beside it' : `Place a ${pend.first || 'settlement'}`) : placeTitle(v, pend);
    fill($('touch-head'), `<h3>${title}</h3>${two ? `<div class="touch-mode" role="group"><button data-touch="piece" aria-pressed="${!view}">Move piece</button><button data-touch="view" aria-pressed="${view}">Look around</button></div>` : ''}`);
    const id = pend.piece === 'setup' ? (second ? 'road' : pend.first || 'settlement') : pend.piece;
    fill($('touch-art'), view ? EYE : BUILDART.known(id) ? BUILDART.html(id, m().you.color, pics) : ARROWS);
    // pieces that must be placed can only go back a step; the second of two can be left out for some
    const btn = (id2, cls, text) => `<button class="${cls}" data-touch="${id2}">${text}</button>`;
    const free = v.phase === 'roadBuilding', other = pend.piece === 'ship' ? 'road' : 'ship';
    fill($('touch-foot'), `<div class="row">${second ? btn('back', 'big quiet', 'Back') : mustPlace(v, pend) ? '' : btn('cancel', 'big quiet', 'Cancel')}${second && pend.ready ? btn('confirm', 'big quiet', 'Finish') : ''}${btn('place', 'big', 'Place')}</div>` +
      (free ? `<div class="row">${v.seafarers && v.options.buildable[other] ? btn(`want-${other}`, 'small quiet', `Place a ${other} instead`) : ''}${btn('stop', 'small quiet', 'Stop building free roads')}</div>` : ''));
  }
  const EYE = '<svg viewBox="0 0 100 60" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 30q44-46 88 0-44 46-88 0z"/><circle cx="50" cy="30" r="12"/></g></svg>';
  const ARROWS = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 8v84M8 50h84M38 20l12-12 12 12M38 80l12 12 12-12M20 38 8 50l12 12M80 38l12 12-12 12" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  $('touch').addEventListener('click', (e) => {
    const b = e.target.closest('[data-touch]'), pend = m().pending;
    if (!b) return;
    e.stopPropagation();
    const d = b.dataset.touch;
    if (d === 'done') { S.looking = false; draw(); } else if (d === 'piece' || d === 'view') { S.looking = d === 'view'; draw(); }
    else if (d === 'stop') act({ t: 'endRoadBuilding' });
    else if (d.startsWith('want-')) send({ t: 'want', piece: d.slice(5) });
    else if (!pend || performance.now() - stepped < 350) return; // a double press can't put down the next piece too
    else if (d === 'place') { S.sheet = null; send({ t: 'place', piece: pend.piece, step: pend.nth }); buzz(15); }
    else if (d === 'confirm') { S.sheet = null; send({ t: 'confirm' }); buzz(15); }
    else if (d === 'cancel') send({ t: 'cancel' });
    else if (d === 'back') send({ t: 'cancel', step: 1 });
  });
  $('skip').addEventListener('click', () => { send({ t: 'skip' }); $('skip').classList.add('hidden'); });

  const placeTitle = (v, pend) => CP.PLACE[pend.piece] || VP.PLACE[pend.piece] || { setup: `Place a ${pend.first || 'settlement'} and a road`, robber: v.explorers ? 'Move your pirate' : v.seafarers ? 'Move the robber or the pirate' : 'Move the robber', moveShip: 'Move a ship', fight: 'Fight the raiders' }[pend.piece] || `Place a ${PIECE[pend.piece]}`;
  const mustPlace = (v, pend) => v.phase === 'setup' || pend.piece === 'robber' || pend.piece === 'camel' || v.phase === 'roadBuilding' || BOARD_TASKS.includes(pend.piece);

  // placing a piece: tapped on the board, then Confirm here
  function placeBox(v, pend) {
    const box = document.createElement('div');
    box.className = 'box place';
    const title = placeTitle(v, pend);
    const art = pend.piece === 'setup' ? pend.first || 'settlement' : BUILDART.PICTURE[pend.piece] || BUILDART.VOYAGE[pend.piece] ? pend.piece : null;
    box.innerHTML = `${art ? BUILDART.html(art, m().you.color, pics) : ''}<h3>${title}</h3>` +
      '<div class="row"><button class="big" id="p-confirm">Confirm</button><button class="big quiet" id="p-cancel">Cancel</button></div>';
    const ok = box.querySelector('#p-confirm');
    ok.disabled = !pend.ready;
    ok.addEventListener('click', () => { S.sheet = null; send({ t: 'confirm' }); buzz(15); });
    const cancel = box.querySelector('#p-cancel');
    const fixed = mustPlace(v, pend);
    // setup pieces, the robber and free roads must be placed: Cancel only clears the spot
    cancel.textContent = fixed ? 'Clear spot' : 'Cancel';
    cancel.disabled = fixed && !pend.ready && pend.step !== 'road';
    cancel.addEventListener('click', () => send({ t: 'cancel' }));
    if (v.phase === 'roadBuilding' && v.seafarers) {
      // a free piece can be a road or a ship
      const other = pend.piece === 'ship' ? 'road' : 'ship';
      if (v.options.buildable[other]) {
        const sw = document.createElement('button');
        sw.className = 'small quiet';
        sw.textContent = `Place a ${other} instead`;
        sw.addEventListener('click', () => send({ t: 'want', piece: other }));
        box.appendChild(sw);
      }
    }
    if (v.phase === 'roadBuilding') {
      const stop = document.createElement('button');
      stop.className = 'small quiet';
      stop.textContent = 'Stop building free roads';
      stop.addEventListener('click', () => act({ t: 'endRoadBuilding' }));
      box.appendChild(stop);
    }
    return box;
  }

  // a 7: give back half
  function discardBox(v) {
    const box = document.createElement('div');
    box.className = 'box';
    const chosen = total(S.discard);
    box.innerHTML = `<h3>Give back ${v.owe} cards</h3><p>${v.cities ? '' : 'You have more than 7 cards. '}Pick ${v.owe} to give back. (${chosen} of ${v.owe})</p>`;
    box.appendChild(steppers(S.discard, v.hand, () => draw()));
    const b = document.createElement('button');
    b.className = 'big';
    b.textContent = 'Give these back';
    b.disabled = chosen !== v.owe;
    b.addEventListener('click', () => act({ t: 'discard', cards: Object.assign({}, S.discard) }));
    box.appendChild(b);
    return box;
  }

  // Seafarers: gold pays any cards you like, from what the bank has
  function goldBox(v) {
    const box = document.createElement('div');
    box.className = 'box gold';
    const chosen = total(S.gold);
    const cards = `${v.gold} card${v.gold === 1 ? '' : 's'}`;
    box.innerHTML = v.cities && v.cities.aqueduct ? `<h3>Aqueduct: pick ${cards}</h3><p>Take any resource from the bank. (${chosen} of ${v.gold})</p>`
      : `<h3>Gold! Pick ${cards}</h3><p>A gold field pays any resource you like. (${chosen} of ${v.gold})</p>`;
    const cap = {};
    for (const r of RES) cap[r] = Math.min(v.bank[r], S.gold[r] + v.gold - chosen);
    box.appendChild(steppers(S.gold, cap, () => draw(), true));
    const b = document.createElement('button');
    b.className = 'big';
    b.textContent = 'Take these';
    b.disabled = chosen !== v.gold;
    b.addEventListener('click', () => { act({ t: 'pickGold', cards: Object.assign({}, S.gold) }); buzz(20); });
    box.appendChild(b);
    return box;
  }

  // the robber: pick who, then pick one of their face-down cards
  function stealBox(v) {
    const box = document.createElement('div');
    box.className = 'box';
    if (S.victim === null || !v.victims.some((x) => x.seat === S.victim)) {
      box.innerHTML = '<h3>Take a card from…</h3>';
      const row = document.createElement('div');
      row.className = 'col';
      for (const x of v.victims) {
        const b = document.createElement('button');
        b.className = 'big quiet';
        b.innerHTML = `${who(x.seat)} <small>${x.cards} card${x.cards === 1 ? '' : 's'}</small>`;
        b.addEventListener('click', () => { S.victim = x.seat; draw(); });
        row.appendChild(b);
      }
      box.appendChild(row);
      return box;
    }
    const x = v.victims.find((y) => y.seat === S.victim);
    box.innerHTML = `<h3>Pick one of ${esc(nameOf(x.seat))}’s cards</h3>`;
    const fan = document.createElement('div');
    fan.className = 'facedown';
    for (let i = 0; i < x.cards; i++) {
      const c = document.createElement('button');
      c.className = 'back';
      c.setAttribute('aria-label', `Card ${i + 1}`);
      c.addEventListener('click', () => { act({ t: 'steal', victim: x.seat, pick: i }); buzz(20); });
      fan.appendChild(c);
    }
    box.appendChild(fan);
    const back = document.createElement('button');
    back.className = 'small quiet';
    back.textContent = 'Pick someone else';
    back.addEventListener('click', () => { S.victim = null; draw(); });
    if (v.victims.length > 1) box.appendChild(back);
    return box;
  }

  // +/- for each resource. into: the counts being picked; max: a cap per resource (or null)
  function steppers(into, max, changed, quiet) {
    const wrap = document.createElement('div');
    wrap.className = 'steps';
    for (const r of max ? ALL.filter((x) => x in max && (max[x] || into[x] || (!COM.includes(x) && !('paper' in max)))) : RES) {
      const row = document.createElement('div');
      row.className = `step res-${r}`;
      const cap = max ? max[r] : 19;
      row.innerHTML = `<span class="ic">${ICON[r]}</span><span class="nm">${RES_NAME[r]}${max && !quiet ? ` <small>of ${max[r]}</small>` : ''}</span>`;
      const minus = document.createElement('button');
      minus.textContent = '−';
      minus.disabled = !into[r];
      minus.addEventListener('click', () => { into[r]--; changed(); });
      const n = document.createElement('b');
      n.textContent = into[r] || 0;
      const plus = document.createElement('button');
      plus.textContent = '+';
      plus.disabled = (into[r] || 0) >= cap;
      plus.addEventListener('click', () => { into[r] = (into[r] || 0) + 1; changed(); });
      row.append(minus, n, plus);
      wrap.appendChild(row);
    }
    return wrap;
  }

  // ---- fish: what they buy --------------------------------------------------------
  function fishBox(v) {
    const box = document.createElement('div');
    box.className = 'box sheet';
    const close = () => { S.sheet = null; draw(); };
    const head = (title) => {
      const h = document.createElement('div');
      h.className = 'sheet-head';
      h.innerHTML = `<h3>${title}</h3>`;
      const x = document.createElement('button');
      x.className = 'x';
      x.textContent = '✕';
      x.setAttribute('aria-label', 'Close');
      x.addEventListener('click', close);
      h.appendChild(x);
      box.appendChild(h);
    };
    head(S.fishUse === 'steal' ? 'Take a card from…' : S.fishUse === 'bank' ? 'Which card?' : S.fishUse === 'deck' ? 'Which deck?' : `Spend fish (you have ${v.fish} 🐟)`);
    const spend = (a) => { act(Object.assign({ t: 'fish' }, a)); buzz(20); S.fishUse = null; S.sheet = null; draw(); };
    const col = document.createElement('div');
    col.className = 'col';
    const button = (html, enabled, fn) => {
      const b = document.createElement('button');
      b.className = 'big quiet card-btn';
      b.innerHTML = html;
      b.disabled = !enabled;
      b.addEventListener('click', fn);
      col.appendChild(b);
    };
    if (S.fishUse === 'bank') box.appendChild(resourceRow((r) => v.bank[r] > 0, (r) => spend({ use: 'bank', res: r })));
    else if (S.fishUse === 'deck') {
      for (const t of window.CITIES.TRACK_IDS) button(`<b>${window.CITIES.TRACKS[t].name}</b>`, true, () => spend({ use: 'dev', deck: t }));
    } else if (S.fishUse === 'steal') {
      for (const x of v.options.fishFrom) button(`<span>${who(x.seat)} <small>${x.cards} card${x.cards === 1 ? '' : 's'}</small></span>`, true, () => spend({ use: 'steal', victim: x.seat }));
    } else {
      for (const u of Object.keys(FISH)) {
        if (u === 'dev' && v.explorers && !v.cities) continue; // (no development cards there)
        const says = u === 'dev' && v.cities ? ['A progress card', 'From the deck you pick.'] : u === 'robber' && v.explorers ? ['Send the pirates away', 'All but your own leave the board.'] : FISH[u];
        button(`<b>${FISH_COST[u]} 🐟  ${says[0]}</b><small>${says[1]}</small>`, v.options.fish.includes(u), () => {
          if (u === 'steal' || u === 'bank' || (u === 'dev' && v.cities)) { S.fishUse = u === 'dev' ? 'deck' : u; draw(); } else spend({ use: u });
        });
      }
      if (v.boot) {
        for (const k of v.options.bootTo) button(`<b>🥾 Give the old boot to ${who(k)}</b>`, true, () => { act({ t: 'passBoot', to: k }); buzz(20); });
        if (!v.options.bootTo.length) col.appendChild(Object.assign(document.createElement('p'), { className: 'note', textContent: 'You have the old boot, so you need 1 more point to win. You can give it to anyone with at least as many points as you.' }));
      }
    }
    box.appendChild(col);
    return box;
  }

  // a row of the five resources (or the kinds given) to tap; counts: how many of each are chosen
  function resourceRow(enabled, picked, kinds, counts) {
    const row = document.createElement('div');
    row.className = 'pickrow';
    for (const r of kinds || RES) {
      const b = document.createElement('button');
      b.className = `pick res-${r}`;
      b.innerHTML = `<span class="ic">${ICON[r]}</span><small>${RES_NAME[r]}</small>${counts && counts[r] ? `<b>${counts[r]}</b>` : ''}`;
      b.disabled = !enabled(r);
      b.addEventListener('click', () => picked(r));
      row.appendChild(b);
    }
    return row;
  }

  // ---- the hand ---------------------------------------------------------------------
  function drawHand(v) {
    // while trading, the cards laid on the table have left the hand, and a tap lays another
    const h = trading(v) ? TR.hand(v) : { left: v.hand, badge: {}, tap: false }, tag = h.tap ? 'button' : 'div';
    const card = (r) => `<${tag} class="card res-${r} ${h.left[r] ? '' : 'none'}"${h.tap ? ` data-res="${r}"` : ''}><span class="ic">${ICON[r]}</span><b>${h.left[r]}</b><small>${RES_NAME[r]}</small>${h.badge[r] ? `<span class="rate">${h.badge[r]}</span>` : ''}</${tag}>`;
    // the commodities stand in a smaller row under the resources
    fill($('hand'), RES.map(card).join('') + (v.cities ? `<div class="coms">${COM.map(card).join('')}</div>` : ''));
    // fish, coins, captured raiders and the old boot
    const x = v.expansions, goods = [];
    const good = (text, says) => goods.push(`<span class="good" aria-label="${says}">${text}</span>`);
    if (v.cities) goods.push(CP.strip(v));
    if (x.rivers || x.explorers) good(`🪙 ${v.coins}`, `${v.coins} coins`);
    if (x.raids) good(`🪓 ${v.trophies}`, `${v.trophies} raiders captured`);
    if (v.boot) good('🥾 Old boot', 'You have the old boot: 1 more point to win');
    if (v.win !== 10 && !v.cities) good(`🏆 ${v.win} to win`, `${v.win} points to win`);
    $('goods').classList.toggle('tight', !!v.cities && goods.length > 1); // more to show: the words give way to signs
    $('goods').innerHTML = goods.join('');
  }

  // ---- a development card opened up: in the middle, big, with its Play button underneath -----
  // S.view: { card, fresh, pick: null or the resources chosen so far, reveal: just bought, so it turns over }
  let viewKey = null, footKey = null;
  // from: the card tapped, which the big one grows out of
  function openViewer(card, fresh, reveal, from) {
    S.view = { card, fresh, pick: null, reveal: !!reveal };
    viewKey = footKey = null;
    drawViewer(S.m.view);
    BK.draw();
    const el = $('viewer-card').firstElementChild;
    if (!from || !el || !el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = from.getBoundingClientRect(), b = el.getBoundingClientRect();
    el.animate([{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2, .8, .3, 1)' });
  }
  function closeViewer() {
    if (!S.view) return;
    S.view = null;
    viewKey = footKey = null;
    $('viewer').classList.add('hidden');
    BK.draw();
  }

  function drawViewer(v) {
    if (!S.view) return;
    const list = v.cities ? CP.list(v).map((c) => Object.assign(c, { fresh: false })) : DEV.stacks(v.devs, v.newDevs);
    // the card may have just turned from new to playable, or be gone
    const now = list.find((c) => c.card === S.view.card && c.fresh === S.view.fresh) || list.find((c) => c.card === S.view.card);
    if (!now) { closeViewer(); return; }
    if (S.view.fresh !== now.fresh) footKey = null;
    S.view.fresh = now.fresh;
    $('viewer').classList.remove('hidden');
    const key = JSON.stringify([now, v.seafarers]);
    if (key !== viewKey) {
      viewKey = key;
      const card = (v.cities ? PROG : DEV).html(now.card, { full: true, n: now.n, fresh: now.fresh, seafarers: v.seafarers });
      $('viewer-card').innerHTML = S.view.reveal ? `<span class="dc-flip">${card}${v.cities ? PROG.back(window.CITIES.TRACK_OF[now.card]) : DEV.back()}</span>` : card;
      S.view.reveal = false;
    }
    drawViewerFoot(v);
  }

  // why the card in the middle can't be played right now
  function whyNot(v, card, fresh) {
    if (card === 'victoryPoint' || (v.cities && v.cities.open.includes(card))) return 'This card is counted automatically. It is never played.';
    if (v.cities) return v.cities.cardWhy[card];
    if (fresh) return 'Purchased this turn. This card may be played from your next turn.';
    if (!v.mine || v.phase === 'special') return 'This card may only be played during your turn.';
    if (v.phase === 'roll' && card !== 'knight') return 'Roll the dice before playing this card.';
    if (v.phase === 'roll' || v.phase === 'main') return 'Only 1 development card may be played per turn.';
    return 'Complete the current action first.';
  }

  function drawViewerFoot(v) {
    const { card, fresh, pick } = S.view;
    const can = v.cities ? v.cities.prog.includes(card) && !v.cities.cardWhy[card] && !m().rolling : !fresh && v.options.playable.includes(card);
    if (!can) S.view.pick = null;
    const key = JSON.stringify([card, fresh, can, S.view.pick, v.bank, v.cities && v.cities.aim[card], v.cities && v.hand, can ? '' : whyNot(v, card, fresh)]);
    if (key === footKey) return;
    footKey = key;
    const foot = $('viewer-foot');
    $('viewer').classList.toggle('picking', !!S.view.pick);
    foot.innerHTML = '';
    const line = (text) => foot.appendChild(Object.assign(document.createElement('p'), { textContent: text }));
    const button = (text, cls, fn) => {
      const b = Object.assign(document.createElement('button'), { className: cls, textContent: text });
      b.addEventListener('click', fn);
      foot.appendChild(b);
    };
    const play = (a) => { act(Object.assign({ t: v.cities ? 'progress' : 'play', card }, a)); buzz(20); S.sheet = null; closeViewer(); draw(); };
    if (!can) { line(whyNot(v, card, fresh)); return; }
    if (!pick) {
      button('Play', 'big', () => {
        // a progress card aimed at the board is placed there; some ask for a player or a card first
        if (v.cities && CP.onBoard(card)) { send({ t: 'want', piece: card }); buzz(20); S.sheet = null; closeViewer(); draw(); return; }
        if (v.cities && CP.ASKS.includes(card)) { S.view.pick = {}; drawViewerFoot(S.m.view); return; }
        if (card === 'yearOfPlenty' || card === 'monopoly') { S.view.pick = []; drawViewerFoot(S.m.view); } else play({});
      });
      return;
    }
    if (v.cities) {
      CP.ask(v, card, pick, foot, play, () => { footKey = null; drawViewerFoot(S.m.view); });
    } else if (card === 'monopoly') {
      line('Select 1 resource to collect from every other player.');
      foot.appendChild(resourceRow(() => true, (r) => play({ res: r })));
    } else {
      line(pick.length ? `First card: ${RES_NAME[pick[0]]} ${ICON[pick[0]]}. Select the second card.` : 'Select the first card.');
      foot.appendChild(resourceRow((r) => v.bank[r] > pick.filter((x) => x === r).length, (r) => {
        if (pick.length) { play({ res: pick[0], res2: r }); return; }
        S.view.pick = [r];
        drawViewerFoot(S.m.view);
      }));
    }
    button('Back', 'small quiet', () => { S.view.pick = pick.length ? [] : null; drawViewerFoot(S.m.view); });
  }

  // the ✕, or a tap beside the card, puts it back
  $('viewer').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!e.target.closest('.dc') && !e.target.closest('.viewer-foot')) closeViewer();
  });
  $('viewer-foot').addEventListener('click', (e) => e.stopPropagation()); // its buttons redraw themselves
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.view) closeViewer(); });

  // ---- the dice: drag them around, shake, and flick them up off the top -----------------
  const tray = $('tray');
  const dice = [$('die-a'), $('die-b'), $('die-c')]; // (the third: Cities & Knights' event die)
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const pips = (n) => Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n].includes(i) ? 'on' : ''}"></i>`).join('');
  function face(d, n) { d.innerHTML = pips(n); }
  face(dice[0], 5);
  face(dice[1], 3);
  let grab = null, thrown = false;
  function resetDice() {
    grab = null;
    thrown = false;
    tray.classList.remove('flying');
    const three = !dice[2].classList.contains('hidden');
    dice.forEach((d, i) => { d.style.transform = three ? `translate(${(i - 1) * 88}px, ${i === 1 ? 6 : 0}px) rotate(${[-8, 6, 12][i]}deg)` : `translate(${i ? 34 : -34}px, 0) rotate(${i ? 12 : -8}deg)`; });
  }
  resetDice();
  tray.addEventListener('pointerdown', (e) => {
    if (thrown || e.target.closest('button')) return;
    tray.setPointerCapture(e.pointerId);
    const r = tray.getBoundingClientRect();
    grab = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height * 0.55, pts: [{ x: e.clientX, y: e.clientY, t: performance.now() }], shakes: 0, lastDir: 0 };
    moveDice(e.clientX, e.clientY);
  });
  tray.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const now = performance.now();
    const prev = grab.pts[grab.pts.length - 1];
    grab.pts.push({ x: e.clientX, y: e.clientY, t: now });
    while (grab.pts.length > 2 && now - grab.pts[0].t > 90) grab.pts.shift();
    // a change of direction is a shake: rattle the faces and buzz a little
    const dir = Math.sign(e.clientX - prev.x + e.clientY - prev.y);
    if (dir && dir !== grab.lastDir && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) > 4) {
      grab.lastDir = dir;
      grab.shakes++;
      if (!(S.m.view.cities && S.m.view.cities.fixed)) for (const d of dice.slice(0, 2)) face(d, 1 + Math.floor(Math.random() * 6));
      buzz(8);
    }
    moveDice(e.clientX, e.clientY);
  });
  function moveDice(x, y) {
    const dx = x - grab.cx, dy = y - grab.cy;
    const spin = (grab.shakes * 37) % 360;
    dice[0].style.transform = `translate(${dx - 30}px, ${dy}px) rotate(${spin - 8}deg)`;
    dice[1].style.transform = `translate(${dx + 30}px, ${dy + 6}px) rotate(${-spin + 14}deg)`;
    dice[2].style.transform = `translate(${dx - 4}px, ${dy + 74}px) rotate(${spin + 5}deg)`;
  }
  const release = (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const a = grab.pts[0], b = grab.pts[grab.pts.length - 1];
    const dt = Math.max(1, b.t - a.t);
    const vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt; // px per ms
    const speed = Math.hypot(vx, vy);
    const g = grab;
    grab = null;
    // a quick flick upward throws them; anything else drops them back in the tray
    if (vy < -0.6 && speed > 0.7) {
      throwDice(Math.min(1, speed / 3), Math.max(-1, Math.min(1, vx / speed)), g, b);
    } else resetDice();
  };
  tray.addEventListener('pointerup', release);
  tray.addEventListener('pointercancel', () => { grab = null; resetDice(); });
  function throwDice(power, angle, g, at) {
    thrown = true;
    tray.classList.add('flying');
    const dx = at.x - g.cx + angle * 240;
    dice[0].style.transform = `translate(${dx - 30}px, -110vh) rotate(${520 + Math.random() * 200}deg)`;
    dice[1].style.transform = `translate(${dx + 30}px, -112vh) rotate(${-480 - Math.random() * 200}deg)`;
    dice[2].style.transform = `translate(${dx}px, -106vh) rotate(${420 + Math.random() * 200}deg)`;
    buzz(30);
    send({ t: 'throw', power, angle });
    catchDropped();
  }
  // a throw lost on the way (a dropped connection): give the dice back
  function catchDropped() {
    setTimeout(() => { if (thrown && S.m && S.m.view && S.m.view.options.roll) { resetDice(); draw(); } }, 3500);
  }
  $('tray-roll').addEventListener('click', () => {
    if (thrown) return;
    thrown = true;
    tray.classList.add('flying');
    dice[0].style.transform = 'translate(-30px, -110vh) rotate(560deg)';
    dice[1].style.transform = 'translate(30px, -112vh) rotate(-520deg)';
    dice[2].style.transform = 'translate(0, -106vh) rotate(440deg)';
    send({ t: 'throw', power: 0.6, angle: 0 });
    catchDropped();
  });

  // ---- start ----------------------------------------------------------------------
  let rejoin = false;
  try { rejoin = sessionStorage.getItem('settlers-joined') === '1'; } catch (e) { /* fine */ }
  // a phone that already joined this game (a reload, a dropped connection) goes straight back in
  if (rejoin && PHONE.name()) join();
  else show('join');
})();
