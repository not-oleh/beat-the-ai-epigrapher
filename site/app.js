import * as S from './score.js';
import * as store from './store.js';

// Day 1 of the calendar: the launch date. Changing it renumbers every puzzle.
const START = '2026-12-22';

const LANDMARKS = [[-146, 'Rome destroys Carthage and Corinth (146 BC)'], [-44, 'Julius Caesar is assassinated (44 BC)'],
  [-27, 'Augustus becomes the first emperor (27 BC)'], [14, 'Augustus dies (AD 14)'], [43, 'The invasion of Britain (AD 43)'],
  [79, 'Vesuvius buries Pompeii (AD 79)'], [117, 'The empire at its largest, under Trajan (AD 117)'],
  [122, "Work starts on Hadrian's Wall (AD 122)"], [165, 'The Antonine Plague arrives (AD 165)'],
  [212, 'Citizenship for nearly all free people (AD 212)'], [235, 'Fifty years of civil war begin (AD 235)'],
  [284, 'Diocletian takes over and reorganises (AD 284)'], [313, 'Christianity is legalised (AD 313)'],
  [410, 'The Goths sack Rome (AD 410)'], [476, 'The last western emperor is deposed (AD 476)']];
const landmark = y => 'Last big event: ' + LANDMARKS.findLast(([a]) => a <= y)[1];

const NOTES = [
  ['D M', 'Dis Manibus', 'To the spirits of the departed. Opens a gravestone. Common from the late first century on; written out in full, often earlier.'],
  ['VIXIT ANNIS', '', 'Lived … years. The age follows in Roman numerals.'],
  ['BENE MERENTI', '', 'To one who well deserved it. Said of the dead by family and friends.'],
  ['H S E', 'hic situs est', 'Lies here. Often an early stone, or one from Spain or Africa.'],
  ['S T T L', 'sit tibi terra levis', 'May the earth rest lightly on you. A favourite in Spain.'],
  ['V S L M', 'votum solvit libens merito', 'Fulfilled the vow willingly and deservedly. A promise to a god, kept.'],
  ['I O M', 'Iovi Optimo Maximo', 'To Jupiter, Best and Greatest. A soldiers\' favourite along the frontiers.'],
  ['IN H D D', 'in honorem domus divinae', 'In honour of the imperial family. Mostly the Rhine provinces, about AD 150 to 250.'],
  ['DEPOSITVS', '', 'Laid to rest. Christian, mostly from the fourth century on.'],
  ['AVG LIB', 'Augusti libertus', 'Freed slave of the emperor. Often in Rome.'],
  ['CLAVDIVS, VLPIVS, AELIVS, AVRELIVS', '', 'Emperors\' family names, taken by people they freed or made citizens. Claudius from AD 41, Ulpius from 98, Aelius from 117, Aurelius from 161 and everywhere after 212.'],
  ['F C', 'faciendum curavit', 'Had this made.'],
  ['LEG, COH, ALA', '', 'Legion, cohort, cavalry regiment. Think of where the army was stationed.'],
];

const h = (tag, props = {}, ...kids) => {
  const svg = ['svg', 'path', 'circle', 'text', 'g', 'title'].includes(tag);
  const e = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...kids.flat(9).filter(k => k != null && k !== false));
  return e;
};
const $ = s => document.querySelector(s);

const game = $('#game');
let data, map, p, day, number, preview, st;
let finishedAt = 0;
const answer = () => S.answerOf(p);

const fresh = () => ({ round: 1, slots: Array(p.blank.length).fill(null), region: null, year: 200, hint: null });

const local = /^(localhost|127\.|\[::1\])/.test(location.host);
const today = () => Math.max(0, S.dayIndex(START, new Date()));
const stale = () => !preview && today() > day;

function persist() {
  // A tab left open since yesterday must not overwrite a newer game.
  if (preview || store.load().play?.day > day) return;
  store.save({ play: { day, hd: p.hd, st } });
}

/* ---------- pieces ---------- */

