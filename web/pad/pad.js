// Harris Party Pack — the phone page everyone scans. It waits here while the
// TV is on the home screen, and the TV sends it to a game's own phone page as
// soon as a game opens (see shared/phone.js).
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const dec = new TextDecoder();
  let ws = null, lastMsg = 0;

  function connect() {
    const sock = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${PHONE.query('')}`);
    sock.binaryType = 'arraybuffer';
    ws = sock;
    sock.onopen = () => { lastMsg = performance.now(); };
    sock.onmessage = (e) => {
      lastMsg = performance.now();
      let m;
      try { m = JSON.parse(typeof e.data === 'string' ? e.data : dec.decode(new Uint8Array(e.data))); } catch (err) { return; }
      if (PHONE.follow(m)) { $('msg').textContent = 'Opening the game…'; return; }
      if (m.t === 'menu') $('msg').textContent = m.game ? `The TV is on the game menu (${m.game} is picked). Your phone opens the game when it starts.` : 'The TV is on the game menu.';
    };
    sock.onclose = () => {
      if (ws !== sock) return;
      ws = null;
      $('msg').textContent = 'Looking for the TV…';
      setTimeout(connect, 1500);
    };
  }

  // the TV says something every second; Wi-Fi can drop without closing the socket
  setInterval(() => {
    if (ws && ws.readyState === 1 && performance.now() - lastMsg > 4500) {
      $('msg').textContent = 'Looking for the TV… Is it on the home screen or in a game?';
      ws.close();
    }
  }, 1000);

  function joined() {
    $('join').classList.add('hidden');
    $('wait').classList.remove('hidden');
    $('you').textContent = PHONE.name();
    if (!ws) connect();
  }

  $('join').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('name').value.replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!n) return;
    PHONE.setName(n);
    if (ws) ws.close(); // reconnect under the new name
    joined();
  });
  $('rename').addEventListener('click', () => {
    $('name').value = PHONE.name();
    $('wait').classList.add('hidden');
    $('join').classList.remove('hidden');
    $('name').focus();
  });

  if (PHONE.name()) joined();
  else $('join').classList.remove('hidden');
})();
