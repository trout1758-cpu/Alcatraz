# Cut It Out!

*Part of the [Harris Party Pack](../../README.md).*

A word-tile party game for the big screen, with **phones as your pile of words**.
Everyone gets the same prompt. You answer it with a note made only from the words you've been dealt, like letters cut out of magazines. Every note is read out on the TV with no names on it, everybody votes for the best one, and the first player to **3 points** wins.

## Joining

Pick **Cut It Out!** on the pack's home screen and press **Play**. Phones scan the QR code in the lobby, type a name and tap **Join**. **2 to 8 players.** With only two (and no audience), each player can only vote for the other note, so every round is a tie that a coin flip settles. Three or more is the real game.

The first player in the list is the host (the crown) and can start the game from their phone; the TV has a **Start** button too.
Anyone who joins once all 8 seats are taken, or after the game has started, joins the **audience**: they don't make notes, but they vote on every one. When the game goes back to the lobby, audience members take any free seats.
If a phone sleeps or drops off the Wi-Fi, it rejoins the same seat, with the same words and the same note, when it comes back.
**All games** (top right of the lobby) or **Back** goes back to the home screen. In a game, pressing Back twice ends it and returns to the lobby. **How to play** (top right of the lobby) shows the rules on the TV; phones have a short version under **How to play** while they wait. At the end, the host (or the TV) picks **Play again** or **Back to lobby**.

## A round

1. **The prompt.** It shows up on the TV first. A few seconds later it appears at the top of every phone and the TV's clock starts: **3 minutes**.
2. **Make your note.** The note paper is at the top of your phone and stays there; your pile of **50 words** is underneath it.
   - **Drag a word up** onto any line of the paper. The paper has 8 lines, and each line is on its own: put three words on the first line and two on the fourth if you like, with nothing in between. Drop a word between two others and they move apart to make room.
   - **Drag a word** on the paper to move it, to the same line or another one. **Drag it off the paper** to put it back in your pile.
   - In the pile, **swipe sideways** to see more words, even starting on a word: a sideways swipe always scrolls, and a drag up or down always picks a word up. The edges fade and a thin bar under the pile shows where you are. With a mouse, drag the space between words (or use the scroll wheel).
   - The pile holds still while you work: taking a word out leaves the rest where they are, and a word you drag back off the paper drops in where you're looking, with a quick flash so you can spot it.
   - Words are placed by dragging only; tapping a word just gives it a little hop as a reminder.
   - A line can't wrap. When a line is full, you can squeeze **one more word** onto it and the line shrinks a little to fit; after that it takes no more words (the line turns red), so use another one.
   - Press **Submit** (under your pile) when your note is done. It locks the note in; **Keep editing** unlocks it while the clock is still running. Once every player has submitted, the round ends early.
   - If time runs out first, **whatever is on your paper, where it is, is your note**, submitted or not. In the last 10 seconds a big see-through countdown shows on every phone. It never gets in the way of your fingers.
3. **Reading.** The notes are shown on the TV one at a time, in a random order, with no names. A note with no words on it is skipped.
4. **Voting.** All the notes go up together, lettered **A**, **B**, **C**… Vote on your phone for the best one. You can't vote for your own, and you can change your vote until everyone has voted or the clock runs out (45 seconds). The audience votes too.
5. **The point.** The note with the most votes wins its author **1 point**. Then the TV shows who wrote what and how many votes each note got.

### Ties

- If two or more notes tie for the most votes, everyone **votes again** on just the tied notes.
- If that ties again, or if every vote went to the tied notes in the first place (so voting again wouldn't change anything), **one random voter whose note isn't in the tie** breaks it on their phone. If nobody like that is around, the game flips a coin.
- If only one person made a note, it wins the round without a vote. If nobody did, there's no point and the next round starts.

The game keeps going until someone reaches 3 points, however many rounds that takes.

## Your words

- Your pile is always **50 words**, and you keep it from round to round.
- The words you used go back into the word bank at the end of the round, and you're dealt new ones to fill your pile back up to 50.
- Every word in someone's pile is a real, single tile: while you have it, nobody else does. Common words (`the`, `a`, `and`, `I`, `you`…), punctuation (`.` `,` `!` `?` `'s`…), digits and word endings (`s`, `ing`, `ed`, `er`, `ly`…) come in several copies; most other words are one of a kind.
- **Exchange:** between rounds (from when the clock hits 0 until the next clock starts), an **Exchange** button sits under your pile. It swaps all 50 of your words for 50 new ones. You can use it **once** per break.

Nothing is sorted: words are dealt completely at random, so some piles are heavy on nouns and some on verbs. That's part of the fun.

## The word bank and the prompts

- `web/games/cutitout/js/words.js` has every tile, about **1,770** of them. Each word is written once; `word*3` means three tiles of it. Keep it clean: no swears, nothing sexual. Words like *darn* and *shoot* are fine.
- `web/games/cutitout/js/prompts.js` has the prompts, about **240**, one per line. There's no fixed deck: the game shuffles all of them and deals the next one each round, and only repeats once every prompt has come up.

Add to either file and push to `main`; **Check for updates** in the app picks them up.

The published word list of the boxed game this is inspired by isn't available anywhere online, so this list was written from scratch in the same spirit: lots of everyday words, a good share of silly ones (*buffalo*, *toupee*, *narwhal*, *yeet*), and plenty of small words and punctuation to glue them together.

## Music

The TV plays music the whole time: a laid-back groove in the lobby and between rounds, light "thinking music" while everyone writes (it speeds up and the clock ticks in the last 10 seconds), something soft while the notes are read, and a game-show bounce for the vote, with short jingles for a new round, time's up, a tie, a round win and the game win. It's all original and made live in the browser (`web/shared/music.js` plays it, `js/songs.js` has the tunes), so there are no sound files.

**Music on/off** is in the top corner of the lobby, or press **M** on a keyboard; **Settings → Sound** has it too, with a volume slider. The TV remembers both. In a web browser the music starts the first time you click or press a key (browsers don't allow sound before that); the apps play it straight away.

## Trying it out quickly

Open the TV page with `?fast=10` (for example `http://localhost:8080/games/cutitout/?fast=10`) and every clock in the game runs ten times faster.

## Files

```
web/games/cutitout/
  index.html          the TV: lobby, prompt, clock, reading, voting, scores
  js/rules.js         the rules: piles, the prompt deck, votes and ties, line lengths (tested in test/cutitout/)
  js/words.js         the word bank
  js/prompts.js       the prompts
  js/note.js          drawing a note and its word tiles (TV and phones)
  js/songs.js         the music
  js/tv.js            the TV: runs the game
  css/note.css        the note paper and the tile looks
  css/tv.css          the TV
  pad/                the phone page
  cover.svg           the box on the home screen's shelf
```

A note is always drawn 460 × 396 "note pixels" and scaled as a whole to fit the screen it's on, so a line that fits on one phone fits on the TV and on every other phone.
