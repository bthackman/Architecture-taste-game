# 6. Independent review of the v4.0 build

Reviewer: independent third party (didn't build it), 2026-12-19. Branch `v4`. I read PLAN.md, research/5-review.md, README.md and all of `src/`, `build.py` and `sw.js`. I ran the build and both test suites. I played the game in headless Chrome at 375×667 (light), 390×844 (dark) and 1280×800 (light): the first-run sort, then days 1, 2, 7 (Sun), 8, 13 (Sat), 14 (Sun), 22 and 62 (Sat) of simulated play, plus every tab. I also tested a realistic paced session, import edge cases, the 04:00 rollover, the service worker offline, and the phone file from `file://`. I spot-checked 10 precedents against their photos. No code was changed. My build stamp was reverted, so the working tree is clean apart from this file and `research/shots/`.

## Verdict: ship after a short fix pass (about half a day)

The loop is right and solid:
- first-sight Pulse with latency and "I know this";
- quiet look, "Still there?", Why, one twist, Place it;
- a reveal capped at 90 words, with the re-Pulse unset and a tick at the blind value;
- Flash, Then & now and the 5-point pair;
- a close card with "why does the app think this?", month dots, a Tomorrow line and a hard stop.

It runs without JS errors on normal paths. No building name or architect leaked into DOM text, alt, title, aria or href before the reveal in any state I reached. Images use hashed names. Export, import and v2 import round-trip. Resume works. The service worker serves offline and prefetches the next days. The phone file opens from `file://` in 0.2 s, at 6.4 MB.

The test suite passes (45/45), and `test_insights.js` passes (35 templates, 57 pairs).

What keeps it from a clean sign-off:
- one data-corruption path, where a bad import permanently breaks Notebook;
- one lost-building path: an abandoned session after the 04:00 rollover;
- one visible content bug on every reveal of 17 buildings (`yearNote` printed as the year);
- one copy/statistics bug that undercuts the "honest baseline" promise (the region chance is shown as 1 in 8, but the library is 48 % Canadian);
- on the "older iPhone" target, the primary button sits below the fold at Place it on every day.

None of these is structural.

## Test results

| Check | Result |
|---|---|
| `python3 build.py` | OK: 60 precedents (29 Canadian, 8 Prairie, 12 divisive), 134 views, 31 with 2+ views, 11 with drawings (17 drawing views), 57 glossary pairs; index.html 417 KB, phone file 6.4 MB |
| `tools/test_app.py` | 45/45 pass (needs the `--chrome /usr/bin/google-chrome` flag here, because the bundled Playwright browser is missing) |
| `node tools/test_insights.js` | pass |
| JS errors during play (3 viewports × 9 days + tabs) | none. The only console error is `/favicon.ico` 404 |
| Name leak before reveal (full name or architect, all attributes) | none found |
| Offline after one session (SW) | page and next-day image served offline; `dc-img-v1` held 8 prefetched images |
| Import garbage, `{}`, `[]`, null events, events without id | rejected or counted as bad, as expected |
| Import of an event **without `day`** | **accepted, then Notebook crashes on every render (persisted)**. See B1 |
| HTML in imported text | escaped (no XSS) |

**Session length and taps.** A scripted session with modest reading pauses (1.5 s per Pulse, 6 s on Why, 25 s on the reveal, 8 s on the pair reveal, plus the 15 s quiet look) logged `day.secs = 75` with 16 taps.

Taps by day type:

| Day type | Taps |
|---|---|
| Plain day | 16 (2 lenses + 1 opposite) |
| Flash day | 19–20 |
| Then & now + Flash | 22 |

A real reader will take about 2:30–3:30: about 90 words of reveal, typing a why, and portrait images that need scrolling. That is inside the plan's ≤3:30 median, but days with Then & now plus Flash will push past it. The tap count is still the "19–24" the earlier review warned about. The fix it suggested, the one-tap 5-point pair, is in. Collapsing the Still/Next tap is the next cheapest saving (see M5).

## Issues, ranked

### Blocker

**B1. A malformed imported event permanently breaks Notebook (and any `fmtDay` caller).**
- **Where:** `src/app/store.js:130` (`DC.mergeEvents`) only checks `id`, `k` and `t`. An event with no `day` is stored. Then `DC.fmtDay(undefined)` throws in `src/app/util.js:72`, called from `tabs.js:137`. Notebook renders blank on every load until a reset.
- **Reproduced:** import `{"v":4,"events":[{"id":"nodaynoday","k":"why","t":"2027-01-01T00:00:00Z","text":"hi"}]}`.
- **Fix:**
  - In `mergeEvents`, require `typeof e.day==='string' && /^\d{4}-\d\d-\d\d$/.test(e.day)`. Otherwise derive it from `t`, or count the event as `bad`.
  - Also require `typeof e.p==='number'` for `k==='pulse'`.
  - Make `fmtDay` defensive: `if(!day) return ''`.

### Major

**M1. `yearNote` is printed where the year should be.**
- **Where:** `session.js:239`, `session.js:244`, `session.js:304`, `tabs.js:14`, `tabs.js:31`.
- **Effect:** 17 precedents have prose `yearNote`s. The reveal label becomes "ÉTIENNE GABOURY AND DENIS LUSSIER · THE 1906 CATHEDRAL BURNED IN JULY 1968; THE NEW CHURCH WAS BUILT …" in caps. The place line reads "The 1906 cathedral burned … — you said 1970s". The same text fills the pair reveal and the Study cards. See `research/shots/05-reveal-yearnote-bug-375.jpg` and `06-pair-reveal-yearnote-375.jpg`.
- **Fix:** always print `p.year` in labels and the place line. Show `yearNote` once, as a small muted line under the place line on the reveal and in Study only.

**M2. An abandoned session after 04:00 loses the building.**
- **Where:** `main.js:136-151` (`ensureSession`) rejects a saved session whose `day` ≠ today. If he starts at 03:50, or stops halfway and comes back tomorrow, the blind Pulse is already logged. `model.js:16` then marks the precedent `read`, but it is never revealed.
- **Consequences:**
  - The scheduler won't pick it again until the whole library is read.
  - It never enters Study or the canon.
  - The 7-day Flash still fires on it, showing "a building you haven't met by name yet".
- **Reproduced:** start at 03:50, reload at 04:10. One orphan blind Pulse is left, and a new session starts.
- **Fix (either):**
  - On boot, if the saved session is a daily one with `i>0 && !closed` from an earlier day, resume it. This is what `rollover()` already does in memory, at `main.js:226`.
  - Or, in `model.js`, count `read` only for blind Pulses that have a matching `reveal` event, so orphans are re-queued.

**M3. The Placement chance baseline is wrong for this library.**
- **Where:** `tabs.js:76` says chance would "name the region about 1 time in 8". `insights.js` `place-region-rate` (around line 452) uses `binomTail(k, n, 1/8)` and "Picking at random among the 8 regions would average n/8".
- **Why it's wrong:** 29 of 60 buildings (48 %) are Canadian. Always tapping "Canada" scores about 50 % and reads as "well above chance". The "about 40 years" decade baseline is also hard-coded.
- **Fix:** compute both baselines from the live library. The region baseline is the best constant guess, `max(share of a region)`, or Σ share² for random guessing in proportion. The decade baseline is the median error of always guessing the library's median decade. Show the higher bar.

**M4. Insight copy bugs that read as broken.**
- **Where:** `insights.js:81`. `chance()` returns "more often than not", and every template appends "of the time". That yields "turns up by chance more often than not of the time". I saw it on the close card on day 2 (`07-close-grammar-bug-375.jpg`) and in `early-pair-vs-pulse`. **Fix:** return `'more than half'`.
- **Where:** `insights.js:436-439`, `pattern-inside-out`. It says "Inside or out makes little difference to you so far" for gaps of 1.0–1.2 steps (interior −0.4 vs exterior +0.8). That is a claim of no effect from underpowered data. **Fix:** say "Too early to say whether inside or out matters" when `p>0.15`. Keep "little difference" only for `|gap|<0.3` with n≥15 each.
- **Where:** `insights.js:332`, `early-pair-vs-pulse`. It says "your reads mostly agree" at exactly chance (4 of 8). **Fix:** gate on `p<=0.2`.
- **Where:** `insights.js:101`, `ptype`. It produced "housings averaged +1.3". **Fix:** add `housing` (and other mass nouns: `infrastructure`, `worship`) to `ADJ_TYPES`, or map them to "housing projects".

**M5. On a 375×667 phone the primary button is below the fold on the key steps.**
- I measured the bottom of `#next` against the viewport minus the 56 px tab bar over 9 days:
  - Place it: below the fold **9/9** days;
  - Still there?: 5/9 (portrait images);
  - Twist: 4/9;
  - the first-sight "I know this" chip: below the fold on a portrait drawing.
- Safari's own toolbars make it worse on a real device.
- At 390×844 it is fine apart from the reveal, which is expected to scroll.
- `.stage img{max-height:56vh}` (`template.html:54`) is applied to every step. `.stage.short` only caps at 36vh, which doesn't bite on landscape photos, so the photo never yields.
- See `04-place-next-below-fold-375.jpg` and `08-saturday-portrait-drawing-375.jpg`.
- **Fix:**
  - After first sight, use `max-height:34vh` on Why, Twist and Place (and `.stage.short{max-height:30vh}`).
  - On Place, make the decade row a true single-line scroller. `.scroller` needs `flex-wrap:nowrap`; it currently wraps to 4 rows because `.chips` sets `flex-wrap:wrap`.
  - Optionally make the Next/Reveal row `position:sticky; bottom:calc(var(--tabh) + var(--safeb))` on session steps.
  - Optionally fold "Still there?" into one tap: tapping any Pulse cell advances, and Next stays only for "unchanged".

**M6. Subtract almost always falls back to the photo ring, which the review asked to avoid.**
- Only 3 of 60 precedents have `subtract.moves`, so about 95 % of Subtract days are "tap the thing you'd remove" on a photo (`10-subtract-ring-dark-390.jpg`). Review §6: architects subtract *moves*, not the parked car.
- **Fix:**
  - Content: write 3–4 design-move chips for at least the 30 precedents most likely to be read first. That is about 2 hours of drafting.
  - Until then, lower `DC.TWIST_W.subtract` to about 0.3 when the precedent has no moves (`schedule.js:117`, `schedule.js:174`).

**M7. The Sunday look-back sits mid-read and shows no pictures.**
- It replaces the twist between Why and Place. Today's blind photo sits above three of last week's whys, which carry names but no images (`09-sunday-lookback-375.jpg`). That is visually confusing, and it interrupts the blind read.
- **Fix:** move the look-back to after the pair on Sundays, as its own step before Close. Give each item a 72 px thumbnail (`DC.ui.img(view)`). Sunday then still gets a normal twist.

**M8. The whole screen re-renders on every chip tap, including the `<img>`.**
- **Where:** `DC.render` (`main.js:119`) is called by every `DC.act.*` (`lens`, `opp`, `dec`, `reg`, `im`, `tip` …). It rebuilds `#app.innerHTML`, recreating the photo.
- **Effect:** in the phone file each `src` is a 100–200 KB data URI that is re-parsed and re-decoded per tap. On an older iPhone that risks image flashing, lag, and memory pressure in the 6.4 MB file.
- **Fix:** render the stage once per phase, and re-render only `.sheet` for in-phase actions. For example, `DC.renderSheet()`, which replaces `app.querySelector('.sheet').innerHTML`.
- **Verify on device.** I can't test iOS here.

### Minor

- **m1. The Saturday drawing uses up the building's first sight.** `schedule.js:131-136` picks drawings of unread precedents. The drawing's blind Pulse becomes the building's `rec.blind`, so its hero photo is never read blind, and its Flash repeats the drawing. **Fix:** prefer drawings of precedents already revealed, or log the drawing Pulse as `ctx:'drawing'`, outside `read` and the canon.
- **m2. Pairs and the sort spend first sight too.** Unrevealed buildings appear in pairs (`pools[2]`, `schedule.js:231`) using possibly the hero view. In the phone file the sort uses heroes, because no alternates exist. **Fix:**
  - in pairs from the `free` pool, use non-hero views only;
  - in the phone build, inline one alternate view for the sort, or skip sort items whose only view is the hero.
- **m3. Canon order looks wrong.** It is sorted by the shrunk score but displays the raw mean, so "+1 · n 1" ranks below "+0.7 · n 3" (`tabs.js:67`, `12-taste-canon-375.jpg`). **Fix:** display `c.score` (labelled "shrunk") or both, e.g. "+0.3 (mean +1, n 1)".
- **m4. Latency resets if he taps "I know this" first.** `session.js:82` sets `DC.tmp.shown` on every render of the `first` phase. **Fix:** set it only if it is unset for this `S.salt`, and clear it on `go('quiet')`.
- **m5. Notebook shows raw codes.** "then & now" prints `more`, `same` and `lost` (`tabs.js:143`, `13-notebook-raw-change-375.jpg`). **Fix:** map these to "I see more", "I see differently", "same" and "lost interest".
- **m6. "Hidden repeat" at day 7 is the identical photo 6 days after it was named**, so Consistency partly measures memory, not taste. This is per plan. **Fix:** when an alternate exterior or interior view exists, use it at 7 days too, not only at 60 (`schedule.js:196`).
- **m7. After the sort, the Today tab returns to "A first sketch".** Coming back from Taste, Today shows the done card again. A second tap on Today silently starts the day (`main.js:188`). **Fix:** have the "See the sketch" button call `sortdone` first, then switch tab.
- **m8. Thirty-four of 60 precedents have no `sources`** (the migrated v3 set, plus `fogo`, `jacksonmeadow` and others). The reveal says "sources in Study" only when present, but the plan says facts are cited. **Fix:** add one or two sources per precedent in a content pass.
- **m9. Three drawings have a question but no answer** (`ccl_s1`, `halifaxlib_s1`, `studiobell_s1`). The reveal shows nothing for "The drawing". **Fix:** write the `a` field, or exclude views without `a` from the Saturday pool.
- **m10. A few "In this photo" notes describe things not in the frame:**
  - `thebend`: "wraps a courtyard open to the south" (the courtyard isn't visible) and the alt's "courtyard with young trees". Move these to `bf`.
  - `thoronet`: the alt says "short square tower"; the photo shows a tall pointed spire, and the apse isn't legible.
  - `jacksonmeadow`: the houses are blue and white, and the tower is mid-ground.
  - `sydneymodern`: "evening light" on a daytime shot.

  The other 6 I checked (`fogo`, `kiweki`, `sancarlino`, `coronation`, `brockcommons`, `bostoncityhall`) match well. Facts are plausible and credits are present.
- **m11. Some `alt_blind` text is nearly a giveaway:** `barcelona` ("A low pavilion … veined stone walls, beside a shallow reflecting pool"). It's acceptable, but "pavilion" could become "low building".
- **m12. Tap targets under 44 px:**
  - `.chip` is 40 px and `.chip.sm` is 36 px: lens filter, theme, quiet length, decade and region chips (`template.html:107-109`);
  - Notebook segment buttons are 40 px;
  - credit links are 33 px.

  **Fix:** `min-height:44px` on `.chip`, and 40 px on `.sm` with 6 px gaps. Add `touch-action:manipulation` on `button` to stop double-tap zoom during the 30 rapid sort taps.
- **m13. The image cache is never pruned.** `dc-img-v1` grows forever, and replaced photos keep their old hashes (`src/sw.js:4`). That is fine at 23 MB. **Fix:** on `activate`, delete entries not in the current manifest (pass the list in the SW build).
- **m14. The build stamp makes builds non-deterministic.** `ver` hashes HTML that includes `built` (`build.py:321-323`), so every build changes `sw.js` and evicts the page cache even with no changes. **Fix:** hash the HTML before inserting the timestamp.
- **m15. Settings → Photo credits puts every building name in the DOM**, though collapsed and labelled. It is fine, but a curious tap spoils the library. **Fix:** list only revealed buildings, plus "and N more, hidden until you meet them".

### Polish

- **p1.** Pair figcaptions "A" and "B" are white on bright sky or facades and nearly vanish (`11-pair-dark-390.jpg`). Add a small dark pill behind them.
- **p2.** Pair images are about 185×139 pt each at 375 px. Allow tap-to-enlarge, or stack vertically under 400 px. Comparing architecture at that size mostly compares photographs.
- **p3.** Sort pairs can match tight material `detail` crops, such as a wood-veneer panel against a stone arch (`15-desktop-detail-pair-1280.jpg`). Exclude `detail` from the sort and pairs unless both are `photoQ` 3.
- **p4.** The Study view carousel snaps the first figure flush to the screen edge, ignoring the 16 px padding (`16-study-carousel-edge-375.jpg`, `template.html:159`). Add `scroll-padding:0 16px`.
- **p5.** On desktop the sticky stage is cut about 6 px at the bottom: the header is 72 px, not the 66 px used in the `calc()` (`template.html` @media ≥900). Use a CSS variable for the header height.
- **p6.** The date appears twice on the Today screens, in the header and in the label. Drop it from one place.
- **p7.** Add `<link rel="icon" href="icon-192.png">` to fix the favicon 404.
- **p8.** The flash copy "Within one step: it held." is evaluative. Prefer "Within one step of last time."
- **p9.** The blurred inscription on `sancarlino` is a flat beige block. A stronger Gaussian blur would read as photo, not redaction.

## PLAN.md checklist

| # | Decision | Status | Notes |
|---|---|---|---|
| 1.1–1.2 | Begin; first-sight Pulse from second 0, latency, "I know this" | ✅ | latency reset bug (m4) |
| 1.3 | Quiet look 15 s, chrome fades, skip after 8 s | ✅ | |
| 1.4 | "Still there?", slow-burn signal | ✅ | Taste lists grew/cooled |
| 1.5 | Why: 8 lenses, max 3, one opposites row for the first lens, text, "can't say yet" | ✅ | |
| 1.6 | One twist from a weighted bag, no repeat two days running; Subtract chips, else ring | ◐ | ring fallback on 57/60 (M6) |
| 1.7 | Place it (the only scored item) | ✅ | baseline copy wrong (M3) |
| 1.8 | Reveal ≤ 90 words, rest behind "more"; re-Pulse unset, with tick | ✅ | `yearNote` bug (M1) |
| 1.9 | Flash at 7 and 60 (alternate view at 60) | ✅ | same photo at 7 (m6) |
| 1.10 | Pair: one 5-point tap, same view type, photoQ within 1, "what tipped it" 1 in 3, ≤ 50 words | ✅ | |
| 1.11 | Close: one insight + why-link, month dots, Tomorrow line, hard stop | ✅ | copy bugs (M4) |
| 2 | Saturday drawing / Sunday look-back; soft-weighted scheduler | ◐ | drawings run out after about 17 Saturdays (falls back cleanly); look-back placement (M7); drawing spends first sight (m1) |
| 3 | Flash 7/60, Then & now 21 (7 after "can't say"), max one of each a day | ✅ | 365-day sim passes |
| 4 | Canon = shrunk mean with n; playoff/BT deferred | ◐ | displays mean, not score (m3) |
| 5 | Taste tab: canon, axes, Placement, Consistency + chance, Independence, blindness, slow burn, exposure map, statement + draft, gating "n of N" | ✅ | |
| 6 | First-run sort (30 + 10) and 10–12 early-read templates | ✅ | 12 `early` plus 9 built-in early; about 6 fire right after the sort |
| 7 | About 56 opposites with definitions and sources; no tiers; chips vs own words counted apart; anchor thumbs | ✅ | 57 pairs, all sourced. A soft "generic word" observation exists (`vocab-generic`) but isn't a nudge |
| 8 | Flag a fact on the reveal → `correct` event | ✅ | button (no long-press) |
| 9 | Event log, session key, 8+ char ids, save-error notice, `persist()`, install hint, share → download → clipboard export, merge import, v2 import, v2 migration | ◐ | import validation (B1) |
| 10 | Pages + SW (versioned, network-first 3 s, cache-first images, 3-day prefetch), hashed images, phone file heroes 900/q62, no SW, storage notice | ✅ | cache pruning (m13); phone file has no drawings, so no Saturday drawings there (by design) |
| 11 | 35 + about 25 new; ≥10 Canadian; ≥4 Prairie; 2020–26 work; ≥6 divisive; pre-1900 spread; 2+ views on about 30; ≥10 drawings | ✅ | 60 / 29 / 8 / 10 / 12 / 5 pre-1900 / 31 / 11. `sources` missing on 34 (m8) |
| 12 | Deferred items left out with hooks | ✅ | `reception` on 7 precedents, unused |

## iOS 15–16 compatibility scan

- **JS:** no `.at()`, `structuredClone`, `Object.hasOwn`, `findLast`, `??=`, `||=`, regex lookbehind, top-level `await`, or class fields. `src/insights.js` uses `const`, arrows, spread, template literals and `flatMap`. All are fine on iOS 12+.
- **CSS:** no `:has`, `light-dark()`, `color-mix`, `dvh`, container queries or `text-wrap`. `inset` needs iOS 14.5; `aspect-ratio` and flex `gap` need iOS 15. All are OK.
- **APIs:**
  - `navigator.canShare({files})` needs iOS 15, and there is a fallback.
  - `MediaQueryList.addEventListener` is wrapped in `try`.
  - Clipboard after an async share rejection may need a user gesture on iOS. The code falls back to showing the text, which is good.
- **Unverifiable here; check on the device:**
  - 100vh with Safari toolbars (M5);
  - re-render image flashing (M8);
  - long-press on blind images. The `contextmenu` handler doesn't stop iOS's image preview, but names are hashed, so nothing leaks;
  - the phone file opened from Files: does the viewer keep localStorage? The app shows the warning when it can't.

## Screenshots (research/shots/)

| File | Shows |
|---|---|
| 01-welcome-375.jpg | First run, sort offer |
| 02-first-sight-375.jpg | First-sight Pulse |
| 03-why-375.jpg | Why |
| 04-place-next-below-fold-375.jpg | Place it: Reveal button below the fold (M5) |
| 05-reveal-yearnote-bug-375.jpg | `yearNote` in the label and place line (M1) |
| 06-pair-reveal-yearnote-375.jpg | `yearNote` in the pair reveal (M1) |
| 07-close-grammar-bug-375.jpg | "more often than not of the time" (M4) |
| 08-saturday-portrait-drawing-375.jpg | Portrait drawing pushes the controls down (M5) |
| 09-sunday-lookback-375.jpg | Look-back mid-read, no thumbnails (M7) |
| 10-subtract-ring-dark-390.jpg | Ring-fallback Subtract (M6), dark |
| 11-pair-dark-390.jpg | Pair, small images, faint A/B (p1, p2) |
| 12-taste-canon-375.jpg | Canon order vs displayed mean (m3) |
| 13-notebook-raw-change-375.jpg | Raw "more" in Then & now (m5) |
| 14-desktop-sort-1280.jpg | Desktop split layout |
| 15-desktop-detail-pair-1280.jpg | Material-detail pair (p3) |
| 16-study-carousel-edge-375.jpg | Carousel flush to the edge (p4) |

## Suggested fix order

1. B1
2. M1
3. M2
4. M3 and M4 (copy, about 30 min)
5. M5 (CSS, about 1 h)
6. M7
7. M6: down-weight now, write moves later
8. M8, then verify on device
9. minors as time allows

Then re-run `test_app.py`, adding cases for B1, M2 and M1: assert the place line starts with a 4-digit year. Then do Benjamin's 15-minute on-device check.
