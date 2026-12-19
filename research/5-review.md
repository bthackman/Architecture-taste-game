# 5. Independent review of the v4 game design spec

Reviewer: independent third party, 2026-12-19. Subject: `research/3-game-design.md`. I also read `1-rubin.md`, `4-academic.md`, `2-library.md`, `src/template.html` and `build.py`. Findings are tagged by perspective: **[A]** practising architect and studio critic, **[L]** learning scientist, **[G]** daily-habit game designer, **[E]** front-end engineer building it as a static site.

---

## 1. Verdict: build with changes

The core is right: a blind first look, feeling before words, "in this photo" kept apart from "beyond the frame", no preference grades, hidden repeats, and progress measured against his past self. Build that loop. But the spec surrounds it with problems:
- statistics the data can't support;
- a daily session that is closer to 22 taps and 3½–4½ minutes than 12 taps and 2:50;
- signals that quietly bring grades back;
- a scope of weeks presented as hours.

Content, not code, is the critical path. Ship a narrower v4.0 that keeps the loop and the event log, and unlock the rest by data thresholds.

---

## 2. Top 10 issues, ranked by impact

### 1. The session doesn't fit in 3 minutes [G][E]
Here is the default Monday on a 375 px phone. "Next" is counted where the spec says one activates.

| Step | Taps | Realistic time |
|---|---|---|
| Begin | 1 | 2 s |
| Quiet look | 0–1 | 15 s |
| Pulse (+ Next unless it auto-advances) | 1–2 | 4 s |
| Why: 2 lenses + 2 opposites + Next | 5 | 20–30 s |
| Subtract: ring + Next | 2 | 10–15 s |
| Place: dial + region + Next | 3–4 | 8–12 s |
| Reveal: about 120–180 words, re-Pulse, expand, Next | 2–3 | 35–50 s |
| Flash (when due) | 2 | 6 s |
| Pair: pick, margin, lens, Reveal, then 60–80 words and Next | 5 | 30–40 s |
| **Total** | **19–24** | **≈ 2:40 if he skims; 3:30–4:30 if he reads** |

Fridays (reception), Saturdays (drawing plus hotspot), Jury Sundays and statement Sundays all run longer. The M1 test ("taps only ≤ 3:15") will pass when an agent clicks through, but it measures no reading, so it isn't a valid test. Habit apps live on a predictable session length, and a 4½-minute "3-minute" session turns into homework within weeks.

**Fix.**
- Reveal: ≤ 90 visible words. Pair reveal: ≤ 50.
- **The pair becomes one 5-point tap**: `A, clearly · A · toss-up · B · B, clearly`. That records the winner and the margin, and it allows ties, which the spec can't record.
- Ask "What tipped it?" on 1 pair in 3.
- Show one opposites row per lens.
- Auto-advance after the Pulse.
- Accept M1 when the median `day.secs` over Benjamin's first 14 real sessions is ≤ 3:30 and the 90th percentile is ≤ 4:30.

### 2. The "gut" Pulse comes at 17 seconds [L][A]
Both briefs put the affective verdict first: Rubin's Pulse at about 5 s and *then* the quiet look, and the academic brief's "gut rating within 3 seconds" (Leder). The spec reverses this. After 15 s of looking, the Pulse is a considered judgement, which breaks the spec's own Pillar 1. Every downstream metric assumes it is the gut.

**Fix.**
1. Show the 7-step row from second 0 as a **first-sight Pulse**, and record its latency.
2. Then the chrome fades for the quiet look.
3. Then a soft "Still there?" prompt, which he can adjust or leave.

The difference between the two Pulses is a **slow-burn signal**: buildings that grow on him in 15 s versus first-glance crushes. It turns Rubin's "likes what he doesn't yet understand" into a measure and predicts durability. It is the best new insight available, and the corrected order gives it to you for free.

### 3. Bradley–Terry at one pair a day is noise for most of a year [L][E]
- **Too few comparisons.** With about 100 precedents (about 250 views), each item gets about 7 comparisons a year, or about 3 if items are views. With 3 comparisons the standard error of a strength estimate is about 1.1 logits, so the canon's intervals all overlap.
- **The Pulse does the work.** The "Pulse as weighted wins against an anchor" trick supplies most of the data, so the "measured canon" is the mean Pulse wearing a model.
- **False precision.** Counting "no contest" as 3 wins triples the apparent evidence, so the uncertainty bars come out falsely narrow.
- **Nothing to select on.** Choosing near-matched pairs by "close current strengths" needs strengths that won't exist for months.

