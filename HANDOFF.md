# Handoff: taste game redesign

Updated: 2026-12-20 (America/Edmonton). Read this first if you are picking the work up.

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
- Later idea (after testing): push his results to GitHub automatically.

## Open / next
1. Benjamin turns on GitHub Pages (Settings > Pages > Deploy from branch: main, / root) and runs the on-device checklist in README.
2. Not verified here: iOS service worker, Home Screen storage, share-sheet export, layout on a real phone.
3. Deferred per PLAN.md item 12: reception twist, Jury day, sequences, hotspots, Bradley-Terry canon (~150 pairs), calibration, drift, field notes, crit sheet, 180-day revisits, "Your move", blind self-crit, go-see-it list.
4. Library growth: 64 candidates left in research/2-library.json; unfinished drafts in src/library/_pending and tools/drafts (remai, qaumajuq, pompidou, eames, brion, bregenz, moriyamahouse, saynatsalo). canadianarchitect.com and kpmb.com were blocked by the proxy when last tried. Monthly drops use `drop: "YYYY-MM"`.
5. The monthly scheduled library update task was written for v3 paths (/mnt/project-files/game/v2); it should be pointed at this repo's src/library + build.py.
