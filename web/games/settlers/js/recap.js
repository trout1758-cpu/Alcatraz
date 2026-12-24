// Settlers — the story of a game, for the recap after the win. No drawing here
// (js/view/recap.js does that).
//
//   create(seats)              an empty log, a plain object saved along with the game
//   note(log, state, events)   after every action: what it did, from the rules' events
//   read(log, state)           what the recap shows, once the game is over
//
// Points count everything a player had, the secret victory point cards too, so the lines
// end on the final scores.
(function (root) {
  'use strict';
  const req = (name, file) => root[name] || (typeof require === 'function' ? require(file) : null);
  const RULES = req('RULES', './rules.js');
  const BOARD = req('BOARD', './board.js');

  const COUNTS = ['earned', 'blocked', 'sevens', 'tossed', 'swaps', 'bank', 'stole', 'monopoly', 'biggest', 'wool', 'dry', 'driest', 'found', 'pillaged'];
  function create(seats) {
    return {
      points: [],              // turn number -> each seat's points as that turn ended (0: the setup)
      rolls: Array(13).fill(0), // how often each number came up
      stolen: Array.from({ length: seats }, () => Array(seats).fill(0)), // victim -> thief -> cards
      n: Array.from({ length: seats }, () => Object.assign({}, ...COUNTS.map((k) => ({ [k]: 0 })))),
    };
  }

  const sum = (cards) => Object.values(cards || {}).reduce((n, k) => n + k, 0);

  // cards the robber kept from each seat when `total` was rolled
  function blocked(log, s, total) {
    const h = s.board.robber;
    if (h === null) return; // (Explorers has no robber)
    if (s.board.tokens[h] !== total || !BOARD.RESOURCE_OF[s.board.terrain[h]]) return;
    for (const v of BOARD.graph(s.board.size).hexes[h].vertices) {
      const b = s.buildings[v];
      if (b) log.n[b.seat].blocked += b.kind === 'city' ? 2 : 1;
    }
  }

  function note(log, s, events) {
    const n = log.n;
    const paid = (seat, cards) => { n[seat].earned += sum(cards); n[seat].wool += (cards && cards.wool) || 0; n[seat].dry = 0; };
    for (const e of events) {
      switch (e.t) {
        case 'dice': case 'payout': {
          // (Cities & Knights may pay a roll out later, in a 'payout' of its own)
          if (e.t === 'dice') {
            const total = e.dice[0] + e.dice[1];
            log.rolls[total]++;
            if (total === 7) n[e.seat].sevens++; else blocked(log, s, total);
            for (const x of n) { x.driest = Math.max(x.driest, x.dry); x.dry++; }
          }
          for (const [seat, cards] of Object.entries(e.gains || {})) if (sum(cards)) paid(+seat, cards);
          for (const [seat, k] of Object.entries(Object.assign({}, e.gold, e.fish))) if (k) n[+seat].dry = 0;
          break;
        }
        case 'gold': paid(e.seat, e.cards); break;
        case 'steal': log.stolen[e.from][e.to]++; n[e.to].stole++; break;
        case 'discard': n[e.seat].tossed += e.n; break;
        case 'trade': n[e.a].swaps++; n[e.b].swaps++; break;
        case 'bankTrade': n[e.seat].bank++; break;
        case 'play': if (e.card === 'monopoly') n[e.seat].monopoly = Math.max(n[e.seat].monopoly, e.n); break;
        case 'discover': n[e.seat].found++; break;
        case 'pillage': n[e.seat].pillaged++; break;
        default:
      }
    }
    s.seats.forEach((p, k) => { n[k].biggest = Math.max(n[k].biggest, sum(p.hand)); });
    log.points[s.turnNo] = s.seats.map((p, k) => RULES.score(s, k, { hidden: true }));
  }

  // ---- the awards -----------------------------------------------------------------------
  const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

  // for the player (or players, on a tie) with the most of something: [title, least it
  // takes, how much each seat has, what it says, how good a story it is]
  function contests(log, s, live) {
    const n = log.n;
    const roads = (k) => RULES.PIECES.road - s.seats[k].pieces.road;
    const last = log.points[log.points.length - 1];
    const ahead = (k) => log.points.filter((p) => live.every((j) => j === k || p[j] < p[k])).length;
    const behind = Math.max(...log.points.map((p) => Math.max(...live.map((j) => p[j])) - p[s.winner]));
    const short = (k) => RULES.winAt(s, k) - last[k];
    const lost = (k) => k !== s.winner;
    return [
      ['Comeback kid', 3, (k) => (lost(k) ? 0 : behind), (x) => `Won from ${many(x, 'point')} behind`, 1.6],
      ['So close', 1, (k) => (lost(k) && short(k) <= 2 ? 3 - Math.max(0, short(k)) : 0), (x) => (x === 3 ? 'Had enough points, but not the turn' : `Only ${many(3 - x, 'point')} short`), 1.5],
      ['Early celebration', Math.max(8, Math.ceil(log.points.length * 0.35)), (k) => (lost(k) ? ahead(k) : 0), (x) => `In front for ${x} turns, then lost`, 1.4],
      ['Sticky fingers', 2, (k) => n[k].stole, (x) => `Stole ${many(x, 'card')}`, 1.2],
      ['The robber’s landlord', 3, (k) => n[k].blocked, (x) => `The robber blocked ${many(x, 'card')}`, 1.3],
      ['Desert dweller', 6, (k) => n[k].driest, (x) => `${x} rolls in a row without a card`, 1.3],
      ['Seventh heaven', 3, (k) => n[k].sevens, (x) => `Rolled ${many(x, 'seven')}`, 1.1],
      ['Butterfingers', 4, (k) => n[k].tossed, (x) => `Threw away ${many(x, 'card')} on sevens`, 1.2],
      ['Wheeler-dealer', 2, (k) => n[k].swaps, (x) => `Made ${many(x, 'trade')} with the table`, 1.1],
      ['The banker’s favorite', 3, (k) => n[k].bank, (x) => `Traded with the bank ${x} times`, 0.9],
      ['Took the lot', 4, (k) => n[k].monopoly, (x) => `${x} cards from one monopoly`, 1.4],
      ['Card hoarder', 10, (k) => n[k].biggest, (x) => `Held ${x} cards at once`, 0.9],
      ['Sheep magnet', 8, (k) => n[k].wool, (x) => `Rounded up ${x} wool`, 1],
      ['Born lucky', 12, (k) => n[k].earned, (x) => `${x} cards from the dice`, 0.8],
      ['Road to nowhere', 7, (k) => (s.longest === k ? 0 : roads(k)), (x) => `${x} roads, and not the longest`, 1.1],
      ['Trailblazer', 3, (k) => n[k].found, (x) => `Cleared the fog off ${many(x, 'tile')}`, 1],
      ['Fish for dinner', 3, (k) => s.seats[k].catches || 0, (x) => `Brought home ${many(x, 'catch', 'catches')} of fish`, 1.2],
      ['Pinch of spice', 2, (k) => s.seats[k].spices || 0, (x) => `Brought home ${many(x, 'sack')} of spice`, 1.2],
      ['Terror of the lairs', 2, (k) => s.seats[k].raidPoints || 0, (x) => `${many(x, 'point')} from pirate lairs`, 1.3],
      ['Barbarian buffet', 1, (k) => n[k].pillaged, (x) => `Lost ${many(x, 'city', 'cities')} to the barbarians`, 1.4],
      ['If the boot fits', 1, (k) => (s.expansions.fishermen && s.boot === k ? 1 : 0), () => 'Ended up with the old boot', 1.3],
    ];
  }

  // a few awards, spread around so that nobody goes home without one
  function awards(log, s, live) {
    const pool = [], second = []; // whoever had the most, and whoever still had plenty
    for (const [title, least, of, say, w] of contests(log, s, live)) {
      const vals = live.map(of), top = Math.max(...vals);
      if (top < least) continue;
      const rest = (vals.reduce((a, b) => a + b, 0) - top) / Math.max(1, live.length - 1);
      live.forEach((seat, i) => {
        if (vals[i] === top) pool.push({ title, seat, text: say(top), good: w * (1.5 - rest / top) });
        // (not for thefts: the recap's bars show who really stole the most)
        else if (vals[i] >= least && title !== 'Sticky fingers') second.push({ title, seat, text: say(vals[i]), good: (w * vals[i]) / top });
      });
    }
    for (const p of [pool, second]) p.sort((a, b) => b.good - a.good);
    const out = [];
    const has = (seat) => out.some((a) => a.seat === seat);
    const next = (from, ok) => {
      const a = from.find((x) => ok(x) && !out.some((o) => o.title === x.title));
      if (a) out.push(a);
      return !!a;
    };
    while (next(pool, (a) => !has(a.seat)));
    while (next(second, (a) => !has(a.seat)));
    for (const seat of live) if (!has(seat)) out.push({ title: 'Good sport', seat, text: 'Stayed out of trouble all game' });
    const most = live.length > 4 ? 6 : 4;
    const count = (seat) => out.filter((a) => a.seat === seat).length;
    for (const [from, each] of [[pool, 2], [second, 2], [pool, 4]]) while (out.length < most && next(from, (a) => count(a.seat) < each));
    return out.map(({ title, seat, text }) => ({ title, seat, text }));
  }

  function read(log, s) {
    // whoever was removed is left out
    const live = s.seats.map((p, k) => k).filter((k) => !s.seats[k].removed);
    for (const x of log.n) x.driest = Math.max(x.driest, x.dry);
    return {
      seats: live,
      winner: s.winner,
      goal: s.win,
      points: Array.from(log.points, (p, i) => p || log.points[i - 1]),
      rolls: log.rolls.map((n, k) => ({ sum: k, n })).slice(2),
      stolen: live.map((seat) => ({ seat, by: live.map((k) => ({ seat: k, n: log.stolen[seat][k] })).filter((x) => x.n), n: sum(log.stolen[seat]) })).sort((a, b) => b.n - a.n),
      awards: awards(log, s, live),
    };
  }

  const RECAP = { create, note, read };
  if (typeof module === 'object' && module.exports) module.exports = RECAP;
  else root.RECAP = RECAP;
})(this);