**Fix.**
- At launch, the canon is a **shrunk mean of blind, flash and revisit Pulses** (multiply by `n/(n+2)`), shown with n.
- Use pairs where they help most: a **"Canon playoff"**, where items in his top 15 with overlapping intervals meet in the pair slot. That gives the most information per pair, and to the player it feels like "settle it", not filler.
- Fit a full BT with ties (Davidson model), margin counted once, after about 150 pairs.
- Drop the variant-question sub-models. Each would get about 10 points a year.

### 4. The six signals bring back grades, and two are mis-measured [L][A][G]
- **Arrows grade him.** "↑ good" arrows on six named signals make a report card.
- **Consistency shouldn't always rise.** Scoring it as "good when rising" punishes the change the game exists to produce (Rubin's "unlearning"; Hodgson found experts are inconsistent).
- **Discrimination rewards the wrong thing.** "SD of Pulses within a type" rewards extremity, not delicacy. "Clear margin *and* reproduced" penalises an honest "close call".
- **Articulation is circular.** The Why step shows "least-used unlocked terms first" and then counts distinct terms used, so the UI inflates the metric. Tier unlocks are a homework gate.
- **Too many scored tasks.** There is something scored every day: Placement daily, reception on Fridays, hotspots on Saturdays, jury guesses with "You agree with DETAIL 71%", and Sequence ordering. Numbers pull attention away from feeling.
- **Essence looks like an answer key.** Showing his six words beside the architect's intent implies the architect is the key.

**Fix.**
- Report signals as descriptions with a chance baseline, for example: "Held within 1 step on 7 of 10 repeats (chance ≈ 5)". No arrows on preference signals.
- Discrimination = repeat-agreement on near-matched pairs only.
- Articulation counts generated text only, or shows chips and own words separately.
- No tier gating.
- Tastemakers appear as "closest to: DETAIL, GG juries", not as percentages.
- Label the architect's intent "another reading".

### 5. Recognition breaks "blind", and the re-Pulse is anchored [L][A]
After 9 years in practice he will recognise Salk, Ronchamp and Habitat in under a second. So the `fame:3` arm of Independence isn't blind, and the metric mostly measures nothing. The re-Pulse **pre-set to the blind value** is a textbook anchoring and default effect, which biases the prestige shift toward 0.

**Fix.**
- Add a one-tap **"I know this"** chip on the Pulse sheet. It is the highest-value addition in this review. Compute Independence and Placement on unrecognised items only, report a blindness rate, and let the scheduler favour unknown work.
- Start the re-Pulse unset, with a faint tick at the blind value.

### 6. Pairs compare photographs, and Subtract edits pixels [A]
Commons images range from golden-hour 14 mm professional shots to overcast tourist snaps, and in a pair the photo often outweighs the architecture. The spec names this (Pillar 5) but doesn't act on it when building pairs. Subtract has the same problem: dropping a ring on a photo invites "the parked car". Architects subtract *moves*, not objects in the frame.

**Fix.**
- Pair the same view type only.
- Add a curated `photoQ` rating (1–3) and keep paired images within 1 of each other.
- Apply light, consistent tonal normalisation at build.
- Subtract offers 3–4 precedent-specific design-move chips ("the second stair tower", "the cladding change at level 3"), with the ring as a fallback.

### 7. The rotation is too complex to learn and to build reliably [G][E]
The spec layers:
- 7 day types and 4 deepening steps;
- 5 pair classes with fixed percentages and 6 question variants;
- revisits at 7, 21, 60 and 180 days with ±30% windows and an overflow queue;
- hard quotas for region and era interleaving, Canadian and Prairie, and drop priority;
- Jury Sundays and statement Sundays.

These constraints conflict. A Wednesday Then & now removes a new-read slot that the Canadian quota needs, and a Saturday drawing must also satisfy the region rule. Benjamin can't form a model of "what today is". An agent will write a scheduler whose bugs only surface around day 40.

**Fix.**
- Use one flexible **"today's twist"** slot drawn from a weighted bag (Subtract, Essence, Filter, Imagine, and later Reception and Drawing), never the same twist twice in a row.
- Turn the quotas into soft weights in a scoring function.
- Keep only two named days: Saturday drawing and Sunday look-back.
- Defer Jury day.
- Require a 365-day simulation test with randomly skipped days.

### 8. Day one is empty [G]
Every signal is gated ("4 of 10 so far"). The canon needs ≥ 3 comparisons per item. Insights need weeks of data. The reward pillar is hollow in the first 2–4 weeks, which is exactly when a habit forms or fails.

