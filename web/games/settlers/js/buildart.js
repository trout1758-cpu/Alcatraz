// Settlers — the pictures on the phone's action tiles and Build screen. What you build is a
// photograph of the real 3D piece, on its own, in the player's color
// (pad/pieces/, made by tools/settlers/piece-pictures.js); the rest is drawn here.
(function (root) {
  'use strict';
  const { shapes: { pine }, BACK } = root.DEVCARDS || require('./devcards.js');
  const PROG = root.PROGRESSCARDS || require('./progresscards.js');

  // what each Build tile shows. Moving a ship is the ship's picture with an arrow over it.
  const PICTURE = { road: 'road', settlement: 'settlement', city: 'city', ship: 'ship', bridge: 'bridge', fight: 'fight', moveShip: 'ship' };
  // the same for Cities & Knights (an active knight stands on a gold base)
  const CITIES = { wall: 'wall', knight: 'knight', activate: 'knight-active', strengthen: 'knight-strong', moveKnight: 'knight-active', chase: 'chase', metropolis: 'metropolis' };
  // and for Explorers
  const VOYAGE = { port: 'port', caravel: 'caravel', settler: 'settler', crew: 'crew', sail: 'caravel', found: 'settler', ashore: 'crew' };
  const MOVES = ['moveShip', 'moveKnight', 'sail'];
  const file = (id, color) => (id === 'fight' ? 'pieces/raider.png' : `pieces/${color.replace('#', '')}-${PICTURE[id] || CITIES[id] || VOYAGE[id]}.png`);
  const ARROW = '<svg class="over" viewBox="0 0 300 240" aria-hidden="true"><g transform="translate(0 28)" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M44 168q104 34 206-12M224 146l28 9-13 27" stroke="#14324a" stroke-width="20" opacity=".45"/><path d="M44 168q104 34 206-12M224 146l28 9-13 27" stroke="#fff6e0" stroke-width="11"/></g></svg>';

  // drawn pictures: like the pieces, just the things themselves with nothing behind them
  const drawn = (id, box, body) => `<svg class="drawn" viewBox="${box}" aria-hidden="true" data-art="${id}">${body}</svg>`;

  // a resource card, as in the hand: x, y is its middle
  const card = (x, y, r, a, b, art) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-37" y="-52" width="80" height="112" rx="11" fill="#000" opacity=".28"/><rect x="-40" y="-56" width="80" height="112" rx="11" fill="${a}"/><path d="M40-56 -40 56v-101q0-11 11-11z" fill="#fff" opacity=".1"/><rect x="-37" y="-53" width="74" height="106" rx="9" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="5"/><ellipse cy="33" rx="25" ry="5" fill="${b}"/>${art}</g>`;
  const tree = pine(0, 24, 2);
  const bricks = `<g fill="#e88a5e"><path d="M-24 14h22v14h-22zM2 14h22v14H2zM-12-3h23v14h-23zM-24-3h9v14h-9zM14-3h10v14H14zM-24-20h22v14h-22zM2-20h22v14H2z"/></g><path d="M-24 25h48v3h-48zM-24 8h48v3h-48zM-24-9h48v3h-48z" fill="#7d3018" opacity=".45"/>`;
  const arrow = (t) => `<g transform="${t}" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M120 26q50 2 52 50M190 62l-18 18-19-17" stroke="#ffcf6b" stroke-width="11"/></g>`;

  const DRAWN = {
    // two resource cards changing places
    trade: drawn('trade', '6 2 188 226', `${card(58, 70, -8, '#3f8a45', '#2a5f30', tree)}${card(142, 160, 8, '#c4582f', '#8f3c1d', bricks)}${arrow('')}${arrow('rotate(180 100 115)')}`),
    // the top of the development card deck, face down
    dev: drawn('dev', '83 4 142 194', `<rect x="93" y="13" width="126" height="179" rx="10" fill="#000" opacity=".25"/>${[6, 3].map((k) => `<rect x="${87 + k}" y="${9 + k}" width="126" height="179" rx="9.5" fill="#d9cda9" stroke="#a8977a"/>`).join('')}<svg x="87" y="9" width="126" height="179" viewBox="0 0 100 142">${BACK}</svg>`),
    // a card from each of the three progress decks, face down
    progress: drawn('progress', '20 10 260 200', ['trade', 'politics', 'science'].map((t, i) => `<g transform="translate(${150 + (i - 1) * 62} ${112 + Math.abs(i - 1) * 10}) rotate(${(i - 1) * 13})"><rect x="-52" y="-76" width="110" height="158" rx="9" fill="#000" opacity=".25"/><svg x="-55" y="-81" width="110" height="156" viewBox="0 0 100 142">${PROG.back(t)}</svg></g>`).join('')),
    // full sail: a sail bellied by streaming wind
    wind: drawn('wind', '10 14 280 200', `<g fill="none" stroke="#dff3fb" stroke-width="11" stroke-linecap="round"><path d="M22 76h72q26 0 26-20t-22-20q-16 0-18 14"/><path d="M22 116h84M40 156h64q24 0 24 20t-20 20q-15 0-17-13"/></g><path d="M150 24v186" stroke="#7a5634" stroke-width="11" stroke-linecap="round"/><path d="M158 34q120 12 118 82-2 60-118 74 46-78 0-156z" fill="#f6edd6"/><path d="M181 88q92-6 95 28-1 22-95 24 5-26 0-52z" fill="#ffcf6b"/><path d="M158 34q120 12 118 82-2 60-118 74 88-22 90-76 0-56-90-80z" fill="#000" opacity=".1"/>`),
    // the day's catch
    fish: drawn('fish', '14 30 250 140', `<path d="M58 100q-26-10-32-38 28 2 42 22zM58 100q-26 10-32 38 28-2 42-22z" fill="#d9772c"/><path d="M118 62q30-36 66-10l-14 20z" fill="#d9772c"/><path d="M48 100q44-52 112-48 66 4 92 48-26 44-92 48-68 4-112-48z" fill="#f0964a"/><path d="M48 100q44 52 112 48 66-4 92-48-90 26-204 0z" fill="#f8d9a8"/>
      <path d="M196 60q-22 40 0 80" stroke="#c9641f" stroke-width="5" fill="none"/><path d="M112 82q12 12 0 26M138 78q14 16 0 34M164 82q12 12 0 26" stroke="#c9641f" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="222" cy="90" r="10" fill="#fff"/><circle cx="225" cy="90" r="5.5" fill="#1f2733"/>`),
  };

  // the picture for a tile: a piece in the player's color, or one of the drawn ones
  // `have` is what the page has already fetched (file -> address); a piece still on its way
  // leaves its place empty rather than showing a broken picture
  const html = (id, color, have) => (DRAWN[id] ? `<span class="art">${DRAWN[id]}</span>`
    : `<span class="art">${have[file(id, color)] ? `<img src="${have[file(id, color)]}" alt="" draggable="false">` : ''}${MOVES.includes(id) ? ARROW : ''}</span>`);
  // is there a photograph of it?
  const known = (id) => !!(PICTURE[id] || CITIES[id] || VOYAGE[id]);
  // cities, voyage: this game needs the Cities & Knights or the Explorers pieces too
  const files = (color, cities, voyage) => [...new Set(Object.keys(Object.assign({}, PICTURE, cities && CITIES, voyage && VOYAGE)).map((id) => file(id, color)))];

  const api = { PICTURE, CITIES, VOYAGE, DRAWN, known, file, files, html };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BUILDART = api;
})(typeof window !== 'undefined' ? window : globalThis);
