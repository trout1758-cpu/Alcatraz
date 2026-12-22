// Settlers — the pictures on the phone's build buttons, in the style of the development cards.
// The pieces are in the player's own color: set --me on anything around them.
(function (root) {
  'use strict';
  const { pine } = (root.DEVCARDS || require('./devcards.js')).shapes;
  const ME = 'style="fill:var(--me,#d9483b)"';
  const dark = (d, o = 0.28) => `<path d="${d}" fill="#000" opacity="${o}"/>`;
  const light = (d, o = 0.25) => `<path d="${d}" fill="#fff" opacity="${o}"/>`;
  const land = '<path d="M0 0h200v120H0z" fill="#9fd3e6"/><path d="M0 40q50-14 100-5t100-6v40H0z" fill="#c4e6ee"/><path d="M0 66q50-22 104-12t96-10v76H0z" fill="#8cc152"/><path d="M0 88q70-18 200-4v36H0z" fill="#6da53f"/>';
  const sea = '<path d="M0 0h200v120H0z" fill="#a9dcea"/><path d="M0 34q60-12 200-4v30H0z" fill="#cdeef3"/><path d="M0 62h200v58H0z" fill="#2f86a8"/><path d="M0 62h200v8H0z" fill="#4aa3c2"/><path d="M0 98q12-9 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0v22H0z" fill="#23708f"/>';
  // a town house in the player's color: walls, a lit front and a pitched roof
  const home = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30-26H14V10h-44z" fill="#f4e6c8"/><path d="M14-26 30-34 46-26V10H14z" fill="#d6bf95"/><path d="M-36-24-22-50H30L14-24z" ${ME}/><path d="M30-50 52-24l-6 3-16-19-15 18-1-2z" ${ME}/>${dark('M30-50 52-24l-6 3-16-19-15 18-1-2z')}${light('M-36-24-22-50h10l-14 26z')}<path d="M-20-12h13v22h-13z" fill="#6b4423"/><path d="M-1-14H9v10H-1zM25-18h10v11H25z" fill="#ffcf6b"/></g>`;
  const boat = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3-62h6V2h-6z" fill="#7d5228"/><path d="M5-58q34 14 32 46H5z" ${ME}/><path d="M-5-50q-26 14-28 38h28z" ${ME}/>${light('M-5-50q-26 14-28 38h28z')}<path d="M-3-62 16-68v9L3-56z" fill="#ffcf6b"/><path d="M-46-6h92L34 20h-66z" fill="#c97a35"/><path d="M-46-6h92l-3 7h-86z" fill="#e8a25c"/><path d="M-38 10h75" stroke="#96551f" stroke-width="2"/></g>`;

  const ART = {
    road: `${land}${pine(20, 74, 1.1)}${pine(40, 68, 0.8)}${pine(180, 66, 1)}
      <path d="M84 120q-6-30 26-42 26-12 14-26h10q18 18-6 32-24 12-14 36z" fill="#dcb47c"/>
      <g transform="rotate(-9 100 92)"><path d="M34 82h122l12-13H46z" ${ME}/>${light('M34 82h122l12-13H46z', 0.35)}<path d="M34 82h122v24H34z" ${ME}/><path d="m156 82 12-13v23l-12 14z" ${ME}/>${dark('m156 82 12-13v23l-12 14z', 0.35)}<path d="M44 90h50M58 98h70M110 90h34" stroke="#000" stroke-width="2.5" opacity=".2"/></g>`,
    settlement: `${land}${pine(26, 80, 1.3)}${pine(48, 72, 0.95)}${pine(176, 78, 1.3)}<ellipse cx="102" cy="98" rx="66" ry="9" fill="#5b8f36"/>${home(94, 86, 1.32)}`,
    city: `<path d="M0 0h200v120H0z" fill="#f6b65a"/><path d="M0 0h200v30H0z" fill="#ee9a4e"/><circle cx="46" cy="40" r="20" fill="#ffe7a3"/><path d="M0 72q50-20 104-12t96-8v68H0z" fill="#8cae4c"/><path d="M0 94q70-14 200-2v28H0z" fill="#658f3a"/>
      <path d="M112 24h40v74h-40z" fill="#f4e6c8"/><path d="M134 24h18v74h-18z" fill="#d6bf95"/><path d="M106 26l26-24 26 24z" ${ME}/>${dark('M132 2l26 24h-26z')}<path d="M122 38h8v13h-8zM138 38h8v13h-8zM122 62h8v13h-8zM138 62h8v13h-8z" fill="#ffcf6b"/>
      ${home(76, 90, 1.05)}
      <path d="M22 92h12v-5h8v5h116v-5h8v5h12v20H22z" fill="#b9aa92"/><path d="M22 100h156M50 92v8M86 100v12M120 92v8M150 100v12" stroke="#8c7e68" stroke-width="2"/><path d="M96 112V100q0-7 8-7t8 7v12z" fill="#5b3a1e"/>`,
    dev: `<path d="M0 0h200v120H0z" fill="#4a3578"/><g fill="#5a4390">${Array.from({ length: 12 }, (_, i) => `<path d="M100 66 ${(100 + 170 * Math.cos(i * Math.PI / 6)).toFixed(1)} ${(66 + 170 * Math.sin(i * Math.PI / 6)).toFixed(1)} ${(100 + 170 * Math.cos((i + 0.5) * Math.PI / 6)).toFixed(1)} ${(66 + 170 * Math.sin((i + 0.5) * Math.PI / 6)).toFixed(1)}z"/>`).join('')}</g>
      ${[[-20, 62, '#94262a'], [20, 138, '#1f5c86'], [0, 100, '#8c5a10']].map(([r, x, c]) => `<g transform="translate(${x} 64) rotate(${r})"><path d="M-28-42h56v84h-56z" fill="#000" opacity=".25" transform="translate(3 4)"/><rect x="-28" y="-42" width="56" height="84" rx="6" fill="#f4ecd8"/><rect x="-23" y="-37" width="46" height="74" rx="3" fill="${c}"/></g>`).join('')}
      <path d="m100 40 7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#ffcf6b"/>`,
    ship: `${sea}${boat(100, 84, 1.12)}<path d="M36 104q14-8 28 0t28 0 28 0 28 0 28 0" stroke="#e8f7fa" stroke-width="4" fill="none"/>`,
    bridge: `${land}<path d="M62 120q10-34 34-46 10-8 8-18h14q6 12 0 20-6 20 26 44z" fill="#2f86a8"/><path d="M80 120q8-26 24-40" stroke="#8fd0e2" stroke-width="4" fill="none"/>${pine(22, 74, 1.1)}${pine(182, 72, 1.1)}
      <path d="M22 98q78-54 156 0v14h-24q-54-40-108 0H22z" ${ME}/>${dark('M34 112q66-54 132 0h-12q-54-40-108 0z')}<path d="M22 98q78-54 156 0v-8q-78-54-156 0z" fill="#e8a25c"/><path d="M36 82v-15M66 67V50M100 62V45M134 67V50M164 82v-15" stroke="#96551f" stroke-width="5"/><path d="M32 70q68-46 136 0" stroke="#c97a35" stroke-width="5" fill="none"/>`,
    moveShip: `${sea}${boat(68, 88, 0.92)}<path d="M112 42q34-14 52 14" stroke="#fff6e0" stroke-width="8" stroke-dasharray="14 8" fill="none"/><path d="m178 46-4 32-26-18z" fill="#fff6e0"/><path d="M14 106q14-8 28 0t28 0 28 0" stroke="#e8f7fa" stroke-width="4" fill="none"/>`,
    fight: `<path d="M0 0h200v120H0z" fill="#c9573f"/><path d="M0 0h200v26H0z" fill="#8f3a42"/><circle cx="100" cy="62" r="46" fill="#f6b65a"/><path d="M0 92q60-20 200-4v32H0z" fill="#5a2a33"/>
      ${[-1, 1].map((k) => `<g transform="translate(100 62) scale(${k} 1) rotate(42)"><path d="M-5 28v-76l5-11 5 11v76z" fill="#e9eff4"/><path d="M0-59l5 11v76H0z" fill="#b4c1cd"/><path d="M-17 28h34v7h-34z" fill="#e3b341"/><path d="M-4 35h8v15h-8z" fill="#6b4423"/><circle cy="54" r="6" fill="#e3b341"/></g>`).join('')}
      <path d="M76 40h48v24q0 26-24 36-24-10-24-36z" fill="#f4ecd8"/><path d="M81 45h38v19q0 21-19 30-19-9-19-30z" ${ME}/>${dark('M100 45h19v19q0 21-19 30z')}`,
  };

  const svg = (id) => `<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[id]}</svg>`;
  const api = { ART, svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BUILDART = api;
})(typeof window !== 'undefined' ? window : globalThis);
