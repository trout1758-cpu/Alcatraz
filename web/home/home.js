// Harris Party Pack — the home screen. Tapping a game on the shelf only picks it:
// the big panel changes to that game, and its "Play <game> now" button opens the
// lobby. (With a TV remote, OK on a box jumps to that button.) Phones join in
// the game's lobby, with that game's own QR code.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const GAMES = window.PACK_GAMES || [];
  PACK.isHome = true;

  let picked = 0;
  try { picked = Math.max(0, GAMES.findIndex((g) => g.id === localStorage.getItem('hpp-last'))); } catch (e) { /* none */ }

  // ---- the shelf -------------------------------------------------------------------
  const boxes = $('boxes');
  GAMES.forEach((g, i) => {
    const b = document.createElement('button');
    b.className = 'box';
    b.style.background = g.box.bg;
    b.style.color = g.box.ink;
    b.style.setProperty('--edge', g.box.edge);
    b.setAttribute('aria-label', `${g.title}: ${g.kind}`);
    const t = document.createElement('span');
    t.className = 'box-title';
    t.style.fontFamily = g.box.font;
    t.textContent = g.title;
    const img = document.createElement('img');
    img.src = g.cover;
    img.alt = '';
    b.append(t, img);
    b.addEventListener('focus', () => pick(i));
    b.addEventListener('click', () => { pick(i); $('play').focus(); });
    boxes.appendChild(b);
  });
  // room for what's next
  const slot = document.createElement('div');
  slot.className = 'slot';
  slot.innerHTML = '<span>Room for the next game</span>';
  boxes.appendChild(slot);

  function pick(i) {
    picked = i;
    const g = GAMES[i];
    if (!g) return;
    Array.from(boxes.children).forEach((b, k) => b.classList.toggle('on', k === i));
    $('f-cover').src = g.cover;
    $('f-title').textContent = g.title;
    $('f-title').style.fontFamily = g.box.font;
    $('f-title').style.color = g.box.ink;
    $('f-kind').textContent = g.kind;
    const [lo, hi] = g.players;
    $('f-facts').textContent = `${lo === hi ? lo : `${lo} to ${hi}`} players, about ${g.minutes} minutes, phones as controllers`;
    $('f-about').textContent = g.about;
    $('play').textContent = `Play ${g.title} now`;
    try { localStorage.setItem('hpp-last', g.id); } catch (e) { /* private mode */ }
  }

  function play() {
    const g = GAMES[picked];
    if (g) location.href = `games/${g.id}/`;
  }

  $('play').addEventListener('click', play);
  PACK.bar(document.body); // Settings, in the same place as in every game's lobby
  pick(picked);
  $('play').focus();

})();
