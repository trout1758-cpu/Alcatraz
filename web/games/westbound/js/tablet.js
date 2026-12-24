// Westbound — the page on the shared screen: a tablet lying on the table, or a TV. It is the referee
// (TABLE) and draws the map. Phones talk to it through the pack's local server: /ws?role=game.
import { createWorld } from './view/world.js';
import { buildMap } from './view/map.js';
import { createPieces } from './view/pieces.js';
import { createCamera } from './view/camera.js';
import { createDice } from './view/dice.js';
import { createOverlay, cardsText, RES_ICON } from './view/overlay.js';
import { createSfx } from './view/sfx.js';
import { createFx } from './view/fx.js';
import { createCards } from './view/cards.js';
import { createRemote } from './view/remote.js';
import { createCutscenes } from './view/cutscene.js';

const { TABLE, RULES, SEATS, PACK, BOARD, MUSIC, RAILCARDS, PLAYBOOK } = window;
const SAVE = 'westbound-save';
const $ = (id) => document.getElementById(id);
const sfx = createSfx();

// Settings > Playing on: a tablet lying flat, or a TV that everyone looks at from the same
// side and nobody can touch.
const recall = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const remember = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
const SCREEN = 'hpp-westbound-screen', LOOKS = 'hpp-westbound-graphics';
let tv = recall(SCREEN) === 'tv';
// Settings > Westbound tutorial: the parts of the play-along tutorial switched on for the phones.
// Each player can still switch their own on or off (js/tutor.js).
const TUTOR = 'hpp-westbound-tutorial';
let tutor = {};
try { tutor = JSON.parse(recall(TUTOR)) || {}; } catch (e) { /* nothing kept yet */ }
let fine = recall(LOOKS) !== 'low'; // Settings > Graphics quality

// ---- the 3D world ---------------------------------------------------------------------
const world = createWorld($('world'));
const fx = createFx(world);
const cards = createCards(world);
let map = null, pieces = null;
let instantSync = false; // a fresh map shows its pieces at once (a resumed game)
let glowKey = '';
let labelsAt = 0;        // the names wait to be painted until whoever is on the way gets there
// the camera keeps one handle while maps come and go
const camera = createCamera(world, { faceAngle: (a) => map && map.face(a) }, { onTap });
const dice = createDice(world);

function showMap(board) {
  if (map) map.dispose();
  if (pieces) pieces.dispose();
  map = buildMap(world, board, fx, fine);
  pieces = createPieces(world, map, fx);
  instantSync = true;
  labelsAt = 0;
  glowKey = '';
}
// the same map again after the looks were changed, once nothing is moving on it
let relooking = 0;
function relook() {
  clearTimeout(relooking);
  if (cine.playing || performance.now() < labelsAt || (T.state && T.veil)) { relooking = setTimeout(relook, 300); return; }
  showMap(T.state ? T.state.board : sample());
  schedule();
}
// before a game the country sits behind the lobby
const sample = () => RULES.newGame({ seats: 4, seed: 3, }).board;
showMap(sample());

// ---- the overlay ------------------------------------------------------------------------
const overlay = createOverlay($('hud'), {
  move: (seat, edge, pos) => T.moveSeat(seat, edge, pos),
  reorder: (seat, index) => T.reorder(seat, index),
  drop: (seat) => T.drop(seat),
  badge: (seat, choice) => T.badge(seat, choice),
  menuInfo: (seat) => {
    const e = SEATS.bySeat(T.seats, seat);
    if (!T.state || !e || e.gone || T.state.phase === 'over') return null;
    return { name: e.name, canSkip: actor() === seat, canCpu: !e.cpu && !e.auto, canRemove: true };
  },
  relayout: () => schedule(),
});

// ---- cutscenes for the big moments ----------------------------------------------------------
const cine = createCutscenes({
  world, camera, fx, sfx, hud: $('hud'),
  pieces: () => pieces,
  map: () => map,
  board: () => T.state && T.state.board,
  hold: (ms) => T.hold(ms),
  name: (seat) => nameOf(seat),
  color: (seat) => (entry(seat) ? entry(seat).color : '#ffcf6b'),
  edge: (seat) => edgeOf(seat),
  turnEdge,
  sting: () => { if (MUSIC.on) MUSIC.sting('win'); else sfx.play('win'); }, // one jingle, not two
  winLine: () => `All ${T.state.goods} goods delivered`,
});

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
const remote = createRemote({ table: () => T, map: () => map, camera, moved: () => schedule(), send });
const entry = (seat) => SEATS.bySeat(T.seats, seat);
const colors = () => T.seats.list.slice().sort((a, b) => a.seat - b.seat).map((e) => e.color);
const nameOf = (seat) => (entry(seat) ? entry(seat).name : 'Someone');

