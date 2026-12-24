// Settlers — the development cards as cards: art, name and rules text. The phone (your hand)
// and the tablet (a card someone just played) both draw them from here; css/devcards.css is
// their look. A card's size is one CSS variable, --w, so the same card works at any size.
(function (root) {
  'use strict';
  const PICS = root.CARDART || require('./cardart.js');

  // ---- the flat drawings, for Graphics quality: Low (High has the pictures of cardart.js) --
  // layered shapes like the game's shelf cover
  // (no gradients or ids, so many copies can sit on one page)
  const pine = (x, y, s, a = '#2f6b34', b = '#3f8a45') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-2 0h4v6h-4z" fill="#5b3a1e"/><path d="M0-30 10-12H5L13 1H-13L-5-12h-5z" fill="${a}"/><path d="M0-30-10-12h5L-13 1H0z" fill="${b}"/></g>`;
  const house = (x, y, s, wall = '#f0dfbd', roof = '#c4472f') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-12-12H4V4h-16z" fill="${wall}"/><path d="M4-12 10-20 16-12V4H4z" fill="#d6bf95"/><path d="M-15-11-8-22H10L4-11z" fill="${roof}"/><path d="M10-22 19-10 16-9 10-17 4-9z" fill="#9c3423"/><path d="M-7-5h5v9h-5z" fill="#6b4423"/><path d="M8-6h4v5H8z" fill="#ffcf6b"/></g>`;
  const wheat = (x, y, r, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-1 0h2v-34h-2z" fill="#b98a1f"/>${[-34, -28, -22, -16].map((k) => `<path d="M0 ${k}q-7-1-7-8 7 1 7 8zm0 0q7-1 7-8-7 1-7 8z" fill="#f3cf56"/>`).join('')}<path d="M0-35q-4-6 0-11 4 5 0 11z" fill="#ffe28a"/></g>`;
  const sack = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-17 0q-6-20 9-30h16q15 10 9 30-17 4-34 0z" fill="#d9b277"/><path d="M4-30h4q15 10 9 30-8 2-13 2 9-16 0-32z" fill="#b98f55"/><path d="M-9-30q-3-7-6-8 7-1 9 1 3-3 6-1 4-3 7 0 4-2 8 0-4 2-6 8z" fill="#e8c890"/><path d="M-10-31H10v4H-10z" fill="#7d5a2c"/><path d="M-1-5v-12h2v12z" fill="#8a6420"/><path d="M0-15q-6-1-6-6 6 0 6 6zm0 0q6-1 6-6-6 0-6 6zm0 6q-6-1-6-6 6 0 6 6zm0 0q6-1 6-6-6 0-6 6z" fill="#8a6420"/></g>`;
  const rays = (x, y, n, len, fill) => `<g fill="${fill}">${Array.from({ length: n }, (_, i) => {
    const p = (k) => { const t = ((k + 0.5) / n) * Math.PI * 2; return `${(x + Math.cos(t) * len).toFixed(1)} ${(y + Math.sin(t) * len).toFixed(1)}`; };
    return `<path d="M${x} ${y} ${p(i)} ${p(i + 0.5)}z"/>`;
  }).join('')}</g>`;

  const ART = {
    // a helmeted knight at sunset, sword up, the island's hexagon on the shield
    knight: `<path d="M0 0h200v140H0z" fill="#e8854a"/><path d="M0 0h200v48H0z" fill="#c9573f"/><path d="M0 0h200v22H0z" fill="#8f3a42"/>
      <circle cx="100" cy="74" r="56" fill="#f6b65a"/><circle cx="100" cy="74" r="43" fill="#ffd98a"/>
      <path d="M0 96q30-22 62-8t70-4 68-2v60H0z" fill="#7c3b3a"/>
      <path d="M12 92V66h5v-5h5v5h6v-5h5v5h5v24z" fill="#5a2a33"/><path d="M22 78h6v8h-6z" fill="#ffcf6b"/><path d="M25 61V48l12 4-11 4v5z" fill="#ffcf6b"/>
      <path d="M0 116q50-18 100-10t100-4v40H0z" fill="#4c2430"/>
      <path d="M56 140q0-34 30-38h28q30 4 30 38z" fill="#6d7a88"/><path d="M100 102h14q30 4 30 38h-44z" fill="#566270"/>
      <path d="M62 114q14-14 26-10l-8 18q-12-2-18-8z" fill="#aab7c4"/><path d="M138 114q-14-14-26-10l8 18q12-2 18-8z" fill="#8795a3"/>
      <path d="M100 36q-6-26 24-28 26 0 34 22-14-8-24-4 14 4 14 18-12-12-28-8z" fill="#c4302f"/><path d="M100 36q4-18 24-20 18 0 26 10-14-4-22 0-12 2-18 10z" fill="#e85a4a"/>
      <path d="M72 100V62q0-28 28-30 28 2 28 30v38l-16 10H88z" fill="#c3ced8"/><path d="M100 32q28 2 28 30v38l-16 10h-12z" fill="#97a5b3"/>
      <path d="M96 32h8v78h-8z" fill="#e3b341"/><path d="M76 62h48v9H76z" fill="#1f2733"/><path d="M72 56h56v6H72zM72 71h56v4H72z" fill="#e3b341"/>
      <g fill="#1f2733"><circle cx="84" cy="85" r="2"/><circle cx="84" cy="93" r="2"/><circle cx="90" cy="89" r="2"/><circle cx="110" cy="89" r="2"/><circle cx="116" cy="85" r="2"/><circle cx="116" cy="93" r="2"/></g>
      <g transform="rotate(-12 46 110)"><path d="M42 98V26l4-9 4 9v72z" fill="#e9eff4"/><path d="M46 17l4 9v72h-4z" fill="#b4c1cd"/><path d="M32 98h28v6H32z" fill="#e3b341"/><path d="M43 104h6v18h-6z" fill="#6b4423"/><circle cx="46" cy="125" r="5" fill="#e3b341"/></g>
      <path d="M124 96h50v18q0 24-25 34-25-10-25-34z" fill="#f4ecd8"/><path d="M128 100h42v14q0 20-21 29-21-9-21-29z" fill="#b8322f"/><path d="M149 100h21v14q0 20-21 29z" fill="#94262a"/>
      <path d="m149 104 13 7.5v15L149 134l-13-7.5v-15z" fill="#ffcf6b"/><path d="m149 110 8 4.6v9L149 128l-8-4.4v-9z" fill="#4f8f45"/>`,
    // a new road climbing from two fresh timbers up to the town
    roadBuilding: `<path d="M0 0h200v140H0z" fill="#9fd3e6"/><path d="M0 34q50-12 100-4t100-6v40H0z" fill="#c4e6ee"/>
      <g fill="#fff"><path d="M22 26q2-9 12-8 5-8 14-3 9-1 10 8 7 1 6 7H18q-3-3 4-4z"/><path d="M138 18q2-7 10-6 5-6 12-1 8 0 8 7 5 1 4 5h-36q-2-4 2-5z" opacity=".85"/></g>
      <path d="M0 62 34 34l22 18 26-24 34 34z" fill="#7f97a6"/><path d="M82 28 96 41l-10-2-6 5-8-6zM34 34l10 8-9-1-6 4-5-4z" fill="#f4f8fa"/>
      <path d="M0 70q40-20 84-10t116-14v94H0z" fill="#8cc152"/><path d="M96 62q50 2 104-16v60z" fill="#a4d565"/>
      <path d="M0 92q60-18 200 0v48H0z" fill="#6da53f"/>
      ${pine(18, 78, 0.9)}${pine(34, 84, 1.05)}${pine(6, 90, 1.1)}${pine(182, 70, 0.8)}${pine(194, 80, 1)}
      <path d="M134 56q-4 8-30 13-34 7-12 18 34 14-34 53h70q46-34 14-53-26-12 4-18 12-5 2-13z" fill="#b98a55"/><path d="M137 56q-4 9-28 15-30 7-8 17 36 15-24 52h40q42-32 10-51-26-13 2-20 12-5 11-13z" fill="#dcb47c"/>
      <g fill="#a97c48"><path d="m92 122 34 3-3 5-37-3zM107 107l28 2v5l-32-3zM108 94l20 1 4 4-22-1zM103 82l14 0-6 4-9-1z"/></g>
      ${house(132, 54, 1)}${house(158, 53, 0.8, '#f4e6c8', '#3f7fb0')}
      <g transform="rotate(-14 44 122)"><path d="M8 112h64l6-7H15z" fill="#e8a25c"/><path d="M8 112h64v12H8z" fill="#c97a35"/><path d="m72 112 6-7v12l-6 7z" fill="#96551f"/><path d="M14 116h30M20 120h40" stroke="#a9622a" stroke-width="1.5"/></g>
      <g transform="rotate(8 158 122)"><path d="M126 114h60l6-7h-60z" fill="#e8a25c"/><path d="M126 114h60v12h-60z" fill="#c97a35"/><path d="m186 114 6-7v12l-6 7z" fill="#96551f"/><path d="M132 118h34M140 122h38" stroke="#a9622a" stroke-width="1.5"/></g>
      <g transform="rotate(24 170 92)"><path d="M168 82h5v30h-5z" fill="#7d5228"/><path d="M158 74h25v11h-25z" fill="#8d9aa8"/><path d="M158 74h25v4h-25z" fill="#b9c5d0"/></g>`,
    // a crate heaped with one of everything
    yearOfPlenty: `<path d="M0 0h200v140H0z" fill="#f2b84b"/>${rays(100, 78, 18, 160, '#f8cd6c')}<circle cx="100" cy="70" r="46" fill="#ffe7a3"/>
      <path d="M0 106q50-16 100-8t100-4v46H0z" fill="#c98a2b"/><path d="M0 120q60-12 200-2v24H0z" fill="#a96d20"/>
      ${wheat(66, 80, -26, 1.25)}${wheat(80, 78, -13, 1.4)}${wheat(94, 76, -3, 1.45)}${wheat(108, 76, 7, 1.4)}
      <path d="M116 78 124 44l16-12 18 10 10 34z" fill="#8895a3"/><path d="m140 32 18 10 10 34h-24z" fill="#69757f"/><path d="m124 44 16-12 2 16-12 8z" fill="#b6c2cd"/><path d="m148 56 6-3 3 6-5 4z" fill="#ffd66b"/>
      <g fill="#fdf8ec"><circle cx="58" cy="72" r="13"/><circle cx="74" cy="66" r="13"/><circle cx="46" cy="80" r="10"/><circle cx="70" cy="80" r="14"/></g><g fill="#e2d8c0"><circle cx="84" cy="80" r="9"/><circle cx="58" cy="84" r="9"/></g>
      <path d="M92 66h32v14H92z" fill="#c4562f"/><path d="M92 66l5-5h32l-5 5z" fill="#e27a4c"/><path d="m124 66 5-5v14l-5 5z" fill="#923a1d"/>
      <path d="M126 70h42v16h-42z" fill="#7a4d25"/><circle cx="128" cy="78" r="9" fill="#e8bf85"/><circle cx="128" cy="78" r="5.5" fill="none" stroke="#b98348" stroke-width="1.5"/><circle cx="128" cy="78" r="2" fill="#b98348"/><path d="M142 74h20M146 81h18" stroke="#5b3718" stroke-width="1.5"/>
      <path d="M36 84h128l-8 44H44z" fill="#b5763a"/><path d="M36 84h128l-2 11H38zM40 101h120l-2 11H42z" fill="#d1924f"/><path d="M42 112h116M38 97h124" stroke="#7a4a20" stroke-width="2"/>
      <path d="M52 84h11l3 44H57zM137 84h11l-5 44h-9z" fill="#8c5626"/><g fill="#f2d6a4"><circle cx="58" cy="90" r="1.8"/><circle cx="60" cy="106" r="1.8"/><circle cx="142" cy="90" r="1.8"/><circle cx="140" cy="106" r="1.8"/></g>
      <g transform="translate(26 126)"><circle r="8" fill="#c43b2f"/><path d="M0-8q1-5 5-6-1 5-5 6z" fill="#4f8f45"/></g><g transform="translate(176 124)"><ellipse rx="13" ry="10" fill="#e07a28"/><ellipse rx="6" ry="10" fill="#f0964a"/><path d="M-2-9h4v-5h-4z" fill="#4f7a35"/></g>`,
    // every last sack of one thing, and a crown on top
    monopoly: `<path d="M0 0h200v140H0z" fill="#3a2a5e"/>${rays(100, 34, 16, 170, '#46346f')}<circle cx="100" cy="36" r="34" fill="#6a4f9c"/>
      <path d="M0 0h200v12H0z" fill="#241a40"/><path d="M0 12q12 14 25 0 12 14 25 0 12 14 25 0 12 14 25 0 12 14 25 0 12 14 25 0 12 14 25 0 12 14 25 0V6H0z" fill="#c9a03a"/>
      <path d="M0 0h16q10 60-4 104H0zM200 0h-16q-10 60 4 104h12z" fill="#a8324a"/><path d="M0 0h7q8 56-2 104H0zM200 0h-7q-8 56 2 104h5z" fill="#c94a5e"/>
      <path d="M0 112h200v28H0z" fill="#5b3d28"/><path d="M0 112h200v5H0z" fill="#7c5536"/><path d="M0 128h200" stroke="#472e1d" stroke-width="2"/>
      ${sack(72, 92, 1)}${sack(128, 92, 1)}${sack(100, 84, 1.02)}
      ${sack(38, 126, 1.05)}${sack(162, 126, 1.05)}${sack(69, 130, 1.1)}${sack(131, 130, 1.1)}${sack(100, 132, 1.15)}
      <path d="M76 46 70 16l16 12 14-20 14 20 16-12-6 30z" fill="#ffcf6b"/><path d="m100 8 14 20 16-12-6 30h-24z" fill="#e0a93c"/><path d="M75 42h50v8H75z" fill="#fbe3a0"/>
      <g fill="#c4302f"><circle cx="100" cy="35" r="4"/><circle cx="84" cy="37" r="2.8"/><circle cx="116" cy="37" r="2.8"/></g><g fill="#fff3cf"><circle cx="70" cy="15" r="3.5"/><circle cx="100" cy="7" r="4"/><circle cx="130" cy="15" r="3.5"/></g>
      <g fill="#f3cf56"><ellipse cx="18" cy="133" rx="4" ry="2"/><ellipse cx="84" cy="136" rx="4" ry="2"/><ellipse cx="146" cy="135" rx="4" ry="2"/><ellipse cx="184" cy="134" rx="4" ry="2"/></g>`,
    // the town's great hall under a golden star
    victoryPoint: `<path d="M0 0h200v140H0z" fill="#1f5c86"/>${rays(100, 30, 20, 170, '#2a6f9c')}
      <path d="M0 98q46-26 100-20t100 6v56H0z" fill="#4f8f45"/><path d="M0 112q60-20 200-4v32H0z" fill="#3d7638"/>
      ${pine(22, 100, 1.1)}${pine(40, 106, 0.9)}${pine(178, 100, 1.1)}${pine(160, 106, 0.85)}
      <path d="M52 78h96v38H52z" fill="#f0dfbd"/><path d="M100 78h48v38h-48z" fill="#d9c49b"/><path d="M46 80 58 60h84l12 20z" fill="#c4472f"/><path d="M100 60h42l12 20h-54z" fill="#a43826"/>
      <path d="M82 54h36v62H82z" fill="#faeed2"/><path d="M100 54h18v62h-18z" fill="#e3d0a8"/><path d="M78 56l22-24 22 24z" fill="#c4472f"/><path d="M100 32l22 24h-22z" fill="#a43826"/>
      <circle cx="100" cy="68" r="8" fill="#6b4423"/><circle cx="100" cy="68" r="6" fill="#ffe7a3"/><path d="M100 64v4h3" stroke="#6b4423" stroke-width="1.5" fill="none"/>
      <path d="M92 116V98q0-8 8-8t8 8v18z" fill="#6b4423"/><path d="M100 90v26" stroke="#4c2f16" stroke-width="1.5"/>
      <g fill="#ffcf6b"><path d="M59 90q0-4 4-4t4 4v12h-8zM71 90q0-4 4-4t4 4v12h-8zM121 90q0-4 4-4t4 4v12h-8zM133 90q0-4 4-4t4 4v12h-8z"/></g>
      <path d="M57 60V38l14 5-13 5v12zM143 60V38l-14 5 13 5v12z" fill="#ffcf6b"/>
      <path d="M84 116h32l10 24H74z" fill="#dcc79c"/><path d="M80 124h40M77 132h46" stroke="#b79f70" stroke-width="1.5"/>
      <path d="m100 3 5.3 10.8 11.9 1.7-8.6 8.4 2 11.8L100 30.1l-10.6 5.6 2-11.8-8.6-8.4 11.9-1.7z" fill="#ffd873"/><path d="m100 3 5.3 10.8 11.9 1.7-8.6 8.4 2 11.8L100 30.1z" fill="#eeb23f"/>`,
  };

  // ---- the words: formal, explicit instructions, as in a printed rulebook -------------------------------------------------------------------------
  // short: on the card in your hand and on the tablet. full: on the card opened up to read.
  // o.seafarers: the pirate and ships are in the game too.
  const CARDS = {
    knight: { name: 'Knight',
      short: () => 'Move the robber. Steal 1 resource card.',
      full: (o) => [o.seafarers ? 'Move the robber or the pirate to a different tile. Then steal 1 random resource card from a player adjacent to it.'
        : 'Move the robber to a different tile. Then steal 1 random resource card from a player with a settlement or city on that tile.',
        'May be played before rolling the dice. The first player to play 3 Knights receives Largest Army (2 victory points).'] },
    roadBuilding: { name: 'Road building',
      short: (o) => `Place 2 roads${o.seafarers ? ' or ships' : ''} at no cost.`,
      full: (o) => [`Place 2 roads${o.seafarers ? ' or ships, in any combination,' : ''} at no cost.`,
        o.seafarers ? 'All standard placement rules apply.' : 'Each road must connect to one of your existing roads, settlements or cities.'] },
    yearOfPlenty: { name: 'Year of plenty',
      short: () => 'Take 2 resource cards from the bank.',
      full: () => ['Take 2 resource cards of your choice from the bank.', 'The 2 cards may be the same resource or different resources.'] },
    monopoly: { name: 'Monopoly',
      short: () => 'Name 1 resource. Collect it from all players.',
      full: () => ['Name 1 resource.', 'Every other player must give you all of their resource cards of that type.'] },
    victoryPoint: { name: 'Victory point',
      short: () => 'Worth 1 victory point.',
      full: () => ['This card is worth 1 victory point.', 'Keep this card hidden. It is counted automatically and is never played.'] },
  };
  const ORDER = Object.keys(CARDS);

  // the back, the same on every card: the island's hexagon round a gold star, on purple
  const hex = (r) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 - Math.PI / 2; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(71 + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
  const corner = '<path d="M12 34V20q0-8 8-8h14M18 28q10 0 10-10M12 40l3-3-3-3-3 3z" fill="none" stroke="#e3b341" stroke-width="1.6"/><circle cx="21" cy="21" r="2.4" fill="#ffcf6b"/>';
  const BACK = `<rect width="100" height="142" rx="7.5" fill="#f4ecd8"/><rect x="4.5" y="4.5" width="91" height="133" rx="4.5" fill="#4a3578"/>` +
    `<svg x="4.5" y="4.5" width="91" height="133" viewBox="4.5 4.5 91 133"><g stroke="#5a4390" stroke-width="1.2">${Array.from({ length: 12 }, (_, i) => `<path d="M0 ${i * 20 - 60}l100 57.7M100 ${i * 20 - 60}l-100 57.7"/>`).join('')}</g></svg>` +
    `<rect x="8" y="8" width="84" height="126" rx="3" fill="none" stroke="#e3b341" stroke-width="1.2"/>` +
    `${['', 'translate(100 0) scale(-1 1)', 'translate(0 142) scale(1 -1)', 'translate(100 142) scale(-1 -1)'].map((t) => `<g transform="${t}">${corner}</g>`).join('')}` +
    `<polygon points="${hex(33)}" fill="#e3b341"/><polygon points="${hex(30.5)}" fill="#33235a"/><polygon points="${hex(26.5)}" fill="none" stroke="#e3b341" stroke-width="1"/>` +
    `<path d="${Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 6.5 : i % 4 ? 14 : 23; return `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(1)} ${(71 + r * Math.sin(a)).toFixed(1)}`; }).join('')}z" fill="#ffcf6b"/><circle cx="50" cy="71" r="4.2" fill="#33235a"/>`;
  const back = () => `<svg class="dc-back" viewBox="0 0 100 142" aria-hidden="true">${BACK}</svg>`;

  // a card's HTML from its parts, for this deck and for the progress cards (js/progresscards.js).
  // pic: its picture's name in cardart.js. text: a list of sentences. o: { full: the whole rules text, fresh: bought this turn, n: how many }
  function face(cls, pic, art, name, text, o = {}) {
    const url = PICS.url(pic);
    return `<span class="dc ${cls}${o.full ? ' dc-full' : ''}"><span class="dc-in">` +
      (url ? `<img class="dc-art" src="${url}" alt="" draggable="false">` : `<svg class="dc-art" viewBox="0 0 200 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${art}</svg>`) +
      `<span class="dc-name">${name}</span><span class="dc-text">${text.map((t) => `<p>${t}</p>`).join('')}</span></span>` +
      `${o.fresh ? '<span class="dc-new">New</span>' : ''}${o.n > 1 ? `<span class="dc-n">×${o.n}</span>` : ''}</span>`;
  }
  // one card's HTML. o: as above, and seafarers
  function html(card, o = {}) {
    const c = CARDS[card];
    return face(`dc-${card}`, card, ART[card], c.name, o.full ? c.full(o) : [c.short(o)], o);
  }

  // a hand as stacks of the same card: the ones bought this turn first, since they can't be played yet
  function stacks(devs, newDevs) {
    const of = (list, fresh) => ORDER.map((card) => ({ card, fresh, n: list.filter((c) => c === card).length })).filter((s) => s.n);
    return of(newDevs, true).concat(of(devs, false));
  }

  const api = { shapes: { pine, house, wheat, sack, rays }, CARDS, ORDER, ART, BACK, back, face, html, stacks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DEVCARDS = api;
})(typeof window !== 'undefined' ? window : globalThis);
