// Settlers — the tablet's referee: phones in, messages out. No drawing here; the
// 3D view listens to `emit` and turns taps on the board into tap().
//
//   TABLE.create({ send(pad, msg), emit(event), now(), seed, first(n)? })  first: who starts (default: random from the seed)
//   TABLE.restore(snapshotJson, deps)
//
// deps.tv(): is the game on a TV? Then phones aim the pieces themselves (view/remote.js) and
// place() puts one down, with no tap on the board and no Confirm.
//
// deps.tutor(): the parts of the tutorial switched on in Settings, for the phones (js/tutor.js).
//
// Phones send { t: 'hb' | 'name' | 'claim' | 'want' | 'confirm' | 'cancel' | 'throw' | 'act' }.
// A placement (a setup piece, a build, the robber) is "pending": its spots glow
// on the board, a tap picks one, and only the player whose piece it is can Confirm.
(function (root) {
  'use strict';
  const req = (name, file) => root[name] || (typeof require === 'function' ? require(file) : null);
  const RULES = req('RULES', './rules.js');
  const CPU = req('CPU', './cpu.js');
  const SEATS = req('SEATS', './seats.js');
  const BOARD = req('BOARD', './board.js');
  const RECAP = req('RECAP', './recap.js');
  const { CK, CITIES, EX, EXPLORERS } = RULES;

  const CPU_STEP = 2200;      // ms between CPU moves: slow enough to follow on the tablet
  const CPU_AFTER_ROLL = 3600; // let the dice land and the cards fly first
  const CPU_ANSWER = 2000;    // a CPU "thinks" before answering an offer
  const CPU_PASS = 700;       // a CPU with nothing to build between turns passes quickly
  const WINDOW_MS = 10000;    // the building window between turns (5-6 players)
  const WINDOW_GRACE = 10000; // ...kept open up to this much longer while someone has a spot picked
  const DICE_HIDE = 2100;     // phones see the roll only once the dice have landed
  const AWAY_DISCARD = 30000;
  // what a phone may pass straight to the rules
  const ACTS = ['discard', 'pickGold', 'steal', 'buyDev', 'play', 'bankTrade', 'offer', 'answer', 'counter', 'confirmTrade', 'cancelOffer', 'endTurn', 'endRoadBuilding', 'passBuild', 'fish', 'passBoot', 'coinTrade', 'improve', 'progress', 'task', 'wind'];
  const MIN = 2;      // fewest players a game starts with (CPUs count)
  const BASE_MAX = 4; // players without the 5-6 player expansion
  const TAP_KIND = Object.assign({ settlement: 'vertex', city: 'vertex', road: 'edge', bridge: 'edge', ship: 'edge', camel: 'edge', robber: 'hex', fight: 'hex', moveShip: 'edge' }, CITIES.TAP, EXPLORERS.TAP);
  // pieces chosen in two taps: a settlement then its road (setup), a ship then where it sails
  // to, and the like for Cities & Knights (CITIES.TWO)
  const TWO_STEP = Object.assign({ setup: true, moveShip: true, sail: true }, ...CITIES.TWO.map((k) => ({ [k]: true })));
  // is everything picked that has to be?
  const stepOf = (p) => (TWO_STEP[p.kind] && p.at !== null ? 2 : 1);
  const picked = (p) => p.at !== null && (!TWO_STEP[p.kind] || p.road !== null || CITIES.MAY_STOP.includes(p.kind));

  function create(deps, saved) {
    const T = {
      seats: saved ? saved.seats : SEATS.create(),
      opts: saved ? saved.opts : { layout: 'random', tokens: 'random', timer: 0 },
      state: saved ? saved.state : null,
      pending: null,
      // what has happened so far, for the recap at the end (js/recap.js). A game saved before
      // there was one has none.
      log: (saved && saved.log) || null,
      seed: saved ? saved.seed : (deps.seed >>> 0) || 1,
    };
    // expansions are boxes ticked in the lobby (RULES.EXPANSIONS); a game saved before
    // there were any has none
    T.opts.expansions = Object.assign({}, ...RULES.EXPANSIONS.map((x) => ({ [x.id]: false })), T.opts.expansions || {});
    // points to win picked in the lobby; null follows what the expansions ask for
    T.opts.goal = T.opts.goal || null;
    // the building window: each builder's own placement, seat -> { seat, kind, at, spots, since }
    T.wpend = {};
    let windowKey = '', windowEnds = 0;
    const pads = new Map(); // pad -> { phone, name }
    let cpuAt = 0;
    const offerSeen = {};   // offer id -> when it was first seen
    let turnKey = '', turnAt = 0;
    const awaySince = {};   // seat -> when its phone went away

    const now = () => deps.now();
    const onTv = () => !!(deps.tv && deps.tv());
    const tutor = () => (deps.tutor ? deps.tutor() : {});
    const entry = (seat) => SEATS.bySeat(T.seats, seat);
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
    // how many may play: 4, or 6 with the 5-6 player expansion
    const most = () => (T.opts.expansions.fiveSix ? SEATS.MAX : BASE_MAX);
    T.most = most;
    T.least = MIN;
    const canStart = () => !T.state && T.seats.list.length >= MIN && T.seats.list.length <= most();
    // a fifth player at the table brings in the 5-6 player expansion by itself
    // (other expansions stay as they are: they all work with 5-6 players)
    function fitSeats() {
      if (T.seats.list.length > BASE_MAX && !T.opts.expansions.fiveSix) T.opts.expansions.fiveSix = true;
    }

    // ---- who is acting, and what glows -------------------------------------------
    function actor() {
      const s = T.state;
      if (!s || s.phase === 'over') return null;
      return RULES.actor(s);
    }

    // setup pieces, the robber and free roads open by themselves; builds open on 'want'
    function refreshPending() {
      const s = T.state;
      const old = T.pending;
      let next = null;
      // nothing glows while the dice are still tumbling: a robber to move would give a seven away
      if (s && s.phase !== 'over' && !T.veil) {
        const seat = actor();
        // setup: the settlement and its road are chosen together, then confirmed once
        if (s.phase === 'setup') next = { seat, kind: s.setup.step === 'settlement' ? 'setup' : 'road', auto: true };
        else if (s.phase === 'robber') next = { seat, kind: 'robber', auto: true };
        else if (s.phase === 'caravan') next = { seat, kind: 'camel', auto: true };
        else if (s.phase === 'tasks') {
          const task = s.tasks.find((x) => CITIES.BOARD_TASKS.includes(x.k));
          if (task) next = { seat: task.seat, kind: task.k, auto: true };
        }
        else if (s.phase === 'roadBuilding') {
          // free roads; with Seafarers the phone can switch to free ships (and back)
          const v = RULES.view(s, seat).options.buildable;
          let kind = old && old.seat === seat && old.kind === 'ship' ? 'ship' : 'road';
          if (!v[kind]) kind = kind === 'road' ? 'ship' : 'road';
          next = { seat, kind, auto: true, free: true };
        } else if ((s.phase === 'main' || s.phase === 'special') && old && !old.auto && old.seat === seat) next = { seat, kind: old.kind, auto: false };
      }
      if (next) {
        next.spots = next.kind === 'robber' ? RULES.robberSpots(s)
          : next.kind === 'moveShip' ? RULES.moveSpots(s, next.seat)
            : RULES.spots(s, next.seat, next.kind === 'setup' ? 'settlement' : next.kind);
        next.free = !!next.free;
        next.at = old && old.seat === next.seat && old.kind === next.kind && next.spots.includes(old.at) ? old.at : null;
        if (TWO_STEP[next.kind]) {
          next.roadSpots = next.at === null ? [] : secondSpots(next.kind, next.at, next.seat);
          next.road = old && old.kind === next.kind && next.at !== null && next.roadSpots.includes(old.road) ? old.road : null;
        }
        if (!next.spots.length) next = null;
      }
      let changed = JSON.stringify(old) !== JSON.stringify(next);
      T.pending = next;
      // the building window: drop placements that can't happen any more, refresh the rest
      const was = JSON.stringify(T.wpend);
      for (const k of Object.keys(T.wpend)) {
        const w = T.wpend[k];
        const v = s && s.phase === 'special' && !T.veil ? RULES.view(s, w.seat) : null;
        if (!v || !v.special || !v.options.buildable[w.kind]) { delete T.wpend[k]; continue; }
        w.spots = RULES.spots(s, w.seat, w.kind);
        if (!w.spots.includes(w.at)) w.at = null;
      }
      if (JSON.stringify(T.wpend) !== was) changed = true;
      if (changed) deps.emit({ t: 'pending' });
    }

    // the second tap of a two-step piece: the roads that could go with a setup settlement on
    // corner v, or where a ship lifted off edge v could sail to
    const secondSpots = (kind, at, seat) => (CITIES.TWO.includes(kind) ? CK.second(T.state, seat, kind, at) : kind === 'setup' ? RULES.setupRoads(T.state, at) : kind === 'sail' ? EX.targets(T.state, seat, at) : RULES.moveTargets(T.state, seat, at));

    // ---- telling everyone ------------------------------------------------------------
    // the host: the first person (not a CPU) still in the lobby
    const hostSeat = () => {
      const people = T.seats.list.filter((e) => !e.cpu && !e.gone).sort((a, b) => a.seat - b.seat);
      return people.length ? people[0].seat : null;
    };
    function sendLobby(pad, seat) {
      deps.send(pad, { t: 'lobby', you: you(seat), seats: names(), canStart: canStart(), host: seat === hostSeat(), least: MIN, most: most(), tv: onTv(), tutor: tutor(), expansions: T.opts.expansions, win: T.goal() });
    }
    T.setupPiece = () => (T.state.phase === 'setup' ? RULES.setupPiece(T.state) : 'settlement');
    function sendState(pad, seat) {
      const q = T.wpend[seat] || T.pending;
      let p = null;
      if (q && q.seat === seat) {
        p = TWO_STEP[q.kind]
          ? { piece: q.kind, ready: picked(q), step: q.kind === 'setup' ? (q.at === null ? 'settlement' : 'road') : (q.at === null ? 'ship' : 'target') }
          : { piece: q.kind, ready: q.at !== null };
        // (with some expansions a building of the setup is a port or a city)
        if (q.kind === 'setup' && T.setupPiece() !== 'settlement') p.first = T.setupPiece();
        if (onTv()) p.nth = stepOf(q);
      }
      // while the dice are still tumbling on the tablet, phones keep the hand they had
      if (T.veil && T.veil.before.has(seat)) {
        deps.send(pad, { t: 'state', view: T.veil.before.get(seat), you: you(seat), names: names(), pending: null, rolling: true, tv: onTv(), tutor: tutor() });
        return;
      }
      deps.send(pad, { t: 'state', view: RULES.view(T.state, seat), you: you(seat), names: names(), pending: p, tv: onTv(), tutor: tutor() });
    }
    function sendTo(pad) {
      const seat = seatOfPad(pad);
      if (seat === null) return;
      if (T.state) sendState(pad, seat); else sendLobby(pad, seat);
    }
    function broadcast() {
      for (const pad of pads.keys()) sendTo(pad);
    }
    function changed() {
      refreshPending();
      broadcast();
    }

    // private news for a phone: what a steal took
    function tell(seat, text) { for (const pad of padsOfSeat(seat)) deps.send(pad, { t: 'news', text }); }
    const RES_NAME = { wood: 'wood', brick: 'brick', wool: 'wool', grain: 'grain', ore: 'ore', paper: 'paper', cloth: 'cloth', coin: 'coin' };
    function news(events) {
      for (const e of events) {
        const name = (k) => (entry(k) ? entry(k).name : 'Someone');
        if (e.t === 'take') tell(e.from, `${name(e.to)} received ${e.n} ${e.kind ? RES_NAME[e.kind] : e.n === 1 ? 'card' : 'cards'} from you.`);
        if (e.t === 'spied') tell(e.from, `${name(e.to)} took one of your progress cards.`);
        if (e.t !== 'steal' || !e.res) continue;
        const thief = entry(e.to), victim = entry(e.from);
        tell(e.to, `You stole 1 ${RES_NAME[e.res]} from ${victim ? victim.name : 'them'}.`);
        tell(e.from, `${thief ? thief.name : 'Someone'} stole 1 ${RES_NAME[e.res]} from you.`);
      }
    }

    function run(seat, action) {
      const r = RULES.apply(T.state, seat, action);
      if (!r.ok) return r;
      if (T.log) RECAP.note(T.log, T.state, r.events);
      deps.emit({ t: 'rules', events: r.events });
      news(r.events);
      if (T.state.phase === 'over') deps.emit({ t: 'over', seat: T.state.winner });
      changed();
      return r;
    }

    function roll(seat, power, angle) {
      const before = new Map(T.state.seats.map((_, k) => [k, RULES.view(T.state, k)]));
      const badges = RULES.badges(T.state);
      const raids = Object.assign({}, T.state.raids);
      // (the barbarians a roll brings do their worst once the dice have landed)
      const { buildings, men, ship, landed } = JSON.parse(JSON.stringify(T.state));
      const r = RULES.apply(T.state, seat, { t: 'roll' });
      if (!r.ok) return r;
      if (T.log) RECAP.note(T.log, T.state, r.events);
      T.veil = { until: now() + DICE_HIDE, before, badges, raids, board: Object.assign({ buildings }, men ? { men, ship, landed } : {}) };
      deps.emit({ t: 'throw', seat, edge: entry(seat).edge, power, angle, dice: T.state.dice.slice(), event: T.state.event || null });
      deps.emit({ t: 'rules', events: r.events });
      changed();
      return r;
    }

    // ---- lobby ------------------------------------------------------------------------
    T.join = ({ pad, phone, name }) => {
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 16);
      pads.set(pad, { phone, name });
      const r = SEATS.join(T.seats, { phone, name });
      if (r.kind === 'ask') { deps.send(pad, { t: 'ask', choices: r.choices }); return; }
      if (r.kind === 'watch') { deps.send(pad, { t: 'watch' }); return; }
      delete awaySince[r.seat];
      fitSeats();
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
      fitSeats();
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
      if (T.state || !Object.prototype.hasOwnProperty.call(T.opts, key)) return false;
      if (key === 'expansions' || key === 'goal') return false;
      T.opts[key] = value;
      deps.emit({ t: 'seats' });
      return true;
    };
    // points to win. A picked number stays put whatever is ticked; picking the usual
    // number goes back to following the expansions.
    T.goal = () => T.opts.goal || RULES.winFor(T.opts.expansions);
    T.setGoal = (points) => {
      if (T.state || !Number.isInteger(points) || points < RULES.GOAL.min || points > RULES.GOAL.max) return false;
      T.opts.goal = points === RULES.winFor(T.opts.expansions) ? null : points;
      deps.emit({ t: 'seats' });
      broadcast();
      return true;
    };
    // tick or untick an expansion in the lobby. 5-6 players can't come off while more
    // than 4 are seated.
    T.setExpansion = (id, on) => {
      if (T.state || !Object.prototype.hasOwnProperty.call(T.opts.expansions, id)) return false;
      if (id === 'fiveSix' && !on && T.seats.list.length > BASE_MAX) return false;
      T.opts.expansions[id] = !!on;
      deps.emit({ t: 'seats' });
      broadcast();
      return true;
    };

    T.start = () => {
      if (!canStart()) return false;
      // a random first player (from the game's seed, so a saved game replays the same)
      const n = T.seats.list.length;
      SEATS.start(T.seats, deps.first ? deps.first(n) : (Math.imul(T.seed ^ 0x9e3779b9, 2654435761) >>> 0) % n);
      T.state = RULES.newGame({ seats: T.seats.list.length, layout: T.opts.layout, tokens: T.opts.tokens, seed: T.seed, expansions: Object.assign({}, T.opts.expansions), win: T.goal() });
      T.log = RECAP.create(n);
      deps.emit({ t: 'start' });
      cpuAt = now() + CPU_STEP;
      changed();
      return true;
    };

    // the end screen's Play again / Back to lobby: same people, a fresh island next time
    T.again = () => {
      // the next game: whoever is here (and the CPUs), each playing for themselves
      T.seats.list = T.seats.list.filter((e) => !e.gone && (e.cpu || e.online));
      for (const e of T.seats.list) e.auto = false;
      for (const k of Object.keys(offerSeen)) delete offerSeen[k];
      T.seats.started = false;
      T.state = null;
      T.log = null;
      T.pending = null;
      T.wpend = {};
      windowKey = '';
      T.seed = (Math.imul(T.seed, 1664525) + 1013904223) >>> 0;
      for (const k of Object.keys(awaySince)) delete awaySince[k];
      turnKey = '';
      deps.emit({ t: 'seats' });
      broadcast();
    };

    // ---- the board ------------------------------------------------------------------
    T.tap = (kind, id) => {
      const p = T.pending;
      if ((!p || robot(p.seat)) && windowTap(kind, id)) return true;
      if (!p || robot(p.seat)) return false;
      if (p.kind === 'setup') {
        if (kind === 'vertex' && p.spots.includes(id)) { p.at = id; p.roadSpots = secondSpots('setup', id, p.seat); p.road = null; }
        else if (kind === 'edge' && p.at !== null && p.roadSpots.includes(id)) p.road = id;
        else return false;
      } else if (TWO_STEP[p.kind]) {
        // tap a ship to lift it (or a different ship), then where it sails to
        if (kind !== TAP_KIND[p.kind]) return false;
        if (p.at !== null && p.roadSpots.includes(id)) p.road = id;
        else if (p.spots.includes(id)) { p.at = id; p.roadSpots = secondSpots(p.kind, id, p.seat); p.road = null; }
        else return false;
      } else if (TAP_KIND[p.kind] !== kind || !p.spots.includes(id)) return false;
      else p.at = id;
      deps.emit({ t: 'pending' });
      for (const pad of padsOfSeat(p.seat)) sendTo(pad);
      return true;
    };

    // ---- on a TV ------------------------------------------------------------------------
    // who has a piece to put down now, and where it may go: { seat, kind, step 1 or 2, shape
    // of the spots, their ids, first: what the first step picked (and shape0, its shape) }
    T.placements = () => {
      const out = [], p = T.pending;
      if (p && !robot(p.seat)) {
        const two = stepOf(p) === 2;
        const shape = p.kind === 'setup' ? (two ? 'edge' : 'vertex') : TAP_KIND[p.kind];
        const ids = two ? p.roadSpots : p.spots;
        if (ids.length) out.push({ seat: p.seat, kind: p.kind, step: stepOf(p), shape, ids, first: two ? p.at : null, shape0: p.kind === 'setup' ? 'vertex' : shape, window: false });
      } else if (!p) {
        for (const w of Object.values(T.wpend)) if (!robot(w.seat) && w.spots.length) out.push({ seat: w.seat, kind: w.kind, step: 1, shape: TAP_KIND[w.kind], ids: w.spots, first: null, shape0: null, window: true });
      }
      return out;
    };
    // put this seat's piece down on a spot. The last spot it needs also confirms it.
    T.place = (seat, id) => {
      const at = T.placements().find((x) => x.seat === seat);
      if (!at || !at.ids.includes(id)) return false;
      if (at.window) { T.wpend[seat].at = id; confirm(seat); return true; }
      if (!T.tap(at.shape, id)) return false;
      const p = T.pending;
      if (picked(p) && !(TWO_STEP[p.kind] && p.road === null && p.roadSpots.length)) confirm(seat);
      return true;
    };
    // someone is steering their piece: the building window waits a little for them
    T.aiming = (seat) => { if (T.wpend[seat]) T.wpend[seat].aimed = true; };
    T.seatOfPad = seatOfPad;
    T.padsOfSeat = padsOfSeat;
    T.refresh = broadcast;
    // who steers the view: the player whose turn it is
    T.viewer = () => (!T.state || T.state.phase === 'over' ? null : T.state.phase === 'setup' ? actor() : T.state.turn);

    // a tap in the building window goes to whoever's placement glows there; if two people
    // could build on the same spot, to whoever chose to build most recently
    function windowTap(kind, id) {
      const fits = Object.values(T.wpend).filter((w) => !robot(w.seat) && TAP_KIND[w.kind] === kind && w.spots.includes(id));
      if (!fits.length) return false;
      const w = fits.sort((a, b) => b.since - a.since)[0];
      w.at = id;
      deps.emit({ t: 'pending' });
      for (const pad of padsOfSeat(w.seat)) sendTo(pad);
      return true;
    }

    function confirm(seat) {
      const w = T.wpend[seat];
      if (w) {
        if (w.at === null) return;
        const r = run(seat, { t: 'build', piece: w.kind, at: w.at });
        if (r.ok) { delete T.wpend[seat]; changed(); }
        return;
      }
      const p = T.pending;
      if (!p || p.seat !== seat || p.at === null) return;
      if (p.kind === 'setup') {
        if (p.road === null) return;
        // both or neither: check the pair on a copy first
        const trial = JSON.parse(JSON.stringify(T.state));
        if (!RULES.apply(trial, seat, { t: 'placeSettlement', v: p.at }).ok || !RULES.apply(trial, seat, { t: 'placeRoad', e: p.road }).ok) return;
        const road = p.road;
        run(seat, { t: 'placeSettlement', v: p.at });
        run(seat, { t: 'placeRoad', e: road });
        return;
      }
      let a;
      if (T.state.phase === 'setup') a = { t: 'placeRoad', e: p.at };
      else if (p.kind === 'robber') a = { t: 'moveRobber', hex: p.at };
      else if (p.kind === 'camel') a = { t: 'placeCamel', e: p.at };
      else if (p.kind === 'fight') a = { t: 'fight', hex: p.at };
      else if (p.kind === 'moveShip') { if (p.road === null) return; a = { t: 'moveShip', from: p.at, to: p.road }; }
      else if (p.kind in CITIES.TAP) { if (!picked(p)) return; a = CK.action(p.kind, p.at, p.road); }
      else if (EXPLORERS.DO.includes(p.kind)) { if (!picked(p)) return; a = EX.action(p.kind, p.at, p.road); }
      else a = { t: 'build', piece: p.kind, at: p.at };
      const r = run(seat, a);
      if (r.ok && !p.auto) { T.pending = null; changed(); }
    }

    // ---- phones -----------------------------------------------------------------------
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
      // someone using their own phone takes their seat back from the CPU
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
          if (actor() !== seat && !(T.state.special && T.state.special.open.includes(seat))) return;
          const v = RULES.view(T.state, seat);
          // free roads (road building): switch between a road and a ship
          if (T.state.phase === 'roadBuilding') {
            if ((m.piece !== 'road' && m.piece !== 'ship') || !v.options.buildable[m.piece]) return;
            T.pending = { seat, kind: m.piece, auto: true, free: true, at: null, spots: [] };
            changed();
            return;
          }
          if (T.state.phase === 'special') {
            // the building window: everyone in it places their own piece at the same time
            if (!v.special) return;
            if (!v.options.buildable[m.piece]) { deps.send(pad, { t: 'oops', why: (v.options.buildWhy || {})[m.piece] || "You can't build that now" }); return; }
            T.wpend[seat] = { seat, kind: m.piece, at: null, spots: RULES.spots(T.state, seat, m.piece), since: now() };
            changed();
            return;
          }
          if (T.state.phase !== 'main') return;
          if (m.piece === 'moveShip') {
            if (!v.options.moveShip) { deps.send(pad, { t: 'oops', why: "You can't move a ship now" }); return; }
          } else if (m.piece === 'fight') {
            if (!v.options.fight) { deps.send(pad, { t: 'oops', why: v.options.fightWhy || "You can't do that now" }); return; }
          } else if (EXPLORERS.DO.includes(m.piece)) {
            const why = v.explorers ? v.explorers.why[m.piece] : "You can't do that now";
            if (why) { deps.send(pad, { t: 'oops', why }); return; }
          } else if (m.piece in CITIES.TAP) {
            // a wall, a knight or something one does, or a progress card played on the board
            const why = !v.cities || CITIES.BOARD_TASKS.includes(m.piece) ? "You can't do that now" : CITIES.BOARD_CARDS.includes(m.piece)
              ? (v.cities.prog.includes(m.piece) ? v.cities.cardWhy[m.piece] : "You don't have that card") : v.cities.why[m.piece];
            if (why) { deps.send(pad, { t: 'oops', why }); return; }
          } else if (!v.options.buildable[m.piece]) { deps.send(pad, { t: 'oops', why: "You can't build that now" }); return; }
          T.pending = { seat, kind: m.piece, auto: false, at: null, spots: [] };
          changed();
          return;
        }
        case 'cancel':
          if (T.wpend[seat]) { delete T.wpend[seat]; changed(); return; }
          if (T.pending && T.pending.seat === seat) {
            if (T.pending.auto) { T.pending.at = null; if (TWO_STEP[T.pending.kind]) { T.pending.road = null; T.pending.roadSpots = []; } }
            else if (TWO_STEP[T.pending.kind] && T.pending.at !== null && m.step) { T.pending.at = null; T.pending.road = null; T.pending.roadSpots = []; }
            else T.pending = null;
            deps.emit({ t: 'pending' });
            changed();
          }
          return;
        case 'confirm': confirm(seat); return;
        case 'throw': {
          const power = Math.max(0, Math.min(1, Number(m.power) || 0.5));
          const angle = Math.max(-1, Math.min(1, Number(m.angle) || 0));
          const r = roll(seat, power, angle);
          if (!r.ok) { deps.send(pad, { t: 'oops', why: r.why }); return; }
          cpuAt = Math.max(cpuAt, now() + CPU_AFTER_ROLL);
          return;
        }
        case 'act': {
          if (!m.a || !ACTS.includes(m.a.t)) return;
          const r = run(seat, m.a);
          if (!r.ok) deps.send(pad, { t: 'oops', why: r.why });
          return;
        }
        default:
      }
    };

    // ---- the tablet's badge menu ------------------------------------------------------
    T.badge = (seat, choice) => {
      if (!T.state || !entry(seat)) return false;
      if (choice === 'skip') {
        if (actor() !== seat && !T.inWindow(seat)) return false;
        return run(-1, { t: 'skipTurn', seat }).ok;
      }
      if (choice === 'cpu') {
        const ok = SEATS.toCpu(T.seats, seat);
        deps.emit({ t: 'seats' });
        broadcast();
        return ok;
      }
      if (choice === 'remove') {
        const gone = padsOfSeat(seat);
        const r = run(-1, { t: 'removeSeat', seat });
        if (!r.ok) return false;
        SEATS.remove(T.seats, seat);
        for (const pad of gone) deps.send(pad, { t: 'reject', why: 'removed' });
        deps.emit({ t: 'seats' });
        broadcast();
        return true;
      }
      return false;
    };

    // ---- the clock ---------------------------------------------------------------------
    T.tick = () => {
      const s = T.state;
      if (T.veil && now() >= T.veil.until) { T.veil = null; refreshPending(); broadcast(); deps.emit({ t: 'unveil' }); }
      if (T.veil) return; // nothing moves on (timers, CPUs, away discards) until the dice land
      if (!s || s.phase === 'over') return;
      const t = now();

      // whose turn it is changed: restart the turn timer
      const key = s.phase === 'setup' ? `s${s.setup.index}` : s.special ? `t${s.turnNo}w${s.special.by}` : s.phase === 'tasks' ? `t${s.turnNo}k${RULES.actor(s)}` : `t${s.turnNo}`;
      if (key !== turnKey) { turnKey = key; turnAt = t; }

      // the building window between turns: open for WINDOW_MS, a little longer while someone
      // has picked a spot and is about to confirm it
      if (s.phase === 'special') {
        if (windowKey !== `w${s.turnNo}`) { windowKey = `w${s.turnNo}`; windowEnds = t + WINDOW_MS; }
        const picking = Object.values(T.wpend).some((w) => w.at !== null || w.aimed);
        if (t >= windowEnds && !(picking && t < windowEnds + WINDOW_GRACE)) {
          T.wpend = {};
          run(-1, { t: 'closeWindow' });
          return;
        }
      }

      // CPU answers to offers
      for (const o of s.offers) {
        if (offerSeen[o.id] === undefined) offerSeen[o.id] = t;
        if (t - offerSeen[o.id] < CPU_ANSWER) continue;
        for (const k of o.to) {
          if (o.answers[k] === null && robot(k) && o.from !== k) {
            run(k, { t: 'answer', offer: o.id, answer: CPU.answer(s, k, o) });
          }
        }
      }

      // phones that are away and owe a discard (or gold to pick)
      if (s.phase === 'discard' || s.phase === 'gold') {
        const owe = s.phase === 'discard' ? s.owed : s.gold;
        for (const k of Object.keys(owe).map(Number)) {
          if (robot(k) || entry(k).online) continue;
          if (awaySince[k] !== undefined && t - awaySince[k] >= AWAY_DISCARD) run(-1, { t: s.phase === 'discard' ? 'autoDiscard' : 'autoGold', seat: k });
        }
      }

      if (s.phase === 'tasks') {
        for (const k of new Set(s.tasks.map((x) => x.seat))) {
          if (robot(k) || entry(k).online || awaySince[k] === undefined || t - awaySince[k] < AWAY_DISCARD) continue;
          run(-1, { t: 'autoTask', seat: k });
          return;
        }
      }

      // the turn timer
      const a = actor();
      if (T.opts.timer > 0 && a !== null && !robot(a) && s.phase !== 'discard' && s.phase !== 'gold' && t - turnAt >= T.opts.timer * 1000) {
        run(-1, { t: 'skipTurn', seat: a });
        return;
      }

      // CPU moves, one at a time
      if (t < cpuAt) return;
      const movers = RULES.acting(s);
      for (const k of movers) {
        if (!robot(k)) continue;
        const act = CPU.next(s, k);
        if (!act) continue;
        if (act.t === 'roll') { roll(k, 0.4 + ((t / 250) % 5) / 10, 0); cpuAt = t + CPU_AFTER_ROLL; }
        else { run(k, act); cpuAt = t + (act.t === 'passBuild' ? CPU_PASS : CPU_STEP); }
        return;
      }
    };

    // the tablet is showing a cutscene: CPUs wait, and so does the turn timer
    let heldUntil = 0;
    T.hold = (ms) => {
      const t = now(), until = t + ms;
      cpuAt = Math.max(cpuAt, until);
      // the turn timer gets back only the time newly held
      if (until > heldUntil) {
        const more = until - Math.max(heldUntil, t);
        turnAt += more;
        // the building window gets it back too
        if (T.state && T.state.phase === 'special') windowEnds += more;
        heldUntil = until;
      }
    };

    // the building window: is this seat in it, and how long is left (ms, or null)
    T.inWindow = (seat) => !!(T.state && T.state.phase === 'special' && T.state.special.open.includes(seat));
    T.windowLeft = () => (T.state && T.state.phase === 'special' && windowKey === `w${T.state.turnNo}` ? Math.max(0, windowEnds - now()) : null);

    // the badges keep their old card counts while the dice tumble
    T.badges = () => (T.state ? (T.veil ? T.veil.badges.map((b) => Object.assign({}, b)) : RULES.badges(T.state)) : []).map((b) => {
      const e = entry(b.seat);
      return Object.assign(b, { name: e.name, color: e.color, edge: e.edge, pos: e.pos, online: e.online, cpu: e.cpu, auto: e.auto });
    });

    T.snapshot = () => JSON.stringify({ v: 1, seats: T.seats, opts: T.opts, state: T.state, log: T.log, seed: T.seed });

    if (saved) {
      // nobody's phone is connected yet after a reload
      for (const e of T.seats.list) if (!e.cpu && !e.gone) { e.online = false; awaySince[e.seat] = now(); }
      refreshPending();
    }
    return T;
  }

  function restore(json, deps) {
    const saved = JSON.parse(json);
    if (!saved || saved.v !== 1) return null;
    return create(deps, saved);
  }

  const TABLE = { create, restore };
  if (typeof module === 'object' && module.exports) module.exports = TABLE;
  else root.TABLE = TABLE;
})(this);
