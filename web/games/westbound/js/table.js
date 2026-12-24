// Westbound — the referee on the shared screen: phones in, messages out. No drawing here; the
// 3D view listens to `emit` and turns taps on the board into tap().
//
//   TABLE.create({ send(pad, msg), emit(event), now(), seed, first(n)?, tv()? })
//   TABLE.restore(snapshotJson, deps)
//
// Phones send { t: 'hb' | 'name' | 'claim' | 'start' | 'want' | 'confirm' | 'cancel' | 'place' | 'throw' | 'act' }.
// Whatever goes on the board is "pending" first: its spots glow, a tap picks one, and only the
// player whose piece it is can Confirm. On a TV (deps.tv) phones aim it themselves
// (view/remote.js), and place() puts it down with no tap and no Confirm.
(function (root) {
  'use strict';
  const req = (name, file) => root[name] || (typeof require === 'function' ? require(file) : null);
  const RULES = req('RULES', './rules.js');
  const CPU = req('CPU', './cpu.js');
  const SEATS = req('SEATS', './seats.js');

  const CPU_STEP = 2200;       // ms between computer moves: slow enough to follow
  const CPU_AFTER_ROLL = 3600; // let the dice land and the cards fly first
  const CPU_ANSWER = 2000;     // a computer player "thinks" before answering an offer
  const DICE_HIDE = 2100;      // phones see the roll only once the dice have landed
  const AWAY_DISCARD = 30000;
  // what a phone may pass straight to the rules
  const ACTS = ['discard', 'steal', 'buyDev', 'play', 'bankTrade', 'offer', 'answer', 'counter', 'confirmTrade', 'cancelOffer', 'endTurn', 'endTrack'];
  const MIN = 2;               // fewest players a game starts with (computer players count)
  const TIMERS = [0, 60, 90, 120];
  // what a piece is placed on
  const SHAPE = { setup: 'vertex', city: 'vertex', settler: 'vertex', train: 'vertex', move: 'vertex', rail: 'edge', outlaw: 'hex' };
  const stepOf = (p) => (p.kind === 'setup' && p.at !== null ? 2 : 1);
  const picked = (p) => p.at !== null && (p.kind !== 'setup' || p.rail !== null);

  function create(deps, saved) {
    const T = {
      seats: saved ? saved.seats : SEATS.create(),
      opts: Object.assign({ goods: 'standard', timer: 0 }, saved && saved.opts),
      state: saved ? saved.state : null,
      pending: null,
      seed: saved ? saved.seed : (deps.seed >>> 0) || 1,
      least: MIN,
    };
    const pads = new Map(); // pad -> { phone, name }
    let cpuAt = 0;
    const offerSeen = {};   // offer id -> when it was first seen
    let turnKey = '', turnAt = 0;
    const awaySince = {};   // seat -> when its phone went away

    const now = () => deps.now();
    const onTv = () => !!(deps.tv && deps.tv());
    const entry = (seat) => SEATS.bySeat(T.seats, seat);
    const nameOf = (seat) => (entry(seat) ? entry(seat).name : 'Someone');
    // a phone can be on two connections for a moment (a new one before the old one drops)
    const padsOfSeat = (seat) => {
      const e = entry(seat);
      if (!e || !e.phone) return [];
      return [...pads].filter(([, p]) => p.phone === e.phone).map(([pad]) => pad);
    };
    const seatOfPad = (pad) => {
      const p = pads.get(pad);
      const e = p && SEATS.byPhone(T.seats, p.phone);
      return e && !e.gone ? e.seat : null;
    };
    const robot = (seat) => SEATS.robot(T.seats, seat);
    const names = () => T.seats.list.slice().sort((a, b) => a.seat - b.seat).map((e) => ({ name: e.name, color: e.color, cpu: e.cpu || e.auto }));
    const you = (seat) => { const e = entry(seat); return { seat, name: e.name, color: e.color }; };
    T.most = () => SEATS.MAX;
    const canStart = () => !T.state && T.seats.list.length >= MIN && T.seats.list.length <= SEATS.MAX;
    const actor = () => (T.state && T.state.phase !== 'over' ? RULES.actor(T.state) : null);

    // ---- what glows ------------------------------------------------------------------------
    // the first cities, the outlaw and free rails open by themselves; the rest opens on 'want'
    function spotsFor(p) {
      const s = T.state;
      if (p.kind === 'move') { const u = s.units.find((x) => x.id === p.unit && x.seat === p.seat); return u ? RULES.targets(s, p.seat, u) : []; }
      return RULES.spots(s, p.seat, p.kind === 'setup' ? 'city' : p.kind);
    }
    function refreshPending() {
      const s = T.state, old = T.pending;
      let next = null;
      // nothing glows while the dice are still tumbling: an outlaw to move would give a seven away
      if (s && s.phase !== 'over' && !T.veil) {
        const seat = actor();
        // the start: a city and its rail are chosen together, then confirmed once
        if (s.phase === 'setup') next = { seat, kind: s.setup.step === 'city' ? 'setup' : 'rail', auto: true };
        else if (s.phase === 'outlaw') next = { seat, kind: 'outlaw', auto: true };
        else if (s.phase === 'track') next = { seat, kind: 'rail', auto: true };
        else if (s.phase === 'main' && old && !old.auto && old.seat === seat) next = { seat, kind: old.kind, auto: false };
      }
      if (next) {
        if (next.kind === 'move') {
          const u = s.units.find((x) => x.id === old.unit);
          Object.assign(next, { unit: old.unit, from: u ? u.at : null, what: u ? u.kind : null });
        }
        next.spots = spotsFor(next);
        const same = old && old.seat === next.seat && old.kind === next.kind && old.unit === next.unit;
        next.at = same && next.spots.includes(old.at) ? old.at : null;
        if (next.kind === 'setup') {
          next.railSpots = next.at === null ? [] : RULES.setupRails(s, next.at);
          next.rail = same && next.at !== null && next.railSpots.includes(old.rail) ? old.rail : null;
        }
        if (!next.spots.length) next = null;
      }
      const moved = JSON.stringify(old) !== JSON.stringify(next);
      T.pending = next;
      if (moved) deps.emit({ t: 'pending' });
    }

    // ---- telling everyone ---------------------------------------------------------------------
    // the host: the first person (not a computer) still in the lobby
    const hostSeat = () => {
      const people = T.seats.list.filter((e) => !e.cpu && !e.gone).sort((a, b) => a.seat - b.seat);
      return people.length ? people[0].seat : null;
    };
    function sendLobby(pad, seat) {
      deps.send(pad, { t: 'lobby', you: you(seat), seats: names(), canStart: canStart(), host: seat === hostSeat(), least: MIN, most: SEATS.MAX, tv: onTv() });
    }
    function sendState(pad, seat) {
      // while the dice are still tumbling, phones keep the hand they had
      const base = { t: 'state', you: you(seat), names: names(), tv: onTv() };
      if (T.veil && T.veil.before.has(seat)) { deps.send(pad, Object.assign(base, { view: T.veil.before.get(seat), pending: null, rolling: true })); return; }
      const q = T.pending;
      let p = null;
      if (q && q.seat === seat) {
        p = { piece: q.kind, ready: picked(q), fixed: q.auto };
        if (q.kind === 'setup') p.step = q.at === null ? 'city' : 'rail';
        if (q.kind === 'move') {
          p.what = q.what;
          // what getting there costs
          if (q.at !== null) { const w = RULES.reach(T.state, seat, T.state.units.find((u) => u.id === q.unit)).get(q.at); p.cost = { fuel: w.fuel, gold: w.gold }; }
        }
        if (onTv()) p.nth = stepOf(q);
      }
      deps.send(pad, Object.assign(base, { view: RULES.view(T.state, seat), pending: p }));
    }
    function sendTo(pad) {
      const seat = seatOfPad(pad);
      if (seat === null) return;
      if (T.state) sendState(pad, seat); else sendLobby(pad, seat);
    }
    function broadcast() { for (const pad of pads.keys()) sendTo(pad); }
    function changed() { refreshPending(); broadcast(); }

    // private news for a phone
    function tell(seat, text) { for (const pad of padsOfSeat(seat)) deps.send(pad, { t: 'news', text }); }
    function news(events) {
      for (const e of events) {
        if (e.t === 'steal') {
          tell(e.to, `You stole 1 ${RULES.NAME[e.res]} from ${nameOf(e.from)}.`);
          tell(e.from, `${nameOf(e.to)} stole 1 ${RULES.NAME[e.res]} from you.`);
        } else if (e.t === 'play' && e.card === 'telegram') for (const k of e.from) tell(k, `${nameOf(e.seat)} received 1 ${RULES.NAME[e.res]} from you.`);
        else if (e.t === 'move') for (const k of e.tolls) tell(k, `${nameOf(e.seat)} paid you 1 gold to use your rails.`);
        else if (e.t === 'link') for (const [k, n] of Object.entries(e.gains)) tell(Number(k), `Your rails joined two cities: ${n} gold.`);
        else if (e.t === 'found' && e.gold) tell(e.seat, `You found ${e.gold} gold there.`);
      }
    }

    function run(seat, action) {
      const r = RULES.apply(T.state, seat, action);
      if (!r.ok) return r;
      deps.emit({ t: 'rules', events: r.events });
      news(r.events);
      if (T.state.phase === 'over') deps.emit({ t: 'over', seat: T.state.winner });
      changed();
      return r;
    }

    function roll(seat, power, angle) {
      const before = new Map(T.state.seats.map((_, k) => [k, RULES.view(T.state, k)]));
      const badges = RULES.badges(T.state);
      const r = RULES.apply(T.state, seat, { t: 'roll' });
      if (!r.ok) return r;
      T.veil = { until: now() + DICE_HIDE, before, badges };
      deps.emit({ t: 'throw', seat, edge: entry(seat).edge, power, angle, dice: r.events[0].dice.slice() });
      deps.emit({ t: 'rules', events: r.events });
      if (T.state.phase === 'over') deps.emit({ t: 'over', seat: T.state.winner });
      changed();
      return r;
    }

    // ---- lobby ------------------------------------------------------------------------------
    T.join = ({ pad, phone, name }) => {
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 16);
      pads.set(pad, { phone, name });
      const r = SEATS.join(T.seats, { phone, name });
      if (r.kind === 'ask') { deps.send(pad, { t: 'ask', choices: r.choices }); return; }
      if (r.kind === 'watch') { deps.send(pad, { t: 'watch' }); return; }
      delete awaySince[r.seat];
      deps.emit({ t: 'seats' });
      if (T.state) sendTo(pad); else broadcast();
    };
    T.leave = (pad) => {
      const p = pads.get(pad);
      if (!p) return;
      const seat = seatOfPad(pad);
      pads.delete(pad);
      if ([...pads.values()].some((q) => q.phone === p.phone)) return; // still here on another connection
      SEATS.leave(T.seats, p.phone);
      if (seat !== null) awaySince[seat] = now();
      deps.emit({ t: 'seats' });
      if (!T.state) broadcast();
    };
    T.addCpu = () => {
      if (!SEATS.addCpu(T.seats)) return false;
      deps.emit({ t: 'seats' });
      broadcast();
      return true;
    };
    T.drop = (seat) => {
      const e = entry(seat);
      if (!e || !SEATS.drop(T.seats, seat)) return false;
      for (const [pad, p] of pads) if (p.phone === e.phone && e.phone) deps.send(pad, { t: 'reject', why: 'removed' });
      deps.emit({ t: 'seats' });
      broadcast();
      return true;
    };
    T.moveSeat = (seat, edge, pos) => {
      if (!SEATS.move(T.seats, seat, edge, pos)) return false;
      deps.emit({ t: 'seats' });
      return true;
    };
    // on a TV nobody sits round the screen: a name dragged up or down the list only changes the
    // turn order. The places round the table stay, and are dealt out again in the new order.
    T.reorder = (seat, index) => {
      const list = SEATS.order(T.seats), e = entry(seat);
      if (T.state || !e) return false;
      const n = list.length, places = list.map((x, i) => ({ edge: x.edge, pos: (i + 1) / (n + 1) }));
      list.splice(list.indexOf(e), 1);
      list.splice(Math.max(0, Math.min(n - 1, index)), 0, e);
      list.forEach((x, i) => Object.assign(x, places[i]));
      deps.emit({ t: 'seats' });
      return true;
    };
    T.setOption = (key, value) => {
      if (T.state || (key === 'goods' ? !RULES.GOODS[value] : key !== 'timer' || !TIMERS.includes(value))) return false;
      T.opts[key] = value;
      deps.emit({ t: 'seats' });
      return true;
    };
    T.start = () => {
      if (!canStart()) return false;
      // a random first player (from the game's seed, so a saved game replays the same)
      const n = T.seats.list.length;
      SEATS.start(T.seats, deps.first ? deps.first(n) : (Math.imul(T.seed ^ 0x9e3779b9, 2654435761) >>> 0) % n);
      T.state = RULES.newGame({ seats: n, seed: T.seed, goods: RULES.GOODS[T.opts.goods] });
      deps.emit({ t: 'start' });
      cpuAt = now() + CPU_STEP;
      changed();
      return true;
    };
    // the end screen's Play again / Back to lobby: same people, new numbers next time
    T.again = () => {
      T.seats.list = T.seats.list.filter((e) => !e.gone && (e.cpu || e.online));
      for (const e of T.seats.list) e.auto = false;
      for (const k of Object.keys(offerSeen)) delete offerSeen[k];
      for (const k of Object.keys(awaySince)) delete awaySince[k];
      T.seats.started = false;
      T.state = T.pending = T.veil = null;
      T.seed = (Math.imul(T.seed, 1664525) + 1013904223) >>> 0;
      turnKey = '';
      deps.emit({ t: 'seats' });
      broadcast();
    };

    // ---- the board ----------------------------------------------------------------------------
    T.tap = (shape, id) => {
      const p = T.pending;
      if (!p || robot(p.seat)) return false;
      if (p.kind === 'setup' && shape === 'edge') {
        if (p.at === null || !p.railSpots.includes(id)) return false;
        p.rail = id;
      } else {
        if (SHAPE[p.kind] !== shape || !p.spots.includes(id)) return false;
        p.at = id;
        if (p.kind === 'setup') { p.railSpots = RULES.setupRails(T.state, id); p.rail = null; }
      }
      deps.emit({ t: 'pending' });
      for (const pad of padsOfSeat(p.seat)) sendTo(pad);
      return true;
    };
    // on a TV: who has a piece to put down now, and where it may go
    T.placements = () => {
      const p = T.pending;
      if (!p || robot(p.seat)) return [];
      const two = stepOf(p) === 2, ids = two ? p.railSpots : p.spots;
      return ids.length ? [{ seat: p.seat, kind: p.kind, what: p.what || null, unit: p.unit, step: stepOf(p), shape: two ? 'edge' : SHAPE[p.kind], ids, first: two ? p.at : p.kind === 'move' ? p.from : null, shape0: 'vertex' }] : [];
    };
    // put this seat's piece down on a spot. The last spot it needs also confirms it.
    T.place = (seat, id) => {
      const at = T.placements().find((x) => x.seat === seat);
      if (!at || !at.ids.includes(id) || !T.tap(at.shape, id)) return false;
      if (picked(T.pending)) confirm(seat);
      return true;
    };
    T.seatOfPad = seatOfPad;
    T.padsOfSeat = padsOfSeat;
    T.refresh = broadcast;
    // who steers the view: the player whose turn it is
    T.viewer = () => actor();

    function confirm(seat) {
      const p = T.pending;
      if (!p || p.seat !== seat || !picked(p)) return;
      if (p.kind === 'setup') {
        const { at, rail } = p;
        if (run(seat, { t: 'placeCity', v: at }).ok) run(seat, { t: 'placeRail', e: rail });
        return;
      }
      const a = T.state.phase === 'setup' ? { t: 'placeRail', e: p.at } : p.kind === 'outlaw' ? { t: 'moveOutlaw', hex: p.at }
        : p.kind === 'move' ? { t: 'move', unit: p.unit, to: p.at } : { t: 'build', piece: p.kind, at: p.at };
      if (!p.auto) T.pending = null;
      const r = run(seat, a);
      if (!r.ok) changed();
    }

    // ---- phones ---------------------------------------------------------------------------------
    T.message = (pad, m) => {
      if (!m || typeof m !== 'object') return;
      const p = pads.get(pad);
      if (!p) return;
      if (m.t === 'claim') {
        if (SEATS.claim(T.seats, p.phone, m.seat)) { delete awaySince[m.seat]; deps.emit({ t: 'seats' }); sendTo(pad); }
        else { const r = SEATS.join(T.seats, p); deps.send(pad, r.kind === 'ask' ? { t: 'ask', choices: r.choices } : { t: 'watch' }); }
        return;
      }
      const seat = seatOfPad(pad);
      if (seat === null) return;
      const oops = (why) => deps.send(pad, { t: 'oops', why });
      // someone using their own phone takes their seat back from the computer
      if (m.t !== 'hb' && entry(seat).auto) { entry(seat).auto = false; deps.emit({ t: 'seats' }); broadcast(); }
      if (m.t === 'name') {
        const e = entry(seat);
        e.name = String(m.name || '').replace(/\s+/g, ' ').trim().slice(0, 16) || e.name;
        deps.emit({ t: 'seats' });
        broadcast();
        return;
      }
      if (m.t === 'start') { if (!T.state && seat === hostSeat()) T.start(); return; }
      if (!T.state || T.state.phase === 'over') return;
      switch (m.t) {
        case 'want': {
          if (actor() !== seat || T.state.phase !== 'main' || T.veil) return;
          const v = RULES.view(T.state, seat);
          if (m.piece === 'move') {
            const u = v.units.find((x) => x.id === m.unit);
            if (!u) return;
            if (!u.can) { oops(u.why || "It can't move now"); return; }
            T.pending = { seat, kind: 'move', unit: u.id, auto: false, at: null, spots: [] };
          } else {
            if (!Object.prototype.hasOwnProperty.call(v.options.build, m.piece)) return;
            if (!v.options.build[m.piece]) { oops(v.options.why[m.piece]); return; }
            T.pending = { seat, kind: m.piece, auto: false, at: null, spots: [] };
          }
          deps.emit({ t: 'pending' });
          changed();
          return;
        }
        case 'cancel': {
          const q = T.pending;
          if (!q || q.seat !== seat) return;
          if (q.auto) { q.at = null; if (q.kind === 'setup') { q.rail = null; q.railSpots = []; } } else T.pending = null;
          deps.emit({ t: 'pending' });
          changed();
          return;
        }
        case 'confirm': confirm(seat); return;
        case 'throw': {
          const power = Math.max(0, Math.min(1, Number(m.power) || 0.5));
          const angle = Math.max(-1, Math.min(1, Number(m.angle) || 0));
          const r = roll(seat, power, angle);
          if (!r.ok) { oops(r.why); return; }
          cpuAt = Math.max(cpuAt, now() + CPU_AFTER_ROLL);
          return;
        }
        case 'act': {
          if (!m.a || !ACTS.includes(m.a.t)) return;
          const r = run(seat, m.a);
          if (!r.ok) oops(r.why);
          return;
        }
        default:
      }
    };

    // ---- the menu on a player's name -----------------------------------------------------------
    T.badge = (seat, choice) => {
      if (!T.state || !entry(seat)) return false;
      if (choice === 'skip') return actor() === seat && run(-1, { t: 'skipTurn', seat }).ok;
      if (choice === 'cpu') {
        const ok = SEATS.toCpu(T.seats, seat);
        deps.emit({ t: 'seats' });
        broadcast();
        return ok;
      }
      if (choice !== 'remove') return false;
      const gone = padsOfSeat(seat);
      if (!run(-1, { t: 'removeSeat', seat }).ok) return false;
      SEATS.remove(T.seats, seat);
      for (const pad of gone) deps.send(pad, { t: 'reject', why: 'removed' });
      deps.emit({ t: 'seats' });
      broadcast();
      return true;
    };

    // ---- the clock ------------------------------------------------------------------------------
    T.tick = () => {
      const s = T.state, t = now();
      if (T.veil && t >= T.veil.until) { T.veil = null; refreshPending(); broadcast(); deps.emit({ t: 'unveil' }); }
      if (T.veil || !s || s.phase === 'over') return; // nothing moves on until the dice land

      // whose turn it is changed: restart the turn timer
      const key = s.phase === 'setup' ? `s${s.setup.index}` : `t${s.turnNo}`;
      if (key !== turnKey) { turnKey = key; turnAt = t; }

      // computer players' answers to offers
      for (const o of s.offers) {
        if (offerSeen[o.id] === undefined) offerSeen[o.id] = t;
        if (t - offerSeen[o.id] < CPU_ANSWER) continue;
        for (const k of o.to) if (o.answers[k] === null && robot(k) && o.from !== k) run(k, { t: 'answer', offer: o.id, answer: CPU.answer(s, k, o) });
      }
      // phones that are away and owe cards
      if (s.phase === 'discard') {
        for (const k of Object.keys(s.owed).map(Number)) {
          if (!robot(k) && !entry(k).online && awaySince[k] !== undefined && t - awaySince[k] >= AWAY_DISCARD) run(-1, { t: 'autoDiscard', seat: k });
        }
      }
      // the turn timer
      const a = actor();
      if (T.opts.timer > 0 && a !== null && !robot(a) && s.phase !== 'discard' && t - turnAt >= T.opts.timer * 1000) { run(-1, { t: 'skipTurn', seat: a }); return; }

      // computer moves, one at a time
      if (t < cpuAt) return;
      for (const k of RULES.acting(s)) {
        const act = robot(k) && CPU.next(s, k);
        if (!act) continue;
        if (act.t === 'roll') { roll(k, 0.4 + ((t / 250) % 5) / 10, 0); cpuAt = t + CPU_AFTER_ROLL; } else { run(k, act); cpuAt = t + CPU_STEP; }
        return;
      }
    };
    // something is being shown: computers wait, and the turn timer gets the time back
    let heldUntil = 0;
    T.hold = (ms) => {
      const t = now(), until = t + ms;
      cpuAt = Math.max(cpuAt, until);
      if (until > heldUntil) { turnAt += until - Math.max(heldUntil, t); heldUntil = until; }
    };

    // the names round the table keep their old counts while the dice tumble
    T.badges = () => (T.state ? (T.veil ? T.veil.badges.map((b) => Object.assign({}, b)) : RULES.badges(T.state)) : []).map((b) => {
      const e = entry(b.seat);
      return Object.assign(b, { name: e.name, color: e.color, edge: e.edge, pos: e.pos, online: e.online, cpu: e.cpu, auto: e.auto });
    });
    T.snapshot = () => JSON.stringify({ v: 1, seats: T.seats, opts: T.opts, state: T.state, seed: T.seed });

    if (saved) {
      // nobody's phone is connected yet after a reload
      for (const e of T.seats.list) if (!e.cpu && !e.gone) { e.online = false; awaySince[e.seat] = now(); }
      refreshPending();
    }
    return T;
  }

  function restore(json, deps) {
    const saved = JSON.parse(json);
    return saved && saved.v === 1 ? create(deps, saved) : null;
  }

  const TABLE = { create, restore, TIMERS };
  if (typeof module === 'object' && module.exports) module.exports = TABLE;
  else root.TABLE = TABLE;
})(this);
