# Settlers

*Part of the [Harris Party Pack](../../README.md).*

A tabletop island trading game for **3 or 4 players** (or **5 or 6** with the 5–6 player expansion), using the classic base rules for building on a hex-tile island. The tablet lies **flat in the middle of the table** and shows a 3D island everyone builds on. **Your phone is your hand of cards**: nobody else can see what you hold.

## Setting up the table

1. Lay the tablet flat where everyone can reach it, open the pack and pick **Settlers**, then press **Play**.
2. Phones scan the QR code in the lobby, type a name and tap **Join**. Each person's name tag appears on an edge of the tablet.
3. **Drag each name tag to where that person is sitting.** The order around the table is the turn order, the dice fly in from your side, and your badge faces you.
4. Choose the options: **Board** (random, or the beginner layout), **Numbers** (random, or laid in a spiral), **Expansions** (a dropdown of boxes to tick, see below) and **Turn timer** (off, 60, 90 or 120 seconds).
5. **Add CPU** fills an empty seat (you need 3 or 4 players, or up to 6 with the 5–6 player expansion). CPUs play their own turns and answer trade offers, but never make offers.
6. Press **Start** on the tablet. The first person who joined (the host) can also start from their phone.

## Playing

- **Your badge** sits on your edge of the tablet: your points, how many cards and development cards you hold, and the longest road / largest army if you have them. It glows on your turn.
- **Roll** by picking up the dice on your phone: drag them around, give them a shake, and flick them up off the top of the screen. They tumble onto the tablet from your side. (There's a small **Or tap to roll** button too.) What each player earns floats up from their badge.
- **Setting up:** on your setup turns, tap a glowing corner for your settlement, then one of the glowing roads next to it, and press **Confirm** once on your phone for both. **Clear spot** lets you pick a different corner.
- **Build** by choosing Road, Settlement or City on your phone. The spots you can use glow on the tablet: tap one (a see-through piece appears), then press **Confirm** on your phone. The cards are taken for you. Anyone can tap the tablet, but only your own phone can confirm.
- **Trade** from your phone. *With players:* pick what you give and what you want and who to offer it to. They get **Accept**, **Counter** or **Decline** on their phones, and the offer shows over your badge on the tablet. Press **Trade** next to whoever accepted. *With the bank:* 4 of a kind for 1, or 3:1 / 2:1 at a harbor you've built on.
- **The robber:** on a 7, anyone with more than 7 cards picks half to give back on their phone. The roller taps a tile on the tablet to move the robber, confirms, then picks who to take from (with how many cards they hold) and taps one of their face-down cards.
- **Development cards:** buy them from the action bar and play them with **Play card** (one per turn, not the turn you bought it). A knight can be played before you roll. **Tap a card** in your hand on your phone to read what it does.
- **Phones wait for the dice:** nobody's phone shows what was rolled (or the cards it earned) until the dice land on the tablet. After a steal, the thief and the victim are each told which card it was.
- **A greyed-out build button** tells you why when you tap it (not enough cards, or no legal spot yet).
- First to **10 points** on their own turn wins.

## Expansions

Expansions are boxes to tick in the lobby's **Expansions** dropdown. So far there is one:

- **5–6 players.** Turns on by itself when a fifth player sits down (and can't be unticked while more than 4 are seated); it can also be ticked for 3 or 4 players who want the big island. The island has **30 tiles in rows of 3-4-5-6-5-4-3** with two deserts, 28 number tokens and **11 harbors**; the bank holds **24** of each card and there are **34** development cards (6 more knights, and one more road building, year of plenty and monopoly). After each turn there's a **special build**: every other player in turn order may build or buy a development card (no trading, no playing cards), then taps **Done** on their phone. The tablet shows "*name* may build" for people; CPUs build or pass by themselves. Nobody wins in a special build: you win as soon as your own turn comes round. The turn timer and the badge's **Skip** also work on a special builder.

**Adding an expansion:** add it to `RULES.EXPANSIONS` in `js/rules.js` (id, name, blurb); the lobby dropdown lists it, `T.opts.expansions[id]` holds the tick, and `RULES.newGame` gets it in `opts.expansions`. The game remembers its expansions in `state.expansions`.

## The tablet

- **Spread two fingers** to look closer and **pinch them together** to step back (the only way back out). In the overhead view, **drag around the island** to turn it; it stays that way between turns. **Double-tap** a piece or a tile to zoom in on it, then drag to orbit around it. In the tilted view, one finger pans and two fingers turn the view.
- Every new turn the view flies back to the top-down table view, turned toward that player. It never zooms out by itself in the middle of a turn.
- Sounds play on the tablet only. The volume is in **Settings**.
- **Cutscenes** play for the big moments: a new settlement or city going up on scaffolding (not the quick setup ones), the robber leaping onto a tile, the longest road changing hands (a sweep along the road), the largest army (that player's knights march toward the robber), and the win (fireworks and a turn round the island, then the scores with everyone's secret victory point cards). The title faces the player it's about. **Tap anywhere** to skip one. CPUs wait while a cutscene plays.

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
  js/rules.js, js/board.js     the rules and the islands, 3-4 and 5-6 players (no DOM; tested in test/settlers)
  js/cpu.js, js/seats.js       the CPU player and who sits where
  js/rig.js, js/edges.js, js/dicepath.js   camera, edge layout and dice paths (tested)
  js/view/                     three.js island, pieces, camera, dice, overlay, sounds
  js/view/cutscene.js          the cutscenes: borrows the camera, holds the CPUs, tap to skip
  js/vendor/three.module.min.js   three.js 0.187.0 (MIT, see LICENSE-three.txt)
  pad/                         the phone page
```

Run the tests with `node --test test/*/*.test.js`.
