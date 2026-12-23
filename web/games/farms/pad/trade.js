// Game of Farms — the Trade tab on a farmer's phone. Lay out what you give and what you get
// from one other farmer, answer an offer, or answer with one of your own. The rules are
// checked by the game (js/rules.js); this only offers what each farm really has.
(function (root) {
  'use strict';
  const { ICONS, money, bundle } = BF_ART;
  const NAMES = { hay: 'Hay', wheat: 'Wheat', corn: 'Corn', orchard: 'Apple orchard', cattle: 'Cattle', tractor: 'Tractor', harvester: 'Harvester' };
  const STEP = { cash: 500, cattle: 5 };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // the next amount up or down from n, on even steps, never past what there is
  function stepped(n, dir, step, max) {
    return dir > 0 ? Math.min(max, Math.floor(n / step) * step + step) : Math.max(0, Math.ceil(n / step) * step - step);
  }

  // io: { box, send(msg), buzz(ms) }
  function create(io) {
    let st = null;
    let draft = null;     // the offer being laid out: { to, give, get, reply: the offer it answers, or 0 }
    let drawn = '';
    let keep = false;     // took my offer back (or turned theirs down): leave what I'd laid out, to try again

    const incoming = (s) => (s.offer && s.offer.to === s.you ? s.offer : null);
    const farm = (i) => st.farms[i];

    // what each side could put in: the most of each thing, and the ridges and Deal cards to pick from
    function limits(which) {
      const f = farm(which === 'give' ? st.you : draft.to);
      const other = farm(which === 'give' ? draft.to : st.you);
      const most = { cash: Math.max(0, Math.floor(f.cash / 100) * 100) };
      for (const k of BF.GOODS) most[k] = f.own[k];
      const blocked = Object.keys(BF.GEAR).filter((k) => f.own[k] && other.own[k]);
      for (const k of blocked) most[k] = 0;
      // you can't see anybody else's Deal cards, only the ones they have offered you
      const theirs = draft.reply && st.offer ? st.offer.give.deals : [];
      return { most, blocked, ridges: f.ridges, deals: which === 'give' ? st.hand.map((d) => d.card) : theirs };
    }

    // things may have changed since the last message: keep the draft to what's really there
    function tidy() {
      const mine = st.turn === st.you;
      const o = incoming(st);
      if (draft && draft.reply && (!o || o.id !== draft.reply)) draft = null;
      if (draft && !draft.reply && !mine) draft = null;
      if (mine && !draft && !st.offer) {
        const to = st.farms.findIndex((f, i) => i !== st.you && f.online);
        if (to >= 0) draft = { to, give: BF.side(), get: BF.side(), reply: 0 };
      }
      if (!draft) return;
      for (const which of ['give', 'get']) {
        const l = limits(which), x = draft[which];
        for (const k of Object.keys(l.most)) x[k] = Math.min(x[k], l.most[k]);
        x.ridges = x.ridges.filter((r) => l.ridges.includes(r));
        x.deals = x.deals.filter((c) => l.deals.includes(c));
      }
    }

    // ---- drawing -----------------------------------------------------------------------------
    function row(which, key, icon, name, sub, control, off) {
      return `<div class="tr-row${off ? ' off' : ''}" data-row="${which}:${key}">${icon}<span class="tr-what"><b>${name}</b><small>${sub}</small></span>${control}</div>`;
    }
    const stepper = (which, key, name) => `<span class="tr-step"><button type="button" data-step="${which}:${key}:-1" aria-label="Less ${name}">−</button><output></output><button type="button" data-step="${which}:${key}:1" aria-label="More ${name}">+</button></span>`;
    const pick = (which, key, off) => `<button type="button" class="tr-pick" data-pick="${which}:${key}" ${off ? 'disabled' : ''} aria-pressed="false"></button>`;

    function sideHtml(which) {
      const l = limits(which);
      const rows = [];
      if (l.most.cash) rows.push(row(which, 'cash', '<span class="tr-emo">💵</span>', 'Cash', `has ${money(l.most.cash)}`, stepper(which, 'cash', 'cash')));
      for (const k of BF.FIELDS) if (l.most[k]) rows.push(row(which, k, ICONS[k], NAMES[k], `${money(BF.CROPS[k].value)} a field`, stepper(which, k, NAMES[k])));
      if (l.most.cattle) rows.push(row(which, 'cattle', ICONS.cattle, 'Cattle', `${l.most.cattle} head · ${money(BF.CROPS.cattle.value)} each`, stepper(which, 'cattle', 'cattle')));
      for (const k of Object.keys(BF.GEAR)) {
        if (l.blocked.includes(k)) rows.push(row(which, k, ICONS[k], NAMES[k], 'You each have one already', pick(which, k, true), true));
        else if (l.most[k]) rows.push(row(which, k, ICONS[k], NAMES[k], money(BF.GEAR[k].value), pick(which, k)));
      }
      for (const r of l.ridges) rows.push(row(which, `r${r}`, '<span class="tr-emo">⛰️</span>', esc(BF.RIDGES[r].name), `${BF.RIDGES[r].head} head · ${money(BF.RIDGES[r].rent)} rent a year`, pick(which, `r${r}`)));
      for (const c of l.deals) rows.push(row(which, `d${c}`, '<span class="tr-emo">🤝</span>', esc(BF.DEALS[c].title), `Deal card · costs ${money(BF.DEALS[c].price)}`, pick(which, `d${c}`)));
      return `<section class="tr-side"><h3>${which === 'give' ? 'You give' : `You get from ${esc(farm(draft.to).name)}`}</h3>${rows.join('') || '<p class="dim">Nothing to trade.</p>'}</section>`;
    }

    function editor() {
      const others = st.farms.map((f, i) => i).filter((i) => i !== st.you);
      const said = !draft.reply && st.said ? `<p class="tr-said">${esc(st.said)} turned down your offer.</p>` : '';
      const who = draft.reply ? `<h3>Your counter-offer to ${esc(farm(draft.to).name)}</h3>`
        : `<div class="tr-with" role="group" aria-label="Trade with">${others.map((i) => `<button type="button" data-with="${i}" class="${i === draft.to ? 'on' : ''}" aria-pressed="${i === draft.to}" ${farm(i).online ? '' : 'disabled'}>` +
          `<span class="dot" style="background:${farm(i).color}"></span><span class="nm">${esc(farm(i).name)}</span>${farm(i).online ? '' : '<small>away</small>'}</button>`).join('')}</div>`;
      return `${said}${who}${sideHtml('give')}${sideHtml('get')}<div class="tr-foot"><div class="tr-sums"><span>You give <b data-sum="give"></b></span><span>You get <b data-sum="get"></b></span></div>` +
        `<button type="button" class="big" data-do="send">${draft.reply ? 'Send counter-offer' : 'Send offer'}</button>${draft.reply ? '<button type="button" class="seg" data-do="back">Back to their offer</button>' : ''}</div>`;
    }

    // an offer as it stands, from this phone's side
    function sheet(o, mine) {
      const give = mine ? o.give : o.get, get = mine ? o.get : o.give;
      return `<div class="tr-sheet"><div><h3>You give</h3>${bundle(give)}<small>worth ${sum(give)}</small></div><div><h3>You get</h3>${bundle(get)}<small>worth ${sum(get)}</small></div></div>`;
    }
    // land, cattle, machines and cash at their value; Deal cards and ridges are named, not priced
    function sum(x) {
      const w = BF.sideWorth(x), extra = [];
      if (x.deals.length) extra.push(x.deals.length > 1 ? `${x.deals.length} Deal cards` : 'a Deal card');
      if (x.ridges.length) extra.push(x.ridges.length > 1 ? `${x.ridges.length} ridges` : 'a ridge');
      return w || !extra.length ? [money(w), ...extra].join(' + ') : extra.join(' + ');
    }

    function html() {
      const o = st.offer;
      if (o && o.to === st.you && !(draft && draft.reply)) {
        return `<h3 class="tr-title">${esc(farm(o.from).name)}’s offer</h3>${sheet(o, false)}${o.why ? `<p class="why">${esc(o.why)}</p>` : ''}` +
          `<button type="button" class="big" data-do="accept" ${o.why ? 'disabled' : ''}>Accept</button><div class="tr-two"><button type="button" class="seg" data-do="counter">Counter-offer</button><button type="button" class="seg" data-do="decline">No thanks</button></div>`;
      }
      if (o && o.from === st.you) {
        return `<h3 class="tr-title">Your offer to ${esc(farm(o.to).name)}</h3>${sheet(o, true)}<p class="dim empty">Waiting for ${esc(farm(o.to).name)}…</p><button type="button" class="seg" data-do="withdraw">Take it back</button>`;
      }
      if (draft) return editor();
      if (st.turn === st.you) return '<p class="dim empty">Nobody is around to trade with.</p>';
      return '<p class="dim empty">You can offer a trade on your turn.</p>';
    }

    const canSend = () => !st.busy && farm(draft.to).online && !BF.isEmpty(draft.give) && !BF.isEmpty(draft.get);

    // the numbers, filled in without redrawing (so a held button stays put)
    function paint() {
      if (draft && io.box.querySelector('.tr-foot')) {
        const l = { give: limits('give'), get: limits('get') };
        for (const el of io.box.querySelectorAll('[data-row]')) {
          const [which, key] = el.dataset.row.split(':');
          const x = draft[which];
          const out = el.querySelector('output');
          if (out) {
            const n = x[key], most = l[which].most[key];
            out.textContent = key === 'cash' ? money(n) : key === 'cattle' ? n : `${n * 10} ac`;
            const [less, more] = el.querySelectorAll('[data-step]');
            less.disabled = n <= 0; more.disabled = n >= most;
            el.classList.toggle('on', n > 0);
          } else {
            const on = has(x, key);
            const b = el.querySelector('[data-pick]');
            b.setAttribute('aria-pressed', on);
            b.textContent = on ? '✓' : 'Add';
            el.classList.toggle('on', on);
          }
        }
        for (const which of ['give', 'get']) io.box.querySelector(`[data-sum="${which}"]`).textContent = sum(draft[which]);
        io.box.querySelector('[data-do="send"]').disabled = !canSend();
      }
      for (const b of io.box.querySelectorAll('[data-do]')) {
        if (b.dataset.do === 'accept') b.disabled = st.busy || !!(st.offer && st.offer.why);
        else if (b.dataset.do !== 'send') b.disabled = st.busy;
      }
    }
    const has = (x, key) => (key[0] === 'r' && +key.slice(1) >= 0 ? x.ridges.includes(+key.slice(1)) : /^d\d/.test(key) ? x.deals.includes(+key.slice(1)) : x[key] > 0);
    function toggle(x, key) {
      const list = /^r\d/.test(key) ? 'ridges' : /^d\d/.test(key) ? 'deals' : null;
      if (!list) { x[key] = x[key] ? 0 : 1; return; }
      const i = +key.slice(1);
      x[list] = x[list].includes(i) ? x[list].filter((n) => n !== i) : x[list].concat(i);
    }

    function draw(state) {
      const had = st && st.offer;
      st = state;
      // the haggling is over: start the next offer from nothing
      if (had && !st.offer) { if (!keep && !st.said) draft = null; keep = false; }
      tidy();
      const h = html();
      if (h !== drawn) { io.box.innerHTML = h; drawn = h; }
      paint();
    }

    // ---- buttons ---------------------------------------------------------------------------------
    let held = 0;
    function letGo() { clearTimeout(held); held = 0; }
    function step(which, key, dir, times) {
      if (!draft) { letGo(); return; }
      const x = draft[which], most = limits(which).most[key];
      // held down, cash goes faster and faster
      const by = (STEP[key] || 1) * (key === 'cash' && times > 14 ? 4 : 1);
      const n = stepped(x[key], dir, by, most);
      if (n === x[key]) { letGo(); return; }
      x[key] = n;
      io.buzz(6);
      paint();
    }
    io.box.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-step]');
      if (!b || b.disabled) return;
      const [which, key, dir] = b.dataset.step.split(':');
      letGo();
      let times = 0;
      const again = () => { held = setTimeout(again, times ? 90 : 420); step(which, key, +dir, times++); };
      again();
    });
    for (const k of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(k, letGo);
    io.box.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-step]')) e.preventDefault(); });
    io.box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.step) {
        // a finger or a mouse was dealt with on the way down; this is the keyboard
        if (e.detail === 0) { const [which, key, dir] = b.dataset.step.split(':'); step(which, key, +dir, 0); }
        return;
      }
      if (b.dataset.pick) { const [which, key] = b.dataset.pick.split(':'); toggle(draft[which], key); io.buzz(6); paint(); return; }
      if (b.dataset.with) {
        // somebody else: keep what you'd give, start again on what you'd get
        if (+b.dataset.with !== draft.to) { draft.to = +b.dataset.with; draft.get = BF.side(); }
        draw(st);
        return;
      }
      const o = st.offer;
      switch (b.dataset.do) {
        case 'send':
          io.send(draft.reply ? { t: 'counter', id: draft.reply, give: draft.give, get: draft.get } : { t: 'offer', to: draft.to, give: draft.give, get: draft.get });
          b.disabled = true;
          io.buzz(15);
          break;
        case 'counter': draft = { to: o.from, give: BF.side(o.get), get: BF.side(o.give), reply: o.id }; draw(st); break;
        case 'back': draft = null; draw(st); break;
        case 'accept': case 'decline': case 'withdraw':
          keep = b.dataset.do !== 'accept';
          if (o) io.send({ t: b.dataset.do, id: o.id });
          b.disabled = true;
          break;
      }
    });

    return { draw, incoming };
  }

  const API = { create, stepped };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.FARM_TRADE = API;
})(typeof self !== 'undefined' ? self : this);
