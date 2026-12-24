// Westbound — the Development cards as cards: art, name and rules text. The phone (your hand) and the
// shared screen (a card someone just played) both draw them from here; css/cards.css is their
// look. A card's size is one CSS variable, --w, so the same card works at any size.
(function (root) {
  'use strict';

  // ---- the pictures: flat, layered shapes like the game's shelf cover --------------------
  // (no gradients or ids, so many copies can sit on one page)
  const star = (x, y, r, fill, turn = 0) => `<path d="${Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 - Math.PI / 2 + turn, k = i % 2 ? r * 0.45 : r; return `${i ? 'L' : 'M'}${(x + k * Math.cos(a)).toFixed(1)} ${(y + k * Math.sin(a)).toFixed(1)}`; }).join('')}z" fill="${fill}"/>`;
  const mesas = (far, near) => `<path d="M0 88h16l5-26h34l6 20h22l4-34h30l7 38h26l5-18h28l4 14h13v40H0z" fill="${far}"/><path d="M0 100q50-12 100-4t100-6v50H0z" fill="${near}"/>`;
  const cactus = (x, y, s, a = '#3f7a45', b = '#2f5f38') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-5 0v-42q0-6 5-6t5 6V0z" fill="${a}"/><path d="M0-48q5 0 5 6V0H0z" fill="${b}"/><path d="M-5-16h-7q-5 0-5-5v-10h6v8h6zM5-22h7v-9h6v11q0 5-5 5H5z" fill="${a}"/></g>`;
  const engine = (x, y, s, body = '#b8322f', dark = '#8f2424') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-46-34h26v28h-26z" fill="${body}"/><path d="M-50-39h34v6h-34z" fill="#2b2f36"/><path d="M-41-29h15v11h-15z" fill="#ffd98a"/><path d="M-20-27h48v17h-48z" fill="#3a3f48"/><path d="M-20-15h48v5h-48z" fill="#2b2f36"/><path d="M26-29h6v21h-6z" fill="#565d68"/><path d="M12-27v-10l-5-9h18l-5 9v10z" fill="#2b2f36"/><path d="M-8-27q0-9 6-9t6 9z" fill="#e3b341"/><path d="M27-36h8v7h-8z" fill="#e3b341"/><path d="M-46-8h78v5h-78z" fill="${dark}"/><path d="M32-8 46 4H30z" fill="${body}"/><g fill="#20242a"><circle cx="-34" cy="-1" r="9"/><circle cx="-13" cy="-1" r="9"/><circle cx="8" cy="2" r="6"/><circle cx="23" cy="2" r="6"/></g><g fill="#e3b341"><circle cx="-34" cy="-1" r="3"/><circle cx="-13" cy="-1" r="3"/><circle cx="8" cy="2" r="2"/><circle cx="23" cy="2" r="2"/></g><path d="M-34 1h21v3h-21z" fill="#aab2bb"/></g>`;
  const steam = (list, fill = '#fff') => `<g fill="${fill}">${list.map(([x, y, r, o]) => `<circle cx="${x}" cy="${y}" r="${r}" opacity="${o}"/>`).join('')}</g>`;
  const longhorn = (x, y, s, hide = '#a5542f', dark = '#7c3b1f') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-26-26h42q8 0 9 10l2 8-7 2-3 6v16h-6V4h-22v12h-6V2q-10-4-9-28z" fill="${hide}"/><path d="M-26-26q-6 2-5 18l-2 8" fill="none" stroke="${dark}" stroke-width="2.5"/><path d="M-8-26h14l-4 12-10-2z" fill="#f3e3c8"/><path d="M15-32h13l5 14-6 6h-8l-5-9z" fill="${dark}"/><path d="M23-16h9l-4 5h-5z" fill="#e8cfae"/><path d="M15-31Q4-34 2-44q8 7 15 8zm12 0q12-2 15-12-7 7-15 8z" fill="#f4ecd8"/><circle cx="25" cy="-24" r="1.6" fill="#1b1410"/></g>`;

  const ART = {
    // a cavalry officer at high noon: blue coat, brass buttons, crossed sabres on the hat
    cavalry: `<path d="M0 0h200v140H0z" fill="#f0a04b"/><path d="M0 0h200v40H0z" fill="#e2823d"/><circle cx="146" cy="38" r="24" fill="#ffe3a0"/>${mesas('#b4563a', '#8f3f30')}
      <path d="M40 140q4-38 40-44h40q36 6 40 44z" fill="#2f4f86"/><path d="M100 96h20q36 6 40 44h-60z" fill="#243d69"/><path d="M84 94h32l-8 46H92z" fill="#2a4678"/>
      <path d="M80 92q20 16 40 0l4 12q-24 18-48 0z" fill="#e3b341"/><path d="M96 106l-10 22 12-8 10 10-2-24z" fill="#c28a1c"/>
      <path d="M78 58h44v20q0 22-22 24-22-2-22-24z" fill="#d9a273"/><path d="M100 58h22v20q0 22-22 24z" fill="#c08a5c"/>
      <path d="M82 80q18-10 36 0-2 8-10 6-8-3-8-3t-8 3q-8 2-10-6z" fill="#5a3a22"/><path d="M84 66h10v4H84zm22 0h10v4h-10z" fill="#2c1c12"/>
      <path d="M46 56q54 16 108 0-10 14-54 14T46 56z" fill="#1f2a42"/><path d="M70 60q2-36 16-38 14 8 28 0 14 2 16 38-30 8-60 0z" fill="#33415c"/><path d="M100 26q8 0 14-4 14 2 16 38-14 4-30 4z" fill="#283450"/><path d="M71 52q29 8 58 0l1 8q-30 8-60 0z" fill="#e3b341"/>
      <g fill="#ffcf6b"><circle cx="92" cy="116" r="3"/><circle cx="108" cy="116" r="3"/><circle cx="91" cy="130" r="3"/><circle cx="109" cy="130" r="3"/><path d="M50 108h22v6H50zM128 108h22v6h-22z"/></g>
      <path d="M86 30q14 6 26 20M114 30q-14 6-26 20" fill="none" stroke="#ffcf6b" stroke-width="3" stroke-linecap="round"/>`,
    // hammers up, rails running to the hills
    engineer: `<path d="M0 0h200v140H0z" fill="#9fd3e6"/><path d="M0 40q60-16 120-6t80-4v40H0z" fill="#c9e8ee"/><path d="M0 70 30 44l22 16 30-28 34 32 26-18 58 30v64H0z" fill="#7f97a6"/><path d="M82 32 96 45l-10-2-6 5-8-6z" fill="#f4f8fa"/>
      <path d="M0 74q50-14 100-6t100-8v80H0z" fill="#c9a562"/><path d="M0 74q50-14 100-6t100-8v14q-50 6-100 4T0 90z" fill="#d9ba7c"/>
      <path d="M92 68h16l64 72H28z" fill="#a08050"/><g fill="#6a4a2c"><path d="M86 74h28l2 4H84zM80 84h40l3 5H77zM71 97h58l4 7H67zM58 114h84l6 9H52zM42 132h116l6 8H36z"/></g><path d="M94 68h3L56 140H44zM103 68h3l50 72h-12z" fill="#dfe6ea"/><path d="M97 68h1L60 140h-4zM102 68h1l41 72h-4z" fill="#8a97a0"/>
      <g><path d="M40 118q-2-26 8-34h12q10 8 8 34z" fill="#2f6fd6"/><path d="M54 84h6q10 8 8 34H54z" fill="#2558ac"/><circle cx="54" cy="74" r="9" fill="#c98f5f"/><path d="M42 70q12-14 24 0z" fill="#5a4130"/><path d="M58 90 76 66l5 4-18 26z" fill="#c98f5f"/><path d="M62 86 92 36l4 3-30 50z" fill="#8a5a2c"/><path d="M84 26l20 13-6 9-20-13z" fill="#4b515b"/><path d="M42 118h9v14h-9zm15 0h9v14h-9z" fill="#4a3a30"/></g>
      <g><path d="M136 120q-2-26 8-34h12q10 8 8 34z" fill="#d94a3d"/><path d="M150 86h6q10 8 8 34h-14z" fill="#ae362c"/><circle cx="150" cy="76" r="9" fill="#8a5a3a"/><path d="M138 72q12-14 24 0z" fill="#3b2a20"/><path d="M146 92 124 72l-4 5 20 24z" fill="#8a5a3a"/><path d="M130 82 106 34l-4 2 24 50z" fill="#8a5a2c"/><path d="M92 38l22-10 4 10-22 10z" fill="#3a3f48"/><path d="M138 120h9v14h-9zm15 0h9v14h-9z" fill="#4a3a30"/></g>`,
    // the express, steam streaming, a golden ticket in front
    rightOfWay: `<path d="M0 0h200v140H0z" fill="#3b5a86"/><path d="M0 34h200v60H0z" fill="#5f84ad"/><path d="M0 60h200v40H0z" fill="#f2b27a"/><circle cx="40" cy="72" r="20" fill="#ffe3a0"/><path d="M0 92q40-22 80-8t120-14v70H0z" fill="#3f6b4a"/>
      ${steam([[108, 34, 11, 1], [92, 27, 14, .95], [70, 24, 16, .85], [44, 24, 15, .65], [20, 28, 12, .45]])}
      <path d="M0 106h200v5H0z" fill="#aab2bb"/><path d="M0 111h200v29H0z" fill="#8a6a42"/><g fill="#5a4128">${Array.from({ length: 11 }, (_, i) => `<path d="M${i * 19 - 4} 111h9v5h-9z"/>`).join('')}</g>${engine(98, 97, 1.32)}
      <g transform="rotate(-9 142 112)"><path d="M100 96h84v10q-6 3 0 8v12h-84v-12q6-4 0-8z" fill="#ffcf6b"/><path d="M106 101h72v20h-72z" fill="none" stroke="#a87410" stroke-width="1.6"/>${star(118, 111, 7, '#a87410')}<path d="M131 105h41v4h-41zm0 7h30v3h-30z" fill="#a87410"/></g>`,
    // a pan of nuggets in a mountain stream
    mineralRights: `<path d="M0 0h200v140H0z" fill="#a9d8e6"/><path d="M0 78 40 26l26 28 34-42 40 48 22-20 38 40v60H0z" fill="#7f8f9c"/><path d="M100 12l18 22-10-3-9 7-10-9zM40 26l12 13-9-2-9 5-5-1z" fill="#f4f8fa"/><path d="M100 12l40 48-20 26-20-30z" fill="#6c7b88"/>
      <path d="M0 80q60-14 200-4v64H0z" fill="#5f8f4a"/><path d="M84 78q30 6 18 20t24 42H34q20-28 38-40t12-22z" fill="#4fa3c4"/><path d="M90 82q18 8 8 20t10 38H88q-6-26 2-36t0-22z" fill="#8fd0e2"/>
      <ellipse cx="104" cy="108" rx="56" ry="22" fill="#4b515b"/><ellipse cx="104" cy="104" rx="56" ry="21" fill="#7c8490"/><ellipse cx="104" cy="104" rx="46" ry="15" fill="#5a616c"/><path d="M62 108q42 22 84 0-8 12-42 12t-42-12z" fill="#b98f55"/>
      <g fill="#ffcf6b"><path d="M76 102l10-9 12 3 4 9-9 8-13-2z"/><path d="M104 98l12-8 13 6-1 11-12 6-11-5z"/><path d="M94 112l9-5 9 4-1 7-9 3-8-3z"/></g><g fill="#e09a28"><path d="M98 96l4 9-9 8-5-8zM129 96l-1 11-12 6 2-11zM112 111l-1 7-9 3 1-7z"/></g>
      <g fill="#fff"><path d="M88 84l2-9 2 9 9 2-9 2-2 9-2-9-9-2zM138 82l1.5-7 1.5 7 7 1.5-7 1.5-1.5 7-1.5-7-7-1.5z"/></g>`,
    // longhorns on the trail in a dust cloud
    cattleDrive: `<path d="M0 0h200v140H0z" fill="#f4c887"/><path d="M0 0h200v30H0z" fill="#eab06a"/><circle cx="54" cy="40" r="17" fill="#fff0c4"/>${mesas('#c98256', '#b98a4e')}
      ${steam([[20, 104, 18, .5], [46, 112, 20, .5], [80, 116, 18, .45], [8, 120, 22, .6]], '#f3dfb8')}
      <g transform="translate(152 78)"><path d="M-22-6h34q8 2 6 14l-4 2v18h-5V12h-22v16h-5V8q-6-4-4-14z" fill="#5a3a22"/><path d="M10-6l10-12 10 4-2 6-8 2-6 10z" fill="#4a2f1b"/><path d="M-10-6q0-18 8-20h4q8 4 6 20z" fill="#2f6fd6"/><circle cx="0" cy="-32" r="6" fill="#d9a273"/><path d="M-12-35q12 5 24 0l-6-3-2-6h-8l-2 6z" fill="#3b2a20"/></g>
      <path d="M160 48q24-28 34-10t-16 20" fill="none" stroke="#8a5a2c" stroke-width="2"/>
      ${longhorn(104, 104, .95, '#8f4526', '#6a3018')}${longhorn(42, 110, 1.12)}${longhorn(122, 124, 1.15, '#c07a48', '#94562e')}
      <path d="M0 132q60-8 200-2v10H0z" fill="#a5743c"/>`,
    // a rider on the ridge with a spyglass, the whole West ahead
    scout: `<path d="M0 0h200v140H0z" fill="#5f84ad"/><path d="M0 40h200v60H0z" fill="#f0a868"/><path d="M0 62h200v40H0z" fill="#f9cf8f"/><circle cx="150" cy="74" r="22" fill="#fff0c4"/>
      <path d="M60 96 96 60l18 14 22-20 34 34 30-12v64H60z" fill="#8a6f8f"/><path d="M96 60l10 8-6 4-8-2zM136 54l12 12-8 0-8-2-4-2z" fill="#f6eef4"/><path d="M40 112q60-24 160-10v38H40z" fill="#5f8f4a"/><path d="M120 106q24 6 18 16t30 18h-60q14-12 12-20t0-14z" fill="#6fb7d2"/>
      <path d="M0 92q40-10 72 8 20 14 26 40H0z" fill="#7a4a30"/><path d="M0 92q40-10 72 8l-8 6Q34 92 0 102z" fill="#96603e"/>
      <path d="M26 96V74q-8-2-7-16l6-8 28-2 12-14 12 5-2 8-9 2-7 12-1 13 3 22h-6l-4-20H37l-5 20z" fill="#3b2a20"/><path d="M34 50q0-22 9-26h6q9 5 7 26z" fill="#b8322f"/><path d="M46 24h3q9 5 7 26H46z" fill="#94262a"/>
      <circle cx="48" cy="17" r="7" fill="#c98f5f"/><path d="M34 13q14 6 28 0l-7-3-2-7H43l-2 7z" fill="#e3c07a"/><path d="M54 16l22-4v6l-22 3z" fill="#e3b341"/><path d="M52 28l12-8 3 4-13 10z" fill="#b8322f"/><path d="M36 48h20l2 7H35z" fill="#8a5a2c"/>
      ${cactus(12, 100, .7)}`,
    // a shared harvest: corn, squash and beans in a woven basket above a river valley
    nativeSupport: `<path d="M0 0h200v140H0z" fill="#f2b27a"/><path d="M0 0h200v34H0z" fill="#e88f62"/><circle cx="158" cy="40" r="18" fill="#fff0c4"/>${mesas('#a8674f', '#7f8f4a')}
      <path d="M118 88q30 6 14 18t26 34h-54q12-18 20-26t-6-26z" fill="#7cc0d6"/><path d="M0 110q80-18 200-2v32H0z" fill="#5f7f3c"/>
      ${[[66, 84, -24], [86, 76, -8], [108, 76, 9], [128, 84, 24]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0-40q11 6 11 28T0 20q-11-10-11-32T0-40z" fill="#ffcf6b"/><path d="M0-40q11 6 11 28T0 20z" fill="#e3a93a"/><path d="M-7-26H7M-10-16h20M-11-6h22" stroke="#c28a1c" stroke-width="1.6"/><path d="M-16-8Q-6 0-3 24h-9Q-18 8-16-8zm32 0Q6 0 3 24h9Q18 8 16-8z" fill="#6f9a3f"/></g>`).join('')}
      <path d="M44 100h106q-4 32-22 38H66q-18-6-22-38z" fill="#b9854a"/><path d="M97 100h53q-4 32-22 38H97z" fill="#9c6c38"/><path d="M41 94h112v10H41z" fill="#d3a263"/><path d="M50 116l8-7 8 7 8-7 8 7 8-7 8 7 8-7 8 7 8-7 8 7 8-7 6 6" fill="none" stroke="#7a3427" stroke-width="3.5"/><path d="M56 128h84" stroke="#f0dcb4" stroke-width="3" stroke-dasharray="7 5"/>
      <ellipse cx="34" cy="126" rx="19" ry="13" fill="#d9772f"/><path d="M34 113q-8 13 0 26M34 113q8 13 0 26" fill="none" stroke="#b05a1e" stroke-width="2"/><path d="M32 106h5v8h-5z" fill="#5f7f3c"/>
      <ellipse cx="170" cy="129" rx="16" ry="10" fill="#e3b341"/><path d="M170 119q-7 10 0 20M170 119q7 10 0 20" fill="none" stroke="#b98a24" stroke-width="1.8"/><path d="M168 112h5v8h-5z" fill="#5f7f3c"/>`,
  };

  // short: on a card in your hand. full: the whole text, on the card's own screen
  const CARDS = {
    cavalry: { name: 'Cavalry', short: 'Move the outlaw. Take 2 gold and steal 1 card.',
      full: ['Move the outlaw to another tile with a number.', 'Take 2 gold from the bank.', 'Then steal 1 card from a player with a city next to that tile.'] },
    engineer: { name: 'Engineer', short: 'Lay 2 rails for free.', full: ['Lay 2 rails at no cost.', 'They follow the usual rules: each one continues your own track or starts at one of your cities.'] },
    rightOfWay: { name: 'Right of Way', short: 'A train goes 5 spots for free.', full: ['One of your trains can go up to 5 spots this turn without coal.', 'You pay no gold for other players’ rails on the way.'] },
    mineralRights: { name: 'Mineral Rights', short: 'Take any 2 resources.', full: ['Take 2 resource cards of your choice from the bank.', 'They can be the same or different, and you can use them right away.'] },
    cattleDrive: { name: 'Cattle Drive', short: 'Give 1 cattle. Take 5 gold.', full: ['Give 1 cattle card to the bank.', 'Take 5 gold.'] },
    scout: { name: 'Scout', short: 'A settler goes 5 spots for free, or take 3 gold.', full: ['One of your settlers can go up to 5 spots this turn without grain.', 'Or take 3 gold.'] },
    nativeSupport: { name: 'Native Support', short: 'Choose the dice result instead of rolling.', full: ['Name the number you want instead of rolling the dice.', 'It counts as your roll.'] },
  };
  const ORDER = Object.keys(CARDS);

  // the back, the same on every card: a sheriff's star in a hexagon, on deep green
  const hex = (r) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 - Math.PI / 2; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(71 + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
  const corner = '<path d="M12 34V20q0-8 8-8h14M18 28q10 0 10-10M12 40l3-3-3-3-3 3z" fill="none" stroke="#e3b341" stroke-width="1.6"/><circle cx="21" cy="21" r="2.4" fill="#ffcf6b"/>';
  const BACK = `<rect width="100" height="142" rx="7.5" fill="#f4ecd8"/><rect x="4.5" y="4.5" width="91" height="133" rx="4.5" fill="#23483f"/>` +
    `<svg x="4.5" y="4.5" width="91" height="133" viewBox="4.5 4.5 91 133"><g stroke="#2f5a4f" stroke-width="1.2">${Array.from({ length: 12 }, (_, i) => `<path d="M0 ${i * 20 - 60}l100 57.7M100 ${i * 20 - 60}l-100 57.7"/>`).join('')}</g></svg>` +
    `<rect x="8" y="8" width="84" height="126" rx="3" fill="none" stroke="#e3b341" stroke-width="1.2"/>` +
    `${['', 'translate(100 0) scale(-1 1)', 'translate(0 142) scale(1 -1)', 'translate(100 142) scale(-1 -1)'].map((t) => `<g transform="${t}">${corner}</g>`).join('')}` +
    `<polygon points="${hex(33)}" fill="#e3b341"/><polygon points="${hex(30.5)}" fill="#16302a"/><polygon points="${hex(26.5)}" fill="none" stroke="#e3b341" stroke-width="1"/>` +
    `<path d="${Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 10 : 22; return `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(1)} ${(71 + r * Math.sin(a)).toFixed(1)}`; }).join('')}z" fill="#ffcf6b"/><circle cx="50" cy="71" r="4.2" fill="#16302a"/>`;
  const back = () => `<svg class="dc-back" viewBox="0 0 100 142" aria-hidden="true">${BACK}</svg>`;

  // a card's HTML from its parts.
  // text: a list of sentences. o: { full: the whole rules text, fresh: bought this turn, n: how many }
  function face(cls, art, name, text, o = {}) {
    return `<span class="dc ${cls}${o.full ? ' dc-full' : ''}"><span class="dc-in">` +
      `<svg class="dc-art" viewBox="0 0 200 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${art}</svg>` +
      `<span class="dc-name">${name}</span><span class="dc-text">${text.map((t) => `<p>${t}</p>`).join('')}</span></span>` +
      `${o.fresh ? '<span class="dc-new">New</span>' : ''}${o.n > 1 ? `<span class="dc-n">×${o.n}</span>` : ''}</span>`;
  }
  // one card's HTML
  function html(card, o = {}) {
    const c = CARDS[card];
    return face(`dc-${card}`, ART[card], c.name, o.full ? c.full : [c.short], o);
  }

  // a hand as stacks of the same card: the ones bought this turn first, since they can't be played yet
  function stacks(devs, newDevs) {
    const of = (list, fresh) => ORDER.map((card) => ({ card, fresh, n: list.filter((c) => c === card).length })).filter((s) => s.n);
    return of(newDevs, true).concat(of(devs, false));
  }

  const api = { CARDS, ORDER, ART, BACK, back, face, html, stacks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RAILCARDS = api;
})(typeof window !== 'undefined' ? window : globalThis);
