// Harris Party Pack — what every phone page shares.
// A phone keeps one id and one name for the whole pack, so it stays the same
// player from game to game. The TV tells a phone that is on the wrong page
// where to go ({ t: 'reject', why: 'game', go: '/games/<id>/pad/' }), so phones
// follow the TV from the menu into a game and back without scanning again.
(function () {
  'use strict';
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  // carry over a name and id from before the pack (Alcatraz on its own)
  if (!store.get('hpp-id') && store.get('alc-id')) store.set('hpp-id', store.get('alc-id'));
  if (!store.get('hpp-name') && store.get('alc-name')) store.set('hpp-name', store.get('alc-name'));

  let id = store.get('hpp-id');
  if (!id) { id = Math.random().toString(36).slice(2, 12); store.set('hpp-id', id); }

  window.PHONE = {
    store,
    id,
    name: () => store.get('hpp-name') || '',
    setName: (n) => store.set('hpp-name', n),
    // The query string for /ws: which game this page belongs to ('' for the menu page).
    query: (game) => `id=${encodeURIComponent(id)}&slot=${encodeURIComponent(game)}&name=${encodeURIComponent(store.get('hpp-name') || '')}`,
    // Go where the TV says. True when the page is leaving.
    follow(m) {
      if (!m || m.t !== 'reject' || m.why !== 'game' || typeof m.go !== 'string') return false;
      if (!/^\/[a-z0-9/_-]*$/.test(m.go)) return false;
      if (location.pathname !== m.go) location.replace(m.go);
      return true;
    },
  };
})();
