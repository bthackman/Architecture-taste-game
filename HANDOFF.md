# Handoff: taste game redesign

Updated: 2027-01-01. Read this first if you are picking the work up.

## After every critique · Obsidian

End each architectural critique with a ready-to-paste Markdown entry and this reminder.

> Save this entry in Obsidian → Daily-Crit.md → Critique log.

- Start with `### YYYY-MM-DD · Project`. Keep the player’s reaction, a specific design decision and its effect, an alternative considered, and a next sketch or test.
- Where relevant, link a working principle and record whether the project supports it, challenges it, depends on context or leaves the question open. Preserve earlier wording when revising a principle.
- The player pastes the entry into their private vault. Copying a brief or saving a browser session does not sync it to Obsidian. Use the game’s JSON backup for restoring the app.
- Keep the vault path, private notes, photos and personal exports out of GitHub.

## Library drop 2027-01 (monthly task, 2027-01-01)
- +9 precedents, all `drop: "2027-01"`, none Canadian (library 96, 47 Canadian = 48%): vennesla (Helen & Hard, Norway), kuokkala (OOPEAA, Finland), butaro (MASS, Rwanda), quintamonroy (ELEMENTAL, Chile), farmingkg (VTN, Vietnam), juvet (Jensen & Skodvin, Norway), tourbp (Druot, Lacaton & Vassal, Paris), teleton (Gabinete de Arquitectura, Paraguay), ravenwood (Salmela, Minnesota; the third Salmela work).
- 6 of 9 open on an interior; every one has 6–7 views with a plan, section or drawing except ravenwood (no drawings published).
- Photos from ArchDaily, lacatonvassal.com and salmelaarchitect.com. Blur boxes hide a sign on teleton/teleton_2 and the JSA title block on juvet_p1/juvet_s1.
- ravenwood has no `consequence` (no sourced cost, trouble or winter fact found). Kuokkala's cost is a 2009 estimate (Yle).
- Tests: test_all.sh all ok; sim_taste PASS. Phone file 13.9 MB of the 14 MB budget; more alternates were pushed out.

## v5.0 (2026-12-28, from the effectiveness study, issues #4 to #10)
- Includes PR #3 (v4.4). New modules: `src/app/drawing.js` + `src/briefs.json`, `src/app/walls.js` + `src/walls.json`.
- Taste lean: `m.lean` (`DC.leanFit` in model.js) replaces `m.axes`. After growing the library run `node tools/sim_taste.js` (about 2 minutes): no-taste players must stay at or under 5%.
- Library: 87 buildings (47 Canadian, 17 Prairie), optional sourced `consequence` field. Library is now over half Canadian, so the next drops can favour work from elsewhere.
- Tests: `tools/test_all.sh --chrome /path/to/chrome` runs every suite at once.
- Still open: #7 is the player's six-week check (hold new features during it), #11 a second person's crit by hand. Not verified: a real iPhone (camera, share sheet, print, storage). The wall sections and the newest facts are Claude's drafts from cited sources.
- The phone file is at its 14 MB budget; each new building pushes out another alternate photo. Pages is the main copy.

## State: v4.0 shipped to main
- Research: research/1-rubin.md, 2-library.md/.json (124 candidates), 4-academic.md
- Design: research/3-game-design.md (spec), research/5-review.md (spec review), PLAN.md (authoritative v4.0 decisions)
- Build review: research/6-build-review.md (all code issues fixed; content items m8-m11 partly open)
- Library: 60 precedents, 134 views, 48% Canadian, 8 Prairie, 12 divisive; every precedent has subtract moves and sources
- Tests: `python3 tools/test_app.py` (63 checks, headless Chromium), `node tools/test_insights.js`
- Outputs: index.html + sw.js + manifest (GitHub Pages), dist/daily-crit-phone.html (7.6 MB single file)

## v4.1 (2026-12-20, from Benjamin's first play)
- Gut check (first sight, quiet look, Still there?, new Feel step "How does this make you feel?") stays on ONE hero photo; from Why on, a swipeable photo strip (precedent-study style). 317 views, every building 4+; subtract.moveViews links moves to photos.
- "My take": Claude's first-person crit (`take`) shown after he responds.
- Environment network is now unrestricted (he approved), so photos can come from architects' sites, ArchDaily, Divisare etc. Avoid Wikimedia (rate-limits this container). He doesn't care about citations; a simple credit is enough.
- Personal results belong in the private Obsidian journal. See the handoff above.

## v4.2 (2026-12-20, from the outside review "Daily crit vs. other taste games")
Benjamin: the 3-minute limit is loose; early design phase; build the best prototype.
- Plan + amendments from an independent pre-build review: research/7-v42-plan.md.
- Built: evidence pins on Why; Your finds (bring your own, back blind after 21 days, IndexedDB photos, export with photos); Your move + Spot the edit on 12 elevations (src/elevations.json, after the reveal, never scored); per-step session timing on the Taste tab.
- Library: +12 precedents (72 total, 44% Canadian, 10 Prairie): chicken, pierre, ruinsstudio (NB: Lily Jencks / Nathanael Dorent, not Salmela), bregenz, moriyamahouse, remai, qaumajuq, twohulls, brion, saynatsalo, savoye, baiturrouf. Five have no drawing yet (bregenz, moriyamahouse, qaumajuq, brion, savoye).
- An independent post-build review found 1 high, 2 medium and 4 low issues; all fixed (two-step photo backup for iOS share activation, no deleting the find being played, photo-loading state and replan, IDB timeout, expression guard, paint key, drill-skip guard).
- Tests: 234+ checks; `python3 tools/test_app.py --only v42` runs the v4.2 set alone. Python Playwright may need `pip install playwright` (Chromium at /opt/pw-browsers).
- Monthly library task prompt now points at this repo (src/library, build.py, tests, PR to main).

## Combined v4.2 (PR 1 + PR 2)
- PR 2's v4.2 is the base. Ported from PR 1: an optional Pulse when saving a find (`find.p`), compared with the blind Pulse on its return, and "Still a keeper?" on the find's reveal (`findkeep` event, shown on the find's Study page).

## Open / next
1. Benjamin turns on GitHub Pages (Settings > Pages > Deploy from branch: main, / root) and runs the on-device checklist in README.
2. Not verified here: iOS service worker, Home Screen storage, share-sheet export, layout on a real phone.
3. Deferred per PLAN.md item 12: reception twist, Jury day, sequences, hotspots, Bradley-Terry canon (~150 pairs), calibration, drift, field notes, crit sheet, 180-day revisits, "Your move", blind self-crit, go-see-it list.
4. Library growth: 64 candidates left in research/2-library.json; unfinished drafts in src/library/_pending and tools/drafts (remai, qaumajuq, pompidou, eames, brion, bregenz, moriyamahouse, saynatsalo). canadianarchitect.com and kpmb.com were blocked by the proxy when last tried. Monthly drops use `drop: "YYYY-MM"`.
5. Still a gap: a third Salmela work. Next ideas from the review: adaptive Place-it tolerance, calibration with his mentor (or public polls), predict-the-public round, more elevations (Sydney, Salk, Fallingwater, Säynätsalo were left out for lack of reliable figures).
