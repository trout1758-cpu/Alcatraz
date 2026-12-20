# Settlers Stage 2 (Playable Game) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Settlers playable end to end: the tablet shows the 3D island with the lobby, camera levels, tap-to-place, thrown dice and edge badges; phones are the hands; CPUs, disconnects, the turn timer and save/resume all work.

**Architecture:** `table.js` is the tablet's referee logic with no DOM (phones in, messages out, CPU pacing, timers, saving), tested in Node. The 3D view (ES modules over a vendored three.js) only draws what `table.js` reports and turns taps into `table.tap(...)`. Pure math for the camera and dice (`rig.js`, `dicepath.js`) is UMD and tested in Node. The phone page follows the Cut It Out! pad pattern.

**Tech Stack:** three.js 0.187.0 (`three.module.min.js` vendored, MIT), plain JS, WebAudio for sounds, `node:test`, Playwright (pre-installed) for the browser check.

**Spec:** Settlers: game design — https://claude.ai/artifact/Scde6VCkCzqh2sxhXSyGsY · Stage 1: `docs/superpowers/plans/2026-12-20-settlers-stage1-rules.md`

## Global Constraints

- Everything works offline on home Wi-Fi: no CDN; three.js lives in `web/games/settlers/js/vendor/`.
- Tablet-first: Galaxy Tab S8+ (2800×1752, touch). Render pixel ratio capped at 1.5; aim for 60 fps; a requestAnimationFrame loop that renders only while something moves or every 100 ms for ambient motion.
- The phone never shows a map. Every piece, and the robber, is placed by tapping a glowing spot on the tablet and confirmed on the active player's phone.
- Actions on the tablet are taps only (moved < 12 px and < 400 ms). Anything else is navigation. Pinch out goes up a camera level; double-tap a hex/piece = close-up; no idle auto-zoom; each new turn flies back to table view.
- Camera levels: table (straight down), board (≈40° tilt, turned so the active player's edge is at the bottom, one-finger pan, two-finger twist), close-up.
- Badges: one small badge per player on their own edge, facing them: color, name, VP, card count, dev card count, longest road / largest army marks; active one glows. No seats drawn, no face-down card piles.
- Dice: shake/drag on the phone, swipe up off the top to throw; the roll is decided when the throw arrives (RULES roll) and the animation lands on it, flying in from that player's edge.
- Disconnects never pause the game; a badge tap offers Skip turn / CPU takes over / Remove player (Remove asks to confirm). A person who returns takes back a CPU-run seat. An unknown phone mid-game gets "Are you one of these?".
- CPUs answer offers but never offer. Turn timer: lobby option, default off.
- Sound on the tablet only, synthesized with WebAudio (no audio files).
- Lobby options: board random/beginner, numbers random/spiral, timer off/60/90/120 s, Add CPU, drag seats along edges, Start with 3–4 seats.
- Connecting is Settlers' own: `/ws?role=game` on the tablet, `PHONE.query('settlers')` on phones, `PACK.wrongGame(m,'settlers')`, `PACK.joinUrl(url,'settlers')` for the QR.

## Review Focus

1. A phone that reconnects mid-placement (ghost chosen, not confirmed) must get its Confirm button back (Task 1 test `reconnect keeps a pending placement`).
2. Two phones sending at once (a discard and the active player's confirm) must not double-apply or drop either (Task 1 test `simultaneous discards and confirm`).
3. Tablet reload mid-game resumes with the same seats and phones rejoin without asking (Task 1 test `restore keeps seats and phones`).
4. A CPU seat whose person comes back mid-CPU-step must not have the CPU act after the hand-back (Task 1 test `hand back stops the CPU`).
5. Taps during camera fly-to must not place anything (Task 3 test `taps during a fly are ignored`).

---

### Task 1: Tablet referee logic (`table.js`)

**Files:** Create `web/games/settlers/js/table.js`; Test `test/settlers/tablelogic.test.js`

**Interfaces:**
- Consumes: `RULES`, `CPU`, `SEATS`, `BOARD` (stage 1).
- Produces: `TABLE.create({ send(pad, msg), emit(event), now() })` → table `T` with:
  - `T.join({pad, phone, name})`, `T.leave(pad)`, `T.message(pad, msg)` (phone → tablet)
  - tablet: `T.addCpu()`, `T.drop(seat)`, `T.moveSeat(seat, edge, pos)`, `T.setOption(key, value)` (`layout`, `tokens`, `timer`), `T.start()`, `T.tap(kind, id)` (`kind` = `'vertex'|'edge'|'hex'`), `T.badge(seat, choice)` (`'skip'|'cpu'|'remove'`), `T.tick()` (call every 250 ms)
  - `T.pending` → `null | {seat, kind:'settlement'|'road'|'city'|'robber', spots:[ids], at:id|null, free:boolean}`
  - `T.snapshot()` → JSON string; `TABLE.restore(json, deps)` → table
  - read-only `T.state` (RULES state or null in lobby), `T.seats` (SEATS table), `T.opts`, `T.badges()` → RULES.badges plus `{name, color, edge, pos, online, cpu, auto}`
- Phone → tablet messages: `{t:'hb'}`, `{t:'name', name}`, `{t:'claim', seat}`, `{t:'want', piece}` (`road|settlement|city`), `{t:'confirm'}`, `{t:'cancel'}`, `{t:'throw', power, angle}`, `{t:'act', a}` (passes `a` to RULES.apply for: discard, steal, buyDev, play, bankTrade, offer, answer, counter, confirmTrade, cancelOffer, endTurn, endRoadBuilding).
- Tablet → phone: `{t:'lobby', you:{seat,name,color}, seats:[{name,color,cpu}], canStart}`, `{t:'ask', choices}`, `{t:'watch'}`, `{t:'state', view, you:{seat,name,color}, names:[{name,color}], pending:{piece, ready:boolean}|null}`, `{t:'hb'}`, `{t:'reject', why:'removed'}`.
- Events to the view (`emit`): `{t:'lobby'}`, `{t:'start'}`, `{t:'rules', events}` (RULES events as returned), `{t:'throw', seat, edge, power, angle, dice}`, `{t:'pending'}`, `{t:'seats'}`, `{t:'over', seat}`.
- Behaviour: setup and robber phases open `pending` automatically for the acting seat; `want` opens it for builds; road-building opens a free road. `confirm` from `pending.seat` with `at` set applies the action; `cancel` clears it. CPU seats act one step per 900 ms (1800 ms after a throw), answer offers aimed at them after 1200 ms. Timer: when `opts.timer` > 0 and the active human seat's turn has run that long, `skipTurn`. An offline seat owing a discard is auto-discarded after 30 s. Phones get a fresh `state` after every change. `snapshot()` after every successful action is the caller's job (the page saves it).

- [ ] **Step 1: Tests** `lobby: phones join, CPUs fill, start needs 3-4`; `start renumbers seats by where they sit and deals the island from the options`; `setup opens a pending placement for the right seat; tap then confirm places it`; `a tap from a non-glowing spot does nothing`; `confirm from another seat is refused`; `want road shows spots; cancel clears them`; `throw rolls and emits the dice for the seat's edge`; `robber: 7 opens a hex placement after everyone discards`; `steal and trades pass through act`; `CPU seats play whole games by themselves via tick` (4 CPUs, advance fake clock until over); `CPU answers an offer aimed at it`; `timer skips a slow human`; `offline seat owing a discard is auto-discarded after 30 s`; `badge: cpu takes over, the person's phone takes it back`; `badge: remove drops the seat for good`; `unknown phone mid-game is asked, then claims`; `reconnect keeps a pending placement`; `simultaneous discards and confirm`; `restore keeps seats and phones`; `hand back stops the CPU`.
- [ ] **Steps 2–5:** fail → implement → pass → commit `Settlers: tablet referee logic`.

### Task 2: Vendored three.js + the island scene

**Files:** Create `web/games/settlers/js/vendor/three.module.min.js` (+ `LICENSE-three.txt`), `js/view/world.js`, `js/view/island.js`, `js/view/pieces.js`; Test: Playwright screenshot check in Task 8 (visual), plus `test/settlers/layout3d.test.js` for `island.js`'s pure helpers.

**Interfaces:** `world.js` exports `createWorld(canvas)` → `{scene, camera, renderer, render(), onFrame(fn), resize()}`. `island.js` exports `buildIsland(world, board /*RULES state.board*/)` → `{hexMesh(id), vertexPos(id), edgePos(id), setGlow(kind, ids), clearGlow()}` and pure helper `HEX_SIZE`, `toWorld(x, y)` (board units → world, y up). `pieces.js` exports `createPieces(world, island)` → `{sync(state, colors), ghost(kind, id, color)|ghost(null), robberTo(hex)}`.
- Low-poly code-built models: raised hex tiles with terrain-coloured tops and side skirts; forest = cone trees, pasture = sheep (boxes) + grass, fields = wheat rows, hills = clay mounds, mountains = rock cones, desert = dunes; number tokens as discs with canvas-texture numbers and pips (6/8 red); harbors = small docks with a rate sign; sea = large plane with gentle vertex waves; settlements/cities/roads as wooden-looking pieces in seat colours; robber as a dark pawn.
- [ ] **Step 1:** test `toWorld keeps the island centred and the hex size`; **Steps 2–5** as usual. Commit `Settlers: 3D island and pieces`.

### Task 3: Camera levels and touch

**Files:** Create `web/games/settlers/js/rig.js` (UMD, pure), `js/view/camera.js` (applies rig to three camera, gestures); Test `test/settlers/rig.test.js`.

**Interfaces:** `RIG.target(level, edge, pan, twist)` → `{pos:[x,y,z], look:[x,y,z], up:[x,y,z]}` for level `0|1|2`; `RIG.classify(points)` (pointer history) → `'tap'|'drag'|'pinch'|'twist'`; `RIG.createGestures({now})` → `{down(id,x,y), move(id,x,y), up(id,x,y)}` returning actions `{t:'tap',x,y}|{t:'doubletap',x,y}|{t:'pan',dx,dy}|{t:'zoom',scale}|{t:'twist',angle}`; `RIG.busy(flyingUntil, now)`.
- [ ] **Step 1: Tests** `table view looks straight down`; `board view puts the active edge at the bottom for each of 4 edges`; `a tap is short and still; a 20 px move is a drag`; `two fingers apart are a pinch, rotating is a twist`; `double tap within 300 ms`; `taps during a fly are ignored`.
- [ ] **Steps 2–5.** Commit `Settlers: camera levels and touch`.

### Task 4: Dice

**Files:** Create `web/games/settlers/js/dicepath.js` (UMD, pure), `js/view/dice.js`; Test `test/settlers/dicepath.test.js`.

**Interfaces:** `DICEPATH.make({edge, power, angle, faces:[a,b], seed})` → per die `{keys:[{t, pos:[x,y,z], quat:[x,y,z,w]}]}` over ~1.6 s; `DICEPATH.faceUp(quat)` → 1..6; `dice.js` exports `createDice(world)` → `{throw(path) → Promise}`.
- [ ] **Step 1: Tests** `dice start off the thrower's edge and end on the board`; `the final rotation shows the rolled faces`; `the two dice never end on top of each other`; `harder throws travel further`.
- [ ] **Steps 2–5.** Commit `Settlers: thrown dice`.

### Task 5: Tablet page

**Files:** Create `web/games/settlers/index.html`, `css/tablet.css`, `js/tablet.js` (module: connection to `/ws?role=game`, wiring table ↔ view, save to `localStorage['settlers-save']` after each change, Resume prompt), `js/view/overlay.js` (lobby edge tags with drag, options, QR, badges, badge menu, trade offer card, banners).
- [ ] Verify in Task 8. Commit `Settlers: tablet page`.

### Task 6: Phone page

**Files:** Create `web/games/settlers/pad/index.html`, `pad/pad.css`, `pad/pad.js`, `pad/icon.svg`, `pad/manifest.webmanifest`.
- Screens: join (name), lobby wait, ask ("Are you one of these?"), watch, game: hand fan with counts, dev cards, pieces left; action bar (Build road/settlement/city with costs, Buy dev, Trade, Play card, End turn) greyed per `view.options`; placement bar ("Tap a glowing spot on the board" → Confirm/Cancel); dice tray (drag, shake, flick up to throw); discard picker; steal picker (victims with counts, then face-down cards); trade builder (give/get steppers, pick players, bank/harbor tab); incoming offers (Accept/Counter/Decline); year of plenty/monopoly pickers; win screen.
- [ ] Verify in Task 8. Commit `Settlers: phone page`.

### Task 7: Sounds, shelf entry, docs

**Files:** Create `js/view/sfx.js` (WebAudio: dice clatter, card swish, wood clunk, robber thud, fanfare, ambient waves/birds; volume from pack prefs), `cover.svg`, `docs/games/settlers.md`; Modify `web/games/games.js` (entry `{id:'settlers', title:'Settlers', kind:'Tabletop island trading game', players:[3,4], minutes:'60–90', …}`), `README.md` games table.
- [ ] Commit `Settlers: sounds and shelf entry`.

### Task 8: Browser check

- [ ] Start `python3 launcher/server.py` (or the Node server) and drive with Playwright: tablet viewport 1400×876 (DPR 2), three phone pages (390×844); join, add one CPU, drag a seat, start; place setup by tapping the tablet canvas at projected spot coordinates and confirming on phones; throw dice; build; trade; end turn; reload the tablet and resume. Screenshots of each stage; console free of errors.
- [ ] `node --test test/*/*.test.js` all pass. Push, draft PR "Settlers stage 2: playable on tablet and phones".
