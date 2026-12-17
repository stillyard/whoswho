// The Map: a 3D zoo over the party's paper city (hand-made London, or one
// generated for anywhere else). Every guest is a spirit animal hopping on their
// neighbourhood. The tour is about the people: each card shows the
// fun things they said about themselves, big enough to read across the room.

import { h } from '../dom.js';
import { PALETTE, animalLabel } from '../animals.js';
import { projector } from '../geo.js';
import { DEFAULT_CITY, isLondon, distanceKm } from '../city.js';
import { STAGE, PORTRAIT } from '../stage.js';
import { isVillage, ZONES, zoneByName, costumeOf, costumePhrase, promptOf } from '../village.js';

const RIVER = ['Richmond upon Thames', 'Kingston upon Thames', 'Hounslow', 'Hammersmith and Fulham', 'Wandsworth', 'Kensington and Chelsea', 'Westminster', 'Lambeth', 'City of London', 'Southwark', 'Tower Hamlets', 'Greenwich', 'Newham', 'Barking and Dagenham', 'Bexley', 'Havering', 'Lewisham'];
const PAPER = ['#F2D3A8', '#EDB9A0', '#BFDCB0', '#B5CDE8', '#EFCB7E', '#D9B6DC', '#F5C7A3'];
const TOUR_MS = 7000;
const HOLD_MS = 15000; // after someone taps an animal (or a new guest lands)
const READ_MS = 14000; // time on a guest who said something: long enough to read it
const WIDE_EVERY = 6; // a wide shot of the whole city between every few guests
// Guests further out than this (say, placed before the host changed city) aren't on the map.
const ON_MAP_KM = 45;
const MAX_FACTS = 3;
const WEATHER_MS = 50000; // each spell of weather
// The room's mood sets the weather, the same way it does in the Cloud.
const BY_VIBE = { wander: 'sunny', foodie: 'sunny', nature: 'breezy', rainy: 'rain', happy: 'snow', creative: 'rainbow', mist: 'fog', storm: 'thunder' };
const WEATHER = {
  sunny: ['Sunny spells', 'rgba(255, 196, 110, 0.1)'],
  breezy: ['A fresh breeze', 'rgba(190, 225, 170, 0.06)'],
  rain: ['Light drizzle', 'rgba(80, 100, 135, 0.2)'],
  snow: ['Snow', 'rgba(235, 242, 252, 0.22)'],
  rainbow: ['Rainbows', 'rgba(255, 200, 225, 0.07)'],
  fog: ['Pea-souper fog', 'rgba(244, 243, 238, 0.32)'],
  thunder: ['Thunderstorms', 'rgba(45, 45, 85, 0.3)'],
};
const DEFAULT_SKY = ['sunny', 'breezy', 'rain', 'rainbow', 'snow', 'fog', 'thunder'];
// The Christmas village: it always snows. The line under the title rotates
// through what's actually happening in the room.
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function villageLines(guests, secrets) {
  const out = [];
  if (guests.length) out.push(`${plural(guests.length, 'person', 'people')} here so far`);
  const top = (key) => {
    const n = new Map();
    for (const g of guests) { const k = key(g); if (k) n.set(k, (n.get(k) || 0) + 1); }
    return [...n.entries()].sort((a, b) => b[1] - a[1])[0];
  };
  const spot = top((g) => g.area);
  if (spot && spot[1] > 1) out.push(`Busiest spot: ${spot[0]} (${spot[1]})`);
  const cos = top((g) => g.costume);
  if (cos && cos[1] > 1) out.push(`Most popular costume: ${costumePhrase(cos[0]).replace(/^an? /, '')}`);
  if (secrets.length) out.push(plural(secrets.length, 'answer', 'answers') + ' so far');
  const last = secrets[secrets.length - 1];
  const by = last && guests.find((g) => g.id === last.aboutId);
  if (by && promptOf(last.prompt)) out.push(`Latest answer: ${by.name}, ${promptOf(last.prompt).short.toLowerCase()}`);
  return out.length ? out : ['Scan the code to join'];
}
const SNOWY = ['#FFFFFF', '#EEF4FC', '#E4EEFA', '#F7F0F4', '#EAF5F0', '#F2F6FF', '#E9EEF8'];
// "the reindeer in a Santa hat"
const who = (g) => {
  const c = costumePhrase(g.costume);
  return `the ${animalLabel(g.animal).toLowerCase()}${c ? ` in ${c}` : ''}`;
};
// Guests in the same district land within a few hundred metres of each other,
// but an animal is over a kilometre wide on this map. Closer than CREW_KM, they
// become a crew: they stand in a ring (GAP apart) and dance together.
const CREW_KM = 1.25;
const GAP = 1.85;

