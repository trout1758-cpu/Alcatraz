// Westbound — the playbook: every rule as short pages sorted into chapters (the ? on each phone),
// and the steps of the play-along tutorial, in three parts that can be switched on their own. No
// page code: pad/book.js draws it all and js/tutor.js decides which step a player sees. The format
// follows Settlers' (its js/playbook.js), without the expansions.
//
//   parts: [{ id, name,                          // name: its switch in Settings > Westbound tutorial
//     chapters: [{ id, title, pages: [{ id, title, html: (c) => '<p>…</p>' }] }],
//     sheets: { build: 'page-id' },              // the page for a screen opened from a tile
//     steps: [{ id, page, title, text, when, did, sheets, point, urgent, last }] }]
//
// A page's c: { tv, goods: how many win (null before a game), art(id): a picture from BUILDART,
// cost({ wood: 1 }): a row of card chips, devCards(): every card of the deck }.
//
// A step's title and text are words, or functions of c (see TUTOR.context for what c holds).
//   when(c)      the moment it is about
//   did(was, c)  the player just did it, so it needn't be said (again). Without one, "Got it" ends it.
//   sheets       where it may show: 'home' (the main tiles; the default), 'build', 'move', 'trade',
//                'cards', or 'card' (a card opened up to read)
//   point        a CSS selector for what glows on the phone meanwhile
//   urgent       the game is waiting for it: goes first, on any screen
//   last         only when nothing else is left to say
//
// Nothing here may mention a tablet or a TV (Nathan's wish): it is "the board".
(function (root) {
  'use strict';
  const RULES = root.RULES || require('./rules.js');
  const { COST, DECK, CARD, LIMIT, STRIDE, RAILS, MOST, FIRST, BANK, START, EVEN, GOODS } = RULES;

  // how to put a piece down, in the words both kinds of screen need
  const place = (c, one = 'spot') => (c.tv ? `Slide your thumb to move it to a glowing ${one}, then press Place.` : `Tap a glowing ${one} on the board, then press Confirm.`);
  // a `did` for something that must be settled: once it has been, it needn't be explained
  const settled = (when) => (was, c) => !!when(was) && !c.rolling && !when(c);
  const opened = (id) => (was, c) => was.sheet !== id && c.sheet === id;

  const WAYS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map((n) => [n, 6 - Math.abs(7 - n)]);
  const deckSize = Object.values(DECK).reduce((a, b) => a + b, 0);
  const piece = (c, art, name, cost, facts) => `<div class="bk-piece">${c.art(art)}<div><b>${name}</b>${c.cost(cost)}<small>${facts}</small></div></div>`;
  const goal = (c) => (c.goods ? `<b>${c.goods} goods</b>` : `all your goods (${GOODS.standard(4)} with four players, ${GOODS.standard(3)} with two or three, or ${GOODS.quick()} in a quick game)`);

  // what a player has, from their view
  const have = (c, kind) => c.v.units.filter((u) => u.kind === kind);
  const placed = (c) => FIRST + c.v.goods - 1 - c.v.cities; // cities on the board
  const pending = (c, kind) => !!c.pend && c.pend.piece === kind;
  const built = (kind) => (was, c) => !was.setup && have(c, kind).length > have(was, kind).length;
  // one of theirs went somewhere, or a settler turned into a city
  const moved = (kind) => (was, c) => have(was, kind).some((u) => { const x = c.v.units.find((y) => y.id === u.id); return !x || x.where !== u.where || x.left !== u.left; });
  const firstCity = (c) => c.mySetup && pending(c, 'city') && placed(c) < FIRST - 1;
  const lastCity = (c) => c.mySetup && pending(c, 'city') && placed(c) === FIRST - 1;
  const firstRail = (c) => c.mySetup && pending(c, 'rail');
  const outlaw = (c) => pending(c, 'outlaw');
  const track = (c) => c.v.mine && c.v.phase === 'track';
  const extra = (c) => c.v.mine && c.v.phase === 'extra';
  const canMove = (c, kind) => c.free && have(c, kind).some((u) => u.can);
  const playable = (c) => Object.values(c.v.options.cards).some((why) => !why);

  const parts = [{
    id: 'base',
    name: 'Turns and building',
    sheets: { build: 'costs' },
    chapters: [
      { id: 'start', title: 'Getting started', pages: [
        { id: 'goal', title: 'The goal', html: (c) => `
          <p>Be the first to deliver ${goal(c)} by train to other players’ cities.</p>
          <ol><li>Send <b>settlers</b> west to found new cities. Each one gives you another good to deliver.</li>
          <li>Lay <b>rails</b> from your cities toward everyone else’s.</li>
          <li>Run your <b>trains</b> along the rails and drop the goods off.</li></ol>
          <p>You pay for everything with resource cards. The tiles beside your cities give you those cards when their numbers are rolled.</p>` },
        { id: 'setup', title: 'Setting up', html: () => `
          <p>Everyone starts with <b>${FIRST} cities</b> in the East, 1 rail, 1 train and ${START.gold} gold. The host picks one of two ways in the lobby.</p>
          <ul><li><b>Placed for you:</b> everything is on the board already, and each player holds 3 cards. It is the one to pick for your first games.</li>
          <li><b>Choose your own:</b> players take turns placing 3 cities: in turn order, then backward, then in turn order again. Your third city pays you a card for each tile it touches. Then, going backward, everyone lays a rail beside one of their cities, and their train starts there.</li></ul>
          <p>There are always ${START.cities} cities at the start. With two or three players some belong to nobody, and anyone can deliver to those.</p>
          <h4>Choosing a city</h4>
          <ul><li>Look for tiles with <b>6, 8, 5 and 9</b>. They are rolled most often.</li>
          <li>Try to touch many different resources across your three cities.</li>
          <li>Numbers 9, 10 and 11 in the East may move away later in the game.</li></ul>` },
        { id: 'turn', title: 'Your turn', html: () => `
          <ol><li><b>Roll the dice.</b> Every player collects from the tiles with that number.</li>
          <li><b>Trade, build and move</b>, in any order and as often as you can pay for it.</li>
          <li><b>End your turn.</b> Then each other player may build before the next turn starts.</li></ol>
          <p>You may also play 1 development card, before or after you roll.</p>
          <p>On other players’ turns you still collect cards when your numbers come up, and you can answer their trade offers.</p>` },
        { id: 'phone', title: 'The buttons on your phone', html: (c) => `
          <p>Your cards and gold are always at the top. Nobody else sees your cards. Under them are the goods you have delivered and the goods ready to go.</p>
          <ul><li><b>Build</b> shows everything you can build, its cost and how many you have left. Hollow cards in a cost are the ones you are missing. Tap a gray item to see why it is not available.</li>
          <li><b>Move</b> lists your trains and settlers, and where each one is.</li>
          <li><b>Trade</b> opens the trading table, for other players and the bank.</li>
          <li><b>Cards</b> holds your development cards. Tap one to read or play it.</li>
          <li><b>End turn</b> finishes your turn.</li>
          ${c.tv ? '<li><b>Look around</b> moves the view of the board.</li>' : ''}
          <li><b>?</b> opens this playbook at any time, on any player’s turn.</li></ul>` },
      ] },
      { id: 'dice', title: 'Resources and dice', pages: [
        { id: 'resources', title: 'The five resources', html: () => `
          <p>Each kind of land gives one kind of card.</p>
          <table class="bk-table"><tr><th>Land</th><th>Card</th><th>Used for</th></tr>
          <tr><td>Forest</td><td>🌲 Lumber</td><td>Rails, settlers, trains</td></tr>
          <tr><td>Mountains</td><td>⛏️ Ore</td><td>Rails, trains</td></tr>
          <tr><td>Hills</td><td>🪨 Coal</td><td>Trains, moving them, cards</td></tr>
          <tr><td>Fields</td><td>🌾 Grain</td><td>Settlers, moving them</td></tr>
          <tr><td>Pasture</td><td>🐄 Cattle</td><td>Settlers, cards</td></tr>
          <tr><td>Desert</td><td>Nothing</td><td></td></tr></table>
          <p>🪙 Gold is separate. It pays for other players’ rails and buys cards from the bank.</p>` },
        { id: 'roll', title: 'Rolling the dice', html: () => `
          <p>Drag the dice on your phone, shake them, and flick them up off the top. Or tap the small button to roll.</p>
          <p>Every tile with that number pays <b>1 card to each city</b> touching it, whoever rolled. The cards are dealt for you. A tile with the outlaw on it pays nobody.</p>
          <p>If a roll pays you no cards, you get <b>1 gold</b> instead.</p>
          <p>A <b>7</b> pays nobody at all. It brings the outlaw instead.</p>` },
        { id: 'odds', title: 'Which numbers come up', html: () => `
          <p>Two dice can land 36 ways. This is how many of them make each number.</p>
          <div class="bk-odds">${WAYS.map(([n, w]) => `<span class="${w === 5 ? 'hot' : ''}"><i style="height:${w * 15}px"></i><b>${n}</b><small>${w}</small></span>`).join('')}</div>
          <p>A 6 or an 8 comes up about once in 7 rolls each. A 2 or a 12 comes up about once in 36. A 7 has 6 ways, more than any other number, and no tile carries it.</p>` },
        { id: 'bank', title: 'When the bank runs out', html: () => `
          <p>The bank holds <b>${BANK}</b> cards of each resource. Cards that players spend go back to it.</p>
          <p>If a roll owes more of a resource than the bank has left, nobody receives that resource.</p>` },
      ] },
      { id: 'building', title: 'Building', pages: [
        { id: 'costs', title: 'What everything costs', html: (c) => `
          ${piece(c, 'rail', 'Rail', COST.rail, `You have ${RAILS}`)}
          ${piece(c, 'settler', 'Settler', COST.settler, `Up to ${MOST} on the board at once`)}
          ${piece(c, 'train', 'Train', COST.train, `Up to ${MOST} on the board at once`)}
          ${piece(c, 'dev', 'Development card', COST.dev, `${deckSize} in the deck`)}
          <p>Moving costs cards too: 1 🌾 grain for a settler and 1 🪨 coal for a train, for each ${STRIDE} spots.</p>` },
        { id: 'between', title: 'Building between turns', html: () => `
          <p>When a player ends their turn, each other player in order may build and buy development cards.</p>
          <p>You can’t trade, move, or play cards then. Press <b>Done building</b> when you are finished. You are passed over if you can’t pay for anything, or if you do nothing for 30 seconds.</p>` },
      ] },
      { id: 'outlaw', title: 'The outlaw', pages: [
        { id: 'seven', title: 'When a 7 is rolled', html: () => `
          <ol><li>Nobody collects cards.</li>
          <li>Anyone with <b>more than ${LIMIT} cards</b> gives back half, rounded down. Gold does not count, and you choose which cards to give.</li>
          <li>The player who rolled moves the outlaw, then steals a card.</li></ol>` },
        { id: 'outlaw-move', title: 'Moving the outlaw', html: () => `
          <p>Put the outlaw on any other tile with a number. That tile pays nobody until the outlaw moves again.</p>
          <p>Then pick a player with a city on that tile, and take one of their face-down cards. The Cavalry card moves the outlaw too.</p>` },
      ] },
    ],
    steps: [
      { id: 'welcome', page: 'goal', title: 'Welcome to the railroad race', urgent: true, when: (c) => c.v.phase !== 'over',
        text: (c) => `Be the first to deliver ${c.v.goods} goods by train to other players’ cities. Every new city you found gives you one more good to send.` },
      // ---- setting up
      { id: 'first-city', page: 'setup', title: 'Place a starting city', urgent: true, when: firstCity, did: (was, c) => firstCity(was) && placed(c) > placed(was),
        text: (c) => `${place(c, 'city spot')} Spots by a 6, 8, 5 or 9 collect the most cards.` },
      { id: 'third-city', page: 'setup', title: 'Place your third city', urgent: true, when: lastCity, did: (was, c) => lastCity(was) && placed(c) > placed(was),
        text: 'This one pays you a card from each tile it touches. Look for the resources your other two cities do not have.' },
      { id: 'first-rail', page: 'setup', title: 'Lay your first rail', urgent: true, when: firstRail, did: (was, c) => firstRail(was) && c.v.rails < was.v.rails,
        text: 'Start beside one of your cities, and point it toward another player’s city. Your first train waits there.' },
      // ---- what the game is waiting for
      { id: 'roll', page: 'roll', title: 'Your turn: roll the dice', urgent: true, when: (c) => c.v.options.roll && !c.needed && !['cards', 'card'].includes(c.sheet),
        did: (was, c) => was.v.options.roll && !was.rolling && c.rolling, point: '#tray-roll',
        text: 'Drag the dice, shake them, and flick them up off the top. Everyone collects from the tiles with that number.' },
      { id: 'discard', page: 'seven', title: 'A 7: give back half', urgent: true, when: (c) => c.v.owe > 0, did: settled((c) => c.v.owe > 0),
        text: `A 7 was rolled while you held more than ${LIMIT} cards. Keep the cards that pay for what you plan to do next.` },
      { id: 'outlaw', page: 'outlaw-move', title: 'Move the outlaw', urgent: true, when: outlaw, did: settled(outlaw),
        text: (c) => `${place(c, 'tile')} That tile pays nobody while the outlaw is there. Then you steal a card from a player beside it.` },
      { id: 'steal', page: 'outlaw-move', title: 'Steal a card', urgent: true, when: (c) => c.v.mine && c.v.phase === 'steal', did: settled((c) => c.v.mine && c.v.phase === 'steal'),
        text: 'Choose a player, then pick one of their face-down cards.' },
      { id: 'between', page: 'between', title: 'You may build now', urgent: true, when: extra, point: '[data-open="build"], [data-do="pass"]',
        text: 'After another player’s turn, everyone else may build and buy cards. Press Done building when you are finished.' },
      // ---- your turn
      { id: 'hand', page: 'roll', title: 'These are your cards', when: (c) => c.idle && c.cards > 0,
        text: 'They come from the tiles beside your cities. You collect on every player’s roll, not just your own.' },
      { id: 'main', page: 'turn', title: 'Now trade, build and move', when: (c) => c.free, sheets: ['home', 'build', 'move', 'trade'],
        text: 'Do them in any order, as often as you can pay for it. When you have nothing left to do, end your turn.' },
      { id: 'too-many', page: 'seven', title: 'You hold a lot of cards', when: (c) => c.free && c.cards > LIMIT,
        text: `With more than ${LIMIT} cards, a 7 costs you half of them. Build, move or trade before you end your turn if you can.` },
      { id: 'end', page: 'turn', title: 'Finished? End your turn', last: true, when: (c) => c.free && c.v.options.endTurn, did: (was, c) => was.free && !c.v.mine, point: '[data-do="end"]',
        text: 'Cards you do not spend stay in your hand for your next turn.' },
      { id: 'waiting', page: 'turn', title: 'While you wait', last: true, when: (c) => c.idle && !c.v.mine,
        text: 'You still collect cards on other players’ rolls, and they may send you offers. Press ? at the top to look up any rule.' },
    ],
  }, {
    id: 'rails',
    name: 'Settlers, rails and trains',
    sheets: { move: 'moving', rebuild: 'trains' },
    chapters: [
      { id: 'west', title: 'Settlers and new cities', pages: [
        { id: 'settlers', title: 'Settlers', html: (c) => `
          ${piece(c, 'settler', 'Settler', COST.settler, `Up to ${MOST} on the board at once`)}
          <p>A settler starts at one of your cities and walks along the sides of the tiles. It needs no rails.</p>
          <ul><li>Each 🌾 grain takes it up to <b>${STRIDE} spots</b>. Spend more to go farther.</li>
          <li>Steps you pay for and do not use are lost.</li>
          <li>It can pass other players’ cities, but can’t stop on one. Two settlers can’t share a spot.</li></ul>` },
        { id: 'found', title: 'Founding a city', html: () => `
          <p>When your settler stops on an open city spot, it becomes your city. You get:</p>
          <ul><li><b>1 more good</b> to deliver, until you have all the goods you need.</li>
          <li>The <b>gold</b> drawn beside the city’s name, if there is any. The far West pays the most.</li>
          <li>Cards from the tiles it touches, from then on.</li></ul>
          <p>When the last open spot is taken, everyone gets the rest of their goods at once.</p>` },
        { id: 'tokens', title: 'The numbers move west', html: () => `
          <p>Many western tiles have no number at first, so they pay nothing.</p>
          <p>When a city is founded beside one, a number moves there from the East. It is always the <b>easternmost</b> of the movable 9s, 10s and 11s, and the tile it leaves stops paying.</p>
          <p>So new cities in the West earn more as the game goes on, and some eastern ones earn less.</p>` },
      ] },
      { id: 'railroad', title: 'Rails and trains', pages: [
        { id: 'laying', title: 'Laying rails', html: (c) => `
          ${piece(c, 'rail', 'Rail', COST.rail, `You have ${RAILS}`)}
          <p>A rail goes on the side of a tile. It starts at one of your cities or continues your own track, and each side holds one rail.</p>
          <p><b>Train tracks on the board:</b> some sides are marked with a track. Lay a rail on one and you may lay another beside it for free.</p>` },
        { id: 'links', title: 'Connecting cities', html: () => `
          <p>The first time a city is joined to another by rail, everyone whose rails are on the way earns <b>1 gold for each of their rails</b>.</p>
          <p>It does not matter whose cities they are, and city spots that are still open count too.</p>` },
        { id: 'trains', title: 'Trains', html: (c) => `
          ${piece(c, 'train', 'Train', COST.train, `Up to ${MOST} on the board at once`)}
          <p>A new train starts at one of your cities that has a rail of yours beside it.</p>
          <p>With both trains on the board you can pay for one again. It is taken off and starts from another of your cities.</p>` },
        { id: 'moving', title: 'Moving trains', html: () => `
          <ul><li>Trains go only along rails, but they can use <b>anyone’s</b>.</li>
          <li>Each 🪨 coal takes a train up to <b>${STRIDE} spots</b>. It can stop, deliver, and use the rest later in the same turn.</li>
          <li>Using another player’s rails costs <b>1 gold</b> to that player, once a turn for each train.</li></ul>
          <p>Press <b>Move</b>, pick a train or settler, and choose where it goes. You see the price before you agree to it.</p>` },
        { id: 'deliver', title: 'Delivering goods', html: (c) => `
          <p>When your train reaches a city that isn’t yours, it drops a good off by itself. It can even do it on the way through.</p>
          <ul><li>You need a good that is <b>ready</b>. The number is under your cards.</li>
          <li>Each city takes <b>1 good</b> in the whole game, from any player. A small crate by its name shows that it has one.</li>
          <li>Cities that belong to nobody count too.</li></ul>
          <p>The first player to deliver ${goal(c)} wins.</p>
          <p>If you have all your goods and every city already holds one, cities take a second, so a game can always be finished.</p>` },
      ] },
    ],
    steps: [
      { id: 'free-rails', page: 'laying', title: 'Lay your free rail', urgent: true, when: track, did: settled(track),
        text: (c) => `It costs nothing. ${place(c, 'side')} Rails on a marked track, and the Engineer card, give you these.` },
      { id: 'pick-move', page: 'moving', title: 'Choose where it goes', urgent: true, when: (c) => pending(c, 'move'), did: (was, c) => pending(was, 'move') && !c.pend,
        text: (c) => `${place(c)} Each ${c.pend && c.pend.what === 'train' ? 'coal' : 'grain'} pays for ${STRIDE} spots, and you can cancel for free.` },
      { id: 'goods', page: 'deliver', title: 'You have a good to deliver', when: (c) => c.idle && c.v.ready > 0 && !c.v.delivered,
        text: 'Under your cards you see how many goods are ready. Take one by train to a city that isn’t yours, and it is dropped off by itself.' },
      { id: 'delivered', page: 'deliver', title: 'Your first delivery', when: (c) => c.idle && c.v.delivered > 0,
        text: 'Each city takes only 1 good in the whole game, so plan a route to the next one. A small crate marks the cities that are full.' },
      { id: 'founded', page: 'found', title: 'You founded a city', when: (c) => c.idle && placed(c) > FIRST,
        text: 'It gives you 1 more good and collects cards from its tiles. In the West, it can also bring a number over from the East.' },
      { id: 'move-train', page: 'moving', title: 'Your train can move', when: (c) => canMove(c, 'train'), did: moved('train'), sheets: ['home', 'move'], point: '[data-open="move"]',
        text: `Each coal takes it up to ${STRIDE} spots along the rails. Using another player’s rails costs you 1 gold.` },
      { id: 'move-settler', page: 'settlers', title: 'Your settler can move', when: (c) => canMove(c, 'settler'), did: moved('settler'), sheets: ['home', 'move'], point: '[data-open="move"]',
        text: `Each grain takes it up to ${STRIDE} spots, with or without rails. Stop on an open city spot to found a city there.` },
      { id: 'build-settler', page: 'settlers', title: 'You can build a settler', when: (c) => c.free && c.v.options.build.settler, did: built('settler'), sheets: ['home', 'build'], point: '[data-open="build"], [data-build="settler"]',
        text: 'It starts at one of your cities and walks to an open city spot. The new city gives you another good to deliver.' },
      { id: 'build-rail', page: 'laying', title: 'You can lay a rail', when: (c) => c.free && c.v.options.build.rail, did: (was, c) => was.v.mine && was.v.phase === 'main' && c.v.rails < was.v.rails, sheets: ['home', 'build'], point: '[data-open="build"], [data-build="rail"]',
        text: 'Build toward cities that are not yours. The first time rails join two cities, each rail on the way earns its owner 1 gold.' },
      { id: 'build-train', page: 'trains', title: 'You can build a second train', when: (c) => c.free && c.v.options.build.train && have(c, 'train').length === 1, did: built('train'), sheets: ['home', 'build'], point: '[data-open="build"], [data-build="train"]',
        text: 'Two trains can deliver in different parts of the country. It starts at a city of yours with a rail beside it.' },
      { id: 'no-goods', page: 'found', title: 'No goods are ready', when: (c) => c.idle && c.v.ready === 0 && c.v.delivered > 0 && c.v.delivered < c.v.goods,
        text: 'Found another city to get your next good. A settler that stops on an open city spot does it.' },
      { id: 'nearly', page: 'deliver', title: 'One good to go', when: (c) => c.idle && c.v.goods - c.v.delivered === 1,
        text: 'Your next delivery wins the game. Plan the shortest way to a city without a crate.' },
    ],
  }, {
    id: 'cards',
    name: 'Trading and cards',
    sheets: { trade: 'trade-players', cards: 'dev-rules', card: 'dev-rules' },
    chapters: [
      { id: 'trading', title: 'Trading and gold', pages: [
        { id: 'trade-players', title: 'With other players', html: () => `
          <p>On your turn, after rolling, you can offer cards and gold to anyone.</p>
          <ol><li>Press <b>Trade</b>.</li><li>Tap your own cards at the top to give them. Then choose the cards you want.</li><li>Pick who to ask, and send the offer.</li>
          <li>When someone accepts, choose who to trade with.</li></ol>
          <p>Players trade only with the player whose turn it is.</p>` },
        { id: 'trade-answer', title: 'Answering an offer', html: () => `
          <p>An offer opens on your phone. Accept it, decline it, or press <b>Counter</b> to ask for something else.</p>
          <p>Accepting is not the end of it: the player whose turn it is picks who to trade with.</p>` },
        { id: 'trade-bank', title: 'With the bank', html: () => `
          <ul><li><b>${EVEN.res} of the same card</b> for 1 card of your choice or 1 gold.</li>
          <li><b>${EVEN.gold} gold</b> for 1 card of your choice, up to ${EVEN.times} times a turn.</li></ul>
          <p>Open <b>Trade</b> and pick the bank. You can do this on your own turn, after rolling.</p>` },
        { id: 'gold', title: 'Gold', html: () => `
          <p>Everyone starts with ${START.gold} gold. You earn more when:</p>
          <ul><li>a roll pays you no cards (1 gold)</li>
          <li>your rails help connect a city (1 for each rail)</li>
          <li>another player’s train uses your rails (1 gold)</li>
          <li>you found a city that shows gold beside its name</li>
          <li>you play a Cavalry, Cattle Drive or Scout card</li></ul>
          <p>Spend it on other players’ rails, at the bank, or in trades. A 7 never takes it, and the outlaw can’t steal it.</p>` },
      ] },
      { id: 'dev', title: 'Development cards', pages: [
        { id: 'dev-rules', title: 'Buying and playing cards', html: (c) => `
          ${piece(c, 'dev', 'Development card', COST.dev, `${deckSize} in the deck`)}
          <ul><li>You may play <b>1 card on each of your turns</b>, before or after the roll.</li>
          <li>You can’t play a card on the turn you bought it.</li>
          <li>Used cards are shuffled into a new deck when it runs out.</li></ul>
          <p>Your cards are secret. Open <b>Cards</b> and tap one to read or play it.</p>` },
        { id: 'dev-list', title: 'Every card', html: (c) => c.devCards() },
      ] },
    ],
    steps: [
      { id: 'answer', page: 'trade-answer', title: 'Someone wants to trade', urgent: true, when: (c) => c.offer,
        text: 'Accept, decline, or press Counter to ask for something different. You never have to trade.' },
      { id: 'open-trade', page: 'trade-players', title: 'Missing a card? Trade for it', when: (c) => c.free && c.cards > 0, did: opened('trade'), point: '[data-open="trade"]',
        text: `Press Trade to make the other players an offer, or to swap ${EVEN.res} of the same card with the bank.` },
      { id: 'trade-table', page: 'trade-players', title: 'Lay out your offer', when: (c) => c.free && !c.v.offers.length, sheets: ['trade'], did: (was, c) => c.v.offers.length > was.v.offers.length,
        text: 'Tap your cards at the top to give them, and tap the cards you want. Then pick who to ask, or pick the bank.' },
      { id: 'gold', page: 'gold', title: 'What your gold is for', when: (c) => c.free && c.v.hand.gold >= EVEN.gold, sheets: ['home', 'trade'],
        text: `It pays for using other players’ rails. The bank also gives you any card for ${EVEN.gold} gold, twice a turn.` },
      { id: 'buy-dev', page: 'dev-rules', title: 'You can buy a development card', when: (c) => c.free && c.v.options.buyDev, did: (was, c) => c.v.newDevs.length > was.v.newDevs.length, sheets: ['home', 'build'], point: '[data-open="build"], [data-build="dev"]',
        text: 'It may bring free rails, free travel, gold or the cavalry. You can play it from your next turn.' },
      { id: 'own-dev', page: 'dev-rules', title: 'You have a card to play', when: (c) => c.free && playable(c), did: (was, c) => playable(was) && c.v.devs.length < was.v.devs.length, sheets: ['home', 'cards'], point: '[data-open="cards"]',
        text: 'Open Cards and tap it to read or play it. You may play 1 on each of your turns.' },
    ],
  }];

  const chapters = () => parts.flatMap((p) => p.chapters.map((ch) => Object.assign({ part: p.id }, ch)));
  const page = (id) => { const ch = chapters().find((x) => x.pages.some((q) => q.id === id)); return ch ? Object.assign({ chapter: ch.id }, ch.pages.find((q) => q.id === id)) : null; };
  const steps = () => parts.flatMap((p) => p.steps.map((s) => Object.assign({ part: p.id }, s)));
  const sheetPage = (sheet) => { const p = parts.find((x) => x.sheets[sheet]); return p ? p.sheets[sheet] : null; };

  const PLAYBOOK = { parts, chapters, page, steps, sheetPage };
  if (typeof module === 'object' && module.exports) module.exports = PLAYBOOK;
  else root.PLAYBOOK = PLAYBOOK;
})(this);
