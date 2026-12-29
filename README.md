# Daily Crit · architecture taste game (v5.0)

A personal daily practice in architectural judgment. Start with a single unidentified building. Sit with the photograph, record your response, then explore additional views and explain what caught your attention. After the reveal, try carrying one decision into another building. Allow about 15 minutes for a deeper session or choose **Just look** for a quiet visit.

## New in v5.0

- **Draw.** A weekly session on paper: one decision from a building you met, one small brief, three answers. It comes back blind after 28 days.
- **Six-week check.** A before-and-after critique and sketch, with a log of real decisions that changed.
- **Honest taste profile.** A lean is stated only when it passes a shuffle test. Simulated players with no such taste are told one about 1% of the time at each check.
- **Consequences.** What a building cost, what went wrong and how it handles winter, each with a source. Unknowns are left out.
- **15 ordinary Canadian buildings** (87 in total), and almost half of the first looks now open on an interior or section.
- **Nine wall sections** in Study. They are generic teaching details, not any building's real construction.

## New in v4.4

- **Why** starts with your own words. Type or dictate using the microphone on your device keyboard. The app receives text and stores no audio. Dictation availability and processing depend on your keyboard. Pin a detail before choosing a lens. Open **Help me find the words** to assign a lens, or **Ask me a follow-up** to save a second observation. Prompts run locally. Notebook keeps both attempts.
- **Finish today without extra drills** appears after rating the reveal. It records a short session and leaves unanswered revisits due. The opening taste sort is optional.
- **Taste** describes changes between the quiet look and reveal within a single encounter. Same-photo repeats and different views are counted separately. A low or neutral score cannot become a favourite just by ranking first. A lean on one of the five axes (light or massive, restrained or expressive...) is stated only when it passes a shuffle test, and then with its count and examples. Otherwise the game says there is no reliable lean yet. Tap a pair of words to see what they mean.
- **Settings → Daily selection → Studio** enables weighted discovery, affinity, challenge, exceptions and revisits from the next new session. The 35/20/20/15/10 mix is a target. Available evidence, due dates and exhausted collections affect the result. Affinity and challenge wait for a supported lean on an axis; until then those days are discovery. Classic is the default.
- **Notebook → Principles** or **Study → Try a design transfer** opens an exercise about a new design brief. Record the mechanism, limits and next test. Saving a revision keeps the previous version. A Sunday review can ask for a counterexample.
- **Study → Your finds** offers a 90-day return for a personal project alongside the usual 21-day find. Both stay outside the taste profile. Use **Back up with photos** to include images. Keep personal backups out of the public repository.
- **Place it** names the target phase for Saint-Boniface and Gare Maritime. To add another, include a nonempty `phases` array of `{"label":"original hall","year":1905}` objects. Use documented representative years for ranges. The question cycles through phases on later reads.

[Review](research/8-astra-review.md) · [Implementation plan](research/9-astra-implementation-plan.md) · [Photo credits](CREDITS.md)

## Earlier features

