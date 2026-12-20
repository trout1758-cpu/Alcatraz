# Alcatraz

A cooperative tunnel-laying card game for the big screen, with **phones as your hand**.
An inmate is digging out of the Super Card in the middle of the table. Take turns laying 2×1 tunnel cards and seal every exit before the deck runs dry.

The table lives on the TV (or any computer screen). Each player's phone shows their own three cards and their own view of the table, which they can drag around and zoom on their own to plan a move. Everything runs on your home Wi-Fi, and nothing goes over the internet.

It's built the same way as [Ricochet Rumble](https://github.com/trout1758-cpu/Ricochet-Rumble): a small local server serves the game to the computer and a phone page to phones on the same network, and relays messages between them.

## Start the game

| System | How |
| --- | --- |
| Windows | Double-click **`start-game.bat`**. The first time, Windows asks about network access: click **Allow** so phones can connect. |
| macOS / Linux | Run **`./start-game.sh`** (needs `python3`). |

The script starts the server and opens the game in Chrome or Edge at `http://localhost:8080`. Keep its window open while you play. Put the computer on the TV (full screen with **F11**).

### On an Android tablet or Android TV

The tablet (or TV) becomes the big screen; phones join it over Wi-Fi the same way.

1. On the tablet, open **https://github.com/trout1758-cpu/alcatraz/releases/download/android-latest/Alcatraz.apk** in Chrome. GitHub rebuilds it whenever the game changes, so this link always gets the newest version.
2. Open the downloaded file. The first time, Android asks you to allow Chrome to install apps: turn that on. If Play Protect warns about an unknown app, tap **More details → Install anyway**.
3. Open **Alcatraz**. Put the tablet and the phones on the **same Wi-Fi** (or turn on the tablet's hotspot and join it with the phones).

On an Android TV, which has no Chrome, install the free **Downloader** app, allow it under unknown sources, and type the link above into it.
To update, download and install the newest `Alcatraz.apk` over the old one. Press **Back** twice to close the app.

## Join from your phone

1. Put the phone on the **same Wi-Fi** as the computer.
2. Scan the QR code in the lobby (or type the address shown under it).
3. Type your name and tap **Join**. Up to **6 players**.

The first player in the list can pick the Super Card side (**Normal**, 6 exits, or **Easy**, 5 exits) and start the game from their phone. The TV has the same buttons.
If a phone sleeps or drops off the Wi-Fi, it rejoins the same seat with the same cards when it comes back. Reloading the page works too.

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
game/              everything the browser loads
  index.html       the TV: lobby with QR code, the table, players, end screen
  js/rules.js      the rules: card shapes, placement checks, turns, win and loss
  js/art.js        card art (SVG, turned into images once at start-up)
  js/board.js      draws the table on a canvas (TV and phones)
  js/tv.js         runs the game and tells each phone only what it may see
  pad/             the phone page
launcher/
  server.py        local server for macOS / Linux (the Windows twin is AlcatrazServer.cs)
android/           the Android app: the game in a full-screen WebView, plus the same
                   local server in Java (GameServer.java); built by GitHub Actions
test/              rules tests: node --test test/*.test.js
tools/playtest/    a simple bot that plays thousands of games to check difficulty
```

The TV is in charge: it keeps the deck and every hand, and checks every move with `rules.js` before accepting it. Phones use the same `rules.js` only to preview whether a card fits.
Messages between the TV and phones are small JSON packets sent through the server's WebSocket relay at `/ws`.

### Tests

```
node --test test/*.test.js     # the rules
android/test/run.sh            # the Android app's server and phone relay (needs Java 17)
```

### Bot playtest

`tools/playtest/sim.py` plays the game with a simple greedy bot (Python 3, no extra packages) to estimate win rates by player count and side. It's a weak player, so real teams should do better, but it shows how changes to the deck move the difficulty.

## Fonts

Black Ops One and Rubik, both under the SIL Open Font License (see `game/fonts/`). They're bundled so the game works without internet.
