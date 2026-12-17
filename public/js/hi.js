// Phone: join (name, neighbourhood, spirit animal) → say fun things about yourself
// and send wishes, as often as you like. The phone remembers who it is with a
// token from the server.

import { h, $, debounce } from './dom.js';
import { api, ROOT } from './api.js';
import { ANIMALS, PALETTE, COLORS, animalLabel } from './animals.js';
import { sticker } from './sticker.js';
import { isLondon } from './city.js';
import { isVillage, ZONES, COSTUMES, costumeOf, costumePhrase, PROMPTS, promptOf, findZone } from './village.js';

// One phone can be at several parties on the same site: a token per party.
const KEY = ROOT ? `whoswho.token:${ROOT}` : 'whoswho.token';
// Phones that joined before this party had its own address (or under its old
// name) keep their token.
const LEGACY = { '/until-iam-back-party': ['whoswho.token', 'whoswho.token:/abus-until-iam-back-party'] };
const legacyToken = () => (LEGACY[ROOT] || []).map((k) => localStorage.getItem(k)).find(Boolean) || null;
const main = $('#hi-main');

const store = {
  get: () => {
    try { return localStorage.getItem(KEY) || legacyToken(); } catch { return null; }
  },
  set: (t) => { try { localStorage.setItem(KEY, t); } catch { /* private mode: works until reload */ } },
  clear: () => { try { [KEY, ...(LEGACY[ROOT] || [])].forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ } },
};

let token = store.get();

// A request that never reached the server (not one it refused).
const lost = (ex) => (ex instanceof TypeError
  ? 'Lost the connection. If this keeps happening, scan the QR code on the big screen again.'
  : ex.message);
// The party's city decides what we ask for: a postcode in London (looked up
// offline), a neighbourhood anywhere else.
let city = null;
const cityReady = api('GET', '/api/settings').then((s) => { city = s.city; }).catch(() => {});
let me = null;
// Drop-screen draft survives switching tabs and coming back from "sent".
const draft = { mode: 'fun', text: '', wish: '', prompt: PROMPTS[0].id };
const xmas = () => isVillage(city);

const auth = () => ({ 'x-guest-token': token || '' });
// Canvases are precious on iOS: Safari caps the page's total canvas memory
// (a few hundred MB) and frees old ones lazily, and past the cap getContext()
// returns null. So draw each animal once, and only make a new canvas where one
// is actually added to the page, never in a re-render that runs on every tap.
const stickers = new Map();
const stickerSrc = (animal) => {
  if (!stickers.has(animal)) stickers.set(animal, sticker(animal, 192));
  return stickers.get(animal);
};
/** Paint `animal` into an existing canvas (or a new one). */
const stickerFor = (animal, into = document.createElement('canvas')) => {
  const c = stickerSrc(animal);
  if (into.width !== c.width) into.width = into.height = c.width;
  into.setAttribute('aria-hidden', 'true');
  const ctx = into.getContext('2d');
  if (ctx) { ctx.clearRect(0, 0, into.width, into.height); ctx.drawImage(c, 0, 0); }
  return into;
};

function screen(...children) {
  main.replaceChildren(h('div.scr', ...children));
  window.scrollTo({ top: 0 });
}

function bar() {
  return h('div.bar',
    h('span.mark', xmas() ? 'UCLIC Christmas Party' : 'Who’s here?'),
    me
      ? h('button.me', { type: 'button', title: 'Not you? Join as someone else', onclick: notMe },
        h('i', { style: { background: PALETTE[me.avatar.color][0] } }, stickerFor(me.avatar.animal)),
        costumeOf(me.avatar.costume) ? h('span.me-costume', costumeOf(me.avatar.costume).emoji) : null,
        me.name, xmas() && findZone(me.area) ? ` · ${findZone(me.area).emoji}` : me.outcode || me.area ? ` · ${me.outcode || me.area}` : '')
      : null,
  );
}

function notMe() {
  if (!window.confirm('Join as someone else on this phone?')) return;
  store.clear();
  token = null;
  me = null;
  showJoin();
}

