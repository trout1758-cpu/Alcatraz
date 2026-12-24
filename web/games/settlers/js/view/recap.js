// Settlers — the recap after the fireworks: how the points climbed (each line ends at its
// player's name and score), which numbers came up, who was robbed and by whom, and a few
// awards, one after the other. What it says comes from js/recap.js.
//
//   createRecap(el, { sfx, name(seat), color(seat), cards(seat) })
//     show(data)   draw it and play it in      hide()
const NS = 'http://www.w3.org/2000/svg';
const W = 1120, H = 268, LEFT = 30, RIGHT = 776, TOP = 14, BASE = 240; // the points chart
const SURFACE = [26, 33, 51];

const lum = (c) => c.map((x) => { const v = x / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
// a player's color, made lighter until it stands out from the dark card (blue, brown)
function onDark(hex) {
  let c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  while ((lum(c) + 0.05) / (lum(SURFACE) + 0.05) < 4) c = c.map((x) => Math.min(255, Math.round(x + (255 - x) * 0.08) + 1));
  return `rgb(${c.join(',')})`;
}

function svg(tag, attrs, text) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}
function div(cls, text) {
  const e = document.createElement('div');
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
// a round step that gives at most `most` lines
const step = (max, most) => [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((s) => max / s <= most) || 1000;

export function createRecap(el, deps) {
  const $ = (c) => el.querySelector(c);
  let timers = [];

  function points(d) {
    const box = $('.rc-points');
    box.textContent = '';
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Points after each turn' });
    const last = d.points.length - 1, end = d.points[last];
    const top = Math.max(d.goal, ...d.points.flatMap((p) => d.seats.map((k) => p[k])));
    const x = (t) => LEFT + ((RIGHT - LEFT) * t) / Math.max(1, last);
    const y = (v) => BASE - ((BASE - TOP) * v) / top;
    const by = step(top, 6);
    for (let v = 0; v <= top; v += by) {
      s.append(svg('line', { x1: LEFT, x2: RIGHT, y1: y(v), y2: y(v), class: 'rc-grid' }));
      if (v !== d.goal) s.append(svg('text', { x: LEFT - 9, y: y(v) + 5, 'text-anchor': 'end' }, v));
    }
    s.append(svg('line', { x1: LEFT, x2: RIGHT, y1: y(d.goal), y2: y(d.goal), class: 'rc-goal' }));
    s.append(svg('text', { x: LEFT - 9, y: y(d.goal) + 5, 'text-anchor': 'end', class: 'rc-goal-n' }, d.goal));
    const every = step(last, 8);
    for (let t = every; t <= last; t += every) s.append(svg('text', { x: x(t), y: H - 8, 'text-anchor': 'middle' }, t === every ? `Turn ${t}` : t));

    // the lines go up in steps; each sits a hair apart from the others, so players on the
    // same score can all be seen
    const lines = svg('g', { class: 'rc-lines' });
    const off = (k) => (d.seats.indexOf(k) - (d.seats.length - 1) / 2) * 2.6;
    const order = d.seats.slice().sort((a, b) => (a === d.winner) - (b === d.winner));
    for (const k of order) {
      let path = `M${x(0)} ${y(d.points[0][k]) + off(k)}`;
      for (let t = 1; t <= last; t++) if (d.points[t][k] !== d.points[t - 1][k]) path += `H${x(t).toFixed(1)}V${(y(d.points[t][k]) + off(k)).toFixed(1)}`;
      path += `H${RIGHT}`;
      lines.append(svg('path', { d: path, class: k === d.winner ? 'rc-line first' : 'rc-line', stroke: onDark(deps.color(k)) }));
    }
    s.append(lines);

    // the final scores, at the ends of the lines and clear of each other
    const GAP = 33;
    const names = d.seats.map((k) => ({ k, v: end[k], y: y(end[k]) })).sort((a, b) => b.v - a.v || (b.k === d.winner) - (a.k === d.winner));
    names.forEach((n, i) => { n.at = Math.max(n.y, i ? names[i - 1].at + GAP : TOP + 4); });
    for (let i = names.length - 1, low = BASE - 2; i >= 0; i--, low -= GAP) names[i].at = Math.min(names[i].at, low);
    const ends = svg('g', { class: 'rc-ends' });
    for (const n of names) {
      const color = onDark(deps.color(n.k));
      ends.append(svg('path', { d: `M${RIGHT + 3} ${n.y + off(n.k)}L${RIGHT + 22} ${n.at}`, class: 'rc-lead', stroke: color }));
      ends.append(svg('circle', { cx: RIGHT + 28, cy: n.at, r: 6, fill: color }));
      ends.append(svg('text', { x: RIGHT + 74, y: n.at + 8, 'text-anchor': 'end', class: 'rc-score' }, n.v));
      const t = svg('text', { x: RIGHT + 84, y: n.at + 7, class: 'rc-name' }, deps.name(n.k));
      ends.append(t);
      const c = deps.cards(n.k);
      if (c) t.append(svg('tspan', { dx: 8, class: 'rc-vp' }, `${c} VP card${c > 1 ? 's' : ''}`));
    }
    s.append(ends);
    box.append(s);
  }

  // how often each number came up, with a line where fair dice would have put it
  function rolls(d) {
    const box = $('.rc-rolls');
    box.textContent = '';
    const all = d.rolls.reduce((n, r) => n + r.n, 0);
    const usual = (sum) => (all * (6 - Math.abs(7 - sum))) / 36;
    const most = Math.max(1, ...d.rolls.map((r) => r.n)), top = Math.max(most, usual(7));
    for (const r of d.rolls) {
      const col = div(r.n === most ? 'rc-col most' : 'rc-col');
      const well = div('rc-well');
      const bar = div('rc-bar');
      bar.style.height = `${(100 * r.n) / top}%`;
      // (the count stands clear of the mark)
      const count = div('rc-n', r.n);
      count.style.bottom = `${(100 * Math.max(r.n, usual(r.sum))) / top}%`;
      const mark = div('rc-usual');
      mark.style.bottom = `${(100 * usual(r.sum)) / top}%`;
      well.append(bar, mark, count);
      col.append(well, div('rc-sum', r.sum));
      box.append(col);
    }
  }

  // a bar for each player's stolen cards, in the colors of whoever took them
  function stolen(d) {
    const box = $('.rc-stolen');
    box.textContent = '';
    const top = Math.max(1, ...d.stolen.map((r) => r.n));
    for (const r of d.stolen) {
      const row = div('rc-row'), bar = div('rc-took');
      for (const b of r.by) {
        const seg = document.createElement('i');
        seg.style.width = `${(100 * b.n) / top}%`;
        seg.style.background = onDark(deps.color(b.seat));
        bar.append(seg);
      }
      row.append(div('rc-who', deps.name(r.seat)), bar, div('rc-n', r.n));
      box.append(row);
    }
  }

  function awards(d) {
    const box = $('.rc-awards');
    box.textContent = '';
    box.classList.toggle('six', d.awards.length > 4);
    d.awards.forEach((a, i) => {
      const c = div('rc-award');
      c.style.setProperty('--seat', deps.color(a.seat));
      c.style.animationDelay = `${4 + i * 0.7}s`;
      c.append(div('rc-title', a.title), div('rc-to', deps.name(a.seat)), div('rc-text', a.text));
      box.append(c);
      timers.push(setTimeout(() => deps.sfx.play('chime', i), 4100 + i * 700));
    });
  }

  function show(d) {
    hide();
    points(d); rolls(d); stolen(d); awards(d);
  }
  function hide() {
    for (const t of timers) clearTimeout(t);
    timers = [];
  }
  return { show, hide };
}