// Splits the gapped word into the letters before and after the gap.
function gapWord() {
  const w = p.lines[p.blank.line], s = w.lastIndexOf(' ', p.blank.start) + 1, after = p.blank.start + p.blank.length;
  return [w.slice(s, p.blank.start), w.slice(after, (w + ' ').indexOf(' ', after))];
}

function stone() {
  const reveal = st.round === 4, ans = answer();
  const longest = Math.max(...p.lines.map(l => l.length));
  const slot = i => h('span', { class: `slot ${!reveal ? '' : p.bank[st.slots[i]] === ans[i] ? 'shown right' : 'shown missed'}` }, reveal ? ans[i] : p.bank[st.slots[i]] ?? '');
  const lines = p.lines.map((line, li) => {
    let col = 0;
    return h('p', { class: 'line' }, line.split(' ').map((word, wi) => {
      const at = col; col += word.length + 1;
      const b = p.blank, inside = li === b.line && b.start >= at && b.start < at + word.length;
      const body = !inside ? word : [word.slice(0, b.start - at), h('span', { class: 'slots' }, Array.from(ans, (_, i) => slot(i))), word.slice(b.start - at + b.length)];
      // Read aloud, the pieces would run together as one word with nothing missing.
      const [before, after] = inside ? gapWord() : [];
      const spoken = !inside ? null : reveal ? before + ans + after
        : [before, h('span', { lang: 'en' }, ` (gap of ${ans.length} letters) `), after];
      return [wi ? ' ' : null, inside ? [h('span', { class: 'sr' }, spoken), h('span', { class: 'word', 'aria-hidden': 'true' }, body)] : h('span', { class: 'word' }, body)];
    }));
  });
  const what = [p.kind, [p.material, p.object].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return h('section', { class: 'stone-wrap', 'aria-label': 'The inscription' },
    h('div', { class: 'stone', lang: 'la', style: `--n:${longest}` }, lines),
    h('p', { class: 'caption' }, `${what}. No letter shown is an editor's restoration.`));
}

const notes = () => h('details', { class: 'notes', ontoggle: e => { st.notes = e.target.open; }, open: !!st.notes },
  h('summary', {}, 'Field notes: common phrases'),
  h('dl', {}, NOTES.map(([a, full, en]) => h('div', {}, h('dt', { lang: 'la' }, a), h('dd', {}, full && h('i', { lang: 'la' }, full + '. '), en)))));

function hintButton() {
  if (st.hint) return h('p', { class: 'hint-used' }, st.hint.text);
  const does = ['', 'fills in one letter', 'rules out two regions', 'narrows it to 200 years'][st.round];
  return h('button', { class: 'quiet', type: 'button', onclick: useHint }, `Use your one hint: ${does} (−${S.HINT_COST})`);
}

function panel(title, lede, ...body) {
  return h('section', { class: 'panel' },
    h('p', { class: 'step' }, `Round ${st.round} of 3`),
    h('h2', { tabindex: -1 }, title), h('p', { class: 'lede' }, lede), body, hintButton());
}

function roundLetters() {
  const full = st.slots.every(s => s != null);
  const [before, after] = gapWord();
  const slot = (tile, i) => {
    const ch = tile == null ? '' : p.bank[tile];
    return h('button', { class: 'slot', type: 'button', 'data-slot': i, onclick: () => clearSlot(i), disabled: st.hint?.slot === i,
      'aria-label': `Gap ${i + 1} of ${st.slots.length}: ${ch ? ch + ', tap to remove' : 'empty'}` }, ch);
  };
  return panel('Fill the gap', `${['', 'One letter is', 'Two letters are', 'Three letters are', 'Four letters are'][st.slots.length]} missing from one word. Look for it elsewhere on the stone, for a word that resembles English, or in the field notes.`,
    h('p', { class: 'gapword' }, before, h('span', { class: 'slots' }, st.slots.map(slot)), after),
    h('div', { class: 'bank', role: 'group', 'aria-label': 'Letter tiles' }, p.bank.map((c, i) =>
      h('button', { class: 'tile', type: 'button', disabled: st.slots.includes(i), 'data-tile': i, onclick: () => place(i) }, c))),
    h('p', { class: 'small' }, 'Carvers used V for both U and V.'),
    h('button', { class: 'main', type: 'button', disabled: !full, onclick: () => advance(2) }, 'Lock in letters'));
}

function mapSvg({ pick, truth, ai, onpick, out = [] }) {
  const cls = k => ['region', k === pick && 'pick', k === truth && 'truth', out.includes(k) && 'out'].filter(Boolean).join(' ');
  // Nudge Aeneas's pin aside when it names the right province, so both show.
  const pin = (prov, c, label) => map.points[prov] && h('g', { class: `pin ${c}` },
    h('title', {}, label), h('circle', { cx: map.points[prov][0] + (c === 'ai' && prov === p.province ? 20 : 0), cy: map.points[prov][1], r: 11 }));
  return h('svg', { class: 'map', viewBox: `0 0 ${map.width} ${map.height}`, 'aria-hidden': 'true' },
    h('path', { class: 'land', d: map.land }),
    Object.entries(map.regions).map(([k, d]) => h('path', { d, class: cls(k), onclick: onpick && !out.includes(k) ? () => onpick(k) : null })),
    !truth && Object.entries(map.labels).map(([k, [x, y]]) => {
      const words = data.regions[k].split(' & ');
      return [h('text', { x, y, class: 'maplabel' }, words[0] + ' &'), h('text', { x, y: y + 27, class: 'maplabel' }, words[1])];
    }),
    ai && pin(ai, 'ai', "Aeneas's best province"), truth && pin(p.province, 'real', 'Where it was found'));
}

function roundPlace() {
  const out = st.hint?.regions ?? [];
  const pick = k => { st.region = k; persist(); render(`[data-region=${k}]`); };
  return panel('Where was it set up?', 'Names, gods and army units are your clues. Tap the map or a button.',
    mapSvg({ pick: st.region, onpick: pick, out }),
    h('div', { class: 'choices', role: 'group', 'aria-label': 'Regions' }, Object.entries(data.regions).map(([k, n]) =>
      h('button', { type: 'button', class: 'choice', 'data-region': k, 'aria-pressed': String(k === st.region), disabled: out.includes(k), onclick: () => pick(k) }, n))),
    h('button', { class: 'main', type: 'button', disabled: !st.region, onclick: () => advance(3) }, 'Lock in place'));
}

function roundDate() {
  const [lo, hi] = st.hint?.years ?? [S.YEAR_MIN, S.YEAR_MAX];
  st.year = Math.min(hi, Math.max(lo, st.year));
  const out = h('output', { class: 'year', for: 'year' }, S.fmtYear(st.year));
  const ctx = h('p', { class: 'landmark' }, landmark(st.year));
  const go = h('button', { class: 'main', type: 'button', onclick: () => advance(4) }, `Lock in ${S.fmtYear(st.year)}`);
  const set = y => {
    st.year = Math.min(hi, Math.max(lo, y));
    slider.value = S.toCount(st.year); out.textContent = S.fmtYear(st.year); ctx.textContent = landmark(st.year);
    slider.setAttribute('aria-valuetext', S.fmtYear(st.year)); go.textContent = `Lock in ${S.fmtYear(st.year)}`; persist();
  };
  const step = n => set(S.fromCount(S.toCount(st.year) + n));
  const slider = h('input', { type: 'range', id: 'year', min: S.toCount(lo), max: S.toCount(hi), step: 1, value: S.toCount(st.year), 'aria-label': 'Year', 'aria-valuetext': S.fmtYear(st.year), oninput: e => set(S.fromCount(+e.target.value)) });
  return panel('When was it carved?', 'Most stones can only be dated to a range. Land inside it for full marks; each year outside costs a point.',
    out, ctx,
    h('div', { class: 'slide' }, h('button', { type: 'button', class: 'nudge', 'aria-label': '1 year earlier', onclick: () => step(-1) }, '−'), slider,
      h('button', { type: 'button', class: 'nudge', 'aria-label': '1 year later', onclick: () => step(1) }, '+')),
    h('p', { class: 'ends' }, h('span', {}, S.fmtYear(lo)), h('span', {}, S.fmtYear(hi))), go);
}

function timeline() {
  const x = y => 100 * (Math.min(S.YEAR_MAX, Math.max(S.YEAR_MIN, y)) - S.YEAR_MIN) / (S.YEAR_MAX - S.YEAR_MIN);
  const [a, b] = p.date;
  const mark = (y, c, name) => h('span', { class: `mark ${c}${x(y) > 70 ? ' left' : ''}`, style: `left:${x(y)}%` }, h('b', {}, `${name} ${S.fmtYear(y)}`));
  // One value per decade from 100 BC to AD 500, drawn at the middle of its decade.
  const top = curve().map((v, i) => `L${i * 10 + 5} ${100 - v}`).join('');
  return h('div', { class: 'timeline' },
    h('div', { class: 'guess' },
      h('svg', { class: 'curve', viewBox: '0 0 600 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
        h('path', { class: 'fill', d: `M5 100${top}L595 100Z` }), h('path', { class: 'edge', d: top.replace('L', 'M') })),
      mark(p.aeneas.year, 'ai', 'Aeneas')),
    h('div', { class: 'track' }, h('span', { class: 'range', style: `left:${x(a)}%;width:max(4px,${x(b) - x(a)}%)` })),
    mark(st.year, 'you', 'You'),
    h('p', { class: 'axis' }, h('span', {}, S.fmtYear(S.YEAR_MIN)), h('span', {}, S.fmtYear(S.YEAR_MAX))));
}
const curve = () => p.aeneas.curve.split(' ').map(Number);
const likeliest = () => S.YEAR_MIN + 10 * curve().indexOf(100) + 5;

function found() {
  const [old, now] = p.findspot, name = old ?? now;
  const modern = old && now && now !== old ? ` (modern ${now.replace(/^near (.*)/, '$1 area')})` : '';
  return `Found ${name.startsWith('near ') ? '' : 'at '}${name}${modern}, province of ${p.province === 'Roma' ? 'Rome' : p.province}`;
}

const about = () => h('section', { class: 'about' },
  h('h2', {}, p.title), h('p', { class: 'gloss' }, p.gloss),
  h('h3', {}, 'How you could tell'), h('p', {}, p.clue),
  !p.glossReviewed && h('p', { class: 'flag' }, 'The translation and this note are drafts, not yet checked by a Latin reader.'),
  h('p', {}, found() + '. ', h('a', { href: `https://edh.ub.uni-heidelberg.de/edh/inschrift/${p.hd}` }, `Full record ${p.hd}`), ', with a photo where the database has one.'));

function scores() {
  const guess = { letters: st.slots.map(i => p.bank[i]).join(''), region: st.region, year: st.year };
  return { guess, you: S.scoreAll(p, guess, !!st.hint), ai: S.scoreAll(p, p.aeneas) };
}

function standing() {
  const { streak, record: r } = store.load(), n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  return h('div', { class: 'next' },
    r && h('p', {}, `You against Aeneas: ${n(r.wins, 'win', 'wins')}, ${n(r.draws, 'draw', 'draws')}, ${n(r.losses, 'loss', 'losses')}.`),
    h('p', {}, `Streak: ${S.liveStreak(streak, day)}. Best: ${streak?.best ?? 0}.${stale() ? '' : ' The next inscription arrives at midnight.'}`),
    stale() && h('button', { class: 'main', type: 'button', onclick: newDay }, "Play today's inscription"));
}

// Past days only, so nobody meets tomorrow's stone by accident.
function archive() {
  const past = Array.from({ length: Math.min(today(), data.puzzles.length) }, (_, i) => i + 1).filter(n => !preview || n !== number);
  return past.length > 0 && h('nav', { class: 'archive', 'aria-label': 'Earlier inscriptions' },
    h('p', {}, 'Play an earlier inscription, for practice:'),
    h('p', { class: 'days' }, past.reverse().map(n => h('a', { href: `?puzzle=${n}`, 'aria-label': `Inscription ${n}` }, n))));
}

function result() {
  const { guess, you, ai } = scores();
  const a = p.aeneas, ans = answer(), word = l => gapWord().join(l);
  const off = x => x.off ? `, ${x.off} ${x.off === 1 ? 'year' : 'years'} out` : ', in range';
  const url = /^https?:$/.test(location.protocol) && !local ? location.origin + location.pathname : '';
  const text = S.shareText(number, you, ai, !!st.hint, url);
  const row = (name, truth, mine, theirs, k) => h('tr', {}, h('th', { scope: 'row' }, name, h('span', { class: 'truth-cell' }, truth)),
    h('td', {}, h('b', {}, you[k].points), h('span', {}, mine)), h('td', {}, h('b', {}, ai[k].points), h('span', {}, theirs)));
  const status = h('p', { class: 'small', role: 'status' });
  return h('section', { class: 'panel result' },
    h('h2', { tabindex: -1 }, you.total > ai.total ? `You beat Aeneas, ${you.total} to ${ai.total}` : you.total < ai.total ? `Aeneas wins, ${ai.total} to ${you.total}` : you.total === 300 ? 'Perfect 300: you matched the machine' : `A draw at ${you.total}`),
    h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Answer'), h('th', { scope: 'col', class: 'you' }, 'You'), h('th', { scope: 'col', class: 'ai' }, 'Aeneas'))),
      h('tbody', {},
        row('Letters', word(ans), word(guess.letters), word(a.letters), 'letters'),
        row('Place', data.regions[p.region], data.regions[st.region], `${data.regions[a.region]}, ${Math.round(a.regionProb * 100)}% sure`, 'region'),
        row('Date', S.fmtRange(p.date), S.fmtYear(st.year) + off(you.date), S.fmtYear(a.year) + off(ai.date), 'date'),
        st.hint && h('tr', {}, h('th', { scope: 'row' }, 'Hint'), h('td', {}, h('b', {}, `−${S.HINT_COST}`)), h('td', {}, 'none given')))),
    h('div', { class: 'share' }, h('pre', { 'aria-label': 'Shareable score' }, text), h('button', { class: 'main', type: 'button', onclick: () => share(text, status) }, 'Share score'), status),
    timeline(), h('p', { class: 'small' }, `The green band is the scholars' range, ${S.fmtRange(p.date)}. The blue curve is how likely Aeneas found each decade, highest around ${S.fmtYear(likeliest())}. Its scored answer is the average, ${S.fmtYear(p.aeneas.year)}.`),
    mapSvg({ pick: st.region, truth: p.region, ai: a.province }),
    h('p', { class: 'small key' }, [
      st.region !== p.region && ['swatch pick', 'your region'],
      ['swatch truth', st.region === p.region ? 'correct region (yours)' : 'correct region'],
      ['dot real', 'findspot province'], ['dot ai', "Aeneas's best province"],
    ].filter(Boolean).map(([c, name]) => h('span', {}, h('i', { class: c }), name))),
    preview ? h('p', { class: 'next' }, "Practice games don't count towards your streak or record. ", h('a', { href: './' }, "Back to today's inscription"), '.') : standing(),
    archive(),
    !store.persistent && h('p', { class: 'small' }, "Your browser is blocking storage, so your streak and record won't be remembered."));
}

/* ---------- actions ---------- */

function place(tile) {
  const i = st.slots.indexOf(null);
  if (st.round !== 1 || i < 0 || st.slots.includes(tile)) return;
  st.slots[i] = tile; persist();
  render(st.slots.includes(null) ? '.tile:not(:disabled)' : '.main');
}
function clearSlot(i) {
  if (st.round !== 1 || st.slots[i] == null || st.hint?.slot === i) return;
  st.slots[i] = null; persist(); render(`[data-slot="${i}"]`);
}
function useHint() {
  if (st.hint) return;
  if (st.round === 1) {
    const ans = answer();
    let i = [...ans].findIndex((c, k) => st.slots[k] == null || p.bank[st.slots[k]] !== c);
    if (i < 0) i = 0;
    // Take a matching tile that isn't already doing a correct job elsewhere.
    const tile = p.bank.findIndex((c, t) => c === ans[i] && !st.slots.some((s, k) => s === t && k !== i && p.bank[s] === ans[k]));
    st.slots = st.slots.map(s => s === tile ? null : s); st.slots[i] = tile;
    st.hint = { slot: i, text: `Hint used: gap ${i + 1} is ${ans[i]}.` };
  } else if (st.round === 2) {
    st.hint = { regions: p.hint.regions, text: `Hint used: not ${p.hint.regions.map(r => data.regions[r]).join(' or ')}.` };
    if (st.hint.regions.includes(st.region)) st.region = null;
  } else {
    st.hint = { years: p.hint.years, text: `Hint used: somewhere between ${p.hint.years.map(S.fmtYear).join(' and ')}.` };
  }
  persist(); render('.hint-used');
}
function advance(round) {
  st.round = round;
  if (round === 4) finishedAt = Date.now();
  if (round === 4 && !preview) {
    const { you, ai } = scores(), { streak, record } = store.load();
    store.save({ streak: S.nextStreak(streak, day), record: S.nextRecord(record, day, you.total, ai.total) });
  }
  persist(); render('h2'); scrollTo({ top: 0 });
}
async function share(text, status) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); status.textContent = 'Copied. Paste it anywhere.'; }
  catch { status.textContent = "Couldn't copy automatically. Select the text above and copy it."; }
}
addEventListener('keydown', e => {
  if (st?.round !== 1 || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Backspace') {
    const i = st.slots.findLastIndex((s, k) => s != null && st.hint?.slot !== k);
    if (i >= 0) { e.preventDefault(); clearSlot(i); }
  } else if (/^[a-z]$/i.test(e.key)) {
    const t = p.bank.findIndex((c, i) => c === S.letter(e.key) && !st.slots.includes(i));
    if (t >= 0) place(t);
  }
});