// --------------------------------------------------------------------- join
function showJoin() {
  if (xmas()) return showJoinVillage();
  const pick = { animal: ANIMALS[Math.floor(Math.random() * ANIMALS.length)], color: COLORS[Math.floor(Math.random() * COLORS.length)] };
  const name = h('input.inp#nm', { type: 'text', autocomplete: 'nickname', maxlength: 40, placeholder: 'What do people call you?', required: true });
  const pc = h('input.inp#pc', { type: 'text', autocomplete: 'off', maxlength: 60, placeholder: 'E8, SW4, Peckham…' });
  const pcLabel = h('label', { for: 'pc' }, 'Postcode or neighbourhood');
  const lede = h('p.lede', 'Takes ten seconds. Your spirit animal pops up on the big map.');
  const london = () => !city || isLondon(city);
  const PC_HINT = () => (london()
    ? 'A postcode (just the first half is fine) or your neighbourhood. We pin the district, never your street.'
    : `Your neighbourhood, or a postcode. We pin the area, never your street.`);
  const pcHelp = h('p.help', PC_HINT());
  cityReady.then(() => {
    if (!city) return;
    lede.textContent = `Takes ten seconds. Your spirit animal pops up on the big map of ${city.name}.`;
    if (!london()) { pcLabel.textContent = 'Your neighbourhood'; pc.placeholder = 'Where in town do you live?'; }
    if (!pc.value) { pcHelp.textContent = PC_HINT(); pcHelp.className = 'help'; }
  });
  const err = h('p.err', { role: 'alert' });
  const go = h('button.go', { type: 'submit' }, 'Join the zoo');
  const grid = h('div.zoo', { role: 'radiogroup', 'aria-label': 'Spirit animal' });
  const swatches = h('div.sw', { role: 'radiogroup', 'aria-label': 'Token colour' });
  // Built once: a tap only moves the selection and repaints the one preview
  // canvas. Rebuilding the grid made ~67 new canvases per tap, and a minute of
  // browsing animals hit Safari's canvas cap and broke the page (see stickerFor).
  const previewArt = h('canvas');
  const artWrap = h('span.pick-art', previewArt);
  const previewName = h('b');
  const preview = h('div.pick-preview', artWrap, h('span', previewName, h('small', 'hops on the big map with your name')));
  const radio = (value, label, onPick, ...kids) => h('button', {
    type: 'button', role: 'radio', 'aria-label': label, dataset: { v: value },
    onclick: () => { onPick(value); renderPick(); },
  }, ...kids);
  grid.append(...ANIMALS.map((a) => radio(a, animalLabel(a), (v) => { pick.animal = v; }, stickerFor(a))));
  swatches.append(...COLORS.map((c) => {
    const b = radio(c, c, (v) => { pick.color = v; }, h('i'));
    b.style.setProperty('--c1', PALETTE[c][0]);
    b.style.setProperty('--c2', PALETTE[c][1]);
    return b;
  }));
  const mark = (group, value) => {
    for (const b of group.children) {
      const on = b.dataset.v === value;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    }
  };

  function renderPick() {
    stickerFor(pick.animal, previewArt);
    artWrap.style.background = PALETTE[pick.color][1];
    previewName.textContent = `The ${animalLabel(pick.animal).toLowerCase()}`;
    mark(grid, pick.animal);
    mark(swatches, pick.color);
  }

  const checkPc = debounce(async () => {
    const v = pc.value.trim();
    if (!v) { pcHelp.textContent = PC_HINT(); pcHelp.className = 'help'; return; }
    try {
      const r = await api('GET', `/api/place?q=${encodeURIComponent(v)}`);
      if (pc.value.trim() !== v) return; // they kept typing
      if (!r.known) { pcHelp.textContent = `We can’t find that in ${r.city}, but you can still join the cloud. Try a nearby neighbourhood?`; pcHelp.className = 'help warn'; }
      else { pcHelp.textContent = `${[r.outcode, r.area].filter(Boolean).join(' · ')}. Your animal lands here.`; pcHelp.className = 'help ok'; }
    } catch { /* offline for a moment: no hint */ }
  }, 500);
  pc.addEventListener('input', checkPc);

  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      err.textContent = '';
      if (!name.value.trim()) { err.textContent = 'Tell us your name first.'; name.focus(); return; }
      go.disabled = true;
      try {
        const r = await api('POST', '/api/guests', { name: name.value, postcode: pc.value, avatar: pick });
        token = r.token;
        me = r.guest;
        store.set(token);
        showDrop({ justJoined: true });
      } catch (ex) {
        err.textContent = lost(ex);
        go.disabled = false;
      }
    },
  },
  h('h1', 'Join the ', h('span', 'zoo')),
  lede,
  h('div.field', h('label', { for: 'nm' }, 'Your name'), name),
  h('div.field', pcLabel, pc, pcHelp),
  h('div.field', h('label', 'Your spirit animal'), preview, grid),
  h('div.field', h('label', 'Token colour'), swatches),
  err,
  go);

  renderPick();
  screen(bar(), form);
}