function spread(gs) {
  const parent = gs.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < gs.length; i++) {
    for (let j = i + 1; j < gs.length; j++) {
      if (Math.hypot(gs[i].x - gs[j].x, gs[i].y - gs[j].y) < CREW_KM) parent[find(i)] = find(j);
    }
  }
  const crews = new Map();
  gs.forEach((g, i) => { const r = find(i); crews.set(r, [...(crews.get(r) || []), g]); });
  for (const members of crews.values()) {
    if (members.length < 2) continue;
    members.sort((a, b) => a.id - b.id); // stable places as people join
    const k = members.length;
    const cx = members.reduce((n, g) => n + g.x, 0) / k;
    const cy = members.reduce((n, g) => n + g.y, 0) / k;
    const r = GAP / (2 * Math.sin(Math.PI / k));
    const a0 = (members[0].id * 2.39996) % (Math.PI * 2);
    members.forEach((g, n) => {
      const a = a0 + (n / k) * Math.PI * 2;
      Object.assign(g, { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, crew: `c${members[0].id}` });
    });
  }
  // nobody else stands on anybody either
  for (let it = 0; it < 40; it++) {
    for (let i = 0; i < gs.length; i++) {
      for (let j = i + 1; j < gs.length; j++) {
        const a = gs[i], b = gs[j];
        let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= GAP) continue;
        if (d < 1e-6) { dx = 1; dy = 0; d = 1e-6; }
        const push = (GAP - d) / 2 / Math.max(d, 1e-6);
        a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push;
      }
    }
  }
  // each crew dances around its middle
  const mid = new Map();
  for (const g of gs) if (g.crew) { const c = mid.get(g.crew) || { x: 0, y: 0, n: 0 }; c.x += g.x; c.y += g.y; c.n++; mid.set(g.crew, c); }
  for (const g of gs) if (g.crew) { const c = mid.get(g.crew); g.crewX = c.x / c.n; g.crewY = c.y / c.n; }
  return gs;
}

// /home?weather=snow holds one kind of weather (handy for trying them out)
const PINNED = new URLSearchParams(location.search).get('weather');

