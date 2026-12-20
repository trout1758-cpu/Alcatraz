# Settlers Stage 1 (Rules, CPU, Seats) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A complete, tested base-game rules engine for Settlers (3–4 seats), a "decent" CPU player, and the Settlers seat/reconnect table, all as plain JavaScript with no browser or 3D ties.

**Architecture:** The tablet page will be the referee (stage 2). This stage builds the parts it calls: `board.js` (fixed 19-hex geometry + island layouts), `rules.js` (game state as plain JSON; `apply()` validates then mutates), `cpu.js` (picks one legal action at a time), `seats.js` (which phone owns which seat). Same UMD pattern as `web/games/cutitout/js/rules.js`: works as a browser global and via `require()` in tests.

**Tech Stack:** Plain ES2020 JavaScript, `node:test` + `node:assert/strict` (already used by CI: `node --test test/*/*.test.js`).

**Spec:** Settlers: game design — https://claude.ai/artifact/Scde6VCkCzqh2sxhXSyGsY

## Global Constraints

- No DOM, `window`, `document`, three.js or timers in any stage 1 file; each file ends with `if (typeof module === 'object' && module.exports) module.exports = X; else root.X = X;`.
- Game state is JSON-safe (no classes, Maps, Sets, functions, `undefined`); `JSON.parse(JSON.stringify(state))` must continue a game identically.
- All randomness comes from the seeded generator stored in `state.rng`; never `Math.random()` in rules/cpu.
- Base rules values: resources `wood brick wool grain ore`; bank 19 each; pieces per player 15 roads, 5 settlements, 4 cities; costs road = wood+brick, settlement = wood+brick+wool+grain, city = 2 grain+3 ore, dev card = wool+grain+ore; dev deck 14 knight, 5 victoryPoint, 2 roadBuilding, 2 yearOfPlenty, 2 monopoly; win at 10 VP on your own turn; longest road ≥5 segments (+2 VP); largest army ≥3 knights (+2 VP); discard half (rounded down) when holding more than 7 on a 7.
- Terrain: 4 forest(wood), 4 pasture(wool), 4 fields(grain), 3 hills(brick), 3 mountains(ore), 1 desert. Tokens: 2,3,3,4,4,5,5,6,6,8,8,9,9,10,10,11,11,12. Spiral token order: 5,2,6,3,8,10,9,12,11,4,8,10,9,4,5,6,3,11. Harbors: 4 generic 3:1 + one 2:1 per resource.
- Lobby options passed to `newGame`: `layout: 'random'|'beginner'`, `tokens: 'random'|'spiral'`.
- Connecting/reconnecting is Settlers' own (`seats.js`), not shared pack code.

## Review Focus

1. Saving and resuming mid-roll, mid-discard, mid-trade: a JSON round-trip at every phase must produce the same next results (Task 9 test `resume at every phase`).
2. A seat removed during its own turn, during a pending discard, or while it has an open trade offer must not deadlock the game (Task 9 tests).
3. Bank shortage when several players are owed the same resource: nobody gets it; one player owed gets what's left (Task 4 test).
4. Longest road broken by an opponent's settlement with a tie for the new longest: nobody holds it (Task 8 test).
5. CPU never sends an action that `apply` refuses, across many full games (Task 10 test).

---

### Task 1: Seeded random + board geometry

**Files:**
- Create: `web/games/settlers/js/board.js`
- Test: `test/settlers/board.test.js`

**Interfaces:**
- Produces: `BOARD.rng(seedOrState)` → `{ next(): number in [0,1), int(n): 0..n-1, state(): number }` (mulberry32; `state()` is the 32-bit state to store). `BOARD.GRAPH` (built once): `{ hexes: [{id,q,r,x,y,vertices:[6 vids],neighbors:[hexIds]}], vertices: [{id,x,y,hexes:[hexIds],adj:[vids],edges:[eids]}], edges: [{id,v:[a,b],x,y,coastal:boolean}], coast: [eids in clockwise order], harborSpots: [9 × {edge, vertices:[a,b]}] }`. Hex ids 0–18 in spiral order (outer ring clockwise from the top-left hex, then middle ring, then centre). Pointy-top hexes, unit size 1, centre (0,0).

