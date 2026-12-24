// Westbound — the phone as a touchpad, when the board is on a TV. One pad, two jobs:
//   placing: one finger slides the piece about on the board, a quick flick hops it to the next
//            spot that way, two fingers slide and zoom the view, a double tap changes the view
//   looking: exactly the gestures of the board itself (rig.js)
// The pad stays the same element however often the page is redrawn, so a finger on it is
// never lost. What it sends is described in js/view/remote.js.
(function (root) {
  'use strict';
  const EVERY = 33;         // ms between messages while a finger moves
  const FLICK_TIME = 220;   // ms a flick may last
  const FLICK_MOVE = 14;    // px it has to travel

  // deps: { el (the pad), piece (the picture in its middle), send }
  function create({ el, piece, send }) {
    const gestures = root.RIG.createGestures({ now: () => performance.now() });
    let aiming = false;
    let start = null;                 // the finger steering the piece: { id, x, y, t }
    let aim = { dx: 0, dy: 0 };       // moved since the last message
    let looks = [];                   // gestures since the last message
    let timer = 0;

    const size = () => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, k: Math.min(r.width, r.height) || 1 }; };
    const round = (v) => Math.round(v * 1e4) / 1e4;

    function flush() {
      timer = 0;
      const { x, y, k } = size();
      if (aim.dx || aim.dy) { send({ t: 'aim', dx: round(aim.dx / k), dy: round(aim.dy / k) }); aim = { dx: 0, dy: 0 }; }
      if (!looks.length) return;
      const X = (v) => round((v - x) / k), Y = (v) => round((v - y) / k);
      send({ t: 'look', g: looks.map((g) => (g.t === 'drag' ? { t: 'drag', dx: round(g.dx / k), dy: round(g.dy / k), x: X(g.x), y: Y(g.y) }
        : g.t === 'two' ? { t: 'two', x0: X(g.x0), y0: Y(g.y0), x: X(g.x), y: Y(g.y), scale: round(g.scale) } : { t: g.t })) });
      looks = [];
    }
    const soon = () => { if (!timer) timer = setTimeout(flush, EVERY); };

    function handle(actions) {
      for (const g of actions) {
        if (g.t === 'tap') continue;
        if (g.t === 'drag' && aiming) { aim.dx += g.dx; aim.dy += g.dy; soon(); continue; }
        const was = looks[looks.length - 1];
        if (was && was.t === g.t && g.t === 'drag') { was.dx += g.dx; was.dy += g.dy; was.x = g.x; was.y = g.y; }
        else if (was && was.t === g.t && g.t === 'two') { was.x = g.x; was.y = g.y; was.scale *= g.scale; }
        else looks.push(Object.assign({}, g));
        soon();
      }
    }

    // the picture follows the thumb a little and springs back
    const follow = (dx, dy) => { piece.style.transform = `translate(${dx}px, ${dy}px)`; };

    el.addEventListener('pointerdown', (e) => {
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* already lifted */ }
      handle(gestures.down(e.pointerId, e.clientX, e.clientY));
      start = gestures.count === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : null;
      el.classList.add('held');
      if (!start) follow(0, 0);
    });
    el.addEventListener('pointermove', (e) => {
      handle(gestures.move(e.pointerId, e.clientX, e.clientY));
      if (start && start.id === e.pointerId) follow((e.clientX - start.x) * 0.6, (e.clientY - start.y) * 0.6);
    });
    const lift = (e, cancelled) => {
      const s = start && start.id === e.pointerId ? start : null;
      handle(cancelled ? gestures.cancel(e.pointerId) : gestures.up(e.pointerId, e.clientX, e.clientY));
      setTimeout(() => handle(gestures.poll()), root.RIG.DOUBLE_TIME + 10);
      if (!gestures.count) el.classList.remove('held');
      follow(0, 0);
      if (!s) return;
      start = null;
      if (!aiming) return;
      clearTimeout(timer);
      flush();
      const dx = e.clientX - s.x, dy = e.clientY - s.y, quick = !cancelled && performance.now() - s.t < FLICK_TIME && Math.hypot(dx, dy) > FLICK_MOVE;
      const k = size().k;
      send(quick ? { t: 'aimed', dx: round(dx / k), dy: round(dy / k) } : { t: 'aimed' });
    };
    el.addEventListener('pointerup', (e) => lift(e, false));
    el.addEventListener('pointercancel', (e) => lift(e, true));
    // on a laptop: the wheel zooms
    el.addEventListener('wheel', (e) => { e.preventDefault(); handle([{ t: 'two', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, scale: Math.exp(-e.deltaY * 0.002) }]); }, { passive: false });

    return {
      // what one finger does from now on
      set aiming(v) { if (v !== aiming) { aiming = v; start = null; aim = { dx: 0, dy: 0 }; } },
      get aiming() { return aiming; },
    };
  }

  root.TOUCH = { create };
})(window);
