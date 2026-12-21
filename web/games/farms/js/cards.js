// Game of Farms — the board and the three decks. All original text.
//
// A square or a card does what its fields say:
//   cash: n               you get n (or pay it, when n < 0)
//   per: what, each: n    n for each unit of what you own: hay, wheat, corn, orchard
//                         (10-acre fields), crops (hay + wheat + corn fields),
//                         fields (every field), grain (wheat + corn), cattle (head)
//   need: 'tractor' | 'harvester' | 'cattle'   only if you have one (otherwise nothing happens)
//   mod: { crop: x }      your next harvest of that crop pays x times as much; all: true = everyone's
//   herd: n               you gain (or lose) n head of cattle
//   calves: n             one more cow for every n you have
//   overfeed: n           pay n for each cow more than your hay can feed (20 head per 10 acres)
//   skip: true            you miss your next turn
//   others: n             every other farmer pays you n (n < 0: you pay each of them)
//   deal: true            take a Deal card
//   goto: i               jump ahead to square i (squares only)
(function (root) {
  'use strict';

  // One lap of the board is one farm year: 52 weeks, 12 down each side and a corner
  // between the seasons. Harvest seasons cover a run of weeks: the first time you move
  // into one each year, you bring in that crop (see SEASONS).
  // kind: 'newyear' | 'corner' | 'almanac' | 'deal' | 'event'
  // short: the few words on the tile. icon: an emoji, or a crop picture by name.
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const deal = (text) => ({ kind: 'deal', short: 'Deal card', icon: '🤝', text: text + ' Take a Deal card.', deal: true });
  const almanac = () => ({ kind: 'almanac', short: 'Almanac', icon: '📖' });
  const ev = (short, icon, text, fx) => Object.assign({ kind: 'event', short, icon, text }, fx);
  const WEEKS = [
    { kind: 'newyear', name: 'New Year', short: '+$5k, pay interest', icon: '🎉', text: 'Pass or land here: collect $5,000 from your winter job, then pay 10% interest on your loan.' },
    deal('Seed catalogs in the mailbox.'),
    ev('Snowed in', '❄️', 'Snowed in! Pay $100 for every cow your hay can’t feed (each 10 acres of hay feeds 20 head).', { overfeed: 100 }),
    almanac(),
    deal('Farm show in town.'),
    ev('Ice storm', '🧊', 'An ice storm takes down the power line to the barn. Pay $1,000.', { cash: -1000 }),
    almanac(),
    deal('Lunch with the banker.'),
    ev('Tax refund', '📬', 'Tax refund in the mail! Collect $1,000.', { cash: 1000 }),
    almanac(),
    ev('Seed & fertilizer', '🌱', 'Seed and fertilizer: pay $500 for each field of wheat and corn.', { per: 'grain', each: -500 }),
    ev('Mud season', '🛻', 'Mud season. The truck is stuck to the axles: miss your next turn.', { skip: true }),
    deal('The feed store has a bulletin board.'),
    { kind: 'corner', name: 'Spring Planting', short: 'Wheat & corn ×1½', icon: '🌷', text: 'You get the seed in early. Your next wheat and corn harvests pay 1½ times.', mod: { wheat: 1.5, corn: 1.5 } },
    ev('Calving', '🐮', 'Calving season! One new calf for every 5 cows you have.', { calves: 5 }),
    almanac(),
    ev('April showers', '🌧️', 'Gentle April showers. Collect $200 for each field of hay, wheat and corn.', { per: 'crops', each: 200 }),
    deal('A neighbor wants to talk over the fence.'),
    ev('Early spring', '☀️', 'A warm spring and the hay is up early. Go ahead to the first hay cutting.', { goto: 21 }),
    ev('Windstorm', '🌪️', 'A windstorm strips shingles off the barn. Pay $1,000.', { cash: -1000 }),
    deal('A cookout, and a tip about land.'),
    ev('Thick hay', '🌾', 'The hay is thick this year. Collect $500 for each field of hay.', { per: 'hay', each: 500 }),
    almanac(),
    ev('Rained on', '☔', 'Rain on the hay you just cut. Pay $300 for each field of hay.', { per: 'hay', each: -300 }),
    ev('Birds!', '🐦', 'Birds in the cherry trees! Pay $500 for each orchard.', { per: 'orchard', each: -500 }),
    almanac(),
    { kind: 'corner', name: 'Fourth of July', short: 'Collect $1,000', icon: '🎆', text: 'Parade, fireworks and your pie at the bake sale. Collect $1,000.', cash: 1000 },
    ev('Drying weather', '🌤️', 'Perfect drying weather. Your next hay cutting pays double.', { mod: { hay: 2 } }),
    deal('The co-op newsletter has listings.'),
    ev('Heat wave', '🥵', 'A heat wave. Pay $100 for every cow your hay can’t feed.', { overfeed: 100 }),
    ev('Grain premium', '💰', 'The grain elevator pays a premium. Collect $500 for each field of wheat.', { per: 'wheat', each: 500 }),
    almanac(),
    ev('Custom combining', '🚜', 'You combine a neighbor’s wheat. Collect $1,000 if you have a harvester.', { need: 'harvester', cash: 1000 }),
    deal('Harvest crews swap stories at the elevator.'),
    ev('Hail', '🌨️', 'Hail on the late wheat. Pay $500 for each field of wheat.', { per: 'wheat', each: -500 }),
    ev('Custom baling', '🚜', 'You bale hay for the neighbors. Collect $1,000 if you have a tractor.', { need: 'tractor', cash: 1000 }),
    deal('Back-to-school sale at the farm store.'),
    almanac(),
    ev('County fair', '🎡', 'County fair! Your steer wins a ribbon. Collect $1,000 if you have cattle.', { need: 'cattle', cash: 1000 }),
    { kind: 'corner', name: 'Harvest Moon', short: '$500 + Deal card', icon: '🌕', text: 'Harvest Moon dance at the grange hall. Collect $500 and take a Deal card.', cash: 500, deal: true },
    ev('Strong prices', '🐄', 'Cattle prices are strong. Collect $50 a head.', { per: 'cattle', each: 50 }),
    almanac(),
    ev('Early frost', '🥶', 'An early frost on the last cutting. Pay $200 for each field of hay.', { per: 'hay', each: -200 }),
    deal('The auction barn posts its fall sales.'),
    ev('Cider press', '🍎', 'Fresh cider at the roadside stand. Collect $500 for each orchard.', { per: 'orchard', each: 500 }),
    ev('Apples in early', '🧺', 'The apples are in early. Go ahead to the corn harvest.', { goto: 47 }),
    almanac(),
    ev('Dryer propane', '🔥', 'Propane for the corn dryer. Pay $1,500 if you grow corn.', { need: 'corn', cash: -1500 }),
    almanac(),
    ev('Ethanol bonus', '⛽', 'The ethanol plant pays a bonus. Collect $500 for each field of corn.', { per: 'corn', each: 500 }),
    deal('Year-end land listings.'),
    ev('Holiday shopping', '🎁', 'Holiday shopping. Pay $1,000.', { cash: -1000 }),
  ];

  // Harvest seasons: the weeks each crop comes in. Hay is cut four times, the orchard
  // gives cherries and then apples.
  const SEASONS = [
    { crop: 'hay', label: 'First hay cutting', from: 21, to: 23 },
    { crop: 'orchard', label: 'Cherry picking', from: 24, to: 25 },
    { crop: 'hay', label: 'Second hay cutting', from: 27, to: 29 },
    { crop: 'wheat', label: 'Wheat harvest', from: 30, to: 34 },
    { crop: 'hay', label: 'Third hay cutting', from: 35, to: 38 },
    { crop: 'cattle', label: 'Fall cattle sale', from: 40, to: 41 },
    { crop: 'hay', label: 'Last hay cutting', from: 42, to: 43 },
    { crop: 'orchard', label: 'Apple picking', from: 44, to: 46 },
    { crop: 'corn', label: 'Corn harvest', from: 47, to: 50 },
  ];

  // every square: its week's name ("March, week 2"), and its harvest season if it has one
  const CORNERS = { 0: 0, 13: 1, 26: 2, 39: 3 };
  const SQUARES = WEEKS.map((sq, i) => {
    sq = Object.assign({}, sq);
    if (!(i in CORNERS)) {
      const side = Math.floor(i / 13), k = (i % 13) - 1;   // 12 weeks a side, 4 a month
      const m = side * 3 + Math.floor(k / 4);
      sq.name = `${MONTHS[m]}, week ${(k % 4) + 1}`;
      sq.month = MONTHS[m];
    } else sq.month = sq.name;
    const s = SEASONS.findIndex((h) => i >= h.from && i <= h.to);
    if (s >= 0) { sq.season = s; sq.crop = SEASONS[s].crop; sq.label = SEASONS[s].label; }
    return sq;
  });

  // Bills: one after every harvest you bring in.
  const BILLS = [
    { text: 'Diesel for the harvest. Pay $1,000.', cash: -1000 },
    { text: 'Diesel for the harvest. Pay $1,000.', cash: -1000 },
    { text: 'Fertilizer bill: pay $200 for each field you farm.', per: 'fields', each: -200 },
    { text: 'The hired hands get paid. Pay $1,500.', cash: -1500 },
    { text: 'Twine and baling wire, again. Pay $500.', cash: -500 },
    { text: 'The vet comes out for the herd: pay $50 a head.', per: 'cattle', each: -50 },
    { text: 'Your tractor needs a new clutch. Pay $2,000 if you have a tractor.', need: 'tractor', cash: -2000 },
    { text: 'A belt snaps on the harvester. Pay $1,500 if you have a harvester.', need: 'harvester', cash: -1500 },
    { text: 'The seed company sends its bill: $300 for each field you farm.', per: 'fields', each: -300 },
    { text: 'Property taxes are due. Pay $400 for each field you own.', per: 'fields', each: -400 },
    { text: 'Crop insurance premium. Pay $1,000.', cash: -1000 },
    { text: 'Weed spray: pay $150 for each field of hay, wheat and corn.', per: 'crops', each: -150 },
    { text: 'Flat tire on the grain truck. Pay $400.', cash: -400 },
    { text: 'The electric bill for the barn and the well pump. Pay $800.', cash: -800 },
    { text: 'Mineral blocks and salt for the herd: $30 a head.', per: 'cattle', each: -30 },
    { text: 'A storm knocks down a fence line. Pay $1,200.', cash: -1200 },
    { text: 'Hail dents the barn roof. Pay $2,500.', cash: -2500 },
    { text: 'Propane for the grain dryer. Pay $800.', cash: -800 },
    { text: 'The accountant does your books. Pay $600.', cash: -600 },
    { text: 'Interest on your operating line: pay 5% of your loan.', loanPct: -5 },
    { text: 'Parts for the irrigation pivot. Pay $1,800.', cash: -1800 },
    { text: 'A quiet month. No bills this time!' },
    { text: 'A quiet month. No bills this time!' },
    { text: 'You did the repairs yourself. No bills this time!' },
  ];

  // Almanac: the farm's luck, good and bad.
  const ALMANAC = [
    { text: 'Early spring rain. Your next hay cutting pays double.', mod: { hay: 2 } },
    { text: 'Perfect wheat weather. Your next wheat harvest pays double.', mod: { wheat: 2 } },
    { text: 'Knee-high by the Fourth of July! Your next corn harvest pays double.', mod: { corn: 2 } },
    { text: 'The bees love your orchard. Your next fruit harvest pays double.', mod: { orchard: 2 } },
    { text: 'Beef prices climb. Your next cattle sale pays double.', mod: { cattle: 2 } },
    { text: 'Hailstorm! Your next wheat harvest pays half.', mod: { wheat: 0.5 } },
    { text: 'Grasshoppers in the hayfield. Your next hay cutting pays half.', mod: { hay: 0.5 } },
    { text: 'A late frost nips the blossoms. Your next fruit harvest pays half.', mod: { orchard: 0.5 } },
    { text: 'Rootworm in the corn. Your next corn harvest pays half.', mod: { corn: 0.5 } },
    { text: 'The cattle market slumps. Your next cattle sale pays half.', mod: { cattle: 0.5 } },
    { text: 'Drought across the county: everyone’s next hay cutting pays half.', mod: { hay: 0.5 }, all: true },
    { text: 'The river floods the bottomland: everyone’s next corn harvest pays half.', mod: { corn: 0.5 }, all: true },
    { text: 'A golden year for wheat: everyone’s next wheat harvest pays double.', mod: { wheat: 2 }, all: true },
    { text: 'Twin calves all over the barn! One more cow for every 5 you have.', calves: 5 },
    { text: 'Your pie takes a blue ribbon at the county fair. Collect $1,000.', cash: 1000 },
    { text: 'You sell the old plow at an auction. Collect $2,000.', cash: 2000 },
    { text: 'Grain prices jump. Collect $500 for each field of wheat and corn.', per: 'grain', each: 500 },
    { text: 'Conservation payment from the county: $200 for each field you farm.', per: 'fields', each: 200 },
    { text: 'You do custom harvesting for a neighbor. Collect $3,000 if you have a harvester.', need: 'harvester', cash: 3000 },
    { text: 'You plow snow for the county all winter. Collect $2,000 if you have a tractor.', need: 'tractor', cash: 2000 },
    { text: 'A film crew rents your barn for a week. Collect $2,500.', cash: 2500 },
    { text: 'Your kid’s 4-H steer is grand champion. Collect $2,000.', cash: 2000 },
    { text: 'You sell firewood all winter. Collect $1,500.', cash: 1500 },
    { text: 'The neighbors turn out for your barn raising. Every other farmer chips in $500.', others: 500 },
    { text: 'A neighbor is selling up and calls you first. Take a Deal card.', deal: true },
    { text: 'A real estate agent stops by. Take a Deal card.', deal: true },
    { text: 'A gate left open, and the cattle wander off. Lose 2 head.', herd: -2, need: 'cattle' },
    { text: 'Pinkeye in the herd. Pay $50 a head for medicine.', per: 'cattle', each: -50 },
    { text: 'You throw your back out stacking bales. Miss your next turn.', skip: true },
    { text: 'The well pump quits. Pay $1,500.', cash: -1500 },
    { text: 'Your dog chases the neighbors’ chickens. Pay every other farmer $500.', others: -500 },
    { text: 'Raccoons in the sweet corn patch. Pay $300.', cash: -300 },
    { text: 'Lightning hits the hay barn. Pay $3,000.', cash: -3000 },
    { text: 'The pickup’s transmission goes. Pay $2,000.', cash: -2000 },
    { text: 'You win the tractor pull at the fair. Collect $1,500 if you have a tractor.', need: 'tractor', cash: 1500 },
    { text: 'A road crew pays to cross your land. Collect $1,000.', cash: 1000 },
  ];

  // Deals: kept in your hand until you buy (20% down, the rest on your loan).
  // gets: what you get. price: what you pay.
  const DEALS = [];
  const add = (n, d) => { for (let i = 0; i < n; i++) DEALS.push(d); };
  add(5, { title: '10 acres of hay', text: 'Good hay ground on the county road.', price: 10000, gets: { hay: 1 } });
  add(4, { title: '10 acres of wheat', text: 'Flat, well-drained wheat land.', price: 15000, gets: { wheat: 1 } });
  add(4, { title: '10 acres of corn', text: 'Deep black soil along the creek.', price: 20000, gets: { corn: 1 } });
  add(3, { title: '10-acre apple orchard', text: 'Rows of old trees that still bear.', price: 25000, gets: { orchard: 1 } });
  add(5, { title: '10 head of cattle', text: 'Young cows from a neighbor’s herd.', price: 5000, gets: { cattle: 10 } });
  add(2, { title: '20 head of cattle', text: 'A whole herd, trucked in from the sale barn.', price: 10000, gets: { cattle: 20 } });
  add(2, { title: 'Tractor', text: 'No more hiring a tractor for every hay cutting.', price: 10000, gets: { tractor: 1 } });
  add(1, { title: 'Used tractor', text: 'A bit rusty, runs fine.', price: 7000, gets: { tractor: 1 } });
  add(2, { title: 'Harvester', text: 'Bring in your own wheat and corn, no custom crew.', price: 10000, gets: { harvester: 1 } });
  add(1, { title: 'Estate auction: 10 acres of hay', text: 'Nobody else showed up to bid.', price: 7000, gets: { hay: 1 } });
  add(1, { title: 'Retiring neighbor', text: '10 acres of wheat, and the harvester goes with it.', price: 22000, gets: { wheat: 1, harvester: 1 } });
  add(1, { title: 'Bank sale: 10 acres of corn', text: 'The bank wants it off its books.', price: 15000, gets: { corn: 1 } });
  add(1, { title: 'Ranch sale', text: '20 head of cattle and 10 acres of hay to feed them.', price: 18000, gets: { cattle: 20, hay: 1 } });

  const BF_CARDS = { SQUARES, SEASONS, BILLS, ALMANAC, DEALS };
  if (typeof module !== 'undefined' && module.exports) module.exports = BF_CARDS;
  else root.BF_CARDS = BF_CARDS;
})(this);