// ---- what the referee tells the view -------------------------------------------------------
let lastActor = null;
let diceBusy = Promise.resolve();
let diceAway = 0;
// seconds until whoever set out last gets there
const onRoad = () => Math.max(0, labelsAt - performance.now()) / 1000;
function emit(ev) {
  switch (ev.t) {
    case 'start':
      cine.reset();
      showMap(T.state.board);
      camera.reset();
      lastActor = null;
      $('lobby').classList.add('hidden');
      $('win').classList.add('hidden');
      MUSIC.play('trail');
      if (MUSIC.on) MUSIC.sting('start'); else sfx.play('start'); // one jingle, not two
      break;
    case 'throw': {
      sfx.play('dice');
      clearTimeout(diceAway);
      const v = camera.rig.state;
      diceBusy = dice.roll(Object.assign({}, ev, { edge: tv ? 0 : ev.edge, at: v.focus.slice(), dist: v.dist })).then(() => {
        sfx.play('land');
        diceAway = setTimeout(() => dice.clear(), 3500); // off the board before they hide a number
      });
      break;
    }
    case 'rules':
      for (const e of ev.events) if (e.t === 'move') setOut(e);
      // what a roll pays out shows once the dice have landed
      diceBusy.then(() => { for (const e of ev.events) story(e, ev.events); });
      break;
    case 'over':
      // the win plays out on the board, then the scores
      diceBusy.then(() => arrived(() => cine.win(ev.seat, () => { showWin(); MUSIC.play('lobby'); })));
      break;
    default:
  }
  schedule();
}

// a train or a wagon sets out; what it does when it gets there waits for it
function setOut(e) {
  const dur = pieces.travel(e);
  if (e.kind === 'train') sfx.play('train'); else sfx.play('wagon');
  labelsAt = performance.now() + dur * 1000;
  T.hold(dur * 1000 + 700);
  setTimeout(schedule, dur * 1000 + 30);
}
const arrived = (fn) => setTimeout(fn, onRoad() * 1000);

// a banner that waits for the cutscenes, and for the banner before it, to finish
let sayAt = 0;
function say(text, seat, color) {
  const now = performance.now();
  const at = Math.max(now + Math.max(onRoad(), cine.eta() - 0.6, 0) * 1000, sayAt);
  sayAt = at + 1800;
  setTimeout(() => overlay.banner(text, edgeOf(seat), color || (entry(seat) && entry(seat).color)), at - now);
}
const floatAll = (gains) => { for (const [seat, c] of Object.entries(gains || {})) { const text = cardsText(typeof c === 'number' ? { gold: c } : c); if (text) overlay.float(+seat, `+ ${text}`); } };