export function createMapView(root, { geo, city = DEFAULT_CITY, scale, lowMemory, onInteract }) {
  const village = isVillage(city);
  const london = !village && isLondon(city);
  const project = projector(city);
  const centre = london ? DEFAULT_CITY : city; // paper London is centred on Charing Cross
  const onMap = (g) => g.lat != null && distanceKm(centre, g) < ON_MAP_KM;
  const canvas = h('canvas', { width: STAGE.w, height: STAGE.h, 'aria-label': `Paper pop-up model of ${city.name} with parks and traffic, and a hopping spirit animal for each guest` });
  const pinsEl = h('div.mz-pins', { 'aria-hidden': 'true' });
  const lead = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  for (const [k, v] of Object.entries({ x1: 0, y1: 0, x2: 0, y2: 0, stroke: '#C2553A', 'stroke-width': 3, 'stroke-dasharray': '10 8', 'stroke-linecap': 'round', opacity: 0 })) lead.setAttribute(k, v);
  const leadSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  leadSvg.setAttribute('class', 'mz-lead');
  leadSvg.setAttribute('width', STAGE.w);
  leadSvg.setAttribute('height', STAGE.h);
  leadSvg.append(lead);

  const card = h('section.mz-card.off', { 'aria-live': 'polite' });
  const titleEl = h('h1', "Who's here?");
  const guestStat = h('b', '0');
  const factStat = h('b', '0');
  const tint = h('div.mz-tint', { 'aria-hidden': 'true' });
  const flashEl = h('div.mz-flash', { 'aria-hidden': 'true' });
  const wxEl = h('p.mz-wx', { 'aria-live': 'polite' });
  const zoomBtn = (label, f, sym) => h('button', { type: 'button', 'aria-label': label, title: label, onclick: () => map?.zoomBy(f) }, sym);
  root.append(
    canvas, tint, pinsEl, leadSvg, card, flashEl,
    h('header.mz-top',
      h('div.paper-plate', titleEl, h('p', village ? 'A Winter Wonderland' : `the zoo has come to ${city.name}`), wxEl),
      h('div.mz-stats',
        h('div.paper-stat', guestStat, h('span', village ? 'here so far' : 'animals in town')),
        h('div.paper-stat', factStat, h('span', village ? 'answers' : 'fun things said'))),
    ),
    h('div.mz-zoom', zoomBtn('Zoom in', 0.7, '+'), zoomBtn('Zoom out', 1 / 0.7, '−')),
    h('p.mz-note', village ? 'Every animal is someone here. Find yours.' : 'Every animal is a guest. Tap one · drag to turn · pinch or scroll to zoom · two fingers to move'),
  );

  let guests = []; // guests on the map, in marker order
  let secrets = [];
  let pinEls = [];
  let focus = -1;
  let touched = 0;
  let tourAt = 0;
  let tour = null;
  let focusedAt = 0;
  let life = null;
  let weatherAt = 0;
  let weatherTimer = null;
  let lastKind = null;
  let map = null;
  let visible = false;

  const focusById = (id) => guests.findIndex((g) => g.id === id);

  function setFocus(i) {
    focus = i;
    focusedAt = Date.now();
    renderCard();
  }

  function onFlash() {
    flashEl.classList.remove('on');
    void flashEl.offsetWidth;
    flashEl.classList.add('on');
  }

  // Weather on a long loop, led by what the room has been saying: the most
  // common moods come round first, with the rest of the sky for variety.
  function nextWeather() {
    const counts = {};
    for (const s of secrets) { const k = BY_VIBE[s.vibe] || 'fog'; counts[k] = (counts[k] || 0) + 1; }
    const ranked = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    const order = [...ranked, ...DEFAULT_SKY.filter((k) => !ranked.includes(k))];
    const kind = WEATHER[PINNED] ? PINNED : order[(order.indexOf(lastKind) + 1) % order.length];
    setWeather(kind, village ? secrets.length : counts[kind] || 0);
  }

  let xmasAt = -1;
  function setWeather(kind, n) {
    if (village) {
      lastKind = 'xmas';
      weatherAt = Date.now();
      life?.setWeather('xmas');
      const lines = villageLines(guests, secrets);
      xmasAt = (xmasAt + 1) % lines.length;
      tint.style.backgroundColor = 'rgba(40, 60, 120, 0.06)';
      wxEl.textContent = `❄ ${lines[xmasAt]}`;
      return;
    }
    lastKind = kind;
    weatherAt = Date.now();
    life?.setWeather(kind);
    let [label, color] = WEATHER[kind];
    if (kind === 'fog' && !london) label = 'Thick fog'; // pea-soupers are London's
    tint.style.backgroundColor = color;
    wxEl.textContent = n
      ? `${label} over ${city.name}, brought on by ${n} fun ${n === 1 ? 'thing' : 'things'} said tonight`
      : `${label} over ${city.name}`;
  }

  function boot() {
    if (map || !window.THREE || !window.WWMap) return;
    const Z = window.WWZoo;
    const Z3 = window.WWZoo3D;
    map = window.WWMap(canvas, {
      boroughs: geo.boroughs,
      thames: geo.thames,
      theme: village ? {
        fog: 0x93A9D6, fogNear: 55, fogFar: 165, ground: 0xE9F0FA,
        heights: (bi) => 0.3 + ((bi * 37) % 4) * 0.07, bevel: 0, inset: 0.985,
        bor: SNOWY,
        borColor: (bi) => SNOWY[(bi * 3) % SNOWY.length],
        borMat: (T, c) => new T.MeshLambertMaterial({ color: new T.Color(c) }),
        edge: 0xBFD3EA, edgeOp: 1,
        riverMat: (T) => new T.MeshLambertMaterial({ color: 0xBFE6FF, side: T.DoubleSide }), riverW: 0.32,
        shadowBounds: 24, shadowSize: lowMemory?.() ? 2048 : 4096,
        hemi: [0xDCE8FF, 0x8C9CC0, 0.66], sun: [0xDCE6FF, 0.62],
      } : {
        fog: 0xF1E0C6, fogNear: 70, fogFar: 170, ground: 0xEAD7BA,
        heights: (bi, n) => (london && RIVER.includes(n) ? 0.6 : 0.3 + ((bi * 37) % 4) * 0.075), bevel: 0, inset: 0.99,
        bor: PAPER,
        borColor: (bi) => PAPER[(bi * 3) % 7],
        borMat: (T, c) => new T.MeshLambertMaterial({ color: new T.Color(c) }),
        edge: 0xFFFFFF, edgeOp: 1,
        riverMat: (T) => new T.MeshLambertMaterial({ color: 0x86B8EA, side: T.DoubleSide }), riverW: 0.32,
        // a phone shows the map small: a 4096² shadow map is 64 MB it can't spare
        shadowBounds: 24, shadowSize: lowMemory?.() ? 2048 : 4096,
        hemi: [0xFFF4E4, 0xB89A74, 0.5], sun: [0xFFF1DD, 0.72],
      },
      // upright on a phone, the city is a tall view: look down more steeply,
      // from further back, and keep the animal in focus above the card
      // the village: a slow circle round the whole thing, so it never sits still
      cam: village ? { ...(PORTRAIT ? { wide: { r: 46, phi: 0.6 }, focus: { r: 22, phi: 0.72, side: 0, lift: 0.5 } } : { wide: { r: 38, phi: 0.74 }, focus: { r: 16, phi: 0.9, side: 3.2, lift: 0.5 } }), spin: 0.03, swayAmt: 0 } : PORTRAIT
        ? { wide: { r: 46, phi: 0.6, tx: london ? 1.0 : 0, tz: london ? -0.8 : 0 }, focus: { r: 22, phi: 0.72, side: 0, lift: 0.5 } }
        : { wide: { r: village ? 25 : 23, phi: 0.82, tx: london ? 1.0 : 0, tz: london ? -0.8 : 0 }, focus: { r: 14, phi: 0.9, side: 3.2, lift: 0.5 } },

      labelScale: PORTRAIT ? 34 : 24,
      width: STAGE.w,
      height: STAGE.h,
      marker: (ctx, g, i, at, delay) => Z3.marker(ctx, g, i, at, g.c1, { delay }),
      extras: (ctx) => {
        const town = village && window.WWXmas
          ? window.WWXmas.village(ctx, { zones: ZONES })
          : Z.city(ctx, { traffic: () => true, clouds: () => true, london });
        life = window.WWLife ? window.WWLife.create(ctx, { onFlash, weather: village ? 'xmas' : undefined }) : null;
        return { update: (t, dt, f) => { town.update?.(t, dt, f); life?.update(t, dt, f); } };
      },
      input: root,
      getFocus: () => focus,
      onPick: (i) => { touched = Date.now(); setFocus(i); onInteract?.(); },
      onTouch: () => { touched = Date.now(); onInteract?.(); },
      pins: () => pinEls,
      lead: () => lead,
      cardAt: PORTRAIT ? [STAGE.w / 2, STAGE.h - 640] : [1010, 300],
      pixelRatio: scale?.(),
    });
    syncMarkers();
  }

  function syncMarkers() {
    if (!map) return;
    map.setGuests(guests);
  }

  function renderPins() {
    pinEls = guests.map((g) => h('div.mz-pin', { style: { opacity: 0 } }, g.name, h('small', [costumeOf(g.costume)?.emoji, animalLabel(g.animal)].filter(Boolean).join(' '))));
    pinsEl.replaceChildren(...pinEls);
  }

  function renderCard() {
    const g = guests[focus];
    card.classList.toggle('off', !g);
    if (!g) return;
    const facts = secrets.filter((s) => s.aboutId === g.id);
    const shown = facts.slice(-MAX_FACTS).reverse();
    const zone = village && zoneByName(g.area);
    card.replaceChildren(
      h('span.mz-kind', zone ? `${zone.emoji} ${zone.name}` : [g.code, g.area].filter(Boolean).join(' · ') || city.name),
      h('h2', `${g.name}, ${village ? who(g) : `the ${animalLabel(g.animal).toLowerCase()}`}`),
      village
        ? h('p.mz-sub', facts.length === 0 ? 'No answers yet' : plural(facts.length, 'answer', 'answers'))
        : h('p.mz-sub', facts.length === 0 ? 'Hasn’t said anything fun yet' : facts.length === 1 ? 'Something fun about them' : `${facts.length} fun things about them`),
      ...(shown.length
        ? shown.map((f) => h('p.mz-fact', promptOf(f.prompt) ? h('small.mz-q', promptOf(f.prompt).q.replace(/:$/, '')) : null, h('q', f.text), f.by === 'friend' && !village ? h('small', 'Overheard by a friend') : null))
        : [h('p.mz-fact.empty', h('q', village ? 'Nothing yet. Answer a question on your phone.' : 'Say something fun about you, from your phone.'))]),
    );
  }

  function step() {
    if (!visible || Date.now() - touched < (village ? 8000 : HOLD_MS) || !guests.length) return;
    // The village stays on the wide view: zoom in only to greet someone new,
    // then pull back out.
    if (village) { if (focus >= 0) setFocus(-1); return; }
    // stay on a person long enough to read what's on their card
    const g = guests[focus];
    const dwell = g && secrets.some((x) => x.aboutId === g.id) ? READ_MS : 0;
    if (Date.now() - focusedAt < dwell) return;
    // the odd wide shot, so the room sees the whole city
    const seq = [];
    guests.forEach((_, i) => { if (i % WIDE_EVERY === 0) seq.push(-1); seq.push(i); });
    tourAt = (tourAt + 1) % seq.length;
    setFocus(seq[tourAt]);
  }

  return {
    hasData: ({ guests: list }) => list.some(onMap),

    update({ guests: list, secrets: s }) {
      const prevId = guests[focus]?.id;
      guests = list
        .filter(onMap)
        .map((g) => {
          const [x, y] = project(g.lat, g.lng);
          return { ...g, ...g.avatar, x, y, c1: PALETTE[g.avatar.color][0], code: g.outcode, key: `${g.id}:${g.avatar.animal}:${g.avatar.color}:${g.avatar.costume || ''}` };
        });
      spread(guests);
      secrets = s;
      guestStat.textContent = guests.length;
      factStat.textContent = secrets.length;
      renderPins();
      syncMarkers();
      focus = prevId == null ? -1 : focusById(prevId);
      renderCard();
    },

    setTitle(t) { titleEl.textContent = t; },

    /** A new guest landed (or said something fun): fly to them. */
    highlight(guestId) {
      const i = focusById(guestId);
      if (i < 0) return;
      touched = Date.now();
      setFocus(i);
    },

    /** Build the 3D scene early (compiles shaders), then sleep until shown. */
    prepare() {
      boot();
      setTimeout(() => { if (!visible) map?.pause(); }, 3000);
    },

    setScale(p) { map?.setPixelRatio(p); },

    show() {
      visible = true;
      boot();
      map?.resume();
      if (!lastKind || Date.now() - weatherAt > WEATHER_MS) nextWeather();
      clearInterval(weatherTimer);
      weatherTimer = setInterval(nextWeather, village ? 12000 : WEATHER_MS);
      clearInterval(tour);
      tour = setInterval(step, village ? 2000 : TOUR_MS);
    },

    hide() {
      visible = false;
      clearInterval(weatherTimer);
      clearInterval(tour);
      map?.pause();
    },
  };
}
