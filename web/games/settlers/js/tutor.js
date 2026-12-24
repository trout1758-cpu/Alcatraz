// Settlers — the play-along tutorial: which step (js/playbook.js) a player sees now. No page code.
// Each phone keeps its own: what this player has learned, and which parts they switched on or
// off for themselves. The table's switches (Settings > Tutorial) count until a player
// flips their own, and flipping one at the table after that counts again.
//
//   TUTOR.create({ get(), set(text) })   where it is remembered between games
(function (root) {
  'use strict';
  const PLAYBOOK = root.PLAYBOOK || require('./playbook.js');
  const RES = ['wood', 'brick', 'wool', 'grain', 'ore', 'paper', 'cloth', 'coin'];

  // what a step may ask about. m: a 'state' message; sheet: the phone's open screen, or null;
  // offer: someone's trade offer is waiting for this player's answer
  function context(m, sheet, offer) {
    const v = m.view, pend = m.pending || null, rolling = !!m.rolling;
    const setup = v.phase === 'setup', playing = !setup && v.phase !== 'over';
    // something this player has to settle before anything else
    const needed = !!(v.owe || v.gold || (v.cities && v.cities.task) || pend || (v.mine && ['robber', 'steal', 'roadBuilding', 'caravan', 'discard', 'tasks'].includes(v.phase)));
    const free = playing && v.mine && v.phase === 'main' && !needed && !rolling;
    return {
      v, ex: v.expansions || {}, tv: !!m.tv, pend, rolling, sheet: sheet || 'home', offer: !!offer, needed, setup,
      mySetup: setup && v.actor === v.seat,
      free,                                                                   // your turn, dice rolled, nothing pressing
      idle: free || (playing && !v.mine && !needed && !rolling && v.phase !== 'special'), // that, or someone else's turn
      cards: RES.reduce((n, r) => n + (v.hand[r] || 0), 0),
    };
  }
  const say = (x, c) => (typeof x === 'function' ? x(c) : x);

  function create(store) {
    let kept = {};
    try { kept = JSON.parse(store.get()) || {}; } catch (e) { /* nothing kept yet */ }
    const learned = new Set(kept.learned || []);
    const mine = kept.mine || {};    // part -> { on, table }: switched here while the table said `table`
    let table = kept.table || {};    // part -> on, as last heard from the table
    const save = () => store.set(JSON.stringify({ learned: [...learned], mine, table }));
    const key = (s) => `${s.part}/${s.id}`;
    const forget = (part) => { for (const k of [...learned]) if (k.startsWith(`${part}/`)) learned.delete(k); };

    const on = (part) => (mine[part] && mine[part].table === !!table[part] ? mine[part].on : !!table[part]);
    // switched on again: from the top
    function set(part, yes) {
      if (yes && !on(part)) forget(part);
      mine[part] = { on: !!yes, table: !!table[part] };
      save();
    }
    function hear(now) {
      if (!now || PLAYBOOK.parts.every((p) => !!now[p.id] === !!table[p.id])) return;
      const was = {};
      for (const p of PLAYBOOK.parts) was[p.id] = on(p.id);
      const flipped = PLAYBOOK.parts.filter((p) => !!now[p.id] !== !!table[p.id]);
      table = Object.assign({}, now);
      for (const p of flipped) { delete mine[p.id]; if (on(p.id) && !was[p.id]) forget(p.id); }
      save();
    }

    const live = (c) => PLAYBOOK.steps(c.ex).filter((s) => on(s.part));
    const fits = (s, c) => !learned.has(key(s)) && (s.urgent || (s.sheets || ['home']).includes(c.sheet)) && !!s.when(c);
    // the step to show: what the game waits for, then the rest in order, then the closing ones
    function next(c) {
      if (c.rolling || c.v.phase === 'over') return null;
      const all = live(c).filter((s) => fits(s, c));
      const s = all.find((x) => x.urgent) || all.find((x) => !x.last) || all[0];
      if (!s) return null;
      return { key: key(s), page: s.page, title: say(s.title, c), text: say(s.text, c), point: s.point || '' };
    }
    // whatever the player did between two moments needn't be explained any more
    function watch(was, c) {
      let news = false;
      for (const s of live(c)) if (s.did && !learned.has(key(s)) && s.did(was, c)) { learned.add(key(s)); news = true; }
      if (news) save();
    }
    function learn(k) { learned.add(k); save(); }

    return { on, set, hear, next, watch, learn };
  }

  // the playbook page about what is happening right now
  function pageNow(c) {
    if (c.v.phase === 'over') return 'points-list';
    if (c.sheet !== 'home' && PLAYBOOK.sheetPage(c.sheet, c.ex)) return PLAYBOOK.sheetPage(c.sheet, c.ex);
    const s = PLAYBOOK.steps(c.ex).filter((x) => x.urgent && x.page !== 'goal' && !(c.setup && x.part !== 'base') && x.when(c)).shift();
    return s ? s.page : c.setup ? 'setup' : 'turn';
  }

  const TUTOR = { create, context, pageNow };
  if (typeof module === 'object' && module.exports) module.exports = TUTOR;
  else root.TUTOR = TUTOR;
})(this);