**Fix.**
- Offer an optional **first-run taste sort**: 30 quick swipes plus 10 pairs, about 3 minutes. It seeds the canon, axes and era/region map, so a provisional portrait exists on day one.
- Write 10 low-data insight templates, labelled "early read".

### 9. Content is the critical path, and accuracy is a trust risk [A][E]
M5 asks for 65 new precedents, each with:
- cited reception (on opening and now);
- `subtract` with a source;
- per-view notes, `alt` and `alt_blind`;
- a fame rating;
- hotspots.

On top of that come 112 glossary terms with 2 anchors each, 20 drawing questions, 5 sequences, 30 insight templates and 6 jury sources. That is days of agent work plus human checking. And this player will catch errors. A wrong date corrupts the one scored daily task, and a wrong "critics were hostile" corrupts the reception game. An agent placing hotspots on plans it can't reliably read will place them wrong.

**Fix.**
- Launch with about 60 precedents: the 35 existing plus about 25 well-documented, Commons-rich ones, with ≥ 10 Canadian and ≥ 4 Prairie.
- Make reception and subtract optional, and show the Reception twist only when the item has a cited source.
- Defer hotspots and Sequences.
- Add a **"Flag a fact"** long-press that logs a `correct` event.
- Keep drops. They cheaply turn the backlog into a monthly feature.

### 10. The v2 data path is broken before it starts [E]
localStorage is per origin. v3 ran as a Claude artifact (`window.claude.hot`), as a `file://` page in some iOS viewer, or from a checkout. A new Pages origin, and a Home Screen app (which has its own storage, separate from Safari), will see **no `dailycrit.v2` data at all**, so the migration as written never runs. v3 has no data export, only a clipboard copy of the profile.

**Fix.**
- **First**, ship a v3.1 hotfix with "Export my data" (`navigator.share`, falling back to the clipboard).
- Make the v4 importer accept raw v2 JSON.
- Ask Benjamin spec question 1 now: how does he open the phone file today, and does his progress survive?

---

## 3. MVP versus later

**v4.0 (an MVP that still feels like the best version):**
- **Store:** append-only event log, v2 and v4 import with merge, export through the share sheet, `navigator.storage.persist()`, and a backup nudge.
- **Daily:** first-sight Pulse with "I know this" → quiet look → "Still there?" → Why (8 chips, 1 opposites row, optional text, "can't say yet") → one twist (Subtract, Essence, Filter or Imagine) → Place → Reveal (≤ 90 words) and an unset re-Pulse → Flash when due → a 5-point pair → Close (insight, month dots, "Tomorrow:").
- **Memory:** Flash at days 7 and 60 (alternate view at 60), Then & now at day 21, and at most one of each a day.
- **Taste tab:**
  - Pulse canon (with n) and the 5 axes;
  - Placement, Consistency (with its baseline) and Independence (unrecognised items only);
  - slow-burn list;
  - editable statement (blank template).
- **Notebook:** journal filterable by lens, and a Words list (definitions, no tiers).
- **Content:** about 60 precedents, ≥ 25% Canadian, ≥ 10 drawings, about 56 opposite pairs, a first-run taste sort, and 10–12 insight templates.
- **Delivery:** Pages with a manifest and service worker (section 5), plus a hero-only single file.

**M+1 (about 6 weeks of data):**
- Reception twist (cited items only);
- Saturday drawing questions without hotspots;
- canon playoff;
- Sunday look-back;
- 180-day revisit;
- durability;
- crit-sheet print.

