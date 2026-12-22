// Settlers — the pictures on the phone's action tiles and Build screen. What you build is a
// photograph of the real 3D piece on a plain bit of island, in the player's color
// (pad/pieces/, made by tools/settlers/piece-pictures.js); the rest is drawn here.
(function (root) {
  'use strict';
  const { shapes: { pine }, BACK } = root.DEVCARDS || require('./devcards.js');

  // what each Build tile shows. Moving a ship is the ship's picture with an arrow over it.
  const PICTURE = { road: 'road', settlement: 'settlement', city: 'city', ship: 'ship', bridge: 'bridge', fight: 'fight', moveShip: 'ship' };
  const file = (id, color) => `pieces/${color.replace('#', '')}-${PICTURE[id]}.jpg`;
  const ARROW = '<svg class="over" viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M44 168q104 34 206-12M224 146l28 9-13 27" stroke="#14324a" stroke-width="20" opacity=".45"/><path d="M44 168q104 34 206-12M224 146l28 9-13 27" stroke="#fff6e0" stroke-width="11"/></g></svg>';

  // drawn pictures: they sit whole in the middle of a flat background of the same color
  const drawn = (id, bg, box, body) => `<svg class="drawn" style="background:${bg}" viewBox="${box}" aria-hidden="true" data-art="${id}">${body}</svg>`;

  // a resource card, as in the hand: x, y is its middle
  const card = (x, y, r, a, b, art) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-37" y="-52" width="80" height="112" rx="11" fill="#000" opacity=".28"/><rect x="-40" y="-56" width="80" height="112" rx="11" fill="${a}"/><path d="M40-56 -40 56v-101q0-11 11-11z" fill="#fff" opacity=".1"/><rect x="-37" y="-53" width="74" height="106" rx="9" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="5"/><ellipse cy="33" rx="25" ry="5" fill="${b}"/>${art}</g>`;
  const tree = pine(0, 24, 2);
  const bricks = `<g fill="#e88a5e"><path d="M-24 14h22v14h-22zM2 14h22v14H2zM-12-3h23v14h-23zM-24-3h9v14h-9zM14-3h10v14H14zM-24-20h22v14h-22zM2-20h22v14H2z"/></g><path d="M-24 25h48v3h-48zM-24 8h48v3h-48zM-24-9h48v3h-48z" fill="#7d3018" opacity=".45"/>`;
  const arrow = (t) => `<g transform="${t}" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M104 40q46-34 92 0M198 16l-1 25-25-1" stroke="#ffcf6b" stroke-width="11"/></g>`;

  const DRAWN = {
    // two resource cards changing places
    trade: drawn('trade', '#1f6a72', '30 0 240 200', `<circle cx="150" cy="100" r="96" fill="#2a7c84"/>${card(84, 104, -9, '#3f8a45', '#2a5f30', tree)}${card(216, 104, 9, '#c4582f', '#8f3c1d', bricks)}${arrow('')}${arrow('rotate(180 150 103)')}`),
    // the top of the development card deck, face down
    dev: drawn('dev', '#2f6b4a', '66 0 170 200', `<rect x="93" y="13" width="126" height="179" rx="10" fill="#000" opacity=".25"/>${[6, 3].map((k) => `<rect x="${87 + k}" y="${9 + k}" width="126" height="179" rx="9.5" fill="#d9cda9" stroke="#a8977a"/>`).join('')}<svg x="87" y="9" width="126" height="179" viewBox="0 0 100 142">${BACK}</svg>`),
    // the day's catch
    fish: drawn('fish', '#2a86a8', '10 0 280 200" overflow="visible', `<path d="M-400 146h1100v500h-1100z" fill="#237796"/><path d="M-400 172h1100v500h-1100z" fill="#1c6480"/>
      <path d="M58 100q-26-10-32-38 28 2 42 22zM58 100q-26 10-32 38 28-2 42-22z" fill="#d9772c"/><path d="M118 62q30-36 66-10l-14 20z" fill="#d9772c"/><path d="M48 100q44-52 112-48 66 4 92 48-26 44-92 48-68 4-112-48z" fill="#f0964a"/><path d="M48 100q44 52 112 48 66-4 92-48-90 26-204 0z" fill="#f8d9a8"/>
      <path d="M196 60q-22 40 0 80" stroke="#c9641f" stroke-width="5" fill="none"/><path d="M112 82q12 12 0 26M138 78q14 16 0 34M164 82q12 12 0 26" stroke="#c9641f" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="222" cy="90" r="10" fill="#fff"/><circle cx="225" cy="90" r="5.5" fill="#1f2733"/>`),
  };

  // the picture for a tile: a piece in the player's color, or one of the drawn ones
  const html = (id, color) => (DRAWN[id] ? `<span class="art">${DRAWN[id]}</span>`
    : `<span class="art"><img src="${file(id, color)}" alt="" draggable="false">${id === 'moveShip' ? ARROW : ''}</span>`);
  const files = (color) => [...new Set(Object.keys(PICTURE).map((id) => file(id, color)))];

  const api = { PICTURE, DRAWN, file, files, html };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BUILDART = api;
})(typeof window !== 'undefined' ? window : globalThis);
