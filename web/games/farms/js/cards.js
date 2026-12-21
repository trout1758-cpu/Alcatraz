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
(function (root) {
  'use strict';

  // One lap of the board is one farm year, two squares a month.
  // kind: 'newyear' | 'harvest' | 'almanac' | 'deal' | 'event'
  const SQUARES = [
    { kind: 'newyear', name: 'New Year', text: 'Pass or land here: collect $5,000 from your winter job, then pay 10% interest on your loan.' },
    { kind: 'deal', name: 'Early January', text: 'Seed catalogs in the mailbox. Take a Deal card.', deal: true },
    { kind: 'event', name: 'Late January', text: 'Cold snap! Pay $100 for every cow your hay can’t feed (each 10 acres of hay feeds 20 head).', overfeed: 100 },
    { kind: 'almanac', name: 'Early February' },
    { kind: 'deal', name: 'Late February', text: 'Farm show in town. Take a Deal card.', deal: true },
    { kind: 'event', name: 'Early March', text: 'Spring seed and fertilizer. Pay $500 for each field of wheat and corn.', per: 'grain', each: -500 },
    { kind: 'almanac', name: 'Late March' },
    { kind: 'event', name: 'Early April', text: 'Calving season! One new calf for every 5 cows you have.', calves: 5 },
    { kind: 'deal', name: 'Late April', text: 'The feed store has a bulletin board. Take a Deal card.', deal: true },
    { kind: 'almanac', name: 'Early May' },
    { kind: 'harvest', name: 'Late May', crop: 'hay', label: 'First hay cutting' },
    { kind: 'event', name: 'Early June', text: 'Soaking June rains. Collect $200 for each field of hay, wheat and corn.', per: 'crops', each: 200 },
    { kind: 'deal', name: 'Late June', text: 'Coffee at the diner, and a tip about land. Take a Deal card.', deal: true },
    { kind: 'harvest', name: 'Early July', crop: 'wheat', label: 'Wheat harvest' },
    { kind: 'almanac', name: 'Late July' },
    { kind: 'harvest', name: 'Early August', crop: 'hay', label: 'Second hay cutting' },
    { kind: 'event', name: 'Late August', text: 'County fair! Collect $1,000. Your cattle win a ribbon: another $1,000 if you have any.', cash: 1000, fair: 1000 },
    { kind: 'harvest', name: 'Early September', crop: 'orchard', label: 'Apple picking' },
    { kind: 'almanac', name: 'Late September' },
    { kind: 'harvest', name: 'Early October', crop: 'corn', label: 'Corn harvest' },
    { kind: 'harvest', name: 'Late October', crop: 'hay', label: 'Last hay cutting' },
    { kind: 'harvest', name: 'Early November', crop: 'cattle', label: 'Fall cattle sale' },
    { kind: 'deal', name: 'Late November', text: 'The harvest is in. Time to plan next year: take a Deal card.', deal: true },
    { kind: 'almanac', name: 'Early December' },
  ];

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
    { text: 'The bees love your orchard. Your next apple picking pays double.', mod: { orchard: 2 } },
    { text: 'Beef prices climb. Your next cattle sale pays double.', mod: { cattle: 2 } },
    { text: 'Hailstorm! Your next wheat harvest pays half.', mod: { wheat: 0.5 } },
    { text: 'Grasshoppers in the hayfield. Your next hay cutting pays half.', mod: { hay: 0.5 } },
    { text: 'A late frost nips the blossoms. Your next apple picking pays half.', mod: { orchard: 0.5 } },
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

  const BF_CARDS = { SQUARES, BILLS, ALMANAC, DEALS };
  if (typeof module !== 'undefined' && module.exports) module.exports = BF_CARDS;
  else root.BF_CARDS = BF_CARDS;
})(this);
