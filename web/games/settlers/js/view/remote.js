// Settlers on a TV — nobody can touch the board, so phones do it by proxy. The player whose
// turn it is moves the view from their phone, and whoever has a piece to place steers it over
// the board (aim.js) and presses Place.
//   { t: 'look', g: [gesture] }   gestures as in rig.js, in parts of the pad's short side from its middle
//   { t: 'aim', dx, dy }          the thumb moved this far (same measure)
//   { t: 'aimed', dx, dy }        the thumb was lifted; dx, dy: the direction, if it was a flick
//   { t: 'place', piece, step }   put it where it is
const AIM = window.AIM;
const REACH = 1.25; // a thumb across the pad goes a bit further than across the screen

// deps: { table(), island(), camera, moved(), send(pad, msg) }
export function createRemote({ table, island, camera, moved, send }) {
  const aims = new Map(); // seat -> { key, aim, place }
  const last = new Map(); // seat -> the board point they last had a piece at
  let on = false;

  const spotPos = (shape, id) => {
    const p = shape === 'vertex' ? island().vertexPos(id) : shape === 'edge' ? island().edgePos(id) : island().hexPos(id);
    return [p.x, p.z];
  };

  // every person placing something now has something to aim. Called before each drawing.
  function sync() {
    const T = table(), all = on && T.state && island() ? T.placements() : [];
    for (const seat of aims.keys()) if (!all.some((p) => p.seat === seat)) aims.delete(seat);
    for (const place of all) {
      const key = JSON.stringify([T.state.seats.length, place.kind, place.step, place.first, place.ids]);
      const was = aims.get(place.seat);
      if (was && was.key === key) continue;
      const near = place.first !== null ? spotPos(place.shape0, place.first) : was ? was.aim.at : last.get(place.seat) || camera.rig.state.focus;
      const aim = AIM.create(place.ids.map((id) => ({ id, p: spotPos(place.shape, id) })), near);
      aims.set(place.seat, { key, aim, place });
      // (in the building window several people aim at once: the view shows all of it, see tablet.js)
      if (!place.window) camera.show(aim.at);
    }
  }

  const num = (x, most) => Math.max(-most, Math.min(most, Number(x) || 0));
  const mine = (seat) => { const T = table(), s = T.state; return !!s && s.phase !== 'over' && s.phase !== 'special' && (T.viewer() === seat || aims.has(seat)); };

  function look(gestures) {
    const { w, h } = camera.rig.state, k = Math.min(w, h);
    const x = (v) => w / 2 + num(v, 3) * k, y = (v) => h / 2 + num(v, 3) * k;
    for (const g of gestures.slice(0, 8)) {
      if (!g) continue;
      if (g.t === 'doubletap') camera.proxy({ t: 'doubletap' });
      else if (g.t === 'drag') camera.proxy({ t: 'drag', dx: num(g.dx, 1) * k, dy: num(g.dy, 1) * k, x: x(g.x), y: y(g.y) });
      else if (g.t === 'two') camera.proxy({ t: 'two', x0: x(g.x0), y0: y(g.y0), x: x(g.x), y: y(g.y), scale: Math.max(0.2, Math.min(5, Number(g.scale) || 1)) });
    }
  }

  function message(pad, m) {
    if (!on) return;
    const T = table(), seat = T.seatOfPad(pad);
    if (seat === null || !T.state) return;
    if (m.t === 'look') { if (mine(seat) && Array.isArray(m.g)) look(m.g); return; }
    if (!['aim', 'aimed', 'place'].includes(m.t)) return;
    sync();
    const a = aims.get(seat);
    if (!a) return;
    if (m.t === 'place') {
      // (a second press meant for the piece before doesn't drop this one)
      if (m.piece === a.place.kind && m.step === a.place.step) { last.set(seat, a.aim.at.slice()); T.place(seat, a.aim.id); }
      return;
    }
    const rig = camera.rig, k = Math.min(rig.state.w, rig.state.h) * REACH, was = a.aim.id;
    const dx = num(m.dx, 2) * k, dy = num(m.dy, 2) * k;
    if (m.t === 'aim') a.aim.move(rig.along(a.aim.point, dx, dy));
    else if (dx || dy) a.aim.flick((p) => rig.screen(p), dx, dy);
    else a.aim.settle();
    T.aiming(seat);
    if (a.aim.id !== was) {
      if (!a.place.window) camera.show(a.aim.at);
      send(pad, { t: 'snap' });
    }
    moved();
  }

  return {
    message, sync,
    set on(v) { on = v; aims.clear(); },
    get on() { return on; },
    // the spot a seat's piece is over, or null; and how far the thumb is pulling it off that spot
    at: (seat) => (aims.has(seat) ? aims.get(seat).aim.id : null),
    pull: (seat) => { const a = aims.get(seat); return a ? [a.aim.point[0] - a.aim.at[0], a.aim.point[1] - a.aim.at[1]] : [0, 0]; },
  };
}
