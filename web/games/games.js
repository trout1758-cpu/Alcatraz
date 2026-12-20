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
  {
    id: 'cutitout',
    title: 'Cut It Out!',
    kind: 'Word-tile party game',
    players: [3, 8],
    minutes: '15–30',
    tagline: 'Answer the prompt with a note made only from the words you’re dealt.',
    about: 'Everyone gets a pile of 50 random words on their phone. Drag them onto your note paper to answer the prompt, in three minutes flat. Every note is read out with no names on it, then everyone votes for the best one. First to 3 points wins, and anyone extra can join the audience and vote.',
    cover: 'games/cutitout/cover.svg',
    box: { bg: '#b98a57', edge: '#7a5532', ink: '#fbf8ef', font: 'Bungee, Rubik, sans-serif' },
  },
];
