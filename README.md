# Beat the AI Epigrapher

**Play it: https://not-oleh.github.io/beat-the-ai-epigrapher/**

A daily puzzle: fill a gap in a real Latin inscription, place it, date it, and compare your answers with Aeneas, Google DeepMind's model for Latin inscriptions. Static site, no backend, no live inference.

## Run it

```bash
npm start
```

Open http://localhost:8137. `?puzzle=1` to `?puzzle=30` previews any puzzle without touching the streak. On the published site that works only for days already past, which the result screen links to as practice. `npm test` runs the scoring, storage and data checks. There is nothing to install or build. Every push to `main` runs the tests and publishes `site/` to GitHub Pages. To host a copy elsewhere, serve `site/`, set `START` in `site/app.js` to your launch date, and change the URLs in `site/index.html`.

**Stack:** plain HTML, CSS and JavaScript modules. The whole game is one page with three steps and two JSON files, so a framework or bundler would add upkeep and no features.

## Rules

Each round is worth 100: letters share the points equally by position; the region is all or nothing; the date loses one point per year outside the scholars' range. The one hint costs 25. Aeneas is scored by the same code and gets no hint. The result also draws its full date prediction, so you can see how sure it was. After 30 days the puzzles repeat, marked as encores.

## How the puzzles were made

| Step | Script | Result |
|---|---|---|
| Held-out texts, checked against EDH | `candidates.py` | 932 checked, 338 kept |
| Near-duplicates of training texts removed | `dedupe.py` | 312 kept |
| 30 picked, gaps and draft glosses set by hand | `make_picks.py` | 6 per region |
| Aeneas run on the gapped text | `run_model.py` | `data/aeneas_raw/` |
| Export | `export.py`, `build_map.py` | `site/puzzles.json`, `site/map.json` |

**Not trained on.** `train/dataloader.py` and the paper's Methods both define the split by the last digit of the inscription ID (3 test, 4 validation, the rest training). Only IDs ending in 3 are used. The split alone is not enough: some of those texts also appear in the training portion under a second database ID. Anything 80% or more similar to a non-test text was dropped; the closest match among the 30 is 76%.

**Only letters read on the stone.** Aeneas's dataset keeps editors' restorations as ordinary text. Every puzzle was therefore matched letter for letter to its EDH transcription, and any text with a restored, corrected or doubtful letter was rejected.

**Picked blind.** The 30 texts and their gaps were fixed before the model was run, and none was swapped afterwards. Only the playing order was set later: Aeneas scores a perfect 300 on 11 of the 30, and those days are kept apart.

**What Aeneas sees.** The same gapped text as the player, with no photo. Its letters are the top beam-search result (width 100). Its region is the one with the highest total probability across its provinces. Its date is the mean of its predicted distribution, as in the repo's own evaluation. It got all letters right in 29 of 30, the region in 24, and a date inside the range in 12.

The five board regions are our own grouping (`pipeline/regions.json`).

To rebuild (Python 3.11 or later, about 500 MB of model files as listed in the Aeneas README, placed in `model/`):

```bash
git clone https://github.com/google-deepmind/predictingthepast vendor/predictingthepast
```

```bash
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python ./vendor/predictingthepast rapidfuzz shapely
```

```bash
cd pipeline && for s in candidates dedupe run_model export build_map; do ../.venv/bin/python $s.py || break; done
```

`build_map.py` also needs `data/map/provinces.json` ([EDH](https://edh.ub.uni-heidelberg.de/data/download)) and `data/map/land.json` ([Natural Earth](https://github.com/nvkelso/natural-earth-vector) `ne_50m_land.geojson`).

## Not yet verified

- **All 30 glosses, and the "How you could tell" note with each, are AI drafts.** `docs/GLOSS_REVIEW.md` is the checklist for a Latin reader. Tick a gloss there and re-run `export.py`, and the game drops its draft label. The field notes need the same check.
- Eleven EDH records are marked "provisional" or "no image" rather than "checked with photo". All six Africa & the East puzzles are in this group. See `reading` in `site/puzzles.json`.
- Copying the score and the phone share sheet have not been confirmed on a real device.
- The split is as documented by the authors. The released checkpoint can't be independently shown to have followed it.

## Sources and licences

| What | Source | Licence |
|---|---|---|
| Inscriptions, dates, findspots | [Epigraphic Database Heidelberg](https://edh.ub.uni-heidelberg.de/) | CC BY-SA 4.0 |
| Province boundaries | EDH, partly based on [Pelagios](https://github.com/pelagios/magis-pleiades-regions) | CC BY-SA 4.0 |
| Model outputs, weights and dataset | [Aeneas](https://github.com/google-deepmind/predictingthepast) | CC BY 4.0; its EDH-derived data CC BY-SA 4.0 |
| Aeneas code (used offline, not shipped) | same | Apache 2.0 |
| Coastline | [Natural Earth](https://www.naturalearthdata.com/) | Public domain |
| Marcellus, Alegreya Sans | Astigmatic; Huerta Tipográfica | SIL OFL 1.1 (`site/fonts/`) |

**Share-alike:** `site/puzzles.json` (glosses and clues included), `site/map.json`, `docs/GLOSS_REVIEW.md`, `data/edh_cache/` and `data/aeneas_raw/` adapt EDH data and are released under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes made: text converted to capitals with V for U, letters blanked, province shapes merged and simplified, glosses added. This project's own code is under the [MIT licence](LICENSE), which does not cover the data listed here.

The model's training set also drew on EDR (CC BY 4.0) and EDCS via EDCS_ETL (CC BY 4.0). No text from either is shown in the game.

Aeneas: Assael, Sommerschield, Cooley et al., "Contextualising ancient texts with generative neural networks", *Nature* 643 (2025), [doi:10.1038/s41586-025-09292-5](https://doi.org/10.1038/s41586-025-09292-5). Not affiliated with or endorsed by Google DeepMind or Heidelberg University.
