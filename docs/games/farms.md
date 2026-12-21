# Game of Farms

*Part of the [Harris Party Pack](../../README.md).*

A roll-and-move farm game for the big screen, with **phones as your farm office**. One lap of the board is one farm year. Bring in the harvests, pay the bills, buy more land, cattle and machines with a bank loan, and be the first to grow your farm to the goal. It's an original game in the spirit of the classic farming board games: its own board, cards, numbers and art.

## Joining

Pick **Game of Farms** on the home screen and press **Play**. Phones scan the QR code in the lobby, type a name and tap **Join**. **2 to 6 farmers**; **+ Add a CPU farmer** fills empty seats (at least one farmer has to be on a phone). The lobby also sets the **goal**: $100k (quick, about 25 minutes with 4 farmers), $200k (standard) or $300k (long).

The first phone in the list is the host (the crown) and can start from their phone; the TV has a **Start** button too. A phone that joins a full lobby takes a CPU's seat.

**Coming back:** a phone that drops rejoins its own farm. A phone that joins after the game has started is asked **"Are you one of these?"** and can pick up a farm whose phone is gone, or take over a CPU's farm. The game never waits for a missing phone: if it's that farmer's turn, the TV waits 12 seconds and then rolls and ends the turn for them (it never buys anything on their behalf).

## The TV and your phone

The TV shows the board in 3D: the 24 months around the edge, and every farmer's farm in the middle, fenced in their color. A farm grows as you buy: new fields drop in, apple trees, cattle in the pasture, a tractor and a harvester by the house. The camera follows the truck whose turn it is and flies over to a farm for each harvest, purchase and bit of weather; New Year gets fireworks.

Your phone is the remote: your money, your farm, your Deal cards and the bank. Nothing on the phone shows the board.

- **Roll** opens the dice tray. Shake the die, then **flick it up off the top of your phone**: it flies onto the TV and tumbles to a stop (how hard and which way you flick decides its flight; the number is decided fairly first). **Or tap to roll** does it for you.
- **👀 Look around** (on your turn, between moves) turns your phone into a touchpad for the TV's camera: drag left and right to turn the board, up and down to tilt it (within limits), pinch (or a mouse wheel) to zoom. **Done**, rolling or ending your turn hands the camera back.

A screen that can't draw 3D (or the TV page opened with `?flat`) gets a flat board instead, with the same game.

## A turn

1. **Before you roll** you can buy a Deal, borrow or pay back (on your phone).
2. **Roll** on your phone. Your truck drives that many squares on the TV (one die, so 1 to 6). Each square is half a month.
3. **Harvests happen as you pass them.** Every harvest square you pass or land on pays you, if you grow that crop: a die decides how good the harvest is, times every field (or head of cattle) you own, times any bonus from an Almanac card. Then you draw a **Bill**.
4. **Where you land:** an **Almanac** square draws a luck card, a **Deal** square gives you a Deal card, and the other squares say what they do.
5. **End turn** on your phone (you can still buy a Deal first).

## The board (one year)

| | Square | |
|---|---|---|
| New Year | Collect $5,000 from your winter job, pay 10% interest on your loan (on passing too) | |
| Deal squares | Early January, Late February, Late April, Late June, Late November | Take a Deal card |
| Almanac squares | Early February, Late March, Early May, Late July, Late September, Early December | Draw a luck card |
| Harvests | Hay: Late May, Early August, Late October · Wheat: Early July · Apples: Early September · Corn: Early October · Cattle sale: Early November | |
| Other squares | Cold snap (Late January), Spring seed (Early March), Calving (Early April), June rains (Early June), County fair (Late August) | |

## Money

- **Start:** 10 acres of hay, 10 acres of wheat, $5,000 cash and a $5,000 loan (worth $25,000).
- **Deals** stay on your phone until you buy them (on your turn) or throw them away (any time). Buying costs **20% down** in cash; the rest goes on your loan. The bank lends up to **$50,000**.
- **Net worth** = cash + land, cattle and machines at their value − loan. The richest farm past the goal wins as soon as it gets there.
- **Can't pay a bill?** The bank lends what it can, then you sell to the bank at **half price** (cattle first, then hay, machines, wheat, corn, orchard). If there's nothing left, the bank carries the debt.
- **Machines:** without a tractor you hire one for each hay cutting ($300 a field); without a harvester a crew brings in wheat and corn ($600 a field).
- **Cattle** need hay: each 10 acres feeds 20 head through the Late January cold snap, and every extra head costs $100.

| Crop | Worth | Harvest per field (die 1 to 6) |
|---|---|---|
| Hay (3 cuttings) | $10,000 | $400 to $2,200 |
| Wheat | $15,000 | $2,000 to $8,000 |
| Corn | $20,000 | $2,500 to $10,500 |
| Apples | $25,000 | $2,000 to $15,000 |
| Cattle (per head) | $500 | $60 to $300 |

## Changing the game

- `web/games/farms/js/cards.js` has the board squares and all three decks (Bills, Almanac, Deals), with the card text. Each card's effect is a few fields (see the top of the file).
- `web/games/farms/js/rules.js` has the prices, harvest tables, wages, interest, loan limit and goals.
- `test/farms/` checks the rules and plays hundreds of CPU games to make sure every goal ends in a sensible number of years. Run `node --test test/*/*.test.js` after changing numbers.

Open the TV page with `?fast=10` to speed every animation up ten times.

## Files

```
web/games/farms/
  index.html       the TV: lobby, board, farms, end screen
  js/cards.js      the board and the cards
  js/rules.js      the rules (no screen; tested in test/farms/)
  js/cpu.js        the CPU farmer
  js/art.js        the little crop, cattle and machine pictures
  js/songs.js      the music
  js/tv.js         the TV: runs the game and plays each turn out
  js/view3d.js     the 3D board: farms, trucks, the die, effects and the camera
  js/dicepath.js   the die's flight (shared idea with Settlers)
  js/vendor/       three.js
  pad/             the phone page (dice tray, Look around touchpad)
```
