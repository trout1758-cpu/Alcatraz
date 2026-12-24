// Settlers — everything drawn over the 3D board on the tablet: the name tags around the
// edges (draggable in the lobby, badges in a game), the badge menu, floating gains,
// the trade offer bubble, the turn banner. Every label faces the person on its edge.
const EDGES = window.EDGES;

export const RES_ICON = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛰️', paper: '📜', cloth: '🧵', coin: '💰' };
const RES_ORDER = Object.keys(RES_ICON);

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

// "2 🌲 1 🌾" from { wood: 2, grain: 1 }
export function cardsText(cards) {
  return RES_ORDER.filter((r) => cards && cards[r]).map((r) => `${cards[r]} ${RES_ICON[r]}`).join('  ');
}

// hud: the layer over the canvas. on: { move(seat, edge, pos), drop(seat), badge(seat, choice) }
export function createOverlay(hud, on) {
  const anchors = new Map(); // seat -> { anchor, tag, edge }
  let mode = 'lobby';
  let tv = false; // on a TV: the names down both sides, all upright
  let menuFor = null;

  const size = () => ({ W: hud.clientWidth || window.innerWidth, H: hud.clientHeight || window.innerHeight });

  function anchorFor(seat) {
    let a = anchors.get(seat);
    if (!a) {
      const anchor = el('div', 'anchor');
      const tag = el('div', 'seat-tag');
      anchor.appendChild(tag);
      hud.appendChild(anchor);
      a = { anchor, tag, edge: 0 };
      anchors.set(seat, a);
      tag.addEventListener('pointerdown', (e) => startDrag(e, seat));
      tag.addEventListener('click', (e) => {
        if (e.target.closest('.drop')) { on.drop(seat); return; }
        if (mode === 'game') openMenu(seat);
      });
    }
    return a;
  }

  function place(a, edge, pos) {
    const { W, H } = size();
    const p = EDGES.point(edge, pos, W, H);
    a.edge = edge;
    a.anchor.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.rot}deg)`;
  }

  function placeAside(a, p) {
    a.edge = 0;
    // read from across the room: they grow with the screen (zoom also scales the move)
    const zoom = Math.max(0.75, Math.min(1.6, size().W / 1280));
    a.anchor.style.zoom = zoom;
    a.anchor.style.transform = `translate(${p.x / zoom}px, ${p.y / zoom}px)`;
  }

  // list: [{ seat, name, color, edge, pos, cpu, auto, online, ... badge fields in a game }]
  function seats(list, opts = {}) {
    mode = opts.mode || 'lobby';
    if (!!opts.tv !== tv) closeMenu();
    tv = !!opts.tv;
    const spots = EDGES.spread(list);
    const aside = tv ? EDGES.columns(list.map((e) => e.seat), size().W, size().H) : null;
    const keep = new Set(list.map((e) => e.seat));
    for (const [seat, a] of anchors) if (!keep.has(seat)) { a.anchor.remove(); anchors.delete(seat); }
    // neighbors on one edge never run into each other: a long badge wraps instead
    const { W, H } = size();
    const room = (seat) => {
      const me = spots[seat], long = me.edge === 'left' || me.edge === 'right' ? H : W;
      const gaps = list.filter((o) => o.seat !== seat && spots[o.seat].edge === me.edge).map((o) => Math.abs(spots[o.seat].pos - me.pos) * long);
      return gaps.length ? Math.max(170, Math.min(...gaps) / 1.06 - 10) : 0;
    };
    for (const e of list) {
      const a = anchorFor(e.seat);
      if (tv) placeAside(a, aside[e.seat]); else { a.anchor.style.zoom = ''; place(a, spots[e.seat].edge, spots[e.seat].pos); }
      a.anchor.classList.toggle('aside', tv);
      a.anchor.classList.toggle('right', tv && aside[e.seat].side === 'right');
      const t = a.tag;
      t.className = `seat-tag ${mode}`;
      t.classList.toggle('active', opts.active === e.seat || (opts.window || []).includes(e.seat));
      t.classList.toggle('off', !e.online && !e.cpu && !e.auto);
      t.classList.toggle('gone', !!e.removed);
      t.style.setProperty('--seat', e.color);
      // (the arrow keys or a remote can reach a badge's menu)
      if (tv && mode === 'game') { t.tabIndex = 0; t.dataset.nav = ''; } else { t.removeAttribute('tabindex'); delete t.dataset.nav; }
      const most = mode === 'game' && !tv ? room(e.seat) : 0;
      t.style.maxWidth = most ? `${Math.floor(most)}px` : '';
      t.innerHTML = '';
      const head = el('div', 'head');
      head.appendChild(el('span', 'dot'));
      head.appendChild(el('span', 'name', e.name));
      if (e.cpu) head.appendChild(el('span', 'chip', 'CPU'));
      else if (e.auto) head.appendChild(el('span', 'chip', 'CPU playing'));
      else if (!e.online) head.appendChild(el('span', 'chip warn', 'away'));
      t.appendChild(head);
      if (mode === 'lobby') {
        const x = el('button', 'drop', '✕');
        x.setAttribute('aria-label', `Remove ${e.name}`);
        t.appendChild(x);
      } else if (!e.removed) {
        const row = el('div', 'stats');
        const vp = el('span', 'vp');
        vp.appendChild(el('b', '', String(e.vp)));
        vp.appendChild(el('small', '', ' VP'));
        row.appendChild(vp);
        row.appendChild(el('span', 'stat', `🂠 ${e.cards}`)).title = 'Resource cards';
        // (Explorers has no development cards)
        if (e.cities || !e.explorers) row.appendChild(el('span', 'stat', `✦ ${e.cities ? e.cities.prog : e.devs}`)).title = e.cities ? 'Progress cards' : 'Development cards';
        if (e.knights) row.appendChild(el('span', 'stat', `⚔ ${e.knights}`)).title = 'Knights played';
        if (e.islands) row.appendChild(el('span', 'stat', `🏝 ${e.islands}`)).title = 'New islands settled (2 points each)';
        if (e.longest) row.appendChild(el('span', 'mark', '🛤 Longest road'));
        if (e.army) row.appendChild(el('span', 'mark', '🛡 Largest army'));
        // the building window between turns: this player may build, and for how long
        if (opts.window && opts.window.includes(e.seat)) row.appendChild(el('span', 'mark build', opts.left === null || opts.left === undefined ? '🔨 Build now' : `🔨 Build · ${Math.ceil(opts.left / 1000)}s`)).title = 'Building between turns: a settlement, a city or a development card';
        t.appendChild(row);
        if (e.cities) t.appendChild(realm(e.cities));
        // what the Traders & Barbarians boxes add
        const more = el('div', 'stats more');
        const add = (cls, text, title) => { more.appendChild(el('span', cls, text)).title = title; };
        if (e.fish !== null && e.fish !== undefined) add('stat', `🐟 ${e.fish}`, 'Fish');
        if (e.boot) add('mark boot', '🥾 Old boot', 'Needs 1 more point to win');
        if (e.coins !== null && e.coins !== undefined) add('stat', `🪙 ${e.coins}`, 'Coins');
        if (e.baron) add('mark', 'Richest', 'Most coins: 1 point');
        if (e.explorers) {
          const x = e.explorers;
          if (x.catches) add('stat', `🎣 ${x.catches}`, 'Catches brought home: 1 point each');
          if (x.spices) add('stat', `🌶️ ${x.spices}`, 'Spices brought home: 2 points each');
          if (x.raids) add('stat', `☠️ ${x.raids}`, 'Points from pirate lairs');
          for (const m of x.leads) { const L = window.EXPLORERS.LEADS[m]; add('mark', `${L.icon} ${L.title[0].toUpperCase()}${L.title.slice(1)}`, `Leads this mission: ${window.EXPLORERS.LEAD} point`); }
        }
        if (e.trophies) add('stat', `🪓 ${e.trophies}`, 'Raiders captured (3 are worth a point)');
        if (e.harbormaster) add('mark', '⚓ Harbormaster', 'Most harbor buildings: 2 points');
        if (more.children.length) t.appendChild(more);
      } else {
        t.appendChild(el('div', 'stats', 'Left the game'));
      }
    }
    if (menuFor !== null && !keep.has(menuFor)) closeMenu();
  }

  // Cities & Knights: how far each track has come, the active knights, and what counts for points
  function realm(c) {
    const line = el('div', 'stats realm');
    for (const t of window.CITIES.TRACK_IDS) {
      const T = window.CITIES.TRACKS[t], box = el('span', `track-mini ${t}${c.metro.includes(t) ? ' metro' : ''}`);
      box.title = `${T.name}: level ${c.levels[t]}${c.metro.includes(t) ? ', holds the metropolis (2 points)' : ''}`;
      for (let i = 0; i < 5; i++) box.appendChild(el('i', i < c.levels[t] ? 'on' : ''));
      line.appendChild(box);
    }
    const add = (cls, text, title) => { line.appendChild(el('span', cls, text)).title = title; };
    if (c.men) add('stat', `⚔ ${c.strength}`, 'Active knights: their strength');
    if (c.merchant) add('mark', '⛺ Merchant', 'Holds the merchant: 1 point');
    if (c.defender) add('mark', `🛡 ${c.defender}`, 'Defender of the Island: 1 point each');
    if (c.open) add('mark', `★ ${c.open}`, 'Progress cards worth 1 point');
    return line;
  }

  // ---- dragging a name tag to another seat (lobby only) ----------------------------------
  let drag = null;
  function startDrag(e, seat) {
    if (mode !== 'lobby' || e.target.closest('.drop')) return;
    const a = anchors.get(seat);
    drag = { seat, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, a };
    a.tag.setPointerCapture(e.pointerId);
  }
  hud.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 10) return;
    if (!drag.moved) {
      drag.moved = true;
      drag.ghost = drag.a.tag.cloneNode(true);
      drag.ghost.classList.add('dragging');
      hud.appendChild(drag.ghost);
      drag.a.tag.classList.add('lifted');
    }
    const { W, H } = size();
    const rot = tv ? 0 : EDGES.point(EDGES.nearest(e.clientX, e.clientY, W, H).edge, 0.5, W, H).rot;
    drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%) rotate(${rot}deg)`;
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.moved) return;
    d.ghost.remove();
    d.a.tag.classList.remove('lifted');
    const { W, H } = size();
    if (tv) { on.reorder(d.seat, EDGES.slot(e.clientX, e.clientY, anchors.size, W, H)); return; }
    const n = EDGES.nearest(e.clientX, e.clientY, W, H);
    on.move(d.seat, n.edge, n.pos);
  };
  hud.addEventListener('pointerup', endDrag);
  hud.addEventListener('pointercancel', endDrag);

  // ---- the badge menu: Skip turn / CPU takes over / Remove player -------------------------
  let menu = null;
  function closeMenu() { if (menu) menu.remove(); menu = null; menuFor = null; }
  function openMenu(seat) {
    closeMenu();
    const a = anchors.get(seat);
    const info = on.menuInfo(seat);
    if (!a || !info) return;
    menuFor = seat;
    menu = el('div', 'menu');
    menu.appendChild(el('div', 'menu-title', info.name));
    const btn = (label, cls, fn) => {
      const b = el('button', `pack-btn ${cls}`, label);
      b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(); });
      menu.appendChild(b);
      return b;
    };
    if (info.canSkip) btn(info.skipLabel || 'Skip this turn', '', () => { closeMenu(); on.badge(seat, 'skip'); });
    if (info.canCpu) btn('CPU takes over', '', () => { closeMenu(); on.badge(seat, 'cpu'); });
    if (info.canRemove) {
      const r = btn('Remove player', 'danger', () => {
        if (!r.dataset.sure) { r.dataset.sure = '1'; r.textContent = `Yes, remove ${info.name}`; return; }
        closeMenu();
        on.badge(seat, 'remove');
      });
    }
    btn('Close', 'quiet', closeMenu);
    a.anchor.appendChild(menu);
    if (tv) menu.querySelector('button').focus();
  }
  hud.addEventListener('pointerdown', (e) => { if (menu && !e.target.closest('.menu') && !e.target.closest('.seat-tag')) closeMenu(); });

  // ---- little things that float up from a badge ---------------------------------------------
  function float(seat, text, cls = '') {
    const a = anchors.get(seat);
    if (!a) return;
    const f = el('div', `float ${cls}`, text);
    a.anchor.appendChild(f);
    setTimeout(() => f.remove(), 2600);
  }

  // a development card someone just played, laid down in front of them for the table to see
  // brief: the board needs tapping next (the robber, free roads), so it gets out of the way sooner
  function played(seat, html, brief) {
    const a = anchors.get(seat);
    if (!a) return;
    const old = hud.querySelector('.played');
    if (old) old.remove();
    const c = el('div', `played ${brief ? 'brief' : ''}`);
    c.innerHTML = html;
    a.anchor.appendChild(c);
    setTimeout(() => c.remove(), brief ? 3000 : 5000);
  }

  // the offer bubble over the offering player's badge
  function offer(seat, node) {
    for (const a of anchors.values()) { const o = a.anchor.querySelector('.offer'); if (o) o.remove(); }
    const a = anchors.get(seat);
    if (!a || !node) return;
    node.classList.add('offer');
    a.anchor.appendChild(node);
  }

  // a big line across the middle, turned toward one edge
  let bannerT = 0;
  const bannerEl = el('div', 'banner');
  hud.appendChild(bannerEl);
  function banner(text, edge, color) {
    const rot = [0, 90, 180, -90][edge] || 0;
    bannerEl.textContent = text;
    bannerEl.style.setProperty('--seat', color || '#ffcf6b');
    bannerEl.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
    bannerEl.classList.remove('show');
    void bannerEl.offsetWidth;
    bannerEl.classList.add('show');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => bannerEl.classList.remove('show'), 1700);
  }

  window.addEventListener('resize', () => on.relayout());

  // the middle of a seat's badge on screen (where earned cards fly to)
  function badgePoint(seat) {
    const a = anchors.get(seat);
    if (!a) return null;
    const r = a.tag.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  // the barbarians: how near they are and how the knights stand against them, small, in a
  // corner the board leaves free. b: null, or { ship, sail, force, defence }
  let foes = null, foesKey = '';
  function barbarians(b) {
    const key = JSON.stringify(b);
    if (key === foesKey) return;
    foesKey = key;
    if (!foes) { foes = el('div', 'foes'); hud.appendChild(foes); }
    foes.classList.toggle('hidden', !b);
    if (!b) return;
    foes.innerHTML = '';
    foes.appendChild(el('b', '', 'Barbarians'));
    const pips = el('span', 'sail');
    for (let i = 0; i < b.sail; i++) pips.appendChild(el('i', i < b.ship ? 'on' : ''));
    foes.appendChild(pips);
    foes.appendChild(el('span', b.defence >= b.force ? 'safe' : 'risk', `⚔ ${b.defence} vs ${b.force}`)).title = 'Active knights against the barbarians’ strength';
  }

  return { seats, barbarians, float, played, offer, banner, closeMenu, badgePoint };
}
