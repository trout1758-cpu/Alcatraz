// Settlers — the painted pictures on the cards (cards/*.jpg, photographed from little 3D
// scenes by tools/settlers/cards). They show when Settings > Graphics quality is High; on Low,
// and until a picture has arrived, a card shows its flat drawing instead (devcards.js,
// progresscards.js). The tablet and the phones both use this.
(function (root) {
  'use strict';
  // the resource and commodity cards; every other picture is named after its card
  const GOODS = ['wood', 'brick', 'wool', 'grain', 'ore', 'paper', 'cloth', 'coin'];
  const have = {};           // name -> an address inside this page
  const asked = new Set();
  let fine = true, changed = () => {};

  // the picture for a card, or null to draw the flat one
  const url = (name) => (fine && have[name]) || null;

  // the resource cards on a page are styled by its CSS (css/cardart.css), all or none of them
  function dress() {
    if (!root.document) return;
    const on = fine && GOODS.every((g) => have[g]);
    if (on) for (const g of GOODS) document.documentElement.style.setProperty(`--pic-${g}`, `url("${have[g]}")`);
    document.body.classList.toggle('card-pics', on);
  }
  // Each picture is fetched once and kept in the page, so it still shows while the tablet is
  // away; one that fails is asked for again until it comes.
  function get(base, name, wait) {
    fetch(`${base}${name}.jpg`).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => {
      have[name] = URL.createObjectURL(b);
      dress();
      if (fine) changed(name);
    }).catch(() => setTimeout(() => get(base, name, Math.min(wait * 1.5, 8000)), wait));
  }
  // base: where the pictures are, from this page
  function load(base, names) {
    if (!fine) return; // Low never shows them, so it doesn't fetch them either
    for (const n of names) if (!asked.has(n)) { asked.add(n); get(base, n, 1000); }
  }
  // Graphics quality: true for High. Says whether that was a change
  function setFine(on) {
    if (on === fine) return false;
    fine = on;
    dress();
    return true;
  }

  const api = { GOODS, url, load, setFine, onChange(fn) { changed = fn; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CARDART = api;
})(typeof window !== 'undefined' ? window : globalThis);
