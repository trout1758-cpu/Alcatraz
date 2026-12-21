// Ricochet Rumble inside the Harris Party Pack.
// The game itself is the same as the standalone Ricochet Rumble repository;
// this file connects it to the pack's apps:
//   - the pack's app (window.packApp: Windows, Mac, Android) answers the game's
//     Settings exactly the way the old Ricochet Rumble app (window.rrApp) did,
//     so Check for updates now updates the whole pack
//   - the Android app's TV remote and Back button reach the game
//   - Back / Esc on the title screen, and "All games", go to the pack's home screen
window.RR = window.RR || {};
(function () {
  'use strict';
  if (window.packApp && !window.rrApp) window.rrApp = window.packApp;

  RR.goHome = () => { location.href = '/'; };

  // the Android app sends remote keys to window.__packRemote; the game listens on __rrRemote
  window.__packRemote = (key, down) => { if (window.__rrRemote) window.__rrRemote(key, down); };

  // the Android app's Back button asks PACK.back(): answer like the old Ricochet Rumble
  // app did (Esc closes Settings / help or pauses), but on the title screen go home
  // instead of closing the app
  const hidden = (id) => { const el = document.getElementById(id); return !el || el.classList.contains('hidden'); };
  window.PACK = window.PACK || {};
  window.PACK.back = () => {
    if (!hidden('screen-title') && hidden('screen-settings') && hidden('screen-help')) { RR.goHome(); return 'ok'; }
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
    return 'ok';
  };
})();
