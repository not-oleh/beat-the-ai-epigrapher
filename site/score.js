// Pure game rules. No DOM, no storage, so `node --test` can check them.
export const HINT_COST = 25;
export const YEAR_MIN = -100, YEAR_MAX = 500;
const DAY = 86400000;

// Carved Latin has one letter for U/V and one for I/J.
export const letter = c => c.toUpperCase().replace('U', 'V').replace('J', 'I');

export function scoreLetters(guess, answer) {
  const marks = [...answer].map((c, i) => letter(guess[i] ?? '') === letter(c));
  return { marks, points: Math.round(100 * marks.filter(Boolean).length / answer.length) };
}
export const scoreRegion = (guess, answer) => ({ marks: [guess === answer], points: guess === answer ? 100 : 0 });

// There is no year 0: 1 BC (-1) is followed by AD 1. These convert to and from an unbroken count.
export const toCount = y => y < 0 ? y + 1 : y;
export const fromCount = n => n <= 0 ? n - 1 : n;

// Years outside the scholars' range; anywhere inside it is a full score.
export const yearsOff = (year, [a, b]) => Math.max(toCount(a) - toCount(year), toCount(year) - toCount(b), 0);
export function scoreDate(year, range) {
  const off = yearsOff(year, range);
  return { off, points: Math.max(0, 100 - off) };
}

export const answerOf = p => p.lines[p.blank.line].slice(p.blank.start, p.blank.start + p.blank.length);

export function scoreAll(p, g, hintUsed = false) {
  const letters = scoreLetters(g.letters, answerOf(p));
  const region = scoreRegion(g.region, p.region);
  const date = scoreDate(g.year, p.date);
  const total = Math.max(0, letters.points + region.points + date.points - (hintUsed ? HINT_COST : 0));
  return { letters, region, date, total };
}

const sq = ok => ok ? '🟩' : '⬛';
const dateSq = off => off === 0 ? '🟩' : off <= 25 ? '🟨' : off <= 75 ? '🟧' : '⬛';
const row = s => `🔤${s.letters.marks.map(sq).join('')} 🗺️${sq(s.region.marks[0])} 📅${dateSq(s.date.off)}`;

export function shareText(number, you, ai, hintUsed, url = '') {
  return [`Beat the AI Epigrapher #${number}`,
    `Me ${row(you)} ${you.total}${hintUsed ? ' 💡' : ''}`,
    `AI ${row(ai)} ${ai.total}`, url].filter(Boolean).join('\n');
}

// Calendar days, counted in the player's own time zone but immune to clock changes.
export function dayIndex(start, now) {
  const [y, m, d] = start.split('-').map(Number);
  return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y, m - 1, d)) / DAY);
}

export function nextStreak(prev, day) {
  if (prev?.lastDay >= day) return prev;
  const count = prev?.lastDay === day - 1 ? prev.count + 1 : 1;
  return { lastDay: day, count, best: Math.max(count, prev?.best ?? 0) };
}
export const liveStreak = (s, day) => s && s.lastDay >= day - 1 ? s.count : 0;

// Running record against Aeneas. Like the streak, a day counts once.
export function nextRecord(prev, day, you, ai) {
  if (prev?.lastDay >= day) return prev;
  const { wins = 0, draws = 0, losses = 0 } = prev ?? {};
  return { lastDay: day, wins: wins + (you > ai), draws: draws + (you === ai), losses: losses + (you < ai) };
}

export const fmtYear = y => y > 0 ? `AD ${y}` : `${-y || 1} BC`;
export const fmtRange = ([a, b]) => a === b ? fmtYear(a) : a > 0 ? `AD ${a}–${b}` : `${fmtYear(a)} – ${fmtYear(b)}`;
