// Settlers — who sits where, and which phone belongs to which seat. Settlers keeps
// its own table rather than sharing one across the pack.
//
// Edges of the tablet are numbered clockwise as seen from above: 0 bottom, 1 left,
// 2 top, 3 right. `pos` (0..1) is how far along that edge, also clockwise. In the
// lobby each seat has a temporary number; start() renumbers them 0.. in turn order.
//
// A phone that comes back keeps its seat. A phone the game doesn't recognize (a
// new browser, a private tab) is offered the seats whose phones are away.
(function (root) {
  'use strict';
  const MAX = 6; // the table's limit decides between 4 and 6 (the 5-6 player expansion)
  const COLORS = ['#d94a3d', '#2f6fd6', '#f2efe6', '#e8902a', '#3f9a4b', '#8a5a34'];

  const create = () => ({ list: [], started: false, next: 0 });
  const bySeat = (t, seat) => t.list.find((e) => e.seat === seat) || null;
  const byPhone = (t, phone) => (phone ? t.list.find((e) => e.phone === phone) || null : null);

  function freeColor(t) {
    const used = new Set(t.list.map((e) => e.color));
    return COLORS.find((c) => !used.has(c));
  }

  // the next edge with the fewest people on it, in clockwise order
  function freeEdge(t) {
    const n = [0, 1, 2, 3].map((k) => t.list.filter((e) => e.edge === k).length);
    return n.indexOf(Math.min(...n));
  }

  function add(t, entry) {
    const e = Object.assign({ seat: t.next++, color: freeColor(t), edge: freeEdge(t), pos: 0.5, online: true, cpu: false, auto: false, gone: false }, entry);
    t.list.push(e);
    return e;
  }

  function join(t, who) {
    if (!who || typeof who.phone !== 'string' || !who.phone) return { kind: 'watch' };
    const known = byPhone(t, who.phone);
    if (known) {
      known.online = true;
      known.auto = false;
      if (who.name) known.name = who.name;
      return { kind: 'seat', seat: known.seat };
    }
    if (!t.started) {
      if (t.list.length >= MAX) return { kind: 'watch' };
      const e = add(t, { phone: who.phone, name: who.name || `Player ${t.list.length + 1}` });
      return { kind: 'new', seat: e.seat };
    }
    const away = t.list.filter((e) => !e.cpu && !e.gone && !e.online);
    if (away.length) return { kind: 'ask', choices: away.map((e) => ({ seat: e.seat, name: e.name })) };
    return { kind: 'watch' };
  }

  // an unrecognized phone says which away player it is
  function claim(t, phone, seat) {
    const e = bySeat(t, seat);
    if (!e || e.cpu || e.gone || e.online || byPhone(t, phone)) return false;
    e.phone = phone;
    e.online = true;
    e.auto = false;
    return true;
  }

  function leave(t, phone) {
    const e = byPhone(t, phone);
    if (!e) return;
    if (t.started) e.online = false;
    else t.list.splice(t.list.indexOf(e), 1);
  }

  function addCpu(t) {
    if (t.started || t.list.length >= MAX) return false;
    const n = t.list.filter((e) => e.cpu).length + 1;
    add(t, { phone: null, name: `CPU ${n}`, cpu: true, online: true });
    return true;
  }

  // lobby only: take a seat away (a CPU, or someone who's going home)
  function drop(t, seat) {
    const e = bySeat(t, seat);
    if (!e || t.started) return false;
    t.list.splice(t.list.indexOf(e), 1);
    return true;
  }

  // a CPU plays this person's seat until they come back
  function toCpu(t, seat) {
    const e = bySeat(t, seat);
    if (!e || e.cpu) return false;
    e.auto = true;
    return true;
  }

  // the game dropped this seat: never offer it to anyone again
  function remove(t, seat) {
    const e = bySeat(t, seat);
    if (!e) return false;
    e.gone = true;
    e.online = false;
    return true;
  }

  function move(t, seat, edge, pos) {
    const e = bySeat(t, seat);
    if (!e || t.started) return false;
    e.edge = ((edge % 4) + 4) % 4;
    e.pos = Math.max(0, Math.min(1, pos));
    return true;
  }

  const order = (t) => t.list.slice().sort((a, b) => a.edge - b.edge || a.pos - b.pos);

  // first: who goes first, counted clockwise from the bottom-left; turns go clockwise from there
  function start(t, first = 0) {
    const o = order(t);
    const k = ((first % o.length) + o.length) % o.length;
    o.slice(k).concat(o.slice(0, k)).forEach((e, i) => { e.seat = i; });
    t.list.sort((a, b) => a.seat - b.seat);
    t.started = true;
  }

  // who the CPU plays for: CPU seats and seats handed to the CPU
  const robot = (t, seat) => { const e = bySeat(t, seat); return !!e && (e.cpu || e.auto); };

  const SEATS = { MAX, COLORS, create, join, claim, leave, addCpu, drop, toCpu, remove, move, order, start, robot, bySeat, byPhone };
  if (typeof module === 'object' && module.exports) module.exports = SEATS;
  else root.SEATS = SEATS;
})(this);
