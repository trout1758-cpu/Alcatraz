// Settlers — the games inside the Settlers box: the island, and Westbound, which has its own board and
// rules in its own folder. Both lobbies load this, and it puts the choice at the top of their options.
// Picking the other one opens its page, and phones that already joined follow the screen there.
(function () {
  'use strict';
  const EDITIONS = [
    { id: 'settlers', name: 'The island' },
    { id: 'westbound', name: 'Westbound' },
  ];
  const here = location.pathname.split('/games/')[1].split('/')[0];
  const row = document.createElement('div');
  row.className = 'opt';
  row.id = 'editions';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Game');
  row.innerHTML = '<span>Game</span>';
  for (const e of EDITIONS) {
    const b = document.createElement('button');
    b.textContent = e.name;
    b.classList.toggle('on', e.id === here);
    b.setAttribute('aria-pressed', String(e.id === here));
    // replace: Back from either lobby still goes to the shelf
    b.addEventListener('click', () => { if (e.id !== here) location.replace(`../${e.id}/`); });
    row.appendChild(b);
  }
  document.querySelector('#lobby .opts').prepend(row);
})();
