import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../site/score.js';

const p = { lines: ['VOTVM', 'SOLVIT LIBENS'], blank: { line: 1, start: 1, length: 3 }, region: 'north', date: [171, 230] };

test('answer is cut from the stone', () => assert.equal(S.answerOf(p), 'OLV'));
test('letters: position matters, partial credit, U equals V', () => {
  assert.equal(S.scoreLetters('OLU', 'OLV').points, 100);
  assert.deepEqual(S.scoreLetters('OVL', 'OLV'), { marks: [true, false, false], points: 33 });
  assert.equal(S.scoreLetters('OL', 'OLV').points, 67);
  assert.equal(S.scoreLetters('', 'OLV').points, 0);
});
test('date: edges are in range, then a point a year, never negative', () => {
  for (const [y, pts] of [[171, 100], [230, 100], [200, 100], [170, 99], [231, 99], [330, 0], [331, 0], [-100, 0], [71, 0], [72, 1]])
    assert.equal(S.scoreDate(y, p.date).points, pts, String(y));
  assert.equal(S.scoreDate(-30, [-30, 30]).off, 0);
  assert.equal(S.scoreDate(-40, [-30, 30]).off, 10);
  assert.equal(S.scoreDate(-1, [1, 50]).off, 1, 'no year 0 between 1 BC and AD 1');
  assert.equal(S.scoreDate(3, [-20, -1]).off, 3);
});
test('the slider steps from 1 BC straight to AD 1', () => {
  assert.deepEqual([-2, -1, 0, 1, 2].map(n => S.fmtYear(S.fromCount(n))), ['3 BC', '2 BC', '1 BC', 'AD 1', 'AD 2']);
  for (const y of [-100, -1, 1, 500]) assert.equal(S.fromCount(S.toCount(y)), y);
});
test('record counts wins, draws and losses, once a day', () => {
  let r = S.nextRecord(undefined, 3, 250, 200); r = S.nextRecord(r, 3, 0, 200);
  assert.deepEqual(r, { lastDay: 3, wins: 1, draws: 0, losses: 0 });
  r = S.nextRecord(S.nextRecord(r, 4, 200, 200), 6, 10, 200);
  assert.deepEqual(r, { lastDay: 6, wins: 1, draws: 1, losses: 1 });
  assert.equal(S.nextRecord(r, 5, 300, 0), r, 'a tab left open cannot rewrite a newer day');
});
test('total: full marks, hint cost, floor at zero', () => {
  const best = { letters: 'OLV', region: 'north', year: 200 };
  assert.equal(S.scoreAll(p, best).total, 300);
  assert.equal(S.scoreAll(p, best, true).total, 275);
  assert.equal(S.scoreAll(p, { letters: 'XXX', region: 'south', year: -100 }, true).total, 0);
});
test('share text has scores and squares but no answers', () => {
  const you = S.scoreAll(p, { letters: 'OLX', region: 'north', year: 240 }, true), ai = S.scoreAll(p, { letters: 'OLV', region: 'south', year: 200 });
  const t = S.shareText(4, you, ai, true, 'https://x.test/');
  assert.equal(t, 'Beat the AI Epigrapher #4\nMe 🔤🟩🟩⬛ 🗺️🟩 📅🟨 232 💡\nAI 🔤🟩🟩🟩 🗺️⬛ 📅🟩 200\nhttps://x.test/');
  assert.doesNotMatch(t, /OLV|OLX|north|south|AD|BC|171|230|240/);
});
test('days count by local calendar date', () => {
  assert.equal(S.dayIndex('2026-12-22', new Date(2026, 11, 22, 0, 1)), 0);
  assert.equal(S.dayIndex('2026-12-22', new Date(2026, 11, 22, 23, 59)), 0);
  assert.equal(S.dayIndex('2026-12-22', new Date(2027, 0, 1, 12)), 10);
  assert.equal(S.dayIndex('2026-03-01', new Date(2026, 3, 1, 0, 30)), 31);
});
test('streaks grow, break, and count a day once', () => {
  let s = S.nextStreak(undefined, 5); assert.equal(s.count, 1);
  s = S.nextStreak(s, 6); s = S.nextStreak(s, 6); assert.deepEqual(s, { lastDay: 6, count: 2, best: 2 });
  assert.equal(S.liveStreak(s, 7), 2); assert.equal(S.liveStreak(s, 8), 0); assert.equal(S.liveStreak(undefined, 8), 0);
  assert.deepEqual(S.nextStreak(s, 9), { lastDay: 9, count: 1, best: 2 });
});
test('years read naturally', () => {
  assert.deepEqual([S.fmtYear(-30), S.fmtYear(0), S.fmtYear(79)], ['30 BC', '1 BC', 'AD 79']);
  assert.deepEqual([[2, 3], [-30, 30], [182, 182], [-89, -40]].map(S.fmtRange), ['AD 2–3', '30 BC – AD 30', 'AD 182', '89 BC – 40 BC']);
});
