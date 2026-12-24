// Settlers — Explorers: the rules this expansion adds, kept apart from the base game. Our own
// take on exploring by ship. No browser code here. rules.js calls install() once with the
// helpers it shares, and asks this file wherever the expansion changes something (all of it
// does nothing without state.expansions.explorers).
//
//   The sea     the home island lies between two stretches of fog (BOARD.graph('voyage') or
//               'bigvoyage'). There is no robber, there are no cities (unless Cities & Knights
//               brings them) and no development cards.
//   Pirates     s.pirates: seat -> sea tile. Everyone has a pirate ship of their own, off the
//               board until they roll a 7 and send it to a sea tile. It robs someone there,
//               and from then on anybody else's caravel pays its owner TOLL coins to sail
//               on to that tile. A crew beside it drives it off the board again.
//   Ports       a settlement on the coast can grow into a port (2 points; it earns like a
//               settlement). Everyone starts with one, and a caravel beside it with a settler
//               aboard. Caravels are built, and settlers and crews go aboard, beside a port.
//   Caravels    s.caravels: [{ seat, hex, cargo, gone }]. They sail from sea tile to sea tile,
//               SPEED tiles a turn, 1 more for each spice village befriended, and WIND more
//               for a wool (the whole fleet, once a turn). `gone` is how far one has sailed
//               this turn. A seat has at most one on a tile. Sailing at a fog tile turns it
//               over and ends the caravel's turn; if it was water, the caravel sails on to it.
//   Cargo       HOLD places: a settler takes two, everything else one.
//   Settlers    'found' puts one ashore as a settlement, on any free corner its tile touches.
//   Lairs       s.lairs: hex -> { seat: crews }. The third crew ashore takes it: 2 points to
//               whoever landed the most (the last to land breaks a tie), 1 to the others there,
//               2 coins for every crew. The lair turns into a gold field.
//   Villages    s.friends: hex -> [seats]. A crew left there brings back a sack of spice, and
//               makes that seat's caravels a tile faster for good. Once each.
//   Shoals      s.shoals: hex -> is there a catch waiting? One is there when it is found, and
//               again whenever its number is rolled. A caravel there with room takes it.
//   Missions    fish, spice and lairs each have a leader, s.leads: mission -> seat: the first
//               to get LEADS[mission] of them, until someone has more. Worth LEAD points.
//   Deliveries  a catch (1 point) or spice (2 points) comes off beside any port of your own.
//   Coins       the same purse as Rivers' coins. A roll that pays you no card pays a coin.
(function (root) {
  'use strict';
  const COST = { port: { grain: 2, ore: 2 }, caravel: { wood: 1, wool: 1 }, settler: { wood: 1, brick: 1, wool: 1, grain: 1 }, crew: { wool: 1, ore: 1 } };
  const PIECES = { port: 4, caravel: 3, settler: 2, crew: 6 };
  const WIN = 17;
  const SPEED = 3, WIND = 2, HOLD = 2;
  const LAIR = { crews: 3, most: 2, rest: 1, coins: 2 };
  const WORTH = { haul: 1, spice: 2 };
  const CHASE = 2;    // coins for driving a pirate off
  const TOLL = 1;     // coins to sail past someone's pirate
  const LEAD = 1;     // points for leading a mission
  // each mission: what is counted in a seat, and how much of it makes a leader
  const LEADS = { fish: { of: 'catches', min: 3, title: 'top fisher', icon: '🎣', what: 'fish home' }, spice: { of: 'spices', min: 2, title: 'spice trader', icon: '🌶️', what: 'sacks of spice home' }, lairs: { of: 'raidPoints', min: 3, title: 'pirate hunter', icon: '☠️', what: 'points from lairs' } };
  const STUCK = 99;   // sailed as far as it can this turn
  // what is tapped for each thing done on the board
  const TAP = { port: 'vertex', caravel: 'hex', settler: 'hex', crew: 'hex', sail: 'hex', found: 'vertex', ashore: 'hex' };
  const BUILD = Object.keys(COST);
  const DO = ['sail', 'found', 'ashore'];
  const size = (x) => (x === 'settler' ? 2 : 1);
  const room = (c) => HOLD - c.cargo.reduce((n, x) => n + size(x), 0);

  function install(core) {
    const { H, G, on, land, water, move, isTurn, afford, roomFor, reveal, startGold, newIsland, cityBuilt, earnCoins, baronChanged, holder } = core;
    const ex = (s) => on(s, 'explorers');
    const fleet = (s, seat) => (s.caravels || []).filter((c) => c.seat === seat);
    const at = (s, seat, hex) => fleet(s, seat).find((c) => c.hex === hex) || null;
    // whose pirate lies on a tile, or null; and is it one that this seat would have to pay?
    const pirateAt = (s, h) => { for (const [k, x] of Object.entries(s.pirates || {})) if (x === h) return +k; return null; };
    const foeAt = (s, seat, h) => { const k = pirateAt(s, h); return k !== null && k !== seat; };
    const byWater = (s, v) => G(s).vertices[v].hexes.some((h) => water(s, h));
    // the sea tiles beside a seat's ports
    const quay = (s, seat, h) => water(s, h) && G(s).hexes[h].vertices.some((v) => { const b = s.buildings[v]; return b && b.seat === seat && b.kind === 'port'; });
    const friends = (s, seat) => Object.values(s.friends || {}).filter((x) => x.includes(seat)).length;
    const speed = (s, seat) => SPEED + friends(s, seat) + (s.wind && s.turn === seat ? WIND : 0);

    function start(s) {
      s.board.robber = null;
      s.deck = [];
      for (const p of s.seats) {
        Object.assign(p.pieces, PIECES);
        if (!on(s, 'cities')) p.pieces.city = 0;
        Object.assign(p, { catches: 0, spices: 0, raidPoints: 0 });
      }
      Object.assign(s, { caravels: [], lairs: {}, friends: {}, shoals: {}, wind: false, pirates: {}, leads: { fish: null, spice: null, lairs: null } });
    }
    function newTurn(s) {
      if (!ex(s)) return;
      s.wind = false;
      for (const c of s.caravels) c.gone = 0;
    }
    const points = (s, seat) => { const p = s.seats[seat]; return ex(s) ? p.catches * WORTH.haul + p.spices * WORTH.spice + p.raidPoints + LEAD * leading(s, seat).length : 0; };
    const leading = (s, seat) => Object.keys(LEADS).filter((m) => s.leads[m] === seat);
    // who leads each mission now
    function leadsChanged(s) {
      const out = [];
      for (const [m, { of, min }] of Object.entries(LEADS)) {
        const was = s.leads[m];
        s.leads[m] = holder(was, s.seats.map((p) => (p.removed ? 0 : p[of])), min);
        if (s.leads[m] !== was) out.push({ t: 'lead', mission: m, seat: s.leads[m], from: was });
      }
      return out;
    }
    function pay(s, seat, n) {
      s.seats[seat].coins += n;
      return [{ t: 'coins', seat, n }].concat(baronChanged(s));
    }

    // the port of the setup comes with a caravel, a settler aboard
    function firstPort(s, seat, v) {
      const crowd = (h) => s.caravels.filter((c) => c.hex === h).length;
      const hex = G(s).vertices[v].hexes.filter((h) => water(s, h)).sort((a, b) => crowd(a) - crowd(b) || a - b)[0];
      s.caravels.push({ seat, hex, cargo: ['settler'], gone: 0 });
      s.seats[seat].pieces.caravel--;
      s.seats[seat].pieces.settler--;
      return [{ t: 'launch', seat, hex }];
    }

    // ---- sailing -----------------------------------------------------------------------------
    // everywhere a caravel can get to now: hex -> { hex, d: how far, toll: coins to pay on the
    // way, from: the step before it, or null }. It keeps clear of other seats' pirates when
    // there is a way round, however long. Fog is only ever the last tile.
    function reach(s, c, far = speed(s, c.seat) - c.gone) {
      const start = { hex: c.hex, d: 0, toll: 0, from: null }, out = new Map([[c.hex, start]]), queue = [start];
      const free = (h) => h === c.hex || !at(s, c.seat, h);
      while (queue.length) {
        const here = queue.shift();
        if (here.d >= far) continue;
        for (const n of G(s).hexes[here.hex].neighbors) {
          const fog = s.board.terrain[n] === 'fog';
          // (if the fog hides land the caravel stays where it is, so it must have that tile to itself)
          if (fog ? !free(here.hex) : !water(s, n)) continue;
          const toll = here.toll + (!fog && foeAt(s, c.seat, n) ? TOLL : 0);
          if (toll > s.seats[c.seat].coins || (out.has(n) && out.get(n).toll <= toll)) continue;
          const step = { hex: n, d: here.d + 1, toll, from: here };
          out.set(n, step);
          if (!fog) queue.push(step);
        }
      }
      return out;
    }
    const targets = (s, seat, hex) => {
      const c = at(s, seat, hex);
      return c ? [...reach(s, c).keys()].filter((h) => h !== hex && !at(s, seat, h)).sort((a, b) => a - b) : [];
    };
    // what comes off and goes aboard by itself where a caravel lies
    function dock(s, c) {
      const out = [], p = s.seats[c.seat];
      if (quay(s, c.seat, c.hex)) {
        for (const what of c.cargo.filter((x) => WORTH[x])) {
          p[what === 'haul' ? 'catches' : 'spices']++;
          out.push({ t: 'deliver', seat: c.seat, what, hex: c.hex, points: WORTH[what] });
        }
        c.cargo = c.cargo.filter((x) => !WORTH[x]);
        if (out.length) out.push(...leadsChanged(s));
      }
      if (s.shoals[c.hex] && room(c) > 0) {
        s.shoals[c.hex] = false;
        c.cargo.push('haul');
        out.push({ t: 'haul', seat: c.seat, hex: c.hex });
      }
      return out;
    }
    const dockAll = (s, seat) => fleet(s, seat).flatMap((c) => dock(s, c));

    const wrongTime = (s, seat) => (!ex(s) ? 'Not in this game' : s.phase === 'roll' ? 'Roll the dice first' : s.phase !== 'main' ? 'Finish what you started first' : !isTurn(s, seat) ? 'Not your turn' : '');

    H.sail = (s, seat, a) => {
      const no = wrongTime(s, seat);
      if (no) return no;
      const c = at(s, seat, a.hex);
      if (!c) return 'You have no caravel there';
      if (!targets(s, seat, a.hex).includes(a.to)) return "The caravel can't sail there";
      const way = reach(s, c).get(a.to), path = [];
      for (let x = way; x; x = x.from) path.unshift(x.hex);
      const out = [], p = s.seats[seat];
      for (const h of path.slice(1)) {
        if (!foeAt(s, seat, h)) continue;
        const to = pirateAt(s, h);
        p.coins -= TOLL;
        s.seats[to].coins += TOLL;
        out.push({ t: 'toll', seat, to, hex: h, n: TOLL });
      }
      if (out.length) out.push(...baronChanged(s));
      if (s.board.terrain[a.to] === 'fog') {
        const found = reveal(s, seat, a.to);
        if (!water(s, a.to)) path.pop();
        c.gone = STUCK;
        out.push(...found);
      } else c.gone += way.d;
      c.hex = path[path.length - 1];
      out.unshift({ t: 'sail', seat, from: a.hex, to: c.hex, path });
      out.push(...dock(s, c));
      startGold(s, 'main'); // (a gold field under the fog)
      return out;
    };
    H.wind = (s, seat) => {
      const no = wrongTime(s, seat);
      if (no) return no;
      if (s.wind) return 'Your caravels already have the wind';
      if (!fleet(s, seat).length) return 'You have no caravels';
      if (!afford(s.seats[seat].hand, { wool: 1 })) return 'You need 1 wool';
      move({ wool: 1 }, s.seats[seat].hand, s.bank);
      s.wind = true;
      return [{ t: 'wind', seat }];
    };

    // ---- going ashore ------------------------------------------------------------------------
    // the caravel that would land this cargo there
    const carrying = (s, seat, what, near) => fleet(s, seat).find((c) => c.cargo.includes(what) && near(c.hex)) || null;
    const unload = (c, what) => c.cargo.splice(c.cargo.indexOf(what), 1);
    const beside = (s, h) => (x) => x === h || G(s).hexes[h].neighbors.includes(x);

    H.found = (s, seat, a) => {
      const no = wrongTime(s, seat);
      if (no) return no;
      if (!where(s, seat, 'found').includes(a.v)) return "Your settlers can't land there";
      const c = carrying(s, seat, 'settler', (h) => G(s).hexes[h].vertices.includes(a.v)), p = s.seats[seat];
      unload(c, 'settler');
      p.pieces.settler++;
      p.pieces.settlement--;
      s.buildings[a.v] = { seat, kind: 'settlement' };
      return [{ t: 'build', seat, piece: 'settlement', at: a.v }].concat(newIsland(s, seat, a.v), core.roadsChanged(s), earnCoins(s, seat, 'settlement', a.v), cityBuilt(s));
    };
    H.ashore = (s, seat, a) => {
      const no = wrongTime(s, seat);
      if (no) return no;
      if (!where(s, seat, 'ashore').includes(a.hex)) return "Your crew can't land there";
      const c = carrying(s, seat, 'crew', beside(s, a.hex)), p = s.seats[seat];
      unload(c, 'crew');
      if (foeAt(s, seat, a.hex)) {
        const owner = pirateAt(s, a.hex);
        delete s.pirates[owner];
        p.pieces.crew++;
        return [{ t: 'driveOff', seat, owner, hex: a.hex }].concat(pay(s, seat, CHASE));
      }
      if (s.board.terrain[a.hex] === 'spice') {
        s.friends[a.hex] = (s.friends[a.hex] || []).concat([seat]);
        c.cargo.push('spice');
        return [{ t: 'befriend', seat, hex: a.hex }].concat(dock(s, c));
      }
      const band = s.lairs[a.hex];
      band[seat] = (band[seat] || 0) + 1;
      const out = [{ t: 'raidLair', seat, hex: a.hex, n: total(band) }];
      return total(band) < LAIR.crews ? out : out.concat(capture(s, a.hex, seat));
    };
    // Cities & Knights: a knight chases off the pirates round its corner; the seat's own sails next
    function chase(s, seat, v) {
      return !ex(s) ? [] : G(s).vertices[v].hexes.filter((h) => foeAt(s, seat, h)).map((h) => {
        const owner = pirateAt(s, h);
        delete s.pirates[owner];
        return { t: 'driveOff', seat, owner, hex: h };
      });
    }
    const total = (band) => Object.values(band).reduce((n, k) => n + k, 0);
    function capture(s, hex, last) {
      const band = s.lairs[hex], seats = Object.keys(band).map(Number);
      const best = seats.reduce((x, k) => (band[k] > band[x] || (band[k] === band[x] && k === last) ? k : x));
      const got = {}, out = [];
      for (const k of seats) {
        got[k] = k === best ? LAIR.most : LAIR.rest;
        s.seats[k].raidPoints += got[k];
        s.seats[k].pieces.crew += band[k];
      }
      const crews = Object.assign({}, band);
      delete s.lairs[hex];
      s.board.terrain[hex] = 'gold';
      s.board.tokens[hex] = s.fog.tokens.pop() || 0;
      out.push({ t: 'capture', hex, seat: best, points: got, token: s.board.tokens[hex] });
      for (const k of seats) out.push(...pay(s, k, LAIR.coins * crews[k]));
      out.push(...leadsChanged(s));
      return out;
    }

    // ---- where things may go -------------------------------------------------------------------
    function where(s, seat, kind) {
      if (!ex(s) || !(kind in TAP)) return [];
      const p = s.seats[seat], mine = fleet(s, seat);
      switch (kind) {
        case 'port': return Object.keys(s.buildings).map(Number).filter((v) => s.buildings[v].seat === seat && s.buildings[v].kind === 'settlement' && byWater(s, v));
        case 'caravel': return G(s).hexes.map((h) => h.id).filter((h) => water(s, h) && !foeAt(s, seat, h) && quay(s, seat, h) && !at(s, seat, h));
        case 'settler': case 'crew':
          // (a settler needs a settlement to become)
          if (kind === 'settler' && p.pieces.settlement <= mine.filter((c) => c.cargo.includes('settler')).length) return [];
          return mine.filter((c) => room(c) >= size(kind) && quay(s, seat, c.hex)).map((c) => c.hex);
        case 'sail': return mine.filter((c) => targets(s, seat, c.hex).length).map((c) => c.hex);
        case 'found':
          if (p.pieces.settlement <= 0) return [];
          return [...new Set(mine.filter((c) => c.cargo.includes('settler')).flatMap((c) => G(s).hexes[c.hex].vertices))].filter((v) => roomFor(s, v) && G(s).vertices[v].hexes.some((h) => land(s, h)));
        case 'ashore': {
          const near = new Set(mine.filter((c) => c.cargo.includes('crew')).flatMap((c) => G(s).hexes[c.hex].neighbors.concat([c.hex])));
          return [...near].filter((h) => foeAt(s, seat, h) || s.board.terrain[h] === 'lair' || (s.board.terrain[h] === 'spice' && !(s.friends[h] || []).includes(seat)));
        }
        default: return [];
      }
    }
    // a caravel, a settler or a crew bought
    function buy(s, seat, kind, hex) {
      if (kind === 'caravel') s.caravels.push({ seat, hex, cargo: [], gone: 0 });
      else at(s, seat, hex).cargo.push(kind);
      return kind === 'caravel' ? dock(s, at(s, seat, hex)) : [];
    }
    // the action a confirmed placement stands for
    const action = (kind, one, two) => (kind === 'sail' ? { t: 'sail', hex: one, to: two } : kind === 'found' ? { t: 'found', v: one } : { t: 'ashore', hex: one });

    // ---- a roll: empty purses and fresh catches -------------------------------------------------
    function rolled(s, sum, ev) {
      if (!ex(s)) return [];
      const out = [];
      for (const [h, full] of Object.entries(s.shoals)) {
        if (full || s.board.tokens[h] !== sum) continue;
        s.shoals[h] = true;
        const n = s.seats.length;
        out.push({ t: 'shoal', hex: +h });
        for (let i = 0; i < n && s.shoals[h]; i++) { const c = at(s, (s.turn + i) % n, +h); if (c) out.push(...dock(s, c)); }
      }
      ev.coins = {};
      s.seats.forEach((p, k) => {
        if (p.removed || ev.gains[k] || ev.gold[k] || (ev.aqueduct || []).includes(k)) return;
        p.coins++;
        ev.coins[k] = 1;
      });
      return out.concat(baronChanged(s));
    }

    // the fog off a tile holding something of ours
    function found(s, hex) {
      const t = s.board.terrain[hex];
      if (t === 'lair') s.lairs[hex] = {};
      if (t === 'spice') s.friends[hex] = [];
      if (t === 'shoal') s.shoals[hex] = true;
    }
    function leave(s, k) {
      if (!ex(s)) return;
      s.caravels = s.caravels.filter((c) => c.seat !== k);
      for (const band of Object.values(s.lairs)) delete band[k];
      delete s.pirates[k];
      leadsChanged(s);
    }

    // ---- what a phone and the badges show ----------------------------------------------------------
    function view(s, seat, isMain) {
      if (!ex(s)) return null;
      const p = s.seats[seat], mine = fleet(s, seat);
      const wait = isMain ? '' : !isTurn(s, seat) ? "It's not your turn." : s.phase === 'roll' ? 'Roll the dice first.' : 'Finish what you are doing first.';
      const none = mine.length ? '' : 'You have no caravels.';
      const any = (kind, no) => (where(s, seat, kind).length ? '' : no);
      return {
        ships: mine.map((c) => ({ cargo: c.cargo.slice(), left: Math.max(0, speed(s, seat) - c.gone), quay: quay(s, seat, c.hex) })),
        speed: speed(s, seat), wind: !!s.wind && isTurn(s, seat),
        catches: p.catches, spices: p.spices, raids: p.raidPoints, friends: friends(s, seat), villages: Object.keys(s.friends).length, lairs: Object.keys(s.lairs).length,
        // the missions this seat leads, and those someone else does
        leads: leading(s, seat), led: Object.keys(LEADS).filter((m) => s.leads[m] !== null && s.leads[m] !== seat),
        why: {
          sail: wait || none || any('sail', 'Your caravels have sailed as far as they can this turn.'),
          found: wait || (mine.some((c) => c.cargo.includes('settler')) ? any('found', p.pieces.settlement > 0 ? 'No free corner here. Sail the settler beside open land.' : 'You have no settlements left.') : 'You have no settler aboard.'),
          ashore: wait || (mine.some((c) => c.cargo.includes('crew')) ? any('ashore', 'Sail the crew beside a pirate lair, a spice village you have not befriended, or another player’s pirate.') : 'You have no crew aboard.'),
          wind: wait || none || (s.wind ? 'Your caravels already have the wind.' : '') || (p.hand.wool ? '' : 'You need 1 wool.'),
        },
      };
    }
    const badge = (s, k) => (ex(s) ? { catches: s.seats[k].catches, spices: s.seats[k].spices, raids: s.seats[k].raidPoints, leads: leading(s, k) } : null);
    const NOSPOT = {
      port: 'A port replaces one of your settlements on the coast.',
      caravel: 'A caravel needs a free sea tile beside one of your ports.',
      settler: 'A settler needs an empty caravel beside one of your ports, and a settlement left to build.',
      crew: 'A crew needs a caravel with room beside one of your ports.',
    };

    return { start, newTurn, points, firstPort, fleet, at, quay, speed, reach, targets, pirateAt, foeAt, chase, dockAll, where, buy, action, rolled, found, leave, view, badge, byWater, friends, NOSPOT };
  }

  const EXPLORERS = { TOLL, CHASE, LEAD, LEADS, COST, PIECES, WIN, SPEED, WIND, HOLD, LAIR, WORTH, TAP, BUILD, DO, size, room, install };
  if (typeof module === 'object' && module.exports) module.exports = EXPLORERS;
  else root.EXPLORERS = EXPLORERS;
})(this);
