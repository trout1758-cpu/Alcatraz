// Settlers — the playbook's pages and tutorial steps for Cities & Knights and the
// Friendly Robber (see js/playbook.js).
(function (root) {
  'use strict';
  const PLAYBOOK = root.PLAYBOOK || require('../playbook.js');
  const CITIES = root.CITIES || require('../cities.js');
  const { COST, TRACKS, TRACK_IDS, SAIL, HOLD, POINTS } = CITIES;
  const { place, settled } = PLAYBOOK;

  const NAME = { paper: 'Paper', cloth: 'Cloth', coin: 'Coin' };
  const pending = (kind) => (c) => !!c.pend && c.pend.piece === kind;
  const task = (kind) => (c) => !!c.v.cities.task && c.v.cities.task.k === kind;
  const men = (c) => c.v.cities.knights;
  const man = (c, art, name, cost, facts) => `<div class="bk-piece">${c.art(art)}<div><b>${name}</b>${cost ? c.cost(cost) : ''}<small>${facts}</small></div></div>`;

  PLAYBOOK.add({
    id: 'cities',
    name: 'Cities & Knights',
    sheets: { cards: 'progress-rules', card: 'progress-rules', upgrades: 'improve', knights: 'knights' },
    chapters: [{ id: 'cities', title: 'Cities &amp; Knights', pages: [
      { id: 'ck', title: 'What changes', html: (c) => `
        <p>Improve your cities, and raise knights to defend the island from the barbarians.</p>
        <ul><li>Everyone starts with a ${c.ex.explorers ? 'port' : 'settlement'} and a city.</li><li>It takes ${POINTS} more points to win than usual.</li>
        <li>Progress cards take the place of development cards.</li><li>There is no largest army.</li>
        <li>${c.ex.explorers ? 'No pirate sails' : 'The robber does not move'} until the barbarians have attacked once. On a 7 you still give back cards.</li></ul>` },
      { id: 'commodities', title: 'Commodities', html: (c) => `
        <p>A <b>city</b> on one of these tiles collects 1 resource and 1 commodity:</p>
        <table class="bk-table"><tr><th>Land</th><th>City collects</th></tr>
        <tr><td>Forest</td><td>${c.cost({ wood: 1, paper: 1 })}</td></tr><tr><td>Pasture</td><td>${c.cost({ wool: 1, cloth: 1 })}</td></tr><tr><td>Mountains</td><td>${c.cost({ ore: 1, coin: 1 })}</td></tr></table>
        <p>On hills and fields a city still collects 2 of the resource. Settlements never collect commodities.</p>
        <p>Commodities are cards like any other. You can trade them, they can be stolen, and they count when a 7 is rolled.</p>` },
      { id: 'improve', title: 'Improving your cities', html: (c) => `
        <p>Press <b>Upgrades</b> to raise one of three tracks. You need a city. The first level costs 1 commodity, the second 2, and so on up to 5.</p>
        ${TRACK_IDS.map((t) => `<div class="bk-track track-${t}"><b>${TRACKS[t].name}</b>${c.cost({ [TRACKS[t].com]: 1 })}<small>${TRACKS[t].levels.join(', ')}</small><p>Level 3: ${TRACKS[t].power}</p></div>`).join('')}
        <p>Each level also makes it more likely that you draw that track’s progress cards.</p>` },
      { id: 'metropolis', title: 'The metropolis', html: (c) => `
        ${man(c, 'metropolis', 'Metropolis', null, '2 points, on top of the city’s 2')}
        <p>The first player to reach <b>level 4</b> of a track places its metropolis on one of their cities. There is one for each track.</p>
        <p>If its owner is still at level 4, a player who reaches <b>level 5</b> takes it. At level 5 it is safe.</p>
        <p>The barbarians cannot destroy a city with a metropolis. Each city holds one, so you need a city without one to go past level 3 in another track.</p>` },
      { id: 'event-die', title: 'The event die', html: () => `
        <p>A third die is rolled with the other two, and happens before the tiles pay.</p>
        <ul><li><b>The ship</b> (3 sides) moves the barbarians 1 step closer.</li>
        <li><b>A color</b> (1 side each for Trade, Politics and Science) lets players draw a progress card from that deck.</li></ul>
        <p>You draw if you have at least level 1 of that track and the <b>red die</b> is low enough: 1 or 2 at level 1, up to 3 at level 2, and so on. At level 5 you always draw.</p>` },
      { id: 'knights', title: 'Knights', html: (c) => `
        ${man(c, 'knight', 'Hire a knight', COST.knight, 'On a free corner of one of your roads')}
        ${man(c, 'activate', 'Activate a knight', COST.activate, 'Only active knights fight')}
        ${man(c, 'strengthen', 'Strengthen a knight', COST.strengthen, 'From 1 to 2, then 3')}
        <p>You have 2 knights of each strength: basic (1), strong (2) and mighty (3). Each knight can be strengthened once a turn, and mighty knights need the Fortress, level 3 of Politics.</p>
        <p>A knight blocks its corner. Other players cannot build there or build a road past it, and it cuts their longest road.</p>` },
      { id: 'knight-actions', title: 'What active knights can do', html: (c) => `
        <p>From the turn after you activated it, a knight may do one of these on your turn. Afterward it rests until you activate it again.</p>
        <ul><li><b>Move</b> along your own roads to a free corner.</li>
        <li><b>Drive out</b> another player’s weaker knight by moving onto its corner. Its owner must move it along their own roads, or lose it if there is nowhere to go.</li>
        ${c.ex.explorers ? '<li><b>Drive off a pirate</b> beside it, and send out your own to take a card.</li>' : '<li><b>Chase the robber</b> from a tile beside it. You move him and steal a card.</li>'}</ul>` },
      { id: 'barbarians', title: 'The barbarians', html: () => `
        <p>Their ship needs ${SAIL} steps to reach the island. Then they attack, and everyone’s knights fight together.</p>
        <ul><li><b>Their strength:</b> the number of cities on the island, everyone’s together.</li>
        <li><b>Your defense:</b> the strength of all active knights, everyone’s together.</li></ul>
        <h4>If the knights are at least as strong</h4>
        <p>The player who gave the most strength becomes Defender of the Island and earns <b>1 point</b>. If several gave the most, each draws a progress card instead.</p>
        <h4>If the barbarians are stronger</h4>
        <p>The player who gave the least strength <b>loses a city</b>, which becomes a settlement again. If several gave the least, each of them does. A metropolis is safe, and players without a city that can be lost are passed over.</p>
        <p>After the attack all knights rest and the ship starts over. The strip under your cards shows how close they are, and both strengths.</p>` },
      { id: 'walls', title: 'City walls', html: (c) => `
        ${man(c, 'wall', 'City wall', COST.wall, '3 each, 1 for each city')}
        <p>Each wall lets you hold <b>2 more cards</b> before you must give back half on a 7. If the city is lost to the barbarians, so is its wall.</p>` },
      { id: 'progress-rules', title: 'Progress cards', html: (c) => `
        <p>You draw them through the event die. Press <b>Cards</b> to read and play yours.</p>
        <ul><li>Play <b>as many as you like</b> on your turn, even on the turn you drew them.</li>
        <li>They are played after rolling, except the Alchemist, which is played before.</li>
        <li>You may hold ${HOLD}. When you draw more, you return one.</li>
        <li>Printer and Constitution are shown at once and are worth 1 point each. They do not count toward the ${HOLD}.</li></ul>
        ${c.ex.fishermen ? '<p>You can also buy one for 7 fish.</p>' : ''}` },
      ...TRACK_IDS.map((t) => ({ id: `progress-${t}`, title: `${TRACKS[t].name} cards`, html: (c) => `<p>Collected with ${TRACKS[t].com}.</p>${c.progressCards(t)}` })),
    ] }],

    steps: [
      { id: 'ck-intro', page: 'ck', title: 'Cities & Knights', urgent: true, when: (c) => c.setup,
        text: (c) => `You start with a ${c.ex.explorers ? 'port' : 'settlement'} and a city. Put the city by forest, pasture or mountains: there it also collects commodities.` },
      // what the game is waiting for
      { id: 'pillage', page: 'barbarians', title: 'The barbarians won', urgent: true, when: pending('pillage'), did: settled(pending('pillage')),
        text: (c) => `You gave the least strength, so one of your cities becomes a settlement. ${place(c, 'city')}` },
      { id: 'place-metropolis', page: 'metropolis', title: 'Place your metropolis', urgent: true, when: pending('metropolis'), did: settled(pending('metropolis')),
        text: (c) => `It is worth 2 points and protects its city from the barbarians. ${place(c, 'city')}` },
      { id: 'retreat', page: 'knight-actions', title: 'Your knight was driven out', urgent: true, when: pending('retreat'), did: settled(pending('retreat')),
        text: (c) => `Move it to another corner of your roads. ${place(c, 'corner')}` },
      { id: 'deck', page: 'progress-rules', title: 'Pick a deck', urgent: true, when: task('deck'), did: settled(task('deck')),
        text: 'You helped hold off the barbarians. Trade cards bring in cards, Politics cards help your knights, and Science cards help you build.' },
      { id: 'drop', page: 'progress-rules', title: 'Too many progress cards', urgent: true, when: task('drop'), did: settled(task('drop')),
        text: `You may hold ${HOLD}. Return the one you need least.` },
      { id: 'aqueduct', page: 'improve', title: 'Your Aqueduct pays', urgent: true, when: (c) => c.v.gold > 0 && c.v.cities.aqueduct,
        text: 'The roll gave you nothing, so you may take any 1 resource.' },
      // your turn, and while waiting
      { id: 'event-die', page: 'event-die', title: 'The third die', when: (c) => c.idle && !!c.v.cities.event,
        text: 'A ship brings the barbarians closer. A color lets players who have improved that track draw a progress card.' },
      { id: 'barbarians', page: 'barbarians', title: 'The barbarians are coming', when: (c) => c.idle && c.v.cities.ship >= 2,
        text: 'The strip under your cards shows how close they are. Everyone’s active knights together must match the number of cities on the island.' },
      { id: 'barbarians-near', page: 'barbarians', title: 'They are almost here', when: (c) => c.idle && c.v.cities.ship >= SAIL - 2 && c.v.cities.defence < c.v.cities.barbarians,
        text: 'The island cannot hold yet. Whoever gives the least strength loses a city, so make sure it is not you.' },
      { id: 'improve', page: 'improve', title: 'You can improve a city', when: (c) => c.free && c.v.cities.tracks.some((t) => t.on), did: (was, c) => c.v.cities.tracks.some((t, i) => t.level > was.v.cities.tracks[i].level), sheets: ['home', 'upgrades'], point: '[data-open="upgrades"]',
        text: 'Commodities buy upgrades. Each one helps you draw progress cards, and level 4 can win you a metropolis.' },
      { id: 'commodities', page: 'commodities', title: 'You have a commodity', when: (c) => c.idle && Object.keys(NAME).some((k) => c.v.hand[k] > 0),
        text: 'Paper, cloth and coin come from your cities. Spend them on Upgrades, or trade them like any card.' },
      { id: 'hire', page: 'knights', title: 'You can hire a knight', when: (c) => c.free && !c.v.cities.why.knight, did: (was, c) => men(c).length > men(was).length, sheets: ['home', 'knights'], point: '[data-open="knights"], [data-man="knight"]',
        text: 'Knights defend the island from the barbarians. A new knight must still be activated with 1 grain.' },
      { id: 'activate', page: 'knights', title: 'You can activate a knight', when: (c) => c.free && !c.v.cities.why.activate, did: (was, c) => men(c).filter((m) => m.active).length > men(was).filter((m) => m.active).length, sheets: ['home', 'knights'], point: '[data-open="knights"], [data-man="activate"]',
        text: 'Only active knights count when the barbarians attack.' },
      { id: 'knight-acts', page: 'knight-actions', title: 'Your knight is ready', when: (c) => c.free && (!c.v.cities.why.moveKnight || !c.v.cities.why.chase), sheets: ['home', 'knights'], point: '[data-open="knights"]',
        text: (c) => `It can move, drive out a weaker knight or chase ${c.ex.explorers ? 'off a pirate' : 'the robber'}. Afterward it rests and no longer defends until you activate it again.` },
      { id: 'progress', page: 'progress-rules', title: 'You have a progress card', when: (c) => c.idle && c.v.cities.prog.length > 0, did: (was, c) => c.v.phase === 'main' && c.v.cities.prog.length < was.v.cities.prog.length, sheets: ['home', 'cards'], point: '[data-open="cards"]',
        text: 'Open Cards and tap it to read it. You can play as many as you like on your turn.' },
      { id: 'wall', page: 'walls', title: 'You can build a city wall', when: (c) => c.free && !c.v.cities.why.wall, did: (was, c) => c.v.pieces.wall < was.v.pieces.wall, sheets: ['home', 'build'], point: '[data-open="build"], [data-build="wall"]',
        text: 'It lets you hold 2 more cards safely when a 7 is rolled.' },
    ],
  });

  PLAYBOOK.add({
    id: 'friendly',
    name: 'Friendly Robber',
    chapters: [{ id: 'friendly', title: 'Friendly Robber', pages: [
      { id: 'friendly', title: 'What changes', html: (c) => `
        <p>${c.ex.explorers ? 'A pirate' : 'The robber'} cannot be placed beside another player who still has only their <b>starting points</b>: ${2 + (c.ex.cities ? 1 : 0) + (c.ex.explorers ? 1 : 0)} in this game.</p>
        <p>Once a player has more, they are no longer protected. Secret point cards do not count here.</p>
        ${c.ex.seafarers && !c.ex.explorers ? '<p>The pirate cannot go beside their ships either.</p>' : ''}
        <p>If every tile were ruled out, this rule is set aside for that turn.</p>` },
    ] }],
    steps: [
      { id: 'friendly', page: 'friendly', title: 'The friendly robber', urgent: true, when: (c) => c.pend && c.pend.piece === 'robber',
        text: (c) => `${c.ex.explorers ? 'Your pirate' : 'He'} cannot go beside another player who still has only their starting points, so those tiles do not glow.` },
      { id: 'friendly-intro', page: 'friendly', title: 'You start out protected', when: (c) => c.idle,
        text: (c) => `${c.ex.explorers ? 'No pirate' : 'The robber'} can${c.ex.explorers ? '' : 'not'} be placed beside you until you have more than your starting points.` },
    ],
  });
})(this);
