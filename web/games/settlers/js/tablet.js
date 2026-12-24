// Settlers — the tablet page. The tablet is the referee (TABLE) and draws the island.
// Phones talk to it through the pack's local server: /ws?role=game.
import { createWorld } from './view/world.js';
import { buildIsland } from './view/island.js';
import { createPieces } from './view/pieces.js';
import { createCamera } from './view/camera.js';
import { createDice } from './view/dice.js';
import { createOverlay, cardsText, RES_ICON } from './view/overlay.js';
import { createSfx } from './view/sfx.js';
import { createFx } from './view/fx.js';
import { createSealife } from './view/sealife.js';
import { createCards } from './view/cards.js';
import { createRemote } from './view/remote.js';
import { createCutscenes } from './view/cutscene.js';
import { createRecap } from './view/recap.js';
import { createSkies } from './view/skies.js';

const { TABLE, RECAP, RULES, SEATS, PACK, BOARD, MUSIC, DEVCARDS, PROGRESSCARDS, CITIES, PLAYBOOK, EXPLORERS } = window;
const SAVE = 'settlers-save';
const $ = (id) => document.getElementById(id);
const sfx = createSfx();

// Settings > Playing on: a tablet lying flat, or a TV that everyone looks at from the same
// side and nobody can touch. Whether the board turns to each player on a TV.
const recall = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const remember = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
const SCREEN = 'hpp-settlers-screen', TV_TURN = 'hpp-settlers-tv-turn';
let tv = recall(SCREEN) === 'tv';
let tvTurn = recall(TV_TURN) !== 'off';

// Settings > Settlers tutorial: the parts of the play-along tutorial switched on for the phones.
// Each player can still switch their own on or off (js/tutor.js).
const TUTOR = 'hpp-settlers-tutorial';
let tutor = {};
try { tutor = JSON.parse(recall(TUTOR)) || {}; } catch (e) { /* nothing kept yet */ }

// ---- the 3D world ---------------------------------------------------------------------
const world = createWorld($('world'));
const fx = createFx(world);
const sealife = createSealife(world);
const cards = createCards(world);
let island = null, pieces = null;
let instantSync = false; // a fresh island shows its pieces at once (a resumed game)
let glowKey = '';
// the camera keeps one handle while islands come and go
const islandRef = {
  faceAngle: (a) => island && island.face(a),
};
const camera = createCamera(world, islandRef, { onTap });
const dice = createDice(world);

// Settings > Graphics quality: the detailed tiles, or the simple old ones (remembered here)
const LOOKS = 'hpp-settlers-graphics';
let fine = true;
try { fine = localStorage.getItem(LOOKS) !== 'low'; } catch (e) { /* private mode */ }

// Settings > Day, night and weather: the light and the sky change as the turns go by
const SKY = 'hpp-settlers-skies';
let skyOn = recall(SKY) !== 'off';
const skies = createSkies(world, { sfx, pieces: () => pieces, fine: () => fine });

function showIsland(board) {
  if (island) island.dispose();
  if (pieces) pieces.dispose();
  island = buildIsland(world, board, fx, fine);
  // the 5-6 player island is bigger: the camera stands back, the surf goes round it
  const g = BOARD.graph(board.size), base = BOARD.graph('base');
  const scale = Math.max(g.reach.x / base.reach.x, g.reach.y / base.reach.y);
  world.setScale(scale);
  // (the Explorers' sea is wide but no taller: from less far back it still fits, either way round)
  camera.setScale(/voyage/.test(board.size) ? scale * 0.86 : scale);
  sealife.setIsland(board, fine);
  pieces = createPieces(world, island, fx);
  instantSync = true;
  glowKey = '';
}
// the same board again after the looks were changed, once nothing is moving on it
let relooking = 0;
function relook() {
  clearTimeout(relooking);
  if (cine.playing || (T.state && T.veil)) { relooking = setTimeout(relook, 300); return; }
  showIsland(island.board);
  schedule();
}
// before a game: a sample island (the beginner layout) sits behind the lobby, the big
// one while 5-6 players is ticked, the one out at sea with Seafarers
let sampleSize = null;
function showSample(ex) {
  const size = RULES.EXPANSIONS.filter((x) => ex[x.id]).map((x) => x.id).join('+');
  if (size === sampleSize) return;
  sampleSize = size;
  showIsland(RULES.newGame({ seats: 4, layout: 'beginner', tokens: 'spiral', seed: 1, expansions: Object.assign({}, ex) }).board);
}
showSample({});

// ---- the overlay ------------------------------------------------------------------------
const overlay = createOverlay($('hud'), {
  move: (seat, edge, pos) => T.moveSeat(seat, edge, pos),
  reorder: (seat, index) => T.reorder(seat, index),
  drop: (seat) => T.drop(seat),
  badge: (seat, choice) => T.badge(seat, choice),
  menuInfo: (seat) => {
    const e = SEATS.bySeat(T.seats, seat);
    if (!T.state || !e || e.gone || T.state.phase === 'over') return null;
    return { name: e.name, canSkip: actor() === seat || T.inWindow(seat), skipLabel: T.inWindow(seat) ? 'Done building' : null, canCpu: !e.cpu && !e.auto, canRemove: true };
  },
  relayout: () => schedule(),
});

// ---- cutscenes for the big moments ----------------------------------------------------------
const cine = createCutscenes({
  world, camera, fx, sfx, hud: $('hud'),
  pieces: () => pieces,
  island: () => island,
  board: () => T.state && T.state.board,
  state: () => T.state,
  hold: (ms) => T.hold(ms),
  name: (seat) => nameOf(seat),
  color: (seat) => (entry(seat) ? entry(seat).color : '#ffcf6b'),
  edge: (seat) => edgeOf(seat),
  turnEdge,
  sting: () => { if (MUSIC.on) MUSIC.sting('win'); else sfx.play('win'); }, // one jingle, not two
  revealed: () => { if (island && T.state) sealife.setIsland(island.board, fine); },
  winLine: (seat) => {
    const b = T.badges().find((x) => x.seat === seat);
    const vpc = vpCards(seat);
    return b ? `${b.vp} points${vpc ? `, with ${vpc} hidden victory point card${vpc > 1 ? 's' : ''}` : ''}` : '';
  },
});
// a seat's secret victory point cards, shown when the game ends
function vpCards(seat) {
  const p = T.state && T.state.seats[seat];
  return p && !T.state.men ? p.devs.concat(p.newDevs).filter((c) => c === 'victoryPoint').length : 0;
}

