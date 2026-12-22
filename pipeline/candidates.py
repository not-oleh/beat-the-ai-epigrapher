"""Step 1: list held-out inscriptions whose every letter EDH reads on the stone.

Never looks at model output, so puzzles can't be picked to flatter or embarrass
Aeneas. Writes data/candidates.json.
"""
import concurrent.futures as cf, json, pathlib, re, time, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / 'data/edh_cache'
API = 'https://edh.ub.uni-heidelberg.de/data/api/inschrift/suche?hd_nr='
TYPES = {'epitaph', 'votive inscription', 'honorific inscription',
         'building/dedicatory inscription'}
HELD_OUT_DIGIT = 3  # train/dataloader.py: 3 = test, 4 = validation, rest = training


def norm(s):
  """Letters only, with u/v and i/j merged: for comparing two transcriptions."""
  return re.sub(r'[^a-z]', '', s.lower()).replace('v', 'u').replace('j', 'i')


def stone_lines(transcription):
  """EDH transcription -> lines of carved letters, or None if any is doubtful.

  Rounded brackets are expansions the carver never wrote, so they are dropped.
  Any other editorial mark (restored, corrected, erased, illegible, uncertain)
  disqualifies the whole text.
  """
  t = re.sub(r'\((!|vac\.?|vacat|hedera|sic)\)', '', transcription)
  t = re.sub(r'\([^()\[\]]*\)', '', t)
  if re.search(r"[^A-Za-z /\s]", t):
    return None
  return [re.sub(r'\s+', ' ', x) for x in re.split(r'/+', t) if x.strip()]


def fetch(hd):
  path = CACHE / f'{hd}.json'
  if not path.exists():
    req = urllib.request.Request(API + urllib.parse.quote(hd),
                                 headers={'User-Agent': 'epigraphy-puzzle-build'})
    for attempt in range(3):
      try:
        with urllib.request.urlopen(req, timeout=30) as r:
          items = json.load(r)['items']
        path.write_text(json.dumps(items, ensure_ascii=False))
        break
      except OSError:
        time.sleep(2 * (attempt + 1))
    else:
      return None
  items = json.loads(path.read_text())
  return next((i for i in items if i['id'] == hd), None)


def main():
  regions = {p: k for k, v in json.loads((ROOT / 'pipeline/regions.json').read_text()).items()
             if k[0] != '_' for p in v['provinces']}
  led = json.loads((ROOT / 'model/led.json').read_text())
  pool = [d for d in led
          if int(d['id']) % 10 == HELD_OUT_DIGIT and d['record_number'].startswith('HD')
          and d['inscription_type'] in TYPES and d['region_sub'] in regions
          and d['date_min'] is not None and d['date_max'] is not None
          and int(d['date_max']) - int(d['date_min']) <= 120
          and 45 <= len(d['text']) <= 260 and not set(d['text']) & set('-_?[]')]
  print(len(pool), 'held-out texts to check against EDH')
  CACHE.mkdir(parents=True, exist_ok=True)
  with cf.ThreadPoolExecutor(4) as ex:
    records = list(ex.map(fetch, [d['record_number'] for d in pool]))

  out, why = [], {}
  for d, e in zip(pool, records):
    def drop(r): why[r] = why.get(r, 0) + 1
    if not e: drop('no EDH record'); continue
    if not e.get('trismegistos_uri', '').endswith('/' + str(d['id'])):
      drop('Trismegistos ID differs'); continue
    lines = stone_lines(e['transcription'])
    if lines is None: drop('contains restored/doubtful letters'); continue
    if norm(''.join(lines)) != norm(d['text']): drop('model text differs from stone'); continue
    # EDH's API labels the two ends the wrong way round, so sort them.
    try: span = sorted(int(e[k]) for k in ('not_before', 'not_after'))
    except (KeyError, ValueError): drop('no EDH date'); continue
    if span != [int(d['date_min']), int(d['date_max'])]: drop('EDH date differs'); continue
    out.append(dict(tm=int(d['id']), hd=d['record_number'], led_text=d['text'], lines=lines,
                    date=span, province=d['region_sub'], region=regions[d['region_sub']], edh=e))
  print('kept', len(out), 'dropped', why)
  (ROOT / 'data/candidates.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == '__main__':
  main()