// "the penguin in a Santa hat"
function lookFor(g) {
  const c = costumePhrase(g.avatar.costume);
  return `the ${animalLabel(g.avatar.animal).toLowerCase()}${c ? ` in ${c}` : ''}`;
}

// The Christmas party: pick a spot in the village, an animal and a costume.
function showJoinVillage() {
  const pick = {
    animal: ANIMALS[Math.floor(Math.random() * 12)], // one of the dozen shown first
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    costume: COSTUMES[Math.floor(Math.random() * COSTUMES.length)].id,
    zone: null,
  };
  const name = h('input.inp#nm', { type: 'text', autocomplete: 'nickname', maxlength: 40, placeholder: 'So your colleagues know it’s you', required: true });
  const err = h('p.err', { role: 'alert' });
  const go = h('button.go.sticky', { type: 'submit' }, 'Join the village');
  // Joined already, on another phone or browser? Offer their own card back.
  const back = h('div.back');
  const findMe = debounce(async () => {
    const typed = name.value.trim().toLowerCase();
    back.replaceChildren();
    if (typed.length < 2) return;
    let guests = [];
    try { guests = await api('GET', '/api/guests'); } catch { return; }
    // A first name (or the start of one) finds "Sarah Jones" too.
    const norm = (x) => x.trim().toLowerCase().replace(/\s+/g, ' ');
    const mine = guests.filter((g) => {
      const n = norm(g.name);
      return n === typed || n.startsWith(typed) || n.split(' ').some((w) => w.startsWith(typed));
    }).slice(0, 6);
    if (!mine.length || name.value.trim().toLowerCase() !== typed) return;
    back.append(h('p.help', 'Already joined? Tap your card to carry on where you left off.'), ...mine.map((g) => h('button.go.back-me', {
      type: 'button',
      onclick: async () => {
        try {
          const r = await api('POST', `/api/guests/${g.id}/claim`, { name: g.name });
          token = r.token; me = r.guest; store.set(token);
          showDrop({});
        } catch (ex) { err.textContent = lost(ex); }
      },
    }, `That’s me: ${g.name}, the ${animalLabel(g.avatar?.animal || '').toLowerCase()}${g.area ? ` at ${g.area}` : ''}`)));
  }, 400);
  name.addEventListener('input', findMe);
  const zones = h('div.zones', { role: 'radiogroup', 'aria-label': 'Where in the village' });
  const grid = h('div.zoo.short', { role: 'radiogroup', 'aria-label': 'Your animal' });
  const more = h('button.more', { type: 'button', onclick: () => { grid.classList.remove('short'); more.remove(); } }, 'Show all 66 animals');
  const costumes = h('div.costumes', { role: 'radiogroup', 'aria-label': 'Christmas costume' });
  const swatches = h('div.sw', { role: 'radiogroup', 'aria-label': 'Colour' });
  const previewArt = h('canvas');
  const artWrap = h('span.pick-art', previewArt);
  const costumeBadge = h('span.pick-costume');
  const previewName = h('b');
  const preview = h('div.pick-preview', h('span.pick-wrap', artWrap, costumeBadge), h('span', previewName, h('small', 'walks around the big screen with your name')));
  const radio = (value, label, onPick, ...kids) => h('button', {
    type: 'button', role: 'radio', 'aria-label': label, dataset: { v: value },
    onclick: () => { onPick(value); renderPick(); },
  }, ...kids);
  zones.append(...ZONES.map((z) => radio(z.id, z.name, (v) => { pick.zone = v; }, h('span.z-emoji', z.emoji), h('span.z-text', h('b', z.name), h('small', z.blurb)))));
  costumes.append(...COSTUMES.map((c) => radio(c.id, c.label, (v) => { pick.costume = v; }, h('span.c-emoji', c.emoji), h('small', c.label))));
  grid.append(...ANIMALS.map((a) => radio(a, animalLabel(a), (v) => { pick.animal = v; }, stickerFor(a))));
  swatches.append(...COLORS.map((c) => {
    const b = radio(c, c, (v) => { pick.color = v; }, h('i'));
    b.style.setProperty('--c1', PALETTE[c][0]);
    b.style.setProperty('--c2', PALETTE[c][1]);
    return b;
  }));
  const mark = (group, value) => {
    for (const b of group.children) {
      const on = b.dataset.v === value;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    }
  };
  function renderPick() {
    stickerFor(pick.animal, previewArt);
    artWrap.style.background = PALETTE[pick.color][1];
    const c = costumeOf(pick.costume);
    costumeBadge.textContent = c ? c.emoji : '';
    previewName.textContent = `The ${animalLabel(pick.animal).toLowerCase()}${c ? ` in ${costumePhrase(c.id)}` : ''}`;
    mark(zones, pick.zone);
    mark(grid, pick.animal);
    mark(costumes, pick.costume);
    mark(swatches, pick.color);
  }

  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      err.textContent = '';
      if (!name.value.trim()) { err.textContent = 'Tell us your name first.'; name.focus(); return; }
      if (!pick.zone) { err.textContent = 'Pick your spot in the village.'; zones.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      go.disabled = true;
      try {
        const r = await api('POST', '/api/guests', { name: name.value, postcode: pick.zone, avatar: { animal: pick.animal, color: pick.color, costume: pick.costume } });
        token = r.token;
        me = r.guest;
        store.set(token);
        showDrop({ justJoined: true });
      } catch (ex) {
        err.textContent = lost(ex);
        go.disabled = false;
      }
    },
  },
  h('h1', 'Join the ', h('span', 'Winter Wonderland')),
  h('p.lede', 'It takes a minute. Then you’ll appear on the big screen, in costume.'),
  h('div.field', h('label', { for: 'nm' }, 'Your name'), name, h('p.help', 'It’s shown on the big screen. A nickname is fine.'), back),
  h('div.field', h('label', 'Where in the village are you?'), h('p.help', 'Pick the one that’s most like you. You’ll stand with everyone else who chose it.'), zones),
  h('div.field', h('label', 'Your costume'), costumes),
  h('div.field', h('label', 'Your animal'), preview, grid, more),
  h('div.field', h('label', 'Colour'), swatches),
  err,
  go);

  renderPick();
  screen(bar(), form);
}

