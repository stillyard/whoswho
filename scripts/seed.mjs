#!/usr/bin/env node
// Adds sample guests (with secrets and wishes) for demos/testing.
//   npm run seed [-- --clear] [-- --count N] [-- --db FILE]
// Writes to ./demo.sqlite by default, never the party database, so the real
// board starts empty. `npm run demo` seeds it and serves it on port 3001.
// Pass --db whoswho.sqlite only if you really want samples on the real board.

import { openDb } from '../src/node-db.js';
import { findZone } from '../public/js/village.js';

// Animals that suit a winter village come first.
const XMAS_ANIMALS = ['penguin', 'polarbear', 'deer', 'fox', 'owl', 'rabbit', 'seal', 'moose', 'cat', 'bear', 'redpanda', 'hedgehog', 'dog', 'squirrel', 'sheep', 'wolf', 'panda', 'otter', 'koala', 'unicorn', 'llama', 'dragon'];
// Where a guest lands: their spot in the village (what /api/guests does).
const place = (id) => {
  const z = findZone(id);
  return z ? { postcode: z.id, area: z.name, lat: z.lat, lng: z.lng, key: z.id } : null;
};

const args = process.argv.slice(2);
const clear = args.includes('--clear');
const countIdx = args.indexOf('--count');
const dbIdx = args.indexOf('--db');
const DEMO_DB = 'demo.sqlite';
const file = dbIdx >= 0 ? args[dbIdx + 1] : DEMO_DB;

// [name, village spot, pin colour, costume, [[answer, question id]], wish for 2027]
// Ids: public/js/village.js. Everything is said by the guest about themselves.
const SAMPLES = [
  ['Maya', 'cocoa', 'pink', 'santa', [['Actually use the shared calendar', 'resolution'], ['September, Earth, Wind & Fire', 'song']], 'A team away day somewhere snowy'],
  ['Tom', 'workshop', 'yellow', 'elf', [['The week the coffee machine got fixed', 'highlight']], 'Someone to start a band with'],
  ['Priya', 'aurora', 'blue', 'halo', [['The Muppet Christmas Carol', 'film'], ['Stop saying yes to everything', 'resolution']], 'Eight hours of sleep, just once'],
  ['Jonas', 'stables', 'mint', 'antlers', [['Growing up on a goat farm in the Alps', 'ask']], 'A reason to go back to Lisbon'],
  ['Leila', 'carols', 'orange', 'crown', [['Every word of Fairytale of New York', 'skill']], 'A choir that will have me'],
  ['Sam', 'sleigh', 'pink', 'scarf', [['Run a half marathon', '2027'], ['Sprouts for breakfast on Christmas Day', 'tradition']], 'More sauna, less email'],
  ['Ines', 'rink', 'blue', 'earmuffs', [['The time I got locked in the building overnight', 'ask']], 'A tennis partner who won’t go easy'],
  ['Kofi', 'bakery', 'yellow', 'pudding', [['How to make a proper jollof', 'teach']], 'A kitchen that isn’t always out of milk'],
  ['Hana', 'gingerbread', 'mint', 'jumper', [['A karaoke machine. My family never forgave me', 'gift'], ['Taskmaster, every series', 'recommend']], 'To finally learn Spanish'],
  ['Felix', 'snowman', 'orange', 'tophat', [['Learn to surf', 'resolution']], 'Fewer meetings'],
  ['Zara', 'tree', 'pink', 'star', [['The wedding I DJed in a cave', 'ask']], 'A summer holiday that actually happens'],
  ['Oli', 'post', 'blue', 'elf', [['Inbox zero by February', 'resolution']], 'A long walk with no phone'],
  ['Noor', 'wrapping', 'yellow', 'mistletoe', [['Pyjamas, films and far too much cheese', 'tradition']], 'Somebody to cook for'],
  ['Ben', 'candycane', 'mint', 'santa', [['Remembering everyone’s coffee order', 'skill']], 'A garden, even a tiny one'],
  ['Ana', 'aurora', 'orange', 'antlers', [['Seeing the northern lights in Tromsø', 'highlight']], 'A sabbatical'],
  ['Marek', 'workshop', 'pink', 'crown', [['How to solve a Rubik’s cube', 'teach']], 'One more summer like this one'],
  ['Chloe', 'rink', 'blue', 'halo', [['Elf. Every year. Twice', 'film'], ['Being a ballroom champion at twelve', 'ask']], 'A trip somewhere with no wifi'],
  ['Dev', 'cocoa', 'yellow', 'scarf', [['Finish the chapter I keep “outlining”', 'resolution']], 'An editor, or a deadline'],
  ['Rosa', 'gingerbread', 'mint', 'pudding', [['The Rest Is History', 'recommend']], 'A bike that doesn’t get stolen'],
  ['Luca', 'tree', 'orange', 'jumper', [['Getting stuck in a lift with a pop star', 'ask']], 'A proper espresso machine in the kitchen'],
  ['Yuki', 'carols', 'pink', 'star', [['Socks with my cat’s face on', 'gift']], 'A quiet Sunday'],
  ['Ade', 'sleigh', 'blue', 'tophat', [['The five-a-side final', 'highlight']], 'People to play five-a-side with'],
];
const count = countIdx >= 0 ? Number(args[countIdx + 1]) : SAMPLES.length;

const db = openDb(file);
if (clear) console.log(`cleared ${db.deleteAllGuests()} guests`);
const made = [];
for (let i = 0; i < count; i++) {
  const [name, postcode, color, costume, , need] = SAMPLES[i % SAMPLES.length];
  const suffix = i >= SAMPLES.length ? ` ${Math.floor(i / SAMPLES.length) + 1}` : '';
  made.push(db.createGuest({ name: name + suffix, avatar: { animal: XMAS_ANIMALS[i % XMAS_ANIMALS.length], color, costume }, need, postcode }, place(postcode)).guest);
}
// A few guests send more than one lantern.
const MORE_WISHES = { Maya: ['A Christmas party with a ceilidh'], Tom: ['A drummer, specifically'], Hana: ['A Spanish conversation partner', 'More biscuits in the kitchen'], Sam: ['A reason to switch my phone off'] };
for (const g of made) {
  for (const text of MORE_WISHES[g.name] || []) db.addWish(db.raw.prepare('SELECT token FROM guests WHERE id = ?').get(g.id).token, text);
}
let secrets = 0;
made.forEach((g, i) => {
  for (const [text, prompt] of SAMPLES[i % SAMPLES.length][4]) {
    db.addSecret({ text, aboutId: g.id, by: 'self', authorId: g.id, prompt });
    secrets++;
  }
});
console.log(`added ${count} sample guests and ${secrets} fun things → ${db.listGuests().length} guests total in ${file}`);
db.close();
