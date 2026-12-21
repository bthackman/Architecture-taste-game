# Daily crit v4.2 plan: learning from the outside review

2026-12-20. Source: "Daily crit vs. other taste games: a third-party review" (Claude Doc, https://claude.ai/artifact/Qqaa1LEVmK6jFHWDTFtN5f). Benjamin: "lets incorporate some of this learning - 3 minute limit is very loose. we are still in the super early design phase ... right now its just to build the best prototype." So session length is no longer a hard constraint; richness wins, but every new step stays optional or skippable.

Core rule unchanged: taste is his to discover. No grades on preference. Where an architect's choice is shown, it is "what they did", never "the answer".

## 1. "What do you see that makes you say that?" (evidence pins)
VTS question. On the Why step, once at least one lens is chosen, the photo strip becomes tappable: a tap drops a pin for the active lens on that view (one pin per lens; tapping again moves it; a small row of his chosen lenses picks which lens is active, defaulting to the first lens without a pin). Optional: Next does not require pins.
- Stored on the `why` event: `pins: [{lens, vid, x, y}]` (x, y in 0..1 of the image).
- Swipe still works (pins are placed on click, not on drag). The full-screen viewer stays available from Study, not on Why.
- Reveal: his pins are drawn on the gallery slides (in the "you" colour, labelled with the lens), so his evidence sits next to Claude's notes for the same view.
- Study: pins drawn too. Taste tab: "Where your eye goes": count of pins by view type (wide, interior, detail, drawing) and by lens.

## 2. Bring your own ("Finds")
Goodspeed / Are.na: curation drifts into borrowed taste; the antidote is that his own finds come back blind.
- Study tab gets "Your finds": Add a find = photo (camera or library), optional name, architect, year, place, and "What caught you?" (one line). Photo is downscaled in-browser to 1280 px JPEG q0.8.
- Storage: metadata as a `find` event in the log (so export/import carry it). Image bytes in IndexedDB (`dailycrit-finds`), falling back to localStorage at 800 px q0.6 if IDB is missing. Export includes find images as data URLs under `finds` (import restores them). Delete = a `find-del` event + drop the blob.
- Return blind: a find becomes due 21 days after capture. On a non-Saturday day with a due find, the day's read is the find (oldest first, at most one find every 3 days so the library still flows). It plays the normal gut check (first sight, quiet look, still there, feel), Why with pins, and one twist from essence / imagine / filter. Place it is skipped. Reveal shows his own capture note ("When you saved it: ...") and the name he typed, and asks the re-Pulse; no Claude take.
- Implementation: finds are registered at boot into `DC.lib.byId / view / pidOf` and `IMG` (object URLs), but NOT into `L.all` / `L.live`, so pairs, the sort and the library scheduler never pick them by accident. Pid prefix `f_`. Model and Taste must tolerate a precedent with no `ax`, region or year.

## 3. "Your move" twist (KernType: do it, then see the master)
- `src/elevations.json`: simple vector elevations for ~12 precedents, each with one adjustable parameter (e.g. Farnsworth floor height above the meadow, Savoye strip-window height, Exeter window widths, Robie eave overhang, Seagram setback/plaza, Pantheon portico height vs drum). Coordinates in metres; element coordinates may be expressions in `v` (the parameter).
- Twist "Your move": he drags a slider (range input) and the drawing redraws live; "Set" reveals the built value as a dashed ghost overlay plus a two-sentence "what they did and why". Then: "Yours or theirs?" chips (mine / theirs / can't choose). The difference is stated plainly ("you set it 0.6 m lower") with no score.
- Twist weight is high (x3) when the read building has an elevation, absent otherwise. Also in Study as a drill on any revealed building with an elevation.

## 4. Spot the edit (Can't Unsee, without "correct")
- Same elevation data: A and B, one is as built, the other has the parameter moved by `edit.delta`. Ask "Which do you prefer?" (5-point like pairs). Reveal which is as built, then "Did knowing change it?". Lives in Study as a drill, and as a twist alternative to Your move (never both in one day).

## 5. Measure the session
- Each phase's duration is recorded (`day` event gets `phases: {first, quiet, still, feel, why, twist, place, reveal, pair, ...}` in seconds).
- Taste tab: median and 90th percentile session length, and the slowest step on average. No target shown; it's information for the two of us.

## 6. Library
Batch of 12 merged (72 precedents). Note: "Ruins Studio" turned out to be Lily Jencks / Nathanael Dorent, not Salmela; kept as a good divisive entry. A third Salmela is still a gap.

## Not now
Adaptive Place-it tolerance, mentor calibration, predict-the-public: next round.

## Tests to add
Pins logged and shown at reveal; a find can be added (via a test hook with a generated image), comes back blind after 21 simulated days with no name in the DOM before reveal; Your move logs value and choice; spot-the-edit logs pick and as-built side; day event has phases; 365-day sim still passes with finds present.

## Amendments after the independent pre-build review (these win)
1. **Finds stay out of the model.** Find Pulses use their own ctx (`find`, `find-still`, `find-reveal`); `DC.model` routes `f_` pids to `m.finds` only, never canon, consistency, blindness, slow burn, independence, exposure, flash or Then & now. Insights and extCtx must skip them. Reveal for a find never prints undefined fields.
2. **Your move and Spot the edit come AFTER the reveal**, never before (an elevation can name the building and the built ghost would frame the master as the answer before the scored Place it). Daily: an optional "Your move" step right after the re-Pulse when the building has an elevation (skippable). Study: both drills on any revealed building with an elevation. Never tally "matched the architect"; at most describe the direction of his lean ("you tend to set things lower than built"). Built values are marked "approx." where the data says so.
3. **Find images live in IndexedDB only** (stored as data-URL strings, DB reopened per transaction). No localStorage image fallback. Without IndexedDB (e.g. the phone file opened from Files) Finds says photos can't be kept here and suggests the Home Screen app.
4. **Sync registration**: find metadata comes from `find` events at boot (before the model/plan/ensureSession), with a placeholder image swapped for the IDB image when it loads. The plan depends only on events (plus a sync "photo present" set in a small localStorage key) so the schedule stays deterministic and tools/sim_schedule.js can inject fake finds (sim checks: finds at least 3 days apart, never Saturday, twist in essence/imagine/filter).
5. **Export**: "Back up progress" stays events-only (default). "Back up with photos" adds `finds:{fid:dataURL}` re-encoded at 1024 px q0.7; import restores them. cleanEvent validates `find`, `find-del`, and `pins` (0..1 numbers, known lens).
6. **Pins**: Why gallery uses noopen + a `pin` act; x/y from the `<img>` rect (object-fit letterboxing); ignore clicks while the strip is still settling after a swipe; re-render pins in place so the strip keeps its position. Neutral styling at the reveal, never overlap/distance with Claude's notes.
7. **Phase timing** counts visible time only (pause on visibilitychange), caps each phase at 10 min, and is saved in the session as it goes (so abandoned sessions keep it), logged on the `day` event.
