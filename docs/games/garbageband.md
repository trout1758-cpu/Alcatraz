# Garbage Band

*Part of the [Harris Party Pack](../../README.md).*

Songs: Jingle Bells, Silent Night, Santa Claus Is Coming to Town, Jolly Old Saint Nicholas, Joy to the World, Deck the Halls, We Wish You a Merry Christmas, The First Noel, Good King Wenceslas, O Come All Ye Faithful, Hark! The Herald Angels Sing, O Christmas Tree, Away in a Manger, Angels We Have Heard on High, Auld Lang Syne, It Came Upon the Midnight Clear, O Little Town of Bethlehem, We Three Kings, God Rest Ye Merry Gentlemen, Go Tell It on the Mountain, What Child Is This, Bring a Torch Jeannette Isabella, Ode to Joy, I Saw Three Ships, Carol of the Bells, I Heard the Bells on Christmas Day (Calkin's tune), Ding Dong Merrily on High, Here We Come A-Wassailing, Infant Holy Infant Lowly, O Come O Come Emmanuel, O Holy Night, Once in Royal David's City, Still Still Still, The Holly and the Ivy and Up on the Housetop.

A song for up to **12 players**, one bell at a time, like a family playing tunes on homemade chimes. Colored tiles roll down an alley toward the front of the big screen. When yours reaches the trash can lid, tap, and **your phone** rings your note. There is no backing track: the only music is what the band plays.

## The lobby

- **Song**, **parts** (melody, harmony lines, and whatever else a song has), **tempo** and **metronome**. The TV and the host's phone (the crown) can both change them. Tapping the BPM number goes back to the song's own tempo.
- **Verses**: 1 to 8 times through, one straight after the other. Tapping the number goes back to the song's usual count.
- **Bells.** Everyone who joins gets a bell nobody has yet, the melody's and the busiest first. On the phone, **drag** a bell from the bank down to your bar to take it, onto one of yours to swap it, or off the bar to let it go. Up to **3 bells** each. Two people may share a bell. Tapping a bell rings it.
- Each bell shows how many times it rings and a **difficulty from 1 to 5** (blue, green, yellow, orange, red), next to the song's other bells. It counts how fast the notes come, the quickest repeat, notes off the beat and uneven gaps, at the chosen tempo.
- A bell nobody holds (plain brass) just isn't played.

## Playing

- Each player's bells are lanes side by side in their color, low to high, in the same order as the pads on their phone.
- One bar is counted in (two when the tempo is quick). The song never slows down or stops.
- The metronome is a soft wood block from the TV. It isn't in the recording.
- **Perfect** is within 50 ms, **Great** 95 ms, **OK** 150 ms. A tap with no tile near it costs a few points and ends a streak.
- Someone who joins during a song is in for the next one.

## Real chimes

A switch in the lobby (TV or host's phone) for playing along on chimes of your own. Every note in the song gets a lane with its chime's number (1 is the lowest, 28 the highest), and tiles land by themselves. Each chime has its own color, the same in every song (low ones darker, high ones paler). The lobby shows which chimes to get out for the song, by number and nothing else. There's no QR code or band list while it's on. **Play** shows a preview first, with a big sign on every lane, until someone presses **Start**. Lanes are wide, with big numbers; more than 10 chimes are split into two rows, the higher ones on top. **Pause** stops the song, and it counts everyone in again before going on (the phone game has no pause). Phones aren't needed; any that are already connected show their player's notes and stay silent. Nothing is scored or recorded, and the song ends in the lobby. The family's set is 28 chimes, every half step up from G4 (`CHIMES` in `rules.js`): the song picks a key that fits them, and any note that still falls outside moves by octaves. **Key** changes it by hand.

## Timing

- A tap rings on the phone at once; nothing waits for the network.
- Each phone times its own taps. It keeps checking its clock against the TV's (the quickest of many small round trips), so Wi-Fi delay doesn't count. At the end it hands in its whole list, so a tap lost on the way still counts.
- TVs show the picture a little late, by the same amount for everyone. The middle of the whole band's timing errors is taken as that delay and is allowed for in the **scores** only.
- **The recording is the raw taps.** Nothing is nudged toward the beat, including wrong and extra notes.

## Afterwards

The band's score, each player's score and best streak, and:

- **Listen to it** plays the recording out of the TV with the tiles.
- **Save recording** keeps it on this screen (**Recordings** in the lobby, the latest 40).
- **Save the recording to this phone** makes a WAV file on any player's phone.

## Adding a song

Songs are in `web/games/garbageband/js/songs.js`, written as notes and beats: `E5` is one beat, `E5:1.5` a beat and a half, `E5:1/3` a third of one, `-` a rest, `|` a bar line, for one verse; `verses` is how many are played unless someone picks another number. The tests check that every bar adds up. The game works out the bells, their counts and their difficulty by itself. When two parts strike the same pitch at the same moment it's one tap, so parts that share pitches need fewer bells.

## Songs people add

**Add a song** in the lobby shows a code for a page (`add/`) where a phone or computer can type a tune, with chords for the two harmony parts, or read a MIDI file. The big screen checks the song and keeps it in its own storage (up to 12). It never leaves that device, so it's the place for songs that can't be published here.

## On its own, for Windows

`garbageband-app/` packages this game by itself as a Windows app: one installer, [GarbageBand-Setup.exe](https://github.com/trout1758-cpu/harris-party-pack/releases/download/garbage-band-latest/GarbageBand-Setup.exe). It has no copy of the game: `stage.js` gathers it from `web/`, leaving out anything between `<pack-only>` marks in `songs.js` (songs that shouldn't be handed out). Real chimes starts switched off there.

Every change to the game on `main` is built, installed and updated on a real Windows machine by `.github/workflows/garbageband.yml`, then put on the `garbage-band-latest` release. Installed copies look there when they start, fetch a newer version while they're open and switch to it when they close (or straight away with **Settings > Update now**).

The release has to stay public for that. Before this repository goes private, publish a version whose `build.publish.url` in `garbageband-app/package.json` points somewhere that is; copies that never pick that version up stop updating.

## Files

```
js/songs.js     the songs
js/rules.js     bells, difficulty, who gets which, judging, the clock (no screen, no sound)
js/own.js       songs people add: reading typed notes, chords and MIDI files
js/sound.js     the chime, the bass, the metronome, and turning a recording into a sound file
js/bell.js      a bell's picture
js/highway.js   the alley, the road and the tiles (canvas 2D)
js/tv.js        the TV: lobby, clock, scores, recordings
pad/            the phone
add/            the page for adding a song
```