// ---- the referee ------------------------------------------------------------------------
const pads = new Set();
const padInfo = new Map(); // pad -> { pad, phone, name }, to hand to a resumed game
// while the Resume question is up, phones wait: nothing joins the lobby and nothing is saved
let asking = false;
let ws = null;
const enc = new TextEncoder(), dec = new TextDecoder();

function send(pad, msg) {
  if (!ws || ws.readyState !== 1) return;
  const body = enc.encode(JSON.stringify(msg));
  const out = new Uint8Array(body.length + 1);
  out[0] = pad;
  out.set(body, 1);
  ws.send(out);
}

const deps = { send, emit, tv: () => tv, tutor: () => tutor, now: () => Date.now(), seed: (Math.random() * 2 ** 32) >>> 0 };
let T = TABLE.create(deps);

function actor() {
  const s = T.state;
  if (!s || s.phase === 'over') return null;
  return RULES.actor(s);
}
// phones moving the view and the pieces, on a TV
const remote = createRemote({ table: () => T, island: () => island, camera, moved: () => schedule(), send });
const entry = (seat) => SEATS.bySeat(T.seats, seat);
const colors = () => T.seats.list.slice().sort((a, b) => a.seat - b.seat).map((e) => e.color);
const nameOf = (seat) => (entry(seat) ? entry(seat).name : 'Someone');

// ---- what the referee tells the view -------------------------------------------------------
let lastActor = null;
let diceBusy = Promise.resolve();
let diceAway = 0;
// Cities & Knights: each seat's active strength as the dice left it, for the attack's scene
// (the rules stand every knight down at once)
let armies = [];
function armyNow() {
  const men = Object.values((T.veil && T.veil.board && T.veil.board.men) || {});
  return T.state.seats.map((_, seat) => ({ seat, n: men.filter((m) => m.seat === seat && m.active).reduce((n, m) => n + m.level, 0) })).filter((x) => x.n);
}
function emit(ev) {
  switch (ev.t) {
    case 'start':
      cine.reset();
      showIsland(T.state.board);
      camera.reset();
      sampleSize = null;
      lastActor = null;
      $('lobby').classList.add('hidden');
      $('win').classList.add('hidden');
      MUSIC.play('island');
      if (MUSIC.on) MUSIC.sting('start'); else sfx.play('start'); // one jingle, not two
      break;
    case 'throw': {
      sfx.play('dice');
      clearTimeout(diceAway);
      diceBusy = dice.roll(tv ? Object.assign({}, ev, { edge: 0 }) : ev).then(() => {
        sfx.play('land');
        diceAway = setTimeout(() => dice.clear(), 3500); // off the board before they hide a number
      });
      break;
    }
    case 'rules':
      // what a roll pays out shows once the dice have landed
      if (ev.events.some((e) => e.t === 'attack')) armies = armyNow();
      diceBusy.then(() => { for (const e of ev.events) story(e); });
      break;
    case 'over':
      // the win plays out on the board, then the scores
      diceBusy.then(() => cine.win(ev.seat, () => { showWin(); MUSIC.play('lobby'); }));
      break;
    default:
  }
  schedule();
}

// a banner that waits for the cutscenes, and for the banner before it, to finish
let sayAt = 0;
function say(text, seat, color) {
  const now = performance.now();
  const at = Math.max(now + Math.max(0, cine.eta() - 0.6) * 1000, sayAt);
  sayAt = at + 1800;
  setTimeout(() => overlay.banner(text, edgeOf(seat), color || (entry(seat) && entry(seat).color)), at - now);
}
// once the scenes playing now are over
const later = (fn) => setTimeout(fn, Math.max(0, cine.eta() - 0.4) * 1000);
const PLACE = { forest: 'forest', pasture: 'pasture', fields: 'wheat field', hills: 'hills', mountains: 'mountains' };