New in v4.2 (from an outside review of other taste games):
- **"What do you see that makes you say that?"** On Why, after choosing a lens, tap the photo to pin the evidence (one pin per lens, optional). Pins show at the reveal and in Study; the Taste tab sums up where your eye goes.
- **Your finds.** Study → Your finds → Add a find: a photo of anything that caught you, plus an optional name and one line on why. About 21 days later it comes back blind as a day's read (never Saturday, at most one every 3 days), with no Place it and no Claude take: the reveal shows your own note. Finds stay out of the taste profile, pairs and insights. Photos live in the browser's IndexedDB (Home Screen app); the single file opened from Files can't keep them. Settings → Back up with photos prepares a file with them, then shares it.
- **Your move and Spot the edit** (after the reveal, never before; optional). On buildings with an elevation in `src/elevations.json`, set one decision yourself (Farnsworth's floor height, Seagram's plaza depth, Kimbell's vault rise...), then see what was built and why. Spot the edit shows the built version beside one with that decision moved and asks which you prefer. Neither is scored; Taste only describes the direction you lean. Also in Study for any building you've met.
- **Session length.** Each step's on-screen time is recorded; Taste shows median and 90th-percentile session length and the slowest step.

## Study: does it work?

[Does Daily Crit make you a better architect?](https://bthackman.github.io/Architecture-taste-game/study.html) covers what the game trains, what it doesn't, and what to change (`study.html`, hand-written, not touched by the build).

## Play

- **On a phone (main path):** open the GitHub Pages site in Safari and use Share → Add to Home Screen. Wait for the offline-ready message on the start screen. It covers today’s critique. For the optional sort and Study collection, use Settings → Download or verify collection before disconnecting. Retry after an interrupted download.
- **Single file (backup):** `dist/daily-crit-phone.html` holds every building's main photo and up to 3 more views inline (no service worker). Open it from Files. If the viewer can't keep data, the game says so.
- **Desktop:** open `index.html` from a static server (`python3 -m http.server`) or from Pages. Keys: `1`–`7` Pulse, `K` "I know this", `Enter` next, `Space` ends the quiet look; in pairs `1`–`5`, `A`, `B`, `T` (toss-up).
- **Backups:** Settings → Export backup (share sheet, download or clipboard). Import merges by event id, so you can combine devices; importing the same file twice adds nothing. A v2/v3 data dump also imports.

Photos: first sight, the quiet look, "Still there?" and Feel use one photo, so the gut check stays a gut check. From the Why step on (and in Study), a strip of all the building's views appears: swipe it, or tap a photo for full screen (pinch or double-tap to zoom, swipe between views, Escape or ✕ to close). Before the reveal it shows no captions or credits. At the reveal the notes follow the view on screen. A Saturday drawing stays on the drawing until the reveal.

Weekly shape: Saturday is a drawing (a blind plan or section with a free question) when the library has one; Sunday adds a look back at three of the week's whys. Hidden repeats come at about 7 and 60 days (the 60-day one uses a different photo when there is one), and Then & now at about 21 days (or 7 after "I can't say yet"). The day rolls over at 04:00.

## Build

Requires Python 3 and Pillow.

```sh
pip install pillow
python3 build.py                 # stops with a list if any library file is invalid
python3 build.py --skip-invalid  # leaves invalid files out, still lists them, exits non-zero
```

The build:

1. Validates every `src/library/*.json` (files starting with `_`, such as `_pending/`, are ignored).
2. Processes each view's original `raw/<vid>.jpg` (or `.jpeg`, `.png`, `.webp`) into `img/<content-hash>.jpg` (1400 px, q80), applying any `blur` boxes. `img/manifest.json` maps view ids to hashed files. A hashed name means long-press "Save image" doesn't leak the building's name, and a changed photo gets a new name, so caches never go stale. Images are only re-processed when the original or its blur boxes change. `raw/` originals are committed, so a fresh clone can rebuild every image.
3. Writes `index.html`, `sw.js`, `manifest.webmanifest` and icons for Pages, and `dist/daily-crit-phone.html` (inlined: main photos at 900 px q62, plus up to 3 alternates per building at 720 px q55, chosen moveViews first, then interior, exterior and detail, drawings, model, context). If the file would pass 14 MB, alternates are dropped in this order until it fits: context, model, extra exteriors, drawings, details, interiors, keeping one photo per building that the sort and pairs can use. The report prints the size and what was left out.
4. Regenerates `CREDITS.md` and prints a report (counts, Canadian and Prairie share, views by type, drawings, eras, regions, fame, drops, file sizes).

## Test

```sh
pip install playwright && python -m playwright install chromium   # or pass --chrome /path/to/chrome
python3 build.py && python3 tools/test_app.py --shots /tmp/shots
node tools/test_model.js
node tools/test_insights.js
node tools/sim_taste.js                   # how often simulated players are told a lean, and whether it is true
node tools/test_walls.js                 # wall sections: geometry, links, events
node tools/sim_schedule.js 365 1 0.25     # days, seed, skip rate
node tools/sim_schedule.js 365 3 0.25 --studio
python3 tools/test_astra.py              # real service worker, offline and writing flows
```

`tools/test_app.py` drives headless Chromium at 375×667, in light and dark. It covers the first-run taste sort, full sessions on days 1, 8 (flash) and 22 (Then & now), and every twist and the drawing flow. It also checks:

- no name, architect or credit link appears in the DOM (text, alt, title, aria-label, href) before the reveal;
- a reload mid-session resumes at the same step, and a finished day stays finished;
- export, then import into an empty store, gives the same event set, and a second import adds 0;
- a raw v2 dump imports;
- the phone file opens from `file://`;
- desktop keyboard works;
- the 365-day schedule simulation passes.

Screenshots of every step go to `--shots`.

## Add a precedent

1. Write `src/library/<id>.json` (schema below). Copy an existing file, such as `src/library/salk.json`, as a starting point.
2. Put each view's original photo at `raw/<vid>.jpg`.
3. Check the blind photo shows no legible name or signage. If it does, add a `blur` box to that view.
4. Run `python3 build.py`. Validation errors name the file and field.

Set `drop: "YYYY-MM"` to hold a precedent back until that month.

## Add an elevation drill

Add an item to `src/elevations.json`: `pid` (a library id), `title`, `w`/`h` in metres (y up from the ground), `els` (ground, rect, line, poly, arc, rep; classes solid, mass, glass, void, roof, column, water, earth), one `move` (`q`, `v0`, `min`, `max`, `step`, `unit`, `actual`, `label`, `why`) and `edit.delta`. Any coordinate may be an expression in `v` using digits and `+ - * / ( )`. Mark approximate values in `src`. `build.py` checks the expressions and extents.

## Wall sections

**Study → Wall sections** holds nine generic cold-climate details (base of a rainscreen wall, window sill, parapet, shelf angle, balcony slab with and without a thermal break, slab edge, CLT wall and floor, vented eave, curtain wall at a floor). Each asks one question about load, water, air or heat. Trace the path on the drawing or type a line, then **Compare** draws the path and says what it means, what usually goes wrong and what the detail does to what you see. Nothing is graded. They are teaching drawings, not any real building's detail and not for construction. Answers are saved as `wall {section, trace, text}` events (`trace` is up to 6 strokes of `[x, y]` from 0 to 1 across the drawing) and never reach the taste model. The reveal of a linked building may offer one as an extra, after the final rating.

### Add a wall section

Add an item to `src/walls.json`. Units are mm, x runs from outside to inside, y is up.

- `id`, `title`, `kind` (`load`, `water`, `air`, `heat`), `assembly` (one line), `view` (`[x, y, width, height]`).
- `els`: `r` (`x, y, w, h`), `p` (`pts`) and `l` (line, `pts`) with a material `m`, or `x` (text `s` at `x, y`). Materials are the `.w-*` and `.wl-*` classes in `src/template.html`. Layers may not overlap. Mark something that really passes through another layer `"over": 1`.
- `key`: `[text, label x, label y, target x, target y]`, numbered in order and hidden until he has answered.
- `q`, `answer` (`[{pts, arrow}]`, `arrow: 0` for a line without a head), optional `fault` paths (dashed, named by `faultLabel`) and `zone` (outlined, named by `zoneLabel`).
- `why` (40 to 80 words), `wrong`, `design`, `links` (`[library id, view id, what to look for]`, shown only once that building has been met by name) and `sources` (`[label, https URL]`, pages you have opened).

Check the laps, the vapour side and the load path before the prose. `build.py` checks the fields, `node tools/test_walls.js` the geometry and events. Then look at it at 375 px in light and dark.

## Layout

| Path | What it is |
|---|---|
| `src/template.html` | Markup and CSS (system fonts, no external requests); `/*DATA*/` and `/*APP*/` are filled by the build |
| `src/app/*.js` | App logic, concatenated in this order: `util`, `store`, `model`, `schedule`, `insights_base`, `ui`, `session`, `drills`, `walls`, `finds`, `tabs`, `offline`, `studio`, `tasteStudy`, `dialogue`, `drawing`, `main` |
| `src/sw.js` | Service-worker template (network-first page with a 3 s timeout, cache-first hashed images, verified current session and tomorrow’s forecast) |
| `src/library/<id>.json` | One precedent per file |
| `src/glossary.json` | Paired opposites (`{pairs:[{id, lens, a:{id,term,def}, b:{id,term,def}, note, src, aliases:{a,b}}]}`); optional, with a built-in fallback |
| `src/walls.json` | Wall sections for Study (see "Add a wall section") |
| `src/insights.js` | Extra insight templates; optional (see "Insights") |
| `tools/migrate_v3.py` | One-off conversion of the v3 sources (now in `legacy/v3-src/`) into library files |
| `tools/test_app.py`, `tools/sim_schedule.js` | Tests |
| `legacy/` | v1 prototype and the v3 sources |

## Content schema

Precedent files follow spec §7.4 (`research/3-game-design.md`). Required: `id` (same as the file name), `name`, `arch`, `year` (integer), `place`, `region`, `ax`, and `views` (exactly one with `hero: true`).

Every view needs:

- `vid` (globally unique; the photo is `raw/<vid>.jpg`);
- `type` (`exterior | interior | plan | section | detail | context | model | drawing`);
- `credit {author, lic, page}`;
- `alt_blind`, a neutral description that must not use the name or the architect;
- `photoQ`.

The hero needs at least 2 `ph` notes. Lens keys are `form, order, space, light, tectonics, site, use, atmos`. `region` is one of `canada, usa, latam, europe, africa, mideast, asia, oceania`; Canadian precedents also need `subregion` (`west, prairies, central, atlantic, north`). `fame` is 1–3.

Fields added in v4.0 beyond the spec (all optional unless noted):

| Field | Where | Meaning |
|---|---|---|
| `photoQ` | view, **required** | Photo quality 1–3 (1 snapshot, 3 professional). Pairs keep the two photos within 1 of each other. |
| `blur` | view | `[[x0,y0,x1,y1], …]`, normalised boxes blurred at build time to hide signage that names the building. |
| `caption` | view | Short caption for non-hero views (shown in the gallery after the reveal, and in Study). Never shown blind. |
| `q`, `a` | view (plan, section, drawing) | Saturday drawing question and the answer shown at the reveal. A `tech` entry with the same `vid` works too. |
| `fragment` | view | `[x, y]` focus point for the Fragment filter (default centre). |
| `notes` | precedent | Extra `[lens, text]` reading notes (from v3), shown in Study. |
| `subtract` | precedent | `{moves:["…", …], moveViews:[…], text, src}`. `moves` (3–4 design moves) become the Subtract chips; `text` is shown at the reveal. Without `moves`, Subtract uses a ring on the photo. |
| `subtract.moveViews` | precedent | Optional, parallel to `moves`: for each move, the `vid` of the view that shows it best, or `null`. Choosing a chip turns the view gallery to that view. When at least 2 moves have a view that is in the build, only those moves are offered (so every chip can be seen); otherwise all moves are. Give the moves you can show a view, e.g. `"moveViews": ["ngc_3", null, "ngc_2", "ngc_4"]`. |
| `tech` | precedent | `[{vid, q, a}]` technical reads, shown in Study. |
| `take` | precedent | Claude's short critic's opinion (60–90 words, first person). Shown as "My take" on the reveal only after the re-Pulse is set (its first sentences count against the 90-word budget; the rest is behind "more"), and in full in Study. Not facts and not an answer key. The build warns, but doesn't fail, when it's missing. |
| `drafted` | precedent | `"claude"` when the readings are Claude's drafts. |
| `w`, `h` | view | Added by the build (image size); don't write them. |

### Event log (`localStorage["dailycrit.v4"]`)

An append-only list of `{id, t, day, k, …}` events, as in spec §7.1, with these differences:

- Precedent references in payloads are `pid`, not `id`, because `id` is the event id.
- Ids are 10 random characters. Session steps use `<8-char session salt>-<step>`, so a resumed step never logs twice.
- Pulse `ctx` values:
  - `blind`: first sight, with `lat` (seconds) and `known` ("I know this");
  - `still`: after the quiet look;
  - `reveal`;
  - `flash`: with `orig` and `interval`;
  - `revisit`;
  - `sort`: from the first-run taste sort.
- New event kinds:
  - `reveal {pid, view}`;
  - `twist {twist, skipped}`;
  - `imagine {view, sound, temp, touch}`;
  - `statement {text}`;
  - `feel {view, pid, feels[], text, none?, ctx}`: "How does this make you feel?", up to 3 of the 16 words in `DC.FEELS` plus optional own words; `none` for "Nothing much". `ctx` is `read` (after "Still there?"), `drawing`, `revisit` (Then & now) or `study`. Why quotes it back; the reveal, Then & now, Study, the Notebook and the Taste tab's Feelings readout (from 5 looks) show it, and the `f-*` insights use it.
- `pair` has `pick` (−2..2, negative = A, 0 = toss-up), `win` (view id or null), `margin` (0–2), and `lens` ("what tipped it").
- `day` has `insight` and `insightText`.

The session lives in `localStorage["dailycrit.v4.session"]`.

### Insights

The close card shows one observation a day, never repeating a template within 7 days. Templates come from two places:

- **`src/app/insights_base.js`** (built in). These get `ctx = {day, m, today, events, L, fmt, lensName, name, revealed, topLens, topAxis}`, where:
  - `m` is the model from `model.js` (pulses, canon, lean, placement, consistency, independence, blindness, slow, exposure, articulation, feels, feelCount, feelReads (each feel joined to that look's settled Pulse and Why lenses), n);
  - `m.lean` is where he leans on the five axes, worked out only when asked for. Each building gets one score: its blind ratings against the ratings around them, plus its pairs. All five axes are fitted together, with region, housing, worship and period held level, and the scores are then shuffled across the buildings. An axis is `claimed` only when it beats the strongest axis in at least 98% of shuffles, from 20 buildings or more. No other template may claim an axis lean;
  - `today` holds today's `blind`, `still`, `reveal`, `latency`, `known`, `flash`, `feel` and `ids`.
- **`src/insights.js`** (optional). It is used through its own `buildInsightCtx`. The engine passes it the log translated to its conventions: first-sight is `ctx:"first"` with `ms` and `knew`, and the settled Pulse is `ctx:"blind"`.

Each template is `{id, guard(ctx), text(ctx), refs(ctx) or why(ctx)}`, and `refs`/`why` return event ids for "Why does the app think this?".

## On-device checklist (15 minutes, iPhone)

1. Open the GitHub Pages link in Safari, tap Share > Add to Home Screen, and play from the Home Screen icon from now on. Its saved progress is separate from Safari's.
2. Play one full day. The main button should always be visible without scrolling, and photos shouldn't flicker when you tap chips.
3. Turn on airplane mode, close the app and reopen it. It should still load.
4. Settings > Back up progress: the share sheet should open, and "Save to Files" should work.
5. Settings > Import that file: it should report 0 events added (nothing duplicated).
6. Optional: open dist/daily-crit-phone.html from Files. If it says progress can't be saved there, use the Home Screen app as your main copy.

## Periodic Taste Study

Open **Study → Start Taste Study** anytime. Rate up to 30 anonymous alternate views. After six responses you can compare early. Up to three pairs of positively rated photographs invite you to consider which place you would visit, design or miss. Reflections are optional. Pause and resume in the same browser.

Completed studies appear in **Study → Past studies** and travel with normal backups. They leave daily scheduling and scores unchanged. The 90-day return date is a suggestion. Each new study brings back up to six previous photographs for direct comparison, and other views can recur by chance. Run `node tools/test_taste_study.js` to check study history and isolation.

## The weekly drawing

**Study → Draw** sets up 30 to 45 minutes on paper: one decision from a building met this week (your own words, pins and principles come first) and one small brief. Draw three answers before judging any, mark the strongest, and write one line on what it costs. A photo of the sheet is optional. Drafts survive a reload. After 28 days the drawing comes back with the brief and photo only; answer what works, what it costs and what to redraw, then see both days side by side, turn it into a principle or draw it again. From the third session of a week without a drawing, the close card carries one line about it, and **Not this week** hides it until Monday.

Drawings stay out of the taste profile, pairs and insights. Photos sit in the same IndexedDB store as finds, under `draw:` keys, and travel only in **Back up with photos**. Briefs live in `src/briefs.json`: `id`, `title`, `site`, `need`, `constraint`, `size`, `draw`, `lenses` (for matching) and `level` (1 to 3). The build checks them.

## The six-week check

**Study → Drawings and six-week check** holds a ten-minute critique of an unnamed building and a 45-minute sketch, both put away for 42 days. **Note a decision** logs real design decisions that changed, and which principle or building they came from. After six weeks you repeat both, then show an experienced architect two pairs marked X and Y, on screen, printed or as one saved HTML file with no dates. Three or more traced decisions and a preference for the later work means keep going; one or none means cut to once a week and draw instead; anything else means adjust. It is a personal check, not proof.

Event kinds: `drawing`, `drawing-back`, `drawing-del`, `check`, `checkmark`, `checkstop`, `decision` (validated in `store.js`). Run `node tools/test_drawing.js` and `python3 tools/test_drawing_app.py`.

## Continue the critique

After a completed daily read or from a revealed building in Study, choose **Continue the critique**. Four local prompts explore one detail, a changed setting and different users. Open **Continue in ChatGPT** to review and copy a brief with your observations and current principles. Paste it manually if you want a conversation. The app sends nothing to a model.

Use **Record an idea** or **Record outcome** to save an observation, propose a principle, or test an existing one. **Notebook → Principles** shows dated evidence across versions. Counts distinguish individual assessments from distinct projects. Unresolved observations stay open. Sunday review uses current versions. Drafts resume in the same browser. Completed critiques and versions travel in the standard backup. Run `node tools/test_dialogue.js` to check this workflow.
