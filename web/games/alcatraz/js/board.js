// Alcatraz — draws the table on a canvas. Used by the TV (fits itself to the
// tunnels) and by each phone (drag to look around, pinch to zoom).
(function (root) {
  'use strict';
  const ALC = root.ALC;

  class BoardView {
    constructor(canvas, art) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.art = art;
      this.board = ALC.Board.from([{ id: 'SUPER', r: 1, x: 0, y: 0 }]);
      this.s = 80;     // pixels per cell (CSS pixels)
      this.ox = 0;     // screen position of cell (0, 0)
      this.oy = 0;
      this.ghost = null;      // { id, r, x, y, ok }
      this.parked = null;     // a second, fainter one (same shape)
      this.anchor = null;     // [x, y] the cell a phone player tapped
      this.lastCard = null;   // highlight for the newest card
      this.pulse = 0;
      this.pad = { top: 0, right: 0, bottom: 0, left: 0 }; // screen space kept clear by HUD
      this.resize();
    }

    resize() {
      const r = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = r.width;
      this.h = r.height;
      this.canvas.width = Math.round(r.width * dpr);
      this.canvas.height = Math.round(r.height * dpr);
      this.dpr = dpr;
    }

    setCards(cards) {
      this.board = ALC.Board.from(cards);
      const last = cards.length > 1 ? cards[cards.length - 1] : null;
      this.lastCard = last;
    }

    // World bounds of everything worth seeing: the cards plus the cells open tunnels point into.
    bounds() {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); };
      for (const key of this.board.cells.keys()) add(...key.split(',').map(Number));
      for (const [x, y] of this.board.targets()) add(x, y);
      return { x0, y0, x1, y1 };
    }

    // Where the camera should be to show the whole table.
    fitTarget(margin = 0.6, maxS = 140) {
      const b = this.bounds();
      const p = this.pad;
      const aw = Math.max(50, this.w - p.left - p.right), ah = Math.max(50, this.h - p.top - p.bottom);
      const bw = b.x1 - b.x0 + margin * 2, bh = b.y1 - b.y0 + margin * 2;
      const s = Math.min(maxS, aw / bw, ah / bh);
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
      return { s, ox: p.left + aw / 2 - cx * s, oy: p.top + ah / 2 - cy * s };
    }

    fit(margin, maxS) {
      Object.assign(this, this.fitTarget(margin, maxS));
    }

    // Ease the camera toward the fitted view (TV).
    easeToFit(k = 0.08, margin, maxS) {
      const t = this.fitTarget(margin, maxS);
      // ease scale around the target centre so cards don't swim
      this.s += (t.s - this.s) * k;
      this.ox += (t.ox - this.ox) * k;
      this.oy += (t.oy - this.oy) * k;
    }

    toCell(px, py) {
      return [Math.floor((px - this.ox) / this.s), Math.floor((py - this.oy) / this.s)];
    }

    zoomAt(px, py, factor) {
      const s2 = Math.min(220, Math.max(14, this.s * factor));
      const f = s2 / this.s;
      this.ox = px - (px - this.ox) * f;
      this.oy = py - (py - this.oy) * f;
      this.s = s2;
    }

    drawCard(ctx, id, r, x, y, alpha) {
      const img = this.art[id];
      const s = this.s;
      const sup = id.startsWith('SUPER');
      const o = ALC.orient(id, r);
      const cx = this.ox + (x + o.w / 2) * s, cy = this.oy + (y + o.h / 2) * s;
      ctx.save();
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.translate(cx, cy);
      if (sup) {
        if (img) ctx.drawImage(img, -s, -s / 2, 2 * s, s);
      } else {
        ctx.rotate((r * Math.PI) / 2);
        if (img) ctx.drawImage(img, -s / 2, -s, s, 2 * s);
      }
      ctx.restore();
    }

    outline(ctx, id, r, x, y, color, width) {
      const o = ALC.orient(id, r);
      const s = this.s;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      const pad = width / 2;
      roundRect(ctx, this.ox + x * s - pad, this.oy + y * s - pad, o.w * s + 2 * pad, o.h * s + 2 * pad, Math.max(4, s * 0.1));
      ctx.stroke();
      ctx.restore();
    }

    draw(opts = {}) {
      const ctx = this.ctx;
      const s = this.s;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);

      // faint grid so placing a card lines up by eye
      if (opts.grid !== false && s > 22) {
        ctx.strokeStyle = 'rgba(255,255,255,0.045)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const x0 = Math.floor(-this.ox / s), x1 = Math.ceil((this.w - this.ox) / s);
        const y0 = Math.floor(-this.oy / s), y1 = Math.ceil((this.h - this.oy) / s);
        for (let x = x0; x <= x1; x++) { const px = Math.round(this.ox + x * s) + 0.5; ctx.moveTo(px, 0); ctx.lineTo(px, this.h); }
        for (let y = y0; y <= y1; y++) { const py = Math.round(this.oy + y * s) + 0.5; ctx.moveTo(0, py); ctx.lineTo(this.w, py); }
        ctx.stroke();
      }

      // cards, with a soft shadow under each
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = s * 0.12;
      ctx.shadowOffsetY = s * 0.04;
      for (const c of this.board.cards) this.drawCard(ctx, c.id, c.r, c.x, c.y);
      ctx.restore();

      if (this.lastCard && opts.showLast !== false) {
        const c = this.lastCard;
        this.outline(ctx, c.id, c.r, c.x, c.y, opts.lastColor || 'rgba(245,200,75,0.9)', Math.max(2, s * 0.045));
      }

      // open tunnel ends: glowing markers where the inmate can still get out
      const glow = 0.55 + 0.45 * Math.sin(this.pulse);
      for (const e of this.board.openEnds()) {
        const [dx, dy] = ALC.DIRS[e.d];
        const mx = this.ox + (e.x + 0.5 + dx * 0.5) * s;
        const my = this.oy + (e.y + 0.5 + dy * 0.5) * s;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(Math.atan2(dy, dx));
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.42);
        g.addColorStop(0, `rgba(255,214,90,${0.55 * glow})`);
        g.addColorStop(1, 'rgba(255,214,90,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd65a';
        ctx.strokeStyle = '#16100c';
        ctx.lineWidth = Math.max(1.5, s * 0.025);
        const a = s * 0.13;
        ctx.beginPath();
        ctx.moveTo(a * 1.1, 0);
        ctx.lineTo(-a * 0.5, -a * 0.8);
        ctx.lineTo(-a * 0.5, a * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (this.anchor && !this.ghost) {
        const [ax, ay] = this.anchor;
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 2;
        ctx.strokeRect(this.ox + ax * s + 2, this.oy + ay * s + 2, s - 4, s - 4);
        ctx.setLineDash([]);
      }

      // cards a player is trying out: the one waiting on the table (parked) and the one in hand (ghost)
      for (const g of [this.parked, this.ghost]) {
        if (!g) continue;
        this.drawCard(ctx, g.id, g.r, g.x, g.y, g === this.parked ? 0.6 : 0.88);
        this.outline(ctx, g.id, g.r, g.x, g.y, g.ok ? '#5ee07a' : '#ff5a4e', Math.max(3, s * 0.06));
      }
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  root.BoardView = BoardView;
})(typeof self !== 'undefined' ? self : this);
