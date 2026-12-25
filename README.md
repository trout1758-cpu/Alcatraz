# Harris Party Pack

Card and board games for the big screen, with **phones as controllers**.
Open the app on the TV (or a computer, or an Android tablet), tap a game on the shelf on the home screen (that only picks it), then press **Play <game> now**. The game's lobby shows its own QR code; everyone scans it with their phone and joins. Everything runs on your home Wi-Fi, and nothing goes over the internet while you play.

| Game | What it is | Players |
| --- | --- | --- |
| [Alcatraz](docs/games/alcatraz.md) | Co-op tunnel card game: seal every exit before the inmate escapes | 1 to 6 |
| [Cut It Out!](docs/games/cutitout.md) | Word-tile party game: answer the prompt with a note made from the words you're dealt, then vote | 2 to 8 (plus an audience) |
| [Settlers](docs/games/settlers.md) | Tabletop island trading game: a tablet lies flat with a 3D island, phones are your hands of cards. Also in the box: [Westbound](docs/games/westbound.md), a railroad race across a map of the United States | 2 to 6 (CPUs can fill seats) |
| [Ricochet Rumble](docs/games/ricochet.md) | Tank battles with bouncing shells: free-for-all, teams, survival and a co-op campaign. Phones, Wii Remotes, gamepads or keyboard | 1 to 4 (CPU tanks can fill spots) |
| [Game of Farms](docs/games/farms.md) | Farm-year board game: roll through the year, bring in the harvests, buy land on a bank loan, grow the biggest farm | 2 to 6 (CPUs can fill seats) |
| [Garbage Band](docs/games/garbageband.md) | Play a song together, one bell each: tiles roll toward you, you tap, and your phone rings. No backing track | 1 to 12 |

