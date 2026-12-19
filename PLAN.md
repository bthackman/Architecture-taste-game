# Daily crit v4: build plan

Orchestrator's plan, 2026-12-19. It merges the design spec (`research/3-game-design.md`, "the spec") with the independent review (`research/5-review.md`, "the review"). **Where they differ, this file wins. Where this file is silent, follow the spec.** Research behind both: `research/1-rubin.md`, `research/4-academic.md`, `research/2-library.md`.

## What v4.0 is

A calm, editorial, phone-first daily game (median 3:30 or less including reading) in which Benjamin discovers and puts words to his own architectural taste. There are no grades on preference. The only scored item is the place-it guess (decade and region). Progress is shown as descriptions of his own data against his past self, each with a chance baseline. There are no up/down arrows on preference signals.

## Decisions (spec, as amended by the review)

1. **Session order** (amends spec §2):
   1. Begin.
   2. **First-sight Pulse**: the image appears with the 7-step row from second 0, and its latency is recorded. The sheet has an **"I know this"** chip.
   3. Quiet look (15 s by default; the chrome fades; tap to skip after 8 s).
   4. "Still there?": re-adjust the Pulse or leave it. The difference from the first-sight Pulse is the **slow-burn** signal.
   5. Why: 8 lens chips (max 3). One opposites row shows for the first chosen lens. Optional text and "I can't say yet".
   6. **One twist** from a weighted bag: Subtract (precedent design-move chips if present, else a ring on the image), Essence in six, Filter, or Imagine being there (sound, temperature, touch chips). Never the same twist two days running.
   7. Place it (decade dial plus region chips; the only scored item).
   8. Reveal: **at most 90 visible words**, with the rest behind "more". The re-Pulse starts **unset**, with a faint tick at the blind value.
   9. Flash, when due: a hidden repeat at day 7, and an alternate view at day 60 if one exists.
   10. **Pair**: one 5-point tap (`A, clearly · A · toss-up · B · B, clearly`), same view type only, with photo quality within 1. "What tipped it?" comes on 1 pair in 3. Pair reveal: at most 50 words.
   11. Close: one insight (with "why does the app think this?" linked to the events behind it), month dots, a "Tomorrow:" line, and a hard stop.
2. **Named days:** only Saturday (a drawing instead of the read, if one is available; a blind plan or section with a free question, no hotspots) and Sunday (look-back on three of the week's whys). Everything else is a soft-weighted scheduler, not hard quotas.
3. **Memory:** Flash on days 7 and 60, Then & now on day 21. At most one of each a day. Day 180 is deferred.
4. **Canon:** the shrunk mean of blind, flash and revisit Pulses, `mean × n/(n+2)`, shown with n. A "canon playoff" pair class comes in later. A Bradley–Terry model (Davidson ties) is deferred until about 150 pairs.
5. **Taste tab:**
   - canon (with n) and the 5 axes;
   - Placement (scored);
   - Consistency, with a chance baseline;
   - Independence (unrecognised items only);
   - blindness rate;
   - slow-burn list;
   - an **exposure map** ("what this game has shown you");
   - an editable statement (a blank template plus a five-line draft from data, once there is enough data).

   Signals stay gated with "n of N" until enough data exists.
6. **First-run taste sort** (optional, about 3 minutes): 30 quick Pulses and 10 pairs, so day one already has a provisional portrait. Add 10 to 12 "early read" insight templates.
7. **Vocabulary:** about 56 paired opposites (7 per lens) with definitions. There are no tier gates and no generic-word nudge. Articulation counts chips and his own words separately. Each term card shows anchor thumbnails where available.
8. **Flag a fact:** a long-press or button on the reveal logs a `correct` event.
9. **Storage:**
   - an append-only event log in `dailycrit.v4`;
   - the session in its own small key, written at step boundaries;
   - **8+ random characters per event id**;
   - save errors surfaced ("Couldn't save — export now");
   - a call to `navigator.storage.persist()`;
   - an install-to-Home-Screen hint when not standalone.

   Export goes through `navigator.share({files})`, falling back to download and then clipboard, and never navigates to a blob URL. Import merges by id and **accepts a raw v2 JSON dump**. Migration from `dailycrit.v2` happens automatically when the data is in the same origin.
10. **Delivery:** GitHub Pages (`index.html`, `sw.js` registered relatively, `manifest.webmanifest`).
    - Versioned cache name. Network-first HTML with a 3-second timeout fallback. Cache-first images. After each session, prefetch the next 3 days' images.
    - Blind image filenames are hashed, so long-press doesn't leak names.
    - The phone file is **heroes only at 900 px, q62** (about 6–7 MB), with no service worker. It feature-detects storage and shows a notice when progress can't be saved.
11. **Content at launch:** the 35 existing precedents plus **about 25 new ones** from `research/2-library.json`. Pick well-documented, Commons-rich ones: at least 10 Canadian, at least 4 Prairie, some 2020–2026 work, at least 6 divisive, and a spread of eras before 1900.
    - Every precedent has a hero. Aim for 2+ views on about 30 of them and at least 10 plan or section drawings.
    - `reception`, `subtract` (design-move chips) and `fame` are optional fields, and features hide themselves when they're missing.
    - The remaining candidates are scaffolded later as monthly drops (`drop: "YYYY-MM"`).
12. **Deferred (M+1 or M+2):**
    - Reception twist, Jury day, sequences, hotspots, the Bradley–Terry model, Calibration, Drift, tastemaker similarity, field notes in IndexedDB, the crit-sheet print view, 180-day revisits, "Your move", blind self-crit and the go-see-it list.

    Leave clean hooks for these, but don't build them.

## Architecture (from spec §7–8, trimmed)

```
src/template.html        markup + CSS; /*DATA*/ and /*APP*/ placeholders
src/app/*.js             store.js, schedule.js, model.js, ui.js, ... (concatenated by build)
src/library/<id>.json    one precedent per file (schema: spec §7.4 + photoQ 1-3 per view, known-for chips optional)
src/glossary.json        opposites pairs
src/insights.js          templates with data guards
tools/migrate_v3.py      one-off: v3 sources -> library JSON (keeps existing readings, credits, deep/tech views)
build.py                 validate -> resize raw/ to img/ (1400px q80) -> index.html + sw.js + manifest + dist/daily-crit-phone.html -> report
```

## Work split (parallel)

| Agent | Writes | Done when |
|---|---|---|
| Engine/UI | src/template.html, src/app/, build.py, tools/migrate_v3.py, the library JSON for the existing 35 | The build passes. The session plays end to end in a headless browser at 375×667. No name appears in the DOM before reveal. Resume works. Export → import round-trips, and a second import adds 0 events. A 365-day simulated schedule with skipped days runs without errors and keeps to the per-day caps. |
| Library content | src/library/<new>.json (about 25), raw images, credits | Each file validates. Blind images show no legible name. Facts are cited. |
| Vocabulary + insights | src/glossary.json, src/insights.js, drawing questions for the existing tech views | About 56 pairs, each with a definition and a source. 25+ insight templates with guards. |

Then: an independent review of the build, fixes, updates to README and HANDOFF, a push, and a 15-minute on-device checklist for Benjamin (iOS behaviour can't be verified here).

## Defaults taken without asking (Benjamin can override)
- GitHub Pages on the Home Screen is the main way to play on the phone, and the single file is the backup.
- DETAIL's paywalled drawings aren't needed for v4.0.
- His v3 progress: the importer accepts a v2 dump. If his old data lives in the phone file's viewer, we'll ask him to tap a v3 export, which needs a tiny v3.1 hotfix, only if he says that data matters.
