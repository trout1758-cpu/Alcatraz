// Garbage Band — the picture while the song plays: an alley at night, with tiles
// sliding down the road to the trash can lids at the front. It's a flat drawing with
// a fixed point of view (canvas 2D, no 3D engine): everything on the road is placed
// by its depth, z = 0 at the lids and z = 1 where the tiles come out of the garage.
(function () {
  'use strict';
  const LEAD = 3000;        // ms a tile takes from the garage to the lids
  const DEEP = 9;           // how strongly things shrink with distance
  const INK = '#24172b';
  const FONT = 'Rubik, system-ui, sans-serif', MARK = "'Permanent Marker', cursive";

  // light and dark versions of a player's color
  function mix(hex, to, k) {
    const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
    const c = [16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k));
    return `rgb(${c.join(',')})`;
  }

  class Highway {
    constructor(canvas) {
      this.cv = canvas;
      this.g = canvas.getContext('2d', { alpha: false });
      this.bg = document.createElement('canvas');
    }

    // lanes: [{ who, name, color, bell: 'E', shade, notes: [ms] }], grouped by player
    // o: { title, length (ms), beat (ms), meter }
    setup(lanes, o) {
      // o.big: wide lanes seen more from above, with big numbers, to read from across the
      // room. o.rows: how many of these roads share the screen, one above the other.
      this.o = o;
      this.deep = o.big ? 2.5 : DEEP;
      // a tile's length; shorter where a bell repeats so fast that they'd run together
      const gaps = lanes.flatMap((l) => l.notes.slice(1).map((t, i) => t - l.notes[i]));
      this.long = o.big ? Math.min(0.033, (Math.min(...gaps, 1e9) / LEAD) * 0.4) : 0.0085;
      this.lanes = lanes.map((l) => {
        const base = l.shade === 1 ? mix(l.color, '#ffffff', 0.34) : l.shade === 2 ? mix(l.color, '#000000', 0.22) : mix(l.color, '#ffffff', 0);
        const hex = '#' + base.match(/\d+/g).map((n) => (+n).toString(16).padStart(2, '0')).join('');
        return Object.assign({}, l, {
          top: hex, side: mix(hex, '#160a20', 0.45), lit: mix(hex, '#ffffff', 0.5), glow: hex,
          state: new Map(), // note index -> 'hit' or 'miss'
          bump: -1e9, first: 0, streak: 0,
        });
      });
      this.groups = [];
      this.lanes.forEach((l, i) => {
        const g = this.groups[this.groups.length - 1];
        if (g && g.who === l.who) g.to = i; else this.groups.push({ who: l.who, name: l.name, sub: l.sub, color: l.color, from: i, to: i, streak: 0 });
      });
      this.bits = []; this.words = []; this.banner = null; this.bandStreak = 0;
      this.size();
    }

    size() {
      const w = Math.round(this.cv.clientWidth), h = Math.round(this.cv.clientHeight);
      const k = Math.min(window.devicePixelRatio || 1, 1920 / Math.max(1, w), 2);
      const W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
      if (this.W === W && this.H === H && this.drawn === this.lanes) return;
      this.W = this.cv.width = this.bg.width = W;
      this.H = this.cv.height = this.bg.height = H;
      const n = Math.max(1, this.lanes.length), two = this.o.rows > 1;
      this.hz = H * (this.o.big ? (two ? 0.15 : 0.2) : 0.24);   // where the ground meets the garage
      this.ny = H * (this.o.big ? (two ? 0.73 : 0.77) : 0.8);
      // the point everything shrinks toward: in big mode the road ends well before it
      this.hy = this.o.big ? (this.hz - this.s(1) * this.ny) / (1 - this.s(1)) : this.hz;
      this.hw = Math.min(W * 0.415, n * W * (this.o.big ? 0.085 : 0.062) + W * 0.03);
      this.drawn = this.lanes;
      this.paint();
    }

    s(z) { return 1 / (1 + Math.max(-0.09, z) * this.deep); }   // how big things look at depth z
    y(s) { return this.hy + (this.ny - this.hy) * s; }
    x(u, s) { return this.W / 2 + u * this.hw * s; }       // u: -1 left edge of the road, 1 right edge
    u(i) { return -1 + (2 * i) / Math.max(1, this.lanes.length); }

    // ---- what never moves: sky, wall, garage, road --------------------------------------
    paint() {
      const g = this.bg.getContext('2d'), { W, H, hz: hy } = this;
      const sky = g.createLinearGradient(0, 0, 0, hy);
      sky.addColorStop(0, '#120b24'); sky.addColorStop(1, '#3b2150');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      g.fillStyle = '#fff';
      for (let i = 0; i < 70; i++) { g.globalAlpha = 0.2 + rnd() * 0.6; const r = (0.6 + rnd()) * H / 900; g.fillRect(rnd() * W, rnd() * hy * 0.8, r * 1.6, r * 1.6); }
      g.globalAlpha = 1;
      // ground
      const gr = g.createLinearGradient(0, hy, 0, H);
      gr.addColorStop(0, '#5a3a52'); gr.addColorStop(0.25, '#36213f'); gr.addColorStop(1, '#1a1029');
      g.fillStyle = gr; g.fillRect(0, hy, W, H - hy);
      this.walls(g, rnd);
      this.garage(g);
      // light spilling out of the garage
      const li = g.createRadialGradient(W / 2, hy, 0, W / 2, hy, W * 0.42);
      li.addColorStop(0, '#ffc35acc'); li.addColorStop(0.18, '#ffb04a55'); li.addColorStop(1, '#ffb04a00');
      g.fillStyle = li; g.fillRect(0, 0, W, H);
      this.roadBed(g);
      if (!this.o.big) this.junk(g);
    }

    // brick walls running away down both sides of the alley
    walls(g, rnd) {
      const { W, hz: hy } = this;
      const at = (side, s, up) => [W / 2 + side * (W * 0.1 + W * 0.62 * s), hy + (this.ny - hy) * s * 0.9 - up * s * this.H * 0.9];
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(...at(side, 0.1, 0)); g.lineTo(...at(side, 1.3, 0)); g.lineTo(...at(side, 1.3, 1)); g.lineTo(...at(side, 0.1, 1));
        g.closePath();
        g.fillStyle = side < 0 ? '#4a2748' : '#41224a'; g.fill();
        g.save(); g.clip();
        g.strokeStyle = '#2a1535'; g.lineWidth = Math.max(1, this.H / 540);
        for (let r = 0; r <= 14; r++) { g.beginPath(); g.moveTo(...at(side, 0.1, r / 14)); g.lineTo(...at(side, 1.3, r / 14)); g.stroke(); }
        for (let r = 0; r < 14; r++) for (let c = 0; c < 22; c++) {
          const s = 1 / (1 + (c + (r % 2) / 2) * 0.42) * 1.3;
          if (s < 0.1) continue;
          g.beginPath(); g.moveTo(...at(side, s, r / 14)); g.lineTo(...at(side, s, (r + 1) / 14)); g.stroke();
          if (rnd() < 0.1) { const s2 = 1 / (1 + (c + 1 + (r % 2) / 2) * 0.42) * 1.3; g.beginPath(); g.moveTo(...at(side, s, r / 14)); g.lineTo(...at(side, s2, r / 14)); g.lineTo(...at(side, s2, (r + 1) / 14)); g.lineTo(...at(side, s, (r + 1) / 14)); g.fillStyle = '#7a3f5a55'; g.fill(); }
        }
        g.restore();
      }
      // where the strings of lights hang
      this.wire = [];
      for (const [s, sag] of [[0.62, 0.075], [0.3, 0.05], [0.17, 0.03]]) {
        const [x1, y1] = at(-1, s, 0.62), [x2, y2] = at(1, s, 0.62);
        const n = 15, row = [];
        for (let i = 0; i <= n; i++) { const k = i / n; row.push([x1 + (x2 - x1) * k, Math.max(this.H * 0.012, y1) + (y2 - y1) * k + Math.sin(k * Math.PI) * sag * this.H, s]); }
        this.wire.push(row);
      }
    }

    garage(g) {
      const { W, H, hz: hy } = this, w = Math.max(W * 0.085, this.o.big ? this.hw * this.s(1) * 1.1 : 0), h = H * 0.13;
      g.fillStyle = '#2b1838'; g.fillRect(W / 2 - w * 1.5, hy - h * 1.55, w * 3, h * 1.55 + H * 0.02);
      g.fillStyle = '#1d1029'; g.beginPath(); g.moveTo(W / 2 - w * 1.75, hy - h * 1.5); g.lineTo(W / 2, hy - h * 2.2); g.lineTo(W / 2 + w * 1.75, hy - h * 1.5); g.fill();
      const l = g.createLinearGradient(0, hy - h, 0, hy);
      l.addColorStop(0, '#ffe7a8'); l.addColorStop(1, '#ffb84d');
      g.fillStyle = l; g.fillRect(W / 2 - w, hy - h, w * 2, h + H * 0.02);
      g.fillStyle = '#6a5580'; g.fillRect(W / 2 - w, hy - h * 1.06, w * 2, h * 0.2);
      g.fillStyle = '#4d3b62'; g.fillRect(W / 2 - w, hy - h * 0.9, w * 2, h * 0.04);
    }

    roadBed(g) {
      const { H } = this, far = this.s(1), near = 1.36;
      const quad = (u1, u2, s1, s2) => { g.beginPath(); g.moveTo(this.x(u1, s1), this.y(s1)); g.lineTo(this.x(u2, s1), this.y(s1)); g.lineTo(this.x(u2, s2), this.y(s2)); g.lineTo(this.x(u1, s2), this.y(s2)); g.closePath(); };
      // a slab of old plywood with a front edge, so the road looks like a thing
      quad(-1.05, 1.05, far, near); g.fillStyle = '#0d0716'; g.fill();
      const n = this.lanes.length;
      for (let i = 0; i < n; i++) {
        quad(this.u(i), this.u(i + 1), far, near);
        const f = g.createLinearGradient(0, this.y(far), 0, H);
        const c = this.lanes[i].top;
        f.addColorStop(0, mix(c, '#2a1836', 0.45)); f.addColorStop(0.3, mix(c, '#1c1129', 0.78)); f.addColorStop(1, mix(c, '#170d22', 0.86));
        g.fillStyle = f; g.fill();
      }
      for (let i = 0; i <= n; i++) {
        const edge = i === 0 || i === n || this.lanes[i].who !== this.lanes[i - 1].who;
        const wd = edge ? 0.0052 : 0.0016;
        g.beginPath();
        g.moveTo(this.x(this.u(i), far) - 1, this.y(far)); g.lineTo(this.x(this.u(i), far) + 1, this.y(far));
        g.lineTo(this.x(this.u(i), near) + this.W * wd, this.y(near)); g.lineTo(this.x(this.u(i), near) - this.W * wd, this.y(near));
        g.fillStyle = edge ? '#f4e8d0' : '#ffffff55'; g.fill();
      }
    }

    // trash cans at the sides
    junk(g) {
      const { W, H } = this;
      const can = (x, y, w, c, tilt) => {
        const h = w * 1.25;
        g.save(); g.translate(x, y); g.rotate(tilt);
        g.fillStyle = '#0006'; g.beginPath(); g.ellipse(0, 0, w * 0.62, w * 0.14, 0, 0, 7); g.fill();
        const b = g.createLinearGradient(-w / 2, 0, w / 2, 0);
        b.addColorStop(0, mix(c, '#000000', 0.45)); b.addColorStop(0.35, mix(c, '#ffffff', 0.18)); b.addColorStop(1, mix(c, '#000000', 0.55));
        g.fillStyle = b;
        g.beginPath(); g.moveTo(-w / 2, -h); g.lineTo(-w * 0.42, 0); g.quadraticCurveTo(0, w * 0.12, w * 0.42, 0); g.lineTo(w / 2, -h); g.closePath(); g.fill();
        g.strokeStyle = '#0003'; g.lineWidth = w * 0.03;
        for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * w * 0.14, -h * 0.9); g.lineTo(i * w * 0.12, -h * 0.05); g.stroke(); }
        g.fillStyle = mix(c, '#ffffff', 0.25); g.beginPath(); g.ellipse(0, -h, w * 0.56, w * 0.15, 0, 0, 7); g.fill();
        g.fillStyle = mix(c, '#000000', 0.2); g.beginPath(); g.ellipse(0, -h - w * 0.03, w * 0.46, w * 0.1, 0, 0, 7); g.fill();
        g.strokeStyle = mix(c, '#000000', 0.5); g.lineWidth = w * 0.06; g.beginPath(); g.arc(0, -h - w * 0.07, w * 0.12, Math.PI, 0); g.stroke();
        g.restore();
      };
      const edge = this.hw / W;
      if (edge < 0.4) {
        can(W * 0.06, H * 0.98, W * 0.12, '#7d8794', 0.03); can(W * 0.945, H * 0.97, W * 0.13, '#1d8a76', -0.03);
        can(W * 0.17, H * 0.76, W * 0.06, '#1d8a76', 0);
      }
      can(W * 0.8, H * 0.52, W * 0.035, '#7d8794', 0); can(W * 0.235, H * 0.5, W * 0.032, '#a5572c', 0);
    }

    // ---- what happens ------------------------------------------------------------------------
    // a player's bell rings (whether or not there's a note)
    strike(i, now, rate, err) {
      const l = this.lanes[i];
      if (!l) return;
      l.bump = now;
      l.good = !!rate;
      const u = (this.u(i) + this.u(i + 1)) / 2;
      const x = this.x(u, 1), y = this.y(1), w = (this.hw * 2) / this.lanes.length;
      if (rate) {
        const n = rate === 'perfect' ? 12 : 7;
        for (let k = 0; k < n && this.bits.length < 150; k++) {
          const a = -Math.PI * (0.12 + 0.76 * Math.random()), v = this.H * (0.35 + Math.random() * 0.5);
          this.bits.push({ x, y, vx: Math.cos(a) * v * 0.8, vy: Math.sin(a) * v, at: now, c: k % 3 ? l.top : '#fff3c4', r: this.H * (0.004 + Math.random() * 0.006) });
        }
        const text = { perfect: 'Perfect!', great: 'Great', ok: err < 0 ? 'Early' : 'Late' }[rate];
        this.say(i, text, rate === 'perfect' ? '#fff3c4' : '#ffffff', x, y - Math.min(w, this.H * 0.2) * 0.35, now);
      }
    }
    say(i, text, color, x, y, now) {
      this.words = this.words.filter((w) => w.i !== i);
      this.words.push({ i, text, color, x, y, at: now });
    }
    // a tile lands by itself (playing along on real chimes)
    land(i, note, now) {
      this.mark(i, note, 'hit');
      this.strike(i, now, 'perfect', 0);
      this.words = [];
    }
    mark(i, note, state) { this.lanes[i].state.set(note, state); }
    miss(i, note) { this.mark(i, note, 'miss'); }
    // who: a player's streak grew or ended; big ones get a shout
    streak(who, n, now, shout) {
      const g = this.groups.find((q) => q.who === who);
      if (!g) return;
      g.streak = n;
      if (shout) g.shout = { at: now, n };
    }
    shout(text, now) { this.banner = { text, at: now }; }

    // ---- one frame --------------------------------------------------------------------------------
    // now: ms from the song's first beat (negative during the count-in)
    draw(now) {
      this.size();
      const { g, W, H } = this, o = this.o;
      g.drawImage(this.bg, 0, 0);
      this.lights(now);
      // the beat, as lines across the road; a brighter one starts each bar
      const b0 = Math.ceil((now - 200) / o.beat), b1 = Math.floor((now + LEAD) / o.beat);
      for (let b = b1; b >= b0; b--) {
        const s = this.s((b * o.beat - now) / LEAD), bar = ((b % o.meter) + o.meter) % o.meter === 0;
        g.globalAlpha = Math.min(1, 1.3 - (b * o.beat - now) / LEAD) * (bar ? 0.55 : 0.2);
        g.fillStyle = '#fff';
        const h = Math.max(1, (bar ? 0.006 : 0.003) * H * s);
        g.fillRect(this.x(-1, s), this.y(s) - h / 2, this.hw * 2 * s, h);
      }
      g.globalAlpha = 1;
      this.lids(now);
      this.tiles(now);
      this.flying(now);
      this.names(now);
      this.top(now);
      if (o.signs !== null && o.signs !== undefined && now < o.signs + 500) this.signs(now);
      // counting in, at the start or (o.from: the beat to come back in on) after a pause
      const from = (o.from || 0) * o.beat;
      if (now < from) this.count(now - from);
    }

    // before the first tiles: a big sign standing on every lane, so people find theirs
    signs(now) {
      const g = this.g, H = this.H, s = 0.92, w = Math.min((this.hw * 2 * s / this.lanes.length) * 0.9, H * 0.36), h = Math.min(w * 1.2, H * 0.34);
      const gone = Math.max(0, (now - this.o.signs) / 500), y = this.y(s) - H * 0.012;
      g.globalAlpha = 1 - gone; g.textAlign = 'center'; g.textBaseline = 'middle';
      this.lanes.forEach((l, i) => {
        const x = this.x((this.u(i) + this.u(i + 1)) / 2, s), px = Math.min(h * 0.72, (w * 0.86) / Math.max(1.15, l.bell.length * 0.6));
        g.fillStyle = l.side; round(g, x - w / 2, y - h + h * 0.06, w, h, w * 0.12); g.fill();
        g.fillStyle = l.top; round(g, x - w / 2, y - h, w, h, w * 0.12); g.fill();
        g.strokeStyle = l.lit; g.lineWidth = Math.max(1, H * 0.004); g.stroke();
        g.fillStyle = INK; g.font = `800 ${px}px ${FONT}`; g.fillText(l.bell, x, y - h / 2 + px * 0.05);
      });
      g.globalAlpha = 1;
    }

    lights(now) {
      const g = this.g, beat = Math.floor(now / this.o.beat);
      const cs = ['#ff5a4e', '#ffd23f', '#4fd17a', '#4aa8ff'];
      for (let r = this.wire.length - 1; r >= 0; r--) {
        const row = this.wire[r], s = row[0][2];
        g.strokeStyle = '#120a1c'; g.lineWidth = Math.max(1, this.H * 0.004 * s);
        g.beginPath(); row.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
        row.forEach(([x, y], i) => {
          const on = (i + beat) % 2 === 0, R = this.H * 0.013 * s;
          g.fillStyle = cs[i % 4];
          if (on) { g.globalAlpha = 0.22; g.beginPath(); g.arc(x, y + R, R * 3, 0, 7); g.fill(); }
          g.globalAlpha = on ? 1 : 0.4;
          g.beginPath(); g.ellipse(x, y + R, R * 0.8, R * 1.15, 0, 0, 7); g.fill();
        });
      }
      g.globalAlpha = 1;
    }

    tiles(now) {
      const g = this.g, n = this.lanes.length, size = this.long;
      // furthest first, so near tiles cover far ones
      const list = [];
      this.lanes.forEach((l, i) => {
        while (l.first < l.notes.length && l.notes[l.first] < now - 420) l.first++;
        for (let k = l.first; k < l.notes.length && l.notes[k] <= now + LEAD; k++) if (l.state.get(k) !== 'hit') list.push([l.notes[k], i, k]);
      });
      list.sort((a, b) => b[0] - a[0]);
      const gap = 0.09 / n;
      for (const [t, i, k] of list) {
        const l = this.lanes[i], z = (t - now) / LEAD, missed = l.state.get(k) === 'miss';
        const s1 = this.s(z + size), s2 = this.s(z - size), up = this.H * (this.o.big ? 0.05 : 0.034);
        const ul = this.u(i) + gap, ur = this.u(i + 1) - gap;
        const y1 = this.y(s1) - up * s1, y2 = this.y(s2) - up * s2;
        const xl1 = this.x(ul, s1), xr1 = this.x(ur, s1), xl2 = this.x(ul, s2), xr2 = this.x(ur, s2);
        g.globalAlpha = missed ? Math.max(0, 0.5 + z * 3) : Math.min(1, (1 - z) * 6);
        // shadow, front, top, shine
        g.fillStyle = '#0006'; g.fillRect(xl2 - 2 * s2, this.y(s2), xr2 - xl2 + 4 * s2, up * 0.3 * s2);
        g.fillStyle = missed ? '#3c3345' : l.side; this.slab(g, xl2, xr2, y2 - 1, up * s2 + 1);
        g.beginPath(); g.moveTo(xl1, y1); g.lineTo(xr1, y1); g.lineTo(xr2, y2); g.lineTo(xl2, y2); g.closePath();
        g.fillStyle = missed ? '#6d6279' : l.top; g.fill();
        g.strokeStyle = missed ? '#8a7f96' : l.lit; g.lineWidth = Math.max(1, this.H * 0.0042 * s2); g.lineJoin = 'round'; g.stroke();
        const h = y2 - y1;
        if (!missed && h > 6) { g.fillStyle = '#ffffff38'; g.beginPath(); g.moveTo(xl1, y1); g.lineTo(xr1, y1); g.lineTo(xr1 + (xr2 - xr1) * 0.34, y1 + h * 0.34); g.lineTo(xl1 + (xl2 - xl1) * 0.34, y1 + h * 0.34); g.fill(); }
        if (h > 9) {
          const px = Math.min(h * 0.92, (xr2 - xl2) * 0.55);
          g.fillStyle = INK; g.font = `800 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(l.bell, (xl1 + xr1 + xl2 + xr2) / 4, (y1 + y2) / 2 + px * 0.05);
        }
      }
      g.globalAlpha = 1;
    }
    slab(g, x1, x2, y, h) { const r = Math.min(h * 0.45, (x2 - x1) * 0.1); g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.lineTo(x2, y + h - r); g.quadraticCurveTo(x2, y + h, x2 - r, y + h); g.lineTo(x1 + r, y + h); g.quadraticCurveTo(x1, y + h, x1, y + h - r); g.closePath(); g.fill(); }

    // a trash can lid at the front of every lane; it jumps when its bell rings
    lids(now) {
      const g = this.g, n = this.lanes.length, laneW = (this.hw * 2) / n;
      this.lanes.forEach((l, i) => {
        const x = this.x((this.u(i) + this.u(i + 1)) / 2, 1), y0 = this.y(1);
        const rx = Math.min(laneW * 0.46, this.H * 0.16), ry = Math.min(rx * 0.42, this.H * 0.05);
        const k = (now - l.bump) / 260, hop = k >= 0 && k < 1 ? Math.sin(k * Math.PI) * (l.good ? 1 : 0.45) : 0;
        const y = y0 - hop * ry * 0.9;
        g.fillStyle = '#0008'; g.beginPath(); g.ellipse(x, y0 + ry * 0.25, rx, ry, 0, 0, 7); g.fill();
        if (hop && l.good) { g.globalAlpha = (1 - k) * 0.6; g.fillStyle = l.lit; g.beginPath(); g.ellipse(x, y0, rx * (1 + k * 0.7), ry * (1 + k * 0.7), 0, 0, 7); g.fill(); g.globalAlpha = 1; }
        g.fillStyle = l.side; g.beginPath(); g.ellipse(x, y + ry * 0.18, rx, ry, 0, 0, 7); g.fill();
        g.fillStyle = hop ? l.lit : l.top; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
        g.fillStyle = hop ? '#ffffff' : '#aeb6c4'; g.beginPath(); g.ellipse(x, y, rx * 0.8, ry * 0.8, 0, 0, 7); g.fill();
        g.strokeStyle = '#76809299'; g.lineWidth = Math.max(1, ry * 0.07);
        for (const r of [0.6, 0.4]) { g.beginPath(); g.ellipse(x, y, rx * r, ry * r, 0, 0, 7); g.stroke(); }
        g.strokeStyle = '#ffffffcc'; g.beginPath(); g.ellipse(x, y, rx * 0.7, ry * 0.7, 0, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
        g.strokeStyle = '#4c5464'; g.lineWidth = Math.max(2, ry * 0.2); g.lineCap = 'round';
        g.beginPath(); g.moveTo(x - rx * 0.2, y); g.quadraticCurveTo(x, y - ry * 0.75, x + rx * 0.2, y); g.stroke();
      });
    }

    flying(now) {
      const g = this.g;
      this.bits = this.bits.filter((b) => now - b.at < 620 && now >= b.at);
      for (const b of this.bits) {
        const t = (now - b.at) / 1000;
        g.globalAlpha = 1 - t / 0.62; g.fillStyle = b.c;
        const r = b.r * (1 - t);
        g.fillRect(b.x + b.vx * t - r, b.y + b.vy * t + this.H * 1.3 * t * t - r, r * 2, r * 2);
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      this.words = this.words.filter((w) => now - w.at < 620 && now >= w.at);
      for (const w of this.words) {
        const k = (now - w.at) / 620;
        g.globalAlpha = k < 0.6 ? 1 : (1 - k) / 0.4;
        const px = Math.min(this.H * 0.036, (this.hw * 2 / this.lanes.length) * 0.27);
        g.font = `400 ${px * (1 + 0.25 * Math.max(0, 1 - k * 6))}px ${MARK}`;
        g.lineWidth = px * 0.22; g.lineJoin = 'round'; g.strokeStyle = INK;
        g.strokeText(w.text, w.x, w.y - k * this.H * 0.04); g.fillStyle = w.color; g.fillText(w.text, w.x, w.y - k * this.H * 0.04);
      }
      g.globalAlpha = 1;
    }

    // under the lids: each bell's letter, and one plate per player with their streak
    names(now) {
      const g = this.g, n = this.lanes.length, H = this.H, laneW = (this.hw * 2) / n;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const big = this.o.big, two = this.o.rows > 1;
      const y = H * (big ? 0.91 : 0.905), hh = H * (big ? (two ? 0.15 : 0.11) : 0.054);
      for (const p of this.groups) {
        const x1 = this.x(this.u(p.from), 1.18), x2 = this.x(this.u(p.to + 1), 1.18), w = x2 - x1 - W4(this.W), x = x1 + W4(this.W) / 2;
        const sh = p.shout && now >= p.shout.at && now - p.shout.at < 1500 ? (now - p.shout.at) / 1500 : null;
        const pop = sh !== null && sh < 0.2 ? Math.sin((sh / 0.2) * Math.PI) * 0.12 : 0;
        g.save(); g.translate(x + w / 2, y); g.scale(1 + pop, 1 + pop);
        g.fillStyle = p.color; round(g, -w / 2, -hh / 2, w, hh, H * 0.012); g.fill();
        const px = Math.min(big ? hh * 0.9 : H * 0.034, w / Math.max(big ? 1.3 : 4, p.name.length * 0.62));
        g.fillStyle = INK; g.font = `800 ${px}px ${FONT}`; g.fillText(p.name, 0, px * 0.06, w * 0.94);
        g.restore();
        if (p.sub) { g.fillStyle = '#fff'; g.font = `600 ${H * 0.024}px ${FONT}`; g.fillText(p.sub, x + w / 2, H * 0.985, w * 1.05); }
        if (p.streak >= 3) {
          const loud = sh !== null, q = Math.min(H * (loud ? 0.044 : 0.032), w * 0.3);
          g.font = `400 ${q}px ${MARK}`; g.lineWidth = q * 0.2; g.strokeStyle = INK; g.lineJoin = 'round';
          const text = loud && w > H * 0.2 ? `${p.shout.n} in a row!` : `×${p.streak}`;
          g.strokeText(text, x + w / 2, H * 0.963, w * 1.05); g.fillStyle = loud ? '#ffbe4d' : '#fff'; g.fillText(text, x + w / 2, H * 0.963, w * 1.05);
        }
      }
      function W4(W) { return Math.min(W * 0.006, laneW * 0.1); }
    }

    // the song's name, how far along it is, the whole band's streak
    top(now) {
      const { g, W, o } = this, H = this.H * (o.rows || 1);
      if (!o.title) return;
      g.textBaseline = 'middle'; g.textAlign = 'left';
      g.fillStyle = '#120a1cb0'; round(g, W * 0.02, H * 0.03, W * 0.25, H * 0.085, H * 0.014); g.fill();
      g.fillStyle = '#f4e8d0'; g.font = `400 ${H * 0.034}px ${MARK}`; g.fillText(o.title, W * 0.032, H * 0.062, W * 0.225);
      g.fillStyle = '#ffffff30'; g.fillRect(W * 0.032, H * 0.092, W * 0.225, H * 0.008);
      g.fillStyle = '#ffbe4d'; g.fillRect(W * 0.032, H * 0.092, W * 0.225 * Math.max(0, Math.min(1, now / o.length)), H * 0.008);
      if (this.bandStreak >= 8) {
        g.textAlign = 'right'; g.font = `400 ${H * 0.05}px ${MARK}`; g.lineWidth = H * 0.01; g.strokeStyle = INK; g.lineJoin = 'round';
        const t = `Band ×${this.bandStreak}`;
        g.strokeText(t, W * 0.978, H * 0.066); g.fillStyle = '#6fe0c4'; g.fillText(t, W * 0.978, H * 0.066);
      }
      const b = this.banner;
      if (b && now >= b.at && now - b.at < 1700) {
        const k = (now - b.at) / 1700, px = H * 0.09 * (k < 0.1 ? 0.6 + k * 4 : 1);
        g.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1;
        g.save(); g.translate(W / 2, H * 0.4); g.rotate(-0.04);
        g.textAlign = 'center'; g.font = `400 ${px}px ${MARK}`; g.lineWidth = px * 0.18; g.strokeStyle = INK; g.lineJoin = 'round';
        g.strokeText(b.text, 0, 0); g.fillStyle = '#ffbe4d'; g.fillText(b.text, 0, 0);
        g.restore(); g.globalAlpha = 1;
      }
    }

    // 1, 2, 3, 4
    count(now) {
      const { g, W, H, o } = this, b = Math.floor(now / o.beat), at = b + o.count + 1;
      if (at < 1) return;
      const n = o.big ? ((at - 1) % o.meter) + 1 : at;
      const k = now / o.beat - b, px = H * 0.3 * (1.15 - 0.15 * Math.min(1, k * 4));
      g.globalAlpha = 1 - k * 0.75; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `400 ${px}px ${MARK}`; g.lineWidth = px * 0.1; g.strokeStyle = INK; g.lineJoin = 'round';
      g.strokeText(n, W / 2, H * 0.45); g.fillStyle = '#ffbe4d'; g.fillText(n, W / 2, H * 0.45);
      g.globalAlpha = 1;
    }
  }

  function round(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  Highway.LEAD = LEAD;
  window.Highway = Highway;
})();
