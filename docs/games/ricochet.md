# Ricochet Rumble

Little tanks, bouncing shells: 2–4 player battles (free-for-all or teams),
survival, and a co-op campaign against CPU tanks. Players use phones (over
Wi-Fi), Wii Remotes (direct or through a DolphinBar in mode 4), Xbox /
PlayStation / Switch controllers or the keyboard. Computer tanks fill empty spots.

## Where it came from

The game was its own repository, `trout1758-cpu/Ricochet-Rumble`, which is kept
unchanged as a backup. `web/games/ricochet/` is a copy of that repository's
`game/` folder (TV page, `pad/` phone page, `css/`, `js/`), and
`test/ricochet/run.js` is its `game/tests/run.js`. It keeps its own screens,
lobby, menus, phone controller and connection code: in the pack it looks and
plays exactly as it did on its own.

## What changed to fit it into the pack

Every change is marked `(party pack)` in the code.

- `js/pack-glue.js` (new): the pack's app (`window.packApp`) stands in for the
  old Ricochet Rumble app (`window.rrApp`), so Settings > Check for updates now
  updates the whole pack. It also passes the Android app's TV remote and Back
  button to the game.
- Title screen: an **All games** button next to Settings. Esc (or Back on the
  Android remote) on the title screen goes to the pack's home screen.
  "Quit Ricochet Rumble" in Settings is now "Quit Harris Party Pack".
- `js/wifi.js`: the join QR points at `games/ricochet/pad/` instead of `/pad/`,
  and a phone from another game's page is sent to Ricochet's phone page.
- `pad/pad.js`: when another game is on the TV, a Ricochet phone follows it to
  that game's phone page, like every other game's phones do.
- `app/main.js` (the desktop app): lets Wii Remotes / the DolphinBar and Bluetooth
  connect without the browser's device pickers, as the Ricochet Rumble app did.

Saved settings, names, hats and campaign progress live in the browser storage of
the app that runs the game, so in the pack app they start fresh.

The controller protocol is in [ricochet-protocol.md](ricochet-protocol.md).