// one rules event -> a sound, a float over a badge, a banner or a scene
function story(e, all) {
  switch (e.t) {
    case 'dice':
      payOut(e);
      floatAll(e.gains);
      if (e.dice[0] + e.dice[1] === 7) {
        overlay.banner('Seven! The outlaw rides', edgeOf(e.seat), '#ff8072');
        sfx.play('robber');
      } else if (Object.values(e.gains || {}).some((g) => RULES.RES.some((x) => g[x]))) sfx.play('gain');
      else sfx.play('coin');
      break;
    case 'gains': floatAll(e.gains); sfx.play('gain'); break;
    case 'city': setTimeout(() => sfx.play('build'), 400); break;
    case 'rail': setTimeout(() => sfx.play('road'), 400); break;
    case 'unit': sfx.play(e.kind === 'train' ? 'train' : 'wagon'); break;
    case 'move':
      for (const k of e.tolls) { overlay.float(k, '+ 1 🪙'); overlay.float(e.seat, '− 1 🪙', 'loss'); }
      if (e.tolls.length) sfx.play('coin');
      break;
    case 'deliver':
      arrived(() => { overlay.float(e.seat, `Delivered to ${BOARD.SITES[e.at].name}`); sfx.play('award'); if (map) fx.dust(map.vertexPos(e.at, 0.2), 8, '#ffe2a0'); });
      break;
    case 'found':
      cine.found(e.seat, e.at, onRoad(), e.gold, all.some((x) => x.t === 'closed') ? 'The frontier is closed' : '');
      if (e.gold) overlay.float(e.seat, `+ ${e.gold} 🪙`);
      break;
    case 'good': arrived(() => overlay.float(e.seat, `+ ${e.n > 1 ? `${e.n} goods` : '1 good'} to deliver`)); break;
    case 'token': if (map) { map.moveToken(e.from, e.to, onRoad() + 0.6); setTimeout(() => sfx.play('land'), onRoad() * 1000 + 1700); } break;
    case 'link':
      say(`${BOARD.SITES[e.a].name} and ${BOARD.SITES[e.b].name} are connected`, T.state.turn, '#e3b341');
      floatAll(e.gains);
      sfx.play('chime', 6);
      break;
    case 'closed': break; // the scene of the last city says it
    case 'buyDev': overlay.float(e.seat, '+ 1 Development card'); sfx.play('card'); break;
    case 'play':
      overlay.banner(`${nameOf(e.seat)} plays ${RAILCARDS.CARDS[e.card].name}`, edgeOf(e.seat), entry(e.seat) && entry(e.seat).color);
      overlay.played(e.seat, RAILCARDS.html(e.card), ['cavalry', 'engineer', 'rightOfWay', 'scout'].includes(e.card));
      if (e.gains) floatAll({ [e.seat]: e.gains });
      if (e.pays) overlay.float(e.seat, `− ${cardsText(e.pays)}`, 'loss');
      sfx.play('card');
      break;
    case 'discard': overlay.float(e.seat, `− ${e.n} cards`, 'loss'); break;
    case 'outlaw': cine.outlaw(e.hex, T.state.turn); break;
    case 'steal': overlay.float(e.from, '− 1 card', 'loss'); overlay.float(e.to, '+ 1 card'); sfx.play('steal'); break;
    case 'trade':
      overlay.float(e.a, `− ${cardsText(e.give)}   + ${cardsText(e.get)}`);
      overlay.float(e.b, `− ${cardsText(e.get)}   + ${cardsText(e.give)}`);
      sfx.play('trade');
      break;
    case 'bankTrade': overlay.float(e.seat, `− ${e.n} ${RES_ICON[e.give]}   + 1 ${RES_ICON[e.get]}`); sfx.play('trade'); break;
    case 'offer': sfx.play('offer'); break;
    case 'removed': PACK.toast(`${nameOf(e.seat)} left the game`); break;
    default:
  }
}
// a roll: the tiles with that number light up, and their cards fly to the players who earned them
function payOut(e) {
  const s = T.state;
  if (!s || !e.dice || !map) return;
  const sum = e.dice[0] + e.dice[1];
  if (sum === 7) return;
  const g = BOARD.GRAPH, gains = e.gains || {};
  const hexes = g.hexes.map((h, i) => i).filter((h) => s.board.tokens[h] === sum && h !== s.board.outlaw);
  map.pulse(hexes);
  let delay = 0.2;
  for (const h of hexes) {
    const res = BOARD.RESOURCE_OF[BOARD.KINDS[h]];
    for (const v of g.hexes[h].vertices) {
      const c = s.cities[v];
      if (!c || !gains[c.seat] || !gains[c.seat][res]) continue;
      const to = overlay.badgePoint(c.seat);
      if (!to) continue;
      cards.fly(map.vertexPos(v, 0.4), to, res, 1, delay);
      delay += 0.08;
    }
  }
}
const edgeOf = (seat) => (!tv && entry(seat) ? entry(seat).edge : 0); // (a TV: everyone is at the bottom)
// the screen edge of the player whose turn it is: "down" in the tilted view and every cutscene.
// Not of someone else who has to act for a moment (a discard).
function turnEdge() {
  const s = T.state;
  return s ? edgeOf(s.phase === 'setup' ? RULES.actor(s) : s.turn) : null;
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
  if (!s) { drawLobby(); return; }
  pieces.sync(s, colors(), instantSync);
  if (instantSync || performance.now() >= labelsAt) map.sync(s, colors());
  instantSync = false;

  // the camera leans toward whoever's turn it is (during a cutscene it goes there once the
  // scene hands it back)
  if (s.phase !== 'over') camera.setEdge(turnEdge());
  const a = actor(), extra = RULES.building(s);
  if (a !== null && `${a} ${extra}` !== lastActor) {
    lastActor = `${a} ${extra}`;
    const e = entry(a);
    if (!extra) say(s.phase === 'setup' ? `${e.name}'s setup turn` : `${e.name}'s turn`, a);
    else if (!SEATS.robot(T.seats, a)) say(`${e.name} may build`, a);
    if (!extra) sfx.play('turn');
  }

  // what glows, and the ghost piece waiting for Confirm
  const p = T.pending && !SEATS.robot(T.seats, T.pending.seat) ? T.pending : null;
  const color = p ? entry(p.seat).color : null;
  // on a TV the piece is held over a spot from its player's phone (remote.js)
  remote.sync();
  const id = tv && p ? remote.at(p.seat) : null, place = tv && p ? T.placements()[0] : null;
  if (id !== null && place) pieces.hold(pieceFor(p), id, color, () => remote.pull(p.seat));
  else pieces.hold(null);
  const key = JSON.stringify([tv, color, id, p && [p.kind, p.unit, p.spots, p.at]]);
  if (key !== glowKey) {
    glowKey = key;
    if (!p) map.setGlow(null);
    else if (tv) { if (place) map.setGlow(place.shape, place.ids, id, null, color); else map.setGlow(null); }
    else map.setGlow({ rail: 'edge', outlaw: 'hex' }[p.kind] || 'vertex', p.spots, p.at, null, color);
    pieces.ghost(p && p.at !== null ? pieceFor(p) : null, p && p.at, color, 0);
  }

  overlay.seats(T.badges(), { mode: 'game', active: a, tv });
  drawOffer(s);
}
const pieceFor = (p) => (p.kind === 'move' ? p.what : p.kind);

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
  overlay.seats((tv ? SEATS.order(T.seats) : T.seats.list).map((e) => Object.assign({}, e)), { mode: 'lobby', tv });
  const n = T.seats.list.length;
  const most = T.most();
  $('count').textContent = `${n} / ${most}`;
  $('start').disabled = n < T.least || n > most;
  $('add-cpu').disabled = n >= SEATS.MAX;
  $('start-hint').textContent = n < T.least ? `You need ${T.least} to ${most} players. Add a CPU to fill a seat.` : tv ? 'Turns go in the order of the name tags. Drag one to change it.' : 'Drag the name tags to where everyone is sitting, then start.';
  for (const b of document.querySelectorAll('[data-opt]')) b.classList.toggle('on', String(T.opts[b.dataset.opt]) === b.dataset.val);
}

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
  if (!map || tv) return;
  const hit = map.pick(x, y);
  if (hit && T.tap(hit.kind, hit.id)) sfx.play('tap');
}

