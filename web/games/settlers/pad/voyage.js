// Settlers — what Explorers adds to the phone: the Voyage screen, with your caravels, what
// they carry and what they can do now (view.explorers). pad.js decides when it shows.
(function (root) {
  'use strict';
  const { WIND, HOLD, SPEED, size, WORTH, LEADS, LEAD } = root.EXPLORERS;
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
    const points = (n) => `${n} point${n === 1 ? '' : 's'}`;
    // the point for leading a mission: held, or what it takes
    function mission(x, m) {
      const { min, title, of } = LEADS[m], have = { catches: x.catches, spices: x.spices, raidPoints: x.raids }[of];
      const need = m === 'lairs' ? `${min} points` : min;
      return `<em class="${x.leads.includes(m) ? 'mine' : ''}">${x.leads.includes(m) ? `You are the ${title}: +${points(LEAD)}` : x.led.includes(m) ? `Someone else is the ${title}. Get more to take over` : have >= min ? `Get ahead to be the ${title}` : `First to ${need} is the ${title}: +${points(LEAD)}`}</em>`;
    }
    function screen(v) {
      const x = v.explorers, tile = (id, art, label, cost, a, b) => `<button class="tile piece${x.why[id] ? ' off' : ''}" data-sea="${id}"${x.why[id] ? ' aria-disabled="true"' : ''}>${io.art(art)}<b>${label}</b><span class="cost">${io.chips(cost, v.hand)}</span><span class="facts"><span>${a}</span><span>${b}</span></span></button>`;
      const got = [['fish', '🐟', x.catches, 'fish home', x.catches * WORTH.haul], ['spice', '🌶️', x.spices, 'spice home', x.spices * WORTH.spice], ['lairs', '☠️', null, 'Pirate lairs', x.raids]];
      return `${io.nav('Voyage')}${x.ships.length ? `<ul class="ships">${x.ships.map(ship).join('')}</ul>` : '<p class="wait-line">You have no caravels. Build one beside a port.</p>'}` +
        `<div class="grid">${tile('sail', 'sail', 'Sail', null, `${x.speed} tiles a turn`, '')}${tile('wind', 'wind', 'Full sail', { wool: 1 }, `+${WIND} tiles each`, 'This turn')}` +
        `${tile('found', 'settler', 'Settle', null, '1 point', '')}${tile('ashore', 'crew', 'Go ashore', null, 'Lair, village or pirate', '')}</div>` +
        `<ul class="gains">${got.map(([m, icon, n, label, pts]) => `<li><span>${icon}</span><b>${n === null ? '' : `${n} `}${label}${mission(x, m)}</b><small>${points(pts + (x.leads.includes(m) ? LEAD : 0))}</small></li>`).join('')}` +
        `<li><span>🤝</span><b>${x.friends} spice village${x.friends === 1 ? '' : 's'} befriended</b><small>+${x.speed - SPEED - (x.wind ? WIND : 0)} speed</small></li></ul>`;
    }
    return { screen, PLACE };
  }
  root.VOYAGEPAD = { create };
})(window);
