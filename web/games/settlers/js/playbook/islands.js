// Settlers — the playbook's pages and tutorial steps for the bigger island and Seafarers
// (see js/playbook.js).
(function (root) {
  'use strict';
  const PLAYBOOK = root.PLAYBOOK || require('../playbook.js');
  const RULES = root.RULES || require('../rules.js');
  const { COST, SEA } = RULES;

  PLAYBOOK.add({
    id: 'fiveSix',
    name: 'Expansion (bigger island)',
    chapters: [{ id: 'fiveSix', title: 'Expansion: bigger island', pages: [
      { id: 'big-island', title: 'What changes', html: (c) => `
        <p>For 2 to 6 players. Everything in the base game stays the same, on a bigger scale:</p>
        <ul><li>The island has 30 tiles, 2 deserts and 11 harbors.</li><li>The bank holds 24 cards of each resource.</li>
        ${c.ex.explorers || c.ex.cities ? '' : '<li>There are 34 development cards, 9 more than usual.</li>'}<li>Between turns, other players may build. See the next page.</li></ul>` },
      { id: 'window', title: 'Building between turns', html: (c) => `
        <p>When a turn ends, a short building time opens for <b>everyone else</b> who can pay for something. It lasts about 10 seconds, and all of them build at the same time.</p>
        <ul><li>You may build <b>settlements${c.ex.cities ? ', cities and city upgrades' : c.ex.explorers ? '' : ', cities and development cards'}</b>.</li>
        <li>Roads${c.ex.seafarers ? ', ships' : ''}${c.ex.rivers ? ', bridges' : ''}${c.ex.explorers ? ', ports, voyages' : ''} and trades wait for your own turn.</li>
        <li>Press <b>Skip</b> if you do not want to build. The next turn starts as soon as everyone is done.</li></ul>
        <p>It is skipped when nobody can build anything. Nobody wins during it: points you gain count when your own turn comes.</p>` },
    ] }],
    steps: [
      { id: 'window', page: 'window', title: 'Building time', urgent: true, when: (c) => c.v.phase === 'special' && c.v.special, did: (was, c) => was.v.special && c.v.builtInWindow && !was.v.builtInWindow,
        text: 'You can pay for something, so you may build it now, before the next turn. Be quick, or press Skip.' },
      { id: 'big-intro', page: 'big-island', title: 'You can build between turns', when: (c) => c.idle,
        text: 'On this bigger island, whenever someone ends their turn, everyone else gets a few seconds to build too.' },
    ],
  });

  PLAYBOOK.add({
    id: 'seafarers',
    name: 'Seafarers',
    chapters: [{ id: 'seafarers', title: 'Seafarers', pages: [
      { id: 'sea', title: 'What changes', html: () => `
        <p>The island lies in open sea, with more land hidden in the fog around it. Build ships, find the islands and settle them.</p>
        <ul><li>It takes 2 more points to win than usual.</li><li>Everyone starts on the home island, as in the base game.</li>
        <li>A first settlement by the coast lets you sail early.</li></ul>` },
      { id: 'ships', title: 'Ships', html: (c) => `
        <div class="bk-piece">${c.art('ship')}<div><b>Ship</b>${c.cost(COST.ship)}<small>${SEA.ships} each</small></div></div>
        <p>A ship is a road on the water. It goes on any edge with sea on at least one side, starting from your own building on the coast or from the end of your own ships.</p>
        <p>Roads and ships only join <b>at your own building</b>. When they do, they count together for the longest road.</p>
        ${c.ex.explorers ? '' : '<p>A Road building card may place ships instead of roads.</p>'}` },
      { id: 'move-ship', title: 'Moving a ship', html: (c) => `
        <p>Once on each of your turns, after rolling, you may move 1 ship for free to any place where you could build a new one.</p>
        <p>Only a ship at the <b>open end</b> of a line can move. It cannot be one you built this turn, or one beside ${c.ex.explorers ? 'another player’s' : 'the'} pirate.</p>
        <p>Press <b>Build</b>, then <b>Move ship</b>.</p>` },
      { id: 'fog', title: 'The fog', html: (c) => `
        <p>When your road or ship touches a fog tile, the tile is turned over.</p>
        <ul><li><b>Land</b> pays you 1 of its resource right away, and gets a number like any other tile.</li>
        <li><b>A gold field</b> pays you 1 card of your choice.</li><li><b>Open sea</b> pays nothing.</li></ul>
        ${c.ex.explorers ? '<p>With Explorers it also hides pirate lairs, spice villages and fish shoals.</p>' : '<p>The fog hides 11 land tiles, 2 of them gold fields, and 3 tiles of open sea.</p>'}` },
      { id: 'gold', title: 'Gold fields', html: () => `
        <p>When a gold field’s number is rolled, each player with a building on it picks <b>any resource</b> from the bank: 1 card for a settlement, 2 for a city.</p>` },
      { id: 'pirate', title: 'The pirate', without: ['explorers'], html: (c) => `
        <p>When you would move the robber, you may move the pirate instead. The robber goes to land, the pirate to the sea. He starts off the board.</p>
        <ul><li>No ship can be built or moved on the six edges of his tile.</li><li>You steal a card from a player with a ship beside him.</li></ul>
        ${c.ex.friendly ? '<p>With Friendly Robber, he also leaves players alone who still have only their starting points.</p>' : ''}` },
      { id: 'new-islands', title: 'New islands', html: () => `
        <p>Your <b>first settlement on each island</b> away from the home island is worth <b>${SEA.bonus} more points</b>. Every player can earn this, on every new island.</p>
        <p>With its own point, that settlement is worth 3.</p>` },
    ] }],
    steps: [
      { id: 'sea-setup', page: 'sea', title: 'Think of the sea', when: (c) => c.setup, urgent: true,
        text: 'New land lies hidden in the fog. A settlement on the coast lets you build ships toward it.' },
      { id: 'pirate', page: 'pirate', title: 'Robber or pirate?', urgent: true, when: (c) => c.pend && c.pend.piece === 'robber' && !c.ex.explorers,
        text: 'Pick a land tile to move the robber, or a sea tile to move the pirate. The pirate blocks ships and steals from their owners.' },
      { id: 'gold', page: 'gold', title: 'Gold: take what you need', urgent: true, when: (c) => c.v.gold > 0 && !(c.v.cities && c.v.cities.aqueduct), did: (was, c) => was.v.gold > 0 && !c.v.gold,
        text: 'Gold gives you any resource you like. Pick the cards that finish your next building.' },
      { id: 'build-ship', page: 'ships', title: 'You can build a ship', when: (c) => c.free && c.v.options.buildable.ship, did: (was, c) => was.v.phase === 'main' && c.v.pieces.ship < was.v.pieces.ship, sheets: ['home', 'build'], point: '[data-open="build"], [data-build="ship"]',
        text: 'Sail toward the fog. Touching a fog tile turns it over, and land pays you a card.' },
      { id: 'move-ship', page: 'move-ship', title: 'You can move a ship', when: (c) => c.free && c.v.options.moveShip, sheets: ['home', 'build'], point: '[data-open="build"], [data-build="moveShip"]',
        text: 'Once a turn, a ship at the open end of a line can move for free.' },
      { id: 'islands', page: 'new-islands', title: 'Settle the new islands', when: (c) => c.idle && SEA.ships - c.v.pieces.ship >= 2,
        text: `Your first settlement on each new island is worth ${SEA.bonus} more points on top of its own.` },
    ],
  });
})(this);