- [ ] **Step 1: Write failing tests** `the board has 19 hexes, 54 corners and 72 edges`; `every corner touches 1–3 hexes and has 2–3 neighbours`; `the coast is 30 edges in a closed loop`; `9 harbor spots on distinct coastal edges with no shared corners`; `rng with the same seed repeats; state() resumes the sequence`.
- [ ] **Step 2: Run** `node --test test/settlers/*.test.js` → FAIL (module missing).
- [ ] **Step 3: Implement.** Vertices are deduplicated by rounding positions to 1e-6. Harbor spots: walk `coast` and take edges at gaps 3,3,4,3,3,4,3,3,4 starting from coast index 0.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `Settlers: board geometry and seeded dice`.

### Task 2: Island layouts

**Files:** Modify `board.js`; Test `test/settlers/board.test.js`

**Interfaces:**
- Produces: `BOARD.makeLayout({layout, tokens}, rng)` → `{ terrain: [19 × 'forest'|'pasture'|'fields'|'hills'|'mountains'|'desert'], tokens: [19 numbers, 0 on desert], harbors: [9 × 'any'|resource], robber: desertHexId }`. `BOARD.RESOURCE_OF = {forest:'wood', pasture:'wool', fields:'grain', hills:'brick', mountains:'ore', desert:null}`.

