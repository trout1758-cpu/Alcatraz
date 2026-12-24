// Settlers — what Explorers adds to the phone: the Voyage screen, with your caravels, what
// they carry and what they can do now (view.explorers). pad.js decides when it shows.
(function (root) {
  'use strict';
  const { WIND, HOLD, SPEED, size, WORTH } = root.EXPLORERS;
  const WHAT = { settler: 'Settler', crew: 'Crew', haul: 'Fish', spice: 'Spice' };
  const BITS = { haul: '🐟', spice: '🌶️' };
  // what a placement on the board is called
  const PLACE = { sail: 'Sail a caravel', found: 'Land your settler', ashore: 'Send a crew ashore', settler: 'Put a settler aboard', crew: 'Put a crew aboard', port: 'Upgrade to a port' };

  // io: { nav, art, chips }
  function create(io) {
    // the caravels: a picture each, their two places, and how far they can still sail
    function ship(c) {
      const free = HOLD - c.cargo.reduce((n, x) => n + size(x), 0);
      const hold = c.cargo.map((x) => `<span class="hold hold-${size(x)}" aria-label="${WHAT[x]}">${BITS[x] ? `<i>${BITS[x]}</i>` : io.art(x)}</span>`).join('') + '<span class="hold empty" aria-label="Empty"></span>'.repeat(free);
      return `<li class="ship-row">${io.art('caravel')}<span class="holds">${hold}</span><span class="left"><b>${c.left}</b><small>tile${c.left === 1 ? '' : 's'} left</small></span></li>`;
    }
    function screen(v) {
      const x = v.explorers, tile = (id, art, label, cost, a, b) => `<button class="tile piece${x.why[id] ? ' off' : ''}" data-sea="${id}"${x.why[id] ? ' aria-disabled="true"' : ''}>${io.art(art)}<b>${label}</b><span class="cost">${io.chips(cost, v.hand)}</span><span class="facts"><span>${a}</span><span>${b}</span></span></button>`;
      const got = [['🐟', x.catches, 'fish home', x.catches * WORTH.haul], ['🌶️', x.spices, 'spice home', x.spices * WORTH.spice], ['☠️', null, 'Pirate lairs', x.raids]];
      return `${io.nav('Voyage')}${x.ships.length ? `<ul class="ships">${x.ships.map(ship).join('')}</ul>` : '<p class="wait-line">You have no caravels. Build one beside a port.</p>'}` +
        `<div class="grid">${tile('sail', 'sail', 'Sail', null, `${x.speed} tiles a turn`, '')}${tile('wind', 'wind', 'Full sail', { wool: 1 }, `+${WIND} tiles each`, 'This turn')}` +
        `${tile('found', 'settler', 'Settle', null, '1 point', '')}${tile('ashore', 'crew', 'Go ashore', null, 'Lair, village or pirate', '')}</div>` +
        `<ul class="gains">${got.map(([icon, n, label, pts]) => `<li><span>${icon}</span><b>${n === null ? '' : `${n} `}${label}</b><small>${pts} point${pts === 1 ? '' : 's'}</small></li>`).join('')}` +
        `<li><span>🤝</span><b>${x.friends} spice village${x.friends === 1 ? '' : 's'} befriended</b><small>+${x.speed - SPEED - (x.wind ? WIND : 0)} speed</small></li></ul>`;
    }
    return { screen, PLACE };
  }
  root.VOYAGEPAD = { create };
})(window);
