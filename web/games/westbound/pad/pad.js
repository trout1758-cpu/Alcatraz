// Westbound — the phone: your hand of cards and your choices. The map is on the shared screen;
// this page never shows a map. Pieces are placed by tapping the map, then Confirm here; with
// the board on a TV (m.tv) this phone is a touchpad that moves the view and the pieces (touch.js).
// The resource cards always stay across the top; only the middle of the screen changes.
// Nothing on the phone explains the shared screen or sends people to it (Nathan's wish).
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const { RES, KINDS, COST, FUEL, STRIDE } = window.RULES;
  const ICON = { wood: '🌲', coal: '🪨', cattle: '🐄', grain: '🌾', ore: '⛏️', gold: '🪙' };
  const RES_NAME = { wood: 'Lumber', coal: 'Coal', cattle: 'Cattle', grain: 'Grain', ore: 'Ore', gold: 'Gold' };
  const CARDS = window.RAILCARDS, BUILDART = window.BUILDART;
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const total = (c) => KINDS.reduce((n, r) => n + ((c && c[r]) || 0), 0);
  const zero = () => Object.fromEntries(RES.map((x) => [x, 0]));

  const S = {
    ws: null, lastMsg: 0, rejected: false, joined: false,
    m: null,          // the last lobby or state message
    sheet: null,      // what the middle shows instead of the action tiles: 'build', 'move', 'cards' or 'trade'
    view: null,       // the Development card opened up to read (see openViewer)
    discard: zero(),
    victim: null,     // steal: who
    looking: false,   // on a TV: the touchpad moves the view, not the piece
    later: null,      // an offer put aside with Back, to look at something else first: its id
  };

  // ---- connection ----------------------------------------------------------------
  function connect() {
    if (S.rejected) return;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${PHONE.query('westbound')}`);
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
  // the shared screen updated its games while this page was open: load the page again so the two match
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
    // Wi-Fi can drop without closing the socket: the shared screen sends something every second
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
    if (!v.owe) S.discard = zero();
    if (v.phase !== 'steal') S.victim = null;
    // looking about ends with the turn, and with each piece put down
    if (!canLook(v) || (prev && JSON.stringify(prev.pending) !== JSON.stringify(m.pending))) S.looking = false;
    if (prev && prev.view.mine !== v.mine && v.mine) { buzz([30, 60, 30]); S.sheet = v.options.passBuild ? 'build' : null; }
    else if (prev && prev.view.options.passBuild && !v.options.passBuild) S.sheet = null; // done building
    if (prev && v.offers.some((o) => !prev.view.offers.some((p) => p.id === o.id) && o.from !== v.seat)) {
      buzz(25);
      if (!v.mine) { S.sheet = null; closeViewer(); } // someone is waiting for an answer
    } else if (prev && answers > TR.ready(prev.view)) buzz(25);
    // something needs doing: the card being read goes back in the hand
    const busy = (x) => !!(x && (x.view.owe || x.view.phase === 'over' || (x.view.mine && ['outlaw', 'steal', 'track'].includes(x.view.phase))));
    if (S.view && busy(m) && !busy(prev)) closeViewer();
    draw();
    // a card you just bought turns over in front of you
    if (prev && v.mine && ['main', 'extra'].includes(v.phase) && v.newDevs.length > prev.view.newDevs.length) {
      const had = prev.view.newDevs.slice();
      const got = v.newDevs.find((c) => { const i = had.indexOf(c); if (i < 0) return true; had.splice(i, 1); return false; });
      if (got) openViewer(got, true, true);
    }
  }

  function nameOf(seat) { const n = S.m.names[seat]; return n ? n.name : 'Someone'; }
  function colorOf(seat) { const n = S.m.names[seat]; return n ? n.color : '#888'; }
  const who = (seat) => `<span class="who"><span class="dot" style="background:${esc(colorOf(seat))}"></span>${esc(nameOf(seat))}</span>`;

  // whose turn it is, and nothing more
  function status(v) {
    if (v.phase === 'over') return v.winner === v.seat ? 'You win!' : `${nameOf(v.winner)} wins`;
    if (v.extra) return v.mine ? 'You may build' : `${nameOf(v.actor)} may build`;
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
  // From then on they show even while the shared screen is away; one that fails is tried again until it comes.
  const pics = {}; // file -> an address inside this page
  const asked = new Set();
  function preload(color) {
    for (const f of BUILDART.files(color)) if (!asked.has(f)) { asked.add(f); fetchPic(f, 1000); }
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
    const rolling = v.options.roll && !v.owe && !pend && !m().rolling && S.sheet !== 'cards';
    $('tray').classList.toggle('hidden', !rolling);
    $('body').classList.toggle('rolling', !!rolling);
    if (!rolling) resetDice();
    let shown = '', box = null, html = '', end = '';
    if (v.phase === 'over') { shown = 'over'; html = `<div class="box win"><h2>${v.winner === v.seat ? 'You win!' : `${esc(nameOf(v.winner))} wins!`}</h2></div>`; }
    else if (v.owe) { shown = 'owe'; box = discardBox(v); }
    else if (pend && m().tv) { shown = 'aim'; }
    else if (pend) { shown = 'place'; box = placeBox(v, pend); }
    else if (S.looking) { shown = 'look'; }
    else if (v.mine && v.phase === 'steal') { shown = 'steal'; box = stealBox(v); }
    else if (rolling) {
      shown = 'roll';
      if (Object.values(v.options.cards).some((why) => !why)) html = '<div class="pre-roll"><button class="small" data-open="cards">Play a card first</button></div>';
    } else if (trading(v)) { shown = 'trade'; drawTrade(v); }
    drawTouch(v, shown === 'aim' ? pend : null, shown === 'look');
    if (shown !== 'trade') { tradeKey = null; if (box) fillWith(p, box); else fill(p, html); }

    if (shown) fill(main, '');
    else if (S.sheet === 'build') { shown = 'build'; fill(main, buildScreen(v)); }
    else if (S.sheet === 'move') { shown = 'move'; fill(main, moveScreen(v)); }
    else if (S.sheet === 'rebuild') { shown = 'rebuild'; fill(main, rebuildScreen(v)); }
    else if (S.sheet === 'cards') { shown = 'cards'; fill(main, cardsScreen(v)); }
    else {
      shown = 'home';
      fill(main, homeScreen(v));
      if (v.options.endTurn) end = '<button class="big" data-do="end">End turn</button>';
    }
    if (v.options.passBuild && ['home', 'build', 'cards', 'move', 'rebuild'].includes(shown)) end = '<button class="big" data-do="pass">Done building</button>';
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

  // ---- the playbook and the tutorial: book.js draws them ----------------------------------------
  const BK = BOOK.create({
    message: () => (['wait', 'game'].includes(S.screen) ? S.m : null), fill, nav: (t) => nav(t), chips: (cost) => `<span class="cost">${costChips(cost, cost)}</span>`,
    sheet: () => (S.view ? 'card' : trading(S.m.view) ? 'trade' : S.sheet),
    offer: (v) => { const o = TRADE.incoming(v); return !!o && !o.answers[v.seat]; },
    art: (id) => BUILDART.html(id, S.m && S.m.you ? S.m.you.color : '#2f6fd6', pics),
  });

  // ---- the action tiles --------------------------------------------------------------
  const busy = (v) => !!m().pending || !!m().rolling || !!v.owe || v.phase !== 'main' || !v.mine;
  // why nothing can be done with a tile right now
  const notNow = (v) => (m().rolling ? 'The dice are still rolling.' : !v.mine ? 'It’s not your turn.' : v.extra ? 'You can only build and buy cards now.' : v.phase === 'roll' ? 'Roll the dice first.' : 'Finish what you are doing first.');
  const canTrade = (v) => !m().pending && !m().rolling && !v.owe && !!TR.mode(v);
  function homeScreen(v) {
    const wait = v.mine && v.phase === 'discard' ? 'Waiting for others to give back cards' : '';
    const tiles = [
      { id: 'build', art: 'rail', label: 'Build', on: true },
      { id: 'move', art: 'move', label: 'Move', on: v.units.length > 0 },
      { id: 'trade', art: 'trade', label: 'Trade', on: canTrade(v), n: TR.mode(v) === 'reply' ? 1 : TR.ready(v) },
      { id: 'cards', art: 'dev', label: 'Cards', on: true, n: v.devs.length + v.newDevs.length },
    ];
    return `${wait ? `<p class="wait-line">${wait}</p>` : ''}<div class="tiles n${tiles.length}">${tiles.map((t) =>
      `<button class="tile tile-${t.id}${t.on ? '' : ' off'}" data-open="${t.id}"${t.on ? '' : ' aria-disabled="true"'}>${BUILDART.html(t.art, m().you.color, pics)}<b>${t.label}</b>${t.n ? `<span class="count">${t.n}</span>` : ''}</button>`).join('')}</div>${canLook(v) ? '<button class="small quiet look-btn" data-look="1">Look around</button>' : ''}`;
  }
  const nav = (title) => `<div class="nav"><button class="back-btn" data-open="home" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><h2>${title}</h2></div>`;

  // ---- the Build screen: every piece with its cost and how many are left ------------------
  function buildItems(v) {
    const { build, why, buyDev } = v.options, on = !m().rolling, reason = (id) => (m().rolling ? notNow(v) : why[id]);
    const here = (kind) => v.units.filter((u) => u.kind === kind).length;
    return [
      { id: 'rail', label: 'Rail', cost: COST.rail, left: `${v.rails} left`, on: on && build.rail, why: reason('rail') },
      { id: 'settler', label: 'Settler', cost: COST.settler, left: v.closed ? 'No open cities' : `${v.cities} cities to found`, on: on && build.settler, why: reason('settler') },
      { id: 'train', label: 'Train', cost: COST.train, left: here('train') < window.RULES.MOST ? `You have ${here('train')} of ${window.RULES.MOST}` : 'Rebuild one', on: on && build.train, why: reason('train') },
      { id: 'dev', label: 'Development Card', cost: COST.dev, left: `${v.devLeft} left`, on: on && buyDev, why: reason('dev') },
    ];
  }
  // a cost as little resource cards; the ones you don't hold yet are hollow
  const costChips = (cost, hand) => (cost && total(cost) ? KINDS.filter((r) => cost[r]).map((r) => `<span class="chip-res ${hand[r] >= cost[r] ? `res-${r}` : 'short'}" aria-label="${cost[r]} ${r}">${cost[r] > 1 ? `<b>${cost[r]}</b>` : ''}${ICON[r]}</span>`).join('') : '<span class="free">Free</span>');
  function buildScreen(v) {
    return `${nav('Build')}<div class="grid">${buildItems(v).map((it) =>
      `<button class="tile piece${it.on ? '' : ' off'}" data-build="${it.id}"${it.on ? '' : ' aria-disabled="true"'}>${BUILDART.html(it.id, m().you.color, pics)}<b>${it.label}</b>` +
      `<span class="cost">${costChips(it.cost, v.hand)}</span><span class="facts"><span>${it.left}</span></span></button>`).join('')}</div>`;
  }

  // ---- the Move screen: your trains and settlers, where each one is and how far it goes ----
  const spots = (n) => `${n} spot${n === 1 ? '' : 's'}`;
  function moveScreen(v) {
    const now = v.mine && v.phase === 'main' && !m().rolling;
    return `${nav('Move')}<div class="units">${v.units.map((u) => {
      const on = now && u.can, fuel = FUEL[u.kind];
      return `<button class="unit${on ? '' : ' off'}" data-unit="${u.id}"${on ? '' : ' aria-disabled="true"'}>${BUILDART.html(u.kind, m().you.color, pics)}<span><b>${u.kind === 'train' ? 'Train' : 'Settler'} ${esc(u.where)}</b>` +
        `<small>${u.left ? `${spots(u.left)} left, then ` : ''}1 ${ICON[fuel]} for ${spots(STRIDE)}</small></span></button>`;
    }).join('')}</div>`;
  }

  // both trains are out: one is taken off the map and built again somewhere else
  function rebuildScreen(v) {
    return `${nav('Rebuild a train')}<div class="units">${v.units.filter((u) => u.kind === 'train').map((u) =>
      `<button class="unit" data-rebuild="${u.id}">${BUILDART.html('train', m().you.color, pics)}<span><b>Train ${esc(u.where)}</b><small>Take it off the map and build it again</small></span></button>`).join('')}</div>`;
  }

  // ---- the Cards screen: your cards, two to a row; tap one to read and play it --------------
  function cardsScreen(v) {
    const list = CARDS.stacks(v.devs, v.newDevs);
    return `${nav('Cards')}${list.length ? `<div class="grid cards">${list.map((c) =>
      `<button class="dev" data-card="${c.card}" data-fresh="${c.fresh ? 1 : ''}" aria-label="${CARDS.CARDS[c.card].name}: read it">${CARDS.html(c.card, { n: c.n, fresh: c.fresh })}</button>`).join('')}</div>`
      : `<div class="empty">${CARDS.back()}<p>You have no Development cards.</p></div>`}`;
  }

  $('body').addEventListener('click', (e) => {
    const b = e.target.closest('[data-look], [data-open], [data-build], [data-card], [data-do], [data-play], [data-read], [data-unit], [data-rebuild]');
    if (!b) return;
    const v = S.m.view, d = b.dataset;
    if (d.look) { S.looking = true; draw(); return; }
    if (d.open) {
      if (d.open === 'trade') { if (canTrade(v)) { S.sheet = 'trade'; draw(); } else toast(busy(v) ? notNow(v) : 'You have no cards to trade.'); return; }
      if (d.open === 'move' && !v.units.length) { toast('You have no trains or settlers.'); return; }
      if (d.open === 'home' && TR.mode(v) === 'reply') S.later = TRADE.incoming(v).id;
      S.sheet = d.open === 'home' ? null : d.open;
      draw();
    } else if (d.build) {
      const it = buildItems(v).find((x) => x.id === d.build);
      if (!it.on) toast(it.why || notNow(v));
      else if (it.id === 'dev') { act({ t: 'buyDev' }); buzz(15); }
      else if (it.id === 'train' && v.units.filter((u) => u.kind === 'train').length >= window.RULES.MOST) { S.sheet = 'rebuild'; draw(); }
      else send({ t: 'want', piece: it.id });
    } else if (d.rebuild) send({ t: 'want', piece: 'train', unit: Number(d.rebuild) });
    else if (d.unit) {
      const u = v.units.find((x) => x.id === Number(d.unit));
      if (!m().rolling && u.can) send({ t: 'want', piece: 'move', unit: u.id }); else toast(m().rolling ? notNow(v) : u.why);
    } else if (d.card) openViewer(d.card, !!d.fresh, false, b.querySelector('.dc'));
    else if (d.play) act({ t: 'play', card: d.play });
    else if (d.read) openViewer(d.read, false, false, b.querySelector('.dc'));
    else if (d.do) { S.sheet = null; act({ t: d.do === 'pass' ? 'passBuild' : 'endTurn' }); }
  });

  // ---- the board on a TV: a touchpad for the view and for the piece being placed ---------
  const pad = TOUCH.create({ el: $('touchpad'), piece: $('touch-art'), send });
  // the player whose turn it is may move the view
  const canLook = (v) => !!m().tv && !m().rolling && v.phase !== 'over' && !v.extra && (v.phase === 'setup' ? v.actor === v.seat : v.mine || !!m().pending);
  let stepped = 0, stepKey = '';
  function drawTouch(v, pend, looking) {
    const on = !!pend || looking;
    $('touch').classList.toggle('hidden', !on);
    $('body').classList.toggle('touching', on);
    if (!on) { stepKey = ''; return; }
    const two = !!pend && canLook(v), view = looking || (two && S.looking);
    pad.aiming = !view;
    $('touchpad').classList.toggle('looking', view);
    const key = pend ? `${v.actor} ${pend.piece} ${v.cities} ${v.rails}` : 'look';
    if (key !== stepKey) { stepKey = key; stepped = performance.now(); }
    if (!pend) {
      fill($('touch-head'), nav('Look around'));
      fill($('touch-art'), EYE);
      fill($('touch-foot'), '<button class="big" data-touch="done">Done</button>');
      return;
    }
    const title = placeTitle(pend);
    fill($('touch-head'), `<h3>${title}</h3>${two ? `<div class="touch-mode" role="group"><button data-touch="piece" aria-pressed="${!view}">Move piece</button><button data-touch="view" aria-pressed="${view}">Look around</button></div>` : ''}`);
    const id = pend.piece === 'move' ? pend.what : pend.piece;
    fill($('touch-art'), view ? EYE : BUILDART.PICTURE[id] ? BUILDART.html(id, m().you.color, pics) : ARROWS);
    // pieces that must be placed have no Cancel
    const btn = (id2, cls, text) => `<button class="${cls}" data-touch="${id2}">${text}</button>`;
    fill($('touch-foot'), `<div class="row">${mustPlace(v, pend) ? '' : btn('cancel', 'big quiet', 'Cancel')}${btn('place', 'big', 'Place')}</div>${v.phase === 'track' ? `<div class="row">${btn('stop', 'small quiet', 'Stop laying free rails')}</div>` : ''}`);
  }
  const EYE = '<svg viewBox="0 0 100 60" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 30q44-46 88 0-44 46-88 0z"/><circle cx="50" cy="30" r="12"/></g></svg>';
  const ARROWS = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 8v84M8 50h84M38 20l12-12 12 12M38 80l12 12 12-12M20 38 8 50l12 12M80 38l12 12-12 12" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  $('touch').addEventListener('click', (e) => {
    const b = e.target.closest('[data-touch]'), pend = m().pending;
    if (!b) return;
    e.stopPropagation();
    const d = b.dataset.touch;
    if (d === 'done') { S.looking = false; draw(); } else if (d === 'piece' || d === 'view') { S.looking = d === 'view'; draw(); }
    else if (d === 'stop') act({ t: 'endTrack' });
    else if (!pend || performance.now() - stepped < 350) return; // a double press can't put down the next piece too
    else if (d === 'place') { S.sheet = null; send({ t: 'place', piece: pend.piece }); buzz(15); }
    else if (d === 'cancel') send({ t: 'cancel' });
  });
  $('skip').addEventListener('click', () => { send({ t: 'skip' }); $('skip').classList.add('hidden'); });

  const placeTitle = (pend) => ({ city: 'Place a city', rail: 'Lay a rail', settler: 'Place a settler', train: 'Place a train', outlaw: 'Move the outlaw', move: `Move the ${pend.what}` }[pend.piece]);
  const mustPlace = (v, pend) => v.phase === 'setup' || pend.piece === 'outlaw' || v.phase === 'track';

  // placing a piece: tapped on the board, then Confirm here
  function placeBox(v, pend) {
    const box = document.createElement('div');
    box.className = 'box place';
    const art = pend.piece === 'move' ? pend.what : pend.piece;
    // what a move costs, once its end is picked
    const c = pend.cost, fare = !c ? '' : [c.fuel && `${c.fuel} ${ICON[FUEL[pend.what]]}`, c.gold && `${c.gold} 🪙`].filter(Boolean).join('  +  ') || 'Free';
    box.innerHTML = `${BUILDART.PICTURE[art] ? BUILDART.html(art, m().you.color, pics) : ''}<h3>${placeTitle(pend)}</h3>${pend.piece === 'move' ? `<p class="fare">${fare}</p>` : ''}` +
      '<div class="row"><button class="big" id="p-confirm">Confirm</button><button class="big quiet" id="p-cancel">Cancel</button></div>';
    const ok = box.querySelector('#p-confirm');
    ok.disabled = !pend.ready;
    ok.addEventListener('click', () => { S.sheet = null; send({ t: 'confirm' }); buzz(15); });
    const cancel = box.querySelector('#p-cancel');
    const fixed = mustPlace(v, pend);
    // setup pieces, the outlaw and free rails must be placed: Cancel only clears the spot
    cancel.textContent = fixed ? 'Clear spot' : 'Cancel';
    cancel.disabled = fixed && !pend.ready;
    cancel.addEventListener('click', () => send({ t: 'cancel' }));
    if (v.phase === 'track') {
      const stop = document.createElement('button');
      stop.className = 'small quiet';
      stop.textContent = 'Stop laying free rails';
      stop.addEventListener('click', () => act({ t: 'endTrack' }));
      box.appendChild(stop);
    }
    return box;
  }

  // a 7: give back half
  function discardBox(v) {
    const box = document.createElement('div');
    box.className = 'box';
    const chosen = total(S.discard);
    box.innerHTML = `<h3>Give back ${v.owe} cards</h3><p>You have more than 7 cards. Pick ${v.owe} to give back. (${chosen} of ${v.owe})</p>`;
    box.appendChild(steppers(S.discard, v.hand, () => draw()));
    const b = document.createElement('button');
    b.className = 'big';
    b.textContent = 'Give these back';
    b.disabled = chosen !== v.owe;
    b.addEventListener('click', () => act({ t: 'discard', cards: Object.assign({}, S.discard) }));
    box.appendChild(b);
    return box;
  }

  // the outlaw: pick who, then pick one of their face-down cards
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

  // +/- for each resource. into: the counts being picked; max: a cap for each
  function steppers(into, max, changed) {
    const wrap = document.createElement('div');
    wrap.className = 'steps';
    for (const r of RES) {
      const row = document.createElement('div');
      row.className = `step res-${r}`;
      row.innerHTML = `<span class="ic">${ICON[r]}</span><span class="nm">${RES_NAME[r]} <small>of ${max[r]}</small></span>`;
      const minus = document.createElement('button');
      minus.textContent = '−';
      minus.disabled = !into[r];
      minus.addEventListener('click', () => { into[r]--; changed(); });
      const n = document.createElement('b');
      n.textContent = into[r] || 0;
      const plus = document.createElement('button');
      plus.textContent = '+';
      plus.disabled = (into[r] || 0) >= max[r];
      plus.addEventListener('click', () => { into[r] = (into[r] || 0) + 1; changed(); });
      row.append(minus, n, plus);
      wrap.appendChild(row);
    }
    return wrap;
  }

  // a row of the five resources to tap
  function resourceRow(enabled, picked) {
    const row = document.createElement('div');
    row.className = 'pickrow';
    for (const r of RES) {
      const b = document.createElement('button');
      b.className = `pick res-${r}`;
      b.innerHTML = `<span class="ic">${ICON[r]}</span><small>${RES_NAME[r]}</small>`;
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
    fill($('hand'), KINDS.map(card).join(''));
    fill($('goods'), `<span class="good">📦 ${v.delivered} of ${v.goods} delivered</span><span class="good">🚂 ${v.ready} ready to deliver</span>`);
  }

  // ---- a Development card opened up: in the middle, big, with its Play button underneath -----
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
    const list = CARDS.stacks(v.devs, v.newDevs);
    // the card may have just turned from new to playable, or be gone
    const now = list.find((c) => c.card === S.view.card && c.fresh === S.view.fresh) || list.find((c) => c.card === S.view.card);
    if (!now) { closeViewer(); return; }
    if (S.view.fresh !== now.fresh) footKey = null;
    S.view.fresh = now.fresh;
    $('viewer').classList.remove('hidden');
    const key = JSON.stringify(now);
    if (key !== viewKey) {
      viewKey = key;
      const card = CARDS.html(now.card, { full: true, n: now.n, fresh: now.fresh });
      $('viewer-card').innerHTML = S.view.reveal ? `<span class="dc-flip">${card}${CARDS.back()}</span>` : card;
      S.view.reveal = false;
    }
    drawViewerFoot(v);
  }

  function drawViewerFoot(v) {
    const { card, fresh, pick } = S.view;
    const why = fresh ? 'Purchased this turn. This card may be played from your next turn.' : m().rolling ? 'The dice are still rolling.' : v.options.cards[card], can = !why;
    if (!can) S.view.pick = null;
    const key = JSON.stringify([card, fresh, can, S.view.pick, v.bank, v.units, why]);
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
    const play = (a) => { act(Object.assign({ t: 'play', card }, a)); buzz(20); S.sheet = null; closeViewer(); draw(); };
    if (!can) { line(why); return; }
    const movers = v.units.filter((u) => u.kind === (card === 'scout' ? 'settler' : 'train'));
    if (!pick) {
      button('Play', 'big', () => {
        if (card === 'mineralRights' || card === 'nativeSupport' || (card === 'scout' && movers.length) || (card === 'rightOfWay' && movers.length > 1)) { S.view.pick = []; drawViewerFoot(S.m.view); } else play(card === 'scout' ? { gold: true } : {});
      });
      return;
    }
    if (card === 'nativeSupport') {
      line('Which number?');
      const row = foot.appendChild(Object.assign(document.createElement('div'), { className: 'numbers' }));
      for (let n = 2; n <= 12; n++) {
        const b = row.appendChild(Object.assign(document.createElement('button'), { className: `small${n === 6 || n === 8 ? ' hot' : ''}`, textContent: n }));
        b.addEventListener('click', () => play({ sum: n }));
      }
    } else if (card === 'scout' || card === 'rightOfWay') {
      line(card === 'scout' ? 'Move a settler, or take the gold?' : 'Which train?');
      for (const u of movers) button(`${card === 'scout' ? 'Settler' : 'Train'} ${u.where}`, 'big quiet', () => play({ unit: u.id }));
      if (card === 'scout') button(`Take ${window.RULES.CARD.scoutGold} gold`, 'big quiet', () => play({ gold: true }));
    } else {
      line(pick.length ? `First card: ${RES_NAME[pick[0]]} ${ICON[pick[0]]}. Pick the second card.` : 'Pick the first card.');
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
  const dice = [$('die-a'), $('die-b')];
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
    dice.forEach((d, i) => { d.style.transform = `translate(${i ? 34 : -34}px, 0) rotate(${i ? 12 : -8}deg)`; });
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
      for (const d of dice) face(d, 1 + Math.floor(Math.random() * 6));
      buzz(8);
    }
    moveDice(e.clientX, e.clientY);
  });
  function moveDice(x, y) {
    const dx = x - grab.cx, dy = y - grab.cy;
    const spin = (grab.shakes * 37) % 360;
    dice[0].style.transform = `translate(${dx - 30}px, ${dy}px) rotate(${spin - 8}deg)`;
    dice[1].style.transform = `translate(${dx + 30}px, ${dy + 6}px) rotate(${-spin + 14}deg)`;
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
    send({ t: 'throw', power: 0.6, angle: 0 });
    catchDropped();
  });

  // ---- start ----------------------------------------------------------------------
  let rejoin = false;
  try { rejoin = sessionStorage.getItem('settlers-joined') === '1'; } catch (e) { /* fine */ }
  // a phone that already joined (a reload, a dropped connection, or the lobby switching over from
  // the island: the same key) goes straight back in
  if (rejoin && PHONE.name()) join();
  else show('join');
})();
