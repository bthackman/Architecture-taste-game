# Daily Crit · Astra implementation plan

**Baseline** v4.2 · **Proposed releases** v4.3–5.0 · **Status** Planning only  
[Published review](https://github.com/bthackman/Architecture-taste-game/blob/dfc81135f580caf49199cf7eef74f0e7f0ecc75f/research/8-astra-review.md) · [Source](https://github.com/bthackman/Architecture-taste-game/tree/main/src)

> **Design goal** — Help the player notice a spatial relationship, describe its effect in their own words, challenge that reading and test it in a new design.

Keep the static web app and the single-file edition. Preserve the quiet first look, delayed commentary, unscored preferences, existing history and ability to play without an account. Allow about 15 minutes for a full critique, with a short path and no countdown. For the first year, optimize for one person learning through repeated use.

## Delivery sequence

| Release | Proposed pull requests | Exit condition |
|---|---|---|
| 4.3 · Reliable feedback | 1–4 | The model can explain its claims, and a session marked ready works offline. |
| 4.4 · Speaking and writing | 5–6 | A player can describe, pin, reconsider and save an observation in their own words. |
| 4.5 · Critical judgment | 7–8 | The game can challenge a preference with visible evidence and alternative readings. |
| 4.6 · Design practice | 9 | A player can apply a precedent to a different brief and record a limitation. |
| 5.0 · Personal studio | 10 | A player can trace a design decision back to earlier critiques and revise it. |

Start with PR 1. PR 4 can proceed independently once baseline tests exist. Prototype the writing screen early. Keep scheduling experiments separate from changes to the taste model so shifts in feedback can be explained.

## v4.3 · Reliable feedback

### PR 1 — Fix misleading taste statements

**Edit** `src/app/model.js`, `src/app/tabs.js`. **Add** `tools/test_model.js` using the Node harness pattern in `tools/sim_schedule.js`.

- [ ] Write failing fixtures for 15 negative responses, all neutral responses, 14 unchanged plus one increase, and mixed reactions. Include unrevealed buildings and a single enthusiastic rating.
- [ ] In `DC.statementDraft`, require positive scores and revealed identities for favourite examples. Treat one positive look as provisional. Keep signed rankings available separately. Omit unsupported lines and leave saved personal statements untouched.
- [ ] Count increases, decreases and unchanged responses together. Prefer “14 held, 1 rose, 0 fell” to a broad claim about a tendency. Avoid inferring preference for an opposite quality from exclusively negative evidence.
- [ ] Review the Taste tab and closing observations for inconsistent claims. Check both the base templates and the optional `src/insights.js` templates.

**Merge when** no fixture invents a favourite, denominator or trend, and a saved statement still displays verbatim. This first change needs no storage migration.

### PR 2 — Associate observations with the correct encounter

**Edit** `src/app/session.js`, `store.js`, `model.js`, `insights_base.js`, `tabs.js` and `src/insights.js`. Paths without a directory here and below are in `src/app/`.

- [ ] Log an optional session ID from the existing session salt in `DC.logOnce`. Preserve existing event IDs and merge behaviour. Validate new optional fields in `DC.cleanEvent`.
- [ ] Build a pure encounter index keyed by session and precedent. For older events, use a recognized session-tagged ID where available. Use a same-day pairing only if unique and ordered. Exclude ambiguous histories from change estimates while retaining the raw events.
- [ ] Calculate quiet change from first sight to settled Pulse. Calculate subsequent change from settled Pulse to reveal. Label it **Response to context** because the player has also seen other images and information. Remove causal claims about prestige from every output.
- [ ] Track both buildings displayed in a pair, including toss-ups. Separate exposure from named reveals and completed reads. Exclude personal finds from the precedent profile. Ensure a reload cannot double-count a display.
- [ ] Show supporting examples for each taste axis. Flag sparse or mixed evidence and distinguish the scale of a room from that of a detail.

**Merge when** two sessions for the same building, an abandoned session, a drawing, a find and a twice-imported backup all produce the expected counts. A pair alone yields two distinct exposures and zero named reveals.

### PR 3 — Separate repeat types and date layered buildings fairly

**Edit** `schedule.js`, `session.js`, `model.js`, `util.js`, `tabs.js`, `build.py`, `src/library/*.json` and `tools/sim_schedule.js`.

- [ ] Record original view ID, repeated view ID and elapsed days. Use the same photograph for a short repeat and another view for a later comparison where possible. Report timing and image changes separately. Different views cannot establish inconsistency.
- [ ] Compare like-for-like repeats against their own chance baseline. Keep older unknown-view comparisons separate. Correct the simulation’s alternate-view counter, which currently combines both intervals under a 60-day label.
- [ ] Add optional documented construction phases and a prompt identifying the phase under discussion. Retain the existing year for single-period buildings. For ambiguous images, allow an unscored explanation. Update the result text and chance baseline to follow the same rule.
- [ ] Pilot Saint-Boniface Cathedral and Gare Maritime. Review the gallery and question together before expanding.

**Merge when** the 1900s earns credit for the historic Saint-Boniface façade and the 1970s earns credit for its reconstruction when each is explicitly targeted. Test repeat fallback with only one available view.

### PR 4 — Make offline readiness verifiable

**Edit** `src/sw.js`, `main.js`, `session.js`, `schedule.js`, `build.py` and `tools/test_app.py`.

- [ ] Extract one function listing required assets for an actual plan. Include gallery, pair, flash, revisit, drawing and review thumbnails. Handle local finds through their existing photo store. Treat the optional first-run sort separately.
- [ ] On first launch, wait for worker readiness, cache the current session, and acknowledge completion only after checking required resources. Use `event.waitUntil()` for background work. Keep the last usable shell if a replacement install fails.
- [ ] Show preparing, ready and retry states. Recheck after a changed plan or missing cache entry. Preserve the standalone build’s independent offline path.
- [ ] Reuse `DC.M` and tomorrow’s plan for both the closing message and prefetch. Prioritize the next session. Offer a full-library download later if storage permits, with an estimate and cancellation.
- [ ] Create a separate browser test with service workers enabled. The standard test context blocks them. Install cleanly, wait for the ready indicator, disconnect, reload and finish the session. Assert image dimensions, then repeat with a failed download and recovery.

**Merge when** an unavailable image prevents a false ready message, an offline-ready session completes, and identical inputs produce the same schedule before and after model reuse.

## v4.4 · Speaking and writing

### PR 5 — Redesign Why around the player’s first observation

**Edit** `session.js`, `main.js`, `ui.js`, `src/template.html`, `store.js` and `tabs.js`.

- [ ] Make the daily critique the primary welcome action. Keep the extended sort optional and accessible later.
- [ ] Present the image, “What keeps drawing your attention?”, a multiline field and optional **Help me find the words**. Keep **I can’t say yet**. Place lenses and vocabulary inside the expandable help.
- [ ] Let the player pin a view before choosing a lens. Store an unclassified pin with a stable ID and optional lens. Update validation, moving/removing pins, reveal, Study and Taste together. Keep old lens-based pins readable.
- [ ] Keep typing and device keyboard dictation in the same editable field. Avoid rerendering the field during composition. Flush draft changes before navigation and page hide. Preserve the cursor and avoid accidental Next actions on multiline Enter.

**Merge when** at 375 × 667 the writing field is discoverable before choosing a lens and remains reachable after selection. Verify the keyboard, dictation, corrections, focus and draft recovery on the intended phone. Keep the photo, title and credits blind until the current reveal point.

### PR 6 — Practise explaining an observation twice

**Edit** `session.js`, `main.js`, `store.js`, `tabs.js`. Add a small authored prompt collection.

- [ ] Save the first response in the existing Why event. Add an optional linked revision event with the original event ID, prompt ID and second response. An unanswered prompt adds no empty revision.
- [ ] Offer one question before giving a critic’s interpretation. For “The entrance feels welcoming,” ask “If the canopy rose to the height of the hall, what would change?” Save both attempts side by side in Notebook.
- [ ] Allow an early finish after the central critique. Keep deeper drills available separately. Record skipped work accurately and preserve due revisits. Offer an occasional quiet session with no required assessment.

**Merge when** both versions survive reload and backup round-trip, declining a follow-up does not block progress, and the game can complete a session without a network or microphone.

**Pilot before expanding** — Use the revised flow for roughly two weeks. Compare three spoken and three written critiques. Look for a specific observation, a proposed mechanism and a trade-off. Note where prompting interrupted attention. Use the findings to decide whether a dedicated recorder would help.

## v4.5 · Critical judgment

### PR 7 — Pilot challenge exercises and broaden the library

- [ ] Extend the existing twist registry and renderer with **Defend the building**, **Change the photograph** and **Find the exception**. Start with curated examples and a fallback to existing exercises.
- [ ] Keep paired photographs comparable where practical. Occasionally ask separately about admiration, occupation and willingness to design something similar. Store the question with each answer.
- [ ] Pilot a dozen precedents with competing readings. Separate documentary facts, interpretations and speculation. Introduce interior-led encounters, ordinary buildings, winter views, ageing and occupied spaces.
- [ ] Extend `build.py` to report opening-view balance, missing credits, unsupported phase data and repetitive commentary. Check that exercises have the required assets in both builds.

**Merge when** challenges cite real evidence and expose no unseen identity. A missing alternate view always yields a playable fallback.

### PR 8 — Schedule challenge without narrowing discovery

- [ ] In `schedule.js`, test a provisional mix of 35% discovery, 20% affinity, 20% challenge, 15% contradiction and 10% revisit. Specify one primary selection reason per eligible read. Track mandatory repeats, drawings and finds separately.
- [ ] Only claim an exception when supporting observations exist. Show both source entries and let the player reject the comparison. Prefer discovery when evidence is sparse.
- [ ] Simulate multiple seeds, small libraries, skipped weeks and exhausted collections. Report actual selection proportions and repeat delays. Keep the same input history deterministic.

**Merge when** no schedule starves unseen work or invents a contradiction, and existing timing, blindness and find rules still pass. Keep a setting to restore the original schedule.

## v4.6 · Design practice

### PR 9 — Connect critique to a design decision

- [ ] Add one optional transfer brief after reveal and a sketch-from-memory exercise before revealing a drawing. Example — adapt the Kimbell’s indirect lighting principle to a west-facing reading room with a modest budget.
- [ ] Add **Principles** inside Notebook. Record the observation, mechanism, new application, limitation, next test and links to precedent, view and evidence IDs. Version edits so a contrary example can revise a principle without erasing it.
- [ ] Use Sunday to review one principle and an exception. Offer a quarterly blind rereading before showing earlier notes. Keep photo attachments in local storage designed for media and include them in photo backups.

**Merge when** a player can follow a principle back to its evidence, revise it, export and restore it, and read it even if a referenced image later disappears.

## v5.0 · Personal studio

### PR 10 — Evaluate three independent additions

1. **Private projects.** Reuse the local finds workflow for earlier design iterations. Keep project records out of the public library, game statistics and generated deployment files. Pilot blind reviews after 60–180 days.
2. **Integrated voice.** If the dictation pilot reveals a gap, add deliberate start, stop, edit, delete and typed fallback controls. Decide explicitly whether audio is retained. Include retained media in backup and deletion tests.
3. **Optional AI tutor.** Ask one evidence-based question before offering terminology. Preserve the player’s words. Default to local prompts and require a deliberate choice before transmitting private material. Keep service credentials out of shipped JavaScript.

Ship each separately if justified. Defer accounts, shared profiles and public galleries until the sharing decision. Review image rights and privacy before distribution.

## Engineering checklist for each release

- [ ] Branch from current main. Record the starting commit, capture a disposable test backup and add failing regression cases before changing behaviour.
- [ ] Change source files first. Register new app modules in `APP_ORDER` in `build.py`. Regenerate tracked web and standalone outputs through the build. Inspect generated changes separately.
- [ ] Preserve existing storage keys, old event IDs, unfinished sessions and v2/v3 import. Validate new optional fields. Test duplicate import and recovery of a pre-upgrade backup. Avoid rewriting historical answers.
- [ ] Run the existing checks below, plus the new model tests from PR 1 and offline tests from PR 4. Add continuous integration once the checks run reliably from a clean checkout.
- [ ] Compare light and dark phone views, desktop keyboard use, compact screens and standalone image fallbacks. Check real-device behaviour separately when the change affects Safari, dictation, storage or sharing.
- [ ] Roll back by reverting the individual source and generated-output changes together. Keep user history intact. Test older-reader compatibility before enabling any new event types.

```sh
python3 build.py
node tools/test_insights.js
node tools/sim_schedule.js 365 1 0.25
python3 tools/test_app.py --shots /tmp/daily-crit-shots
# After PR 1
node tools/test_model.js
```

The original review recorded 238 passing checks in its environment. Establish a fresh baseline before implementation. A count alone cannot verify the new behaviours.

**Storage decision** — Measure full-history saves with realistic long responses on the target device. If they become disruptive, introduce an append-only IndexedDB event store behind the existing storage API. Verify event IDs and counts before switching readers, retain the old store until restore is proven, and keep small recovery state in localStorage.

**Annual review** — Which decision in a new design changed because of an observation saved in Daily Crit? The strongest evidence of progress is a traceable answer to that question.