function render(focus) {
  $('#meta').textContent = preview ? `Practice  ·  No. ${number}` : `No. ${number}${number > data.puzzles.length ? ` (encore of No. ${(number - 1) % data.puzzles.length + 1})` : ''}  ·  Streak ${S.liveStreak(store.load().streak, day)}`;
  const intro = st.round === 1 && !store.load().streak && h('p', { class: 'intro' }, 'One real Roman inscription a day. Fill the gap, place it, date it, then see whether you beat Aeneas, Google DeepMind\'s model for reading Latin inscriptions. You need no Latin.');
  game.replaceChildren(...[intro, stone(), [, roundLetters, roundPlace, roundDate, result][st.round](), st.round < 4 ? notes() : about()].filter(Boolean));
  if (focus) {
    const el = game.querySelector(focus);
    if (el && !el.matches('button,input,[tabindex]')) el.tabIndex = -1;
    el?.focus({ preventScroll: true });
  }
}

async function start(focus) {
  if (!data) try {
    [data, map] = await Promise.all(['puzzles.json', 'map.json'].map(async f => {
      const r = await fetch(f); if (!r.ok) throw new Error(f); return r.json();
    }));
  } catch {
    game.replaceChildren(h('p', {}, "Today's inscription didn't load. Check your connection and reload the page."));
    return;
  }
  const n = +new URLSearchParams(location.search).get('puzzle');
  day = today();
  // On a local copy every puzzle can be previewed, for proofreading.
  preview = Number.isInteger(n) && n >= 1 && n <= (local ? data.puzzles.length : Math.min(day, data.puzzles.length));
  number = preview ? n : day + 1;
  p = data.puzzles[(number - 1) % data.puzzles.length];
  const saved = store.load().play;
  st = !preview && saved?.day === day && saved.hd === p.hd ? saved.st : fresh();
  render(focus);
}
function newDay() {
  finishedAt = 0;
  start('h2'); scrollTo({ top: 0 });
}
// Coming back on a later day brings the new inscription, unless a game is under way
// or the result is fresh: someone may just have switched apps to paste their score.
function refresh() {
  if (!st || document.hidden || !stale()) return;
  const untouched = st.round === 1 && !st.hint && st.slots.every(s => s == null);
  if (untouched || (st.round === 4 && Date.now() - finishedAt > 3600000)) newDay();
  else if (st.round === 4 && !$('.next .main')) render();
}
addEventListener('visibilitychange', refresh);
addEventListener('focus', refresh);
start();
