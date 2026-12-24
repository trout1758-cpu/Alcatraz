// Settlers — on the phone: the playbook behind the ? at the top (js/playbook.js has its words),
// and the play-along tutorial's box over the middle of the screen (js/tutor.js picks the step).
// In a game the playbook takes the middle, like every other screen: whose turn it is and the
// resource cards stay where they are.
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { PLAYBOOK, TUTOR, RULES, DEVCARDS, PROGRESSCARDS, CITIES } = root;
  const KEPT = 'hpp-settlers-tutor';
  const TRACK_ORDER = (t) => PROGRESSCARDS.ORDER.filter((c) => CITIES.TRACK_OF[c] === t);

  // io: { message(): the last lobby or state message, sheet(), offer(v), art(id), chips(cost), fill, nav }
  function create(io) {
    const tutor = TUTOR.create({
      get: () => { try { return localStorage.getItem(KEPT); } catch (e) { return null; } },
      set: (x) => { try { localStorage.setItem(KEPT, x); } catch (e) { /* private mode */ } },
    });
    let at = null;      // null: closed; 'home', 'tutor', or a chapter's id
    let was = null;     // the moment before this one
    let step = null;    // the step in the box
    const glow = document.head.appendChild(document.createElement('style'));

    const view = () => { const m = io.message(); return m && m.t === 'state' ? m.view : null; };
    const now = () => { const m = io.message(); return view() ? TUTOR.context(m, io.sheet(), io.offer(m.view)) : null; };
    // what a page may use
    function about() {
      const m = io.message() || {}, ex = (view() || m).expansions || {};
      return {
        ex, tv: !!m.tv, win: (view() || m).win || RULES.winFor(ex),
        art: io.art, cost: io.chips,
        devCards: () => cards(DEVCARDS, DEVCARDS.ORDER, (c) => RULES.DECK[c] + (ex.fiveSix ? RULES.MORE_CARDS[c] || 0 : 0), ex),
        progressCards: (t) => cards(PROGRESSCARDS, TRACK_ORDER(t), (c) => CITIES.PROGRESS[t][c], ex),
      };
    }
    // each card of a deck, small, with its whole text beside it
    function cards(from, list, n, ex) {
      const words = (c) => { const x = from.CARDS[c].full; return typeof x === 'function' ? x({ seafarers: ex.seafarers }) : x; };
      return list.map((c) => `<div class="bk-card">${from.html(c, { seafarers: ex.seafarers })}<div><b>${from.CARDS[c].name}</b><small>${n(c)} in the deck</small>${words(c).map((t) => `<p>${t}</p>`).join('')}</div></div>`).join('');
    }

    // ---- the playbook ---------------------------------------------------------------------
    function homePage(c) {
      const { here, other } = PLAYBOOK.chapters(c.ex), m = now();
      const row = (ch) => `<button class="bk-row" data-go="${ch.id}"><b>${ch.title}</b><small>${ch.pages.map((p) => p.title).join(' · ')}</small></button>`;
      const p = m && PLAYBOOK.page(TUTOR.pageNow(m));
      return `<div class="nav"><h2>Playbook</h2></div>` +
        (p ? `<button class="bk-row now" data-page="${p.id}"><small>About right now</small><b>${p.title}</b></button>` : '') +
        `<button class="bk-row" data-go="tutor"><b>Play-along tutorial <em>${PLAYBOOK.parts.some((x) => tutor.on(x.id) && inGame(x, c)) ? 'On' : 'Off'}</em></b><small>Shows you what to do, step by step, as it comes up</small></button>` +
        `<h3>Rules for this game</h3>${here.map(row).join('')}` +
        (other.length ? `<h3>Not in this game</h3>${other.map(row).join('')}` : '');
    }
    function chapterPage(ch, c) {
      // a chapter that isn't in this game reads as if it were
      const x = ch.part === 'base' ? (ch.without ? Object.assign({}, c, { ex: Object.assign({}, c.ex, ...ch.without.map((w) => ({ [w]: false }))) }) : c) : Object.assign({}, c, { ex: Object.assign({}, c.ex, { [ch.part]: true }) });
      return `${io.nav(ch.title)}${ch.pages.length > 2 ? `<div class="bk-jump">${ch.pages.map((p) => `<button data-page="${p.id}">${p.title}</button>`).join('')}</div>` : ''}` +
        ch.pages.map((p) => `<section class="bk-page" data-id="${p.id}"><h3>${p.title}</h3>${p.html(x)}</section>`).join('');
    }
    const inGame = (p, c) => p.id === 'base' || !!c.ex[p.id];
    const toggle = (id, name, on) => `<button class="bk-switch" role="switch" aria-checked="${on}" data-part="${id}"><span>${name}</span><i></i></button>`;
    function tutorPage(c) {
      const list = PLAYBOOK.parts.filter((p) => inGame(p, c));
      return `${io.nav('Play-along tutorial')}<p>It explains each part of the game the first time it comes up for you. It only changes your own phone, and you can switch it at any time.</p>` +
        list.map((p) => toggle(p.id, p.name, tutor.on(p.id))).join('') +
        '<p class="bk-fine">Switching one off and on again starts it from the beginning.</p>';
    }
    function drawBook() {
      const el = $('book');
      $('help').classList.toggle('open', !!at);
      $('help').setAttribute('aria-label', at ? 'Close the playbook' : 'Playbook');
      $('help').setAttribute('aria-expanded', String(!!at));
      el.classList.toggle('hidden', !at);
      if (!at) return;
      const home = $('game').classList.contains('hidden') ? document.body : $('body');
      if (el.parentNode !== home) home.appendChild(el);
      const c = about(), { here, other } = PLAYBOOK.chapters(c.ex);
      const ch = here.concat(other).find((x) => x.id === at);
      io.fill($('book-page'), at === 'tutor' ? tutorPage(c) : ch ? chapterPage(ch, c) : homePage(c));
      // the game doesn't wait for a reader: say when it needs them
      const m = now();
      const call = !m || m.v.phase === 'over' ? '' : m.offer ? 'Answer the trade offer' : m.needed ? 'The game is waiting for you' : m.v.mine ? 'Back to your turn' : '';
      io.fill($('book-foot'), call ? `<button class="big" data-shut="1">${call}</button>` : '');
    }
    function open(where, page) {
      at = where;
      draw();
      $('book-page').scrollTop = 0;
      if (page) jump(page);
    }
    function jump(page) {
      const el = $('book-page').querySelector(`[data-id="${page}"]`);
      if (el && el.previousElementSibling && el.previousElementSibling.classList.contains('bk-page')) el.scrollIntoView();
      else $('book-page').scrollTop = 0;
    }
    function toPage(id) {
      const { here, other } = PLAYBOOK.chapters(about().ex);
      const ch = here.concat(other).find((x) => x.pages.some((p) => p.id === id));
      if (ch) open(ch.id, id);
    }
    const close = () => { at = null; draw(); };

    $('help').addEventListener('click', () => (at ? close() : open('home')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && at) close(); });
    $('book').addEventListener('click', (e) => {
      e.stopPropagation(); // (it lies over the game's own buttons)
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.shut) close();
      else if (d.open === 'home') open('home');
      else if (d.go) open(d.go);
      else if (d.page) { if (at === 'home') toPage(d.page); else jump(d.page); }
      else if (d.part) { tutor.set(d.part, !tutor.on(d.part)); draw(); }
    });

    // ---- the tutorial -----------------------------------------------------------------------
    function drawCoach() {
      const c = now();
      if (c && was) tutor.watch(was, c);
      was = c;
      step = c && !at ? tutor.next(c) : null;
      $('coach').classList.toggle('hidden', !step);
      io.fill($('coach'), step ? `<div class="coach-in" role="status"><b>${step.title}</b><p>${step.text}</p><div><button data-coach="ok">Got it</button><button class="plain" data-coach="more">Read more</button></div></div>` : '');
      const css = step && step.point ? `#game :is(${step.point}) { animation: point 1.5s ease-in-out infinite; }` : '';
      if (glow.textContent !== css) glow.textContent = css;
    }
    $('coach').addEventListener('click', (e) => {
      const b = e.target.closest('[data-coach]');
      if (!b || !step) return;
      const { key, page } = step;
      if (b.dataset.coach === 'more') toPage(page); else { tutor.learn(key); draw(); }
    });
    // before a game, each player can switch all of it on for themselves
    const all = () => PLAYBOOK.parts.every((p) => tutor.on(p.id));
    $('wait-tutor').addEventListener('click', () => { const yes = !all(); for (const p of PLAYBOOK.parts) tutor.set(p.id, yes); draw(); });

    function draw() {
      const m = io.message();
      if (m) tutor.hear(m.tutor);
      drawCoach();
      drawBook();
      io.fill($('wait-tutor'), '<span><b>Play-along tutorial</b><small>New to the game? It shows you what to do as you play.</small></span><i></i>');
      $('wait-tutor').setAttribute('aria-checked', String(all()));
    }
    return { draw, tutor };
  }

  root.BOOK = { create };
})(window);
