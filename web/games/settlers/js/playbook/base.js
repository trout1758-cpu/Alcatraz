// Settlers — the playbook's pages and tutorial steps for the base game (see js/playbook.js).
(function (root) {
  'use strict';
  const PLAYBOOK = root.PLAYBOOK || require('../playbook.js');
  const RULES = root.RULES || require('../rules.js');
  const { COST, DECK, PIECES, BANK } = RULES;
  const { place, settled } = PLAYBOOK;

  const WAYS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map((n) => [n, 6 - Math.abs(7 - n)]);
  const deckSize = Object.values(DECK).reduce((a, b) => a + b, 0);
  const piece = (c, art, name, cost, facts) => `<div class="bk-piece">${c.art(art)}<div><b>${name}</b>${c.cost(cost)}<small>${facts}</small></div></div>`;
  const fewer = (id) => (was, c) => c.v.pieces[id] < was.v.pieces[id];
  const opened = (id) => (was, c) => was.sheet !== id && c.sheet === id;

  PLAYBOOK.add({
    id: 'base',
    name: 'Base game',
    sheets: { build: 'costs', trade: 'trade-players', cards: 'dev-rules', card: 'dev-rules' },
    chapters: [
      { id: 'start', title: 'Getting started', pages: [
        { id: 'goal', title: 'The goal', html: (c) => `
          <p>Settle the island. Build roads, settlements and cities, and be the first to reach <b>${c.win} victory points</b> on your own turn.</p>
          <ul><li>A settlement is worth 1 point and a city is worth 2.</li>
          <li>The longest road${c.ex.cities ? '' : ' and the largest army are each'}${c.ex.cities ? ' is' : ''} worth 2 points.</li>
          ${c.ex.cities ? '' : '<li>Some development cards are worth 1 point.</li>'}</ul>
          <p>You pay for everything with resource cards. The tiles beside your settlements and cities give you those cards when their numbers are rolled.</p>` },
        { id: 'setup', title: 'Setting up', html: (c) => `
          <p>The first player is picked at random. Each player in turn places <b>1 settlement and 1 road</b>. Then everyone places a second pair, in reverse order, so the last player places twice in a row.</p>
          <p>${c.ex.cities ? 'With Cities &amp; Knights, the second building is a city. It' : 'Your second settlement'} pays you 1 resource card for each tile it touches.</p>
          <h4>Choosing a corner</h4>
          <ul><li>Look for tiles with <b>6, 8, 5 and 9</b>. They are rolled most often.</li>
          <li>Try to touch many different resources across your two buildings. Wood and brick matter most early on.</li>
          <li>No building may stand on a corner next to another building, so leave yourself room to grow.</li>
          <li>Point your road toward the corner you want next.</li></ul>` },
        { id: 'turn', title: 'Your turn', html: (c) => `
          <ol><li><b>Roll the dice.</b> Every player collects from the tiles with that number.</li>
          <li><b>Trade and build</b>, in any order and as often as you can pay for it.</li>
          <li><b>End your turn.</b></li></ol>
          <p>${c.ex.cities ? 'You may also play progress cards during your turn.' : 'You may also play 1 development card during your turn.'}</p>
          <p>On other players’ turns you still collect cards when your numbers come up, and you can answer their trade offers.</p>` },
        { id: 'phone', title: 'The buttons on your phone', html: (c) => `
          <p>Your resource cards are always at the top. Nobody else sees them.</p>
          <ul><li><b>Build</b> shows everything you can build, its cost and how many you have left. Hollow cards in a cost are the ones you are missing. Tap a gray item to see why it is not available.</li>
          <li><b>Trade</b> opens the trading table, for other players and the bank.</li>
          ${c.ex.cities ? '<li><b>Cards</b> holds your progress cards, <b>Upgrades</b> improves your cities and <b>Knights</b> commands your knights.</li>' : '<li><b>Dev Cards</b> holds your development cards. Tap one to read or play it.</li>'}
          <li><b>End turn</b> passes the dice to the next player.</li>
          ${c.tv ? '<li><b>Look around</b> moves the view of the board.</li>' : ''}
          <li><b>?</b> opens this playbook at any time, on any player’s turn.</li></ul>` },
      ] },
      { id: 'dice', title: 'Resources and dice', pages: [
        { id: 'resources', title: 'The five resources', html: (c) => `
          <p>Each kind of land gives one kind of card.</p>
          <table class="bk-table"><tr><th>Land</th><th>Card</th><th>Used for</th></tr>
          <tr><td>Forest</td><td>${c.cost({ wood: 1 })}</td><td>Roads, settlements${c.ex.seafarers ? ', ships' : ''}</td></tr>
          <tr><td>Hills</td><td>${c.cost({ brick: 1 })}</td><td>Roads, settlements</td></tr>
          <tr><td>Pasture</td><td>${c.cost({ wool: 1 })}</td><td>Settlements, ${c.ex.cities ? 'knights' : 'development cards'}${c.ex.seafarers ? ', ships' : ''}</td></tr>
          <tr><td>Fields</td><td>${c.cost({ grain: 1 })}</td><td>Settlements, cities, ${c.ex.cities ? 'knights' : 'development cards'}</td></tr>
          <tr><td>Mountains</td><td>${c.cost({ ore: 1 })}</td><td>Cities, ${c.ex.cities ? 'knights' : 'development cards'}</td></tr></table>
          <p>The desert gives nothing.</p>` },
        { id: 'roll', title: 'Rolling and collecting', html: () => `
          <p>Drag the dice on your phone, shake them, and flick them up off the top. Or tap the small roll button.</p>
          <p>Every tile with the number rolled pays each building on its corners, <b>whoever rolled</b>:</p>
          <ul><li>A settlement collects 1 card.</li><li>A city collects 2 cards.</li></ul>
          <p>The cards are dealt for you. A tile with the robber on it pays nobody.</p>
          <p>A <b>7</b> pays nobody. It brings the robber instead.</p>` },
        { id: 'odds', title: 'Which numbers come up', html: () => `
          <p>Two dice can land 36 ways. This is how many of them make each number.</p>
          <div class="bk-odds">${WAYS.map(([n, w]) => `<span class="${w === 5 ? 'hot' : ''}"><i style="height:${w * 15}px"></i><b>${n}</b><small>${w}</small></span>`).join('')}</div>
          <p>A 6 or an 8 comes up about once in 7 rolls each. A 2 or a 12 comes up about once in 36. A 7 has 6 ways, more than any other number, and no tile carries it.</p>` },
        { id: 'bank', title: 'When the bank runs out', html: (c) => `
          <p>The bank holds <b>${c.ex.fiveSix ? 24 : BANK}</b> cards of each resource. Cards that players spend go back to it.</p>
          <p>If a roll owes more of a resource than the bank has left, nobody receives that resource. If only one player is owed it, that player takes what is left.</p>` },
      ] },
      { id: 'building', title: 'Building', pages: [
        { id: 'costs', title: 'What everything costs', html: (c) => `
          ${piece(c, 'road', 'Road', COST.road, 'No points by itself')}
          ${piece(c, 'settlement', 'Settlement', COST.settlement, '1 point')}
          ${piece(c, 'city', 'City', COST.city, '2 points, replaces a settlement')}
          ${c.ex.cities ? '' : piece(c, 'dev', 'Development card', COST.dev, 'A surprise from the deck')}
          ${c.ex.seafarers ? piece(c, 'ship', 'Ship', COST.ship, 'A road across water') : ''}
          ${c.ex.rivers ? piece(c, 'bridge', 'Bridge', COST.bridge, 'A road across a river') : ''}
          <p>You may build once you have rolled, as often as you can pay. The cards are taken from your hand for you.</p>` },
        { id: 'roads', title: 'Roads', html: (c) => `
          <p>A road goes on the edge of a tile. It must join one of your own roads, settlements or cities. Each edge holds 1 road.</p>
          <p>You cannot build past another player’s settlement or city on a corner.</p>
          <p>You need roads to reach new corners for settlements, and 5 in a row can earn the longest road. You have ${PIECES.road} roads.</p>${c.ex.rivers ? '<p>Where a river crosses an edge, only a bridge can be built.</p>' : ''}` },
        { id: 'settlements', title: 'Settlements', html: (c) => `
          <p>A settlement goes on a corner that one of your roads${c.ex.seafarers ? ' or ships' : ''} reaches.</p>
          <p><b>The distance rule:</b> every corner next to it must be empty. It does not matter whose building is there.</p>
          <p>It is worth 1 point and collects 1 card from each tile it touches when that tile’s number is rolled. You have ${PIECES.settlement} settlements. Turning one into a city gives you the settlement back to use again.</p>` },
        { id: 'cities', title: 'Cities', html: (c) => `
          <p>A city replaces one of your own settlements. It is worth 2 points and collects 2 cards from each tile when its number is rolled.</p>
          ${c.ex.cities ? '<p>With Cities &amp; Knights, a city on forest, pasture or mountains collects 1 resource and 1 commodity.</p>' : ''}
          <p>You have ${PIECES.city} cities. Upgrade the settlement on your best numbers first.</p>` },
        { id: 'placing', title: 'Placing a piece', html: (c) => (c.tv ? `
          <p>Choose the piece on your phone. It hangs over the board above an allowed spot.</p>
          <ul><li><b>Slide your thumb</b> and it follows, from one allowed spot to the next.</li><li>A <b>quick flick</b> hops to the next spot that way.</li><li><b>Place</b> puts it down.</li><li>Two fingers slide and zoom the view.</li></ul>` : `
          <p>Choose the piece on your phone. Every spot where it may go glows on the board.</p>
          <ol><li>Tap a glowing spot. A see-through piece appears there.</li><li>Tap another spot if you change your mind.</li><li>Press <b>Confirm</b> on your phone.</li></ol>
          <p>Only the player who is building can confirm, so nobody else can place a piece for you.</p>`) },
      ] },
      { id: 'trading', title: 'Trading', pages: [
        { id: 'trade-players', title: 'Trading with players', html: () => `
          <p>After rolling on your turn, press <b>Trade</b>.</p>
          <ol><li>Tap your own cards at the top to lay them under <b>You give</b>.</li>
          <li>Tap the cards you want to lay them under <b>You get</b>.</li>
          <li>Pick the players to ask, then press <b>Send offer</b>.</li>
          <li>When someone accepts, press <b>Trade</b> next to their answer.</li></ol>
          <p>Any amounts are allowed if you both agree, but both sides must give something, and not the same resource.</p>
          <p>Only the player whose turn it is can start a trade. The others trade with that player, not with each other.</p>` },
        { id: 'trade-answer', title: 'Answering an offer', html: () => `
          <ul><li><b>Accept</b> agrees. The player whose turn it is then chooses who to trade with.</li>
          <li><b>Decline</b> turns it down.</li><li><b>Counter</b> sends back a different offer that you lay out yourself.</li></ul>
          <p>You are never forced to trade. Before you agree, think about what the cards let the other player build.</p>` },
        { id: 'trade-bank', title: 'Trading with the bank', html: () => `
          <p>The bank always trades. Give <b>4 of the same resource</b> and take any 1 card.</p>
          <p>On the Trade screen, pick <b>Bank</b>. Each of your cards shows its price, and one tap lays down all of it.</p>` },
        { id: 'harbors', title: 'Harbors', html: () => `
          <p>A harbor touches two corners of the coast. A settlement or city of yours on either corner gives you a better price with the bank from then on:</p>
          <ul><li><b>3:1</b> means any 3 of the same resource for 1 card.</li>
          <li>A harbor with a <b>resource sign</b> means 2 of that resource for 1 card.</li></ul>
          <p>A 2:1 harbor is strongest when your buildings already collect a lot of that resource.</p>` },
      ] },
      { id: 'robber', title: 'The robber', pages: [
        { id: 'seven', title: 'When a 7 is rolled', html: (c) => `
          <ol><li>Nobody collects cards.</li>
          <li>Anyone holding <b>more than 7 cards</b> gives back half of them, rounded down. You choose which.</li>
          <li>The player who rolled moves the robber and steals a card.</li></ol>
          ${c.ex.cities ? '<p>With Cities &amp; Knights, each city wall lets you hold 2 more cards, and the robber does not move until the barbarians have attacked once.</p>' : ''}
          <p>If you hold more than 7 cards at the end of your turn, a 7 may cost you half of them before you play again. Build or trade first if you can.</p>` },
        { id: 'robber-move', title: 'Moving the robber', html: (c) => `
          <p>The robber must move to a different land tile. That tile pays nobody while he stands there, even when its number is rolled.</p>
          <p>Then you steal <b>1 card</b> at random from one player with a settlement or city on that tile. You choose the player and pick from their face-down cards.</p>
          ${c.ex.seafarers ? '<p>With Seafarers, you may move the pirate instead.</p>' : ''}${c.ex.friendly ? '<p>With Friendly Robber, he may not go beside a player who still has only their starting points.</p>' : ''}
          <p>He makes the biggest difference on a 6 or 8 that the leading player relies on.</p>` },
      ] },
      { id: 'dev', title: 'Development cards', without: ['cities', 'explorers'], pages: [
        { id: 'dev-rules', title: 'Buying and playing them', html: (c) => `
          ${piece(c, 'dev', 'Development card', COST.dev, `${c.ex.fiveSix ? 34 : deckSize} in the deck`)}
          <p>Buy one on the Build screen. It comes from the top of the shuffled deck and only you can see it.</p>
          <ul><li>You may play <b>1 development card per turn</b>.</li><li>You cannot play a card on the turn you bought it.</li>
          <li>A Knight may be played before you roll. The others are played after rolling.</li>
          <li>Victory point cards are never played. They count by themselves and stay secret.</li></ul>` },
        { id: 'dev-cards', title: 'The five cards', html: (c) => c.devCards() },
      ] },
      { id: 'points', title: 'Points and winning', pages: [
        { id: 'points-list', title: 'Where points come from', html: (c) => `
          <table class="bk-table"><tr><th>For</th><th>Points</th></tr>
          <tr><td>Each settlement</td><td>1</td></tr><tr><td>Each city</td><td>2</td></tr><tr><td>Longest road</td><td>2</td></tr>
          ${c.ex.cities ? '<tr><td>Each metropolis</td><td>2</td></tr><tr><td>Defender of the Island, each time</td><td>1</td></tr><tr><td>The merchant</td><td>1</td></tr><tr><td>Printer or Constitution card</td><td>1</td></tr>'
            : '<tr><td>Largest army</td><td>2</td></tr><tr><td>Each victory point card</td><td>1</td></tr>'}
          ${c.ex.seafarers ? '<tr><td>First settlement on each new island</td><td>2</td></tr>' : ''}${c.ex.rivers ? '<tr><td>Richest player</td><td>1</td></tr>' : ''}
          ${c.ex.caravans ? '<tr><td>Each building between two camels</td><td>1</td></tr>' : ''}${c.ex.raids ? `<tr><td>Every ${RULES.RAID.trophies} raiders captured</td><td>1</td></tr>` : ''}
          ${c.ex.harbormaster ? `<tr><td>Harbormaster</td><td>${RULES.HARBOR.points}</td></tr>` : ''}</table>` },
        { id: 'longest', title: 'Longest road', html: (c) => `
          <p>The first player with <b>5 or more roads in one unbroken line</b> takes the longest road, worth 2 points. Branches do not count, only the longest single path.</p>
          <p>Someone with a longer line takes it from them. If it is a tie, the holder keeps it.</p>
          <p>Another player’s settlement or city${c.ex.cities ? ' or knight' : ''} on a corner in the middle of your road cuts it in two.</p>
          ${c.ex.seafarers ? '<p>Ships count together with roads when they join at your own settlement or city.</p>' : ''}${c.ex.caravans ? '<p>A road on the same edge as a camel counts as 2.</p>' : ''}` },
        { id: 'army', title: 'Largest army', html: (c) => (c.ex.cities ? '<p>There is no largest army in a game with Cities &amp; Knights.</p>' : `
          <p>The first player to have played <b>3 Knight cards</b> takes the largest army, worth 2 points. Someone who has played more takes it from them. If it is a tie, the holder keeps it.</p>
          <p>Knights still in your hand do not count.</p>`) },
        { id: 'winning', title: 'Winning the game', html: (c) => `
          <p>This game goes to <b>${c.win} points</b>. You win the moment you have them <b>on your own turn</b>.</p>
          <p>If you reach them on someone else’s turn, you win when your next turn begins, as long as you still have them.</p>
          ${c.ex.cities ? '' : '<p>Your secret victory point cards count, and are shown when you win.</p>'}` },
      ] },
      { id: 'board', title: 'The board', pages: [
        { id: 'view', title: 'Moving the view', html: (c) => (c.tv ? `
          <p>On your turn, press <b>Look around</b>. Your phone becomes a touchpad.</p>
          <ul><li>One finger turns the board.</li><li>Two fingers slide it, and spreading or pinching them zooms.</li><li>A double tap changes between the view from above and the tilted view.</li></ul>` : `
          <ul><li><b>Double-tap</b> the board to change between the view from above and the tilted view.</li><li><b>One finger</b> turns the board.</li><li><b>Two fingers</b> slide it, and spreading or pinching them zooms.</li></ul>
          <p>The tilted view faces the player whose turn it is.</p>`) },
        { id: 'away', title: 'If a phone drops out', html: () => `
          <p>The game carries on, and your cards are safe. Open the same page again and you are back in your seat. If the phone is not recognized, tap your name in the list.</p>
          <p>On your turn the others can wait for you, skip the turn, or let the computer play for you until you return.</p>` },
      ] },
    ],

    steps: [
      // ---- setting up
      { id: 'welcome', page: 'goal', title: 'Welcome to the island', urgent: true, when: (c) => c.setup,
        text: (c) => `The first player with ${c.v.win} victory points wins. Settlements are worth 1 and cities 2. You pay for them with the cards your land gives you.` },
      { id: 'first-spot', page: 'setup', title: 'Place your first settlement', urgent: true, when: (c) => c.mySetup && c.v.pieces.settlement === PIECES.settlement,
        did: fewer('settlement'),
        text: (c) => `${c.tv ? 'Slide your thumb to a corner and press Place, then do the same for a road beside it.' : 'Tap a glowing corner on the board, then a road beside it, then press Confirm.'} Corners by a 6, 8, 5 or 9 collect the most cards.` },
      { id: 'second-spot', page: 'setup', title: (c) => (c.ex.cities ? 'Place your city' : 'Place your second settlement'), urgent: true, when: (c) => c.mySetup && c.v.pieces.settlement < PIECES.settlement,
        did: (was, c) => was.setup && was.v.pieces.road === PIECES.road - 1 && c.v.pieces.road === PIECES.road - 2,
        text: 'This one pays you a card from each tile it touches. Look for the resources your first settlement does not have.' },

      // ---- what the game is waiting for
      { id: 'roll', page: 'roll', title: 'Your turn: roll the dice', urgent: true, when: (c) => c.v.options.roll && !c.needed,
        did: (was, c) => was.v.options.roll && !was.rolling && c.rolling, point: '#tray-roll',
        text: 'Drag the dice, shake them, and flick them up off the top. Everyone collects from the tiles with that number.' },
      { id: 'discard', page: 'seven', title: 'A 7: give back half', urgent: true, when: (c) => c.v.owe > 0, did: settled((c) => c.v.owe > 0),
        text: (c) => `A 7 was rolled while you held more than ${c.v.cities ? c.v.cities.limit : 7} cards. Keep the cards that finish what you plan to build next.` },
      { id: 'robber', page: 'robber-move', title: 'Move the robber', urgent: true, when: (c) => c.pend && c.pend.piece === 'robber', did: settled((c) => c.pend && c.pend.piece === 'robber'),
        text: (c) => `${place(c, 'tile')} That tile pays nobody while he is there. Then you steal a card from a player beside it.` },
      { id: 'steal', page: 'robber-move', title: 'Steal a card', urgent: true, when: (c) => c.v.mine && c.v.phase === 'steal', did: (was, c) => was.v.phase === 'steal' && was.v.mine && c.v.phase !== 'steal',
        text: 'Choose a player, then pick one of their face-down cards. You both find out which card it was.' },
      { id: 'answer', page: 'trade-answer', title: 'Someone wants to trade', urgent: true, when: (c) => c.offer,
        text: 'Accept, decline, or press Counter to ask for something different. You never have to trade.' },
      { id: 'free-roads', page: 'roads', title: 'Place your free roads', urgent: true, when: (c) => c.v.mine && c.v.phase === 'roadBuilding', did: settled((c) => c.v.mine && c.v.phase === 'roadBuilding'),
        text: (c) => `They cost nothing. ${place(c, 'edge')}` },

      // ---- your turn
      { id: 'hand', page: 'roll', title: 'These are your cards', when: (c) => c.idle && c.cards > 0,
        text: 'The cards at the top came from the tiles beside your buildings. You collect on every player’s roll, not just your own.' },
      { id: 'main', page: 'turn', title: 'Now trade and build', when: (c) => c.free, sheets: ['home', 'build', 'trade'],
        text: 'Do either one, in any order, as often as you can pay for it. When you have nothing left to do, end your turn.' },
      { id: 'build-city', page: 'cities', title: 'You can build a city', when: (c) => c.free && c.v.options.buildable.city, did: fewer('city'), sheets: ['home', 'build'], point: '[data-open="build"], [data-build="city"]',
        text: 'It replaces a settlement, is worth 2 points and collects 2 cards from each tile.' },
      { id: 'build-settlement', page: 'settlements', title: 'You can build a settlement', when: (c) => c.free && c.v.options.buildable.settlement, did: (was, c) => !was.setup && fewer('settlement')(was, c), sheets: ['home', 'build'], point: '[data-open="build"], [data-build="settlement"]',
        text: 'It is worth 1 point and collects cards from up to 3 more tiles.' },
      { id: 'build-road', page: 'roads', title: 'You can build a road', when: (c) => c.free && c.v.options.buildable.road, did: (was, c) => !was.setup && was.v.phase === 'main' && fewer('road')(was, c), sheets: ['home', 'build'], point: '[data-open="build"], [data-build="road"]',
        text: 'Roads lead to new corners. A settlement needs a corner at least two roads away from any other building.' },
      { id: 'buy-dev', page: 'dev-rules', title: 'You can buy a development card', when: (c) => c.free && c.v.options.buyDev && !c.ex.cities, did: (was, c) => c.v.newDevs.length > was.v.newDevs.length, sheets: ['home', 'build'], point: '[data-open="build"], [data-build="dev"]',
        text: 'It may be a Knight, a point or another useful surprise. You can play it from your next turn.' },
      { id: 'open-trade', page: 'trade-players', title: 'Missing a card? Trade for it', when: (c) => c.free && c.cards > 0, did: opened('trade'), point: '[data-open="trade"]',
        text: 'Press Trade to make the other players an offer, or to swap 4 of the same card with the bank.' },
      { id: 'trade-table', page: 'trade-players', title: 'Lay out your offer', when: (c) => c.free && !c.v.offers.length, sheets: ['trade'], did: (was, c) => c.v.offers.length > was.v.offers.length,
        text: 'Tap your cards at the top to give them, and tap the cards you want. Then pick who to ask, or pick the bank.' },
      { id: 'harbor', page: 'harbors', title: 'You have a harbor', when: (c) => c.free && Object.values(c.v.options.bankRates).some((n) => n < 4), sheets: ['home', 'trade'], point: '[data-open="trade"]',
        text: 'The bank gives you a better price now. The Trade screen shows it on each of your cards when the bank is picked.' },
      { id: 'too-many', page: 'seven', title: 'You hold a lot of cards', when: (c) => c.free && c.cards > (c.v.cities ? c.v.cities.limit : 7),
        text: (c) => `With more than ${c.v.cities ? c.v.cities.limit : 7} cards, a 7 costs you half of them. Build or trade before you end your turn if you can.` },
      { id: 'own-dev', page: 'dev-rules', title: 'You have a development card', when: (c) => c.free && c.v.options.playable.length > 0, did: (was, c) => was.v.options.playable.length > 0 && c.v.devs.length < was.v.devs.length, sheets: ['home', 'cards'], point: '[data-open="cards"]',
        text: 'Open Dev Cards and tap it to read or play it. You may play 1 on each of your turns.' },
      { id: 'longest', page: 'longest', title: 'Going for the longest road', when: (c) => c.free && PIECES.road - c.v.pieces.road >= 4,
        text: 'The first unbroken line of 5 roads is worth 2 points, until someone builds a longer one.' },
      { id: 'army', page: 'army', title: 'Going for the largest army', when: (c) => c.idle && !c.ex.cities && c.v.knights === 2,
        text: 'You have played 2 Knights. The first player to play 3 takes the largest army, worth 2 points.' },
      { id: 'end', page: 'turn', title: 'Finished? End your turn', last: true, when: (c) => c.free && c.v.options.endTurn, did: (was, c) => was.free && !c.v.mine, point: '[data-do="end"]',
        text: 'Cards you do not spend stay in your hand for your next turn.' },
      { id: 'waiting', page: 'turn', title: 'While you wait', last: true, when: (c) => c.idle && !c.v.mine,
        text: 'You still collect cards on other players’ rolls, and they may send you offers. Press ? at the top to look up any rule.' },
    ],
  });
})(this);