More games are on the way; each one lives in its own folder (see [Adding a game](#adding-a-game)).

## Get the app

### Windows

1. Open the **[Releases page](https://github.com/trout1758-cpu/Harris-Party-Pack/releases/latest)** and download **`HarrisPartyPack-Setup-<version>.exe`** (or the **Portable** exe, which runs from anywhere without installing).
2. Run it. Windows may say it "protected your PC" because the app isn't code-signed: click **More info → Run anyway**. It adds **Harris Party Pack** to the desktop and Start menu.
3. The first time it starts, Windows asks whether to allow network access: click **Allow**, so phones can connect.

Only want Garbage Band? It also comes [as an app of its own](docs/games/garbageband.md#on-its-own-for-windows) for Windows.

### Mac

1. From the same **[Releases page](https://github.com/trout1758-cpu/Harris-Party-Pack/releases/latest)**, download **`HarrisPartyPack-<version>-Mac.dmg`** (one download for Intel and Apple Silicon Macs).
2. Open it and drag **Harris Party Pack** to **Applications**.
3. The app isn't signed with an Apple developer certificate, so the first time you open it macOS says it can't check it for malware. Click **Done**, then open **System Settings → Privacy & Security**, scroll down and click **Open Anyway**. After that it opens normally.
4. When macOS asks whether the app may accept incoming network connections, click **Allow**, so phones can connect.

### Android tablet or Android TV

The tablet (or TV) becomes the big screen; phones join it over Wi-Fi the same way.

1. On the tablet, open **https://github.com/trout1758-cpu/Harris-Party-Pack/releases/download/android-latest/HarrisPartyPack.apk** in Chrome. GitHub rebuilds it whenever a game changes, so this link always gets the newest version.
2. Open the downloaded file. The first time, Android asks you to allow Chrome to install apps: turn that on. If Play Protect warns about an unknown app, tap **More details → Install anyway**.
3. Open **Harris Party Pack**. Put the tablet and the phones on the **same Wi-Fi** (or turn on the tablet's hotspot and join it with the phones).

On an Android TV, which has no Chrome, install the free **Downloader** app (by AFTVnews), allow it under **Settings → Apps → Security & restrictions → Unknown sources**, and type the link above into it.
The TV remote moves a yellow highlight between the buttons, **OK** presses, and **Back** goes back (on the home screen, press it twice to close the app).

The old **Alcatraz** Android app is a separate app; once the pack is installed you can uninstall it.

### In a browser (no install)

| System | How |
| --- | --- |
| Windows | Double-click **`start-game.bat`**. The first time, click **Allow** when Windows asks about network access. |
| macOS / Linux | Run **`./start-game.sh`** (needs `python3`). |

The script starts a small local server and opens the home screen in Chrome or Edge at `http://localhost:8080`. Keep its window open while you play. Put it on the TV full screen with **F11**.

## Updating

Open **Settings** (top right of the home screen, or in any game's lobby) and press **Check for updates**, then **Update now**.

- **Windows and Mac:** the app downloads the newest version of every game from GitHub and restarts the page in a second. You don't need to reinstall the app when a game changes. It also checks quietly a few seconds after it starts and tells you when there's an update (turn that off in Settings).
  The app itself only needs reinstalling when Settings says a new *app* version is out; it links you to the Releases page.
- **Android:** when there's a new build of the app, **Update now** downloads it and Android asks you to confirm (**Install**); then open the app again. The very first time, Android asks you to let Harris Party Pack install apps: turn on **Allow from this source**, come back and press Update now again. (When only the games changed and the new app build isn't ready yet, Update now just updates the games, as on Windows and Mac.)

If an update ever causes trouble, **Settings → Undo game updates** goes back to the games that came with the app.

## Joining from a phone

1. Put the phone on the **same Wi-Fi** as the TV.
2. Pick a game on the TV and press **Play**. Scan the QR code in that game's lobby (or type the address shown under it).
3. Type your name and tap **Join**. Your name is remembered for every game.

Every lobby works the same way:

- The first player to join is the **host** (the crown next to their name). The host can start the game from their phone, and at the end can pick **Play again** or **Back to lobby**. The TV has the same buttons.
- The **✕** next to a name on the TV takes that player out (for someone who left, or a seat that's stuck). Their phone can tap **Join again**.
- **All games**, **How to play**, **Music** (in games that have it) and **Settings** are in the same top-right spot on every screen.
- **Back** (the remote's button, or Esc) goes from a lobby to the home screen. During a game, press it twice to end the game; on the end screen it goes back to the lobby.
- Phones and the TV stay awake during a game.

Each game handles its own connections: how a phone that drops gets back in, and whether there's an audience, is up to that game (see its page).

## Settings

| Setting | What it does |
| --- | --- |
| Check for updates / Update now | Gets the newest games (see [Updating](#updating)). |
| Check for updates when the app starts | Looks quietly a few seconds after the app opens. On by default. |
| Music, Volume | For every game that has music. Remembered on this TV. |
| Full screen on or off | Also **F11** on Windows (**Ctrl+Cmd+F** on a Mac). |
| Undo game updates | Goes back to the games that came with the app. |
| Quit Harris Party Pack | Closes the app. |

## Adding a game

Each game is self-contained in `web/games/<id>/`:

```
web/games/<id>/
  index.html     the TV: the game's lobby (with the QR code) and the game itself
  pad/           the phone page
  cover.svg      the box art on the home screen's shelf
```

1. Make the folder. The TV page includes `../../shared/pack.css` and `../../shared/pack.js` (Settings, Back, the TV remote, going home). Give the lobby `class="screen pack-lobby"` (the shared layout: the game's pitch on the left, the join card on the right) and call `PACK.bar(lobbyElement, { rules: templateElement })` (add `music: true` if the game has music) so **All games**, **How to play**, **Music** and **Settings** sit in the same top-right spot as on the home screen and in every other game. Use `PACK.seats` for the seat list (crown on the host, ✕ to remove a player), `PACK.lobbyHint` for the line under **Start**, `PACK.endButtons` for the end screen, `PACK.gameBack` for the Back button, `PACK.toast` for pop-up messages and `PACK.joinUrl` for the QR code's address. On the phone, `PHONE.waitText`, `PHONE.CROWN` and `PHONE.REMOVED` keep the waiting screen worded the same. Connections (rejoining, an audience) are the game's own. The phone page includes `../../../shared/phone.js` (the phone's id and name, following the TV).
2. On the TV, answer every phone that joins from somewhere else with `PACK.wrongGame(msg, '<id>')` (see `web/games/alcatraz/js/tv.js`); on the phone, connect with `PHONE.query('<id>')` and call `PHONE.follow(msg)` on every message.
3. Add the game to `web/games/games.js`: its title, player count, length, a short description and how its box looks.

Push to `main`, then press **Check for updates** in the app: the new game appears on the shelf.

## How it's built

```
web/                     everything the TV and the phones load (what the app updates)
  index.html, home/      the home screen: the game shelf, Settings, the early-join QR code
  pad/                   the phone page everyone scans; it follows the TV into games
  shared/                pack.js / pack.css (Settings, Back, TV remote), phone.js, qrcode.js, music.js (TV music), fonts
  games/games.js         the list of games on the shelf
  games/alcatraz/        Alcatraz (see docs/games/alcatraz.md)
  games/cutitout/        Cut It Out! (see docs/games/cutitout.md)
  games/settlers/        Settlers (see docs/games/settlers.md)
  games/westbound/       Westbound, the railroad game inside Settlers (see docs/games/westbound.md)
  games/garbageband/     Garbage Band (see docs/games/garbageband.md)
  games/ricochet/        Ricochet Rumble (see docs/games/ricochet.md)
app/                     the Windows and Mac app (Electron): window, local server, updates
  lib/server.js          the local web server and phone relay
  lib/updater.js         "Check for updates": downloads the newest web/ from GitHub
garbageband-app/         Garbage Band on its own, as a Windows app that updates itself
android/                 the Android tablet / TV app: full-screen WebView, local server, updates
  …/GameServer.java      the same server in Java
  …/Updater.java         "Update now": downloads the newest web/ from GitHub
  …/assets/pack-android/bridge.js   gives the pages the same window.packApp as the desktop app
launcher/                the browser-mode servers: server.py (macOS / Linux), PartyPackServer.cs (Windows)
test/                    each game's rules tests
tools/                   each game's helper tools
docs/games/              each game's rules and notes
```

A small local server (one of four twins: the desktop app's, the Android app's, and the two launchers) serves `web/` and relays messages between the TV page and the phones over a WebSocket at `/ws`. The TV page is in charge; phones send what the player does and get back what they may see.

GitHub builds the apps: **Desktop app** (`.github/workflows/app.yml`) builds the Windows installer and the Mac app and publishes them on the Releases page whenever `web/` or `app/` changes on `main`; **Android app** (`.github/workflows/android.yml`) publishes the APK on the `android-latest` release.

### Tests

```
node --test test/*/*.test.js     # every game's rules
cd app && npm install && npm test # the desktop app's server, relay and updater
android/test/run.sh              # the Android app's server, relay and updater (needs Java 17)
```

To run the desktop app from the repository: `cd app`, `npm install`, `npm start`.

## Fonts

Bungee, Black Ops One, Rubik and Abril Fatface (SIL Open Font License), and Special Elite and Permanent Marker (Apache License 2.0); see `web/shared/fonts/`. They're bundled so the pack works without internet.
