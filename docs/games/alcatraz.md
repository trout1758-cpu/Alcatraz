# Alcatraz

*Part of the [Harris Party Pack](../../README.md).*

A cooperative tunnel-laying card game for the big screen, with **phones as your hand**.
An inmate is digging out of the Super Card in the middle of the table. Take turns laying 2×1 tunnel cards and seal every exit before the deck runs dry.

The table lives on the TV. Each player's phone shows their own three cards and their own view of the table, which they can drag around and zoom on their own to plan a move.

## Joining

Pick **Alcatraz** on the pack's home screen and press **Play**. Phones scan the QR code in the lobby, type a name and tap **Join**. Up to **6 players**.

The first player in the list is the host (the crown) and can pick the Super Card side (**Normal**, 6 exits, or **Easy**, 5 exits) and start the game from their phone. The TV has the same buttons.
If a phone sleeps or drops off the Wi-Fi, it rejoins the same seat with the same cards when it comes back. Reloading the page works too.
**All games** (top right of the lobby) or **Back** goes back to the home screen. In a game, pressing Back twice ends it and returns to the lobby. **How to play** (top right of the lobby) shows the rules on the TV; phones have a short version under **How to play** while they wait. At the end, the host (or the TV) picks **Play again** or **Back to lobby**.

## Playing a turn on your phone

- **Drag** the table to look around and **pinch** to zoom. **Fit** shows the whole table again.
- Your three cards float at the bottom of the screen. **Tap a card** to turn it 90°, in your hand or out on the table. Each spot in your hand remembers how it's turned, and a new card drawn into that spot comes in turned the same way.
- **Drag a card** from your hand onto the table. It snaps to the grid with a **green** outline if it fits or **red** if it doesn't, and says why. Drag it again to move it.
- **Place** lays it down for good. Until then you can change your mind: while you're holding a card, a **trash can** appears in the corner; drop the card on it (or back on your hand) to put it back. Dragging a different card onto the table also sends the first one back.
- When it isn't your turn your hand is greyed out: you can look around and turn your cards to plan, but not take them out.
- If none of your cards fit anywhere, the phone says so and gives you **Swap hand**.

Other players only see your card count, never your cards.

## Rules

- **Setup:** the Super Card sits in the middle. The 69 tunnel cards are shuffled and everyone gets 3.
- **Your turn:** place one card from your hand, then draw one.
- **Placing:** cards snap to a grid of square cells, standing up or lying down, turned in 90° steps (never flipped). A card can be **staggered**: only one of its two halves has to touch another card. A card must:
  - **join an open tunnel** (touching only dirt doesn't count),
  - **match every edge it touches**: tunnel to tunnel, dirt to dirt,
  - **not overlap** another card,
  - **not trap a tunnel:** it can't leave an open tunnel pointing into a spot that no card in the deck could ever fill.
- **Unplayable hand:** if none of your cards fit anywhere, tuck all of them under the draw pile, draw that many fresh ones, and your turn ends.
- **Win:** the moment every tunnel is sealed (capped by a flashlight dead end or looped back into another tunnel), the team wins.
- **Loss:** once the draw pile is empty, players keep placing from their hands; a player with nothing that fits passes. If nobody can place anything more and a tunnel is still open, the inmate escapes. The game also calls the escape early if no card left anywhere (hands or pile) could fit on the table.
- **Talking:** plan together out loud, but don't show your cards.

### The deck (69 cards)

| Group | Designs | Copies | Cards |
| --- | --- | --- | --- |
| Straights, bends, zigzags, U-turn (2 openings) | 6 | ×2 | 12 |
| T-junctions and forks (3 openings) | 9 | ×2 | 18 |
| Crosses (4 openings) | 9 | ×2 | 18 |
| Flashlight dead ends | 7 | ×3 | 21 |

Every 2×1 card has six edge spots a tunnel can leave from: one on each short end and two on each long side. The flashlight sits in one half of a dead-end card, so its tunnels only leave the other half. That makes left and right versions different cards. Only the straight, left-turn and right-turn dead ends (9 cards) cap a tunnel outright; the others still have other openings.

The 24 tunnel designs leave out the 4 tight shapes that would act exactly like flashlight cards, and the 5- and 6-way branches.
## How it's built

```
web/games/alcatraz/
  index.html       the TV: lobby with QR code, the table, players, end screen
  js/rules.js      the rules: card shapes, placement checks, turns, win and loss
  js/art.js        card art (SVG, turned into images once at start-up)
  js/board.js      draws the table on a canvas (TV and phones)
  js/tv.js         runs the game and tells each phone only what it may see
  pad/             the phone page
  cover.svg        the box art on the home screen
test/alcatraz/     rules tests: node --test test/alcatraz/*.test.js
tools/alcatraz/playtest/   a simple bot that plays thousands of games to check difficulty
```

The TV is in charge: it keeps the deck and every hand, and checks every move with `rules.js` before accepting it. Phones use the same `rules.js` only to preview whether a card fits.
Messages between the TV and phones are small JSON packets sent through the server's WebSocket relay at `/ws`.

### Bot playtest

`tools/alcatraz/playtest/sim.py` plays the game with a simple greedy bot (Python 3, no extra packages) to estimate win rates by player count and side. It's a weak player, so real teams should do better, but it shows how changes to the deck move the difficulty.