// one rules event -> a sound, a float over a badge, or a banner
function story(e) {
  switch (e.t) {
    case 'dice':
      payOut(e);
      for (const [seat, cards] of Object.entries(e.gains || {})) {
        const text = cardsText(cards);
        if (text) overlay.float(+seat, `+ ${text}`);
      }
      for (const [seat, n] of Object.entries(e.fish || {})) overlay.float(+seat, `+ ${n} 🐟`);
      for (const [seat, n] of Object.entries(e.coins || {})) overlay.float(+seat, `+ ${n} 🪙`);
      for (const [seat, n] of Object.entries(e.gold || {})) overlay.float(+seat, `${(e.aqueduct || []).includes(+seat) && n === 1 ? '+ 1 card of choice' : `+ ${n} gold`}`);
      if (e.dice && e.dice[0] + e.dice[1] === 7) {
        const ex = (T.state && T.state.expansions) || {};
        overlay.banner(ex.explorers ? 'Seven! A pirate sets sail' : ex.seafarers ? 'Seven! The robber or the pirate' : 'Seven! The robber wakes up', edgeOf(e.seat), '#ff8072');
        sfx.play('robber');
      } else if (Object.keys(e.gains || {}).length || Object.keys(e.gold || {}).length || Object.keys(e.fish || {}).length) sfx.play('gain');
      break;
    // Cities & Knights
    case 'payout': // what a roll paid, once the barbarians were dealt with
      payOut(e);
      for (const [seat, cards] of Object.entries(e.gains || {})) { const text = cardsText(cards); if (text) overlay.float(+seat, `+ ${text}`); }
      for (const [seat, n] of Object.entries(e.fish || {})) overlay.float(+seat, `+ ${n} 🐟`);
      for (const [seat, n] of Object.entries(e.coins || {})) overlay.float(+seat, `+ ${n} 🪙`);
      if (Object.keys(e.gains || {}).length) sfx.play('gain');
      break;
    case 'ship': if (e.at < CITIES.SAIL) sfx.play(e.at >= CITIES.SAIL - 2 ? 'warhorn' : 'ship'); break;
    case 'attack': cine.attack(e, armies, schedule); break;
    case 'pillage':
      later(() => { if (island) fx.dust(island.vertexPos(e.at, 0.1), 14, '#8a7f75'); overlay.float(e.seat, '− 1 city', 'loss'); sfx.play('slam'); });
      break;
    case 'drew': later(() => { overlay.float(e.seat, e.card ? `+ ${PROGRESSCARDS.CARDS[e.card].name}: 1 point` : `+1 ${CITIES.TRACKS[e.track].name} card`); sfx.play('card'); if (e.card) overlay.played(e.seat, PROGRESSCARDS.html(e.card)); }); break;
    case 'improve': {
      const T0 = CITIES.TRACKS[e.track];
      say(`${nameOf(e.seat)} builds ${/^[AEIOU]/.test(T0.levels[e.level - 1]) ? 'an' : 'a'} ${T0.levels[e.level - 1]}`, e.seat);
      sfx.play('build');
      break;
    }
    case 'metropolis': cine.metropolis(e.seat, e.track, e.at, e.from); break;
    case 'wall': case 'knight': setTimeout(() => sfx.play('build'), 400); break;
    case 'activate': sfx.play('chime', 4); break;
    case 'strengthen': sfx.play('chime', 7); overlay.float(e.seat, `${CITIES.RANK[e.level][0].toUpperCase()}${CITIES.RANK[e.level].slice(1)} knight`); break;
    case 'knightMoved':
      sfx.play('road');
      if (e.foe !== null) say(`${nameOf(e.seat)} drives out ${nameOf(e.foe)}’s knight`, e.seat);
      break;
    case 'knightGone': overlay.float(e.seat, '− 1 knight', 'loss'); sfx.play('steal'); break;
    case 'chase': say(`${nameOf(e.seat)}’s knight chases the robber`, e.seat); sfx.play('drum'); break;
    case 'progress':
      overlay.banner(`${nameOf(e.seat)} plays ${PROGRESSCARDS.CARDS[e.card].name}`, edgeOf(e.seat), entry(e.seat) && entry(e.seat).color);
      overlay.played(e.seat, PROGRESSCARDS.html(e.card, { seafarers: !!T.state.expansions.seafarers }), ['roadBuilding', 'bishop'].includes(e.card));
      if (e.kind) overlay.float(e.seat, `${RES_ICON[e.kind]}`);
      sfx.play('card');
      break;
    case 'take': overlay.float(e.from, `− ${e.n} ${e.kind ? RES_ICON[e.kind] : e.n > 1 ? 'cards' : 'card'}`, 'loss'); overlay.float(e.to, `+ ${e.n} ${e.kind ? RES_ICON[e.kind] : e.n > 1 ? 'cards' : 'card'}`); sfx.play('steal'); break;
    case 'spied': overlay.float(e.from, '− 1 progress card', 'loss'); overlay.float(e.to, '+ 1 progress card'); sfx.play('steal'); break;
    case 'swap': if (island) island.swap(e.hexes[0], e.hexes[1]); sfx.play('whoosh'); break;
    case 'merchant': setTimeout(() => sfx.play('build'), 400); overlay.float(e.seat, '+1 point'); if (e.from !== null && e.from !== e.seat) overlay.float(e.from, '−1 point', 'loss'); break;
    case 'roadGone': overlay.float(e.seat, '− 1 road', 'loss'); sfx.play('steal'); break;
    case 'gold': overlay.float(e.seat, `+ ${cardsText(e.cards)}`); sfx.play('gain'); break;
    // Explorers
    case 'launch': case 'wind': case 'sail': case 'haul': case 'deliver': case 'shoal': case 'befriend': case 'raidLair': case 'capture': case 'driveOff': case 'toll': case 'lead': voyage(e); break;
    case 'discover':
      if (e.terrain === 'sea' || e.terrain === 'shoal') pieces.fleet.fogAhead(e.hex, cine.eta() + 1.7); // a caravel waits for the fog to lift
      cine.discover(e.seat, e.hex, e.terrain, e.token, e.gains); break;
    case 'island':
      // the new settlement goes up first, then the bonus
      setTimeout(() => overlay.banner(`${nameOf(e.seat)} settles a new island  ·  +2 points`, edgeOf(e.seat), entry(e.seat) && entry(e.seat).color), Math.max(0, cine.eta() - 0.6) * 1000);
      break;
    case 'pirate': cine.pirate(e.hex, T.state.turn); break;
    // Traders & Barbarians
    case 'fish':
      overlay.float(e.seat, `− ${e.cost} 🐟`, 'loss');
      if (e.use === 'robber') { say(`${nameOf(e.seat)} sends the robber home`, e.seat); sfx.play('robber'); }
      else if (e.use === 'road') say(`${nameOf(e.seat)} builds a road for fish`, e.seat);
      break;
    case 'boot':
      say(e.from === null ? `${nameOf(e.to)} fishes up the old boot!` : `${nameOf(e.from)} gives ${nameOf(e.to)} the old boot`, e.to);
      sfx.play('steal');
      break;
    case 'coins': overlay.float(e.seat, `+ ${e.n} 🪙`); break;
    case 'coinTrade': overlay.float(e.seat, `− ${e.n} 🪙   + 1 ${RES_ICON[e.get]}`); sfx.play('coin'); break;
    case 'baron': if (e.seat !== null) { say(`${nameOf(e.seat)} is the richest  ·  +1 point`, e.seat); sfx.play('fanfare'); } break;
    case 'camel': setTimeout(() => sfx.play('road'), 400); break;
    case 'raid':
      if (e.n >= RULES.RAID.full) say(`Raiders overrun the ${T.state.board.tokens[e.hex]} ${PLACE[T.state.board.terrain[e.hex]] || 'tile'}`, T.state.turn, '#ff8072');
      setTimeout(() => sfx.play('drum'), 400);
      break;
    case 'fight':
      if (island) fx.dust(island.raiderPos(e.hex, T.state.raids[e.hex] ? 1 : 0), 10, '#cfc6b4');
      overlay.float(e.seat, '+ 1 🪓');
      sfx.play('slam');
      if (e.point) say(`${nameOf(e.seat)} has captured ${e.trophies} raiders  ·  +1 point`, e.seat);
      break;
    case 'harbormaster':
      if (e.seat !== null) { say(`${nameOf(e.seat)} is the harbormaster  ·  +2 points`, e.seat); sfx.play('fanfare'); }
      else if (e.from !== null) say('Nobody is the harbormaster now', e.from, '#c9c2b4');
      break;
    case 'moveShip': setTimeout(() => sfx.play('ship'), 400); break;
    case 'gains':
      for (const [seat, cards] of Object.entries(e.gains || {})) { const text = cardsText(cards); if (text) overlay.float(+seat, `+ ${text}`); }
      sfx.play('gain');
      break;
    case 'build':
      // settlements and cities get built on screen (not the quick setup ones)
      if (e.piece === 'settler' || e.piece === 'crew') { sfx.play('build'); break; }
      if (!e.setup && ['settlement', 'city', 'port'].includes(e.piece)) cine.build(e.seat, e.piece, e.at);
      else setTimeout(() => sfx.play(e.piece === 'ship' || e.piece === 'caravel' ? 'ship' : e.piece === 'road' || e.piece === 'bridge' ? 'road' : 'build'), 400); // when it lands
      break;
    case 'buyDev': overlay.float(e.seat, '+1 development card'); sfx.play('card'); break;
    case 'play': overlay.banner(`${nameOf(e.seat)} plays ${CARD[e.card] || 'a card'}`, edgeOf(e.seat), entry(e.seat) && entry(e.seat).color); overlay.played(e.seat, DEVCARDS.html(e.card, { seafarers: !!T.state.expansions.seafarers }), e.card === 'knight' || e.card === 'roadBuilding'); sfx.play('card'); break;
    case 'discard': overlay.float(e.seat, `− ${e.n} cards`, 'loss'); break;
    case 'robber': cine.robber(e.hex, T.state.turn); break;
    case 'steal': overlay.float(e.from, '− 1 card', 'loss'); overlay.float(e.to, '+ 1 card'); sfx.play('steal'); break;
    case 'trade':
      overlay.float(e.a, `− ${cardsText(e.give)}   + ${cardsText(e.get)}`);
      overlay.float(e.b, `− ${cardsText(e.get)}   + ${cardsText(e.give)}`);
      sfx.play('trade');
      break;
    case 'bankTrade': overlay.float(e.seat, `− ${e.n} ${RES_ICON[e.give]}   + 1 ${RES_ICON[e.get]}`); sfx.play('trade'); break;
    case 'longest':
      if (e.seat !== null && e.seat !== undefined) cine.longest(e.seat, e.from, RULES.longestPath(T.state, e.seat), RULES.roadLength(T.state, e.seat));
      else if (e.from !== null && e.from !== undefined) overlay.banner('Nobody holds the longest road now', edgeOf(e.from), '#c9c2b4');
      break;
    case 'army':
      if (e.seat !== null && e.seat !== undefined) cine.army(e.seat, e.from, T.state.seats[e.seat].knights);
      else if (e.from !== null && e.from !== undefined) overlay.banner('Nobody holds the largest army now', edgeOf(e.from), '#c9c2b4');
      break;
    case 'offer': sfx.play('offer'); break;
    case 'removed': PACK.toast(`${nameOf(e.seat)} left the game`); break;
    default:
  }
}
// Explorers: what the caravels are up to
function voyage(e) {
  const at = (h = 0.1) => island.hexPos(e.hex, h);
  switch (e.t) {
    case 'launch': setTimeout(() => sfx.play('ship'), 700); break;
    case 'wind': overlay.float(e.seat, `− 1 ${RES_ICON.wool}   + ${EXPLORERS.WIND} tiles a caravel`); sfx.play('whoosh'); break;
    case 'sail': pieces.fleet.course(e.seat, e.path); sfx.play('ship'); break;
    case 'haul': later(() => { overlay.float(e.seat, '🐟 aboard'); sfx.play('gain'); }); break;
    case 'deliver': {
      const n = T.state.seats[e.seat][e.what === 'haul' ? 'catches' : 'spices'];
      setTimeout(() => {
        overlay.float(e.seat, `+ ${e.points} point${e.points > 1 ? 's' : ''}`);
        say(e.what === 'haul' ? `${nameOf(e.seat)} brings home a catch of fish  ·  +1 point` : `${nameOf(e.seat)} brings home ${n > 1 ? 'more ' : ''}spice  ·  +${e.points} points`, e.seat);
        sfx.play('award');
      }, 900);
      break;
    }
    case 'shoal': fx.dust(at(), 8, '#ffffff'); break;
    case 'befriend': say(`${nameOf(e.seat)} makes friends in a spice village`, e.seat); setTimeout(() => sfx.play('fanfare'), 400); break;
    case 'raidLair': if (e.n < EXPLORERS.LAIR.crews) { say(`${nameOf(e.seat)} lands at a pirate lair  ·  ${e.n} of ${EXPLORERS.LAIR.crews} crews`, e.seat); setTimeout(() => sfx.play('drum'), 400); } break;
    case 'capture': cine.capture(e.hex, e.seat, e.points, e.token); break;
    case 'driveOff': fx.dust(at(), 16, '#ffffff'); say(`${nameOf(e.seat)} drives off ${nameOf(e.owner)}’s pirate`, e.seat); sfx.play('slam'); break;
    case 'toll': overlay.float(e.seat, `− ${e.n} 🪙`, 'loss'); overlay.float(e.to, `+ ${e.n} 🪙`); sfx.play('steal'); break;
    case 'lead':
      // (after the delivery or the raid that earned it)
      setTimeout(() => {
        if (e.seat !== null) { say(`${nameOf(e.seat)} is the ${EXPLORERS.LEADS[e.mission].title}  ·  +${EXPLORERS.LEAD} point`, e.seat); sfx.play('fanfare'); }
        else if (e.from !== null) say(`Nobody is the ${EXPLORERS.LEADS[e.mission].title} now`, e.from, '#c9c2b4');
      }, Math.max(2600, (cine.eta() + 0.4) * 1000));
      break;
    default:
  }
}
// a roll: the tiles with that number light up, and their cards fly to the players who earned them
function payOut(e) {
  const s = T.state;
  if (!s || !e.dice || !island) return;
  const sum = e.dice[0] + e.dice[1];
  if (sum === 7) return;
  const g = BOARD.graph(s.board.size);
  const hexes = g.hexes.filter((h) => (s.board.tokens[h.id] === sum && !RULES.overrun(s, h.id) || s.board.terrain[h.id] === 'lake' && BOARD.FISH.lake.includes(sum)) && h.id !== s.board.robber).map((h) => h.id);
  island.pulse(hexes);
  const gains = e.gains || {};
  let delay = 0.2;
  for (const h of hexes) {
    const res = BOARD.RESOURCE_OF[s.board.terrain[h]];
    for (const v of g.hexes[h].vertices) {
      const b = s.buildings[v];
      if (!b || !gains[b.seat] || !gains[b.seat][res]) continue;
      const to = overlay.badgePoint(b.seat);
      if (!to) continue;
      // (Cities & Knights: a city's second card from three of the lands is a commodity)
      const com = s.men && b.kind === 'city' ? CITIES.FROM[s.board.terrain[h]] : null;
      cards.fly(island.vertexPos(v, 0.4), to, res, b.kind === 'city' && !com ? 2 : 1, delay);
      if (com && gains[b.seat][com]) cards.fly(island.vertexPos(v, 0.4), to, com, 1, delay + 0.12);
      delay += 0.08;
    }
  }
}
const CARD = { knight: 'a knight', roadBuilding: 'road building', yearOfPlenty: 'year of plenty', monopoly: 'monopoly' };
const edgeOf = (seat) => (!tv && entry(seat) ? entry(seat).edge : 0); // (a TV: everyone is at the bottom)
// the screen edge of the player whose turn it is: "down" in the tilted view and every cutscene.
// Not of someone else who has to act for a moment (a discard, a camel, the building window).
function turnEdge() {
  const s = T.state;
  return s ? edgeOf(s.phase === 'setup' ? RULES.actor(s) : s.turn) : null;
}