// ---- the end of a game ----------------------------------------------------------------------
function showWin() {
  const s = T.state;
  if (!s || s.phase !== 'over') return;
  const w = entry(s.winner);
  const title = $('win-title');
  title.textContent = `${w.name} wins!`;
  title.style.color = w.color;
  const ol = $('win-list');
  ol.innerHTML = '';
  for (const b of T.badges().filter((x) => !x.removed).sort((x, y) => y.delivered - x.delivered || y.ready - x.ready)) {
    const li = document.createElement('li');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = b.color;
    const more = document.createElement('small'), n = document.createElement('b');
    more.textContent = `${b.cities} cities`;
    n.textContent = `${b.delivered} delivered`;
    li.append(dot, b.name, more, n);
    ol.appendChild(li);
  }
  $('win').classList.remove('hidden');
}
function endGame() {
  cine.reset();
  $('win').classList.add('hidden');
  T.again();
}
PACK.endButtons($('win-buttons'), { again: () => { endGame(); T.start(); }, lobby: endGame });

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
    showMap(T.state.board);
    $('lobby').classList.add('hidden');
    MUSIC.play('trail');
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
      const wrong = PACK.wrongGame(m, 'westbound');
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
  url = PACK.joinUrl(url, 'westbound');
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
setInterval(() => T.tick(), 250);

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
function fitLobby() { $('lobby').style.zoom = tv ? Math.min(1.35, (window.innerHeight - 120) / 600) : ''; }
window.addEventListener('resize', fitLobby);

// Settings > Playing on
function setTv(on, again) {
  tv = on;
  document.body.classList.toggle('tv', tv);
  fitLobby();
  remote.on = tv;
  camera.setTv(tv);
  glowKey = null;
  if (again) { T.refresh(); schedule(); } else if (tv) camera.reset();
}
setTv(tv, false);

PACK.bar(document.body, { music: true, rules: $('rules'), settings: [{ title: 'Westbound', toggles: [{
  label: 'Playing on',
  choices: ['Tablet', 'TV'],
  value: tv ? 'TV' : 'Tablet',
  set(v) { remember(SCREEN, v.toLowerCase()); setTv(v === 'TV', true); },
}, {
  label: 'Graphics quality',
  choices: ['High', 'Low'],
  value: fine ? 'High' : 'Low',
  set(v) {
    fine = v === 'High';
    remember(LOOKS, v.toLowerCase());
    relook();
  },
}] }, {
  title: 'Westbound tutorial',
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
window.__westbound = { get T() { return T; }, pads, camera, world, cine, dice, RULES, BOARD, get map() { return map; }, get pieces() { return pieces; } };
