// Harris Party Pack — the games on the home screen, in shelf order.
// To add a game: put it in its own folder here (games/<id>/ with an index.html
// for the TV and pad/ for phones), then add an entry below. See README.md.
window.PACK_GAMES = [
  {
    id: 'alcatraz',
    title: 'Alcatraz',
    kind: 'Co-op tunnel card game',
    players: [1, 6],
    minutes: '20–30',
    tagline: 'An inmate is digging out. Seal every tunnel before the deck runs dry.',
    about: 'Take turns laying tunnel cards from your phone. Every edge has to match, tunnel to tunnel and dirt to dirt, and every exit needs a flashlight dead end or a loop before the pile runs out. Talk it over, but keep your cards to yourself.',
    cover: 'games/alcatraz/cover.svg',
    // how its box looks on the shelf
    box: { bg: '#14161c', edge: '#2a2d36', ink: '#f5c84b', font: "'Black Ops One', Rubik, sans-serif" },
  },
];
