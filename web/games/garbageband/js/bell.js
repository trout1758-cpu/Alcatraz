// Garbage Band — a bell as a picture and as a card, the same on the TV and the phones.
(function () {
  'use strict';
  const LEVEL = ['', '#4aa8ff', '#4fd17a', '#ffd23f', '#ff9838', '#ff5a4e'];
  // colors: one per player who holds it (none: bare brass)
  function svg(b, colors = []) {
    const cs = colors.length ? colors : ['#c9a25e'];
    const id = 'g' + Math.random().toString(36).slice(2, 8);
    if (b.inst === 'bass') {
      // a washtub bass
      return `<svg viewBox="0 0 60 64" aria-hidden="true"><path d="M44 30V3" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/><path d="M44 5 24 28" stroke="#f3e6cc" stroke-width="1.6"/><path d="M4 28h52l-6 32H10z" fill="${cs[0]}"/>${cs[1] ? `<path d="M30 28h26l-6 32H30z" fill="${cs[1]}"/>` : ''}<path d="M4 28h52l-1.2 6H5.200z" fill="#fff" opacity=".4"/><path d="M9.500 57h41" stroke="#0004" stroke-width="3"/></svg>`;
    }
    const stops = cs.map((c, i) => `<stop offset="${i / cs.length}" stop-color="${c}"/><stop offset="${(i + 1) / cs.length}" stop-color="${c}"/>`).join('');
    return `<svg viewBox="0 0 60 64" aria-hidden="true"><defs><linearGradient id="${id}">${stops}</linearGradient></defs>` +
      '<circle cx="30" cy="8" r="5" fill="none" stroke="#e8dcc4" stroke-width="3"/><circle cx="30" cy="57" r="5.5" fill="#4a3550"/>' +
      `<path d="M30 11c12 0 15 11 16 22 .7 9 4 14 9 19H5c5-5 8.300-10 9-19 1-11 4-22 16-22z" fill="url(#${id})"/>` +
      '<path d="M22 17c-4 5-4 14-5 21" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".55"/><path d="M5 52h50" stroke="#0004" stroke-width="4" stroke-linecap="round"/></svg>';
  }
  const name = (b) => `${b.name}${b.oct === null ? '' : `<sub>${b.oct}</sub>`}`;
  // plain: just the bell and its name, with no other numbers to mix it up with
  const card = (b, colors, plain) => `<span class="bell-pic">${svg(b, colors)}<b class="bell-name ${b.inst === 'bass' ? 'low' : ''}">${name(b)}</b></span>` + (plain ? '' :
    `<span class="bell-stats"><span>×${b.count}</span><b class="level" style="--lv:${LEVEL[b.level]}" aria-label="difficulty ${b.level} of 5">${b.level}</b></span>`);
  window.BELL = { svg, card, name, LEVEL };
})();