- [ ] **Step 1: Tests** `layouts have the right terrain and token counts` (both options, 50 seeds); `spiral tokens follow the standard order, skipping the desert`; `random tokens never put 6 and 8 (or 6/6, 8/8) on neighbouring hexes` (200 seeds); `the beginner layout is the same every time`; `harbors are 4 any + one of each resource`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Beginner layout is a fixed, hand-picked balanced array in the file (our own, not the boxed game's), with spiral tokens unless `tokens:'random'`. Random tokens: shuffle and retry until no red neighbours.
- [ ] **Step 4: Run** → PASS. **Step 5: Commit** `Settlers: random and beginner islands`.

### Task 3: New game + setup round

**Files:** Create `web/games/settlers/js/rules.js`; Test `test/settlers/setup.test.js`

**Interfaces:**
- Consumes: `BOARD.GRAPH`, `BOARD.makeLayout`, `BOARD.rng`.
- Produces: `RULES.newGame({seats: 3|4, layout, tokens, seed})` → state `{ seats:[{hand:{wood..ore}, devs:[], newDevs:[], knights:0, removed:false, pieces:{road,settlement,city}}], board:{...layout}, buildings:{[vid]:{seat,kind}}, roads:{[eid]:seat}, bank:{...}, deck:[...], phase, turn, order:[seats], setup:{step:'settlement'|'road', last:vid|null, index}, dice:null, rng:number, turnNo, devPlayed:false, offers:[], longest:null, army:null, winner:null, log:[] }`.
  `RULES.apply(state, seat, action)` → `{ok:true, events:[...]} | {ok:false, why:string}`; a refusal leaves `state` unchanged.
  Actions here: `{t:'placeSettlement', v}`, `{t:'placeRoad', e}`.
  `RULES.spots(state, seat, kind)` → legal vertex/edge ids for `'settlement'|'road'|'city'`.
- [ ] **Step 1: Tests** `setup goes 0,1,2,3 then 3,2,1,0, settlement then road`; `the distance rule blocks corners next to a building`; `a setup road must touch the settlement just placed`; `only the second settlement pays out, one card per touching resource hex`; `after setup the first seat is in phase 'roll'`; `wrong seat or wrong phase is refused with a reason and changes nothing`.
- [ ] **Step 2–4:** fail → implement → pass. **Step 5: Commit** `Settlers: new game and setup round`.

### Task 4: Dice, production, 7s and the robber

**Files:** Modify `rules.js`; Test `test/settlers/dice.test.js`

**Interfaces:** Actions `{t:'roll'}` (event `{t:'dice', dice:[a,b], gains:{[seat]:{res:n}}}`), `{t:'discard', cards:{res:n}}`, `{t:'moveRobber', hex}`, `{t:'steal', victim, pick}` (`pick` = index the player tapped among the victim's face-down cards; the hidden order is shuffled with `state.rng`). Phases `roll → main`, or on 7: `discard` (while anyone owes) → `robber` → `steal` (only when a victim with cards touches the hex) → `main`. `state.owed = {[seat]: n}`.
- [ ] **Step 1: Tests** `a roll pays settlements 1 and cities 2 for each matching hex`; `the robber's hex pays nothing`; `bank shortage: two players owed and not enough → nobody; one player owed → gets what's left`; `a 7 makes everyone over 7 cards discard half, all at once, in any order`; `discard must be exactly the owed count from cards you hold`; `the robber must move to a different hex`; `steal lists only neighbours with cards and moves one card`; `no victims skips straight to main`.
- [ ] **Steps 2–5** as above. Commit `Settlers: dice, production and the robber`.

### Task 5: Building and bank/harbor trades

**Files:** Modify `rules.js`; Test `test/settlers/build.test.js`

**Interfaces:** Actions `{t:'build', piece:'road'|'settlement'|'city', at}`, `{t:'bankTrade', give:res, get:res}`. `RULES.rates(state, seat)` → `{wood:4|3|2, ...}`. `RULES.COST`, `RULES.PIECES`.
- [ ] **Step 1: Tests** `a build takes its cost only when placed`; `can't build without the cards, the piece, or a legal spot`; `roads connect to your road or building and stop at an opponent's building`; `settlements need your road and the distance rule`; `a city replaces your settlement and returns it to your pieces`; `bank trades at 4:1, 3:1 with a generic harbor, 2:1 with that resource's harbor`; `the bank can't give what it doesn't have`.
- [ ] **Steps 2–5.** Commit `Settlers: building and bank trades`.

### Task 6: Development cards

**Files:** Modify `rules.js`; Test `test/settlers/devcards.test.js`

**Interfaces:** Actions `{t:'buyDev'}`, `{t:'play', card:'knight'|'roadBuilding'|'yearOfPlenty'|'monopoly', res?, res2?}`. Knight enters phase `robber` then returns to the phase it came from (`roll` or `main`); roadBuilding enters `roadBuilding` with `state.freeRoads` = min(2, roads left, …) and ends after two placements or `{t:'endRoadBuilding'}` when no spot remains.
- [ ] **Step 1: Tests** `the deck has 25 cards in the right mix`; `a card bought this turn can't be played`; `one card per turn, and a knight may come before the roll`; `year of plenty takes two from the bank (limited by the bank)`; `monopoly takes every card of that kind from everyone`; `road building places up to two free roads`; `victory point cards are never played and count only for their owner until the end`.
- [ ] **Steps 2–5.** Commit `Settlers: development cards`.

### Task 7: Player trading

**Files:** Modify `rules.js`; Test `test/settlers/trade.test.js`

**Interfaces:** Active seat: `{t:'offer', give:{}, get:{}, to:[seats]}` → offer `{id, from, give, get, to, answers:{[seat]:'accept'|'decline'|null}}` in `state.offers`; `{t:'confirmTrade', offer, with}`; `{t:'cancelOffer', offer}`. Other seats: `{t:'answer', offer, answer:'accept'|'decline'}`, `{t:'counter', offer, give, get}` (creates an offer from the counter-er to the active seat only). Only in phase `main`; all offers clear at end of turn.
- [ ] **Step 1: Tests** `an offer reaches only the seats it names`; `accepting needs the cards; confirming swaps them both ways`; `the active seat picks which acceptance to take`; `a counter goes only to the active player and they can confirm it`; `offers vanish at the end of the turn`; `nobody can offer cards they don't have or trade nothing for nothing`.
- [ ] **Steps 2–5.** Commit `Settlers: trading between players`.

### Task 8: Scoring, longest road, largest army, winning, ending turns

**Files:** Modify `rules.js`; Test `test/settlers/score.test.js`

**Interfaces:** Action `{t:'endTurn'}` (moves dev cards from `newDevs` to `devs`, resets `devPlayed`, next non-removed seat, phase `roll`). `RULES.roadLength(state, seat)` (longest simple trail, broken by opponents' buildings). `RULES.score(state, seat, {hidden})` → number (hidden = include VP cards). Win check after every action by the active seat → phase `over`, `state.winner`, event `{t:'win', seat}`.
- [ ] **Step 1: Tests** `longest road needs 5 and must be beaten, not tied`; `a road cut by a settlement shrinks; on a tie for the new longest nobody holds it`; `largest army needs 3 knights and must be beaten`; `10 points on your own turn wins, counting hidden VP cards`; `reaching 10 on someone else's turn waits until yours`; `endTurn is refused before rolling`.
- [ ] **Steps 2–5.** Commit `Settlers: scoring and winning`.

### Task 9: Views, removed seats, away discards, saving

**Files:** Modify `rules.js`; Test `test/settlers/table.test.js`

**Interfaces:**
- `RULES.view(state, seat)` → `{ seat, hand, devs, newDevs, pieces, phase, turn, mine:boolean, owe:n, offers:[visible to seat], options }` where `options = {roll, buildable:{road,settlement,city}, buyDev, playable:[cards], bankRates, endTurn}` (booleans/arrays the phone uses to grey buttons).
- `RULES.badges(state)` → per seat `{vp (public only), cards, devs, knights, longest:boolean, army:boolean, removed}`.
- Table actions (seat `-1` = the tablet): `{t:'removeSeat', seat}` (cards to bank, pieces stay and still block, skipped in turn order; if it was their turn, the turn passes; their owed discard and offers are cleared); `{t:'autoDiscard', seat}` (discards the owed count at random); `{t:'skipTurn', seat}` (rolls if needed, resolves any 7 for them with random choices, ends the turn).
- [ ] **Step 1: Tests** `view shows your hand but only counts for others`; `removing the player whose turn it is passes the turn`; `removing a player who owes a discard lets the 7 continue`; `auto-discard removes exactly the owed number`; `skip turn always ends in the next player's roll`; `resume at every phase: a JSON copy of the state makes the same moves as the original` (play 300 CPU-free scripted steps, round-trip at each phase).
- [ ] **Steps 2–5.** Commit `Settlers: table actions, views and saving`.

### Task 10: CPU player

**Files:** Create `web/games/settlers/js/cpu.js`; Test `test/settlers/cpu.test.js`

**Interfaces:**
- Consumes: `RULES.apply`, `RULES.spots`, `RULES.rates`, `RULES.view`, `BOARD.GRAPH`.
- Produces: `CPU.next(state, seat)` → one action for `RULES.apply`, or `null` when this seat has nothing to do. `CPU.answer(state, seat, offer)` → `'accept'|'decline'`. Uses its own `BOARD.rng(state.rng ^ seat)` so it never advances the game's dice.
- Approach: score corners by pip total (6/8 = 5 … 2/12 = 1) + new-resource bonus + harbor bonus; priorities each turn: city > settlement > road toward the best reachable open corner > dev card; bank-trade surplus toward the next priority; robber on the leader's best hex not touching itself, steal from the leader; discard what the next priority needs least; accept offers that move it closer to its next build and don't feed a player on 8+ VP.
- [ ] **Step 1: Tests** `four CPUs finish 30 seeded games with a winner in under 400 turns`; `every CPU action is accepted by apply` (same games, assert `ok`); `CPU setup picks a corner worth at least the median`; `CPU accepts a trade that completes a city and declines one that feeds a leader on 9`.
- [ ] **Steps 2–5.** Commit `Settlers: CPU players`.

### Task 11: Seats and reconnecting

**Files:** Create `web/games/settlers/js/seats.js`; Test `test/settlers/seats.test.js`

**Interfaces:** `SEATS.create()` → JSON-safe table `{ list:[{seat, phone:string|null, name, color, cpu:boolean, online:boolean, edge:0..3, pos:0..1}], started:false }`. `SEATS.join(t, {phone, name})` → `{kind:'seat', seat}` (known phone: marks online) | `{kind:'ask', choices:[{seat,name}]}` (game started, unknown phone, some human seat offline) | `{kind:'new', seat}` (lobby, room left) | `{kind:'watch'}`. `SEATS.claim(t, phone, seat)` → boolean (only an offline, non-CPU seat; the phone takes it over and any older phone id for it is dropped). `SEATS.leave(t, phone)`, `SEATS.addCpu(t)`, `SEATS.toCpu(t, seat)`, `SEATS.back(t, phone, seat)` (person retakes a CPU-run seat they owned), `SEATS.move(t, seat, edge, pos)` (lobby drag), `SEATS.order(t)` → seats sorted clockwise by edge then pos (the turn order).
- [ ] **Step 1: Tests** `the same phone gets the same seat back`; `an unknown phone mid-game is asked to pick from offline seats only`; `claiming an online seat is refused`; `a phone that left in the lobby frees its seat`; `turn order follows the edges clockwise, then position along the edge`; `a person can take back their seat from the CPU`.
- [ ] **Steps 2–5.** Commit `Settlers: seats and reconnecting`.

### Task 12: Wrap up

- [ ] Run `node --test test/*/*.test.js` → all pass (existing Alcatraz and Cut It Out! tests included).
- [ ] Push branch, open draft PR "Settlers stage 1: rules engine, CPU players and seats" (game is not on the shelf yet; stage 2 adds the tablet and phone pages and the `games.js` entry).
