# Settlers

*Part of the [Harris Party Pack](../../README.md).*

A tabletop island trading game for **2 to 4 players** (or **5 or 6** with the **Expansion**, or out at sea with **Seafarers**), using the classic base rules for building on a hex-tile island. The tablet lies **flat in the middle of the table** and shows a 3D island everyone builds on. **Your phone is your hand of cards**: nobody else can see what you hold.

## Setting up the table

1. Lay the tablet flat where everyone can reach it, open the pack and pick **Settlers**, then press **Play**.
2. Phones scan the QR code in the lobby, type a name and tap **Join**. Each person's name tag appears on an edge of the tablet.
3. **Drag each name tag to where that person is sitting.** The order around the table is the turn order, the dice fly in from your side, and your badge faces you.
4. **Game** picks what's played: **The island**, or [Westbound](westbound.md), a railroad race with its own board and rules. Phones that already joined follow along. The rest of this page is about the island.
5. Choose the options: **Board** (random, or the beginner layout), **Numbers** (random, or laid in a spiral), **Expansions** (a dropdown of boxes to tick, see below) and **Turn timer** (off, 60, 90 or 120 seconds).
6. **Add CPU** fills an empty seat (you need 2 to 4 players, or up to 6 with the Expansion). CPUs play their own turns and answer trade offers, but never make offers.
7. Press **Start** on the tablet. The first person who joined (the host) can also start from their phone.

## Playing

