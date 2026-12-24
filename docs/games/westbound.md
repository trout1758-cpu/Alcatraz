# Westbound

A railroad race on a 3D map of the United States, for 2 to 4 players (computer players can fill seats). Send settlers west to found real cities, connect them with track, and be the first to deliver all your goods by train. The screen lies on the table (or hangs on the wall as a TV) and each phone is a hand of cards.

It is modeled on the board game *Settlers of America: Trails to Rails*, with its own name, cards, map and art. It uses the same board mechanics as [Settlers](settlers.md): painted-wood pieces dropped on glowing spots, dice flicked off the phone, the trading table, two camera views, and TV mode.

## Rules

- **Goal.** Deliver all your goods: 5 (quick), 8 (standard) or 10 (long), chosen in the lobby.
- **Start.** Three rounds, the middle one backwards. Each player places a city on one of the eastern spots, with one rail. The third city pays a card from each tile it touches and gives you your first train. Everyone has 3 gold. There are always 12 cities at the start; with 2 or 3 players the rest belong to nobody, and anyone can deliver there.
- **Roll.** Each tile showing the number pays 1 card to each city on it. A roll that pays you nothing gives you 1 gold.
- **Then trade, build and move**, in any order, as often as you can pay.

| | Cost |
| --- | --- |
| Rail | lumber, ore |
| Settler | cattle, grain, lumber |
| Train | ore, lumber, coal |
| Frontier card | cattle, coal |

- **Settlers** go up to 3 corners on 1 grain. Stopping on an open city spot founds the city, frees 1 more good for you to deliver, and pays the gold shown on the spot.
- **The numbers move west.** When a city is founded next to a tile with no number, a number token moves there from the East, and that eastern tile stops paying.
- **Rails** continue your own track or start at one of your cities, one to a side. When rails first connect two cities, their owners earn 1 gold for each rail on the way.
- **Trains** go up to 3 corners on 1 coal, on anyone's rails. Using another player's rails costs 1 gold to that player each move.
- **Deliveries** happen by themselves: a train that reaches another player's city (or nobody's) leaves a good there if it has one. A city takes one good. Once every city you could go to has one, they take a second.
- **When the last open spot is taken** everyone gets the rest of their goods, so a game always ends.
- **A 7** pays nobody. Anyone with more than 7 cards gives back half (gold doesn't count), and the roller moves the outlaw and takes a card.
- **The bank** takes 3 of a kind for 1 card, or 2 gold for 1 card twice a turn.
- **24 Frontier cards:** 6 Marshal, 4 Track crew, 4 Free pass, 3 Gold strike, 3 Cattle drive, 2 Scout, 2 Telegram. One a turn, not on the turn it was bought. A Marshal may be played before the roll.

### What is different from the board game

- No building between turns: settlers, trains and cards are bought on your own turn only.
- The deck, the number of goods to choose from, and the last-spot rule are this game's own.

## The screen

- **Two views,** straight above and tilted; double-tap switches. One finger moves the map, two fingers also zoom. **The map never turns**: north stays where it is, and there is no rotation setting. The tilted view and the city names face the player whose turn it is.
- A name strip under each city shows its owner's color and a small crate for each good delivered there. Open spots show the gold waiting on them.
- **Moving:** press Move on the phone, pick the train or settler, tap one of the glowing corners, Confirm. The phone shows the coal, grain and gold it will cost.
- **On a TV** (Settings, Playing on): the phone is a touchpad. Slide a thumb to steer the piece and press Place.
- **Cutscenes** (the outlaw, each new city, the win) can be skipped with a tap, or from the phone on a TV.
- **Graphics quality: Low** plants less scenery on every tile.
- Leaving, coming back, computer takeover and resuming a saved game work as in Settlers.

## Files

```
web/games/westbound/
  index.html, css/tablet.css   the shared screen
  js/tablet.js                 connects the referee to the 3D view and the phones
  js/table.js                  the referee: seats, turns, CPUs, timers, reconnects (no DOM)
  js/rules.js, js/cpu.js       the rules and the computer player (no DOM)
  js/usa.js                    the map: tiles, city spots, coasts and borders. Made by tools/westbound/map.js
  js/board.js                  the map as a graph of tiles, corners and edges, and where the numbers go
  js/railcards.js, css/cards.css   the Frontier cards' art, words and look
  js/buildart.js               the pictures on the phone's tiles
  js/songs.js                  the music
  js/view/map.js               the painted country, the tiles, city names, number tokens, glowing spots
  js/view/tiles.js, models.js, made.js   the scenery on each kind of tile
  js/view/shapes.js, pieces.js   the wooden pieces, and how they land and travel
  js/view/cutscene.js, bits.js, mood.js, sparks.js   the cutscenes
  js/view/overlay.js           name tags, banners and offers over the map
  js/rig.js, js/view/camera.js, remote.js, js/aim.js   the views, and steering from a phone on a TV
  sounds/                      see CREDITS.md there
  pad/                         the phone page
```

- The cities are in `tools/westbound/cities.js` and each tile’s terrain in `js/board.js`. `tools/westbound/map.js` works out the tiles, coasts and state lines from public-domain Natural Earth and Census shapes; its first lines say what it needs.
- After changing a piece's shape or the player colors, run `node tools/westbound/piece-pictures.js` (needs Playwright).
- `tools/westbound/sounds.sh` makes the train and wagon sounds (needs ffmpeg).

Run the tests with `node --test test/westbound/*.test.js`.