// A TV: which side of the board (an angle, 0 as it was laid out) is toward the players. Each
// has their own, spread evenly round it: by sixths, so the island always lies straight, or by
// quarters for the oblong sea.
function turnAngle() {
  const s = T.state;
  if (!tv || !tvTurn || !s) return 0;
  const parts = /sea|voyage/.test(s.board.size) ? 4 : 6;
  return (Math.round((T.viewer() * parts) / s.seats.length) * 2 * Math.PI) / parts;
}

// ---- drawing, at most once a frame -----------------------------------------------------------
let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; draw(); save(); });
}

function draw() {
  const s = T.state;
  document.body.classList.toggle('in-game', !!s);
  skies.follow(s && skyOn ? { seed: T.seed, turn: s.turnNo, seats: s.seats.length } : null, !!s && instantSync);
  if (!s) { drawLobby(); return; }
  // (raiders a 7 brings land with the dice, not before)
  // (nor do the barbarians: the board stays as it was before the roll)
  pieces.sync(T.veil ? Object.assign({}, s, T.veil.board, T.veil.raids ? { raids: T.veil.raids } : {}) : s, colors(), instantSync);
  instantSync = false;

  // the camera leans toward whoever's turn it is (during a cutscene it goes there once the
  // scene hands it back)
  if (s.phase !== 'over') { camera.setEdge(turnEdge()); if (tv) camera.turnTo(turnAngle()); }
  const a = actor();
  const win = s.phase === 'special' && s.special ? s.special.open : [];
  // 5-6 players: between turns a building window opens for everyone who can build. The
  // view stays put; one banner, and the badges of those who may build glow and count down.
  if (win.length && lastActor !== `w${s.turnNo}`) {
    lastActor = `w${s.turnNo}`;
    if (win.some((k) => !SEATS.robot(T.seats, k))) { overlay.banner('Building time', edgeOf(s.turn), '#ffcf6b'); sfx.play('tap'); }
  }
  // (someone placing a camel in the window is not a new turn)
  if (a !== null && a !== lastActor && !s.special) {
    lastActor = a;
    const e = entry(a);
    overlay.banner(s.phase === 'setup' ? `${e.name}'s setup turn` : `${e.name}'s turn`, edgeOf(a), e.color);
    sfx.play('turn');
  }

  // what glows, and the ghost piece waiting for Confirm
  const p = T.pending;
  const stands = (v) => !!(s.buildings[v] || (s.men && s.men[v]));
  const human = p && !SEATS.robot(T.seats, p.seat);
  // the building window: everyone's placements at once, each ghost in its owner's color
  const wp = human ? [] : Object.values(T.wpend).filter((w) => !SEATS.robot(T.seats, w.seat));
  // on a TV each piece is held over a spot from its player's phone (remote.js)
  if (tv) camera.wide(wp.length > 0);
  remote.sync();
  drawHeld(s, human ? p : null, wp);
  const key = tv ? JSON.stringify(['tv', human ? [p.kind, p.spots, p.at, p.roadSpots, remote.at(p.seat)] : wp.map((w) => [w.seat, w.kind, w.spots, remote.at(w.seat)])]) : human ? JSON.stringify([p.kind, p.spots, p.at, p.road, p.roadSpots]) : wp.length ? JSON.stringify(wp.map((w) => [w.seat, w.kind, w.spots, w.at])) : '';
  if (key !== glowKey && tv) {
    glowKey = key;
    for (let k = 0; k < 8; k++) pieces.ghost(null, null, null, k);
    const all = human ? T.placements().filter((x) => x.seat === p.seat) : wp.length ? T.placements() : [];
    if (!all.length) island.setGlow(null);
    else {
      const at = all.map((x) => remote.at(x.seat));
      if (human && all[0].first !== null && all[0].shape === all[0].shape0) at.push(p.at);
      island.setGlow(all[0].shape, [...new Set(all.flatMap((x) => x.ids).concat(at))].filter((x) => x !== null), at, stands, human ? entry(p.seat).color : '#ffffff');
      // what the first step of two put down stays, see-through
      if (human && all[0].first !== null) pieces.ghost(pieceFor(p, s, p.at), p.at, entry(p.seat).color, 0);
    }
  } else if (key !== glowKey && wp.length) {
    glowKey = key;
    pieces.ghost(null, null, null, 0);
    pieces.ghost(null, null, null, 1);
    const ids = [...new Set(wp.flatMap((w) => w.spots))];
    island.setGlow('vertex', ids, wp.map((w) => w.at).filter((x) => x !== null), stands);
    for (let k = 0; k < 6; k++) {
      const w = wp.find((x) => x.seat === k);
      pieces.ghost(w && w.at !== null ? w.kind : null, w ? w.at : null, w ? entry(k).color : null, 2 + k);
    }
  } else if (key !== glowKey) {
    glowKey = key;
    for (let k = 0; k < 6; k++) pieces.ghost(null, null, null, 2 + k);
    const KIND = { settlement: 'vertex', city: 'vertex', road: 'edge', bridge: 'edge', ship: 'edge', camel: 'edge', robber: 'hex', fight: 'hex' };
    Object.assign(KIND, CITIES.TAP, EXPLORERS.TAP);
    const color = human ? entry(p.seat).color : null;
    if (!human) island.setGlow(null);
    // setup: corners glow until one is picked, then the roads next to it
    else if (p.kind === 'setup') island.setGlow(p.at === null ? 'vertex' : 'edge', p.at === null ? p.spots : p.roadSpots, p.at === null ? null : p.road);
    // moving a ship: the ships that can move glow, then where the picked one can sail
    else if (p.kind === 'moveShip') island.setGlow('edge', p.at === null ? p.spots : p.roadSpots.concat([p.at]), p.at === null ? null : p.road === null ? p.at : p.road);
    // sailing: the caravels that can sail, then the tiles the picked one can reach
    else if (p.kind === 'sail') island.setGlow('hex', p.at === null ? p.spots : p.roadSpots.concat([p.at]), p.at === null ? null : p.road === null ? p.at : p.road);
    // Cities & Knights' two-tap pieces: the first one picked, then what goes with it
    else if (CITIES.TWO.includes(p.kind) && p.at !== null) {
      // (a road the Diplomat lifts and one it lands on, or two knights, or two numbers)
      island.setGlow(KIND[p.kind], p.roadSpots.concat([p.at]), p.road === null ? p.at : [p.at, p.road], stands);
    } else island.setGlow(KIND[p.kind], p.spots, p.at, stands);
    pieces.ghost(human && p.at !== null ? pieceFor(p, s, p.at) : null, human ? p.at : null, color, 0, human ? p.seat : null);
    const second = human && p.road !== null ? secondFor(p, s) : null;
    pieces.ghost(second, human ? p.road : null, color, 1);
  }

  overlay.barbarians(s.men ? foesNow(s) : null);
  overlay.seats(T.badges(), { mode: 'game', active: a, window: win, left: T.windowLeft(), tv });
  drawOffer(s);
}

