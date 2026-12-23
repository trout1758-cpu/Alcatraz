// Game of Farms — little pictures for the board, the farms and the phones (inline SVG, no files).
(function (root) {
  'use strict';
  const svg = (body, vb = '0 0 48 48') => `<svg class="ico" viewBox="${vb}" aria-hidden="true">${body}</svg>`;
  const ICONS = {
    hay: svg('<ellipse cx="24" cy="38" rx="18" ry="4" fill="#0002"/><circle cx="24" cy="24" r="16" fill="#e2b44a" stroke="#a5761e" stroke-width="2.5"/>' +
      '<path d="M24 24m-3 0a3 3 0 1 1 6 0a6 6 0 1 1-12 0a9 9 0 1 1 18 0a12 12 0 1 1-24 0" fill="none" stroke="#b98523" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M12 16q4 2 6-2M33 12q2 4 5 3" stroke="#f6d98b" stroke-width="2" fill="none" stroke-linecap="round"/>'),
    wheat: svg('<path d="M24 44V12" stroke="#a87a26" stroke-width="2.5" stroke-linecap="round"/>' +
      [8, 15, 22, 29].map((y) => `<ellipse cx="19" cy="${y + 4}" rx="4" ry="6.5" transform="rotate(-30 19 ${y + 4})" fill="#e8bf55" stroke="#a87a26" stroke-width="1.5"/><ellipse cx="29" cy="${y + 4}" rx="4" ry="6.5" transform="rotate(30 29 ${y + 4})" fill="#e8bf55" stroke="#a87a26" stroke-width="1.5"/>`).join('') +
      '<ellipse cx="24" cy="8" rx="3.5" ry="6" fill="#efc95f" stroke="#a87a26" stroke-width="1.5"/>'),
    corn: svg('<path d="M14 44q-4-18 8-28q-2 14 2 28z" fill="#5fa043" stroke="#2f6b25" stroke-width="1.5"/><path d="M34 44q4-18-8-28q2 14-2 28z" fill="#6db24c" stroke="#2f6b25" stroke-width="1.5"/>' +
      '<ellipse cx="24" cy="22" rx="7" ry="15" fill="#f4cd3d" stroke="#b7871a" stroke-width="1.5"/>' +
      '<g fill="#f9e07a">' + [10, 15, 20, 25, 30].map((y) => `<circle cx="21" cy="${y}" r="1.6"/><circle cx="27" cy="${y}" r="1.6"/><circle cx="24" cy="${y + 2.5}" r="1.6"/>`).join('') + '</g>' +
      '<path d="M24 46q-8-6-9-16q6 5 9 16zM24 46q8-6 9-16q-6 5-9 16z" fill="#4d8c34"/>'),
    orchard: svg('<path d="M24 14q-1-7 4-10" stroke="#6b4423" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M26 9q8-5 12 2q-8 3-12-2z" fill="#5aa040" stroke="#2f6b25" stroke-width="1.2"/>' +
      '<path d="M24 15c-6-5-17-3-17 9c0 11 8 20 13 20c2 0 3-1 4-1s2 1 4 1c5 0 13-9 13-20c0-12-11-14-17-9z" fill="#d8342a" stroke="#8e1d17" stroke-width="2"/>' +
      '<path d="M13 22q1-5 6-6" stroke="#ff9a8c" stroke-width="2.5" fill="none" stroke-linecap="round"/>'),
    cattle: svg('<path d="M9 14q-6 0-7 5q4 1 9-1z M39 14q6 0 7 5q-4 1-9-1z" fill="#f2efe8" stroke="#3a2f28" stroke-width="1.5"/>' +
      '<path d="M14 9q-3-5 0-7M34 9q3-5 0-7" stroke="#d8c8a0" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M12 12q12-6 24 0q3 10-1 18q-2 4-4 8h-14q-2-4-4-8q-4-8-1-18z" fill="#f7f4ee" stroke="#3a2f28" stroke-width="2"/>' +
      '<path d="M14 13q5-2 7 3q-1 5-7 3q-2-3 0-6zM31 18q4-1 4 4q-3 2-5-1z" fill="#2e2622"/>' +
      '<rect x="15" y="29" width="18" height="12" rx="6" fill="#f2a9a0" stroke="#3a2f28" stroke-width="2"/><circle cx="20" cy="35" r="1.8" fill="#3a2f28"/><circle cx="28" cy="35" r="1.8" fill="#3a2f28"/>' +
      '<circle cx="18" cy="22" r="2" fill="#1d1a17"/><circle cx="30" cy="22" r="2" fill="#1d1a17"/>'),
    tractor: svg('<rect x="6" y="20" width="26" height="10" rx="2" fill="#3f9a3c" stroke="#1f5a1d" stroke-width="2"/><path d="M22 20V8h12l2 12z" fill="#3f9a3c" stroke="#1f5a1d" stroke-width="2"/>' +
      '<rect x="25" y="11" width="7" height="7" fill="#bfe3ff" stroke="#1f5a1d" stroke-width="1.5"/><path d="M10 20v-8" stroke="#555" stroke-width="3"/>' +
      '<circle cx="33" cy="33" r="10" fill="#2a2a2a"/><circle cx="33" cy="33" r="4.5" fill="#f2c23b"/><circle cx="11" cy="37" r="6" fill="#2a2a2a"/><circle cx="11" cy="37" r="2.6" fill="#f2c23b"/>'),
    harvester: svg('<rect x="14" y="14" width="26" height="16" rx="2" fill="#d8342a" stroke="#7d1914" stroke-width="2"/><rect x="28" y="6" width="10" height="9" fill="#bfe3ff" stroke="#7d1914" stroke-width="1.5"/>' +
      '<path d="M2 26h12v8H2z" fill="#f2c23b" stroke="#8a6a12" stroke-width="1.5"/><path d="M3 28h10M3 31h10" stroke="#8a6a12" stroke-width="1"/><path d="M16 14l-6-8h6" stroke="#7d1914" stroke-width="2.5" fill="none"/>' +
      '<circle cx="32" cy="36" r="8" fill="#2a2a2a"/><circle cx="32" cy="36" r="3.5" fill="#ddd"/><circle cx="18" cy="38" r="5" fill="#2a2a2a"/><circle cx="18" cy="38" r="2" fill="#ddd"/>'),
  };
  // the board's other squares
  const MARKS = { newyear: '🎉', almanac: '📖', deal: '🤝' };
  // which time of year a square is in (by its place on the board: 13 weeks to a side)
  const SEASON = (i) => (i <= 8 || i >= 48 ? 'winter' : i <= 21 ? 'spring' : i <= 34 ? 'summer' : 'fall');
  const money = (n) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
  const kmoney = (n) => (Math.abs(n) >= 1000 ? `${n < 0 ? '−' : ''}$${(Math.abs(n) / 1000).toFixed(Math.abs(n) % 1000 ? 1 : 0)}k` : money(n));

  // a harvest bonus: ×2, ×½, ×¼
  const FRAC = { 0.5: '½', 0.25: '¼', 0.125: '⅛', 0.75: '¾', 1.5: '1½', 2.25: '2¼', 3: '3', 0.375: '⅜' };
  const times = (x) => `×${FRAC[x] || x}`;

  // one side of a trade, as a list: what it is and how much of it
  const LAND = { hay: 'hay', wheat: 'wheat', corn: 'corn', orchard: 'orchard' };
  function bundle(x) {
    const out = [];
    const line = (icon, text) => out.push(`<li>${icon}<span>${text}</span></li>`);
    if (x.cash) line('<span class="emo">💵</span>', money(x.cash));
    for (const k of Object.keys(LAND)) if (x[k]) line(ICONS[k], `${x[k] * 10} acres of ${LAND[k]}`);
    if (x.cattle) line(ICONS.cattle, `${x.cattle} head of cattle`);
    for (const k of ['tractor', 'harvester']) if (x[k]) line(ICONS[k], `The ${k}`);
    for (const r of x.ridges) line('<span class="emo">⛰️</span>', root.BF.RIDGES[r].name);
    for (const c of x.deals) line('<span class="emo">🤝</span>', `Deal: ${root.BF.DEALS[c].title}`);
    return `<ul class="bundle">${out.join('')}</ul>`;
  }

  const BF_ART = { bundle, ICONS, MARKS, SEASON, money, kmoney, times };
  if (typeof module !== 'undefined' && module.exports) module.exports = BF_ART;
  else root.BF_ART = BF_ART;
})(this);
