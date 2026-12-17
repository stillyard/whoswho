// The UCLIC Winter Wonderland: a made-up Christmas village instead of a real
// city. Guests don't type a postcode; they pick the spot in the village they'd
// hang out at, and their animal lands there. Shared by the server (placing
// guests) and the browser (the phone's picker, the 3D village).
//
// The village sits on the Arctic Circle (Santa Claus Village, Rovaniemi), so it
// has real coordinates and the rest of the app (lat/lng, jitter, projection)
// works unchanged. Zone positions are in km from the centre: x east, y north.

export const VILLAGE = Object.freeze({
  name: 'Winter Wonderland', region: '', country: 'North Pole', cc: '', lat: 66.5436, lng: 25.8473,
});

const KY = 110.57;
const KX = Math.cos((VILLAGE.lat * Math.PI) / 180) * 111.32;

/** Is this party's "city" the Christmas village? */
export const isVillage = (city) => !!city && Math.abs(city.lat - VILLAGE.lat) < 0.05 && Math.abs(city.lng - VILLAGE.lng) < 0.1;

// id, name, emoji, the line on the phone, x, y (km)
export const ZONES = [
  ['tree', 'The Big Tree', '🎄', 'Right in the middle of things', 0, 0],
  ['workshop', 'Santa’s Workshop', '🎅', 'Head down, making things', 0, 8],
  ['stables', 'Reindeer Stables', '🦌', 'Happiest in a team', -9, 6],
  ['gingerbread', 'Gingerbread Lane', '🍪', 'Here for the smell of baking', 9, 5],
  ['rink', 'Ice Rink', '⛸️', 'Will try anything once', -8, -5],
  ['cocoa', 'Hot Chocolate Hut', '☕', 'Never far from a hot drink', 7, -4],
  ['snowman', 'Snowman Hill', '☃️', 'Calm in a crisis', -1, -10],
  ['post', 'Elf Post Office', '✉️', 'Still answering emails from October', 13, -3],
  ['candycane', 'Candy Cane Forest', '🍭', 'Running on sugar', -14, -1],
  ['bakery', 'Mince Pie Bakery', '🥧', 'Came for the food', 6, -11],
  ['aurora', 'Northern Lights Lookout', '🌌', 'Thinking about the big picture', 4, 13],
  ['wrapping', 'Wrapping Room', '🎁', 'Last-minute, but it gets done', -6, 12],
  ['sleigh', 'Sleigh Launch Pad', '🛷', 'Always off somewhere', 13, 9],
  ['carols', 'Carol Singers’ Bandstand', '🎶', 'Will sing. Has been warned', -11, -11],
].map(([id, name, emoji, blurb, x, y]) => ({
  id, name, emoji, blurb, x, y,
  lat: Math.round((VILLAGE.lat + y / KY) * 1e5) / 1e5,
  lng: Math.round((VILLAGE.lng + x / KX) * 1e5) / 1e5,
}));

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
/** The zone for an id or a name, or null. */
export function findZone(q) {
  const k = norm(q);
  if (!k) return null;
  return ZONES.find((z) => z.id === k || norm(z.name) === k) || null;
}
export const zoneByName = (name) => ZONES.find((z) => z.name === name) || null;

// Costumes for the animals (drawn in 3D by ww-zoo3d.js). The wintry ones
// come first, for anyone who'd rather not do Christmas.
export const COSTUMES = [
  ['scarf', 'Scarf and bobble hat', '🧣'],
  ['earmuffs', 'Fluffy earmuffs', '❄️'],
  ['santa', 'Santa hat', '🎅'],
  ['elf', 'Elf hat', '🧝'],
  ['antlers', 'Reindeer antlers', '🦌'],
  ['jumper', 'Christmas jumper', '🧶'],
  ['crown', 'Paper cracker crown', '👑'],
  ['halo', 'Angel halo and wings', '😇'],
  ['star', 'Tree-topper star', '⭐'],
  ['pudding', 'Christmas pudding hat', '🍮'],
  ['tophat', 'Snowman top hat', '🎩'],
  ['mistletoe', 'Holly headband', '🌿'],
].map(([id, label, emoji]) => ({ id, label, emoji }));
export const COSTUME_IDS = COSTUMES.map((c) => c.id);
export const costumeOf = (id) => COSTUMES.find((c) => c.id === id) || null;
/** 'a Santa hat', 'an elf hat' ('' for none). */
export function costumePhrase(id) {
  const c = costumeOf(id);
  if (!c) return '';
  const label = /^(Santa|Christmas)\b/.test(c.label) ? c.label : c.label.charAt(0).toLowerCase() + c.label.slice(1);
  return `${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label}`;
}

// Questions for colleagues who already know each other's names. One is picked
// per answer; the answer shows under it on their card, and floats into the
// Cloud, grouped by question (`short`).
export const PROMPTS = [
  ['resolution', 'My New Year’s resolution:', 'Actually use the shared calendar', 'Resolutions'],
  ['highlight', 'Best bit of my 2026:', 'A week of sunshine in Cornwall', 'Best bits of 2026'],
  ['recommend', 'A book, podcast or show I keep recommending:', 'The Rest Is History', 'Recommendations'],
  ['song', 'A song that always gets me dancing:', 'September, Earth, Wind & Fire', 'Dance songs'],
  ['gift', 'Best present I’ve ever been given:', 'A second-hand bike when I was nine', 'Best presents'],
  ['tradition', 'How I spend the winter break:', 'Long walks and a terrible jigsaw', 'Winter breaks'],
  ['film', 'A film I’d happily watch every December:', 'The Muppet Christmas Carol', 'Films'],
  ['skill', 'My most useless talent:', 'Remembering everyone’s coffee order', 'Useless talents'],
  ['ask', 'Ask me about:', 'The time I got locked in the building', 'Ask me about'],
  ['2027', 'In 2027 I want to:', 'Run a half marathon', 'Plans for 2027'],
  ['teach', 'Something I could teach you in five minutes:', 'How to fold a fitted sheet', 'Five-minute lessons'],
].map(([id, q, eg, short]) => ({ id, q, eg, short }));
export const promptOf = (id) => PROMPTS.find((p) => p.id === id) || null;