// the piece that goes on the first spot picked, and on the second; null: a piece already
// there is being picked, so there's nothing to show but its spot
function pieceFor(p, s, at) {
  // (a sea tile picked on a 7 is the pirate's)
  if (p.kind === 'robber') return BOARD.isLand(s.board.terrain[at]) ? 'robber' : 'pirate';
  if (p.kind === 'sail') return null;
  if (p.kind === 'found') return 'settlement';
  if (p.kind === 'ashore') return 'crew';
  return p.kind === 'setup' ? T.setupPiece() : p.kind in CITIES.TAP ? ghostOf(p, s) : p.kind === 'moveShip' || p.kind === 'fight' ? null : p.kind;
}
const secondFor = (p, s) => (p.kind === 'setup' ? 'road' : p.kind === 'moveShip' ? 'ship' : p.kind === 'sail' ? 'caravel' : p.kind === 'moveKnight' ? `man${s.men[p.at].level}r` : p.kind === 'diplomat' ? 'road' : null);
// a TV: every piece being steered from a phone, held up over its spot
function drawHeld(s, p, wp) {
  for (let k = 0; k < 6; k++) {
    const id = remote.at(k), x = !tv || id === null ? null : p && p.seat === k ? p : wp.find((w) => w.seat === k);
    if (!x) { pieces.hold(null, null, null, k); continue; }
    const place = T.placements().find((q) => q.seat === k);
    const kind = place.first === null ? pieceFor(x, s, id) : secondFor(x, s);
    // nothing to hold: an arrow over the spot
    const at = kind ? id : place.shape === 'vertex' ? island.vertexPos(id) : place.shape === 'edge' ? island.edgePos(id) : island.hexPos(id);
    pieces.hold(kind || 'pointer', at, entry(k).color, k, () => remote.pull(k));
  }
}

