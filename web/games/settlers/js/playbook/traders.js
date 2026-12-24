// Settlers — the playbook's pages and tutorial steps for the five Traders & Barbarians
// expansions (see js/playbook.js).
(function (root) {
  'use strict';
  const PLAYBOOK = root.PLAYBOOK || require('../playbook.js');
  const RULES = root.RULES || require('../rules.js');
  const { COST, FIGHT, FISH_COST, COINS, RAID, HARBOR } = RULES;
  const { place, settled } = PLAYBOOK;

  PLAYBOOK.add({
    id: 'fishermen',
    name: 'Fishermen',
    sheets: { fish: 'fish-spend' },
    chapters: [{ id: 'fishermen', title: 'Fishermen', pages: [
      { id: 'fish-catch', title: 'Catching fish', html: (c) => `
        <p><b>Fishing grounds</b> lie along the coast between the harbors, each with a number. When it is rolled, every building on one of its three corners catches fish.</p>
        <p>A <b>lake</b> takes the desert’s place. Buildings beside it catch fish on a <b>2, 3, 11 or 12</b>${c.ex.explorers ? '' : ', unless the robber is on it'}.</p>
        <p>Each catch is 1 to 3 fish. A settlement catches once and a city twice.</p>
        <p>Fish are not cards. They cannot be stolen, and they do not count when a 7 is rolled.</p>` },
      { id: 'fish-spend', title: 'Spending fish', html: (c) => `
        <p>After rolling on your turn, press <b>Fish</b>. Spend as often as you like.</p>
        <table class="bk-table"><tr><th>Fish</th><th>What you get</th></tr>
        <tr><td>${FISH_COST.robber}</td><td>${c.ex.explorers ? 'Send every pirate but your own off the board.' : 'Send the robber home, to the desert or the lake. You do not steal a card.'}</td></tr>
        <tr><td>${FISH_COST.steal}</td><td>Take a random card from a player you pick.</td></tr>
        <tr><td>${FISH_COST.bank}</td><td>Take any 1 resource from the bank.</td></tr>
        <tr><td>${FISH_COST.road}</td><td>Build a free road${c.ex.seafarers ? ' or ship' : ''}.</td></tr>
        ${c.ex.explorers && !c.ex.cities ? '' : `<tr><td>${FISH_COST.dev}</td><td>Take a ${c.ex.cities ? 'progress card from the deck you pick' : 'development card'}.</td></tr>`}</table>` },
      { id: 'boot', title: 'The old boot', html: () => `
        <p>Sooner or later one catch is the old boot. Whoever holds it needs <b>1 more point to win</b>.</p>
        <p>After rolling on your turn you can give it to any player who has <b>at least as many points as you</b>. Press <b>Fish</b> to do it.</p>` },
    ] }],
    steps: [
      { id: 'fish-intro', page: 'fish-catch', title: 'There are fish here', urgent: true, when: (c) => c.setup,
        text: 'Corners along a fishing ground catch fish when its number is rolled. The lake does too, on 2, 3, 11 and 12.' },
      { id: 'fish-spend', page: 'fish-spend', title: 'You can spend your fish', when: (c) => c.free && c.v.options.fish.length > 0, did: (was, c) => was.v.fish > c.v.fish, sheets: ['home', 'fish'], point: '[data-open="fish"]',
        text: (c) => `From 2 fish upward they buy favors: sending the ${c.ex.explorers ? 'pirates away' : 'robber home'}, a card, a free road and more. Or save them for something bigger.` },
      { id: 'boot', page: 'boot', title: 'You have the old boot', when: (c) => c.idle && c.v.boot,
        text: 'You need 1 more point to win. On your turn, give it to anyone who has at least as many points as you.' },
    ],
  });

  PLAYBOOK.add({
    id: 'rivers',
    name: 'Rivers',
    chapters: [{ id: 'rivers', title: 'Rivers', pages: [
      { id: 'bridges', title: 'Rivers and bridges', html: (c) => `
        <div class="bk-piece">${c.art('bridge')}<div><b>Bridge</b>${c.cost(COST.bridge)}<small>3 each</small></div></div>
        <p>Rivers run from a spring to the sea. Where a river crosses an edge, only a <b>bridge</b> can be built there. A bridge joins your roads and counts as a road for the longest road.</p>` },
      { id: 'coins', title: 'Coins', html: () => `
        <p>You earn coins for what you build beside a river:</p>
        <ul><li>${COINS.build} coin for a road or settlement on a river tile</li><li>${COINS.bridge} coins for a bridge</li></ul>
        <p>On the Trade screen, <b>${COINS.price} coins buy any 1 resource</b>, up to ${COINS.trades} times a turn.</p>
        <p>Coins are not cards. They cannot be stolen, and they do not count when a 7 is rolled.</p>` },
      { id: 'richest', title: 'The richest player', html: () => `
        <p>The player with the most coins, and at least ${COINS.baron}, has <b>1 point</b>. If it is a tie, the holder keeps it.</p>
        <p>Spending coins can cost you the point, so weigh one against the other.</p>` },
    ] }],
    steps: [
      { id: 'river-intro', page: 'coins', title: 'Build along the rivers', when: (c) => c.idle,
        text: `Roads and settlements on a river tile earn ${COINS.build} coin and a bridge earns ${COINS.bridge}. The richest player has 1 point.` },
      { id: 'build-bridge', page: 'bridges', title: 'You can build a bridge', when: (c) => c.free && c.v.options.buildable.bridge, did: (was, c) => c.v.pieces.bridge < was.v.pieces.bridge, sheets: ['home', 'build'], point: '[data-open="build"], [data-build="bridge"]',
        text: `It is the only way across a river. It counts as a road and earns you ${COINS.bridge} coins.` },
      { id: 'spend-coins', page: 'coins', title: 'Your coins can buy a card', when: (c) => c.free && c.v.options.coinTrades > 0, sheets: ['home', 'trade'], point: '[data-open="trade"]',
        text: `On the Trade screen, ${COINS.price} coins buy any resource, up to ${COINS.trades} times a turn. Keeping them may earn you the richest player’s point.` },
    ],
  });

  PLAYBOOK.add({
    id: 'caravans',
    name: 'Caravans',
    chapters: [{ id: 'caravans', title: 'Caravans', pages: [
      { id: 'camels', title: 'Camels and trails', html: (c) => `
        <p>Three trails lead out of the ${c.ex.fishermen ? 'lake' : 'desert'}. After the setup, whoever builds a <b>settlement or a city</b> places 1 camel at the end of any trail, making it longer.</p>
        <p>It takes 1 more point to win than usual.</p>` },
      { id: 'camel-gains', title: 'What camels are worth', html: () => `
        <ul><li>A settlement or city <b>between two camels</b> is worth 1 more point.</li>
        <li>A <b>road on the same edge as a camel</b> counts as 2 for the longest road.</li></ul>
        <p>It does not matter who placed the camels. Steer the trails toward your own buildings and away from the others’.</p>` },
    ] }],
    steps: [
      { id: 'camel', page: 'camel-gains', title: 'Place a camel', urgent: true, when: (c) => c.pend && c.pend.piece === 'camel', did: settled((c) => c.pend && c.pend.piece === 'camel'),
        text: (c) => `${place(c, 'edge')} A building with camels on two sides is worth 1 more point, so lead the trail past your own.` },
      { id: 'camel-intro', page: 'camels', title: 'Follow the caravans', when: (c) => c.idle,
        text: 'Every new settlement or city sends out a camel. Buildings between two camels are worth 1 more point.' },
    ],
  });

  PLAYBOOK.add({
    id: 'raids',
    name: 'Barbarian raids',
    chapters: [{ id: 'raids', title: 'Barbarian raids', pages: [
      { id: 'raiders', title: 'Raiders', html: () => `
        <p>A raider lands on a random coast tile each time someone builds a <b>settlement or city</b> after the setup, and each time a <b>7</b> is rolled.</p>
        <p>A tile with <b>${RAID.full} raiders</b> pays nobody until one of them is captured.</p>
        <p>It takes 1 more point to win than usual.</p>` },
      { id: 'fight', title: 'Fighting raiders', html: (c) => `
        <div class="bk-piece">${c.art('fight')}<div><b>Fight raiders</b>${c.cost(FIGHT)}<small>Captures 1 raider</small></div></div>
        <p>On your turn, after rolling, press <b>Build</b>, then <b>Fight raiders</b>. The raider must be on a tile beside one of your settlements or cities. You can fight as often as you can pay.</p>
        <p>Every <b>${RAID.trophies} raiders</b> you capture are worth 1 point.</p>` },
    ] }],
    steps: [
      { id: 'raid-intro', page: 'raiders', title: 'Watch the coast', when: (c) => c.idle,
        text: `Each new settlement or city, and each 7, lands a raider on the coast. ${RAID.full} on a tile stop it paying.` },
      { id: 'fight', page: 'fight', title: 'You can fight a raider', when: (c) => c.free && c.v.options.fight, did: (was, c) => c.v.trophies > was.v.trophies, sheets: ['home', 'build'], point: '[data-open="build"], [data-build="fight"]',
        text: `One stands beside your buildings. Every ${RAID.trophies} you capture are worth 1 point.` },
    ],
  });

  PLAYBOOK.add({
    id: 'harbormaster',
    name: 'Harbormaster',
    chapters: [{ id: 'harbormaster', title: 'Harbormaster', pages: [
      { id: 'harbormaster', title: 'What changes', html: (c) => `
        <p>Buildings on harbors earn harbor points: <b>1 for a settlement, 2 for a ${c.ex.explorers ? 'port or a city' : 'city'}</b>.</p>
        <p>The first player to reach ${HARBOR.min} harbor points becomes the harbormaster, worth <b>${HARBOR.points} victory points</b>. Someone with more harbor points takes it from them. If it is a tie, the holder keeps it.</p>
        <p>It takes 1 more point to win than usual.</p>` },
    ] }],
    steps: [
      { id: 'harbormaster', page: 'harbormaster', title: 'Harbors are worth more here', when: (c) => c.idle,
        text: (c) => `A settlement on a harbor counts 1 and a ${c.ex.explorers ? 'port' : 'city'} 2. The first player to reach ${HARBOR.min} is harbormaster, worth ${HARBOR.points} points.` },
    ],
  });
})(this);