// --------------------------------------------------------------------- drop
// Two things to send: something fun about you (on your card on the map, and
// a cloud in the Cloud), or a wish (a lantern with your name on it).
function showDrop({ justJoined = false } = {}) {
  const err = h('p.err', { role: 'alert' });
  const body = h('div.drop-body');
  const go = h('button.go', { type: 'submit' });

  const seg = h('div.seg', { role: 'tablist' });
  function renderSeg() {
    seg.replaceChildren(...(xmas() ? [['fun', 'Questions'], ['wish', 'A wish for 2027']] : [['fun', 'Something fun'], ['wish', 'A wish']]).map(([m, label]) =>
      h('button', {
        type: 'button', role: 'tab', class: draft.mode === m ? 'on' : '', 'aria-selected': String(draft.mode === m),
        onclick: () => { draft.mode = m; renderSeg(); renderBody(); },
      }, label)));
  }

  const canSend = () => (draft.mode === 'wish' ? draft.wish.trim().length >= 2 : draft.text.trim().length >= 3);
  const refresh = () => { go.disabled = !canSend(); };

  function renderBody() {
    if (xmas() && draft.mode === 'wish') {
      go.textContent = 'Send up a lantern';
      const ta = h('textarea.ta#wx', { maxlength: 140, placeholder: 'A team away day somewhere snowy', value: draft.wish, oninput: (e) => { draft.wish = e.target.value; refresh(); } });
      body.replaceChildren(
        h('label', { for: 'wx' }, 'What do you wish for in 2027?'), ta,
        h('p.help', 'It floats up as a lantern with your name on it. Someone might come and help. Send as many as you like.'),
      );
    } else if (xmas()) {
      go.textContent = 'Send';
      const p = promptOf(draft.prompt) || PROMPTS[0];
      const ta = h('textarea.ta#tx', { maxlength: 140, placeholder: p.eg, value: draft.text, oninput: (e) => { draft.text = e.target.value; refresh(); } });
      const chips = h('div.prompts', { role: 'radiogroup', 'aria-label': 'Pick a question' },
        ...PROMPTS.map((q) => h('button', {
          type: 'button', role: 'radio', class: q.id === p.id ? 'on' : '', 'aria-checked': String(q.id === p.id),
          onclick: () => { draft.prompt = q.id; renderBody(); },
        }, q.q.replace(/[:?]$/, ''))));
      const shuffle = h('button.shuffle', { type: 'button', onclick: () => {
        const others = PROMPTS.filter((q) => q.id !== p.id);
        draft.prompt = others[Math.floor(Math.random() * others.length)].id;
        renderBody();
      } }, 'Pick one for me');
      body.replaceChildren(
        h('p.help', 'Pick a question. Answer as many as you like. Your answers go on your card on the big screen, with your name.'),
        chips, shuffle,
        h('label.q-big', { for: 'tx' }, p.q), ta,
      );
    } else if (draft.mode === 'wish') {
      go.textContent = 'Send up a lantern';
      const ta = h('textarea.ta#wx', { maxlength: 140, placeholder: '…a tennis partner who won’t go easy', value: draft.wish, oninput: (e) => { draft.wish = e.target.value; refresh(); } });
      body.replaceChildren(
        h('label', { for: 'wx' }, 'What do you need in life right now?'), ta,
        h('p.help', 'It rises as a lantern with your name on it, so people can help. Send as many as you like: every wish is its own lantern.'),
      );
    } else {
      go.textContent = 'Send it';
      const ta = h('textarea.ta#tx', { maxlength: 140, placeholder: '…once won a pie-eating contest in Margate', value: draft.text, oninput: (e) => { draft.text = e.target.value; refresh(); } });
      body.replaceChildren(
        h('label', { for: 'tx' }, 'Say something fun about you'), ta,
        h('p.help', 'It shows on your card on the big map, and floats into the Cloud. Send as many as you like.'),
      );
    }
    refresh();
  }

  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      if (!canSend()) return;
      err.textContent = '';
      go.disabled = true;
      try {
        if (draft.mode === 'wish') {
          const r = await api('POST', '/api/wishes', { text: draft.wish }, auth());
          me = r.me;
          draft.wish = '';
          showSent({ mode: 'wish', text: r.wish.text });
        } else {
          const s = await api('POST', '/api/secrets', { text: draft.text, about: 'me', prompt: xmas() ? draft.prompt : undefined }, auth());
          draft.text = '';
          showSent({ mode: 'fun', text: s.text });
        }
      } catch (ex) {
        if (ex.status === 401) return lostToken();
        err.textContent = lost(ex);
        refresh();
      }
    },
  },
  justJoined ? h('div.tick', { role: 'status' }, xmas() && findZone(me.area) ? `You’re in. Look for ${lookFor(me)} at ${findZone(me.area).emoji} ${me.area} on the big screen.` : me.lat != null ? `You’re on the map over ${me.outcode}. Look at the screen!` : 'You’re in! Look at the screen.') : null,
  seg, body, err, go);

  renderSeg();
  renderBody();
  screen(bar(), form);
}

