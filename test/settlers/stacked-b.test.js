'use strict';
// see stacked.js
const test = require('node:test');
const play = require('./stacked.js');

test('Cities & Knights with every mix of the others, with the bigger island, 5 and 6 players: CPUs finish and no card is lost', () => play(1));
