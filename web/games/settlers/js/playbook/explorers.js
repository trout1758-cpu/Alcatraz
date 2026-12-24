// Settlers — the playbook and play-along for Explorers (js/playbook.js explains the format).
(function (root) {
  'use strict';
  const PLAYBOOK = root.PLAYBOOK || require('../playbook.js');
  const { SPEED, WIND, LAIR, WORTH, TOLL, CHASE, LEAD, LEADS } = root.EXPLORERS || require('../explorers.js');
  const n = (k, one, more = `${one}s`) => `${k} ${k === 1 ? one : more}`;
  const p = (...lines) => lines.map((x) => `<p>${x}</p>`).join('');
  const ex = (c) => c.v && c.v.explorers;
  const holds = (c, what) => !!ex(c) && ex(c).ships.some((s) => s.cargo.includes(what));
  const can = (c, what) => c.free && !!ex(c) && !ex(c).why[what];
  const pend = (c, piece) => !!c.pend && c.pend.piece === piece;

  const seven = (c) => pend(c, 'robber');

  PLAYBOOK.add({
    id: 'explorers', name: 'Explorers', sheets: { voyage: 'ex-sailing' },
    chapters: [{ id: 'explorers', title: 'Explorers', pages: [
      { id: 'ex-start', title: 'What changes', html: (c) => p(
        `Fog hides everything beyond your home island. Sail out, see what is there and bring it home. The first to ${c.win} points on their own turn wins.`,
        'You begin with a port, a settlement and a caravel that already has a settler aboard.',
        `There is no robber and there are no development cards. ${c.ex.cities ? 'Cities work as they do in Cities &amp; Knights.' : 'There are no cities either: ports take their place.'} Harbors and the longest road work as usual.`) },
      { id: 'ex-ports', title: 'Ports', html: (c) => c.art('port') + c.cost({ grain: 2, ore: 2 }) + p(
        'A port replaces one of your settlements on the coast. It is worth 2 points and collects cards just as a settlement does.',
        'Ports are where a voyage starts and ends. Caravels are built beside them, settlers and crews board there, and fish and spice are unloaded there. Any of your own ports will do.') },
      { id: 'ex-sailing', title: 'Caravels and sailing', html: (c) => c.art('caravel') + c.cost({ wood: 1, wool: 1 }) + p(
        `Each caravel sails up to ${SPEED} tiles a turn. You can split that up, and build or trade in between.`,
        `<b>Full sail</b> costs 1 wool and gives all your caravels ${WIND} more tiles this turn. Every spice village you befriend adds 1 tile for good.`,
        'Sail at the fog and that tile turns over. If it is water you move onto it, and if it is land you stay where you were. Either way that caravel is done for the turn.',
        'The hold has two places. A settler needs both. A crew, a catch of fish or a sack of spice needs one.') },
      { id: 'ex-settlers', title: 'Settlers', html: (c) => c.art('settler') + c.cost({ wood: 1, brick: 1, wool: 1, grain: 1 }) + p(
        'A settler boards an empty caravel beside one of your ports. Sail next to land and choose <b>Settle</b> to turn it into a settlement on a free corner.',
        'No road is needed. The usual distance still counts: the corners next to it must be empty.') },
      { id: 'ex-crews', title: 'Crews', html: (c) => c.art('crew') + c.cost({ wool: 1, ore: 1 }) + p(
        'A crew boards beside one of your ports. <b>Go ashore</b> sends it out from a caravel to a pirate lair, a spice village or another player’s pirate next to it.') },
      { id: 'ex-lairs', title: 'Pirate lairs', html: () => p(
        `A lair falls when ${LAIR.crews} crews are ashore, no matter whose they are. Whoever landed the most gets ${n(LAIR.most, 'point')}, and everyone else there gets ${n(LAIR.rest, 'point')}. On a tie, the last to land counts as having the most.`,
        `Each crew earns its owner ${n(LAIR.coins, 'coin')} and can be bought again. The lair becomes a gold field, which pays any card you like.`) },
      { id: 'ex-spice', title: 'Spice villages', html: () => p(
        'Each player can leave one crew in each village. That crew stays there for the rest of the game.',
        `In return your caravels sail 1 tile farther from then on, and a sack of spice comes aboard. Unload it at a port of yours for ${n(WORTH.spice, 'point')}.`) },
      { id: 'ex-fish', title: 'Fish shoals', html: () => p(
        'A shoal has a catch when it is found, and a new one whenever its number is rolled. The first caravel there with room takes it.',
        `Unload it at a port of yours for ${n(WORTH.haul, 'point')}.`) },
      { id: 'ex-missions', title: 'Missions', html: () => p('Three missions each have a leader, who gets ' + n(LEAD, 'more point') + ':') +
        `<ul><li>${LEADS.fish.icon} <b>Top fisher:</b> first with ${LEADS.fish.min} catches brought home.</li><li>${LEADS.spice.icon} <b>Spice trader:</b> first with ${LEADS.spice.min} sacks of spice brought home.</li><li>${LEADS.lairs.icon} <b>Pirate hunter:</b> first with ${LEADS.lairs.min} points from lairs.</li></ul>` +
        p('You keep the lead on a tie. Someone has to pass you to take it.') },
      { id: 'ex-pirates', title: 'Your pirate', html: () => p(
        'Everyone has a pirate ship. Roll a 7 and you send yours to any water tile without a pirate. It takes a card from one player with a caravel there or a port beside it.',
        `While it stays, other players pay you ${n(TOLL, 'coin')} to sail onto its tile, and cannot do it without one. You pass for free.`,
        `To be rid of someone’s pirate, send a crew ashore beside it. The crew comes back to your supply and you earn ${n(CHASE, 'coin')}.`) },
      { id: 'ex-coins', title: 'Coins', html: () => p(
        'When a roll gives you no card, you get 1 coin.',
        'On your turn, 2 coins buy any card. You can do that twice a turn.') },
    ] }],
    steps: [
      { id: 'ex-first', page: 'ex-start', title: 'Your home port', text: 'Your first building is a port. A caravel with a settler aboard will wait beside it, so pick a coast you want to sail from.', when: (c) => c.mySetup && pend(c, 'setup') && c.pend.first === 'port' },
      { id: 'ex-sail', page: 'ex-sailing', title: 'Set sail', text: `Choose Sail on the Voyage screen. Your caravel can go ${SPEED} tiles, and sailing at the fog shows what is under it.`, when: (c) => can(c, 'sail'), did: (was, c) => !!ex(was) && !!ex(c) && ex(was).ships.some((s, i) => ex(c).ships[i] && ex(c).ships[i].left < s.left), sheets: ['home', 'voyage'], point: '[data-open="voyage"]' },
      { id: 'ex-land', page: 'ex-settlers', title: 'Land your settler', text: 'Your settler can go ashore here. Choose Settle on the Voyage screen to start a new settlement.', when: (c) => can(c, 'found'), did: (was, c) => holds(was, 'settler') && !holds(c, 'settler'), sheets: ['home', 'voyage'], point: '[data-open="voyage"]' },
      { id: 'ex-crew', page: 'ex-crews', title: 'Hire a crew', text: 'Someone has found a lair or a spice village. A crew can go ashore there. Buy one on the Build screen while a caravel is beside your port.', when: (c) => c.free && !!ex(c) && ex(c).lairs + ex(c).villages > 0 && ex(c).ships.some((s) => s.quay) && !holds(c, 'crew'), did: (was, c) => !holds(was, 'crew') && holds(c, 'crew'), sheets: ['home', 'build'], point: '[data-open="build"], [data-build="crew"]' },
      { id: 'ex-ashore', page: 'ex-crews', title: 'Send your crew ashore', text: 'Your crew has somewhere to land. Choose Go ashore on the Voyage screen.', when: (c) => can(c, 'ashore'), did: (was, c) => holds(was, 'crew') && !holds(c, 'crew'), sheets: ['home', 'voyage'], point: '[data-open="voyage"]' },
      { id: 'ex-home', page: 'ex-missions', title: 'Bring it home', text: 'You have cargo worth points. Sail to one of your ports and it unloads by itself.', when: (c) => c.free && (holds(c, 'haul') || holds(c, 'spice')), did: (was, c) => !!ex(was) && !!ex(c) && ex(c).catches + ex(c).spices > ex(was).catches + ex(was).spices },
      { id: 'ex-seven', page: 'ex-pirates', title: 'Send out your pirate', text: 'You rolled a 7. Send your pirate to a rival’s caravel or port to take a card. Others then pay you to sail past.', urgent: true, when: seven, did: PLAYBOOK.settled(seven) },
      { id: 'ex-coin', page: 'ex-coins', title: 'Spend your coins', text: 'Two coins buy any card you need. You will find it under Trade.', when: (c) => c.free && c.v.explorers && c.v.coins >= 2, sheets: ['home', 'trade'], point: '[data-open="trade"]' },
    ],
  });
})(typeof window !== 'undefined' ? window : globalThis);