// what stands see-through on the spot tapped for one of Cities & Knights' placements
function ghostOf(p, s) {
  if (p.kind === 'wall' || p.kind === 'engineer') return 'wall';
  if (p.kind === 'knight') return 'man1r';
  if (p.kind === 'medicine') return 'city';
  if (p.kind === 'merchant') return 'merchant';
  const t = (s.tasks || []).find((x) => x.k === p.kind);
  if (p.kind === 'metropolis' && t) return `metro-${t.track}`;
  if ((p.kind === 'retreat' || p.kind === 'deserter') && t) return `man${t.level}r`;
  return null; // picking a piece already there: its spot lights up
}
function foesNow(s) {
  const b = T.veil && T.veil.board ? Object.assign({}, s, T.veil.board) : s;
  return { ship: b.ship, sail: CITIES.SAIL, force: RULES.CK.barbarians(b), defence: RULES.CK.defence(b) };
}

function drawOffer(s) {
  const o = s.offers && s.offers.length ? s.offers[s.offers.length - 1] : null;
  if (!o) { overlay.offer(null); return; }
  const box = document.createElement('div');
  const line = document.createElement('div');
  line.className = 'offer-line';
  line.textContent = `Gives ${cardsText(o.give)}  ·  wants ${cardsText(o.get)}`;
  box.appendChild(line);
  const who = document.createElement('div');
  who.className = 'offer-who';
  for (const k of o.to) {
    const ans = o.answers[k];
    const chip = document.createElement('span');
    chip.className = `ans ${ans || 'wait'}`;
    chip.textContent = `${nameOf(k)} ${ans === 'accept' ? '✓' : ans === 'decline' ? '✕' : ans === 'counter' ? '↺' : '…'}`;
    who.appendChild(chip);
  }
  box.appendChild(who);
  overlay.offer(o.from, box);
}

// ---- the lobby ----------------------------------------------------------------------------
function drawLobby() {
  $('lobby').classList.remove('hidden');
  showSample(T.opts.expansions);
  const goal = T.goal();
  $('goal').value = goal;
  $('goal-less').disabled = goal <= RULES.GOAL.min;
  $('goal-more').disabled = goal >= RULES.GOAL.max;
  $('lobby').querySelector('.tag').textContent = T.opts.expansions.explorers
    ? `Sail into the unknown for new land, spices and pirate lairs, and race to ${goal} points.`
    : T.opts.expansions.seafarers
    ? `Build roads and towns, sail into the fog to find new islands, and race to ${goal} points.`
    : `Build roads and towns on a little island, trade with the table, and race to ${goal} points.`;
  overlay.seats((tv ? SEATS.order(T.seats) : T.seats.list).map((e) => Object.assign({}, e)), { mode: 'lobby', tv });
  const n = T.seats.list.length;
  const most = T.most();
  $('count').textContent = `${n} / ${most}`;
  $('start').disabled = n < T.least || n > most;
  // a fifth seat is open too: taking it turns on the 5-6 player expansion
  $('add-cpu').disabled = n >= SEATS.MAX;
  $('start-hint').textContent = n < T.least ? `You need ${T.least} to ${most} players. Add a CPU to fill a seat.` : tv ? 'Turns go in the order of the name tags. Drag one to change it.' : 'Drag the name tags to where everyone is sitting, then start.';
  for (const b of document.querySelectorAll('[data-opt]')) b.classList.toggle('on', String(T.opts[b.dataset.opt]) === b.dataset.val);
  drawExpansions();
}

