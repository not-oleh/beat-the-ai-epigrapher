"""Step 2: drop candidates that near-duplicate a text the model did train on.

The paper removes >90% matches when building the dataset; we re-check the shipped
file ourselves and use a stricter 80% cut-off. Adds `nearest_train` to each.
"""
import json, pathlib
import numpy as np
from rapidfuzz import fuzz, process
from candidates import norm

ROOT = pathlib.Path(__file__).resolve().parent.parent
LIMIT = 80


def main():
  cands = json.loads((ROOT / 'data/candidates.json').read_text())
  led = json.loads((ROOT / 'model/led.json').read_text())
  train = [d for d in led if int(d['id']) % 10 != 3]
  texts = [norm(d['text']) for d in train]
  scores = process.cdist([norm(c['led_text']) for c in cands], texts,
                         scorer=fuzz.ratio, workers=8, dtype=np.uint8)
  keep = []
  for c, row in zip(cands, scores):
    j = int(row.argmax())
    c['nearest_train'] = dict(similarity=int(row[j]), record=train[j]['record_number'])
    if row[j] < LIMIT: keep.append(c)
    else: print('drop', c['hd'], c['nearest_train'], '|', c['led_text'], '|', train[j]['text'])
  print('kept', len(keep), 'of', len(cands))
  (ROOT / 'data/candidates_clean.json').write_text(json.dumps(keep, ensure_ascii=False, indent=1))


if __name__ == '__main__':
  main()
