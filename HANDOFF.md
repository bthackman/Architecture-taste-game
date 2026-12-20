# Handoff: taste game redesign

Updated: 2026-12-20 (America/Edmonton). Read this first if you are picking the work up.

## State: v4.0 shipped to main
- Research: research/1-rubin.md, 2-library.md/.json (124 candidates), 4-academic.md
- Design: research/3-game-design.md (spec), research/5-review.md (spec review), PLAN.md (authoritative v4.0 decisions)
- Build review: research/6-build-review.md (all code issues fixed; content items m8-m11 partly open)
- Library: 60 precedents, 134 views, 48% Canadian, 8 Prairie, 12 divisive; every precedent has subtract moves and sources
- Tests: `python3 tools/test_app.py` (176 checks, headless Chromium), `node tools/test_insights.js`
- Outputs: index.html + sw.js + manifest (GitHub Pages), dist/daily-crit-phone.html (7.6 MB single file)

## v4.1 (2026-12-20, from Benjamin's first play)
- Gut check (first sight, quiet look, Still there?, new Feel step "How does this make you feel?") stays on ONE hero photo; from Why on, a swipeable photo strip (precedent-study style). 317 views, every building 4+; subtract.moveViews links moves to photos.
- "My take": Claude's first-person crit (`take`) shown after he responds.
- Environment network is now unrestricted (he approved), so photos can come from architects' sites, ArchDaily, Divisare etc. Avoid Wikimedia (rate-limits this container). He doesn't care about citations; a simple credit is enough.
- Later idea (after testing): push his results to GitHub automatically.

## v4.2 (2026-12-20, from the comparable-games review)
- **Point at the evidence** (Visual Thinking Strategies: "what do you see that makes you say that?"): on Why, a tap on the photo strip pins the newest lens there (one mark per lens, any view). Logged as `marks:[{lens, vid, x, y}]` on the `why` event; shown on the reveal gallery. Marks are drawn after paint (`DC.ui.marksDraw`), not in the gallery HTML, so chip taps still keep the decoded images.
- **Bring your own** (`src/app/finds.js`): Study > "Bring a building" saves a photo (800 px JPEG in the event log), an optional name, note, link and Pulse as a `find` event. After 21 days it comes back as its own daily step after the read: blind Pulse, lenses + words, then his old note, then vs now, "Still a keeper?" (`findback` event). Study lists finds once they have come back; waiting ones are only counted. Watch localStorage size if he saves many (each ~60-120 KB).
- Next from the review: "your move" drills (KernType style: place an element on an elevation, then see the architect's choice), spot-the-edit on drawings, adaptive Place-it, mentor calibration, predict the public.

## Open / next
1. Benjamin turns on GitHub Pages (Settings > Pages > Deploy from branch: main, / root) and runs the on-device checklist in README.
2. Not verified here: iOS service worker, Home Screen storage, share-sheet export, layout on a real phone.
3. Deferred per PLAN.md item 12: reception twist, Jury day, sequences, hotspots, Bradley-Terry canon (~150 pairs), calibration, drift, field notes, crit sheet, 180-day revisits, "Your move", blind self-crit, go-see-it list.
4. Library growth: 64 candidates left in research/2-library.json; unfinished drafts in src/library/_pending and tools/drafts (remai, qaumajuq, pompidou, eames, brion, bregenz, moriyamahouse, saynatsalo). canadianarchitect.com and kpmb.com were blocked by the proxy when last tried. Monthly drops use `drop: "YYYY-MM"`.
5. The monthly scheduled library update task was written for v3 paths (/mnt/project-files/game/v2); it should be pointed at this repo's src/library + build.py.
