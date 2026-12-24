// Westbound — the pictures on the phone's action tiles and Build screen. What you build is a
// photograph of the real 3D piece, on its own, in the player's color
// (pad/pieces/, made by tools/westbound/piece-pictures.js); the rest is drawn here.
(function (root) {
  'use strict';
  const { BACK } = root.RAILCARDS || require('./railcards.js');

  // the pieces with a photograph. The Move tile is the train with an arrow over it.
  const PICTURE = { rail: 'rail', settler: 'settler', train: 'train', city: 'city', move: 'train' };
  const file = (id, color) => `pieces/${color.replace('#', '')}-${PICTURE[id]}.png`;
  const ARROW = '<svg class="over" viewBox="0 0 300 240" aria-hidden="true"><g transform="translate(0 28)" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M44 168q104 34 206-12M224 146l28 9-13 27" stroke="#14324a" stroke-width="20" opacity=".45"/><path d="M44 168q104 34 206-12M224 146l28 9-13 27" stroke="#fff6e0" stroke-width="11"/></g></svg>';

  // drawn pictures: like the pieces, just the things themselves with nothing behind them
  const drawn = (id, box, body) => `<svg class="drawn" viewBox="${box}" aria-hidden="true" data-art="${id}">${body}</svg>`;

  // a resource card, as in the hand: x, y is its middle
  const card = (x, y, r, a, b, art) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-37" y="-52" width="80" height="112" rx="11" fill="#000" opacity=".28"/><rect x="-40" y="-56" width="80" height="112" rx="11" fill="${a}"/><path d="M40-56 -40 56v-101q0-11 11-11z" fill="#fff" opacity=".1"/><rect x="-37" y="-53" width="74" height="106" rx="9" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="5"/><ellipse cy="33" rx="25" ry="5" fill="${b}"/>${art}</g>`;
  const tree = '<g transform="translate(0 24) scale(2)"><path d="M-2 0h4v6h-4z" fill="#5b3a1e"/><path d="M0-30 10-12H5L13 1H-13L-5-12h-5z" fill="#2f6b34"/><path d="M0-30-10-12h5L-13 1H0z" fill="#4d9c54"/></g>';
  const coal = '<path d="M-28 28l4-16 12-8 4-14 14-6 12 10 2 14 10 8-2 12z" fill="#1b191d"/><path d="M-24 12l12-8 8 10-8 14h-16zM-8-10l14-6-2 14-8 6zM8-2l10-4 2 14-10 4zM10 14l10-6 10 8-2 12H8z" fill="#4a4852"/><path d="M-12 4l4-14 4 14zM6-16l12 10-10 4zM-4 14l12-2 2 16h-20z" fill="#6a6874"/>';
  const arrow = (t) => `<g transform="${t}" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M120 26q50 2 52 50M190 62l-18 18-19-17" stroke="#ffcf6b" stroke-width="11"/></g>`;

  const DRAWN = {
    // two resource cards changing places
    trade: drawn('trade', '6 2 188 226', `${card(58, 70, -8, '#3f8a45', '#2a5f30', tree)}${card(142, 160, 8, '#55525c', '#2a282e', coal)}${arrow('')}${arrow('rotate(180 100 115)')}`),
    // the top of the Development card deck, face down
    dev: drawn('dev', '83 4 142 194', `<rect x="93" y="13" width="126" height="179" rx="10" fill="#000" opacity=".25"/>${[6, 3].map((k) => `<rect x="${87 + k}" y="${9 + k}" width="126" height="179" rx="9.5" fill="#d9cda9" stroke="#a8977a"/>`).join('')}<svg x="87" y="9" width="126" height="179" viewBox="0 0 100 142">${BACK}</svg>`),
  };

  // the picture for a tile: a piece in the player's color, or one of the drawn ones
  // `have` is what the page has already fetched (file -> address); a piece still on its way
  // leaves its place empty rather than showing a broken picture
  const html = (id, color, have) => (DRAWN[id] ? `<span class="art">${DRAWN[id]}</span>`
    : `<span class="art">${have[file(id, color)] ? `<img src="${have[file(id, color)]}" alt="" draggable="false">` : ''}${id === 'move' ? ARROW : ''}</span>`);
  const files = (color) => [...new Set(Object.keys(PICTURE).map((id) => file(id, color)))];

  const api = { PICTURE, DRAWN, file, files, html };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BUILDART = api;
})(typeof window !== 'undefined' ? window : globalThis);
