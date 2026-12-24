// Settlers — Cities & Knights: the rules this expansion adds, kept apart from the base game.
// No browser code here. rules.js calls install() once with the helpers it shares, and asks
// this file wherever the expansion changes something (all of it does nothing without
// state.expansions.cities).
//
//   Commodities  cities on forest, pasture and mountains pay 1 resource and 1 commodity
//                (paper, cloth, coin). They are held, stolen, traded and discarded like
//                resources, so a hand and the bank simply have three more keys.
//   Improving    level n of a track costs n of its commodity (TRACKS). Level 3 has a power,
//                the first to level 4 gets the metropolis (2 points; a level 5 can take it).
//   Knights      s.men: corner -> { seat, level 1-3, active, woke, up } (woke, up: the turn it
//                was last activated and strengthened). They block corners and cut roads.
//   Event die    three of its sides move the barbarian ship (s.ship, 0 to SAIL) and the other
//                three let players draw progress cards of one track.
//   Barbarians   on the last step they attack: as strong as all the cities together against
//                the active knights. Then every knight stands down. Until the first attack
//                the robber (and pirate) stay where they are.
//   Progress     s.prog: track -> cards, drawn from the front, returned to the back.
//                A seat holds up to HOLD; the two worth a point are laid open at once.
//   Tasks        s.tasks: things particular seats must settle before the game goes on (phase
//                'tasks'), then s.afterTasks: a phase, or 'produce' to finish a roll.
(function (root) {
  'use strict';
  const COM = ['paper', 'cloth', 'coin'];
  const FROM = { forest: 'paper', pasture: 'cloth', mountains: 'coin' }; // what a city adds there
  const TRACKS = {
    trade: { name: 'Trade', com: 'cloth', levels: ['Market', 'Trading House', 'Merchant Guild', 'Bank', 'Great Exchange'], power: 'Trade commodities with the bank 2:1.' },
    politics: { name: 'Politics', com: 'coin', levels: ['Town Hall', 'Church', 'Fortress', 'Cathedral', 'High Assembly'], power: 'Strengthen knights to mighty.' },
    science: { name: 'Science', com: 'paper', levels: ['Abbey', 'Library', 'Aqueduct', 'Theater', 'University'], power: 'Take any 1 resource when a roll pays you nothing.' },
  };
  const TRACK_IDS = Object.keys(TRACKS);
  const RANK = ['', 'basic', 'strong', 'mighty'];
  const SAIL = 7;     // steps from the horizon to the shore
  const HOLD = 4;     // progress cards in hand
  const WALLS = 3;
  const MEN = 2;      // knights of each rank
  const BANK = 12, BIG_BANK = 18;
  const POINTS = 3;   // more points to win
  const COST = { wall: { brick: 2 }, knight: { wool: 1, ore: 1 }, strengthen: { wool: 1, ore: 1 }, activate: { grain: 1 }, medicine: { grain: 1, ore: 2 } };
  const VP_CARDS = ['printer', 'constitution'];
  // the 54 cards: how many of each
  const PROGRESS = {
    science: { alchemist: 2, crane: 2, engineer: 1, inventor: 2, irrigation: 2, medicine: 2, mining: 2, printer: 1, roadBuilding: 2, smith: 2 },
    politics: { bishop: 2, constitution: 1, deserter: 2, diplomat: 2, intrigue: 2, saboteur: 2, spy: 3, warlord: 2, wedding: 2 },
    trade: { commercialHarbor: 2, masterMerchant: 2, merchant: 6, merchantFleet: 2, resourceMonopoly: 4, tradeMonopoly: 2 },
  };
  const TRACK_OF = {};
  for (const t of TRACK_IDS) for (const c of Object.keys(PROGRESS[t])) TRACK_OF[c] = t;
  const FIXED_TOKENS = [2, 12, 6, 8]; // the inventor can't move these
  // tasks settled by tapping the board, one at a time, and those settled on the phone
  const BOARD_TASKS = ['pillage', 'metropolis', 'retreat', 'deserter'];
  // what is placed on the board, and what is tapped for it
  const TAP = {
    wall: 'vertex', knight: 'vertex', activate: 'vertex', strengthen: 'vertex', moveKnight: 'vertex', chase: 'vertex',
    engineer: 'vertex', medicine: 'vertex', smith: 'vertex', intrigue: 'vertex', merchant: 'hex', inventor: 'hex', diplomat: 'edge',
    pillage: 'vertex', metropolis: 'vertex', retreat: 'vertex', deserter: 'vertex',
  };
  const TWO = ['moveKnight', 'inventor', 'smith', 'diplomat']; // chosen in two taps...
  const MAY_STOP = ['smith', 'diplomat'];                      // ...the second of which may be left out
  const BOARD_CARDS = ['engineer', 'medicine', 'smith', 'intrigue', 'merchant', 'inventor', 'diplomat'];

  function install(core) {
    const { H, RES, G, on, land, onLand, count, afford, move, rint, rshuffle, clean, cardsOk, isTurn, live, builder, taken, spots } = core;
    const ck = (s) => on(s, 'cities');
    const kinds = (s) => (ck(s) ? RES.concat(COM) : RES);
    const man = (s, v) => (s.men && s.men[v]) || null;
    const b = (s, v) => s.buildings[v] || null;
    const own = (s, seat, v) => !!b(s, v) && b(s, v).seat === seat;
    const seatsOf = (s) => s.seats.map((p, k) => k).filter((k) => !s.seats[k].removed);
    const others = (s, seat) => seatsOf(s).filter((k) => k !== seat);

    // ---- a new game ------------------------------------------------------------------
    function start(s, big) {
      for (const c of COM) s.bank[c] = big ? BIG_BANK : BANK;
      for (const p of s.seats) {
        for (const c of COM) p.hand[c] = 0;
        Object.assign(p.pieces, { wall: WALLS, knight1: MEN, knight2: MEN, knight3: MEN });
        Object.assign(p, { levels: { trade: 0, politics: 0, science: 0 }, prog: [], open: [], defender: 0 });
      }
      s.deck = []; // progress cards take the development cards' place
      Object.assign(s, {
        men: {}, metro: { trade: null, politics: null, science: null }, ship: 0, landed: false, merchant: null,
        prog: {}, tasks: [], afterTasks: 'main', event: null, fixed: null, crane: false, fleet: [], bishop: false, aqueduct: [],
      });
      for (const t of TRACK_IDS) s.prog[t] = rshuffle(s, Object.entries(PROGRESS[t]).flatMap(([c, n]) => Array(n).fill(c)));
    }
    function newTurn(s) {
      if (!ck(s)) return;
      // a knight still looking for somewhere to retreat to goes home
      for (const t of s.tasks) if (t.k === 'retreat' || t.k === 'deserter') freeMan(s, t);
      Object.assign(s, { tasks: [], event: null, fixed: null, crane: false, fleet: [], bishop: false, aqueduct: [] });
    }

    // ---- cities, walls, points ----------------------------------------------------------
    const cities = (s, seat) => Object.keys(s.buildings).map(Number).filter((v) => own(s, seat, v) && s.buildings[v].kind === 'city');
    const metroAt = (s, v) => TRACK_IDS.find((t) => s.metro[t] && s.metro[t].v === v) || null;
    const plain = (s, seat) => cities(s, seat).filter((v) => !metroAt(s, v)); // cities without a metropolis
    const limit = (s, seat) => 7 + (ck(s) ? 2 * cities(s, seat).filter((v) => s.buildings[v].wall).length : 0);
    function points(s, seat) {
      if (!ck(s)) return 0;
      const p = s.seats[seat];
      return p.defender + p.open.length + (s.merchant && s.merchant.seat === seat ? 1 : 0) + 2 * TRACK_IDS.filter((t) => s.metro[t] && s.metro[t].seat === seat).length;
    }

    // ---- knights on the board -------------------------------------------------------------
    // an opponent's knight stands in the way of roads and buildings
    const barred = (s, seat, v) => !!man(s, v) && man(s, v).seat !== seat;
    const mine = (s, seat, e) => s.roads[e] === seat || (s.ships && s.ships[e] === seat);
    const onRoute = (s, seat, v) => G(s).vertices[v].edges.some((e) => mine(s, seat, e));
    const men = (s, seat) => Object.keys(s.men || {}).map(Number).filter((v) => s.men[v].seat === seat);
    const strength = (s, seat) => men(s, seat).reduce((n, v) => n + (s.men[v].active ? s.men[v].level : 0), 0);
    const barbarians = (s) => seatsOf(s).reduce((n, k) => n + cities(s, k).length, 0);
    const defence = (s) => seatsOf(s).reduce((n, k) => n + strength(s, k), 0);
    const ready = (s, m) => m.active && m.woke !== s.turnNo;
    function freeMan(s, t) { s.seats[t.seat].pieces[`knight${t.level}`]++; }
    // the corners along a seat's own roads and ships from corner v, up to whoever is in the way
    function trip(s, seat, from) {
      const seen = new Set([from]), queue = [from], out = [];
      while (queue.length) {
        const v = queue.shift();
        const x = G(s).vertices[v];
        x.edges.forEach((e, i) => {
          const w = x.adj[i];
          if (!mine(s, seat, e) || seen.has(w)) return;
          seen.add(w);
          out.push(w);
          if (!barred(s, seat, w) && !(b(s, w) && !own(s, seat, w))) queue.push(w);
        });
      }
      return out;
    }
    const empty = (s, v) => !b(s, v) && !man(s, v) && onLand(s, v);
    const retreats = (s, seat, from) => trip(s, seat, from).filter((v) => empty(s, v));
    function rides(s, seat, from) {
      const m = man(s, from);
      if (!m || m.seat !== seat) return [];
      return trip(s, seat, from).filter((v) => empty(s, v) || (barred(s, seat, v) && s.men[v].level < m.level && !b(s, v)));
    }
    const nextRank = (s, seat, v) => {
      const m = man(s, v), p = s.seats[seat];
      return m && m.seat === seat && m.level < 3 && m.up !== s.turnNo && p.pieces[`knight${m.level + 1}`] > 0 && (m.level < 2 || p.levels.politics >= 3);
    };
    function promote(s, seat, v) {
      const m = s.men[v], p = s.seats[seat];
      p.pieces[`knight${m.level}`]++;
      m.level++;
      m.up = s.turnNo;
      p.pieces[`knight${m.level}`]--;
    }
    // a knight pushed off its corner: its owner says where it goes, if it can go anywhere
    function pushOff(s, from, m) {
      const to = retreats(s, m.seat, from);
      if (!to.length) { s.seats[m.seat].pieces[`knight${m.level}`]++; return [{ t: 'knightGone', seat: m.seat, at: from }]; }
      if (to.length === 1) { s.men[to[0]] = m; return [{ t: 'knightPushed', seat: m.seat, from, to: to[0] }]; }
      add(s, { k: 'retreat', seat: m.seat, from, level: m.level, man: m }, 'main');
      return [];
    }

    // ---- where things may go -----------------------------------------------------------------
    // the end of a road with nothing of its owner's beyond it
    function openRoad(s, e) {
      const seat = s.roads[e];
      if (seat === undefined || (s.bridges && s.bridges[e] !== undefined)) return false;
      return G(s).edges[e].v.some((v) => !own(s, seat, v) && !(man(s, v) && man(s, v).seat === seat) && !G(s).vertices[v].edges.some((x) => x !== e && mine(s, seat, x)));
    }
    function where(s, seat, kind) {
      if (!ck(s) || !(kind in TAP)) return [];
      const p = s.seats[seat], all = G(s).vertices.map((v) => v.id);
      const task = BOARD_TASKS.includes(kind) ? s.tasks.find((t) => t.k === kind && t.seat === seat) : null;
      switch (kind) {
        case 'wall': case 'engineer': return p.pieces.wall > 0 ? cities(s, seat).filter((v) => !s.buildings[v].wall) : [];
        case 'knight': return p.pieces.knight1 > 0 ? all.filter((v) => empty(s, v) && onRoute(s, seat, v)) : [];
        case 'activate': return men(s, seat).filter((v) => !s.men[v].active);
        case 'strengthen': case 'smith': return men(s, seat).filter((v) => nextRank(s, seat, v));
        case 'moveKnight': return men(s, seat).filter((v) => ready(s, s.men[v]) && rides(s, seat, v).length);
        case 'chase': return !s.landed ? [] : men(s, seat).filter((v) => ready(s, s.men[v]) && G(s).vertices[v].hexes.some((h) => h === s.board.robber || h === s.board.pirate || (s.pirates && core.foePirate(s, seat, h))));
        case 'medicine': return p.pieces.city > 0 ? Object.keys(s.buildings).map(Number).filter((v) => own(s, seat, v) && s.buildings[v].kind === 'settlement') : [];
        case 'merchant': return G(s).hexes.filter((h) => core.RESOURCE_OF[s.board.terrain[h.id]] && !(s.merchant && s.merchant.hex === h.id) && h.vertices.some((v) => own(s, seat, v))).map((h) => h.id);
        case 'inventor': return G(s).hexes.map((h) => h.id).filter((h) => land(s, h) && s.board.tokens[h] && !FIXED_TOKENS.includes(s.board.tokens[h]));
        case 'diplomat': return Object.keys(s.roads).map(Number).filter((e) => openRoad(s, e));
        case 'intrigue': return Object.keys(s.men).map(Number).filter((v) => barred(s, seat, v) && onRoute(s, seat, v));
        case 'pillage': return task ? plain(s, seat) : [];
        case 'metropolis': return task ? plain(s, seat) : [];
        case 'retreat': return task ? retreats(s, seat, task.from) : [];
        case 'deserter': return task ? all.filter((v) => empty(s, v) && onRoute(s, seat, v)) : [];
        default: return [];
      }
    }
    // the second tap, once the first is made
    function second(s, seat, kind, at) {
      if (kind === 'moveKnight') return rides(s, seat, at);
      if (kind === 'inventor') return where(s, seat, 'inventor').filter((h) => s.board.tokens[h] !== s.board.tokens[at]);
      if (kind === 'smith') {
        const rest = where(s, seat, 'smith').filter((v) => v !== at), m = man(s, at), p = s.seats[seat];
        // two of the same rank need two of the next; the first one's old piece is free again
        return rest.filter((v) => s.men[v].level !== m.level || p.pieces[`knight${m.level + 1}`] >= 2);
      }
      if (kind === 'diplomat') {
        if (s.roads[at] !== seat) return [];
        delete s.roads[at];
        const out = spots(s, seat, 'road').filter((e) => e !== at);
        s.roads[at] = seat;
        return out;
      }
      return [];
    }
    // the action a confirmed placement stands for
    function action(kind, at, two) {
      if (BOARD_TASKS.includes(kind)) return { t: 'task', k: kind, at };
      if (kind === 'moveKnight') return { t: 'moveKnight', from: at, to: two };
      if (kind === 'knight') return { t: 'hire', v: at };
      if (BOARD_CARDS.includes(kind)) return { t: 'progress', card: kind, at, at2: two === null || two === undefined ? null : two };
      return { t: kind, v: at };
    }

    // ---- tasks ---------------------------------------------------------------------------------
    function add(s, task, back) {
      s.tasks.push(task);
      if (s.phase !== 'tasks') { s.afterTasks = back; s.phase = 'tasks'; }
    }
    // whose task holds things up: those on the board one after another, then the rest
    function actor(s) {
      const t = s.tasks.find((x) => BOARD_TASKS.includes(x.k)) || s.tasks[0];
      return t ? t.seat : s.turn;
    }
    function done(s) {
      if (s.phase !== 'tasks' || s.tasks.length) return [];
      if (s.afterTasks === 'produce') return core.settle(s, 'payout');
      s.phase = s.afterTasks;
      return [];
    }

    const TASK = {
      pillage: (s, t, a) => (where(s, t.seat, 'pillage').includes(a.at) ? pillage(s, a.at) : 'Pick one of your cities'),
      metropolis: (s, t, a) => (where(s, t.seat, 'metropolis').includes(a.at) ? crown(s, t.seat, t.track, a.at, t.from) : 'Pick one of your cities'),
      retreat: (s, t, a) => {
        if (!where(s, t.seat, 'retreat').includes(a.at)) return "The knight can't go there";
        s.men[a.at] = t.man;
        return [{ t: 'knightPushed', seat: t.seat, from: t.from, to: a.at }].concat(core.roadsChanged(s));
      },
      deserter: (s, t, a) => {
        if (!where(s, t.seat, 'deserter').includes(a.at)) return "The knight can't go there";
        s.men[a.at] = { seat: t.seat, level: t.level, active: t.active, woke: s.turnNo, up: 0 };
        return [{ t: 'knight', seat: t.seat, at: a.at }].concat(core.roadsChanged(s));
      },
      deck: (s, t, a) => (TRACK_IDS.includes(a.deck) && s.prog[a.deck].length ? draw(s, t.seat, a.deck) : 'Pick a deck'),
      drop: (s, t, a) => {
        const p = s.seats[t.seat], i = p.prog.indexOf(a.card);
        if (i < 0) return 'Pick one of your cards';
        s.prog[TRACK_OF[a.card]].push(p.prog.splice(i, 1)[0]);
        return [{ t: 'dropCard', seat: t.seat }];
      },
      give: (s, t, a) => {
        if (cardsOk(a.cards, s.seats[t.seat].hand) !== t.n) return `Pick ${t.n} of your cards`;
        move(a.cards, s.seats[t.seat].hand, s.seats[t.to].hand);
        return [{ t: 'take', from: t.seat, to: t.to, n: t.n }];
      },
      harbor: (s, t, a) => {
        const p = s.seats[t.seat];
        if (!COM.includes(a.com) || !p.hand[a.com]) return 'Pick one of your commodities';
        p.hand[a.com]--; s.seats[t.to].hand[a.com]++;
        return [{ t: 'take', from: t.seat, to: t.to, n: 1 }];
      },
      loot: (s, t, a) => {
        if (cardsOk(a.cards, s.seats[t.from].hand) !== t.n) return `Pick ${t.n} cards`;
        move(a.cards, s.seats[t.from].hand, s.seats[t.seat].hand);
        return [{ t: 'take', from: t.from, to: t.seat, n: t.n }];
      },
      spy: (s, t, a) => {
        const from = s.seats[t.from].prog, i = from.indexOf(a.card);
        if (i < 0) return 'Pick one of their cards';
        s.seats[t.seat].prog.push(from.splice(i, 1)[0]);
        over(s, t.seat);
        return [{ t: 'spied', from: t.from, to: t.seat }];
      },
    };
    H.task = (s, seat, a) => {
      if (s.phase !== 'tasks') return 'Nothing to settle now';
      const i = s.tasks.findIndex((t) => t.seat === seat && t.k === a.k);
      if (i < 0) return "That isn't yours to settle";
      if (BOARD_TASKS.includes(a.k) && s.tasks.findIndex((t) => BOARD_TASKS.includes(t.k)) !== i) return 'Someone else goes first';
      const t = s.tasks[i];
      const out = TASK[a.k](s, t, a);
      if (typeof out === 'string') return out;
      s.tasks.splice(s.tasks.indexOf(t), 1);
      tidy(s);
      return out.concat(done(s));
    };
    // tasks that can no longer be done (the board moved on) are dropped
    function tidy(s) {
      s.tasks = s.tasks.filter((t) => {
        if (BOARD_TASKS.includes(t.k) && !where(s, t.seat, t.k).length) { if (t.k === 'retreat' || t.k === 'deserter') freeMan(s, t); return false; }
        if (t.k === 'drop') return s.seats[t.seat].prog.length > HOLD;
        if (t.k === 'deck') return TRACK_IDS.some((d) => s.prog[d].length);
        return true;
      });
    }
    // settle someone's first task for them, at random
    H.autoTask = (s, seat, a) => {
      if (s.phase !== 'tasks') return 'Nothing to settle now';
      const held = s.tasks.find((t) => BOARD_TASKS.includes(t.k));
      const t = s.tasks.find((x) => x.seat === a.seat && (!BOARD_TASKS.includes(x.k) || x === held));
      if (!t) return 'Nothing to settle';
      const pick = (xs) => xs[rint(s, xs.length)];
      const p = s.seats[t.seat];
      const act = { t: 'task', k: t.k };
      if (BOARD_TASKS.includes(t.k)) act.at = pick(where(s, t.seat, t.k));
      else if (t.k === 'deck') act.deck = pick(TRACK_IDS.filter((d) => s.prog[d].length));
      else if (t.k === 'drop') act.card = pick(p.prog);
      else if (t.k === 'give') act.cards = core.randomCards(s, p.hand, t.n);
      else if (t.k === 'harbor') act.com = pick(COM.filter((c) => p.hand[c]));
      else if (t.k === 'loot') act.cards = core.randomCards(s, s.seats[t.from].hand, t.n);
      else if (t.k === 'spy') act.card = pick(s.seats[t.from].prog);
      return H.task(s, t.seat, act);
    };

    // ---- the event die, the barbarians and drawing cards ------------------------------------------
    function rollEvent(s, seat, dice) {
      const n = rint(s, 6);
      s.event = n < 3 ? 'ship' : TRACK_IDS[n - 3];
      if (s.event === 'ship') {
        s.ship++;
        const out = [{ t: 'ship', at: s.ship }];
        return s.ship >= SAIL ? out.concat(attack(s)) : out;
      }
      const out = [];
      const n0 = s.seats.length;
      for (let i = 0; i < n0; i++) {
        const k = (seat + i) % n0, p = s.seats[k], level = p.levels[s.event];
        if (!p.removed && level > 0 && dice[0] <= level + 1) out.push(...draw(s, k, s.event, 'produce'));
      }
      return out;
    }
    function draw(s, seat, track, back) {
      const card = s.prog[track].shift();
      if (!card) return [];
      const p = s.seats[seat];
      if (VP_CARDS.includes(card)) { p.open.push(card); return [{ t: 'drew', seat, track, card }]; }
      p.prog.push(card);
      over(s, seat, back);
      return [{ t: 'drew', seat, track, card: null }];
    }
    function over(s, seat, back) {
      if (s.seats[seat].prog.length > HOLD && !s.tasks.some((t) => t.k === 'drop' && t.seat === seat)) add(s, { k: 'drop', seat }, back || s.phase);
    }

    function attack(s) {
      const foes = barbarians(s), force = defence(s), won = force >= foes;
      const ev = { t: 'attack', strength: foes, defence: force, won, hero: null, tied: [], lost: [] };
      const out = [ev];
      const by = seatsOf(s).map((k) => [k, strength(s, k)]);
      for (const m of Object.values(s.men)) m.active = false;
      s.ship = 0;
      s.landed = true;
      if (won) {
        const top = Math.max(...by.map((x) => x[1]));
        const best = top > 0 ? by.filter((x) => x[1] === top).map((x) => x[0]) : [];
        if (best.length === 1) { ev.hero = best[0]; s.seats[best[0]].defender++; }
        else { ev.tied = best; for (const k of best) if (TRACK_IDS.some((d) => s.prog[d].length)) add(s, { k: 'deck', seat: k }, 'produce'); }
        return out;
      }
      const open = by.filter(([k]) => plain(s, k).length);
      const least = Math.min(...open.map((x) => x[1]));
      for (const [k, n] of open) {
        if (n !== least) continue;
        ev.lost.push(k);
        const mineToo = plain(s, k);
        if (mineToo.length === 1) out.push(...pillage(s, mineToo[0]));
        else add(s, { k: 'pillage', seat: k }, 'produce');
      }
      return out;
    }
    // a city falls back to a settlement (even past the 5 a player has), and its wall is gone
    function pillage(s, v) {
      const x = s.buildings[v], p = s.seats[x.seat];
      if (x.wall) { delete x.wall; p.pieces.wall++; }
      x.kind = 'settlement';
      p.pieces.city++;
      p.pieces.settlement--;
      return [{ t: 'pillage', seat: x.seat, at: v }].concat(core.harborsChanged(s));
    }

    // ---- improving a city ---------------------------------------------------------------------------
    const price = (s, seat, track) => Math.max(0, s.seats[seat].levels[track] + 1 - (s.crane && s.turn === seat ? 1 : 0));
    // why a track can't go up now, in words for the phone ('' when it can)
    function improveWhy(s, seat, track) {
      const p = s.seats[seat], n = p.levels[track] + 1;
      if (n > 5) return 'This track is complete.';
      if (!cities(s, seat).length) return 'You need a city to improve.';
      if (n > 3 && !(s.metro[track] && s.metro[track].seat === seat) && !plain(s, seat).length) return 'You need a city without a metropolis to go past level 3.';
      if (p.hand[TRACKS[track].com] < price(s, seat, track)) return `You need ${price(s, seat, track)} ${TRACKS[track].com}.`;
      return '';
    }
    H.improve = (s, seat, a) => {
      if (!ck(s)) return 'No city improvements in this game';
      if (!TRACK_IDS.includes(a.track)) return 'Pick a track';
      const between = s.phase === 'special';
      if (between ? !builder(s, seat) : s.phase !== 'main') return between ? "You can't build in this window" : 'Roll the dice first';
      if (!between && !isTurn(s, seat)) return 'Not your turn';
      const why = improveWhy(s, seat, a.track);
      if (why) return why;
      const p = s.seats[seat];
      move({ [TRACKS[a.track].com]: price(s, seat, a.track) }, p.hand, s.bank);
      if (!between) s.crane = false;
      else { s.special.by = seat; if (!s.special.built.includes(seat)) s.special.built.push(seat); }
      const level = ++p.levels[a.track];
      const out = [{ t: 'improve', seat, track: a.track, level }];
      const m = s.metro[a.track];
      if (level >= 4 && (!m || (m.seat !== seat && level === 5 && s.seats[m.seat].levels[a.track] < 5))) {
        s.metro[a.track] = null;
        const at = plain(s, seat), from = m ? m.seat : null;
        if (at.length === 1) out.push(...crown(s, seat, a.track, at[0], from));
        else if (at.length) add(s, { k: 'metropolis', seat, track: a.track, from }, s.phase);
      }
      return out;
    };
    function crown(s, seat, track, v, from) {
      s.metro[track] = { seat, v };
      return [{ t: 'metropolis', seat, track, at: v, from }];
    }

    // ---- walls and knights ------------------------------------------------------------------------------
    const turnWhy = (s, seat) => (!ck(s) ? 'Not in this game' : s.phase === 'roll' ? 'Roll the dice first' : s.phase !== 'main' ? 'Finish what you started first' : !isTurn(s, seat) ? 'Not your turn' : '');
    function pay(s, seat, cost) {
      if (!afford(s.seats[seat].hand, cost)) return false;
      move(cost, s.seats[seat].hand, s.bank);
      return true;
    }
    function buyer(kind, cost, no, fn) {
      return (s, seat, a) => {
        const why = turnWhy(s, seat);
        if (why) return why;
        if (!where(s, seat, kind).includes(a.v)) return no;
        if (!pay(s, seat, cost)) return "You don't have the cards";
        return fn(s, seat, a.v);
      };
    }
    function raise(s, seat, v) {
      s.buildings[v].wall = true;
      s.seats[seat].pieces.wall--;
      return [{ t: 'wall', seat, at: v }];
    }
    H.wall = buyer('wall', COST.wall, 'A wall goes round one of your cities', raise);
    H.hire = buyer('knight', COST.knight, "A knight can't go there", (s, seat, v) => {
      s.men[v] = { seat, level: 1, active: false, woke: 0, up: 0 };
      s.seats[seat].pieces.knight1--;
      return [{ t: 'knight', seat, at: v }].concat(core.roadsChanged(s));
    });
    H.activate = buyer('activate', COST.activate, 'Pick one of your resting knights', (s, seat, v) => {
      Object.assign(s.men[v], { active: true, woke: s.turnNo });
      return [{ t: 'activate', seat, at: v }];
    });
    H.strengthen = buyer('strengthen', COST.strengthen, "That knight can't be strengthened now", (s, seat, v) => {
      promote(s, seat, v);
      return [{ t: 'strengthen', seat, at: v, level: s.men[v].level }];
    });
    H.moveKnight = (s, seat, a) => {
      const why = turnWhy(s, seat);
      if (why) return why;
      if (!where(s, seat, 'moveKnight').includes(a.from)) return "That knight can't move";
      if (!rides(s, seat, a.from).includes(a.to)) return "The knight can't go there";
      const m = s.men[a.from], foe = man(s, a.to);
      delete s.men[a.from];
      m.active = false;
      s.men[a.to] = m;
      const out = [{ t: 'knightMoved', seat, from: a.from, to: a.to, foe: foe ? foe.seat : null }];
      if (foe) out.push(...pushOff(s, a.to, foe));
      return out.concat(core.roadsChanged(s));
    };
    H.chase = (s, seat, a) => {
      const why = turnWhy(s, seat);
      if (why) return why;
      if (!s.landed) return 'The robber stays put until the barbarians have attacked once';
      if (!where(s, seat, 'chase').includes(a.v)) return 'That takes an active knight beside the robber';
      s.men[a.v].active = false;
      s.afterRobber = 'main';
      s.phase = 'robber';
      return [{ t: 'chase', seat, at: a.v }].concat(core.chasePirate(s, seat, a.v));
    };

    // ---- progress cards ------------------------------------------------------------------------------------
    const richer = (s, seat) => others(s, seat).filter((k) => core.score(s, k) > core.score(s, seat) && count(s.seats[k].hand) > 0);
    const tilesOf = (s, seat, terrain) => G(s).hexes.filter((h) => s.board.terrain[h.id] === terrain && h.vertices.some((v) => own(s, seat, v))).length;
    // who a card may be aimed at
    function targets(s, seat, card) {
      if (card === 'spy') return others(s, seat).filter((k) => s.seats[k].prog.length);
      if (card === 'masterMerchant' || card === 'wedding') return richer(s, seat);
      if (card === 'deserter') return others(s, seat).filter((k) => men(s, k).length);
      if (card === 'saboteur') return others(s, seat).filter((k) => core.score(s, k) >= core.score(s, seat) && count(s.seats[k].hand) > 1);
      if (card === 'commercialHarbor') return others(s, seat).filter((k) => COM.some((c) => s.seats[k].hand[c]));
      return [];
    }
    const NEED_TARGET = {
      spy: 'No other player holds a progress card.', masterMerchant: 'No player with more points than you holds cards.', wedding: 'No player with more points than you holds cards.',
      deserter: 'No other player has a knight.', saboteur: 'No player with at least as many points as you holds enough cards.', commercialHarbor: 'No other player holds a commodity.',
    };
    const NEED_SPOT = {
      engineer: 'You have no city without a wall.', medicine: 'You have no settlement to upgrade.', smith: 'None of your knights can be strengthened.',
      intrigue: 'No other player has a knight beside your roads.', merchant: 'There is no tile for the merchant beside your buildings.', inventor: 'There are no numbers to swap.', diplomat: 'No road has an open end.',
    };
    // why a held card can't be played now, for the phone ('' when it can)
    function cardWhy(s, seat, card) {
      if (!isTurn(s, seat) || s.phase === 'special') return 'This card may only be played during your turn.';
      if (card === 'alchemist') return s.phase === 'roll' ? (s.fixed ? 'The dice are already set.' : '') : 'This card may only be played before rolling the dice.';
      if (s.phase === 'roll') return 'Roll the dice before playing this card.';
      if (s.phase !== 'main') return 'Complete the current action first.';
      const p = s.seats[seat];
      if (NEED_TARGET[card] && !targets(s, seat, card).length) return NEED_TARGET[card];
      if (NEED_SPOT[card] && !where(s, seat, card).length) return NEED_SPOT[card];
      if (card === 'medicine' && !afford(p.hand, COST.medicine)) return 'You need 1 grain, 2 ore.';
      if (card === 'commercialHarbor' && !RES.some((r) => p.hand[r])) return 'You have no resource to offer.';
      if (card === 'crane' && s.crane) return 'A Crane is already in use this turn.';
      if (card === 'irrigation' && !(tilesOf(s, seat, 'fields') && s.bank.grain)) return 'You have no building beside a field.';
      if (card === 'mining' && !(tilesOf(s, seat, 'mountains') && s.bank.ore)) return 'You have no building beside a mountain.';
      if (card === 'roadBuilding' && !core.freeSpots(s, seat)) return 'You have nowhere to place a road.';
      if (card === 'bishop' && !s.landed) return 'The robber may not move before the first barbarian attack.';
      if (card === 'warlord' && !where(s, seat, 'activate').length) return 'You have no knight to activate.';
      return '';
    }
    // take up to n of a kind from everyone else
    function levy(s, seat, kind, n) {
      const out = [];
      for (const k of others(s, seat)) {
        const x = Math.min(n, s.seats[k].hand[kind]);
        if (!x) continue;
        s.seats[k].hand[kind] -= x; s.seats[seat].hand[kind] += x;
        out.push({ t: 'take', from: k, to: seat, n: x, kind });
      }
      return out;
    }
    function harvest(s, seat, terrain, res) {
      const n = Math.min(s.bank[res], 2 * tilesOf(s, seat, terrain));
      move({ [res]: n }, s.bank, s.seats[seat].hand);
      return [{ t: 'gains', gains: { [seat]: { [res]: n } } }];
    }
    const PLAY = {
      alchemist: (s, seat, a) => {
        const d = a.dice;
        if (!Array.isArray(d) || d.length !== 2 || d.some((n) => !Number.isInteger(n) || n < 1 || n > 6)) return 'Pick both dice';
        s.fixed = d.slice();
        return [];
      },
      crane: (s) => { s.crane = true; return []; },
      engineer: (s, seat, a) => raise(s, seat, a.at),
      inventor: (s, seat, a) => {
        if (!second(s, seat, 'inventor', a.at).includes(a.at2)) return 'Pick two different numbers';
        const t = s.board.tokens;
        [t[a.at], t[a.at2]] = [t[a.at2], t[a.at]];
        return [{ t: 'swap', seat, hexes: [a.at, a.at2] }];
      },
      irrigation: (s, seat) => harvest(s, seat, 'fields', 'grain'),
      mining: (s, seat) => harvest(s, seat, 'mountains', 'ore'),
      medicine: (s, seat, a) => {
        pay(s, seat, COST.medicine);
        const p = s.seats[seat];
        s.buildings[a.at].kind = 'city';
        p.pieces.city--; p.pieces.settlement++;
        return [{ t: 'build', seat, piece: 'city', at: a.at }].concat(core.cityBuilt(s));
      },
      roadBuilding: (s, seat) => {
        s.freeRoads = Math.min(2, s.seats[seat].pieces.road + (s.seats[seat].pieces.ship || 0));
        s.phase = 'roadBuilding';
        return [];
      },
      smith: (s, seat, a) => {
        const two = a.at2 !== null && a.at2 !== undefined;
        if (two && !second(s, seat, 'smith', a.at).includes(a.at2)) return "Those knights can't both be strengthened";
        return (two ? [a.at, a.at2] : [a.at]).map((v) => { promote(s, seat, v); return { t: 'strengthen', seat, at: v, level: s.men[v].level }; });
      },
      bishop: (s) => { s.bishop = true; s.afterRobber = 'main'; s.phase = 'robber'; return []; },
      deserter: (s, seat, a) => {
        // the weakest knight they have is the one that goes; a resting one first
        const v = men(s, a.victim).sort((x, y) => s.men[x].level - s.men[y].level || s.men[x].active - s.men[y].active)[0];
        const m = s.men[v], p = s.seats[seat];
        delete s.men[v];
        s.seats[a.victim].pieces[`knight${m.level}`]++;
        const out = [{ t: 'knightGone', seat: a.victim, at: v }];
        // it joins you, if you have one of that rank left and room for it
        if (p.pieces[`knight${m.level}`] > 0) {
          p.pieces[`knight${m.level}`]--;
          add(s, { k: 'deserter', seat, level: m.level, active: m.active }, 'main');
          tidy(s);
          out.push(...done(s));
        }
        return out.concat(core.roadsChanged(s));
      },
      diplomat: (s, seat, a) => {
        const who = s.roads[a.at], two = a.at2 !== null && a.at2 !== undefined;
        if (two && !second(s, seat, 'diplomat', a.at).includes(a.at2)) return "The road can't go there";
        delete s.roads[a.at];
        s.seats[who].pieces.road++;
        const out = [{ t: 'roadGone', seat: who, at: a.at }];
        if (two) {
          s.roads[a.at2] = seat;
          s.seats[seat].pieces.road--;
          out.push({ t: 'build', seat, piece: 'road', at: a.at2 }, ...core.discover(s, seat, a.at2));
          core.startGold(s, 'main');
        }
        return out.concat(core.roadsChanged(s));
      },
      intrigue: (s, seat, a) => {
        const m = s.men[a.at];
        delete s.men[a.at];
        return [{ t: 'knightMoved', seat, from: null, to: a.at, foe: m.seat }].concat(pushOff(s, a.at, m), core.roadsChanged(s));
      },
      saboteur: (s, seat) => {
        s.owed = {};
        for (const k of targets(s, seat, 'saboteur')) s.owed[k] = Math.floor(count(s.seats[k].hand) / 2);
        s.afterDiscard = 'main';
        s.phase = 'discard';
        return [];
      },
      spy: (s, seat, a) => { add(s, { k: 'spy', seat, from: a.victim }, 'main'); return []; },
      warlord: (s, seat) => where(s, seat, 'activate').map((v) => { Object.assign(s.men[v], { active: true, woke: s.turnNo }); return { t: 'activate', seat, at: v }; }),
      wedding: (s, seat) => {
        const out = [];
        for (const k of targets(s, seat, 'wedding')) {
          const n = count(s.seats[k].hand);
          if (n > 2) { add(s, { k: 'give', seat: k, to: seat, n: 2 }, 'main'); continue; }
          move(clean(s.seats[k].hand), s.seats[k].hand, s.seats[seat].hand);
          out.push({ t: 'take', from: k, to: seat, n });
        }
        return out;
      },
      commercialHarbor: (s, seat, a) => {
        const p = s.seats[seat], to = targets(s, seat, 'commercialHarbor');
        const n = cardsOk(a.cards, p.hand);
        if (n < 1 || n > to.length || COM.some((c) => a.cards[c])) return `Offer 1 to ${to.length} of your resources`;
        const out = [];
        const row = RES.flatMap((r) => Array(a.cards[r] || 0).fill(r));
        row.forEach((r, i) => {
          const q = s.seats[to[i]], has = COM.filter((c) => q.hand[c]);
          p.hand[r]--; q.hand[r]++;
          if (has.length > 1) { add(s, { k: 'harbor', seat: to[i], to: seat, res: r }, 'main'); return; }
          q.hand[has[0]]--; p.hand[has[0]]++;
          out.push({ t: 'take', from: to[i], to: seat, n: 1 });
        });
        return out;
      },
      masterMerchant: (s, seat, a) => { add(s, { k: 'loot', seat, from: a.victim, n: Math.min(2, count(s.seats[a.victim].hand)) }, 'main'); return []; },
      merchant: (s, seat, a) => {
        const from = s.merchant ? s.merchant.seat : null;
        s.merchant = { seat, hex: a.at };
        return [{ t: 'merchant', seat, hex: a.at, from }];
      },
      merchantFleet: (s, seat, a) => {
        if (!kinds(s).includes(a.kind)) return 'Pick a resource or a commodity';
        s.fleet.push(a.kind);
        return [];
      },
      resourceMonopoly: (s, seat, a) => (RES.includes(a.kind) ? levy(s, seat, a.kind, 2) : 'Pick a resource'),
      tradeMonopoly: (s, seat, a) => (COM.includes(a.kind) ? levy(s, seat, a.kind, 1) : 'Pick a commodity'),
    };
    H.progress = (s, seat, a) => {
      if (!ck(s)) return 'No progress cards in this game';
      const p = s.seats[seat], i = p.prog.indexOf(a.card);
      if (i < 0) return "You don't have that card";
      const why = cardWhy(s, seat, a.card);
      if (why) return why;
      if (['spy', 'masterMerchant', 'deserter'].includes(a.card) && !targets(s, seat, a.card).includes(a.victim)) return 'Pick a player';
      if (NEED_SPOT[a.card] && !where(s, seat, a.card).includes(a.at)) return "That isn't a spot for this card";
      // the card leaves the hand first, so what it sets off sees the hand without it
      p.prog.splice(i, 1);
      const out = PLAY[a.card](s, seat, a);
      if (typeof out === 'string') return out; // (apply works on a copy: a refused card is still in hand)
      s.prog[TRACK_OF[a.card]].push(a.card);
      return [{ t: 'progress', seat, card: a.card, kind: a.kind || null }].concat(out);
    };

    // ---- leaving, trading --------------------------------------------------------------------------------------
    function leave(s, k) {
      if (!ck(s)) return [];
      const p = s.seats[k];
      for (const c of p.prog.splice(0)) s.prog[TRACK_OF[c]].push(c);
      for (const v of men(s, k)) delete s.men[v];
      for (const t of TRACK_IDS) if (s.metro[t] && s.metro[t].seat === k) s.metro[t] = null;
      if (s.merchant && s.merchant.seat === k) s.merchant = null;
      s.tasks = s.tasks.filter((t) => t.seat !== k && t.to !== k && t.from !== k || (t.k === 'metropolis' || t.k === 'retreat') && t.seat !== k);
      tidy(s);
      return [];
    }
    function rates(s, seat, out, harbor) {
      if (!ck(s)) return out;
      for (const c of COM) out[c] = s.seats[seat].levels.trade >= 3 ? 2 : harbor ? 3 : 4;
      if (s.merchant && s.merchant.seat === seat) out[core.RESOURCE_OF[s.board.terrain[s.merchant.hex]]] = 2;
      if (s.turn === seat) for (const k of s.fleet) out[k] = 2;
      return out;
    }

    // ---- what a phone and the badges show ------------------------------------------------------------------------
    function view(s, seat, isMain, special) {
      if (!ck(s)) return null;
      const p = s.seats[seat];
      const wait = isMain ? '' : !isTurn(s, seat) ? "It's not your turn." : s.phase === 'roll' ? 'Roll the dice first.' : 'Finish what you are doing first.';
      const need = (cost) => (afford(p.hand, cost) ? '' : `You need ${Object.entries(cost).map(([r, n]) => `${n} ${r}`).join(', ')}.`);
      const at = (kind, no) => (where(s, seat, kind).length ? '' : no);
      const mineAll = men(s, seat);
      const why = {
        wall: wait || (!p.pieces.wall ? 'You have no walls left.' : '') || at('wall', 'A wall goes round one of your cities.') || need(COST.wall),
        knight: wait || (!p.pieces.knight1 ? 'You have no basic knights left. Strengthen one to free it.' : '') || at('knight', 'A knight needs a free corner on one of your roads.') || need(COST.knight),
        activate: wait || at('activate', mineAll.length ? 'All of your knights are active.' : 'You have no knights.') || need(COST.activate),
        strengthen: wait || at('strengthen', !mineAll.length ? 'You have no knights.' : mineAll.some((v) => s.men[v].level === 2) && p.levels.politics < 3 ? 'Mighty knights need a Fortress (Politics level 3). A knight can be strengthened once a turn.' : 'None of your knights can be strengthened now.') || need(COST.strengthen),
        moveKnight: wait || at('moveKnight', 'You need an active knight with somewhere to go. A knight cannot act on the turn it is activated.'),
        chase: wait || at('chase', !s.landed ? 'The robber stays put until the barbarians have attacked once.' : 'You need an active knight beside the robber. A knight cannot act on the turn it is activated.'),
      };
      const mineTasks = s.phase === 'tasks' ? s.tasks.filter((t) => t.seat === seat) : [];
      const t0 = mineTasks.find((t) => !BOARD_TASKS.includes(t.k)) || null;
      const task = t0 && {
        k: t0.k, n: t0.n || 0, to: t0.to === undefined ? null : t0.to, from: t0.from === undefined ? null : t0.from, res: t0.res || null,
        decks: t0.k === 'deck' ? TRACK_IDS.filter((d) => s.prog[d].length) : [],
        cards: t0.k === 'spy' ? s.seats[t0.from].prog.slice() : [],
        hand: t0.k === 'loot' ? Object.assign({}, s.seats[t0.from].hand) : null,
      };
      const cardWhys = {}, aim = {};
      for (const c of new Set(p.prog)) {
        cardWhys[c] = cardWhy(s, seat, c);
        aim[c] = targets(s, seat, c).map((k) => ({ seat: k, cards: count(s.seats[k].hand), prog: s.seats[k].prog.length }));
      }
      return {
        prog: p.prog.slice(), open: p.open.slice(), defender: p.defender, cardWhy: cardWhys, aim,
        tracks: TRACK_IDS.map((t) => {
          const no = improveWhy(s, seat, t);
          return { track: t, level: p.levels[t], cost: price(s, seat, t), metro: s.metro[t] ? s.metro[t].seat : null, why: special ? no : wait || no, on: (isMain || special) && !no };
        }),
        why,
        knights: mineAll.map((v) => ({ level: s.men[v].level, active: s.men[v].active })),
        ship: s.ship, sail: SAIL, landed: s.landed, barbarians: barbarians(s), defence: defence(s), strength: strength(s, seat),
        limit: limit(s, seat), crane: s.crane && isTurn(s, seat), fixed: isTurn(s, seat) ? s.fixed : null, event: s.event,
        task, waiting: s.phase === 'tasks' ? [...new Set(s.tasks.map((t) => t.seat))] : [],
        aqueduct: s.aqueduct.includes(seat), bishop: s.bishop,
      };
    }
    function badge(s, k) {
      if (!ck(s)) return null;
      const p = s.seats[k];
      return {
        prog: p.prog.length, levels: Object.assign({}, p.levels), metro: TRACK_IDS.filter((t) => s.metro[t] && s.metro[t].seat === k),
        men: men(s, k).length, strength: strength(s, k), defender: p.defender, open: p.open.length, merchant: !!s.merchant && s.merchant.seat === k,
      };
    }

    return {
      kinds, start, newTurn, limit, points, barred, where, second, action, actor, done, rollEvent, draw, leave, rates, view, badge,
      improveWhy, cardWhy, targets, cities, men, strength, barbarians, defence, metroAt, plain, ready, rides, tidy,
      canImprove: (s, seat) => ck(s) && TRACK_IDS.some((t) => !improveWhy(s, seat, t)),
    };
  }

  const CITIES = { COM, FROM, TRACKS, TRACK_IDS, TRACK_OF, PROGRESS, VP_CARDS, RANK, SAIL, HOLD, POINTS, COST, TAP, TWO, MAY_STOP, BOARD_CARDS, BOARD_TASKS, install };
  if (typeof module === 'object' && module.exports) module.exports = CITIES;
  else root.CITIES = CITIES;
})(this);