**M+2 (about 150 pairs):**
- full BT with ties;
- drift, requiring n ≥ 15 per category per window (at the spec's thresholds it would fire falsely every month);
- statement auto-draft;
- Calibration;
- tastemaker similarity and Jury day;
- Sequences and hotspots;
- field notes in IndexedDB;
- term cards with anchors;
- 100+ precedents.

**Cut:** variant-question sub-models, tier gating, and the generic-word nudge ("simple" and "modern" are legitimate architectural words).

---

## 4. What's missing

1. **"I know this"** (issue 5). One tap repairs three metrics.
2. **The slow-burn signal** (issue 2).
3. **The canon playoff** (issue 3).
4. **Generative taste [A].** He is becoming an author, not only a viewer.
   - **Your move** (weekly, in Study): "If this were your commission, what one change and why?", answered in one line or as a sketch on a canvas overlay (about 60 lines).
   - **Blind self-crit:** he uploads photos of his own work, and weeks later they reappear blind in pairs against precedents. That is the purest "discover your own taste" mirror available.
5. **Go see it [A].** He's in Alberta, and the library has Calgary and Edmonton work. Keep a list of reachable precedents. A site visit logs a real-life Pulse against his photo Pulse, which is the honest measure of the photogenic premium.
6. **Imagine being there** (Zumthor and Pallasmaa in the academic brief; Rubin's "image vs imagined building" split). The spec dropped it. Make it a twist with three chips: sound, temperature, touch.
7. **Show the game's own influence [L].** The scheduler is an exposure instrument (Cutting), and a 40% Canadian quota will move his taste by mere exposure. Add an exposure map, "what this game has shown you".
8. **"Why does the app think this?"** on every insight, one tap to the events behind it. This is essential for a physics-trained sceptic.

---

## 5. Engineering risks [E]

**localStorage (WebKit ≈ 5 MB per origin).** The estimate of 1 MB a year is plausible. The real risks:
- **Full rewrites.** Writing the whole store on every input means a 1–3 MB `JSON.stringify` per tap by year two. Keep `session` under its own small key, and write events at step boundaries.
- **Silent failures.** v3's `save()` swallows errors (`catch(e){}`). v4 must show "Couldn't save, export now."
- **Eviction.** Safari ITP **deletes localStorage and IndexedDB after 7 days without a visit** for sites used in a Safari tab; Home Screen apps are exempt. A holiday could wipe his history. Push Home Screen install on first run, call `navigator.storage.persist()`, and nudge harder for backups when `!navigator.standalone`.

**Event ids.** A 4-character device id plus a sequence number collides after a restore from an old backup, because the sequence resets. Merge-by-id then silently drops events. Use 8+ random characters per event.

**Image weight.** Current images average 178 KB (57 files at 1200 px, q80). At the spec's 1400 px q80, expect about 240 KB each.

| Build | Views | Estimated size |
|---|---|---|
| Pages, 100 precedents | ~250 | ≈ 55–65 MB (fine for the repo and Pages) |
| Pages, MVP (60 precedents) | ~130 | ≈ 30 MB |
| Phone file per spec (640 px q58, about 57 KB each as base64) | ~200 | ≈ 11–12 MB of image data |

So the 14 MB phone budget is just reachable. But:
- 640 px is soft full-bleed on a 3× iPhone (1170 device px across), and zooming it defeats the quiet look.
- A 12–14 MB HTML file holding base64 in JS strings uses roughly twice that in memory, plus the decoded bitmaps.

Instead, make the phone file hero-only at 900 px q62: 60 heroes is about 6–7 MB. Treat it as the fallback.

**Service worker on iOS.**
- Register `./sw.js` relatively, because the site lives under the `/architecture-taste-game/` subpath.
- **Cache-first for `img/` means offline shows only images already viewed.** The scheduler is deterministic, so prefetch the next 3 days' images and any due revisit views after each session.
- Version the cache name or hash the filenames. Otherwise a corrected image stays stale forever.
- Network-first `index.html` needs a timeout of about 3 s with a fallback to the cache, or poor reception gives a long blank screen.
- Don't put the service worker in the single file (`file://` has none).
- Home Screen storage is separate from Safari's, so say "pick one primary" on screen at install.
- In iOS standalone mode, `<a download>` and blob navigation can open a viewer with **no back button**. Export through `navigator.share({files})` with the clipboard as fallback, and never navigate to a blob URL.

**Pinch-zoom.** `touch-action: pinch-zoom` on a container doesn't give element-level zoom on iOS. Budget about 80 lines of pointer-event zoom and pan, or use a full-screen overlay.

**Single file.** Under `file://` in iOS viewers, IndexedDB may be missing and localStorage may not persist. Feature-detect, and say "progress isn't saved here" when that happens.

**Export size.** Field-note photos as base64 run about 200 KB each, so 100 of them make a 20 MB JSON and break the clipboard fallback. Export media as a separate file, or make photos off by default.

**Migration.** Verify v2's rating scale before applying `(r−3)×1.5`, which assumes 1–5. Test with a real v2 dump from his device, not a synthetic one.

**Name leaks.** The blind image URL (`img/salk.jpg`) leaks through long-press and "Save image". Hash the filenames of blind views.

**Feasibility.** The full M0–M7 spec is about 4,000–6,000 lines of plain JS plus about 100 content files: several agent sessions, not a few hours. The MVP above is about 1,500–2,000 lines plus about 25 new library files, which is realistic for one long session with content running in parallel. No agent here can verify iOS behaviour (the service worker, eviction, the share sheet, zoom), so plan a 15-minute on-device checklist for Benjamin.
