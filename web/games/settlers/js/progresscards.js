// Settlers — the progress cards (Cities & Knights) as cards: art, name and rules text, in the
// same frame as the development cards (js/devcards.js, css/devcards.css). A card's color says
// which deck it is from: Trade gold, Politics blue, Science green.
(function (root) {
  'use strict';
  const DEV = root.DEVCARDS || require('./devcards.js');
  const CITIES = root.CITIES || require('./cities.js');
  const { shapes: { pine, house, wheat, sack, rays }, face } = DEV;

  // ---- shapes used by more than one picture ----------------------------------------------
  const at = (x, y, s, r, body) => `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ''}${s === 1 ? '' : ` scale(${s})`}">${body}</g>`;
  const sky = (a, b, c) => `<path d="M0 0h200v140H0z" fill="${a}"/><path d="M0 52q50-14 100-5t100-5v98H0z" fill="${b}"/>${c ? `<path d="M0 84q50-12 100-4t100-4v64H0z" fill="${c}"/>` : ''}`;
  const cloud = (x, y, s, o = 1) => at(x, y, s, 0, `<path d="M-18 6q-7 0-7-6t8-6q1-9 11-9 8 0 10 7 4-3 8 0t2 6q8 1 7 8z" fill="#fff" opacity="${o}"/>`);
  const star = (x, y, r, fill = '#ffe7a3') => `<path d="M${x} ${y - r}l${r * 0.25} ${r * 0.75} ${r * 0.75} ${r * 0.25}-${r * 0.75} ${r * 0.25}-${r * 0.25} ${r * 0.75}-${r * 0.25}-${r * 0.75}-${r * 0.75}-${r * 0.25} ${r * 0.75}-${r * 0.25}z" fill="${fill}"/>`;
  const coin = (x, y, r) => `<ellipse cx="${x}" cy="${y + r * 0.22}" rx="${r}" ry="${r}" fill="#a8741a"/><circle cx="${x}" cy="${y}" r="${r}" fill="#f3c24a"/><circle cx="${x}" cy="${y}" r="${r * 0.74}" fill="none" stroke="#c48d22" stroke-width="${r * 0.13}"/><path d="M${x} ${y - r * 0.42}l${r * 0.38} ${r * 0.22}v${r * 0.44}l-${r * 0.38} ${r * 0.22}-${r * 0.38}-${r * 0.22}v-${r * 0.44}z" fill="#c48d22"/>`;
  const stack = (x, y, n, r = 13) => Array.from({ length: n }, (_, i) => `<path d="M${x - r} ${y - i * 6}v5a${r} 4 0 0 0 ${2 * r} 0v-5z" fill="#c48d22"/><ellipse cx="${x}" cy="${y - i * 6}" rx="${r}" ry="4" fill="${i === n - 1 ? '#ffdf80' : '#f3c24a'}"/>`).join('');
  const crown = (x, y, s) => at(x, y, s, 0, '<path d="M-24 0-30-30l16 12L0-38l14 20 16-12L24 0z" fill="#ffcf6b"/><path d="m0-38 14 20 16-12L24 0H0z" fill="#e0a93c"/><path d="M-25-4h50v8h-50z" fill="#fbe3a0"/><g fill="#c4302f"><circle cy="-11" r="4"/><circle cx="-16" cy="-9" r="2.8"/><circle cx="16" cy="-9" r="2.8"/></g><g fill="#fff3cf"><circle cx="-30" cy="-31" r="3.5"/><circle cy="-39" r="4"/><circle cx="30" cy="-31" r="3.5"/></g>');
  // a bolt of cloth, a ream of paper with a ribbon
  const bolt = (x, y, s, a = '#b8405a', b = '#8c2c44', c = '#d9657c') => at(x, y, s, 0, `<path d="M-26-9h48v18h-48z" fill="${a}"/><path d="M-26 1h48v8h-48z" fill="${b}"/><path d="M-26-6h48v3h-48z" fill="${c}"/><ellipse cx="22" cy="0" rx="6" ry="9" fill="${c}"/><ellipse cx="22" cy="0" rx="3.4" ry="5.4" fill="none" stroke="${b}" stroke-width="1.6"/><path d="M-14-9h5V9h-5z" fill="#f3c24a"/>`);
  const ream = (x, y, s) => at(x, y, s, 0, '<path d="M-24-4 0-14l24 10L0 7z" fill="#fffaf0"/><path d="M-24-4 0 7v11L-24 7z" fill="#e3d6ba"/><path d="M24-4 0 7v11L24 7z" fill="#cbbb98"/><path d="M-24 0 0 11 24 0M-24 4 0 15 24 4" stroke="#b7a67f" fill="none"/><path d="m-15-8 24 11v11l5-2.3V1L-10-10.2z" fill="#2f7f8f"/>');
  // a sailing ship on the water
  const boat = (x, y, s, sail, hull = '#7a4a24', mark = '#fff6e0') => at(x, y, s, 0, `<path d="M-2-62h4V0h-4z" fill="#5b3718"/><path d="M2-60q30 10 26 46L2-10z" fill="${sail}"/><path d="M2-60q14 24 8 49l-8 1z" fill="#000" opacity=".1"/><path d="M-3-54q-26 14-24 42l24 3z" fill="${sail}"/><path d="M-3-54q-12 20-8 44l8 1z" fill="#fff" opacity=".22"/><circle cx="15" cy="-30" r="6" fill="${mark}"/><path d="M2-62l16-5-16-5z" fill="#c4302f"/><path d="M-36-8H38q-4 18-14 20h-46q-11-4-14-20z" fill="${hull}"/><path d="M-36-8H38l-1.5 5h-73z" fill="#b98350"/><path d="M-30 3h61" stroke="#000" stroke-opacity=".25" stroke-width="2"/><path d="M-46 12q8-6 16 0t16 0 16 0 16 0 16 0 16 0v8H-46z" fill="#fff" opacity=".3"/>`);
  // a helmeted knight from the chest up; the tunic takes the color
  const man = (x, y, s, tunic, dark) => at(x, y, s, 0, `<path d="M-20 34q0-24 14-27H6q14 3 14 27z" fill="${tunic}"/><path d="M0 7h6q14 3 14 27H0z" fill="${dark}"/><path d="M-12 6v-18q0-14 12-15 12 1 12 15V6L6 11H-6z" fill="#c3ced8"/><path d="M0-27q12 1 12 15V6L6 11H0z" fill="#97a5b3"/><path d="M-10-11h20v4h-20z" fill="#1f2733"/><path d="M-1.5-27h3V10h-3z" fill="#e3b341"/><path d="M-2-27q-1-11 10-12 10 1 13 9-6-3-10-1-7 1-9 4z" fill="#c4302f"/>`);
  const sword = (x, y, s, r) => at(x, y, s, r, '<path d="M-4 0v-62l4-8 4 8V0z" fill="#e9eff4"/><path d="M0-70l4 8V0H0z" fill="#aab8c5"/><path d="M-13 0h26v5h-26z" fill="#e3b341"/><path d="M-3 5h6v14h-6z" fill="#6b4423"/><circle cy="22" r="4.5" fill="#e3b341"/>');
  const blocks = (x, y, w, h, a = '#b9bec6', b = '#9aa1ac') => { // courses of dressed stone
    let out = `<path d="M${x} ${y}h${w}v${h}h-${w}z" fill="${a}"/><g fill="${b}">`;
    for (let r = 0; r * 9 < h; r++) for (let c = 0; c * 18 < w + 9; c++) {
      const x0 = Math.max(x, x + c * 18 - (r % 2) * 9), x1 = Math.min(x + w, x + c * 18 - (r % 2) * 9 + 16.5), y1 = Math.min(h, r * 9 + 9);
      if ((c + r) % 3 === 0 && x1 > x0) out += `<path d="M${x0} ${y + r * 9}h${x1 - x0}v${y1 - r * 9 - 1}h-${x1 - x0}z"/>`;
    }
    return `${out}</g><path d="${Array.from({ length: Math.ceil(h / 9) - 1 }, (_, r) => `M${x} ${y + (r + 1) * 9}h${w}`).join('')}" stroke="#6f7783" stroke-width="1" fill="none"/>`;
  };
  const battlements = (x, y, n, w, fill) => `<path d="${Array.from({ length: n }, (_, i) => `M${x + i * w * 2} ${y}h${w}v-${w * 0.9}h-${w}z`).join('')}" fill="${fill}"/>`;
  const gear = (x, y, r, n, fill, hole) => {
    const p = [];
    for (let i = 0; i < n * 4; i++) { const a = ((i - 0.5) / (n * 4)) * Math.PI * 2, k = i % 4 < 2 ? r : r * 0.78; p.push(`${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`); }
    return `<polygon points="${p.join(' ')}" fill="${fill}"/><circle cx="${x}" cy="${y}" r="${r * 0.32}" fill="${hole}"/>`;
  };
  const token = (x, y, r, n, red) => `<circle cx="${x}" cy="${y + 4}" r="${r}" fill="#00000040"/><circle cx="${x}" cy="${y}" r="${r}" fill="#d8c9a3"/><circle cx="${x}" cy="${y}" r="${r * 0.86}" fill="#f6ecd0"/><text x="${x}" y="${y + r * 0.27}" text-anchor="middle" font-family="Bungee, Rubik, sans-serif" font-size="${r * 0.95}" fill="${red ? '#b8322f' : '#2c2215'}">${n}</text>`;

  // ---- the pictures ------------------------------------------------------------------------
  const ART = {
    // ---- Science
    // a flask bubbling in a dark workshop, and the two dice it will answer to
    alchemist: `<path d="M0 0h200v140H0z" fill="#2c2550"/><path d="M0 0h200v30H0z" fill="#221c42"/>${rays(100, 66, 14, 150, '#352d60')}
      <path d="M8 26h52v5H8zM140 26h52v5h-52z" fill="#7a5230"/><path d="M14 10h9v16h-9z" fill="#c4562f"/><path d="M28 14q0-4 5-4t5 4v12H28z" fill="#3f8fa3"/><path d="M44 8h8v18h-8z" fill="#e3b341"/><path d="M146 12h12v14h-12z" fill="#5a9a55"/><path d="M164 8q-2 10 0 18h8q2-8 0-18z" fill="#b8405a"/><path d="M178 14h8v12h-8z" fill="#8fa3b5"/>
      <path d="M0 116h200v24H0z" fill="#6b4526"/><path d="M0 116h200v5H0z" fill="#8f6038"/>
      <circle cx="100" cy="80" r="46" fill="#7fe08a" opacity=".13"/><path d="M90 26h20v26q24 9 24 32 0 28-34 28T66 84q0-23 24-32z" fill="#d6eef0" opacity=".38"/>
      <path d="M69 78q14-6 30 0t32-1q3 6 3 9 0 26-34 26T66 86q0-4 3-8z" fill="#4fc26a"/><path d="M69 78q14-6 30 0t32-1q-2 7-16 6t-24 2q-14 1-22-7z" fill="#8df0a0"/>
      <g fill="#c9ffd2"><circle cx="86" cy="96" r="4"/><circle cx="104" cy="88" r="3"/><circle cx="114" cy="100" r="5"/><circle cx="98" cy="60" r="3"/><circle cx="104" cy="42" r="2.5"/><circle cx="97" cy="16" r="4"/><circle cx="107" cy="8" r="2.5"/></g>
      <path d="M86 22h28v6H86z" fill="#eaf6f7" opacity=".8"/><path d="M78 66q-6 8-5 18" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/>
      ${at(34, 108, 1, -12, '<rect x="-15" y="-15" width="30" height="30" rx="5" fill="#d43f35"/><path d="M-15 8v2q0 5 5 5h20q5 0 5-5V8z" fill="#9c2a24"/><g fill="#ffe7a3"><circle cx="-7" cy="-7" r="2.8"/><circle r="2.8"/><circle cx="7" cy="6" r="2.8"/></g>')}
      ${at(166, 108, 1, 10, '<rect x="-15" y="-15" width="30" height="30" rx="5" fill="#fbf6ea"/><path d="M-15 8v2q0 5 5 5h20q5 0 5-5V8z" fill="#d5c8a8"/><g fill="#1f1b16"><circle cx="-7" cy="-7" r="2.8"/><circle cx="7" cy="-7" r="2.8"/><circle cx="-7" cy="6" r="2.8"/><circle cx="7" cy="6" r="2.8"/></g>')}${star(60, 52, 7)}${star(146, 62, 9)}`,
    // a treadwheel crane swinging a block onto a tower going up
    crane: `${sky('#8fcbe3', '#b9e2ec', '#8cc152')}${cloud(34, 30, 1)}${cloud(120, 18, 0.7, 0.8)}<path d="M0 112q60-16 200-4v32H0z" fill="#6da53f"/>
      ${blocks(26, 74, 62, 56)}<path d="M26 74h62v4H26z" fill="#d3d7dd"/>${battlements(26, 74, 2, 14, '#b9bec6')}<path d="M48 130v-22q0-9 9-9t9 9v22z" fill="#4a3322"/>
      <path d="M18 70h4v62h-4zM92 58h4v74h-4z" fill="#8c5a2c"/><path d="M14 88h86v4H14z" fill="#a9713c"/>
      <path d="M146 40h9v92h-9z" fill="#96602e"/><path d="M151 40h4v92h-4z" fill="#744620"/><path d="m150 42-88-26 2-7 92 27z" fill="#b87a40"/><path d="m152 74-44-46 5-4 43 42z" fill="#96602e"/><path d="m152 40 32 74h-7l-29-66z" fill="#96602e"/>
      <path d="M68 16v14M181 112 153 36" stroke="#3b2a1a" stroke-width="2" fill="none"/><path d="m68 29-14 13M68 29l14 13" stroke="#3b2a1a" stroke-width="2"/>
      <path d="M53 41h30v15H53z" fill="#efc88a"/><path d="M53 50h30v6H53z" fill="#c9985a"/><circle cx="68" cy="15" r="5" fill="#5b3718"/>
      <circle cx="152" cy="112" r="21" fill="none" stroke="#7a4a22" stroke-width="6"/><circle cx="152" cy="112" r="21" fill="none" stroke="#c98a4c" stroke-width="2"/><path d="M152 92v40M132 112h40M138 98l28 28M166 98l-28 28" stroke="#7a4a22" stroke-width="3"/><path d="M128 132h52v6h-52z" fill="#5b3718"/>
      <path d="M100 126h26v10h-26z" fill="#b9bec6"/><path d="M106 116h18v10h-18z" fill="#d3d7dd"/>`,
    // the plan of a wall, and the wall it becomes
    engineer: `${sky('#f3c777', '#f8dca0', '#a9c76a')}<circle cx="162" cy="30" r="15" fill="#fff1c4"/>
      ${blocks(0, 48, 200, 46, '#c3b8a2', '#a89b83')}${battlements(4, 48, 9, 11, '#c3b8a2')}<path d="M0 48h200v3H0z" fill="#ddd3bf"/>
      ${blocks(20, 26, 34, 68, '#cfc5b0', '#b1a48b')}${battlements(18, 26, 2, 13, '#cfc5b0')}${blocks(146, 26, 34, 68, '#cfc5b0', '#b1a48b')}${battlements(144, 26, 2, 13, '#cfc5b0')}<path d="M33 40h7v14h-7zM159 40h7v14h-7z" fill="#5b4a36"/>
      <path d="M86 94V72q0-13 14-13t14 13v22z" fill="#5a3b22"/><path d="M100 59v35M88 74h24M88 84h24" stroke="#3a2513" stroke-width="2"/>
      <path d="M0 92h200v48H0z" fill="#7a5230"/><path d="M0 92h200v5H0z" fill="#9b6d42"/>
      ${at(98, 118, 1, -4, '<path d="M-62-17h118v34H-62z" fill="#2f6f9f"/><path d="M-62-17h118v34H-62z" fill="none" stroke="#bfe0f2" stroke-width="1.5"/><path d="M-54 9V-3h8v-5h6v5h10v-5h6v5H8v-5h6v5h10v-5h6v5h8V9z" fill="none" stroke="#e8f6ff" stroke-width="1.8"/><path d="M-54 13h92" stroke="#bfe0f2" stroke-dasharray="3 3"/><ellipse cx="-63" rx="5" ry="18" fill="#d9ecf6"/><ellipse cx="56" rx="5" ry="18" fill="#a9cde2"/>')}
      ${at(168, 108, 1, 24, '<path d="M-2-22h4l10 44-4 1L0-14-8 23l-4-1z" fill="#e3b341"/><circle cy="-22" r="5" fill="#c48d22"/><path d="M-7 4H7" stroke="#c48d22" stroke-width="3"/>')}`,
    // two number tokens changing places in front of the works
    inventor: `<path d="M0 0h200v140H0z" fill="#2f6b62"/>${rays(100, 70, 18, 160, '#377a70')}
      ${gear(34, 34, 30, 9, '#c98a3c', '#2f6b62')}${gear(80, 16, 20, 7, '#8a99a6', '#2f6b62')}${gear(166, 110, 36, 10, '#8a99a6', '#2f6b62')}${gear(120, 132, 20, 7, '#c98a3c', '#2f6b62')}${gear(176, 24, 24, 8, '#e3b341', '#2f6b62')}${gear(18, 118, 22, 7, '#e3b341', '#2f6b62')}
      ${token(60, 82, 33, 4)}${token(140, 62, 33, 9)}
      <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M64 38q20-24 48-16" stroke="#17403a" stroke-width="13"/><path d="M136 106q-20 24-48 16" stroke="#17403a" stroke-width="13"/><path d="M64 38q20-24 48-16M101 11l12 11-14 8" stroke="#ffcf6b" stroke-width="7"/><path d="M136 106q-20 24-48 16M99 133l-12-11 14-8" stroke="#ffcf6b" stroke-width="7"/></g>`,
    // water let down a channel between fields of ripe grain
    irrigation: `${sky('#8fd0ea', '#c6e9ef', '#d9a93a')}<circle cx="34" cy="26" r="14" fill="#fff1c4"/>${cloud(140, 24, 1)}
      <path d="M0 62 30 42l24 14 30-22 34 24 26-12 56 20v12H0z" fill="#7fa06a"/><path d="M0 72q100-16 200 0v68H0z" fill="#e2b545"/>
      <path d="M0 84q50-10 96-10L56 140H0z" fill="#d19c2e"/><path d="M200 84q-50-10-96-10l40 66h56z" fill="#efc65a"/>
      <path d="M94 70h12l44 70H50z" fill="#8a6236"/><path d="M96 70h8l36 70H60z" fill="#3f9fc6"/><path d="M98 70h4l12 70H86z" fill="#7fd0ea"/><g stroke="#e4f7fc" stroke-width="2.5" stroke-linecap="round"><path d="M96 92h10M86 108h14M104 118h16M80 130h18"/></g>
      <path d="M78 56h6v22h-6zM116 56h6v22h-6zM74 52h52v6H74z" fill="#7a4a22"/><path d="M86 56h28v11H86z" fill="#a9713c"/><path d="M98 40h4v14h-4zM92 40h16v3H92z" fill="#5b3718"/>
      ${wheat(14, 132, -8, 1.35)}${wheat(30, 138, 4, 1.35)}${wheat(46, 128, -4, 1.05)}${wheat(24, 112, 6, 0.9)}${wheat(186, 132, 8, 1.35)}${wheat(170, 138, -4, 1.35)}${wheat(154, 128, 4, 1.05)}${wheat(176, 112, -6, 0.9)}`,
    // a mortar and pestle among bottles and herbs
    medicine: `<path d="M0 0h200v140H0z" fill="#cfe3cf"/><path d="M0 0h200v104H0z" fill="#dcebd8"/><path d="M58 0h84v70H58z" fill="#9b6d42"/><path d="M64 0h72v64H64z" fill="#a9dcee"/><path d="M98 0h4v64h-4zM64 28h72v4H64z" fill="#9b6d42"/><path d="M52 66h96v7H52z" fill="#7a5230"/>
      ${pine(78, 62, 0.8)}${pine(122, 60, 0.9)}
      <path d="M0 104h200v36H0z" fill="#8c5e34"/><path d="M0 104h200v6H0z" fill="#ad7a48"/>
      <path d="M22 60h14v10q8 4 8 14v26H14V84q0-10 8-14z" fill="#4f9a8f"/><path d="M14 88h30v22H14z" fill="#37796f"/><path d="M21 54h16v8H21z" fill="#a9713c"/><path d="M19 90h20v12H19z" fill="#f4ecd8"/><path d="M29 92q-5 4 0 8 5-4 0-8z" fill="#3f8a45"/>
      <path d="M168 70h10v8q8 3 8 11v21h-26V89q0-8 8-11z" fill="#c4562f"/><path d="M160 92h26v18h-26z" fill="#98391a"/><path d="M167 64h12v8h-12z" fill="#a9713c"/>
      ${at(122, 62, 1, 28, '<path d="M-5-36q5-5 10 0l3 50q-8 8-16 0z" fill="#d9d3c6"/><path d="M0-38q3 0 5 2l3 50q-4 4-8 4z" fill="#b8b0a0"/>')}
      <path d="M62 74h76q0 26-20 34v6h12v8H70v-8h12v-6q-20-8-20-34z" fill="#efe9dc"/><path d="M100 74h38q0 26-20 34v6h12v8h-30z" fill="#cfc6b4"/><ellipse cx="100" cy="74" rx="38" ry="8" fill="#b8ae9a"/><ellipse cx="100" cy="75" rx="31" ry="5.5" fill="#5fa04e"/>
      <path d="M100 84q-14 12 0 24 14-12 0-24z" fill="#5fa04e"/><path d="M100 84v26" stroke="#2f6b34" stroke-width="2"/>
      <g fill="#4f9a45"><path d="M44 128q12-16 26-6-12 12-26 6zM30 124q2-14 16-12-2 12-16 12z"/><path d="M160 130q-10-14-24-6 10 12 24 6zM176 126q-2-12-14-12 2 12 14 12z"/></g>`,
    // a cart of ore rolling out of the mountain
    mining: `${sky('#e9a56a', '#f3c58f')}<path d="M0 90 44 22l26 30L108 4l40 48 22-18 30 40v66H0z" fill="#6d7a88"/><path d="M108 4l40 48-16 30-34 10zM44 22l26 30-10 34z" fill="#566270"/><path d="M108 4 124 23l-12-3-8 6-10-4zM44 22l10 12-9-2-8 3z" fill="#f4f8fa"/>
      <path d="M0 112q80-12 200-2v30H0z" fill="#7a5a3c"/><path d="M62 118V76q0-26 38-26t38 26v42z" fill="#8c5a2c"/><path d="M70 118V80q0-22 30-22t30 22v38z" fill="#1c1a22"/><path d="M58 70h84v9H58z" fill="#a9713c"/><path d="M58 76h84v3H58z" fill="#744620"/>
      <path d="M100 58v14" stroke="#3b2a1a" stroke-width="2"/><path d="M95 72h10v11H95z" fill="#ffcf6b"/><circle cx="100" cy="78" r="17" fill="#ffcf6b" opacity=".18"/>
      <path d="M78 140 92 100h3l-9 40zM122 140l-14-40h-3l9 40z" fill="#9aa5b0"/><path d="M80 128h40v4H80zM85 116h30v3H85z" fill="#5b3718"/>
      <path d="M74 96q4-12 14-9 3-10 14-6 10-4 13 6 10 0 11 9z" fill="#8fa0b0"/><path d="M88 87q6 4 14 3M112 88q-6 3-10 8" stroke="#5d6b79" stroke-width="2" fill="none"/><path d="m92 90 5-2 2 4-5 2zM114 91l4-2 2 4-4 1z" fill="#ffd66b"/>
      <path d="M68 95h64l-7 26H75z" fill="#96602e"/><path d="M68 95h64l-1.5 6h-61z" fill="#c98a4c"/><path d="M84 95h5l2 26h-5zM111 95h5l-2 26h-5z" fill="#4b5663"/><circle cx="84" cy="124" r="8" fill="#3d4650"/><circle cx="116" cy="124" r="8" fill="#3d4650"/><circle cx="84" cy="124" r="3" fill="#9aa5b0"/><circle cx="116" cy="124" r="3" fill="#9aa5b0"/>
      ${at(166, 104, 1, 22, '<path d="M-3-30h6v62h-6z" fill="#96602e"/><path d="M-30-20q30-22 60 0-30-10-60 0z" fill="#aab7c4"/>')}${at(30, 116, 1, 0, '<path d="M-20 10-12-8l14-4 14 10 4 12z" fill="#8795a3"/><path d="M2-12 16-2l4 12H4z" fill="#69757f"/>')}`,
    // a press pulling a fresh sheet
    printer: `<path d="M0 0h200v140H0z" fill="#e9cf9a"/><path d="M0 0h200v24H0z" fill="#d6b67a"/><path d="M0 12h200" stroke="#8c6a3a" stroke-width="2"/>
      ${[24, 58, 146, 180].map((x, i) => `<path d="M${x - 12} 11h24v30h-24z" fill="${i % 2 ? '#fffaf0' : '#f7eed8'}"/><path d="M${x - 8} 18h16M${x - 8} 23h16M${x - 8} 28h11" stroke="#8a7a5a" stroke-width="1.8"/><path d="M${x - 2} 7h4v7h-4z" fill="#7a4a22"/>`).join('')}
      <path d="M0 118h200v22H0z" fill="#9b6d42"/><path d="M0 118h200v5H0z" fill="#b98755"/>
      <path d="M62 20h12v102H62zM126 20h12v102h-12z" fill="#7a4a22"/><path d="M69 20h5v102h-5zM133 20h5v102h-5z" fill="#5b3415"/><path d="M54 14h92v14H54z" fill="#96602e"/><path d="M54 23h92v5H54z" fill="#6b3f1a"/><path d="M50 116h32v8H50zM118 116h32v8h-32z" fill="#5b3415"/>
      <path d="M95 28h10v30H95z" fill="#aab4be"/><path d="M95 33l10 4M95 40l10 4M95 47l10 4" stroke="#69757f" stroke-width="2.5"/><path d="M100 46h50v5h-50z" fill="#69757f"/><circle cx="152" cy="48.5" r="5" fill="#c4562f"/>
      <path d="M78 58h44v13H78z" fill="#96602e"/><path d="M78 66h44v5H78z" fill="#6b3f1a"/><path d="M46 90h108v10H46z" fill="#96602e"/><path d="M46 96h108v4H46z" fill="#6b3f1a"/><path d="M76 82h48v8H76z" fill="#3d4650"/>
      ${at(48, 82, 1, -7, '<path d="M-34-18h50v32h-50z" fill="#fffaf0"/><path d="M-34-18h50v32h-50z" fill="none" stroke="#cdbb92"/><path d="M-29-13h18v13h-18z" fill="#2f6f9f"/><path d="M-29 0l6-7 5 5 4-3 3 5z" fill="#8cc152"/><path d="M-7-12h18M-7-7h18M-7-2h13M-29 5h40M-29 9h32" stroke="#5b4a36" stroke-width="1.8"/>')}
      ${at(170, 108, 1, 0, '<path d="M-14-14h28v26h-28z" fill="#3a3440"/><ellipse cy="-14" rx="14" ry="4.5" fill="#1c1a22"/><path d="M-3-36h6v24h-6z" fill="#c98a4c"/><ellipse cy="-14" rx="8" ry="3" fill="#4a4456"/>')}`,
    roadBuilding: DEV.ART.roadBuilding,
    // a glowing blade on the anvil
    smith: `<path d="M0 0h200v140H0z" fill="#3b2430"/><path d="M0 0h200v60H0z" fill="#2c1a26"/><path d="M118 140V44q0-32 40-32t42 32v96z" fill="#6b5560"/><path d="M130 118V58q0-26 30-26t34 26v60z" fill="#241019"/>
      <path d="M132 118q-6-26 12-38 0 12 8 14-4-24 14-36-2 18 10 26 6 4 4 16 6-2 6-10 10 14 4 28z" fill="#f0742c"/><path d="M142 118q-4-16 8-24 2 8 8 8-2-14 8-22 0 14 8 20 4 6 2 18z" fill="#ffcf5a"/><path d="M118 116h82v10h-82z" fill="#8a7480"/>
      <circle cx="86" cy="70" r="48" fill="#ffb545" opacity=".14"/><path d="M0 124h200v16H0z" fill="#54343c"/>
      <path d="M46 74h72v8q-4 14-24 15v11l16 10v8H56v-8l16-10V97Q46 96 22 78q8-4 24-4z" fill="#8795a3"/><path d="M46 74h72v6H40q-10 0-18-2 8-4 24-4z" fill="#c3ced8"/><path d="M94 97v11l16 10v8H84V97z" fill="#69757f"/>
      ${at(76, 70, 1, 90, '<path d="M-4 10v-46l4-8 4 8v46z" fill="#ffe08a"/><path d="M0-44l4 8v46H0z" fill="#ff9d3c"/><path d="M-9 10H9v4H-9z" fill="#e3b341"/><path d="M-3 14h6v14h-6z" fill="#7a4a22"/>')}
      ${at(66, 42, 1, 34, '<path d="M-4-6h8v-46h-8z" fill="#a9713c"/><path d="M0-6h4v-46H0z" fill="#7a4a22"/><path d="M-19-10h38v22h-38z" fill="#98a6b4"/><path d="M-19 2h38v10h-38z" fill="#69757f"/>')}
      <g stroke="#ffe08a" stroke-width="3" stroke-linecap="round"><path d="M50 60 40 50M46 70l-14-3M92 54l6-12M104 60l13-8M74 50V38"/></g>${star(30, 46, 6, '#ffcf5a')}${star(112, 36, 7, '#ffcf5a')}${star(22, 62, 4, '#ffcf5a')}`,

    // ---- Politics
    // a mitre and crozier before a stained-glass window
    bishop: `<path d="M0 0h200v140H0z" fill="#4a4f66"/><path d="M0 0h200v140H0z" fill="#565c75"/><path d="M44 140V62Q44 14 100 2q56 12 56 60v78z" fill="#2c3044"/>
      <path d="M52 140V64q0-42 48-52v128z" fill="#3f7fb0"/><path d="M100 12q48 10 48 52v76h-48z" fill="#2f6594"/><path d="M52 140V96l48-30v74z" fill="#c4562f"/><path d="M148 140V96l-48-30v74z" fill="#98391a"/><path d="M100 12q-22 5-36 20l36 34 36-34q-14-15-36-20z" fill="#e3b341"/><circle cx="100" cy="60" r="21" fill="#6a4f9c"/><circle cx="100" cy="60" r="14" fill="#f3cf56"/>
      <path d="M100 12v128M52 96l48-30 48 30M64 32l36 34 36-34M52 118h96" stroke="#2c3044" stroke-width="3" fill="none"/>
      <path d="M0 140q0-26 26-30v30zM200 140q0-26-26-30v30z" fill="#3c4158"/>
      <path d="M62 140q2-26 22-30h32q20 4 22 30z" fill="#8a2f45"/><path d="M92 110h16l3 30H89z" fill="#f4ecd8"/><path d="M98 114h4v8h6v4h-6v14h-4v-14h-6v-4h6z" fill="#e3b341"/>
      <path d="M84 98V80h32v18q-4 13-16 13T84 98z" fill="#eebf94"/><path d="M100 80h16v18q-4 13-16 13z" fill="#dba679"/><path d="M84 96q0 20 16 21 16-1 16-21-6 6-16 6t-16-6z" fill="#e9e4da"/><circle cx="93" cy="91" r="1.9" fill="#2c2215"/><circle cx="107" cy="91" r="1.9" fill="#2c2215"/>
      <path d="M80 84q-6-26 20-46 26 20 20 46-20-7-40 0z" fill="#fbf3df"/><path d="M100 38q26 20 20 46-9-3.5-20-3.5z" fill="#dfd2b2"/><path d="M79 78q21-8 42 0v8q-21-8-42 0z" fill="#e3b341"/><path d="M97 44h6v36h-6z" fill="#e3b341"/><path d="M90 56h20v5H90z" fill="#e3b341"/>
      <path d="M154 46h5v94h-5z" fill="#c48d22"/><path d="M156 48q-2-24 16-24 14 0 14 13 0 11-10 11-8 0-8-7" fill="none" stroke="#f3c24a" stroke-width="6" stroke-linecap="round"/>`,
    // the charter, signed and sealed
    constitution: `<path d="M0 0h200v140H0z" fill="#24517c"/>${rays(100, 60, 20, 170, '#2b5e8e')}<path d="M0 116h200v24H0z" fill="#6b4526"/><path d="M0 116h200v5H0z" fill="#8f6038"/>
      <path d="M46 20h108v96H46z" fill="#f7eed8"/><path d="M100 20h54v96h-54z" fill="#efe2c2"/><path d="M40 12h120q8 0 8 7t-8 7H40q-8 0-8-7t8-7z" fill="#e3cf9f"/><path d="M34 21q2 5 6 5h120q8 0 8-7 0-2-1-3-2 4-7 4H40q-4 0-6 1z" fill="#c4a86c"/><path d="M40 110h120q8 0 8 7t-8 7H40q-8 0-8-7t8-7z" fill="#e3cf9f"/><path d="M34 119q2 5 6 5h120q8 0 8-7 0-2-1-3-2 4-7 4H40q-4 0-6 1z" fill="#c4a86c"/>
      <path d="m100 30 3 7 7 .6-5.5 5 1.8 7-6.3-3.9-6.3 3.9 1.8-7-5.5-5 7-.6z" fill="#c48d22"/><path d="M62 40h22M116 40h22" stroke="#c48d22" stroke-width="2.5"/>
      <path d="M58 56h84M58 63h84M58 70h76M58 77h84M58 84h58" stroke="#8a7a5a" stroke-width="2.2"/><path d="M60 100q6-10 9-2t8-3 7 3 12-4" stroke="#24405c" stroke-width="2.2" fill="none"/>
      <path d="m124 98-7 26 9-5 6 8 5-26zM142 98l7 26-9-5-6 8-5-26z" fill="#94262a"/><circle cx="133" cy="95" r="14" fill="#c4302f"/><circle cx="133" cy="95" r="10" fill="none" stroke="#94262a" stroke-width="2"/><path d="m133 87 7 4v8l-7 4-7-4v-8z" fill="#94262a"/>
      ${at(172, 86, 1, 24, '<path d="M-1 30q-1-40 6-66 13 18 7 42-3 14-11 18z" fill="#f4f8fa"/><path d="M5-36q13 18 7 42-3 14-11 18 2-30 4-60z" fill="#c5d5e0"/><path d="M-2 40 4-34" stroke="#7a8a98" stroke-width="1.8"/>')}<path d="M160 116h22l-3-14h-16z" fill="#1f2733"/><path d="M161 102h20v4h-20z" fill="#3d4650"/>`,
    // a knight slipping away by moonlight, his shield left behind
    deserter: `<path d="M0 0h200v140H0z" fill="#22335a"/><path d="M0 0h200v40H0z" fill="#1a2848"/><circle cx="148" cy="36" r="22" fill="#f4ecd0"/><circle cx="141" cy="31" r="4" fill="#ddd2ae"/><circle cx="154" cy="43" r="5" fill="#ddd2ae"/>${star(30, 20, 5)}${star(70, 34, 4)}${star(104, 14, 5)}${star(182, 70, 4)}
      <path d="M0 78 40 56l34 18 36-20 44 22 46-16v80H0z" fill="#2d4470"/><path d="M0 104q70-18 200-6v42H0z" fill="#1c3a3a"/><path d="M80 140q24-16 60-22t60-20v42z" fill="#3b5a50"/>
      <path d="M8 98V62h30v36z" fill="#16213e"/><path d="M4 62h38L23 44z" fill="#16213e"/><path d="M19 74h8v10h-8z" fill="#ffcf6b"/><path d="M23 44V30l14 4-14 5z" fill="#c4302f"/>
      ${at(126, 92, 1.15, 0, '<path d="M-16 30q-4-34 8-42H8q14 10 14 42z" fill="#5a4438"/><path d="M0-12h8q14 10 14 42H4z" fill="#42312a"/><path d="M-9-8q-3-19 9-20 13 1 10 20-9 6-19 0z" fill="#6b5244"/><path d="M0-28q13 1 10 20-5 3-10 3z" fill="#523d33"/><path d="M3-20q7 0 7 9-4 3-8 3z" fill="#1a1420"/><path d="M-6 30h7v8h-9zM8 30h7l3 8H8z" fill="#2c2028"/><path d="M-12-2q-14 4-14 18 0 6 6 6t8-8z" fill="#8a6a42"/>')}
      ${at(54, 118, 1, -28, '<path d="M-18-20h36v18Q18 16 0 24-18 16-18-2z" fill="#f4ecd8"/><path d="M-14-16h28v14Q14 12 0 19-14 12-14-2z" fill="#3f7fb0"/><path d="M0-16h14v14Q14 12 0 19z" fill="#2f6594"/><path d="m0-10 8 5v9L0 9l-8-5v-9z" fill="#ffcf6b"/>')}${sword(86, 126, 0.62, 74)}`,
    // a sealed letter that moves a road
    diplomat: `${sky('#a9d6ea', '#d3ecf2', '#8cc152')}${cloud(40, 22, 0.8)}${cloud(164, 30, 0.9)}<path d="M0 98q90-22 200-4v46H0z" fill="#6da53f"/>
      <path d="M0 128q36-10 66-18l6 13q-34 9-72 17zM200 106q-26-2-50 0l-2 14q26-2 52 1z" fill="#dcb47c"/><path d="m70 109 8-1 4 13-10 3zM142 107l9-1-3 15h-8z" fill="#a97c48"/>
      ${house(22, 96, 1.1)}${house(182, 88, 1, '#f4e6c8', '#3f7fb0')}${pine(50, 96, 0.8)}
      ${at(108, 122, 1, -9, '<path d="M-26-4h52l5-6h-52z" fill="#e8a25c"/><path d="M-26-4h52V8h-52z" fill="#c97a35"/><path d="m26-4 5-6V2l-5 6z" fill="#96551f"/><path d="M-20 0h28M-14 4h32" stroke="#a9622a" stroke-width="1.5"/>')}
      <path d="M84 104q24-20 46 0" stroke="#fff6e0" stroke-width="4" stroke-dasharray="7 6" fill="none"/>
      ${at(100, 52, 1, -6, '<path d="M-48-28h96v60h-96z" fill="#00000026" transform="translate(3 5)"/><path d="M-48-30h96v60h-96z" fill="#fbf3df"/><path d="M-48 30-8-4h16l40 34z" fill="#efe2c2"/><path d="m-48-30 48 38 48-38z" fill="#e6d5ae"/><path d="m-48-30 48 38 48-38" fill="none" stroke="#b79f70" stroke-width="2"/><path d="M-7 4-14 34l9-5 5 9 5-9 9 5L7 4z" fill="#1f4f86"/><circle cy="4" r="14" fill="#c4302f"/><circle cy="4" r="10" fill="none" stroke="#94262a" stroke-width="2"/><path d="m0-3 6 3.5v7L0 11l-6-3.5v-7z" fill="#94262a"/>')}`,
    // a mask and a dagger behind the curtain
    intrigue: `<path d="M0 0h200v140H0z" fill="#2a1f45"/>${rays(100, 62, 16, 150, '#33275a')}<circle cx="100" cy="66" r="44" fill="#4a3a78"/>
      <path d="M0 0h52q14 60-14 140H0z" fill="#8c2440"/><path d="M0 0h16q12 66-6 140H0zM28 0h12q12 64-10 140H18Q38 62 28 0z" fill="#b13a56"/><path d="M200 0h-52q-14 60 14 140h38z" fill="#8c2440"/><path d="M200 0h-16q-12 66 6 140h10zM172 0h-12q-12 64 10 140h12Q162 62 172 0z" fill="#b13a56"/>
      <path d="M0 0h200v10q-16 14-33 0-16 14-33 0-17 14-34 0-17 14-34 0-17 14-33 0-17 14-33 0z" fill="#e3b341"/><path d="M34 84q-12 4-26-2v6q14 6 26 2zM166 84q12 4 26-2v6q-14 6-26 2z" fill="#e3b341"/>
      ${sword(100, 22, 0.98, 180)}
      <path d="M54 52q24-14 46 0 22-14 46 0 2 34-22 38-16 0-24-14-8 14-24 14-24-4-22-38z" fill="#f4ecd8"/><path d="M100 52q22-14 46 0 2 34-22 38-16 0-24-14z" fill="#d9ccb0"/><path d="M64 62q14-7 26 4-6 12-16 11-9-3-10-15zM136 62q-14-7-26 4 6 12 16 11 9-3 10-15z" fill="#1a1420"/>
      <path d="M58 54q20-10 40 1M142 54q-20-10-40 1" stroke="#c48d22" stroke-width="2.5" fill="none"/><path d="m100 58 4 5-4 5-4-5z" fill="#c4302f"/><path d="M54 52Q44 34 50 22q6 10 12 12-2-12 6-20 2 16 8 32-12 0-22 6z" fill="#3f7fb0"/><path d="M54 52Q46 38 50 22q4 14 12 24z" fill="#5a9acb"/><path d="M146 60q14 8 12 30" stroke="#c4302f" stroke-width="3" fill="none"/>`,
    // a keg with its fuse lit, under the storehouse
    saboteur: `<path d="M0 0h200v140H0z" fill="#33283a"/><path d="M0 0h200v22H0z" fill="#241b2a"/><path d="M0 22h200v5H0z" fill="#5b3f30"/><path d="M20 22h12v100H20zM168 22h12v100h-12z" fill="#5b3f30"/><path d="m32 50 24-23h-9L32 41zM168 50l-24-23h9l15 14z" fill="#5b3f30"/>
      <circle cx="134" cy="34" r="46" fill="#ffb545" opacity=".13"/><circle cx="134" cy="34" r="26" fill="#ffb545" opacity=".2"/><path d="M0 114h200v26H0z" fill="#4a3630"/><path d="M0 114h200v4H0z" fill="#66493c"/>
      ${sack(40, 118, 1.05)}${sack(166, 120, 1)}
      <path d="M72 60q28-10 56 0 9 30 0 62-28 9-56 0-9-32 0-62z" fill="#96602e"/><path d="M100 55q14 0 28 5 9 30 0 62-14 4.5-28 4.5z" fill="#744620"/><path d="M84 57q-6 34 0 68M116 57q6 34 0 68M100 55v71" stroke="#5b3415" stroke-width="2" fill="none"/><path d="M69 72q31 9 62 0v7q-31 9-62 0zM69 104q31 9 62 0v7q-31 9-62 0z" fill="#69757f"/><ellipse cx="100" cy="60" rx="28" ry="6" fill="#b87a40"/><circle cx="100" cy="60" r="3.5" fill="#1c1a22"/>
      <path d="M100 91m-13 0a13 12 0 1 1 26 0q0 5-4 7v5H91v-5q-4-2-4-7z" fill="#f4ecd8"/><path d="M95 92a4 4 0 1 1 0-.1zM111 92a4 4 0 1 1 0-.1zM100 95l2.5 5h-5z" fill="#2c2215"/>
      <path d="M100 60q0-20 14-20t20-6" stroke="#d9c49b" stroke-width="3.5" fill="none"/><path d="m134 16 4 11 11-5-5 11 11 4-11 4 5 11-11-5-4 11-4-11-11 5 5-11-11-4 11-4-5-11 11 5z" fill="#ff9d3c"/><path d="m134 24 2.5 7 7-3-3 7 7 2.5-7 2.5 3 7-7-3-2.5 7-2.5-7-7 3 3-7-7-2.5 7-2.5-3-7 7 3z" fill="#ffe7a3"/>
      <g fill="#ffcf5a"><circle cx="158" cy="14" r="2.5"/><circle cx="114" cy="16" r="2"/><circle cx="166" cy="40" r="2"/><circle cx="150" cy="62" r="2.5"/></g>`,
    // an eye at the keyhole
    spy: `<path d="M0 0h200v140H0z" fill="#5b3a24"/><path d="M0 0h46v140H0zM50 0h48v140H50zM102 0h48v140h-48zM154 0h46v140h-46z" fill="#7a5030"/><path d="M8 0h3v140H8zM30 0h2v140h-2zM64 0h2v140h-2zM166 0h3v140h-3zM186 0h2v140h-2z" fill="#694427"/><path d="M0 10h200v14H0zM0 116h200v14H0z" fill="#4b5663"/><path d="M0 10h200v4H0zM0 116h200v4H0z" fill="#69757f"/><g fill="#9aa5b0"><circle cx="16" cy="17" r="3.5"/><circle cx="48" cy="17" r="3.5"/><circle cx="152" cy="17" r="3.5"/><circle cx="184" cy="17" r="3.5"/><circle cx="16" cy="123" r="3.5"/><circle cx="48" cy="123" r="3.5"/><circle cx="152" cy="123" r="3.5"/><circle cx="184" cy="123" r="3.5"/></g>
      <path d="M100 4 148 28v70l-48 38-48-38V28z" fill="#c48d22"/><path d="M100 4 148 28v70l-48 38z" fill="#a8741a"/><path d="m100 12 41 20.5V94l-41 33-41-33V32.5z" fill="#e3b341"/><path d="m100 12 41 20.5V94l-41 33z" fill="#cf9b30"/>
      <path d="M68 58a32 32 0 1 1 50 26l10 32H72l10-32a32 32 0 0 1-14-26z" fill="#1a1420"/><path d="M74 60q26-26 52 0-26 24-52 0z" fill="#fbf6ea"/><circle cx="102" cy="59" r="12" fill="#3f8a45"/><circle cx="102" cy="59" r="6" fill="#14100f"/><circle cx="106" cy="55" r="3" fill="#fff"/><path d="M72 60q28-30 56 0" stroke="#c98f68" stroke-width="5" fill="none"/><path d="M76 42q24-14 46-2" stroke="#4a2c1a" stroke-width="5" fill="none" stroke-linecap="round"/>
      <g fill="#8c6212"><circle cx="100" cy="21" r="3"/><circle cx="66" cy="40" r="3"/><circle cx="134" cy="40" r="3"/><circle cx="66" cy="90" r="3"/><circle cx="134" cy="90" r="3"/></g>`,
    // the call to arms: a banner and the knights under it
    warlord: `<path d="M0 0h200v140H0z" fill="#f0a24a"/><path d="M0 0h200v34H0z" fill="#d9663c"/>${rays(100, 84, 18, 170, '#f6bb68')}<circle cx="100" cy="84" r="40" fill="#ffe08a"/><path d="M0 104q50-18 100-8t100-8v52H0z" fill="#8a4a3a"/>
      <path d="M97 2h6v138h-6z" fill="#6b4423"/><circle cx="100" cy="4" r="6" fill="#ffcf6b"/><path d="M103 12q24-8 44 2t40-2l-12 20 12 22q-20 10-40 0t-44 2z" fill="#1f4f86"/><path d="M103 34q24-8 44 2t33-1l7 19q-20 10-40 0t-44 2z" fill="#173c68"/><path d="m138 18 13 8v15l-13 7-13-7V26z" fill="#ffcf6b"/><path d="m138 24 8 5v9l-8 4-8-4v-9z" fill="#1f4f86"/>
      <g stroke="#6b4423" stroke-width="3"><path d="M18 140V50M60 140V58M178 140V62"/></g><path d="m18 36 5 15h-10zM60 44l5 15H55zM178 48l5 15h-10z" fill="#d5dee6"/>
      ${man(36, 100, 1.1, '#c4302f', '#94262a')}${man(164, 102, 1.1, '#c4302f', '#94262a')}${man(100, 104, 1.45, '#3f7fb0', '#2f6594')}
      ${sword(136, 122, 0.8, 16)}`,
    // two rings under an arch of flowers
    wedding: `<path d="M0 0h200v140H0z" fill="#f6c9cf"/>${rays(100, 78, 18, 165, '#fadbde')}<path d="M0 118q100-16 200 0v22H0z" fill="#a9c76a"/>
      <path d="M22 140V70q0-62 78-62t78 62v70h-14V72q0-50-64-50T36 72v68z" fill="#fffaf0"/><path d="M100 8q78 0 78 62v70h-14V72q0-50-64-50z" fill="#eadfd0"/>
      ${[[24, 112], [28, 82], [30, 52], [48, 28], [74, 15], [100, 12], [126, 15], [152, 28], [170, 52], [172, 82], [176, 112]].map(([x, y], i) => `<g fill="#6da53f"><ellipse cx="${x - 8}" cy="${y + 4}" rx="7" ry="3.5"/><ellipse cx="${x + 8}" cy="${y - 4}" rx="7" ry="3.5"/></g><circle cx="${x}" cy="${y}" r="8" fill="${['#d9506a', '#fff', '#f3a83c'][i % 3]}"/><circle cx="${x}" cy="${y}" r="3.5" fill="${['#a8324a', '#f3cf56', '#c4562f'][i % 3]}"/>`).join('')}
      <path d="M100 58q-12-20-26-8-10 12 26 32 36-20 26-32-14-12-26 8z" fill="#d9506a" transform="translate(0 -14)"/><path d="M100 44q12-20 26-8 10 12-26 32z" fill="#b8405a"/>
      <circle cx="82" cy="98" r="23" fill="none" stroke="#a8741a" stroke-width="9"/><circle cx="82" cy="97" r="23" fill="none" stroke="#f3c24a" stroke-width="6.5"/><circle cx="118" cy="98" r="23" fill="none" stroke="#a8741a" stroke-width="9"/><circle cx="118" cy="97" r="23" fill="none" stroke="#ffdf80" stroke-width="6.5"/><path d="M95.5 78.5a23 23 0 0 1 8 11" fill="none" stroke="#f3c24a" stroke-width="6.5"/><path d="m82 62 9 8-9 9-9-9z" fill="#a9e2f2"/><path d="m82 62 9 8-9 9z" fill="#6fbcd6"/>${star(52, 78, 6, '#fff')}${star(150, 74, 7, '#fff')}${star(140, 118, 5, '#fff')}`,

    // ---- Trade
    // crates on the quay, a ship at the end of it
    commercialHarbor: `${sky('#f6c877', '#fbe0a6')}<circle cx="42" cy="44" r="20" fill="#fff1c4"/><path d="M0 74h200v66H0z" fill="#2f7fa3"/><path d="M0 74h200v10H0z" fill="#5fa9c4"/><g stroke="#8fd0e2" stroke-width="2.5" stroke-linecap="round"><path d="M12 92h22M46 104h18M8 116h16M28 84h14"/></g>
      <path d="M150 74 162 50l14 10 24-16v30z" fill="#7f9a72"/>${boat(66, 82, 0.95, '#f4ecd8', '#7a4a24', '#c4562f')}
      <path d="M96 100h104v14H96z" fill="#b98350"/><path d="M96 109h104v6H96z" fill="#7d5228"/><path d="M116 100v9M136 100v9M156 100v9M176 100v9" stroke="#7d5228" stroke-width="2"/><path d="M104 115h9v25h-9zM140 115h9v25h-9zM178 115h9v25h-9z" fill="#5b3718"/>
      <path d="M150 66h38v34h-38z" fill="#c98a4c"/><path d="M150 66h38v6h-38zM150 94h38v6h-38zM150 66h6v34h-6zM182 66h6v34h-6z" fill="#96602e"/><path d="m156 94 26-22" stroke="#96602e" stroke-width="5"/>${bolt(130, 91, 0.72)}${bolt(130, 78, 0.62, '#3f7fb0', '#2f6594', '#6ba6cf')}${stack(168, 62, 3, 12)}
      <path d="M194 44h4v56h-4z" fill="#5b3718"/><path d="M184 48h12v13h-12z" fill="#ffcf6b"/>`,
    // the great scales, weighing goods for gold
    masterMerchant: `<path d="M0 0h200v140H0z" fill="#7a3f22"/>${rays(100, 40, 18, 170, '#874a2a')}<path d="M0 0h200v16H0z" fill="#5b2c16"/><path d="M0 16q12 12 25 0 12 12 25 0 12 12 25 0 12 12 25 0 12 12 25 0 12 12 25 0 12 12 25 0 12 12 25 0V8H0z" fill="#c4562f"/>
      <path d="M0 118h200v22H0z" fill="#4f2f1a"/><path d="M0 118h200v5H0z" fill="#8f6038"/>
      <path d="M96 34h8v78h-8z" fill="#e3b341"/><path d="M100 34h4v78h-4z" fill="#b98420"/><path d="M72 118q4-12 28-12t28 12z" fill="#e3b341"/><path d="M100 106q24 0 28 12h-28z" fill="#b98420"/><circle cx="100" cy="30" r="9" fill="#ffdf80"/>
      <path d="m38 52 62-16 62-10 1 6-62 11-61 15z" fill="#f3c24a"/><circle cx="100" cy="39" r="5" fill="#a8741a"/>
      <path d="M40 54 20 92M40 54l20 38M162 30l-20 36M162 30l20 36" stroke="#f0d9a0" stroke-width="2"/>
      ${stack(34, 88, 5, 11)}${stack(52, 88, 3, 9)}<path d="M12 90h56q-6 16-28 16T12 90z" fill="#e3b341"/><path d="M40 90h28q-6 16-28 16z" fill="#b98420"/>
      ${bolt(160, 58, 0.62)}${ream(164, 44, 0.55)}<path d="M134 65h56q-6 16-28 16t-28-16z" fill="#e3b341"/><path d="M162 65h28q-6 16-28 16z" fill="#b98420"/>
      ${sack(150, 126, 0.95)}${coin(176, 124, 9)}${coin(24, 126, 8)}`,
    // a striped stall in the square
    merchant: `${sky('#8fcbe3', '#c6e6ee')}${cloud(30, 20, 0.8)}<path d="M0 60h34V38l14-12 14 12v22h16V46h28v14h30V34l16-14 16 14v26h32v50H0z" fill="#d9b98a"/><path d="M26 38h44L48 18zM128 34h48l-24-22z" fill="#c4472f"/><path d="M74 46h36v-8H74z" fill="#8c5a2c"/><g fill="#6b4b30"><path d="M44 44h8v10h-8zM148 40h8v11h-8zM86 52h8v8h-8z"/></g>
      <path d="M0 104h200v36H0z" fill="#c9a878"/><path d="M0 118h200M20 104l-10 14M70 104l-4 14M130 104l4 14M180 104l10 14M40 118l-8 22M100 118v22M160 118l8 22" stroke="#ad8a5a" stroke-width="2"/>
      <path d="M42 56h6v76h-6zM152 56h6v76h-6z" fill="#7a4a22"/><circle cx="100" cy="74" r="10" fill="#eebf94"/><path d="M84 100q0-17 16-17t16 17z" fill="#1f4f86"/><path d="M88 71q-2-14 12-14t12 14q-12-6-24 0z" fill="#8c2440"/><path d="M108 58q10-6 12-14-12 2-14 12z" fill="#ffcf6b"/><path d="M94 79q6 5 12 0" stroke="#8c5a3a" stroke-width="2" fill="none"/>
      <path d="M36 98h128v34H36z" fill="#a9713c"/><path d="M36 98h128v6H36z" fill="#d19a5c"/><path d="M62 104v28M88 104v28M112 104v28M138 104v28" stroke="#7a4a22" stroke-width="2"/>
      ${bolt(62, 91, 0.6)}<g fill="#e07a28"><circle cx="128" cy="93" r="6"/><circle cx="139" cy="93" r="6"/><circle cx="133" cy="85" r="6"/></g>${stack(150, 95, 2, 7)}
      <path d="M36 34h128l10 24H26z" fill="#fff6e0"/>${[0, 1, 2, 3].map((i) => `<path d="M${36 + i * 36.5} 34h18.3l${(i * 1 - 1.2) * 1.6} 24H${26 + i * 42}z" fill="#c4302f"/>`).join('')}<path d="${Array.from({ length: 7 }, (_, i) => `M${26 + i * 21.14} 58a10.57 9 0 0 0 21.14 0z`).filter((_, i) => i % 2 === 0).join('')}" fill="#c4302f"/><path d="${Array.from({ length: 7 }, (_, i) => `M${26 + i * 21.14} 58a10.57 9 0 0 0 21.14 0z`).filter((_, i) => i % 2).join('')}" fill="#fff6e0"/>`,
    // three merchantmen before the wind
    merchantFleet: `${sky('#7fc4e0', '#b9e2ec')}${cloud(36, 24, 1)}${cloud(150, 16, 0.8)}<circle cx="104" cy="28" r="13" fill="#fff1c4"/><path d="M0 72h200v68H0z" fill="#2f86ad"/><path d="M0 72h200v7H0z" fill="#69b4cf"/>
      ${boat(38, 80, 0.62, '#f3cf56')}${boat(160, 82, 0.68, '#e8854a')}<path d="M0 98q12-7 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0v42H0z" fill="#25749a"/>${boat(98, 112, 1.22, '#fff6e0', '#7a4a24', '#c4302f')}<path d="M0 126q12-7 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0v14H0z" fill="#1c5f82"/><g stroke="#a9dcee" stroke-width="2.5" stroke-linecap="round"><path d="M14 108h18M166 112h20M150 100h10"/></g><path d="M176 48q5-6 9 0 4-6 9 0M14 52q4-5 8 0 4-5 8 0" stroke="#fff" stroke-width="2.5" fill="none"/>`,
    // one of everything the land gives, under a crown
    resourceMonopoly: `<path d="M0 0h200v140H0z" fill="#8a5a14"/>${rays(100, 44, 18, 170, '#9c6a1e')}<circle cx="100" cy="44" r="34" fill="#c48d22"/>${crown(100, 56, 1)}<path d="M0 112h200v28H0z" fill="#5b3a1a"/><path d="M0 112h200v5H0z" fill="#7d5428"/>
      ${wheat(40, 104, -14, 1.15)}${wheat(50, 104, 0, 1.25)}${wheat(60, 104, 12, 1.15)}<path d="M36 88h28v7H36z" fill="#8c5a2c"/><path d="M42 95h16l6 22H36z" fill="#d9a93a"/>
      <path d="M136 118v-14l12-20 16-6 18 14 6 26z" fill="#8895a3"/><path d="m164 78 18 14 6 26h-22z" fill="#69757f"/><path d="m154 96 7-3 3 7-6 4z" fill="#ffd66b"/>
      <g fill="#fdf8ec"><circle cx="88" cy="98" r="11"/><circle cx="102" cy="92" r="12"/><circle cx="116" cy="98" r="11"/><circle cx="102" cy="106" r="13"/></g>
      ${[0, 1, 2].map((i) => `<path d="M${22 + i * 28} 124h26v13h-26z" fill="#c4562f"/><path d="M${22 + i * 28} 124h26v3h-26z" fill="#e27a4c"/>`).join('')}
      ${[0, 1, 2].map((i) => `<g><path d="M${112 + (i % 2) * 6} ${128 - i * 0}h0z"/></g>`).join('')}<path d="M112 122h62v15h-62z" fill="#7a4d25"/><path d="M120 126h44M126 132h42" stroke="#5b3718" stroke-width="2"/><circle cx="113" cy="129.5" r="8.5" fill="#e8bf85"/><circle cx="113" cy="129.5" r="5" fill="none" stroke="#b98348" stroke-width="1.5"/><circle cx="113" cy="129.5" r="1.8" fill="#b98348"/>`,
    // cloth, coin and paper, under a crown
    tradeMonopoly: `<path d="M0 0h200v140H0z" fill="#6a2a4a"/>${rays(100, 44, 18, 170, '#7a3558')}<circle cx="100" cy="44" r="34" fill="#9c4a72"/>${crown(100, 56, 1)}<path d="M0 112h200v28H0z" fill="#4a1c33"/><path d="M0 112h200v5H0z" fill="#7a3a58"/>
      ${bolt(44, 124, 1, '#3f7fb0', '#2f6594', '#6ba6cf')}${bolt(46, 105, 0.95)}${bolt(44, 88, 0.85, '#e0a93c', '#b98420', '#f3cf56')}
      ${ream(158, 122, 1.15)}${ream(158, 106, 1.1)}${ream(158, 91, 1.05)}
      ${stack(86, 126, 5, 13)}${stack(114, 126, 7, 13)}${stack(100, 133, 3, 13)}${coin(82, 88, 10)}${star(126, 74, 6)}${star(76, 66, 5)}`,
  };

  // ---- the words: formal, explicit instructions ------------------------------------------------
  const CARDS = {
    alchemist: { name: 'Alchemist', short: 'Choose the result of both dice.', full: ['Play this card before rolling the dice. Choose the result of both number dice.', 'The event die is rolled as normal.'] },
    crane: { name: 'Crane', short: 'Improve a city for 1 commodity less.', full: ['Your next city improvement this turn costs 1 commodity less.'] },
    engineer: { name: 'Engineer', short: 'Build 1 city wall at no cost.', full: ['Build 1 city wall at no cost.', 'A city may have only 1 wall. Each wall raises your hand limit by 2 cards.'] },
    inventor: { name: 'Inventor', short: 'Swap 2 number tokens.', full: ['Swap any 2 number tokens on the board.', 'The numbers 2, 6, 8 and 12 may not be moved.'] },
    irrigation: { name: 'Irrigation', short: 'Take 2 grain for each of your fields.', full: ['Take 2 grain from the bank for each fields tile adjacent to one of your settlements or cities.'] },
    medicine: { name: 'Medicine', short: 'Build a city for 2 ore and 1 grain.', full: ['Upgrade 1 of your settlements to a city for 2 ore and 1 grain.'] },
    mining: { name: 'Mining', short: 'Take 2 ore for each of your mountains.', full: ['Take 2 ore from the bank for each mountains tile adjacent to one of your settlements or cities.'] },
    printer: { name: 'Printer', short: 'Worth 1 victory point.', full: ['This card is worth 1 victory point.', 'It is revealed when drawn and cannot be stolen.'] },
    roadBuilding: { name: 'Road building', short: (o) => `Place 2 roads${o.seafarers ? ' or ships' : ''} at no cost.`, full: (o) => [`Place 2 roads${o.seafarers ? ' or ships, in any combination,' : ''} at no cost.`, 'All standard placement rules apply.'] },
    smith: { name: 'Smith', short: 'Strengthen up to 2 knights at no cost.', full: ['Strengthen up to 2 of your knights by 1 level each at no cost.', 'A strong knight may become mighty only if you have built the Fortress.'] },
    bishop: { name: 'Bishop', short: 'Move the robber. Steal from every player there.', full: (o) => [`Move the robber${o.seafarers ? ' or the pirate' : ''} to a different tile.`, 'Then steal 1 random card from every player adjacent to that tile.'] },
    constitution: { name: 'Constitution', short: 'Worth 1 victory point.', full: ['This card is worth 1 victory point.', 'It is revealed when drawn and cannot be stolen.'] },
    deserter: { name: 'Deserter', short: 'An opponent loses a knight. You gain one.', full: ['Select a player. That player’s weakest knight is removed from the board.', 'Then place 1 of your own knights of the same level at no cost, if you have one available.'] },
    diplomat: { name: 'Diplomat', short: 'Remove 1 open road.', full: ['Remove any 1 road that has an open end.', 'If the road is your own, you may place it elsewhere at no cost.'] },
    intrigue: { name: 'Intrigue', short: 'Displace a knight beside your road.', full: ['Displace 1 opposing knight that stands on a corner connected to your roads.', 'Its owner must move it to another corner. If none is available, the knight is removed.'] },
    saboteur: { name: 'Saboteur', short: 'The leaders discard half their cards.', full: ['Every other player with at least as many victory points as you must discard half of their cards, rounded down.'] },
    spy: { name: 'Spy', short: 'Take 1 progress card from a player.', full: ['Select a player and examine their progress cards. Take 1 of them into your hand.'] },
    warlord: { name: 'Warlord', short: 'Activate all of your knights at no cost.', full: ['Activate all of your knights at no cost.'] },
    wedding: { name: 'Wedding', short: 'Players ahead of you give you 2 cards.', full: ['Every player with more victory points than you must give you 2 cards of their choice.'] },
    commercialHarbor: { name: 'Commercial Harbor', short: 'Exchange resources for commodities.', full: ['Offer 1 resource card to each other player who holds a commodity.', 'Each player must give you 1 commodity of their choice in return.'] },
    masterMerchant: { name: 'Master Merchant', short: 'Take 2 cards from a player ahead of you.', full: ['Select a player with more victory points than you. Examine their hand and take 2 cards of your choice.'] },
    merchant: { name: 'Merchant', short: 'Place the merchant. Trade 2:1 there.', full: ['Place the merchant on a tile adjacent to one of your settlements or cities. You may trade that tile’s resource with the bank 2:1.', 'The merchant is worth 1 victory point while it is yours.'] },
    merchantFleet: { name: 'Merchant Fleet', short: 'Trade 1 type of card 2:1 this turn.', full: ['Select 1 resource or commodity. You may trade it with the bank 2:1 for the rest of this turn.'] },
    resourceMonopoly: { name: 'Resource Monopoly', short: 'Name 1 resource. Collect 2 from every player.', full: ['Name 1 resource.', 'Every other player must give you 2 cards of that type, or 1 if that is all they hold.'] },
    tradeMonopoly: { name: 'Trade Monopoly', short: 'Name 1 commodity. Collect 1 from every player.', full: ['Name 1 commodity.', 'Every other player must give you 1 card of that type, if they hold one.'] },
  };
  const say = (t, o) => [].concat(typeof t === 'function' ? t(o) : t);

  // o: { full, n: how many, seafarers }
  function html(card, o = {}) {
    const c = CARDS[card];
    return face(`dc-prog dc-${CITIES.TRACK_OF[card]}${c.name.length > 14 ? ' dc-long' : ''}`, card, ART[card], c.name, say(o.full ? c.full : c.short, o), o);
  }
  // the back of a track's deck: its color and its mark
  const MARK = {
    trade: coin(50, 71, 20),
    politics: '<path d="M30 52h40v20q0 20-20 29-20-9-20-29z" fill="#e3b341"/><path d="M34 56h32v16q0 17-16 24-16-7-16-24z" fill="#1f4f86"/><path d="m50 62 8 5v10l-8 5-8-5V67z" fill="#ffcf6b"/>',
    science: gear(50, 71, 22, 8, '#e3b341', '#2f6b34'),
  };
  const TONE = { trade: ['#a87410', '#bd8a26'], politics: ['#1f4f86', '#2b619e'], science: ['#2f6b34', '#3c7f42'] };
  const back = (track) => `<svg class="dc-back" viewBox="0 0 100 142" aria-hidden="true"><rect width="100" height="142" rx="7.5" fill="#f4ecd8"/><rect x="4.5" y="4.5" width="91" height="133" rx="4.5" fill="${TONE[track][0]}"/><svg x="4.5" y="4.5" width="91" height="133" viewBox="4.5 4.5 91 133"><g stroke="${TONE[track][1]}" stroke-width="1.2">${Array.from({ length: 12 }, (_, i) => `<path d="M0 ${i * 20 - 60}l100 57.7M100 ${i * 20 - 60}l-100 57.7"/>`).join('')}</g></svg><rect x="8" y="8" width="84" height="126" rx="3" fill="none" stroke="#e3b341" stroke-width="1.2"/><circle cx="50" cy="71" r="33" fill="${TONE[track][0]}" stroke="#e3b341" stroke-width="2"/>${MARK[track]}</svg>`;

  // a hand as stacks of the same card, deck by deck
  const ORDER = CITIES.TRACK_IDS.flatMap((t) => Object.keys(CITIES.PROGRESS[t]));
  const stacks = (cards) => ORDER.map((card) => ({ card, n: cards.filter((c) => c === card).length })).filter((s) => s.n);

  const api = { CARDS, ART, ORDER, TONE, html, back, stacks, shapes: { coin, bolt, ream, crown } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PROGRESSCARDS = api;
})(typeof window !== 'undefined' ? window : globalThis);