// ---- the expansions dropdown -------------------------------------------------------------
// One box per expansion in RULES.EXPANSIONS; a new expansion only has to be added there.
function drawExpansions() {
  const on = RULES.EXPANSIONS.filter((x) => T.opts.expansions[x.id]);
  const btn = $('exp-btn');
  btn.firstChild.textContent = !on.length ? 'None ' : on.length > 2 ? `${on.length} expansions ` : on.map((x) => x.name).join(', ') + ' ';
  btn.classList.toggle('on', on.length > 0);
  const menu = $('exp-menu');
  menu.innerHTML = '';
  for (const x of RULES.EXPANSIONS) {
    // the big island stays on while more than 4 are seated
    const locked = x.id === 'fiveSix' && T.seats.list.length > 4;
    const row = document.createElement('label');
    row.className = 'exp-item' + (locked ? ' locked' : '');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = !!T.opts.expansions[x.id];
    box.disabled = locked;
    box.addEventListener('change', () => { if (!T.setExpansion(x.id, box.checked)) box.checked = !!T.opts.expansions[x.id]; });
    const text = document.createElement('div');
    const name = document.createElement('b');
    name.textContent = x.name;
    const blurb = document.createElement('span');
    blurb.textContent = locked ? `${x.blurb} On while more than 4 are playing.` : x.blurb;
    text.append(name, blurb);
    row.append(box, text);
    menu.appendChild(row);
  }
}
function openExpansions(open) {
  $('exp-menu').classList.toggle('hidden', !open);
  if (open) { // in the middle of the screen, wherever its button is
    const m = $('exp-menu');
    m.style.left = `${(innerWidth - m.offsetWidth) / 2 - m.offsetParent.getBoundingClientRect().left}px`;
  }
  $('exp-btn').setAttribute('aria-expanded', String(open));
}
$('exp-btn').addEventListener('click', (e) => { e.stopPropagation(); openExpansions($('exp-menu').classList.contains('hidden')); });
$('exp-menu').addEventListener('click', (e) => e.stopPropagation());
document.addEventListener('click', () => openExpansions(false));

for (let n = RULES.GOAL.min; n <= RULES.GOAL.max; n++) $('goal').add(new Option(n, n));
$('goal').addEventListener('change', () => T.setGoal(Number($('goal').value)));
$('goal-less').addEventListener('click', () => T.setGoal(T.goal() - 1));
$('goal-more').addEventListener('click', () => T.setGoal(T.goal() + 1));
$('add-cpu').addEventListener('click', () => T.addCpu());
$('start').addEventListener('click', () => { sfx.unlock(); T.start(); });
for (const b of document.querySelectorAll('[data-opt]')) {
  b.addEventListener('click', () => {
    const v = b.dataset.opt === 'timer' ? Number(b.dataset.val) : b.dataset.val;
    T.setOption(b.dataset.opt, v);
  });
}

// ---- tapping the board ----------------------------------------------------------------------
function onTap(x, y) {
  sfx.unlock();
  if (!island || tv) return;
  const hit = island.pick(x, y);
  if (hit && T.tap(hit.kind, hit.id)) sfx.play('tap');
}

// ---- the end of a game ----------------------------------------------------------------------
function showWin() {
  const s = T.state;
  if (!s || s.phase !== 'over') return;
  const list = T.badges().filter((b) => !b.removed).sort((a, b) => b.vp - a.vp);
  const w = entry(s.winner);
  if (T.log) {
    $('win-title').textContent = `${w.name} wins!`;
    recap.show(RECAP.read(T.log, s));
    // on a tablet it faces the winner, if they sit across from its bottom edge
    turnRecap(edgeOf(s.winner) === 2);
    $('recap').classList.remove('hidden');
    document.body.classList.add('recap');
    return;
  }
  const title = document.querySelector('.win-title');
  title.textContent = `${w.name} wins!`;
  title.style.color = w.color;
  const ol = $('win-list');
  ol.innerHTML = '';
  for (const b of list) {
    const li = document.createElement('li');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = b.color;
    li.appendChild(dot);
    li.appendChild(document.createTextNode(`${b.name}`));
    // the secret victory point cards come out at the end
    const vpc = vpCards(b.seat);
    if (vpc) {
      const c = document.createElement('small');
      c.className = 'vp-cards';
      c.textContent = `${vpc} VP card${vpc > 1 ? 's' : ''}`;
      li.appendChild(c);
    }
    const vp = document.createElement('b');
    vp.textContent = `${b.vp} VP`;
    li.appendChild(vp);
    ol.appendChild(li);
  }
  $('win').classList.remove('hidden');
}
const recap = createRecap($('recap'), { sfx, name: nameOf, color: (seat) => entry(seat).color, cards: vpCards });
let turned = false;
function turnRecap(on) { turned = on; $('recap').style.setProperty('--turn', on ? '180deg' : '0deg'); }
$('win-flip').addEventListener('click', () => turnRecap(!turned));
// the card is laid out at one size and scaled to whatever room the screen has under the top bar
function fitRecap() { $('recap').style.setProperty('--fit', Math.min(2.4, (window.innerWidth - 40) / 1180, (window.innerHeight - 72) / 690)); }
window.addEventListener('resize', fitRecap);
fitRecap();
function endGame() {
  cine.reset();
  recap.hide();
  document.body.classList.remove('recap');
  $('recap').classList.add('hidden');
  $('win').classList.add('hidden');
  T.again();
}
for (const id of ['recap-buttons', 'win-buttons']) PACK.endButtons($(id), { again: () => { endGame(); T.start(); }, lobby: endGame });

// Back: in a game a second press ends it and returns to the lobby
PACK.gameBack({
  where: () => (!T.state ? 'lobby' : T.state.phase === 'over' ? 'end' : 'game'),
  end: endGame,
});

// ---- saving, so a reload (or a crash) picks the game back up ----------------------------------
function save() {
  if (asking) return;
  try {
    if (T.state && T.state.phase !== 'over') localStorage.setItem(SAVE, T.snapshot());
    else localStorage.removeItem(SAVE);
  } catch (e) { /* storage full or blocked: play on */ }
}

function offerResume() {
  let json = null;
  try { json = localStorage.getItem(SAVE); } catch (e) { /* no storage */ }
  if (!json) return;
  let saved;
  try { saved = JSON.parse(json); } catch (e) { return; }
  if (!saved || !saved.state) return;
  const names = saved.seats.list.filter((e) => !e.gone).map((e) => e.name).join(', ');
  $('resume-who').textContent = names;
  $('resume').classList.remove('hidden');
  asking = true;
  const answered = () => {
    asking = false;
    $('resume').classList.add('hidden');
  };
  $('resume-yes').onclick = () => {
    answered();
    const t = TABLE.restore(json, deps);
    if (!t) { for (const info of padInfo.values()) T.join(info); return; }
    T = t;
    cine.reset();
    // the phones already here belong to the resumed game
    for (const info of padInfo.values()) T.join(info);
    showIsland(T.state.board);
    sampleSize = null;
    $('lobby').classList.add('hidden');
    MUSIC.play('island');
    lastActor = null;
    schedule();
  };
  $('resume-no').onclick = () => {
    answered();
    try { localStorage.removeItem(SAVE); } catch (e) { /* fine */ }
    for (const info of padInfo.values()) T.join(info);
  };
}

