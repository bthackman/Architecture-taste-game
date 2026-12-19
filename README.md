# Daily crit: architecture taste game

A personal browser game for developing architectural taste. Each short daily session (about 3 minutes) shows real precedents blind, asks for a reading through eight lenses (form, order, space, light, tectonics, site, use, atmosphere), then reveals the building, its "in this photo / beyond the frame" reading, and re-rating. It also has preference pairs with commentary, technical rounds (sections, structure, daylight), taste axes and a journal. Taste is treated as personal: there are no "correct" picks on preference rounds.

> **Keep this repository private.** Many images come from architects' websites and magazines and are used for private study only. Do not make the repo public or turn on public GitHub Pages without removing those images first. See [CREDITS.md](CREDITS.md).

## Layout

| Path | What it is |
|---|---|
| `src/template.html` | Game UI, styles and logic; `/*DATA*/` is replaced at build time |
| `src/precedents.js` | Precedent library (buildings, readings, axes) |
| `src/photo3.js` | "In this photo" / "Beyond the frame" readings |
| `src/tech.js` | Technical rounds |
| `src/deep.js` | Multi-view deep-study sets |
| `src/credits*.json` | Image credits (Commons file + author + licence; `creditsx.json` for non-Commons sources) |
| `img/` | Processed photos (max 1200 px, JPEG q80) |
| `build.py` | Builds `index.html` and `dist/daily-crit-phone.html` |
| `index.html` | Built game, loads photos from `img/` |
| `dist/daily-crit-phone.html` | Built single-file game with photos inlined; copy to a phone and open it offline |
| `legacy/v1-prototype.html` | First prototype, kept for reference |

## Build

Requires Python 3 and Pillow.

```sh
pip install pillow
python3 build.py
```

To add a precedent: add its entry to `src/precedents.js` (and `src/photo3.js`), add a credit to one of the `src/credits*.json` files, then either drop a ready image at `img/<key>.jpg` or put the original at `raw/<key>.jpg` (ignored by git) and the build will resize it. Images without a credit entry are left out of the game.

## Play

Open `index.html` in a browser (from a local checkout, or any static server). Progress is saved in the browser's localStorage under `dailycrit.v2`. On a phone, use `dist/daily-crit-phone.html`.
