"""Step 3: blank the chosen letters and ask Aeneas. One raw JSON per puzzle.

Aeneas sees exactly what the player sees: the text with the same letters
missing. No photo, no metadata, no hint.   Usage: run_model.py [shard n_shards]
"""
import json, pathlib, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'vendor/predictingthepast'))
from inference_example import load_checkpoint
from predictingthepast.eval import inference
from make_picks import PICKS

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / 'data/aeneas_raw'
CKPT = 'aeneas_117149994_2.pkl'


def blank(text, spec):
  """Swaps the bracketed letters of `spec` for '?' in `text`. Word must be unique."""
  pre, rest = spec.split('['); mid, post = rest.split(']')
  words = text.split(' ')
  assert words.count(pre + mid + post) == 1, (spec, text)
  words[words.index(pre + mid + post)] = pre + '?' * len(mid) + post
  return ' '.join(words)


def main():
  shard, n = (int(x) for x in (sys.argv[1:3] or (0, 1)))
  cands = {c['hd']: c for c in json.loads((ROOT / 'data/candidates_clean.json').read_text())}
  jobs = [(p[0], blank(cands[p[0]]['led_text'], p[1])) for p in PICKS]
  RAW.mkdir(parents=True, exist_ok=True)
  config, region_map, alphabet, params, forward = load_checkpoint(str(ROOT / 'model' / CKPT), 'latin')
  common = dict(forward=forward, params=params, alphabet=alphabet,
                vocab_char_size=config['vocab_char_size'])
  for hd, text in jobs[shard::n]:
    out = RAW / f'{hd}.json'
    if out.exists() and json.loads(out.read_text())['model_input'] == text: continue
    t = time.time()
    a = inference.attribute(text, **common).build_json()
    r = inference.restore(text, beam_width=100, **common).build_json()
    del r['prediction_saliency']
    for loc in a['locations']: loc['province'] = region_map['names'][loc['location_id']]
    out.write_text(json.dumps(dict(model_input=text, checkpoint=CKPT, attribute=a, restore=r),
                              ensure_ascii=False))
    print(hd, f'{time.time()-t:.0f}s', flush=True)


if __name__ == '__main__':
  main()
