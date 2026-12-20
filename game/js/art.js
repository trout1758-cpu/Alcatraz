// Alcatraz — card art. Every card is drawn as an SVG, then turned into an image
// once so the table can be drawn quickly on a canvas (TV and phones alike).
(function (root) {
  'use strict';
  const ALC = root.ALC;

  // Where each opening meets the card edge, and the middle of each half.
  const PT = { N: [50, -6], S: [50, 206], WU: [-6, 50], WL: [-6, 150], EU: [106, 50], EL: [106, 150] };
  const CELL = { N: 0, WU: 0, EU: 0, S: 1, WL: 1, EL: 1 };
  const CTR = [[50, 50], [50, 150]];

  const DIRT = '#c06a24', RIM = '#6e3510', HOLE = '#16100c', EDGE = '#3a1d08';

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pebbles(seed, w, h, colors) {
    const r = rng(seed);
    let out = '';
    const n = Math.floor((w * h) / 260);
    for (let i = 0; i < n; i++) {
      const x = 4 + r() * (w - 8), y = 4 + r() * (h - 8);
      const rx = 1.6 + r() * 2.6, ry = rx * (0.6 + r() * 0.35);
      const c = colors[Math.floor(r() * colors.length)];
      out += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${c}" transform="rotate(${Math.floor(r() * 180)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
    return out;
  }

  const WOBBLE = '<filter id="wob" filterUnits="userSpaceOnUse" x="-20" y="-20" width="260" height="260">' +
    '<feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4"/>' +
    '<feDisplacementMap in="SourceGraphic" scale="6"/></filter>';

  function flashlight() {
    let rays = '';
    for (const dx of [-14, -7, 0, 7, 14]) {
      rays += `<line x1="${(50 + dx * 0.35).toFixed(1)}" y1="72" x2="${50 + dx}" y2="${(92 - Math.abs(dx) * 0.15).toFixed(1)}"/>`;
    }
    return `<circle cx="50" cy="52" r="36" fill="${HOLE}" stroke="${RIM}" stroke-width="6"/>` +
      `<path d="M43 30h14a3 3 0 0 1 3 3v16l8 13H32l8-13V33a3 3 0 0 1 3-3z" fill="#d8352a" stroke="${HOLE}" stroke-width="2.5"/>` +
      '<rect x="45" y="34" width="4" height="13" rx="2" fill="#f08a7f"/>' +
      `<g stroke="#f5c84b" stroke-width="2.4" stroke-linecap="round">${rays}</g>`;
  }

  function seedOf(id) {
    let h = 7;
    for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
  }

  // A card standing up, 100 x 200.
  function cardSVG(id) {
    const d = ALC.DESIGNS[id];
    const dead = d.kind === 'dead';
    let p = '';
    for (const o of d.openings) p += `M${PT[o][0]} ${PT[o][1]}L${CTR[CELL[o]][0]} ${CTR[CELL[o]][1]}`;
    const cells = new Set(d.openings.map((o) => CELL[o]));
    if (dead) p += 'M50 150L50 64';
    else if (cells.size === 2) p += 'M50 50L50 150';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 200" width="100" height="200">' +
      `<defs>${WOBBLE}<clipPath id="c"><rect width="100" height="200" rx="9"/></clipPath></defs>` +
      '<g clip-path="url(#c)">' +
      `<rect width="100" height="200" fill="${DIRT}"/>` +
      pebbles(seedOf(id), 100, 200, ['#a65316', '#a65316', '#d98a3e', '#8f4612']) +
      '<g filter="url(#wob)" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
      `<path d="${p}" stroke="${RIM}" stroke-width="50"/>` +
      `<path d="${p}" stroke="${HOLE}" stroke-width="38"/>` +
      `<path d="${p}" stroke="#2a1d14" stroke-width="14" transform="translate(-6 -6)" opacity=".7"/>` +
      '</g>' + (dead ? flashlight() : '') + '</g>' +
      `<rect x="1.5" y="1.5" width="97" height="197" rx="8" fill="none" stroke="${EDGE}" stroke-width="3"/></svg>`;
  }

  // The Super Card lying sideways, 200 x 100.
  function superSVG(easy) {
    let exits = [[50, -6], [150, -6], [50, 106], [150, 106], [-6, 50], [206, 50]];
    if (easy) exits = exits.filter(([x, y]) => !(x === 150 && y === 106));
    const p = exits.map(([x, y]) => `M${x} ${y}L${Math.min(Math.max(x, 40), 160)} ${Math.min(Math.max(y, 30), 70)}`).join('');
    let pillars = '';
    for (const x of [1, 89, 177]) {
      for (const y of [1, 77]) {
        pillars += `<rect x="${x}" y="${y}" width="22" height="22" rx="4" fill="#8a8d95" stroke="#4b4e56" stroke-width="2.5"/>` +
          `<path d="M${x + 4} ${y + 8}h8M${x + 9} ${y + 15}h8" stroke="#6d7078" stroke-width="2" stroke-linecap="round"/>`;
      }
    }
    const rubble = easy ? '<g stroke="#3d3f46" stroke-width="2">' +
      '<rect x="136" y="82" width="15" height="10" rx="2" fill="#9a9ca3"/>' +
      '<rect x="150" y="84" width="14" height="9" rx="2" fill="#83868e"/>' +
      '<rect x="142" y="74" width="15" height="10" rx="2" fill="#a7a9b0"/></g>' : '';
    let stripes = '';
    for (const y of [55, 62, 69]) stripes += `<rect x="84" y="${y}" width="32" height="3.6" fill="${HOLE}"/>`;
    const inmate =
      `<rect x="84" y="52" width="32" height="22" rx="8" fill="#f4f1ea" stroke="${HOLE}" stroke-width="2"/>` +
      `<g clip-path="url(#shirt)">${stripes}</g>` +
      `<circle cx="100" cy="40" r="12" fill="#f0c49c" stroke="${HOLE}" stroke-width="2"/>` +
      '<path d="M88 36q12-12 24 0" fill="#3a2a20"/>' +
      `<circle cx="95.5" cy="40" r="1.9" fill="${HOLE}"/><circle cx="104.5" cy="40" r="1.9" fill="${HOLE}"/>` +
      `<path d="M93 36.5l4 1.6M107 36.5l-4 1.6" stroke="${HOLE}" stroke-width="1.6" stroke-linecap="round"/>` +
      `<path d="M95 46q5 3 10-1" fill="none" stroke="${HOLE}" stroke-width="1.6" stroke-linecap="round"/>` +
      '<g fill="#7a5a48"><circle cx="93" cy="45" r=".8"/><circle cx="96" cy="48" r=".8"/><circle cx="104" cy="48" r=".8"/><circle cx="107" cy="45" r=".8"/></g>' +
      `<circle cx="90" cy="56" r="3.6" fill="#f0c49c" stroke="${HOLE}" stroke-width="1.6"/>` +
      `<circle cx="110" cy="56" r="3.6" fill="#f0c49c" stroke="${HOLE}" stroke-width="1.6"/>`;
    let bars = '';
    for (let x = 46; x < 156; x += 9) bars += `<rect x="${x}" y="27" width="3.4" height="46" rx="1.7" fill="#9ea1a8" stroke="#3d3f46" stroke-width="1"/>`;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="200" height="100">' +
      `<defs>${WOBBLE}<clipPath id="shirt"><rect x="84" y="52" width="32" height="22" rx="8"/></clipPath>` +
      '<clipPath id="s"><rect width="200" height="100" rx="9"/></clipPath></defs>' +
      '<g clip-path="url(#s)"><rect width="200" height="100" fill="#62656d"/>' +
      pebbles(easy ? 901 : 900, 200, 100, ['#575a62', '#575a62', '#73767e', '#4e5159']) +
      `<g fill="none" stroke-linecap="round" filter="url(#wob)"><path d="${p}" stroke="#3d3f46" stroke-width="50"/><path d="${p}" stroke="${HOLE}" stroke-width="38"/></g>` +
      pillars + rubble +
      '<rect x="40" y="25" width="120" height="50" rx="5" fill="#262a33" stroke="#3d3f46" stroke-width="3"/>' +
      inmate + bars +
      '<rect x="40" y="24" width="120" height="5" rx="2" fill="#b4b7be" stroke="#3d3f46" stroke-width="1.2"/>' +
      '<rect x="40" y="71" width="120" height="5" rx="2" fill="#b4b7be" stroke="#3d3f46" stroke-width="1.2"/>' +
      '</g><rect x="1.5" y="1.5" width="197" height="97" rx="8" fill="none" stroke="#2c2e34" stroke-width="3"/></svg>';
  }

  function svgOf(id) {
    if (id === 'SUPER') return superSVG(false);
    if (id === 'SUPER_EASY') return superSVG(true);
    return cardSVG(id);
  }

  const urlCache = {};
  function url(id) {
    if (!urlCache[id]) urlCache[id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgOf(id));
    return urlCache[id];
  }

  // Turn every card into a bitmap (px pixels per grid cell). Resolves to { id: image }.
  function load(px) {
    const ids = Object.keys(ALC.DESIGNS);
    return Promise.all(ids.map((id) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const sup = id.startsWith('SUPER');
        const c = document.createElement('canvas');
        c.width = px * (sup ? 2 : 1);
        c.height = px * (sup ? 1 : 2);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve([id, c]);
      };
      img.onerror = () => resolve([id, null]);
      img.src = url(id);
    }))).then((pairs) => Object.fromEntries(pairs));
  }

  root.ART = { cardSVG, superSVG, url, load };
})(typeof self !== 'undefined' ? self : this);