function showSent({ mode, text }) {
  const wish = mode === 'wish';
  screen(
    bar(),
    h('div.sent',
      h('div.float', text),
      h('h2', wish ? 'Your lantern is rising.' : 'It’s on the big screen.'),
      h('p', wish
        ? (xmas() ? 'Watch for it on the lantern screen.' : 'Watch the screen. If someone can help, they’ll come and find you.')
        : (xmas() ? 'It’s on your card in the village, and in the Cloud.' : 'Look for your card on the map, and for a new cloud in the sky.')),
    ),
    // One way back: the drop screen has the fun / wish switch.
    h('button.go', { type: 'button', onclick: () => {
      draft.mode = mode;
      // straight on to a question they haven't answered yet
      if (xmas() && !wish) { const i = PROMPTS.findIndex((q) => q.id === draft.prompt); draft.prompt = PROMPTS[(i + 1) % PROMPTS.length].id; }
      showDrop();
    } }, xmas() && !wish ? 'Answer another' : 'Drop another'),
  );
}

// The server was reset (or this guest deleted): start over.
function lostToken() {
  store.clear();
  token = null;
  me = null;
  showJoin();
}

// --------------------------------------------------------------------- boot
api('GET', '/api/settings')
  .then((s) => { if (s.title) document.title = `${isVillage(s.city) ? 'Join the Winter Wonderland' : 'Join the zoo'} · ${s.title}`; })
  .catch(() => {});

// A phone that already joined goes straight to dropping secrets. If the
// server is briefly unreachable, retry rather than joining a second time.
async function boot() {
  await cityReady;
  document.body.classList.toggle('xmas', xmas());
  if (!token) return showJoin();
  api('GET', '/api/me', undefined, auth())
    .then((g) => { me = g; showDrop(); })
    .catch((e) => {
      if (e.status === 401) return lostToken();
      screen(bar(), h('p.lede', 'Can’t reach the party server. Trying again…'));
      setTimeout(boot, 2500);
    });
}
boot();
