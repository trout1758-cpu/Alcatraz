// Settlers — trading on the phone. Cards are laid on a table with two halves, "You give" and
// "You get". The same table makes an offer, trades with the bank or a harbor (the bank is one
// more trading partner), shows the answers coming in, and replies to someone else's offer.
// Your resource cards stay at the top of the phone, outside this panel: pad.js draws them, asks
// hand() how many are still in hand and what to mark on them, and passes taps on to tapHand().
(function (root) {
  'use strict';
  const RES = ['wood', 'brick', 'wool', 'grain', 'ore'];
  const COM = ['paper', 'cloth', 'coin'];  // commodities, held only with Cities & Knights
  const ALL = RES.concat(COM);
  const NAME = { wood: 'Wood', brick: 'Brick', wool: 'Wool', grain: 'Grain', ore: 'Ore', paper: 'Paper', cloth: 'Cloth', coin: 'Coin' };
  const ICON = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛰️', paper: '📜', cloth: '🧵', coin: '💰' };
  const COINS = 2, FISH = 4;   // what one card costs in each (RULES.COINS.price, RULES.FISH_COST.bank)
  const MOST = 19;             // of one resource in an offer

  const zero = () => ({ wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 });
  const full = (c) => Object.assign(zero(), c || {});
  const total = (c) => ALL.reduce((n, r) => n + ((c && c[r]) || 0), 0);
  const kinds = (c) => ALL.filter((r) => c[r]);
  const has = (hand, c) => ALL.every((r) => ((c && c[r]) || 0) <= (hand[r] || 0));
  const same = (a, b) => ALL.every((r) => ((a && a[r]) || 0) === ((b && b[r]) || 0));

  const inPlay = (v) => ALL.filter((r) => r in v.hand); // the kinds of card this game has

  // ---- the table itself: no page needed --------------------------------------------------
  // t: { give, get, pay: null, 'coins' or 'fish', bank: is the bank picked, to: Set of seats }
  function table(seats) { return { give: zero(), get: zero(), pay: null, bank: false, to: new Set(seats) }; }

  // what the bank would do with the cards on the table: an action, or null if it won't
  function deal(t, v) {
    if (total(t.get) !== 1) return null;
    const want = kinds(t.get)[0];
    if (!(v.bank[want] > 0) || (t.pay && COM.includes(want))) return null; // (coins and fish buy resources only)
    if (t.pay === 'coins') return v.options.coinTrades > 0 ? { t: 'coinTrade', get: want } : null;
    if (t.pay === 'fish') return v.options.fish.includes('bank') ? { t: 'fish', use: 'bank', res: want } : null;
    const give = kinds(t.give);
    if (give.length !== 1 || give[0] === want) return null;
    return t.give[give[0]] === v.options.bankRates[give[0]] && has(v.hand, t.give) ? { t: 'bankTrade', give: give[0], get: want } : null;
  }
  const offerable = (t) => !t.pay && !t.bank && total(t.give) > 0 && total(t.get) > 0 && t.to.size > 0;

  // one more card on the give side. With the bank picked, its whole price goes down at once.
  function lay(t, r, v) {
    if (t.get[r]) return 'A resource cannot be traded for itself.';
    if (t.bank) {
      const n = v.options.bankRates[r];
      if (v.hand[r] < n) return `The bank takes ${n} ${NAME[r].toLowerCase()} for 1 card.`;
      t.give = zero();
      t.give[r] = n;
    } else if ((t.give[r] || 0) >= v.hand[r]) return '';
    else t.give[r] = (t.give[r] || 0) + 1;
    t.pay = null;
    return null;
  }
  // one more card on the get side. The bank only ever gives one.
  function want(t, r) {
    if (t.give[r]) return 'A resource cannot be traded for itself.';
    if (t.bank) t.get = zero();
    if ((t.get[r] || 0) < MOST) t.get[r] = (t.get[r] || 0) + 1;
    return null;
  }
  // coins and fish go to the bank, never to a player
  function pay(t, kind) {
    if (t.pay === kind) { t.pay = null; return; }
    t.give = zero();
    t.pay = kind;
    pickBank(t, null);
  }
  // hand what's on the table to the bank: a pile it could take becomes its exact price
  function pickBank(t, v) {
    t.bank = true;
    const w = kinds(t.get)[0];
    t.get = zero();
    if (w) t.get[w] = 1;
    if (!v) return;
    const g = kinds(t.give).filter((r) => v.hand[r] >= v.options.bankRates[r]);
    t.give = zero();
    if (g.length === 1) t.give[g[0]] = v.options.bankRates[g[0]];
  }
  function pickPlayer(t, seat) {
    if (t.bank) { t.bank = false; t.pay = null; t.to = new Set([seat]); return; }
    if (t.to.has(seat)) t.to.delete(seat); else t.to.add(seat);
  }

  // ---- what's going on: which of the panel's faces to show ----------------------------------
  // my offer, and the offers others have made back to me
  function live(v, hidden) {
    const mine = v.offers.find((o) => o.from === v.seat) || null;
    const back = v.mine ? v.offers.filter((o) => o.from !== v.seat && !hidden.has(o.id)) : [];
    return { mine, back };
  }
  // an offer waiting for my answer (or one I accepted, until it's settled)
  function incoming(v) {
    if (v.mine || v.phase !== 'main') return null;
    return v.offers.find((o) => o.from !== v.seat && o.to.includes(v.seat) && o.answers[v.seat] !== 'decline') || null;
  }

  // ---- the panel -----------------------------------------------------------------------------
  // io: { act(action), redraw(), toast(text), buzz(ms) }
  function create(io) {
    let t = null;              // the table while making an offer
    let reply = null;          // { id, give, get }: a counter-offer being laid out
    let taking = null;         // the offer whose Trade button was pressed
    const hidden = new Set();  // offers made back to me that I turned down or that are over
    let names = [];

    const others = (v) => names.map((n, k) => k).filter((k) => k !== v.seat && names[k]);
    const nameOf = (k) => (names[k] ? names[k].name : 'Someone');

    // call with every new state, before drawing
    function take(v, who) {
      names = who;
      if (!v.mine || v.phase === 'over') { t = null; taking = null; hidden.clear(); }
      const o = incoming(v);
      if (reply && (!o || o.id !== reply.id || o.answers[v.seat])) reply = null;
      if (reply) for (const r of kinds(reply.give)) reply.give[r] = Math.min(reply.give[r], v.hand[r]);
      if (t) {
        for (const r of kinds(t.give)) t.give[r] = Math.min(t.give[r], v.hand[r]);
        for (const k of [...t.to]) if (!names[k]) t.to.delete(k);
        if (t.pay === 'coins' && !(v.options.coinTrades > 0)) t.pay = null;
        if (t.pay === 'fish' && !v.options.fish.includes('bank')) t.pay = null;
      }
      // a trade went through: the rest of that round of haggling is over
      if (taking !== null && !v.offers.some((x) => x.id === taking)) {
        taking = null;
        const { mine, back } = live(v, hidden);
        for (const x of back) hidden.add(x.id);
        if (mine) io.act({ t: 'cancelOffer', offer: mine.id });
        t = null;
      }
    }

    function mode(v) {
      if (v.phase !== 'main') return null;
      if (!v.mine) return incoming(v) ? 'reply' : null;
      const l = live(v, hidden);
      return l.mine || l.back.length ? 'answers' : v.options.trade ? 'make' : null;
    }
    // how many answers I could act on, for a mark on the Trade tile
    function ready(v) {
      if (!v.mine || v.phase !== 'main') return 0;
      const { mine, back } = live(v, hidden);
      return back.length + (mine ? mine.to.filter((k) => mine.answers[k] === 'accept').length : 0);
    }

    const title = (v) => (mode(v) === 'reply' ? `${nameOf(incoming(v).from)}’s offer` : 'Trade');

    // the hand at the top while this panel is open: { left, badge, tap }
    function hand(v) {
      const m = mode(v);
      const badge = {};
      let down = null, tap = false;
      if (m === 'make') {
        if (!t) t = table(others(v));
        down = t.give;
        tap = true;
        for (const r of inPlay(v)) if (v.options.bankRates[r] < 4 || t.bank) badge[r] = `${v.options.bankRates[r]}:1`;
      } else if (m === 'answers') down = (live(v, hidden).mine || {}).give;
      else if (m === 'reply') {
        const o = incoming(v);
        down = reply ? reply.give : o.get;
        tap = !o.answers[v.seat];
      }
      const left = {};
      for (const r of inPlay(v)) left[r] = Math.max(0, v.hand[r] - ((down && down[r]) || 0));
      return { left, badge, tap };
    }
    function say(why) { if (why) io.toast(why); io.redraw(); }
    function put(x, r, v) {
      const why = lay(x, r, v);
      if (why === null) dropped = { side: 'give', r };
      say(why);
    }
    function tapHand(v, r) {
      const m = mode(v);
      if (m === 'make') { if (!t) t = table(others(v)); put(t, r, v); }
      else if (m === 'reply' && !incoming(v).answers[v.seat]) { counter(v); put(reply, r, v); }
    }
    // start changing an offer: the same cards, seen from this side
    function counter(v) {
      if (reply) return;
      const o = incoming(v);
      reply = { id: o.id, give: full(o.get), get: full(o.give), pay: null, bank: false };
      for (const r of kinds(reply.give)) reply.give[r] = Math.min(reply.give[r], v.hand[r]);
    }

    // ---- drawing ------------------------------------------------------------------------------
    function el(tag, cls, html) {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (html !== undefined) e.innerHTML = html;
      return e;
    }
    function button(cls, text, fn, off) {
      const b = el('button', cls);
      b.type = 'button';
      b.textContent = text;
      b.disabled = !!off;
      b.addEventListener('click', fn);
      return b;
    }
    const dot = (k) => { const d = el('span', 'dot'); d.style.background = names[k] ? names[k].color : '#888'; return d; };
    const SWAP = '<svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="17" fill="#ffcf6b"/><path d="M9 13h15m-4-4 4 4-4 4M25 22H10m4-4-4 4 4 4" fill="none" stroke="#2a1a06" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const BANK = '<svg viewBox="0 0 26 22" aria-hidden="true"><path fill="currentColor" d="M13 0 25 7H1zM3 9h4v8H3zm8 0h4v8h-4zm8 0h4v8h-4zM1 19h24v3H1z"/></svg>';

    // a pile: every card while they fit, one of each with a count when they don't
    function pile(side, cards, off) {
      const half = el('div', 'tt-half');
      half.appendChild(el('div', 'tt-label', side === 'give' ? 'You give' : 'You get'));
      const row = el('div', 'tt-pile');
      const each = total(cards) <= 4;
      const list = each ? ALL.flatMap((r) => Array(cards[r] || 0).fill([r, 1])) : ALL.filter((r) => cards[r]).map((r) => [r, cards[r]]);
      row.style.setProperty('--n', Math.max(1, list.length));
      list.forEach(([r, n], i) => {
        // the card just laid drops in
        const now = dropped && dropped.side === side && dropped.r === r && !(list[i + 1] && list[i + 1][0] === r);
        const b = el(off ? 'span' : 'button', `tt-card res-${r}${now ? ' new' : ''}`, `<span class="ic">${ICON[r]}</span>${n > 1 ? `<b>×${n}</b>` : ''}`);
        if (!off) {
          b.type = 'button';
          b.setAttribute('aria-label', `Take back 1 ${NAME[r].toLowerCase()}`);
          b.addEventListener('click', () => takeBack(side, r));
        } else b.title = `${n} ${NAME[r]}`;
        row.appendChild(b);
      });
      half.appendChild(row);
      return half;
    }
    let takeBack = () => {};
    let dropped = null;        // the card laid by the last tap: { side, r }
    function tableBox(give, get, off, paid) {
      const box = el('div', 'tt');
      const left = pile('give', give, off);
      if (paid) {
        const b = button('tt-card tt-paid', '', () => { t.pay = null; io.redraw(); });
        b.innerHTML = paid === 'coins' ? `<span class="ic">🪙</span><b>×${COINS}</b>` : `<span class="ic">🐟</span><b>×${FISH}</b>`;
        b.setAttribute('aria-label', 'Take back');
        left.lastChild.appendChild(b);
      }
      box.append(left, pile('get', get, off), el('div', 'tt-swap', SWAP));
      return box;
    }
    // the cards to ask for: the five resources, and the commodities under them
    function wants(v, bank) {
      const to = reply || t;
      const row = el('div', 'tt-wants');
      for (const r of inPlay(v)) {
        const b = el('button', `tt-want${COM.includes(r) ? ' com' : ''} res-${r}`, `<span class="ic">${ICON[r]}</span>`);
        b.type = 'button';
        b.setAttribute('aria-label', `Ask for 1 ${NAME[r].toLowerCase()}`);
        const none = bank && (bank[r] < 1 || (to.pay && COM.includes(r)));
        b.classList.toggle('off', !!(to.give[r] || none));
        b.addEventListener('click', () => {
          const why = none && bank[r] ? `The bank only takes that for a resource card.` : none ? `The bank has no ${NAME[r].toLowerCase()} left.` : want(reply || t, r);
          if (!why) dropped = { side: 'get', r };
          say(why);
        });
        row.appendChild(b);
      }
      return row;
    }
    const label = (text) => el('div', 'tt-label', text);

    function make(v, box, foot) {
      if (!t) t = table(others(v));
      takeBack = (side, r) => { if (t.bank && side === 'give') t.give = zero(); else if (t[side][r]) t[side][r]--; io.redraw(); };
      // coins and fish are laid down like cards, when there are enough for one
      const goods = el('div', 'tt-goods');
      const good = (kind, text, on) => {
        const b = button(t.pay === kind ? 'on' : '', text, () => { pay(t, kind); io.redraw(); }, !on);
        b.setAttribute('aria-pressed', t.pay === kind);
        goods.appendChild(b);
      };
      if (v.expansions.rivers || v.expansions.explorers) good('coins', `Pay ${COINS} 🪙`, v.options.coinTrades > 0);
      if (v.expansions.fishermen) good('fish', `Pay ${FISH} 🐟`, v.options.fish.includes('bank'));
      if (goods.children.length) box.appendChild(goods);
      box.appendChild(tableBox(t.give, t.get, false, t.pay));
      box.append(label('Cards you want'), wants(v, t.bank ? v.bank : null), label('Trade with'));
      const seats = others(v), row = el('div', 'tt-with');
      row.style.setProperty('--cols', seats.length < 4 ? seats.length + 1 : 3);
      for (const k of seats) {
        const on = !t.bank && t.to.has(k);
        const b = button(on ? 'on' : '', '', () => { pickPlayer(t, k); io.redraw(); });
        const n = el('span', 'nm');
        n.textContent = nameOf(k);
        b.append(dot(k), n);
        b.setAttribute('aria-pressed', on);
        row.appendChild(b);
      }
      const b = button(t.bank ? 'on' : '', '', () => { if (!t.bank) pickBank(t, t.pay ? null : v); io.redraw(); });
      b.innerHTML = `${BANK}<span class="nm">Bank</span>`;
      b.setAttribute('aria-pressed', t.bank);
      row.appendChild(b);
      box.appendChild(row);
      const d = t.bank && deal(t, v);
      foot.appendChild(t.bank
        ? button('big', 'Trade with the bank', () => { io.act(d); io.buzz(20); t.give = zero(); t.get = zero(); t.pay = null; io.redraw(); }, !d)
        : button('big', 'Send offer', () => { io.act({ t: 'offer', give: Object.assign({}, t.give), get: Object.assign({}, t.get), to: [...t.to] }); io.buzz(15); }, !offerable(t)));
    }

    const cards = (c) => ALL.filter((r) => c[r]).map((r) => `<span>${c[r]} ${ICON[r]}</span>`).join(' ');
    function answers(v, box, foot) {
      const { mine, back } = live(v, hidden);
      if (mine) box.appendChild(tableBox(full(mine.give), full(mine.get), true));
      box.appendChild(label(mine ? 'Answers' : 'Offers to you'));
      const list = el('div', 'tt-answers');
      const line = (k, html, on, id, no) => {
        const row = el('div', `tt-answer ${on === null ? 'out' : ''}`);
        const tx = el('div', 'tx');
        const n = el('b');
        n.textContent = nameOf(k);
        tx.append(n, el('div', '', html));
        row.append(dot(k), tx);
        if (no) { const x = button('tt-no', '✕', no); x.setAttribute('aria-label', `Turn down ${nameOf(k)}’s offer`); row.appendChild(x); }
        if (on !== null && id !== null) row.appendChild(button('small', 'Trade', () => { taking = id; io.act({ t: 'confirmTrade', offer: id, with: k }); io.buzz(20); }, !on));
        list.appendChild(row);
      };
      const counterLine = (o) => line(o.from, `${cards(o.get)} → ${cards(o.give)}`, has(v.hand, o.get), o.id, () => { hidden.add(o.id); io.redraw(); });
      for (const k of mine ? mine.to : []) {
        const theirs = back.filter((o) => o.from === k); // a counter-offer says it better
        if (theirs.length) { theirs.forEach(counterLine); continue; }
        const a = mine.answers[k];
        if (a === 'accept') line(k, 'Accepts', has(v.hand, mine.give), mine.id);
        else if (a === 'decline') line(k, 'Declined', null, null);
        else line(k, 'Thinking…', false, null);
      }
      for (const o of back) if (!mine || !mine.to.includes(o.from)) counterLine(o);
      list.classList.toggle('many', list.children.length > 3);
      box.appendChild(list);
      const done = mine && !back.length && mine.to.every((k) => mine.answers[k] === 'decline');
      if (mine) {
        foot.appendChild(button('big quiet', done ? 'Change offer' : 'Withdraw offer', () => {
          for (const o of back) hidden.add(o.id);
          io.act({ t: 'cancelOffer', offer: mine.id }); // the cards stay on the table, to try again
        }));
      }
    }

    function answer(v, box, foot) {
      const o = incoming(v), said = o.answers[v.seat];
      const now = reply || { give: full(o.get), get: full(o.give) };
      takeBack = (side, r) => { counter(v); if (reply[side][r]) reply[side][r]--; io.redraw(); };
      box.appendChild(tableBox(now.give, now.get, !!said));
      if (said) { box.appendChild(el('p', 'tt-wait', 'Accepted')); return; }
      if (reply) {
        box.append(label('Cards you want'), wants(v, null));
        const changed = !(same(reply.give, o.get) && same(reply.get, o.give));
        foot.appendChild(button('big', 'Send counter-offer', () => {
          io.act({ t: 'counter', offer: o.id, give: Object.assign({}, reply.give), get: Object.assign({}, reply.get) });
          io.buzz(15);
        }, !changed || !total(reply.give) || !total(reply.get)));
        foot.appendChild(button('big quiet', 'Back to their offer', () => { reply = null; io.redraw(); }));
        return;
      }
      const row = el('div', 'tt-row');
      row.append(button('big quiet', 'Counter', () => { counter(v); io.redraw(); }), button('big quiet', 'Decline', () => io.act({ t: 'answer', offer: o.id, answer: 'decline' })));
      foot.append(button('big', 'Accept', () => { io.act({ t: 'answer', offer: o.id, answer: 'accept' }); io.buzz(15); }, !has(v.hand, o.get)), row);
    }

    // the middle of the screen and the buttons for its foot, or null when there's nothing to trade
    function draw(v) {
      const m = mode(v);
      if (!m) return null;
      const box = el('div', `trade trade-${m}`), foot = el('div', 'tt-foot');
      ({ make, answers, reply: answer })[m](v, box, foot);
      dropped = null;
      return { box, foot };
    }
    return { take, mode, ready, title, hand, tapHand, draw };
  }

  const API = { create, table, deal, offerable, lay, want, pay, pickBank, pickPlayer, incoming, live, COINS, FISH };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.TRADE = API;
})(typeof self !== 'undefined' ? self : this);
