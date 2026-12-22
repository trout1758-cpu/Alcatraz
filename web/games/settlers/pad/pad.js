// Settlers — the phone: your hand of cards and your choices. The board is on the tablet;
// this page never shows a map. Pieces are placed by tapping the tablet, then Confirm here.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const { RES, COST, FISH_COST, FIGHT, COINS, RAID } = window.RULES;
  const ICON = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛰️' };
  const RES_NAME = { wood: 'Wood', brick: 'Brick', wool: 'Wool', grain: 'Grain', ore: 'Ore' };
  const DEV = window.DEVCARDS, BUILDART = window.BUILDART;
  const PIECE = { road: 'road', settlement: 'settlement', city: 'city', robber: 'robber', ship: 'ship', bridge: 'bridge', camel: 'camel' };
  // what fish buy: name and what happens
  const FISH = {
    robber: ['Send the robber home', 'He goes back to the desert or the lake.'],
    steal: ['Take a card', 'A random card from a player you pick.'],
    bank: ['Any card from the bank', 'You pick which.'],
    road: ['A free road', 'Place it on the tablet.'],
    dev: ['A development card', 'You can play it from your next turn.'],
  };
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cardsText = (c) => RES.filter((r) => c && c[r]).map((r) => `${c[r]} ${ICON[r]}`).join(' ') || 'nothing';
  const total = (c) => RES.reduce((n, r) => n + ((c && c[r]) || 0), 0);
  const costText = (c) => RES.filter((r) => c[r]).map((r) => `${c[r] > 1 ? c[r] : ''}${ICON[r]}`).join('');
  const zero = () => ({ wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 });

  const S = {
    ws: null, lastMsg: 0, rejected: false, joined: false,
    m: null,          // the last lobby or state message
    sheet: null,      // an open sheet: 'trade', 'bank' or 'fish'
    trade: null,      // { give, get, to:Set, counter: offer id or null }
    bank: { give: null },
    view: null,       // the development card opened up to read (see openViewer)
    discard: zero(),
    gold: zero(),     // gold picks (Seafarers)
    victim: null,     // steal: who
    fishUse: null,    // the fish sheet: 'steal' or 'bank' while picking who or what
    hidden: new Set(),// offers this phone chose to ignore
  };

  // ---- connection ----------------------------------------------------------------
  function connect() {
    if (S.rejected) return;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${PHONE.query('settlers')}`);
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
      else showMsg('Can’t join', 'The tablet didn’t let this phone in.');
      if (S.ws) S.ws.close();
      return;
    }
    if (m.t === 'oops') { toast(m.why); if (thrown) resetDice(); return; }
    if (m.t === 'ask') { showAsk(m.choices || []); return; }
    if (m.t === 'watch') { show('watch'); return; }
    if (m.t === 'lobby') { S.m = m; S.hidden.clear(); S.sheet = null; closeViewer(); drawLobby(); return; }
    if (m.t === 'news') { toast(m.text); buzz(25); return; }
    if (m.t === 'state') { take(m); }
  }

  // ---- screens -------------------------------------------------------------------
  function show(name) {
    for (const s of ['join', 'wait', 'ask', 'watch', 'msg', 'game']) $(s).classList.toggle('hidden', s !== name);
    if (name !== 'game') { $('tray').classList.add('hidden'); closeViewer(); }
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
    $('you-name').textContent = m.you.name;
    $('you-dot').style.background = m.you.color;
    if (document.activeElement !== $('rename')) $('rename').value = m.you.name;
    $('wait-seats').innerHTML = m.seats.map((p) => `<li><span class="dot" style="background:${esc(p.color)}"></span>${esc(p.name)}${p.cpu ? ' <small>CPU</small>' : ''}</li>`).join('');
    const need = m.seats.length < 3;
    $('wait-text').textContent = need ? `Waiting for players. You need 3 to ${m.most || 4} (the tablet can add CPUs).` : m.host ? 'You’re the host. Start when everyone’s sitting where their tag is. The tablet can start it too.' : 'Waiting for the game to start.';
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
    if (!v.options.trade && (S.sheet === 'trade' || S.sheet === 'bank' || S.sheet === 'fish')) S.sheet = null;
    if (S.sheet === 'trade' && S.trade && S.trade.counter !== null && !v.offers.some((o) => o.id === S.trade.counter)) S.sheet = null;
    if (!v.owe) S.discard = zero();
    if (!v.gold) S.gold = zero();
    if (v.phase !== 'steal') S.victim = null;
    if (prev && prev.view.mine !== v.mine && v.mine) buzz([30, 60, 30]);
    if (prev && v.offers.some((o) => !prev.view.offers.some((p) => p.id === o.id) && o.from !== v.seat)) buzz(25);
    // something needs doing: the card being read goes back in the hand
    const busy = (x) => !!(x && (x.view.owe || x.view.gold || x.view.phase === 'over' || (x.view.mine && ['robber', 'steal', 'roadBuilding', 'caravan'].includes(x.view.phase))));
    if (S.view && busy(m) && !busy(prev)) closeViewer();
    draw();
    // a card you just bought turns over in front of you (not in the short building window, where it would be in the way)
    if (prev && v.mine && v.phase === 'main' && v.newDevs.length > prev.view.newDevs.length) {
      const had = prev.view.newDevs.slice();
      const got = v.newDevs.find((c) => { const i = had.indexOf(c); if (i < 0) return true; had.splice(i, 1); return false; });
      if (got) openViewer(got, true, true);
    }
  }

  function nameOf(seat) { const n = S.m.names[seat]; return n ? n.name : 'Someone'; }
  function colorOf(seat) { const n = S.m.names[seat]; return n ? n.color : '#888'; }
  const who = (seat) => `<span class="who"><span class="dot" style="background:${esc(colorOf(seat))}"></span>${esc(nameOf(seat))}</span>`;

  function status(v) {
    if (S.m.rolling) return 'The dice are rolling…';
    if (v.phase === 'over') return v.winner === v.seat ? 'You win!' : `${nameOf(v.winner)} wins`;
    if (v.owe) return `Give back ${v.owe} cards`;
    if (v.gold) return `Gold! Pick ${v.gold} card${v.gold === 1 ? '' : 's'}`;
    if (v.phase === 'gold') return 'Waiting for gold to be picked';
    if (!v.mine) {
      if (v.phase === 'setup') return `${nameOf(v.actor)} is setting up`;
      if (v.phase === 'special') return 'Building time between turns';
      if (v.phase === 'caravan') return `${nameOf(v.actor)} is sending out a camel`;
      return `${nameOf(v.turn)}’s turn`;
    }
    switch (v.phase) {
      case 'setup': return 'Your turn to set up';
      case 'roll': return 'Your turn: roll the dice';
      case 'discard': return 'Waiting for others to give back cards';
      case 'robber': return v.seafarers ? 'Move the robber or the pirate' : 'Move the robber';
      case 'steal': return 'Take a card';
      case 'caravan': return 'Send out a camel';
      case 'roadBuilding': return `Build ${v.freeRoads} free road${v.freeRoads === 1 ? '' : 's'}`;
      case 'special': return 'Building time: build now';
      default: return 'Your turn: build, trade or end';
    }
  }

  function draw() {
    const m = S.m, v = m.view;
    show('game');
    $('me-name').textContent = m.you.name;
    $('me-dot').style.background = m.you.color;
    $('status').textContent = status(v);
    document.body.classList.toggle('my-turn', v.mine && v.phase !== 'over');
    drawPanel(v);
    drawOffers(v);
    drawHand(v);
    drawActions(v);
    drawViewer(v);
  }

  // the one thing to do right now, at the top
  function drawPanel(v) {
    const p = $('panel');
    const rolling = v.options.roll && !v.owe && !m().pending && !m().rolling;
    $('tray').classList.toggle('hidden', !rolling);
    if (!rolling) resetDice();
    if (v.phase === 'over') {
      p.innerHTML = `<div class="box win"><h2>${v.winner === v.seat ? 'You win!' : `${esc(nameOf(v.winner))} wins!`}</h2><p>See the final scores on the tablet.</p></div>`;
      return;
    }
    if (v.owe) { p.innerHTML = ''; p.appendChild(discardBox(v)); return; }
    if (v.gold) { p.innerHTML = ''; p.appendChild(goldBox(v)); return; }
    const pend = m().pending;
    if (pend) { p.innerHTML = ''; p.appendChild(placeBox(v, pend)); return; }
    if (v.mine && v.phase === 'steal') { p.innerHTML = ''; p.appendChild(stealBox(v)); return; }
    if (rolling) {
      const knight = v.options.playable.includes('knight');
      p.innerHTML = knight ? `<div class="box pre-roll"><button class="peek" data-read="knight" aria-label="Read the knight card">${DEV.html('knight')}</button><div><p>A Knight card may be played before rolling the dice.</p><button class="small" data-play="knight">Play Knight</button></div></div>` : '';
      return;
    }
    if (m().rolling) { p.innerHTML = '<div class="box quiet"><p>Watch the tablet: the dice are still rolling.</p></div>'; return; }
    if (S.sheet) { p.innerHTML = ''; p.appendChild(sheetBox(v)); return; }
    if (v.mine && v.phase === 'special') {
      // building between turns: build below, or skip straight away. Once everyone who could
      // build has skipped (or finished), the next turn starts without waiting out the clock.
      const done = v.builtInWindow;
      p.innerHTML = `<div class="box"><p>${done ? 'Anything else? Build more below, or you’re done.' : `${esc(nameOf(v.turn))}’s turn is over. You can build a settlement or a city, or buy a development card, now (roads and ships wait for your own turn).`}</p><button class="small" data-pass>${done ? 'Done building' : 'Skip, I don’t want to build'}</button></div>`;
    }
    else if (v.phase === 'special') p.innerHTML = '<div class="box quiet"><p>Building time: anyone who can afford a settlement, a city or a development card may build it now. It only takes a few seconds.</p></div>';
    else if (v.mine && v.phase === 'main') p.innerHTML = '<div class="box quiet"><p>Build, trade or play a card below. Building: choose it here, tap a glowing spot on the tablet, then Confirm.</p></div>';
    else if (v.mine && v.phase === 'discard') p.innerHTML = '<div class="box quiet"><p>Waiting for everyone with more than 7 cards to give back half.</p></div>';
    else if (v.phase === 'gold') p.innerHTML = '<div class="box quiet"><p>Someone struck gold and is picking their cards.</p></div>';
    else if (v.mine && v.phase === 'setup') p.innerHTML = '<div class="box quiet"><p>Tap a glowing spot on the tablet.</p></div>';
    else p.innerHTML = '';
  }
  const m = () => S.m;

  // placing a piece: tap the tablet, then Confirm here
  function placeBox(v, pend) {
    const box = document.createElement('div');
    box.className = 'box place';
    const what = pend.piece === 'setup' ? 'a settlement and a road' : pend.piece === 'robber' ? (v.seafarers ? 'the robber or the pirate' : 'the robber')
      : pend.piece === 'moveShip' ? 'Move a ship' : `a ${PIECE[pend.piece]}`;
    let say = pend.ready ? 'Happy with that spot? Confirm it, or tap another glowing spot.' : 'Tap a glowing spot on the tablet.';
    if (pend.piece === 'setup') {
      say = pend.ready ? 'Happy with them? Confirm both, or tap another glowing road. Clear to pick a different corner.'
        : pend.step === 'road' ? 'Now tap one of the glowing roads next to it.' : 'Tap a glowing corner on the tablet for your settlement.';
    } else if (pend.piece === 'moveShip') {
      say = pend.ready ? 'Happy with that? Confirm to sail it there, or tap another glowing spot.'
        : pend.step === 'target' ? 'Now tap where it should sail to (or tap a different ship).' : 'Tap one of your glowing ships on the tablet.';
    } else if (pend.piece === 'robber' && v.seafarers && !pend.ready) say = 'Tap a land tile for the robber, or a sea tile for the pirate.';
    else if (pend.piece === 'camel' && !pend.ready) say = 'Your new building sends a camel out. Tap a glowing edge on the tablet to lengthen a caravan. Roads beside camels count double, and a building between two camels is worth 1 more point.';
    else if (pend.piece === 'fight') say = pend.ready ? `Confirm to capture a raider there for ${costText(FIGHT)}.` : 'Tap a glowing tile with raiders on the tablet.';
    const title = pend.piece === 'moveShip' ? what : pend.piece === 'fight' ? 'Fight the raiders' : `Place ${what}`;
    box.innerHTML = `<h3>${title}</h3><p>${say}</p>` +
      '<div class="row"><button class="big" id="p-confirm">Confirm</button><button class="big quiet" id="p-cancel">Cancel</button></div>';
    const ok = box.querySelector('#p-confirm');
    ok.disabled = !pend.ready;
    ok.addEventListener('click', () => { send({ t: 'confirm' }); buzz(15); });
    const cancel = box.querySelector('#p-cancel');
    const fixed = v.phase === 'setup' || pend.piece === 'robber' || pend.piece === 'camel' || v.phase === 'roadBuilding';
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

  // Seafarers: gold pays any cards you like, from what the bank has
  function goldBox(v) {
    const box = document.createElement('div');
    box.className = 'box gold';
    const chosen = total(S.gold);
    box.innerHTML = `<h3>Gold! Pick ${v.gold} card${v.gold === 1 ? '' : 's'}</h3><p>A gold field pays any resource you like. (${chosen} of ${v.gold})</p>`;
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
    for (const r of RES) {
      const row = document.createElement('div');
      row.className = `step res-${r}`;
      const cap = max ? max[r] : 19;
      row.innerHTML = `<span class="ic">${ICON[r]}</span><span class="nm">${RES_NAME[r]}${max && !quiet ? ` <small>of ${max[r]}</small>` : ''}</span>`;
      const minus = document.createElement('button');
      minus.textContent = '−';
      minus.disabled = !into[r];
      minus.addEventListener('click', () => { into[r]--; changed(); });
      const n = document.createElement('b');
      n.textContent = into[r];
      const plus = document.createElement('button');
      plus.textContent = '+';
      plus.disabled = into[r] >= cap;
      plus.addEventListener('click', () => { into[r]++; changed(); });
      row.append(minus, n, plus);
      wrap.appendChild(row);
    }
    return wrap;
  }

  // ---- sheets: trading, the bank, fish ---------------------------------------
  function openTrade(counter, give, get) {
    const others = S.m.names.map((n, k) => k).filter((k) => k !== S.m.view.seat && S.m.names[k]);
    S.trade = { give: Object.assign(zero(), give || {}), get: Object.assign(zero(), get || {}), to: new Set(others), counter: counter === undefined ? null : counter };
    S.sheet = 'trade';
    draw();
  }

  function sheetBox(v) {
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
    if (S.sheet === 'trade' || S.sheet === 'bank') {
      if (S.trade && S.trade.counter === null && v.options.trade) {
        const tabs = document.createElement('div');
        tabs.className = 'tabs';
        for (const [k, label] of [['trade', 'With players'], ['bank', 'With the bank']]) {
          const b = document.createElement('button');
          b.textContent = label;
          b.className = S.sheet === k ? 'on' : '';
          b.addEventListener('click', () => { S.sheet = k; draw(); });
          tabs.appendChild(b);
        }
        head('Trade');
        box.appendChild(tabs);
      } else head(S.trade && S.trade.counter !== null ? `Counter ${esc(nameOf(v.turn))}’s offer` : 'Trade');
    }
    if (S.sheet === 'trade') {
      const t = S.trade;
      const g = document.createElement('div');
      g.innerHTML = '<p class="label">You give</p>';
      g.appendChild(steppers(t.give, v.hand, () => draw()));
      box.appendChild(g);
      const w = document.createElement('div');
      w.innerHTML = '<p class="label">You get</p>';
      w.appendChild(steppers(t.get, null, () => draw()));
      box.appendChild(w);
      if (t.counter === null) {
        const to = document.createElement('div');
        to.className = 'to';
        to.innerHTML = '<p class="label">Offer to</p>';
        for (const k of S.m.names.map((n, i) => i).filter((i) => i !== v.seat)) {
          const b = document.createElement('button');
          b.className = `chip ${t.to.has(k) ? 'on' : ''}`;
          b.innerHTML = who(k);
          b.addEventListener('click', () => { if (t.to.has(k)) t.to.delete(k); else t.to.add(k); draw(); });
          to.appendChild(b);
        }
        box.appendChild(to);
      }
      const go = document.createElement('button');
      go.className = 'big';
      const same = RES.some((r) => t.give[r] && t.get[r]);
      go.textContent = t.counter === null ? 'Send offer' : 'Send counter-offer';
      go.disabled = !total(t.give) || !total(t.get) || same || (t.counter === null && !t.to.size);
      go.addEventListener('click', () => {
        const give = Object.assign({}, t.give), get = Object.assign({}, t.get);
        if (t.counter === null) act({ t: 'offer', give, get, to: [...t.to] });
        else act({ t: 'counter', offer: t.counter, give, get });
        S.sheet = null;
        draw();
      });
      box.appendChild(go);
      if (same) box.appendChild(Object.assign(document.createElement('p'), { className: 'note', textContent: 'You can’t trade a resource for itself.' }));
    } else if (S.sheet === 'bank') {
      const rates = v.options.bankRates;
      const p = document.createElement('p');
      p.className = 'label';
      p.textContent = S.bank.give ? `Give ${rates[S.bank.give]} ${RES_NAME[S.bank.give].toLowerCase()} for 1…` : 'Give (your rate is shown)';
      box.appendChild(p);
      const row = document.createElement('div');
      row.className = 'pickrow';
      for (const r of RES) {
        const b = document.createElement('button');
        b.className = `pick res-${r} ${S.bank.give === r ? 'on' : ''}`;
        b.innerHTML = `<span class="ic">${ICON[r]}</span><small>${rates[r]}:1</small>`;
        b.disabled = v.hand[r] < rates[r];
        b.addEventListener('click', () => { S.bank.give = r; draw(); });
        row.appendChild(b);
      }
      box.appendChild(row);
      if (S.bank.give) {
        const p2 = document.createElement('p');
        p2.className = 'label';
        p2.textContent = 'Get';
        box.appendChild(p2);
        const row2 = document.createElement('div');
        row2.className = 'pickrow';
        for (const r of RES) {
          if (r === S.bank.give) continue;
          const b = document.createElement('button');
          b.className = `pick res-${r}`;
          b.innerHTML = `<span class="ic">${ICON[r]}</span><small>${RES_NAME[r]}</small>`;
          b.addEventListener('click', () => { act({ t: 'bankTrade', give: S.bank.give, get: r }); if (v.hand[S.bank.give] - rates[S.bank.give] < rates[S.bank.give]) S.bank.give = null; });
          row2.appendChild(b);
        }
        box.appendChild(row2);
      }
      if (v.expansions.rivers) {
        // coins buy a card, twice a turn
        const left = v.options.coinTrades;
        const p3 = document.createElement('p');
        p3.className = 'label';
        p3.textContent = `Or pay ${COINS.price} coins 🪙 for 1 card (you have ${v.coins})`;
        box.appendChild(p3);
        if (left > 0) box.appendChild(resourceRow((r) => v.bank[r] > 0, (r) => act({ t: 'coinTrade', get: r })));
        const note = v.coins < COINS.price ? 'Roads and settlements beside a river earn 1 coin, bridges 3.' : left > 0 ? `${left} more this turn.` : 'That’s all the coins can buy this turn.';
        box.appendChild(Object.assign(document.createElement('p'), { className: 'note', textContent: note }));
      }
    } else if (S.sheet === 'fish') {
      head(S.fishUse === 'steal' ? 'Take a card from…' : S.fishUse === 'bank' ? 'Which card?' : `Spend fish (you have ${v.fish} 🐟)`);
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
      else if (S.fishUse === 'steal') {
        for (const x of v.options.fishFrom) button(`<span>${who(x.seat)} <small>${x.cards} card${x.cards === 1 ? '' : 's'}</small></span>`, true, () => spend({ use: 'steal', victim: x.seat }));
      } else {
        for (const u of Object.keys(FISH)) {
          button(`<b>${FISH_COST[u]} 🐟  ${FISH[u][0]}</b><small>${FISH[u][1]}</small>`, v.options.fish.includes(u), () => {
            if (u === 'steal' || u === 'bank') { S.fishUse = u; draw(); } else spend({ use: u });
          });
        }
        if (v.boot) {
          for (const k of v.options.bootTo) button(`<b>🥾 Give the old boot to ${who(k)}</b>`, true, () => { act({ t: 'passBoot', to: k }); buzz(20); });
          if (!v.options.bootTo.length) col.appendChild(Object.assign(document.createElement('p'), { className: 'note', textContent: 'You have the old boot, so you need 1 more point to win. You can give it to anyone with at least as many points as you.' }));
        }
      }
      box.appendChild(col);
    }
    return box;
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

  // ---- offers: mine, ones made to me, and counter-offers ----------------------------------
  function drawOffers(v) {
    const el = $('offers');
    el.innerHTML = '';
    if (v.phase !== 'main') return;
    for (const o of v.offers) {
      if (S.hidden.has(o.id)) continue;
      const box = document.createElement('div');
      box.className = 'box offer';
      if (o.from === v.seat) {
        // my offer: who said what, and trade with whoever accepted
        box.innerHTML = `<h3>Your offer</h3><p>You give <b>${cardsText(o.give)}</b>, you get <b>${cardsText(o.get)}</b></p>`;
        const list = document.createElement('div');
        list.className = 'col';
        for (const k of o.to) {
          const a = o.answers[k];
          const row = document.createElement('div');
          row.className = 'ans-row';
          row.innerHTML = `${who(k)} <span class="ans ${a || 'wait'}">${a === 'accept' ? 'Accepted' : a === 'decline' ? 'Declined' : 'Thinking…'}</span>`;
          if (a === 'accept' && v.mine) {
            const b = document.createElement('button');
            b.className = 'small';
            b.textContent = 'Trade';
            b.addEventListener('click', () => { act({ t: 'confirmTrade', offer: o.id, with: k }); buzz(20); });
            row.appendChild(b);
          }
          list.appendChild(row);
        }
        box.appendChild(list);
        const cancel = document.createElement('button');
        cancel.className = 'small quiet';
        cancel.textContent = 'Withdraw offer';
        cancel.addEventListener('click', () => act({ t: 'cancelOffer', offer: o.id }));
        box.appendChild(cancel);
      } else if (v.mine) {
        // a counter-offer to me
        box.innerHTML = `<h3>${who(o.from)} offers back</h3><p>You get <b>${cardsText(o.give)}</b>, you give <b>${cardsText(o.get)}</b></p>`;
        const row = document.createElement('div');
        row.className = 'row';
        const ok = document.createElement('button');
        ok.className = 'big';
        ok.textContent = 'Trade';
        ok.disabled = RES.some((r) => (o.get[r] || 0) > v.hand[r]);
        ok.addEventListener('click', () => act({ t: 'confirmTrade', offer: o.id, with: o.from }));
        const no = document.createElement('button');
        no.className = 'big quiet';
        no.textContent = 'No thanks';
        no.addEventListener('click', () => { S.hidden.add(o.id); draw(); });
        row.append(ok, no);
        box.appendChild(row);
      } else {
        // the player whose turn it is offers me something
        const a = o.answers[v.seat];
        box.innerHTML = `<h3>${who(o.from)} offers</h3><p>You get <b>${cardsText(o.give)}</b>, you give <b>${cardsText(o.get)}</b></p>`;
        if (a === 'accept') box.appendChild(Object.assign(document.createElement('p'), { className: 'note', textContent: `You accepted. Waiting for ${nameOf(o.from)}.` }));
        else if (a === 'decline') { continue; }
        else {
          const row = document.createElement('div');
          row.className = 'row';
          const ok = document.createElement('button');
          ok.className = 'big';
          ok.textContent = 'Accept';
          ok.disabled = RES.some((r) => (o.get[r] || 0) > v.hand[r]);
          ok.addEventListener('click', () => act({ t: 'answer', offer: o.id, answer: 'accept' }));
          const ctr = document.createElement('button');
          ctr.className = 'big quiet';
          ctr.textContent = 'Counter';
          ctr.addEventListener('click', () => openTrade(o.id, o.get, o.give));
          const no = document.createElement('button');
          no.className = 'big quiet';
          no.textContent = 'Decline';
          no.addEventListener('click', () => act({ t: 'answer', offer: o.id, answer: 'decline' }));
          row.append(ok, ctr, no);
          box.appendChild(row);
        }
      }
      el.appendChild(box);
    }
  }

  // ---- the hand ---------------------------------------------------------------------
  function drawHand(v) {
    $('hand').innerHTML = RES.map((r) => `<div class="card res-${r} ${v.hand[r] ? '' : 'none'}"><span class="ic">${ICON[r]}</span><b>${v.hand[r]}</b><small>${RES_NAME[r]}</small></div>`).join('');
    const left = `<span class="left">Left: ${v.pieces.road} roads${v.seafarers ? ` · ${v.pieces.ship} ships` : ''} · ${v.pieces.settlement} settlements · ${v.pieces.city} cities${v.expansions.rivers ? ` · ${v.pieces.bridge} bridges` : ''}${v.win !== 10 ? `  ·  First to ${v.win} wins` : ''}</span>`;
    // fish, coins, captured raiders and the old boot
    const x = v.expansions, goods = [];
    if (x.fishermen) goods.push(`🐟 ${v.fish} fish`);
    if (x.rivers) goods.push(`🪙 ${v.coins} coin${v.coins === 1 ? '' : 's'}`);
    if (x.raids) goods.push(`🪓 ${v.trophies} captured${v.trophies % RAID.trophies ? ` (${RAID.trophies - (v.trophies % RAID.trophies)} more for a point)` : ''}`);
    if (v.boot) goods.push('🥾 Old boot: 1 more point to win');
    $('goods').innerHTML = goods.map((t) => `<span class="good">${t}</span>`).join('');
    $('left').innerHTML = left;
    drawDevs(v);
  }

  // ---- the action bar -----------------------------------------------------------------
  function drawActions(v) {
    const el = $('actions');
    const o = v.options;
    const costs = (piece) => RES.filter((r) => COST[piece][r]).map((r) => `${COST[piece][r] > 1 ? COST[piece][r] : ''}${ICON[r]}`).join('');
    const busy = !!m().pending || v.owe || v.phase !== 'main' || !v.mine;
    const items = [
      { id: 'road', label: 'Road', cost: costs('road'), on: o.buildable.road && (v.phase === 'main' || v.phase === 'special'), fn: () => send({ t: 'want', piece: 'road' }) },
      v.seafarers && { id: 'ship', label: 'Ship', cost: costs('ship'), on: o.buildable.ship && (v.phase === 'main' || v.phase === 'special'), fn: () => send({ t: 'want', piece: 'ship' }) },
      { id: 'settlement', label: 'Settlement', cost: costs('settlement'), on: o.buildable.settlement, fn: () => send({ t: 'want', piece: 'settlement' }) },
      { id: 'city', label: 'City', cost: costs('city'), on: o.buildable.city, fn: () => send({ t: 'want', piece: 'city' }) },
      v.expansions.rivers && { id: 'bridge', label: 'Bridge', cost: costs('bridge'), on: o.buildable.bridge && (v.phase === 'main' || v.phase === 'special'), fn: () => send({ t: 'want', piece: 'bridge' }) },
      { id: 'dev', label: 'Dev card', cost: costs('dev'), on: o.buyDev, fn: () => { act({ t: 'buyDev' }); buzz(15); } },
      v.seafarers && { id: 'moveShip', label: 'Move ship', cost: '', on: o.moveShip && !busy, fn: () => send({ t: 'want', piece: 'moveShip' }) },
      v.expansions.raids && { id: 'fight', label: 'Fight', cost: costText(FIGHT), on: o.fight && !busy, fn: () => send({ t: 'want', piece: 'fight' }) },
      v.expansions.fishermen && { id: 'fish', label: 'Fish', cost: `${v.fish} 🐟`, on: v.mine && !busy && (o.fish.length > 0 || v.boot), fn: () => { S.sheet = S.sheet === 'fish' ? null : 'fish'; S.fishUse = null; draw(); } },
      { id: 'trade', label: 'Trade', cost: '', on: o.trade && !busy, fn: () => { if (S.sheet === 'trade' || S.sheet === 'bank') { S.sheet = null; draw(); } else { S.bank.give = null; openTrade(); } } },
      { id: 'play', label: 'Play card', cost: '', on: o.playable.length > 0 && v.phase === 'main', fn: () => openViewer(DEV.ORDER.find((c) => o.playable.includes(c)), false) },
      v.phase === 'special'
        ? { id: 'end', label: v.builtInWindow ? 'Done' : 'Skip', cost: '', on: o.passBuild && !m().pending, fn: () => { S.sheet = null; act({ t: 'passBuild' }); } }
        : { id: 'end', label: 'End turn', cost: '', on: o.endTurn && !m().pending, fn: () => { S.sheet = null; act({ t: 'endTurn' }); } },
    ].filter(Boolean);
    // two groups: what you can build, as little cards with art, and below them the turn's own buttons
    el.innerHTML = '';
    el.classList.toggle('idle', !v.mine || v.phase === 'over');
    el.style.setProperty('--me', S.m.you.color);
    const group = (cls, label) => { const d = document.createElement('div'); d.className = cls; d.setAttribute('role', 'group'); d.setAttribute('aria-label', label); el.appendChild(d); return d; };
    const build = group('build', 'Build'), turn = group('turn', 'Your turn');
    const tiles = items.filter((it) => BUILDART.ART[it.id]).length;
    build.style.setProperty('--cols', tiles > 5 ? 4 : tiles);
    build.classList.toggle('two', tiles > 5); // Seafarers and rivers add more: two rows of shorter ones
    const why = Object.assign({}, o.buildWhy || {}, { moveShip: o.moveWhy, fight: o.fightWhy, fish: v.phase === 'main' ? 'You need at least 2 fish. They come from fishing grounds and the lake.' : '' });
    for (const it of items) {
      const b = document.createElement('button');
      b.className = `act act-${it.id}`;
      const art = BUILDART.ART[it.id];
      b.innerHTML = `${art ? BUILDART.svg(it.id) : ''}<b>${it.label}</b>${it.cost ? `<small>${it.cost}</small>` : ''}`;
      // a build that can't happen still answers a tap, with the reason
      const reason = !it.on && v.mine && (v.phase === 'main' || v.phase === 'special') && why[it.id];
      b.disabled = !it.on && !reason;
      b.classList.toggle('off', !it.on);
      b.addEventListener('click', it.on ? it.fn : () => toast(reason));
      (art ? build : turn).appendChild(b);
    }
    document.body.style.setProperty('--dock', `${el.offsetHeight}px`); // the page scrolls clear of it
  }

  // ---- development cards: a row of real cards; tap one to open it up, read it and play it -----
  let handKey = null;
  function drawDevs(v) {
    const list = DEV.stacks(v.devs, v.newDevs);
    const key = JSON.stringify([list, v.seafarers]);
    if (key === handKey) return; // leave it alone, so a row being swiped stays where it is
    handKey = key;
    $('devs').innerHTML = list.map((c) => `<button class="dev" data-card="${c.card}" data-fresh="${c.fresh ? 1 : ''}" aria-label="${DEV.CARDS[c.card].name}: read it">${DEV.html(c.card, { n: c.n, fresh: c.fresh, seafarers: v.seafarers })}</button>`).join('');
  }
  $('devs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-card]');
    if (b) openViewer(b.dataset.card, !!b.dataset.fresh);
  });

  // S.view: { card, fresh: the card in the middle, pick: null or the resources chosen so far, reveal }
  let viewKey = null, footKey = null;
  function openViewer(card, fresh, reveal) {
    S.view = { card, fresh, pick: null, reveal: !!reveal };
    viewKey = footKey = null;
    drawViewer(S.m.view);
  }
  function closeViewer() { S.view = null; viewKey = footKey = null; $('viewer').classList.add('hidden'); }
  const slides = () => [...$('viewer-row').children];

  function drawViewer(v) {
    if (!S.view) return;
    const list = DEV.stacks(v.devs, v.newDevs);
    // the card may have just turned from new to playable, or be gone
    const now = list.find((c) => c.card === S.view.card && c.fresh === S.view.fresh) || list.find((c) => c.card === S.view.card);
    if (!now) { closeViewer(); return; }
    if (S.view.fresh !== now.fresh) footKey = null;
    S.view.fresh = now.fresh;
    $('viewer').classList.remove('hidden');
    $('viewer-status').textContent = status(v);
    const key = JSON.stringify([list, v.seafarers]);
    if (key !== viewKey) {
      viewKey = key;
      const row = $('viewer-row');
      row.innerHTML = list.map((c) => {
        const card = DEV.html(c.card, { full: true, n: c.n, fresh: c.fresh, seafarers: v.seafarers });
        return `<div class="slide">${S.view.reveal && c === now ? `<span class="dc-flip">${card}<span class="dc-back">✦</span></span>` : card}</div>`;
      }).join('');
      S.view.reveal = false;
      const el = row.children[list.indexOf(now)];
      row.scrollLeft = el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2;
      row.classList.toggle('one', list.length === 1);
    }
    drawViewerFoot(v);
  }

  // why the card in the middle can't be played right now
  function whyNot(v, card, fresh) {
    if (card === 'victoryPoint') return 'This card is counted automatically. It is never played.';
    if (fresh) return 'Purchased this turn. This card may be played from your next turn.';
    if (!v.mine || v.phase === 'special') return 'This card may only be played during your turn.';
    if (v.phase === 'roll' && card !== 'knight') return 'Roll the dice before playing this card.';
    if (v.phase === 'roll' || v.phase === 'main') return 'Only 1 development card may be played per turn.';
    return 'Complete the current action first.';
  }

  function drawViewerFoot(v) {
    const { card, fresh, pick } = S.view;
    const can = !fresh && v.options.playable.includes(card);
    if (!can) S.view.pick = null;
    const key = JSON.stringify([card, fresh, can, S.view.pick, v.bank, can ? '' : whyNot(v, card, fresh)]);
    if (key === footKey) return;
    footKey = key;
    const foot = $('viewer-foot');
    foot.innerHTML = '';
    const line = (text) => foot.appendChild(Object.assign(document.createElement('p'), { textContent: text }));
    const button = (text, cls, fn) => {
      const b = Object.assign(document.createElement('button'), { className: cls, textContent: text });
      b.addEventListener('click', fn);
      foot.appendChild(b);
    };
    const play = (a) => { act(Object.assign({ t: 'play', card }, a)); buzz(20); closeViewer(); window.scrollTo(0, 0); };
    if (!can) { line(whyNot(v, card, fresh)); return; }
    if (!pick) {
      button(`Play ${DEV.CARDS[card].name}`, 'big', () => {
        if (card === 'yearOfPlenty' || card === 'monopoly') { S.view.pick = []; drawViewerFoot(S.m.view); } else play({});
      });
      return;
    }
    if (card === 'monopoly') {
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

  // swiping to another card: the buttons below follow the one in the middle
  $('viewer-row').addEventListener('scroll', () => {
    if (!S.view) return;
    const row = $('viewer-row'), mid = row.scrollLeft + row.clientWidth / 2;
    const all = slides(), v = S.m.view;
    let best = 0;
    all.forEach((el, i) => { if (Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid) < Math.abs(all[best].offsetLeft + all[best].offsetWidth / 2 - mid)) best = i; });
    const c = DEV.stacks(v.devs, v.newDevs)[best];
    if (!c || (c.card === S.view.card && c.fresh === S.view.fresh)) return;
    S.view.card = c.card;
    S.view.fresh = c.fresh;
    S.view.pick = null;
    drawViewerFoot(v);
  }, { passive: true });
  // the ✕, or a tap beside the card, puts it back in your hand; a tap on a neighbour brings it over
  // (the buttons keep their own taps: they redraw themselves, so they can't be looked up afterwards)
  $('viewer-foot').addEventListener('click', (e) => e.stopPropagation());
  $('viewer').addEventListener('click', (e) => {
    const slide = e.target.closest('.dc') && e.target.closest('.slide');
    if (slide) slide.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    else closeViewer();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.view) closeViewer(); });

  // panel buttons made as HTML strings (play knight before the roll)
  $('panel').addEventListener('click', (e) => {
    const b = e.target.closest('[data-play]');
    if (b) act({ t: 'play', card: b.dataset.play });
    const r = e.target.closest('[data-read]');
    if (r) openViewer(r.dataset.read, false);
    if (e.target.closest('[data-pass]')) { S.sheet = null; act({ t: 'passBuild' }); }
  });

  // ---- the dice: drag them around, shake, and flick them up off the top -----------------
  const tray = $('tray');
  const dice = [$('die-a'), $('die-b')];
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function face(d, n) { d.innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n].includes(i) ? 'on' : ''}"></i>`).join(''); }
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
      face(dice[0], 1 + Math.floor(Math.random() * 6));
      face(dice[1], 1 + Math.floor(Math.random() * 6));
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
  // a phone that already joined this game (a reload, a dropped connection) goes straight back in
  if (rejoin && PHONE.name()) join();
  else show('join');
})();
