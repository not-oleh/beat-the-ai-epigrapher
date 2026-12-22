"""Step 4: merge EDH facts, model output and draft glosses into site/puzzles.json,
and write docs/GLOSS_REVIEW.md for the Latin reader. Ticks and notes already in
that file are kept, and a ticked gloss is exported as reviewed."""
import json, pathlib, random, re
import numpy as np
from candidates import norm
from make_picks import CLUES, PICKS
from run_model import blank

ROOT = pathlib.Path(__file__).resolve().parent.parent
LETTERS = 'ABCDEFGHILMNOPQRSTVX'  # tiles use V for u/v, as carved
MATERIAL = {'Marmor': 'marble', 'Marmor, weiß': 'white marble', 'Kalkstein': 'limestone',
            'Marmor, geädert / farbig': 'coloured marble', 'Sandstein': 'sandstone'}
MONUMENT = {'tabula': 'plaque', 'stele': 'upright slab', 'altar': 'altar', 'urn': 'urn',
            'statue base': 'statue base', 'base': 'base', 'sarcophagus': 'sarcophagus',
            'architectural member': 'piece of a building'}
KIND = {'epitaph': 'Epitaph', 'votive inscription': 'Religious dedication',
        'honorific inscription': 'Inscription of honour'}
# Year at the centre of each of the model's 160 ten-year bins (util/eval.py).
YEARS = np.arange(-800, 800, 10) + 5


def place(name):
  """EDH's German place notes -> English: 'Salonae, bei' -> 'near Salonae'."""
  if not name: return None
  name = re.sub(r'\s*\([^)]*\)|\?', '', name)
  name = 'Rome' if name == 'Roma' else name
  m = re.match(r'(.*), (bei|aus)$', name)
  return name if not m else ('near ' if m[2] == 'bei' else '') + m[1]


def carved(s): return s.upper().replace('U', 'V').replace('J', 'I')


def locate(lines, letter_index, n):
  """Position of the letter_index-th letter as (line, column)."""
  seen = 0
  for li, line in enumerate(lines):
    for ci, ch in enumerate(line):
      if ch == ' ': continue
      if seen == letter_index:
        assert ' ' not in line[ci:ci + n] and len(line[ci:ci + n]) == n, 'blank crosses a line'
        return li, ci
      seen += 1
  raise AssertionError('blank not found')


GENERATED = ('- [', '- Record: ', '- EDH transcription: ', '- Blanked: ', '- Draft gloss: ', '- Draft clue: ', '- Doubts: ', '- The in-game cheat sheet')


def read_review(path):
  """What the reader has done so far: section -> tick line, gloss shown, own notes."""
  done = {}
  for part in re.split(r'^## ', path.read_text() if path.exists() else '', flags=re.M)[1:]:
    head, *body = part.splitlines()
    hd = re.search(r'\((HD\d+)\)$', head)
    done[hd[1] if hd else head] = dict(
        tick=next((l for l in body if l.startswith('- [')), '- [ ] Checked by: '),
        text=tuple(next((l[len(k):].strip() for l in body if l.startswith(k)), None) for k in ('- Draft gloss: ', '- Draft clue: ')),
        notes=''.join(l + '\n' for l in body if l.strip() and not l.startswith(GENERATED)))
  return done


def ticked(line): return line.lower().startswith('- [x]')


def carry_over(hd, text, seen, exported):
  """Tick line and notes to keep. A tick only holds for the wording it was given to."""
  if not seen: return '- [ ] Checked by: ', ''
  if seen['text'] != text:
    if seen['text'] != exported:
      raise SystemExit(f'{hd}: the gloss or clue was edited in docs/GLOSS_REVIEW.md. Copy it into pipeline/make_picks.py, then run this again. Nothing was written.')
    if ticked(seen['tick']):
      print(f'{hd}: gloss or clue changed since it was ticked, so it needs checking again')
      return '- [ ]' + seen['tick'][5:], seen['notes']
  return seen['tick'], seen['notes']