// ---- the connection --------------------------------------------------------------------------
function connect() {
  if (!/^https?:$/.test(location.protocol)) { $('join-warn').classList.remove('hidden'); return; }
  const sock = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?role=game`);
  sock.binaryType = 'arraybuffer';
  ws = sock;
  sock.onmessage = (e) => onMessage(e.data);
  sock.onclose = () => {
    if (ws !== sock) return;
    ws = null;
    for (const pad of [...pads]) { pads.delete(pad); padInfo.delete(pad); T.leave(pad); }
    setTimeout(connect, 2000);
  };
  sock.onerror = () => { $('join-warn').classList.remove('hidden'); };
}

function onMessage(data) {
  if (typeof data === 'string') {
    let m;
    try { m = JSON.parse(data); } catch (e) { return; }
    if (m.t === 'hello') drawJoin((m.urls || [])[0]);
    else if (m.t === 'join') {
      const wrong = PACK.wrongGame(m, 'settlers');
      if (wrong) { send(m.pad, wrong); return; }
      pads.add(m.pad);
      padInfo.set(m.pad, { pad: m.pad, phone: m.id, name: m.name });
      if (!asking) T.join(padInfo.get(m.pad));
    } else if (m.t === 'leave') {
      pads.delete(m.pad);
      padInfo.delete(m.pad);
      if (!asking) T.leave(m.pad);
    }
    return;
  }
  const bytes = new Uint8Array(data);
  if (bytes.length < 2) return;
  let m;
  try { m = JSON.parse(dec.decode(bytes.subarray(1))); } catch (e) { return; }
  T.message(bytes[0], m);
  if (m && tv) {
    if (m.t === 'skip') { if (cine.playing && T.seatOfPad(bytes[0]) === T.viewer()) cine.skip(); } else remote.message(bytes[0], m);
  }
}

function drawJoin(url) {
  url = PACK.joinUrl(url, 'settlers');
  $('join-url').textContent = url || 'No network found';
  $('join-warn').classList.toggle('hidden', !!url);
  const canvas = $('qr');
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!url) return;
  const qr = window.qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const cell = Math.floor(canvas.width / (n + 4));
  const off = Math.floor((canvas.width - cell * n) / 2);
  ctx.fillStyle = '#1d1a17';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(off + c * cell, off + r * cell, cell, cell);
}

// phones drop a quiet connection after 4.5 s, so say something every second
setInterval(() => { for (const pad of pads) send(pad, { t: 'hb' }); }, 1000);
// (the building window's countdown on the badges redraws as it ticks)
setInterval(() => { T.tick(); if (T.windowLeft() !== null) schedule(); }, 250);

// on a TV the player whose turn it is can skip a cutscene from their phone
let skipper = null;
setInterval(() => {
  const who = tv && cine.playing && T.state ? T.viewer() : null;
  if (who === skipper) return;
  for (const [seat, on] of [[skipper, false], [who, true]]) if (seat !== null) for (const pad of T.padsOfSeat(seat)) send(pad, { t: 'cine', on });
  skipper = who;
}, 200);

// TVs come in all sizes and nobody can scroll one: the lobby shrinks until Start fits,
// and grows to be read from across the room
function fitLobby() { $('lobby').style.zoom = tv ? Math.min(1.35, (window.innerHeight - 120) / 625) : ''; }
window.addEventListener('resize', fitLobby);

// Settings > Playing on
function setTv(on, again) {
  tv = on;
  document.body.classList.toggle('tv', tv);
  fitLobby();
  remote.on = tv;
  camera.setTv(tv);
  if (!tv) camera.wide(false);
  glowKey = null;
  if (again) { T.refresh(); schedule(); } else if (tv) camera.reset();
}
setTv(tv, false);

// Settings > Settlers: whether fingers can turn the board (remembered on this tablet)
const TURNS = 'hpp-settlers-rotation';
let turns = true;
try { turns = localStorage.getItem(TURNS) !== 'off'; } catch (e) { /* private mode */ }
camera.setTurns(turns);
PACK.bar(document.body, { music: true, rules: $('rules'), settings: [{ title: 'Settlers', toggles: [{
  label: 'Playing on',
  choices: ['Tablet', 'TV'],
  value: tv ? 'TV' : 'Tablet',
  set(v) { remember(SCREEN, v.toLowerCase()); setTv(v === 'TV', true); },
}, {
  label: 'On a TV, turn the board to each player',
  on: tvTurn,
  set(on) { tvTurn = on; remember(TV_TURN, on ? 'on' : 'off'); schedule(); },
}, {
  label: 'Board rotation',
  on: turns,
  set(on) {
    camera.setTurns(on);
    try { localStorage.setItem(TURNS, on ? 'on' : 'off'); } catch (e) { /* private mode */ }
  },
}, {
  label: 'Graphics quality',
  choices: ['High', 'Low'],
  value: fine ? 'High' : 'Low',
  set(v) {
    fine = v === 'High';
    try { localStorage.setItem(LOOKS, fine ? 'high' : 'low'); } catch (e) { /* private mode */ }
    relook();
  },
}, {
  label: 'Day, night and weather',
  on: skyOn,
  set(on) { skyOn = on; remember(SKY, on ? 'on' : 'off'); schedule(); },
}] }, {
  title: 'Settlers tutorial',
  note: 'Shows players what to do on their own phones, step by step, as each part comes up. Pick the parts to explain. Players can change it for themselves behind the ? on their phone.',
  columns: true,
  all: 'Everything',
  toggles: PLAYBOOK.parts.map((p) => ({
    label: p.name,
    on: !!tutor[p.id],
    set(on) { tutor = Object.assign({}, tutor, { [p.id]: on }); remember(TUTOR, JSON.stringify(tutor)); T.refresh(); },
  })),
}] });
MUSIC.play('lobby');
drawLobby();
offerResume();
connect();
// for the browser check: the referee and the view
window.__settlers = { get T() { return T; }, pads, camera, world, cine, skies, get island() { return island; }, get pieces() { return pieces; }, BOARD };
