// Garbage Band — the page for adding a song. It works out the song here, lets you hear
// it, and sends it to the big screen, which keeps it. Nothing goes to the internet.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const OWN = window.GB_OWN, SOUND = window.GBSound;
  let midi = null, picked = [], mode = 'type', playing = [];

  const say = (id, text) => { $('oops').classList.add('hidden'); $('done').classList.add('hidden'); if (id) { $(id).textContent = text; $(id).classList.remove('hidden'); $(id).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };

  function build() {
    const base = { title: $('title').value, bpm: $('bpm').value, meter: $('meter').value };
    if (mode === 'type') return OWN.typed(Object.assign(base, { pickup: $('pickup').value, tune: $('tune').value, chords: $('chords').value }));
    if (!midi) throw new OWN.Oops('Choose a MIDI file first');
    if (!picked.length) throw new OWN.Oops('Pick at least one part');
    return OWN.make(Object.assign(base, { parts: picked.map((i) => midi.lines[i]) }));
  }
  // our own messages are for people; anything else is a bug worth seeing in the console
  function attempt(fn) { try { say(); return fn(); } catch (e) { if (!(e instanceof OWN.Oops)) console.error(e); say('oops', e instanceof OWN.Oops ? e.message + '.' : 'Something went wrong with that song.'); return null; } }

  function hush() { for (const n of playing) { try { n.src.stop(); } catch (e) { /* done */ } } playing = []; $('hear').textContent = 'Listen'; }
  let ending = 0;
  function play(song) {
    const ctx = SOUND.wake();
    if (!ctx) return;
    const all = GB.strikes(GB_SONGS.withVerses(OWN.dress(song, 'x'), 1), song.parts.map((p) => p.id)), beat = 60 / song.bpm, t0 = ctx.currentTime + 0.15 - all[0].beat * beat;
    playing = all.map((n) => SOUND.ring(n.key, t0 + n.beat * beat, 0.45)).filter(Boolean);
    $('hear').textContent = 'Stop';
    clearTimeout(ending);
    ending = setTimeout(hush, (all[all.length - 1].beat - all[0].beat) * beat * 1000 + 2500);
  }
  $('hear').addEventListener('click', () => {
    if (playing.length) { hush(); return; }
    const title = $('title').value;
    if (!title.trim()) $('title').value = 'Song'; // it doesn't need a name to be heard
    const song = attempt(build);
    $('title').value = title;
    if (song) play(song);
  });

  // ---- typed or from a file ---------------------------------------------------------
  function tab(to) {
    mode = to;
    for (const m of ['type', 'file']) { $(m).classList.toggle('hidden', m !== to); $('t-' + m).setAttribute('aria-selected', String(m === to)); }
    $('pickup-box').classList.toggle('hidden', to === 'file');
    hush(); say();
  }
  $('t-type').addEventListener('click', () => tab('type'));
  $('t-file').addEventListener('click', () => tab('file'));
  for (const b of document.querySelectorAll('[data-help]')) b.addEventListener('click', () => $(b.dataset.help).classList.toggle('hidden'));

  $('midi').addEventListener('change', async () => {
    const f = $('midi').files[0];
    if (!f) return;
    hush();
    const data = await f.arrayBuffer();
    midi = attempt(() => OWN.readMidi(data));
    $('lines-box').classList.toggle('hidden', !midi);
    if (!midi) return;
    picked = [0];
    $('bpm').value = midi.bpm;
    $('meter').value = midi.meter;
    if (!$('title').value) $('title').value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40);
    lines();
  });
  function lines() {
    $('lines').textContent = '';
    midi.lines.forEach((l, i) => {
      const li = document.createElement('li'), on = document.createElement('button'), hear = document.createElement('button'), at = picked.indexOf(i);
      on.type = hear.type = 'button';
      on.className = 'on'; hear.className = 'try';
      on.setAttribute('aria-pressed', String(at >= 0));
      const what = document.createElement('span'), n = document.createElement('small');
      what.textContent = l.name;
      n.textContent = at === 0 ? 'Melody' : at > 0 ? 'Part ' + (at + 1) : `${l.notes.length} notes`;
      on.append(what, n);
      on.addEventListener('click', () => { if (at >= 0) picked.splice(at, 1); else if (picked.length < 4) picked.push(i); lines(); });
      hear.textContent = '▶';
      hear.setAttribute('aria-label', 'Listen to ' + l.name);
      hear.addEventListener('click', () => { hush(); const s = attempt(() => OWN.make({ title: 'x', bpm: $('bpm').value, meter: $('meter').value, parts: [l] })); if (s) play(s); });
      li.append(on, hear);
      $('lines').append(li);
    });
  }

  // ---- off to the big screen ------------------------------------------------------------
  let busy = false;
  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (busy) return;
    const song = attempt(build);
    if (!song) return;
    hush();
    busy = true;
    const id = 'add-' + Math.random().toString(36).slice(2, 10);
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?id=${id}&slot=garbageband&name=`);
    ws.binaryType = 'arraybuffer';
    let over = false;
    const end = (ok, text) => { if (over) return; over = true; busy = false; clearTimeout(timer); ws.close(); say(ok ? 'done' : 'oops', text); };
    const timer = setTimeout(() => end(false, 'Open Garbage Band’s lobby first, then try again.'), 5000);
    ws.onclose = () => end(false, 'I couldn’t reach the game. Is this phone on the same Wi-Fi?');
    ws.onmessage = (ev) => {
      let m;
      try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(new Uint8Array(ev.data))); } catch (err) { return; }
      if (m.t === 'ready') ws.send(new TextEncoder().encode(JSON.stringify({ t: 'song', song })));
      else if (m.t === 'added') end(true, `${song.title} is in.`);
      else if (m.t === 'no') end(false, { full: 'There’s no room for more songs. Delete one first.', busy: 'A song is playing. Try again when it’s over.' }[m.why] || 'The game couldn’t read that song.');
      else if (m.t === 'reject') end(false, 'Open Garbage Band’s lobby first, then try again.');
    };
  });
  window.GB_ADD = { build };
})();