- **Your badge** sits on your edge of the tablet: your points, how many cards and development cards you hold, and the longest road / largest army if you have them. It glows on your turn.
- **Roll** by picking up the dice on your phone: drag them around, give them a shake, and flick them up off the top of the screen. They tumble onto the tablet from your side. (There's a small **Or tap to roll** button too.) What each player earns floats up from their badge.
- **Setting up:** on your setup turns, tap a glowing corner for your settlement, then one of the glowing roads next to it, and press **Confirm** once on your phone for both. **Clear spot** lets you pick a different corner.
- **Your phone** keeps your resource cards across the top at all times. Under them, side by side, are **Build**, **Trade** and **Dev Cards** (two by two with **Fish**, with Fishermen), and **End turn** on its own at the bottom. A tile changes the middle of the screen to that action; the arrow goes back.
- **Build** lists everything you can build in two columns, each with a picture of the real 3D piece in your color, what it costs (hollow resources are ones you're short of), the points it's worth and how many you have left. Tap one and its spots glow on the tablet: tap a spot (a see-through piece appears), then press **Confirm** on your phone. The cards are taken for you. Anyone can tap the tablet, but only your own phone can confirm.
- **Trade** by laying cards on a table with two sides, *You give* and *You get*. Tap your own cards at the top to give them, tap **Cards you want** to ask for them, and tap a card on the table to take it back. Then pick who to trade with:
  - *Players* (everyone, until you untap some): **Send offer** puts it on their phones and over your badge on the tablet. They **Accept**, **Decline**, or **Counter** by changing the cards on the same table. The answers come in under your offer; press **Trade** next to the one you like, which ends that round of offers. If everyone declines, **Change offer** brings your cards back to the table.
  - *Bank*: each of your cards shows its price (4:1, or 3:1 / 2:1 at a harbor you've built on), and one tap lays the whole price. With Rivers or Fishermen, **Pay 2** coins or **Pay 4** fish buys a card the same way.
- **The robber:** on a 7, anyone with more than 7 cards picks half to give back on their phone. The roller taps a tile on the tablet to move the robber, confirms, then picks who to take from (with how many cards they hold) and taps one of their face-down cards.
- **Development cards:** buy them on the **Build** screen; a new one turns over in front of you. The **Dev Cards** screen shows your cards in two columns, with how many you hold of each. **Tap a card** to bring it to the middle, read it in full and **Play** it, or see why it can't be played now (one per turn, not the turn you bought it). A knight can be played before you roll. A card someone plays is laid by their badge on the tablet for a few seconds.
- **Phones wait for the dice:** nobody's phone shows what was rolled (or the cards it earned) until the dice land on the tablet. After a steal, the thief and the victim are each told which card it was.
- **A greyed-out build tile** tells you why when you tap it (not enough cards, or no legal spot yet).
- First to **10 points** on their own turn wins (or the number set as **Points to win** in the lobby).

## Expansions

**Points to win** in the lobby starts at the usual number (10, plus whatever the ticked expansions add). Any number from 5 to 50 can be picked (`RULES.GOAL`): tap the number for a list, or use − and +. A picked number (`T.opts.goal`) stays put when expansions are ticked. High targets may never be reached: without expansions one player can hold 22 points at most.

Expansions are boxes to tick in the lobby's **Expansions** dropdown. So far there are ten:

- **Expansion** (id `fiveSix`). For 2 to 6 players. Turns on by itself when a fifth player sits down (and can't be unticked while more than 4 are seated); it can also be ticked for 2 to 4 players who want the big island. The island has **30 tiles in rows of 3-4-5-6-5-4-3** with two deserts, 28 number tokens and **11 harbors**; the bank holds **24** of each card and there are **34** development cards (6 more knights, and one more road building, year of plenty and monopoly). After each turn there's a **building window** of about 10 seconds, but only if someone can use it: everyone except the player whose turn just ended who can afford a **settlement, a city or a development card** may build it, **all at the same time**. Roads and ships wait for your own turn, since building them could cut off someone's path. Pick on your phone as usual, tap the spot on the tablet (each person's see-through piece is in their own colour; a tap goes to whoever's piece can go there), then Confirm. The badges of those who may build glow and count down. Your phone offers **Skip, I don't want to build** (it becomes **Done building** once you've built something); the window closes the moment everyone in it has skipped or finished, or nobody is left who can build, or when the time runs out (a spot already picked keeps it open up to 10 more seconds for its Confirm). Nobody wins in the window: you win as soon as your own turn comes round. The badge's **Done building** takes an away player out of the window.

- **Seafarers.** The usual island sits in **open sea**, 9 tiles across and 7 deep, with **fog banks** over 14 tiles round it: four islets of three in the corners and one tile at each end of the middle row. You set up on the home island as usual, and **12 points** win. **With the Expansion** too, it's the big island out at sea: a ring of open water round it, then a second ring with the fog islets in the same places (70 tiles in all), with the 5–6 player bank, deck and building window (ships wait for your own turn, like roads).
  - **Ships** (🌲 wood + 🐑 wool, 15 each) are roads on the water: they go on any edge with water on one side (the board's rim counts as water), out from a coastal settlement or city or from the end of your own ships. A line of roads and a line of ships only join at your own settlement or city, both for building and for the **longest trade route** (roads and ships counted together, still "Longest road" on the badge).
  - **Move ship:** once on your turn, one ship at the open end of a line (not built this turn, not beside the pirate) can sail to any other spot a new ship could go. Tap **Move ship** on the Build screen, tap a glowing ship on the tablet, tap where it goes, Confirm.
  - **The fog:** a road or ship touching a fog tile turns it over, with a **"Land ho!"** cutscene: the clouds blow away and the tile rises out of the sea. Under the fog are 2 forests, 2 pastures, 2 fields, 1 hills, 2 mountains, **2 gold fields** and 3 open sea, in random order, with number tokens 3 4 4 5 5 6 8 9 10 10 11. Land pays its finder one card of it (gold: one card of their choice); open sea pays nothing.
  - **Gold fields** pay any resource: when one comes up, each player with a building on it picks their cards on their phone (1 per settlement, 2 per city) before the turn goes on. A phone that's away has them picked after 30 seconds.
  - **The pirate:** on a 7 (or a knight), tap a land tile for the robber or a sea tile for the **pirate**. He starts off the board, sails in with a cutscene, darkens his tile, blocks building and moving ships on its six edges, and robs someone with a ship there.
  - **New islands:** your first settlement on each island other than the home island is worth **2 more points** (a banner says so; the badge's points include it).
  - Road building can place ships too (**Place a ship instead** on the phone). CPUs sail toward the fog and new coasts and pick gold, but leave the pirate alone and never move ships.

- **Traders & Barbarians.** Five small expansions, our own simplified takes, each its own box. They all happen on the home island. The points to win are 10 (12 with Seafarers) plus 1 for each of Caravans, Barbarian raids and Harbormaster (`RULES.winFor`).
  - **Fishermen:** six **fishing grounds** on the coast between the harbors (eight on the big island), each with a number, pay the three corners along them; a **lake** takes the desert's place and pays on 2, 3, 11 and 12 (unless the robber is there). A settlement catches 1 to 3 fish, a city twice. After rolling, **Fish** on the phone spends them: 2 send the robber home, 3 take a random card from a player, 4 take any card from the bank, 5 build a free road (or ship), 7 a development card. One catch is the **old boot**: its holder needs 1 more point to win, and can give it to anyone with at least as many points.
  - **Rivers:** two rivers (three on the big island) run from a spring to the sea. Only a **bridge** (1 wood, 2 brick, 3 each) can go where a river crosses an edge; it counts as a road. A road or settlement on a river tile earns 1 **coin**, a bridge 3. On the Trade screen 2 coins buy any card, twice a turn. The **richest** player (3 coins or more, ties stay put) has 1 point.
  - **Caravans:** three trails leave the desert (or the lake). Whoever builds a settlement or city places a **camel** at the end of one. A road beside a camel counts double for the longest road; a building between two camels is worth 1 more point. The original's bidding for each camel is left out to keep turns quick.
  - **Barbarian raids:** each new settlement or city (after setup) and each 7 lands a **raider** on a random coast tile. Two on a tile stop it paying. **Fight raiders** on the Build screen (1 wool, 1 ore) captures one beside your buildings; every 3 captured are worth a point.
  - **Harbormaster:** harbor settlements count 1, cities 2. The first to 3 gets 2 points, and keeps them until someone has more.

- **Cities & Knights** (id `cities`). All its rules are in `js/cities.js`. The usual target is 13 points. Each player starts with a settlement and a city.
  - **Commodities:** a city on forest, pasture or mountains earns 1 resource and 1 commodity (paper, cloth or coin) in place of 2 resources.
  - **Upgrades:** three tracks (Trade for cloth, Politics for coin, Science for paper) of five levels. Level 3 gives a power: trade commodities 2:1, strengthen knights to strength 3, or take any resource when a roll pays you nothing. The first player at level 4 puts the **metropolis** on a city (2 points); the first at level 5 can take it.
  - **Three dice:** the event die shows a ship, or a track's color. On a color, everyone whose level on that track is high enough for the red die draws a **progress card**. Hands hold 4. The 25 kinds replace development cards, and there is no largest army.
  - **Knights** (1 wool, 1 ore) stand on corners. Activate one (1 grain) to have it defend the island, move, displace a weaker knight or chase the robber away. Six per player, two of each strength.
  - **Barbarians:** seven ship rolls bring the fleet in. Their strength is the number of cities; the knights' is the total strength of the active ones. If the island holds, the strongest defender earns a point (tied defenders each draw a card). If not, whoever gave least loses a city. A metropolis is safe. The robber stays put until the first attack.
  - **City walls** (2 brick, 3 per player) raise the hand limit on a 7 by 2 each.
  - Our simplifications: the Deserter takes the victim's weakest knight, Commercial Harbor asks opponents in seat order, and knights are only hired and moved on your own turn.

- **Explorers** (id `explorers`). Our own take on exploring by ship; all its rules are in `js/explorers.js`, whose header lists them. The home island lies between two wide stretches of fog (73 tiles; 104 with the Expansion). 17 points win. Harbors and Longest road stay. There is no robber, there are no development cards, and cities only come with Cities & Knights.
  - **Ports** (2 grain, 2 ore) replace a settlement on the coast: 2 points. Everyone starts with one, and a **caravel** beside it with a **settler** aboard.
  - **Caravels** (wood, wool; 3 each) sail 3 tiles a turn; 1 wool gives the whole fleet 2 more that turn. Sailing into fog turns the tile over and ends that caravel's turn. Two places in the hold: a settler fills both, a crew, a catch or a sack of spice takes one.
  - **Pirate lairs** fall to the third crew ashore: 2 points for the most crews, 1 for the others there, 2 coins a crew, and the tile becomes a gold field.
  - **Spice villages** take one crew from each player, for a faster fleet and a sack of spice (2 points at a port of your own).
  - **Fish shoals** have a catch when found and whenever their number comes up (1 point at a port of your own).
  - Everyone has their own **pirate**, under a sail in their color (`s.pirates`). A 7 sends the roller's to any water tile, where it robs a caravel or port. Anyone else pays its owner 1 coin to sail onto that tile. A crew beside it drives it off for 2 coins.
  - **Missions** (`LEADS`): 3 catches, 2 sacks of spice or 3 points from lairs, whoever is first, is worth 1 more point until someone has more.
  - A roll that pays you no card pays 1 **coin**; 2 coins buy a card, twice a turn (the same purse as Rivers).
- **Friendly Robber** (id `friendly`). The robber and the pirate can't go beside a player who still has only their starting points (2, or 3 with Cities & Knights).

Expansions stack: each one should work with the others ticked, the bigger island included (Seafarers picks its board from `BOARD.graph('sea')` or `'bigsea'`).

**Adding an expansion:** add it to `RULES.EXPANSIONS` in `js/rules.js` (id, name, blurb); the lobby dropdown lists it, `T.opts.expansions[id]` holds the tick, and `RULES.newGame` gets it in `opts.expansions`. The game remembers its expansions in `state.expansions`. If it hands out points, add it to `RULES.winFor`. Give it a chapter and tutorial steps in `js/playbook/` (a test checks that every expansion has them). The last tests in `test/settlers/variants.test.js` play every combination with CPUs.

## The tablet

- Two views: the **eagle's eye** from straight above, and the **tilted** one. **Double-tap** the board to go from one to the other; nothing else switches them. The middle of the screen and the zoom stay the same, or go to the closest the other view allows.
- The same gestures work in both. **One finger** pulls the board round (in the tilted view, dragging toward or away from the player also looks more from above or lower down). **Two fingers** pull the board along, and spreading or closing them zooms. The eagle's eye zooms in to about 2.5 tiles across the short side of the screen. The tilted view zooms in until less than a tile fills it; that close, it can't lean quite as low, or the camera would be inside a mountain.
- **Settings > Board rotation** (in the lobby or mid-game, remembered on the tablet). Off: the board straightens and can't be turned or tilted by hand in either view, one finger pans, and two fingers only zoom. Double tap and the glide to the next player work as before.
- **Settings > Graphics quality** (in the lobby or mid-game, remembered on the tablet). High: the detailed tiles. Low: the first, simple ones (`js/view/classic.js`), with the first sea and gulls. A game in progress is redrawn on the spot, or as soon as a cutscene or the dice are done.
- In the tilted view, "down" is always the screen edge where the badge of the player **whose turn it is** sits, however the board is turned. When the turn moves to another edge, the camera glides straight to that player's view in one movement, keeping its middle and zoom (to the opposite edge, that's straight over the board). Same edge, or eagle's eye view: it stays put. Someone else acting for a moment (a discard, the building window) doesn't move it.
- Cutscenes are filmed for the player whose turn it is, too.
- How it works (`js/rig.js`): a view is a middle point, a distance, a `spin` (how the board lies on the screen) and a `tilt` toward a screen edge. Turns only change the tilt, gestures only change the rest.
- **Day, night and weather** (**Settings > Day, night and weather**, on unless switched off, remembered on the tablet). A game starts at eight in the morning and a whole day goes by every eight rounds: low sun and long shadows in the evening, then a short moonlit night with the windows lit. The light drifts to its new hour after each turn. Now and then a shower of rain, or a little snow that settles on the land and melts again, passes over for a round or two, never in the first round. It changes nothing in the rules. The birds keep quiet at night and in the rain. Low graphics gets half as many drops and flakes.
  - How it works: `js/skies.js` works out the hour and the weather from the game's seed and the turn number, so there is nothing to save. `js/view/skies.js` turns that into light (`world.ambient`), `js/view/falling.js` draws the rain and snow, and `snowy()` in `js/view/kit.js` whitens the ground and the scenery. Cutscenes lay their own light over it (`mood.js`) and hand back the light of the hour. New scenery materials should go through `snowy()`, and anything that draws its own color (`MeshBasicMaterial`, sprites) should be tinted by `world.dim` so it doesn't shine at night. Tests: `test/settlers/skies.test.js`.
- Sounds play on the tablet only: wood, cards, dice and acoustic instruments, all recorded (credits in `sounds/CREDITS.md`). The volume is in **Settings**.
- **Cutscenes** play for the big moments, each in its own light (`js/view/mood.js`):
  - **A new settlement or city** (not the quick setup ones): two little builders put up scaffolding and hammer it together piece by piece; a city first knocks down the old settlement.
  - **The robber** crouches, springs across the island with the camera after him, and slams down in the gloom, filmed from his own side of the tile so no mountain hides him.
  - **Longest road:** a spark runs the length of the road; each piece leaps and stays lit.
  - **Largest army:** the player's knights file out of one of their own buildings behind a banner, march along the borders between the tiles (`js/march.js` finds the way) and hem the robber in.
  - **The win:** night falls, the windows light up and fireworks go off over the island, then the recap comes up.
  - The title faces the player whose turn it is. **Tap anywhere** to skip one. CPUs wait while a cutscene plays.

## The recap

After the fireworks one card shows the whole game: a line for each player's points turn by turn (secret victory point cards count from the turn they were bought, so the lines end on the final scores), how often each number was rolled against what fair dice would usually give, how many cards were stolen from each player and by whom, and four awards (six with 5 or 6 players), spread so that everyone gets one. On a tablet it faces the winner's side of the table if they sit across, and **Turn around** turns it. It is scaled to fit any screen.

How it works: `T.log` in `js/table.js` is saved with the game, `js/recap.js` adds to it from the rules' events after every action (`note`) and turns it into what the card shows (`read`), `js/view/recap.js` draws it. To add an award, add a line to `contests` in `js/recap.js`. A game saved before the recap existed ends with the plain list of scores. Tests: `test/settlers/recap.test.js`.

## On a TV

**Settings > Playing on: TV** (in the lobby or mid-game, remembered on that screen) is for a screen that everyone looks at from the same side and nobody can touch. The flat tablet stays the default and is unchanged.

- **The board turns, the players don't.** The bottom of the screen is always "down". When the turn passes, the board turns to the next player's side of it (`turnAngle` in `js/tablet.js`; sixths of a turn on the islands, quarters at sea). **Settings > On a TV, turn the board to each player** switches that off, so the board stays put for everyone. A game starts in the tilted view with the whole island on screen.
- **Look around** on the phone of the player whose turn it is makes the phone a touchpad with the same gestures as the board: one finger turns, two slide and zoom, a double tap changes the view.
- **Placing a piece:** choose it on the phone and it hangs over the board on the TV, already above an allowed spot. **Slide a thumb** and it follows, always holding onto the nearest allowed spot; a **quick flick** hops to the next spot that way. **Place** puts it down, with no separate Confirm. During setup that is the settlement, then its road (**Back** returns to the settlement). Two fingers slide and zoom the view meanwhile, and the view follows a piece that leaves the screen. Where a piece already on the board is being picked, an arrow hangs over it.
- In the building window everyone steers their own piece at once, and the view backs out to the whole island until it closes.
- **Skip** appears on the turn player's phone during a cutscene.
- Names stand upright down both sides in turn order; drag one in the lobby (with a mouse) to change the order. A badge's menu opens with a mouse, the arrow keys or a TV remote.
- How it works: `js/aim.js` decides which spot a piece holds onto, `js/view/remote.js` turns the phones' messages into camera moves and aiming, `T.placements()` and `T.place()` in `js/table.js` say what can go where and put it down, `pad/touch.js` is the touchpad. Tests: `test/settlers/tv.test.js`.

## The tutorial and the playbook

- **The ? button** is at the top right of every player's phone, in the lobby and all through the game. It opens the **playbook**: the rules by category, for the base game and for each expansion being played, with **About right now** for whatever that player is doing. The rest of the expansions can be read there too. The resource cards stay in sight, and if the game needs that player, a button at the bottom says so and goes back.
- **The tutorial** plays along: a small box on the phone explains each thing the first time it matters to that player (the first settlement, the first roll, a 7, a first knight) and lights up the button it is about. A step ends when the player does it or presses **Got it**, and comes only once. **Read more** opens its page in the playbook.
- **It's off until someone switches it on.** **Settings > Settlers tutorial** has a switch for the base game, one for each expansion, and **Everything**; these reach every phone and are remembered on this screen. Each player can also switch it on or off for themselves, in the lobby or behind the ? button. A player's own choice holds until the switch for that part is flipped in Settings. Switching a part on again starts it from the beginning.
- How it works: `js/playbook.js` holds the pages and steps, and its header describes their format; `js/playbook/*.js` are the words; `js/tutor.js` decides which step a phone shows; `pad/book.js` draws both. Tests: `test/settlers/playbook.test.js`.

## Leaving, coming back, CPUs

- A dropped phone never pauses the game: you're only needed on your own turn. When it comes back it picks up the same hand, and a half-placed piece is still waiting for **Confirm**.
- A phone that the game doesn't recognise mid-game is asked **"Are you one of these?"** with the names of the players who are away.
- **Tap a badge** on the tablet for: **Skip this turn**, **CPU takes over** (the person takes their seat back just by rejoining), or **Remove player** (asks to confirm; their buildings stay on the board).
- If someone who's away owes cards after a 7, the game picks them after 30 seconds. With the turn timer on, a slow turn is skipped.
- If the tablet is reloaded or the app restarts mid-game, the lobby offers **Resume game** and the phones rejoin by themselves.
- At the end: **Play again** (same people, a fresh island), **Back to lobby**, or **All games**.

## Files

```
web/games/settlers/
  index.html, css/tablet.css   the tablet page
  js/tablet.js                 connects the referee to the 3D view and the phones
  js/table.js                  the referee: seats, turns, CPUs, timers, reconnects (no DOM)
  js/rules.js, js/board.js     the rules and the islands, 3-4 and 5-6 players and Seafarers' sea (no DOM; tested in test/settlers)
  js/cpu.js, js/seats.js       the CPU player and who sits where
  js/aim.js, js/view/remote.js   aiming pieces and moving the view from phones, on a TV
  js/playbook.js, js/playbook/   the playbook's pages and the tutorial's steps
  js/tutor.js                  which tutorial step a phone shows (no DOM)
  js/recap.js, js/view/recap.js, css/recap.css   the recap after the win
  js/rig.js, js/edges.js, js/dicepath.js   camera, edge layout and dice paths (tested)
  js/cities.js                 Cities & Knights' rules, added to rules.js by install()
  js/explorers.js              Explorers' rules, added to rules.js by install()
  js/progresscards.js          the progress cards' art and words
  js/devcards.js, css/devcards.css   the development cards' art, words and look (phone and tablet)
  js/buildart.js               the pictures on the phone's action tiles and Build screen
  js/view/                     three.js island, pieces, camera, dice, overlay, sounds
  js/view/models.js            plants scenery made in Blender: one draw per model per tile, swaying on the graphics chip; settle() makes the ground swell up to meet the hills
  js/view/dunes.js             the shape of the desert's dunes, and the sand painted to match
  js/view/water.js             the same for the lake's shore and the gold tile's creek
  js/view/ocean.js             the sea in high graphics: shallows, ripples, waves breaking along the coast, rougher in rain
  js/view/sealife.js           which sea is out, and the gulls (seagull.py in tools/settlers/scenery) and how they fly
  js/view/classic.js           the simple old scenery, for Graphics quality: Low
  js/view/kit.js               small helpers both kinds of scenery share
  js/view/models/*.js          every tile's models, made by tools/settlers/scenery/<tile>.py
  js/view/grain.js             the painted-wood texture on every playing piece
  sounds/                      the sound effects, built by tools/settlers/sounds/build.py
  js/view/realm.js             Cities & Knights' pieces: knights, walls, metropolises, merchant, longship
  js/view/fleet.js             Explorers' pieces: ports, caravels and what they carry
  js/view/cutscene.js          the cutscenes (incl. Seafarers' discovery and pirate): borrows the camera, holds the CPUs, tap to skip
  js/view/actors.js            what appears only in cutscenes: knights and banner, builders, scaffolding, chips
  js/view/sparks.js, mood.js   sparks and fireworks (one draw call); the light over the island
  js/skies.js, js/view/skies.js, falling.js   the hour and the weather (plain math, tested); the light; rain and snow
  js/march.js                  the largest army's way to the robber (plain math, tested)
  js/vendor/three.module.min.js   three.js 0.187.0 (MIT, see LICENSE-three.txt)
  pad/                         the phone page
  pad/touch.js, touch.css      the phone as a touchpad, on a TV
  pad/trade.js, trade.css      the trading table on the phone (its rules are tested in tradepanel.test.js)
  pad/book.js, book.css        the ? button, the playbook and the tutorial box on the phone
  pad/cities.js, cities.css    Cities & Knights on the phone: upgrades, knights, progress cards, choices
  pad/voyage.js, voyage.css    Explorers on the phone: the ships, sailing and going ashore
  pad/pieces/                  photographs of the 3D pieces on their own, in every player color, made by tools/settlers/piece-pictures.js
```

After changing a piece's model, its texture or the player colors, run `node tools/settlers/piece-pictures.js` (needs Playwright) to take the pictures again.

All the tiles' scenery is modelled by script in Blender. After changing `forest.py`, `mountains.py`, `hills.py`, `fields.py`, `pasture.py`, `desert.py`, `gold.py`, `lake.py` or `voyage.py` (Explorers' lairs and villages) in `tools/settlers/scenery/`, run `pip install bpy` once and then that script with Python to rebuild its models. `kit.py` beside it holds the shared parts (shapes, painting with baked soft shadow, export) for the next tiles.

Each kind of tile comes in four versions (`version` in `scenery()`, `island.js`): the pines, the leafy wood, the wood being felled and so on. A board deals them out so that no version comes up again before the others have, turns each tile its own way, and scatters its small things afresh.

Run the tests with `node --test test/*/*.test.js`.