def main():
  cands = {c['hd']: c for c in json.loads((ROOT / 'data/candidates_clean.json').read_text())}
  reg = {k: v for k, v in json.loads((ROOT / 'pipeline/regions.json').read_text()).items() if k[0] != '_'}
  region_of = {p: k for k, v in reg.items() for p in v['provinces']}
  review_file, site_file = ROOT / 'docs/GLOSS_REVIEW.md', ROOT / 'site/puzzles.json'
  seen = read_review(review_file)
  exported = {p['hd']: (p['gloss'], p.get('clue')) for p in json.loads(site_file.read_text())['puzzles']} if site_file.exists() else {}
  puzzles, review = [], []
  for i, (hd, spec, avoid, title, gloss, doubts) in enumerate(PICKS):
    c, e = cands[hd], cands[hd]['edh']
    raw = json.loads((ROOT / f'data/aeneas_raw/{hd}.json').read_text())
    text = blank(c['led_text'], spec)
    assert raw['model_input'] == text and c['tm'] % 10 == 3, hd
    q = text.index('?'); n = text.count('?')
    truth = c['led_text'][q:q + n]
    lines = [carved(l.strip()) for l in c['lines']]
    # Letter counts agree because candidates.py required identical letters.
    li, ci = locate(lines, len(norm(text[:q])), n)
    assert lines[li][ci:ci + n] == carved(truth), hd

    guess = raw['restore']['top_prediction'][q:q + n]
    assert len(raw['restore']['top_prediction']) == len(text)
    probs = {k: 0.0 for k in reg}
    for loc in raw['attribute']['locations']: probs[region_of[loc['province']]] += loc['score']
    best = max(probs, key=probs.get)
    # Best province inside the region it answers with, so the reveal is consistent.
    top = next(l for l in raw['attribute']['locations'] if region_of[l['province']] == best)
    year = int(round(float(np.dot(raw['attribute']['year_scores'], YEARS)))) or -1  # there is no year 0

    # Shape of the date prediction over the slider's years, peak = 100.
    shown = [s for s, y in zip(raw['attribute']['year_scores'], YEARS) if -100 < y < 500]
    curve = ' '.join(str(round(100 * s / max(shown))) for s in shown)
    tick, notes = carry_over(hd, (gloss, CLUES[hd]), seen.get(hd), exported.get(hd))

    rng = random.Random(hd)
    decoys = [l for l in LETTERS if l not in carved(truth) and l not in carved(avoid)]
    bank = list(carved(truth)) + rng.sample(decoys, 8 - n); rng.shuffle(bank)
    a, b = c['date']
    start = rng.randrange(max(-100, b - 200), min(a, 300) + 1)
    puzzles.append(dict(
        hd=hd, tm=c['tm'], title=title, kind=KIND[e['type_of_inscription']],
        object=MONUMENT.get(e.get('type_of_monument')), material=MATERIAL.get(e.get('material')),
        lines=lines, blank=dict(line=li, start=ci, length=n), bank=bank,
        region=c['region'], province=c['province'], findspot=[place(e.get('findspot_ancient')), place(e.get('findspot_modern'))],
        date=[a, b], reading=e['work_status'],
        gloss=gloss, clue=CLUES[hd], glossReviewed=ticked(tick),
        hint=dict(regions=rng.sample([k for k in reg if k != c['region']], 2), years=[start or -1, start + 200]),
        aeneas=dict(letters=carved(guess), region=best, regionProb=round(probs[best], 3),
                    province=top['province'], provinceProb=round(top['score'], 3), year=year, curve=curve)))
    review.append(f"## {i+1}. {title} ({hd})\n\n{tick}\n- Record: https://edh.ub.uni-heidelberg.de/edh/inschrift/{hd}\n"
                  f"- EDH transcription: `{e['transcription']}`\n- Blanked: `{spec}`\n- Draft gloss: {gloss}\n- Draft clue: {CLUES[hd]}\n"
                  f"- Doubts: {doubts or 'none noted'}\n{notes}")
  out = dict(meta=dict(model='Aeneas', checkpoint=raw['checkpoint'],
                       split='Trismegistos ID ends in 3 (test set)'),
             regions={k: v['name'] for k, v in reg.items()}, puzzles=puzzles)
  site_file.write_text(json.dumps(out, ensure_ascii=False, indent=1))
  field = seen.get('Field notes', dict(tick='- [ ] Checked by: ', notes=''))
  (ROOT / 'docs').mkdir(exist_ok=True)
  review_file.write_text(
      "# Glosses awaiting a Latin reader\n\nAll 30 glosses, and the clue shown with each, were drafted by an AI from the EDH transcriptions. "
      f"**{sum(p['glossReviewed'] for p in puzzles)} of {len(puzzles)} checked so far.**\n\n"
      "To approve one, change `[ ]` to `[x]` and add your name. A tick covers both the gloss and the clue. You can correct either here or add lines of notes. "
      "Then copy any correction into `pipeline/make_picks.py` and run `export.py`: it keeps the ticks and notes and "
      "removes the draft label in the game. If either is later reworded, its tick is cleared.\n\n" + '\n'.join(review)
      + f"\n## Field notes\n\n{field['tick']}\n- The in-game cheat sheet (`NOTES` in `site/app.js`) and the date landmarks (`LANDMARKS`) were also AI-drafted. "
        "Please check the rules of thumb about period and region (D M, H S E, S T T L, I O M, IN H D D, DEPOSITVS, emperors' family names).\n" + field['notes'])
  hit = lambda f: sum(f(p) for p in puzzles)
  for p in puzzles:
    a = p['aeneas']; t = p['lines'][p['blank']['line']][p['blank']['start']:][:p['blank']['length']]
    d = max(p['date'][0] - a['year'], a['year'] - p['date'][1], 0)
    print(p['hd'], t, a['letters'], '|', p['region'], a['region'], a['regionProb'], '|', p['province'], '/', a['province'], a['provinceProb'], '|', p['date'], a['year'], 'off', d)
  print('letters', hit(lambda p: p['aeneas']['letters'] == p['lines'][p['blank']['line']][p['blank']['start']:][:p['blank']['length']]),
        'region', hit(lambda p: p['aeneas']['region'] == p['region']), 'date in range', hit(lambda p: p['date'][0] <= p['aeneas']['year'] <= p['date'][1]), 'of', len(puzzles))


if __name__ == '__main__':
  main()
