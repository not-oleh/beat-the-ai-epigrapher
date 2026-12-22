// Checks every shipped puzzle against the EDH record and raw model output it came from.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { answerOf, scoreAll, toCount, YEAR_MIN, YEAR_MAX } from '../site/score.js';

const read = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url)));
const { puzzles, regions } = read('site/puzzles.json'), map = read('site/map.json');
const review = fs.readFileSync(new URL('../docs/GLOSS_REVIEW.md', import.meta.url), 'utf8').split(/^## /m);
const letters = s => s.toUpperCase().replace(/[^A-Z]/g, '').replaceAll('U', 'V').replaceAll('J', 'I');

test('30 distinct puzzles, 6 per region, never the same region two days running', () => {
  assert.equal(new Set(puzzles.map(p => p.hd)).size, 30);
  for (const r of Object.keys(regions)) assert.equal(puzzles.filter(p => p.region === r).length, 6, r);
  puzzles.forEach((p, i) => assert.notEqual(p.region, puzzles[(i + 1) % 30].region, p.hd));
});
test('days when Aeneas is perfect, and so unbeatable, never fall back to back', () => {
  const perfect = puzzles.map(p => scoreAll(p, p.aeneas).total === 300);
  perfect.forEach((x, i) => assert.ok(!(x && perfect[(i + 1) % 30]), `days ${i + 1} and ${i + 2}`));
});
for (const p of puzzles) test(`${p.hd} ${p.title}`, () => {
  const e = read(`data/edh_cache/${p.hd}.json`).find(x => x.id === p.hd), raw = read(`data/aeneas_raw/${p.hd}.json`);
  assert.equal(p.tm % 10, 3, 'held-out split');
  assert.ok(e.trismegistos_uri.endsWith('/' + p.tm));
  // Drop expansions; what is left must be the carved letters, with no restorations.
  const t = e.transcription.replace(/\([^)]*\)/g, '');
  assert.doesNotMatch(t, /[\[\]<>{}?+]/); assert.equal(letters(t), letters(p.lines.join('')));
  assert.deepEqual(p.date, [+e.not_before, +e.not_after].sort((a, b) => a - b));
  assert.ok(p.date[0] >= YEAR_MIN && p.date[1] <= YEAR_MAX);
  // The model saw this text with exactly this gap.
  const q = raw.model_input, before = letters(p.lines.slice(0, p.blank.line).join('') + p.lines[p.blank.line].slice(0, p.blank.start));
  assert.equal(letters(q.slice(0, q.indexOf('?'))), before); assert.equal(q.split('?').length - 1, p.blank.length);
  assert.equal(p.aeneas.letters, letters(raw.restore.top_prediction.slice(q.indexOf('?'), q.lastIndexOf('?') + 1)));
  const mean = raw.attribute.year_scores.reduce((s, x, i) => s + x * (-795 + 10 * i), 0);
  assert.ok(Math.abs(mean - p.aeneas.year) <= .51);
  assert.equal(raw.attribute.year_scores.length, 160);
  // Playable: the bank spells the answer, hints are true and leave a choice.
  const ans = [...answerOf(p)]; assert.equal(p.bank.length, 8); assert.equal(ans.length, p.blank.length);
  const bank = [...p.bank]; for (const c of ans) { const i = bank.indexOf(c); assert.ok(i >= 0); bank.splice(i, 1); }
  assert.ok(!p.hint.regions.includes(p.region) && new Set(p.hint.regions).size === 2);
  assert.ok(p.hint.years[0] <= p.date[0] && p.hint.years[1] >= p.date[1]);
  assert.ok([199, 200].includes(toCount(p.hint.years[1]) - toCount(p.hint.years[0])));
  for (const y of [...p.date, ...p.hint.years, p.aeneas.year]) assert.notEqual(y, 0, 'there is no year 0');
  assert.ok(regions[p.region] && regions[p.aeneas.region] && map.points[p.province] && map.points[p.aeneas.province]);
  assert.ok(p.gloss.length > 20 && p.clue.length > 20);
  // The draft label comes off only for the exact wording a reader ticked.
  const section = review.find(s => s.split('\n')[0].endsWith(`(${p.hd})`));
  assert.ok(section.includes(`- Draft gloss: ${p.gloss}\n- Draft clue: ${p.clue}\n`));
  assert.equal(p.glossReviewed, /^- \[x\]/im.test(section));
  // The drawn curve is the raw prediction for 100 BC to AD 500, scaled to its peak.
  const shown = raw.attribute.year_scores.slice(70, 130), peak = Math.max(...shown);
  p.aeneas.curve.split(' ').forEach((v, i) => assert.ok(Math.abs(v - 100 * shown[i] / peak) <= .51));
  assert.equal(p.aeneas.curve.split(' ').length, 60);
});
