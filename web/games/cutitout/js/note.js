// Cut It Out! — drawing notes and tiles (TV and phones).
//   NOTE.tile({ id, w })       a word tile element, in its magazine look
//   NOTE.make(rows)            a note element; rows: ROWS arrays of { id, w }
//   NOTE.fit(note)             shrinks any row that runs past the margin
//   NOTE.place(note, box)      scales a note to fill a box (keeps its shape)
(function () {
  'use strict';
  const W = 460, H = 396, INNER = 460 - 44, GAP = 5;

  function tile(t) {
    const el = document.createElement('span');
    const l = CIO.look(t.id);
    el.className = `tile lk${l.style}${l.caps ? ' caps' : ''}`;
    el.style.setProperty('--tilt', `${l.tilt * 0.7}deg`);
    el.textContent = t.w;
    el.dataset.id = t.id;
    return el;
  }

  function make(rows) {
    const note = document.createElement('div');
    note.className = 'note';
    for (let r = 0; r < CIO.ROWS; r++) {
      const row = document.createElement('div');
      row.className = 'row';
      for (const t of (rows && rows[r]) || []) row.appendChild(tile(t));
      note.appendChild(row);
    }
    return note;
  }

  // full-size width of a row's tiles, gaps included (offsetWidth ignores transforms)
  function rowWidth(row, skip) {
    let w = 0, n = 0;
    for (const el of row.children) {
      if (el === skip) continue;
      w += el.offsetWidth;
      n++;
    }
    return w + Math.max(0, n - 1) * GAP;
  }

  function fit(note) {
    for (const row of note.querySelectorAll('.row')) {
      const s = CIO.rowScale(rowWidth(row), INNER);
      row.style.transform = s < 1 ? `scale(${s})` : '';
      row.classList.toggle('full', s < 1);
    }
  }

  function place(note, box) {
    const bw = box.clientWidth, bh = box.clientHeight;
    const s = Math.min(bw / W, bh / H);
    note.style.transform = `translate(${(bw - W * s) / 2}px, ${(bh - H * s) / 2}px) scale(${s})`;
    return s;
  }

  window.NOTE = { W, H, INNER, GAP, tile, make, fit, place, rowWidth };
})();
