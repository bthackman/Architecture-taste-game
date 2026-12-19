# 3. Game design spec: Daily crit v4

Research brief 3 of 5. Written 2026-12-19 by the game-design and UI agent. Sources: `1-rubin.md`, `2-library.md`/`.json`, `4-academic.md`, and the v3 code (`src/template.html`, `precedents.js`, `photo3.js`, `tech.js`, `deep.js`, `build.py`). This is a build spec. Where the research reports disagree, it picks one option and says why.

---

## 0. Decisions in one screen

- **What stays from v3:** the blind first look, the "In this photo / Beyond the frame" reveal, pair commentary, the Claude-drafted readings with a "disagree" box, the eight lenses, the five taste axes, the build.py approach, and both outputs (the web build and the single phone file).
- **The daily session changes** to Rubin's order: quiet look, Pulse (the gut verdict), why (taps first, words optional), one rotating "deepening" step, a decade-and-region guess, reveal, re-Pulse, one blind pair, and a one-line insight. Then the session stops. It takes about 2:50.
- **Pairs become the data engine.** A Bradley–Terry model is fitted over pairs and Pulses, so "Your canon" is something the game measures, not something Benjamin declares.
- **Progress means beating your past self** on six signals: Consistency, Discrimination, Articulation, Calibration, Independence and Placement. Only Placement and reception guesses have right answers.
- **Storage becomes an append-only event log** under `dailycrit.v4`, with migration from `dailycrit.v2`. Export and import merge logs by event id, so the phone and desktop can be combined.
- **Content at launch:** 100 precedents (the 35 existing plus 65 from the 124 candidates), 40% Canadian, at least 2 views per precedent for 60 of them, and at least 25 with a plan or section. The remaining candidates are released as monthly "drops" that unlock by date.
- **Cut or merged:** predict-the-public (no data; replaced by predicting the critics' reception), the separate "Defend the other one" mode (merged into a "Steal one thing" step after pairs), the mood check, the divide flag, the Coburn axes, the streak counter (replaced by month dots), and the separate canon thread.

---

## 1. Pillars, fantasy, and what "better" means

### Player fantasy
*"Every morning I pin one building on the crit wall and I'm the only juror. Over months, I find out what I actually believe. I can say it in precise words, and I can show the evidence."* The fantasy is not "expert who is right". It is the critic who knows his own eye: he can walk into any building, know in seconds whether it moves him, and say why in terms a jury would respect.

### Pillars (five)
1. **Feel first, then find words.** The gut verdict (Pulse) is captured before any lens, label or name appears. Every "why" is anchored to that verdict ("You leaned in. What did it?"). This follows Rubin's order and Leder's stages: affect, then classification, then interpretation.
2. **Blind before brand.** Names, architects, dates and critical reception appear only after Benjamin commits. Reputation is something he can measure himself against (the prestige shift), not something that steers him.
3. **Against your past self, never against an answer key.** There are no grades, scores or leaderboards on preference. Growth is shown as trends in his own data. The only "right answer" items are factual (decade, region, how critics received it) and are labelled as such.
4. **Few things, seen properly.** One building looked at well beats ten scrolled past. Each session has a hard stop. Depth is opt-in, in Study.
5. **A photo is not a building.** The game keeps reminding him of the frame. "In this photo" stays separate from "Beyond the frame", and he gets several views, plans and sections, alternate-view repeats that measure a "photogenic premium", and field notes from buildings he actually stands in.

### How progress is shown without right answers
The Taste tab shows six signals. Each one appears only once there is enough data (the panel says "4 of 10 repeats so far" until then), and each is shown as a monthly trend line against his own history.

| Signal | Plain question | Computation (from the event log) | Minimum data |
|---|---|---|---|
| **Consistency** | Does my taste hold? | % of hidden re-serves whose Pulse is within ±1 of the original (7-point scale); % of repeated pairs picked the same way; % of transitive triads in pair data | 10 repeats |
| **Discrimination** | Can I separate close cases? | On near-matched pairs (same type and era band), % picked with a margin of "clear" or better *and* reproduced on repeat; spread (SD) of Pulses within a type | 15 near-matched pairs |
| **Articulation** | Do I have the words? | Per 4-week window: distinct glossary terms used (chips plus words matched in text), share of tier-2 and tier-3 terms, lens coverage (entropy over 8 lenses), share of generic adjectives in free text | 10 whys |
| **Calibration** | Do I know when I'm sure? | Repeat agreement split by the original pair margin (close, clear, no contest). Calibrated means agreement rises with margin. Also accuracy at guessing critical reception | 20 repeated pairs |
| **Independence** | Does fame move me? | Mean (re-Pulse − blind Pulse) for `fame:3` (canonical) precedents minus the same for `fame:1` (obscure) | 8 of each |
| **Placement** *(scored)* | Can I place it in time and space? | Rolling median of decade error in years over the last 20; region hit rate | 5 guesses |

Two more readouts are diagnostic and carry no "better" direction:
- **Drift**, labelled "conviction or exposure?". Monthly axis means set against exposure counts. If a category's Pulse rises by ≥0.75 in a month in which its exposure doubled, the game flags it as possibly exposure-driven (Cutting).
- **Durability.** For each precedent, "what lasts for you" (original Pulse ≥+2 and every revisit ≥ original − 0.5) versus "early crushes" (original ≥+2 and latest ≤ original − 2). The formula is shown on tap.

---

## 2. The daily session, second by second

The game day rolls over at **04:00 local time**, so a late-night session still counts for that evening. The session is fully resumable: its state is persisted after every input, which fixes a v3 bug where a reload lost the session.

**Default day (≈170 s):**

| t (s) | Step | On screen | Input | Notes |
|---|---|---|---|---|
| 0–2 | **Open** | Date line in small caps ("SAT 20 DEC · DAY 12 THIS MONTH") and "One look, one pair." | Tap "Begin" | No stats or nags. |
| 2–17 | **Quiet look** | Full-bleed photo on a dark stage, no chrome at all. A 1 px hairline across the top fills over 15 s. Pinch to zoom and pan. | None | Skippable by tap after 8 s. The length is a setting (10, 15, 20 or 30 s). After 30 days a toggle offers "skip quiet look". |
| 17–22 | **Pulse** | A bottom sheet slides up over the image with a 7-step row: `◂ lean back · · · flat · · · lean in ▸`, labels at the ends and centre only. Below it, one optional chip: "Surprised me". | One tap | Stored as −3..+3. No lenses are visible yet. |
| 22–62 | **Why** | Prompt quoting the Pulse: "You leaned in (+2). What did it?" Row 1: 8 lens chips (pick up to 3). When a lens is tapped, a row of 3–4 **paired opposites** for that lens appears beneath it (e.g. `stereotomic ◂▸ tectonic`); tap the end that applies. Then an optional one-line field ("Say it in your words… or tap the mic") and an **"I can't say yet"** link. | Taps; text optional | "Can't say yet" is valid. It logs the why as empty and brings the image back as the next Then & now in about 7 days. |
| 62–92 | **Deepening (rotating)** | One of: Subtract, Essence in six, Filter, or Predict the reception (see the weekly rotation). | 1–2 taps, maybe 6 words | Only one per day. |
| 92–100 | **Place it** | "When and where?" A horizontal decade dial (`pre-1750 · 1750–1899 · 1900s … 2020s`) plus 8 region chips (Canada, USA, Latin America, Europe, Africa, Middle East, Asia, Oceania). | 2 taps | The one daily scored bit. |
| 100–140 | **Reveal** | Name in serif display, then architect · year · place · movement. A placement line ("1971 — you said 1960s · off by 6 years · region ✓"). **In this photo**: lens notes, with the ones he named ranked first and marked "you named this". His picked opposites are shown beside any matching note. **Beyond the frame** (collapsed to two items plus "In conversation with"; tap to expand). Then **re-Pulse**: "Now that you know, where are you?" (same 7-step row, pre-set to his blind value). | One tap (re-Pulse) | The architect's intent sits under Beyond the frame. The "Disagree with this reading?" box stays. |
| 140–148 | **Flash** *(only when a hidden re-serve is due)* | A previously seen view, sometimes a *different* view of the same building, with "Quick: where are you on this one?" and the Pulse row. After the tap: "You've seen this before. 21 Nov: +2. Today: +1." | One tap | At most 1 a day. This is the consistency data. |
| 148–170 | **Pair** | "Which moves you more?" Two images, A and B, with no names. After the pick: "By how much?" with `close call · clear · no contest`, and "What tipped it?" with lens chips (one tap). The optional text field is collapsed. Reveal: both names, the lens note for the chosen lens from each building, and the existing pair commentary. **1 day in 5:** "Name one thing worth stealing from the one you passed over" (one line, skippable). | 3 taps | |
| 170–175 | **Close** | One **daily insight**, a computed observation, e.g. "Third time this month you've leaned in on board-formed concrete." Below it: "Tomorrow: a drawing." No "play more" button on the Today tab; the hard stop applies. A small text link reads "Study is open if you want more." | None | The insight is the daily reward in a game with no scores. Draw from a pool of ~30 templates; never repeat a template within 7 days. |

**Typing is never required.** A full session can be completed with about 12 taps. Text fields are one line, use `enterkeyhint="done"`, and suggest the iOS keyboard mic for dictation.

### Weekly rotation (the deepening slot and the read type)
The day's precedent and steps are seeded deterministically from the date and local state. The rotation is a default and can be changed in Settings.

| Day | Read slot | Deepening slot | Pair |
|---|---|---|---|
| Mon | New precedent, exterior | **Subtract** | Moves-you, near-matched |
| Tue | New precedent | **Filter** (matched to the lens he names least) | Contrast on one axis |
| Wed | **Then & now** (announced revisit, replaces the new read) | — | Repeat or near-matched |
| Thu | New precedent, interior or detail view | **Essence in six** | Interior vs interior |
| Fri | New precedent | **Predict the reception** | Variant question: "Which would you rather have designed?" |
| Sat | **Drawing day**: a plan or section shown blind | "Tap where the light gets in" / "Tap the entrance" (scored if the content has a hotspot) | Plan vs plan: "Which plan would you rather walk through?" |
| Sun | **Jury day** (see §3) | Week look-back (30 s): three of this week's whys, each with "still true? · changed · not sure" | Jury pair |

Interleaving rule (Kornell & Bjork): no two consecutive new reads share a region, and none in the same 7 days shares an era band. **At least 2 of every 7 reads are Canadian**, and at least 1 Prairie precedent appears per fortnight.

### The deepening steps
- **Subtract.** "If you could remove one thing, what?" Tap on the image to drop a ring marker (stored as normalised x,y). A big button offers "Nothing — it's essential". Optional one line. At reveal, if the precedent has `subtract` content (something the architect omitted, suppressed or fought for), it is shown. Otherwise: "Choice or constraint?" with the chips `design choice · structure · code · budget · don't know`. This teaches judgement about constraints without grading.
- **Essence in six.** "The idea of this building in six words." A word counter turns amber past 6 but never blocks. At reveal, his six words sit beside the architect's stated intent.
- **Filter.** The image changes, with one line naming what the filter isolates. Prompt: "Does your lean hold?" with `grows · holds · weakens`. Pressing and holding the image shows the original. The four filters and their pairing with lenses are in §5.
- **Predict the reception.** "When it opened, critics were…" `acclaiming · divided · hostile`, then "Today they are…" the same three. Scored against `reception` content. Teaches that taste is historical (Laver), and replaces predict-the-public.

---

## 3. The meta loop: weeks and months

### Kept and how each works

**Ranking model (the engine).** Fit a Bradley–Terry model over precedents with a simple MM or gradient routine on load. At fewer than 300 items and a few thousand comparisons this runs in milliseconds.
- Pair events with question `moves` count as wins weighted 1, 2 or 3 by margin (close, clear, no contest).
- Each blind Pulse counts as a comparison against a fixed virtual anchor with strength 0: a Pulse of +p is p/2 weighted wins against the anchor, and −p is p/2 weighted losses. This puts reads and pairs on one scale.
- L2 prior (σ=1) so sparse items stay near 0. Re-Pulses are excluded, so the canon stays blind.
- Variant questions (`hour`, `design`, `like-you`, `jury`) are fitted as **separate** small models. Their main use is the gap insight, e.g. "Buildings you'd rather have designed are more machined than buildings that move you."
- Output: **Your canon** (top 12 with ≥3 comparisons each, shown with uncertainty bars) and **Your blind spots** (regions or eras whose mean strength is below 0).

**Pair selection (active).** Each day's pair is chosen as follows:
- 45% near-matched: same programme type and era band, with close current strengths. This trains discrimination and gives the model the most information.
- 25% contrast on one axis (the v3 rule: at least 3 apart on one axis, but within 1 on the others).
- 20% hidden repeat of an earlier pair, sides swapped, at least 10 days later.
- 10% "opposite": one item from the quadrant of his axes he rejects most, followed by the "steal one thing" prompt. This replaces Rubin's Opposite day, which risked feeling like punishment.

**Hidden re-serves and spaced revisits.** These are two different instruments; the research blurred them.
- *Hidden* (consistency): Flash at about **day 7** and about **day 60** after the first blind Pulse. At day 60 an alternate view of the same building is used when one exists, which yields the photogenic premium (hero shot versus ordinary shot) for free.
- *Announced* "Then & now" (reflection): about **day 21** and about **day 180**. The image is shown and he re-Pulses blind; then his old Pulse, why, essence and subtraction are shown beside it, with "Did the building change, or did you?" as `I see more · I see differently · same · lost interest` plus one optional line. Then he can re-place it on one axis, which replaces v3's "Place it yourself" on every reveal and saves 10 s a day.
- **Why 7/21/60/180 instead of 3/7/21/60/180:** a 3-day repeat mostly measures memory of the previous answer, not taste, and it doubles the load. Due windows are flexible (±30%). Overflow queues into Study → Then & now, and **the daily session never shows more than one flash and one revisit.**

**Taste portrait and statement (merged).** The Portrait is always live on the Taste tab: the current statement, the 5 axes, Your canon, the six signals, and insights. The **statement** is a monthly ritual on the first Sunday of the month, replacing that day's week look-back, about 5 minutes and skippable. The app writes a five-line draft from templates fed by his data: leaning axes, durable loves, most-used terms, what he subtracts, and the prestige shift. He rewrites it, and every version is kept with diffs. Rubin's monthly statement and the academic brief's quarterly portrait collapse into one artefact. A quarterly view is just three monthly versions side by side.

**"What moves me" scrapbook.** Two inputs:
- (a) A "Keep" mark (a small bookmark glyph) on any image after reveal.
- (b) **Field notes**: a camera or library photo of something real, with a Pulse and one line. Images are downscaled to 1000 px at JPEG 0.7 and stored in IndexedDB.

Field notes are **not** fed into pairs or the canon in v4, because they have no metadata and would pollute the axes. They appear in the Notebook and, from the scrapbook, as a "Field" strip in the Portrait. Revisit this in v5.

**Monthly "New in the magazines" drop.** Precedents carry `drop: "YYYY-MM"`, and the game hides any whose drop month is later than the current month. The first session of the month shows a quiet banner: "6 new this month, from Canadian Architect, Record, DETAIL." For the next two weeks, drop items are preferred as new reads, labelled "New: no settled verdict yet". Content can therefore be built ahead and released by date, with no deploy needed each month. 2–3 genuinely current items are added each month by a content session.

**Critic's pick vs your pick: Jury day (Sunday).** The read slot is replaced by:
1. A one-line jury brief, drawn from the library's source notes, e.g. "2025 Canadian Architect jury: contextual, modest, avoids trends."
2. A pair from that source's world: "Which do you prefer?"
3. "Which did *this jury or magazine* favour?"
4. A reveal with the jury's one-line rationale.

Over time the Taste tab shows "You agree with DETAIL 71%, Record Houses 44%, GG juries 63%". This is the useful map of which tastemakers he aligns with that the library brief proposed. It also replaces **predict-the-public** as the calibration-against-the-world exercise, because it is backed by real data.

**Study modes (four):**
1. **Precedent study.** Any precedent with 3 or more views: a swipeable view strip, the critic's ladder (describe, analyse, interpret, judge), then the full reading. Kept from v3 and widened beyond 9 buildings.
2. **Read the drawing.** v3's Technical read merged with plans, sections and details. A blind drawing or detail, a question ("How does daylight reach the paintings?"), a tap on the image (and optional text) to predict, then the answer and the photo. Hotspot questions are scored and free-text ones are not.
3. **Sequences** (new, Kubler). 4 buildings answering one problem (the long-span roof, the brick screen, the cantilevered house, the prairie church). Put them in order (scored), pick the "prime object" (reveal shows the historians' view), then pick your favourite (not scored). 5 sets at launch.
4. **Then & now queue and pair run.** Overdue revisits, plus a run of 10 quick pairs that feeds the model. Hard cap of 20 pairs a day so it doesn't become a slot machine.

**Week look-back** (Sundays, 30 s) and **mentor crit sheet**: a print-friendly page of the week's Pulses, whys, subtractions and the current statement. It costs almost nothing once export exists, and it serves the mentor sangha idea.

### Cut or merged, and why
| Idea | Decision | Reason |
|---|---|---|
| Predict the public | **Cut** in v4 | No lay-rating data exists for these buildings. Polling friends is unrealistic. Replaced by Jury day and Predict the reception, which have sourced targets. Revisit if a published preference dataset with images turns up. |
| Defend the other one (separate mode) | **Merged** into "Steal one thing" after pairs, plus the "opposite" pair class | Same skill at a tenth of the time. The long-form version survives as the optional text field. |
| Opposite day | **Merged** into pair selection (10%) | A whole day of disliked work risks feeling punitive. |
| Dissent card | **Merged** into reveal | When blind Pulse ≥+2 and reception was hostile, or ≤−2 and acclaimed, the reveal adds "Make your case in two lines" (optional). |
| Temperature/mood check | **Cut** | 2 s every day for a weak, slow-to-accrue signal. Rubin rates it B. |
| Divide flag | **Cut** | Rubin rates it C. Divisiveness is already in content (`divisive`, `reception`). |
| Coburn coherence/fascination/homeliness axes | **Cut** in v4 | They are viewer ratings that need normative data, and adding three more author-drafted numbers adds noise. The 5 existing axes stay. |
| Canon thread (weekly masterwork) | **Merged** into the rotation | The library is already interleaved across eras. 25% of precedents have `fame:3`. |
| Streak counter | **Replaced** by month dots | A strip of 28–31 dots, filled on days played. It cues the habit without loss-aversion messaging, which fits Rubin's non-competition and a calm tone. |
| Alexander "which is more like you?" | **Kept** as a monthly pair variant | Cheap, and the gap between it and "moves you" is an interesting insight. |
| Laver check, exposure audit, photogenic premium | **Kept as computed insights only** | No new UI time. They come from existing events. |
| Moment and Idea lenses | **Kept**, reveal-only | They appear as headings in Beyond the frame (movement, argument). They are never chips in the blind Why. |

---

## 4. Information architecture

Mobile-first: a bottom tab bar with 4 tabs, 56 px tall plus the safe-area inset. On desktop (≥ 900 px) the tabs move into the top header and the reading screens become two columns (image 60%, controls 40%), as in v3.

```
Today      Study       Taste        Notebook
(session)  (4 modes)   (portrait,   (journal, scrapbook,
                        signals,     words, statements)
                        backup ⚙)
```

- **Today:** the session, or the "done" card (today's insight, month dots, "Tomorrow: …").
- **Study:** Precedent study · Read the drawing · Sequences · Then & now queue / Pair run.
- **Taste:** Statement · Axes · Your canon · Six signals · Insights · Tastemaker agreement · ⚙ (Backup & sync, Settings, Credits).
- **Notebook:** Journal (every why, essence, steal and revisit note, filterable by lens or building) · Scrapbook (kept views and field notes, with a "+" to add) · Words (glossary with his usage) · Statements (versions).

### Wireframes (phone, about 360 px)

**Quiet look → Pulse**
```
┌────────────────────────────────┐
│━━━━━━━━━━━━━━━━━━━━━━━━━━──────│ ← 1px hairline timer
│                                │
│                                │
│         [ full-bleed photo ]   │   dark stage #0D0D0C
│                                │
│                                │
├────────────────────────────────┤ ← sheet rises at 15 s
│ WHERE ARE YOU?                 │
│ ◂ lean back      flat   lean in▸│
│ [ ][ ][ ][ ● ][ ][ ][ ]         │   7 × 44px targets
│              ( Surprised me )   │
└────────────────────────────────┘
```

**Why**
```
┌────────────────────────────────┐
│ [ photo, 40% height ]          │
├────────────────────────────────┤
│ You leaned in (+2).            │
│ What did it?                   │
│ (Form)(Order)(Space)(Light●)   │
│ (Tectonics●)(Site)(Use)(Atmos) │
│ ── Light ──────────────────────│
│ top-lit ◂●  ▸ side-lit          │
│ diffuse ◂  ●▸ raking            │
│ ── Tectonics ──────────────────│
│ stereotomic ◂●  ▸ tectonic      │
│ ┌────────────────────────────┐ │
│ │ Say it in your words… 🎙    │ │
│ └────────────────────────────┘ │
│ I can't say yet        [ Next ]│
└────────────────────────────────┘
```

**Reveal**
```
┌────────────────────────────────┐
│ [ photo ]                      │
│ Photo: Dllu, CC BY-SA 4.0  ⌑keep│
├────────────────────────────────┤
│ Salk Institute                 │  ← serif display
│ LOUIS KAHN · 1965 · LA JOLLA   │  ← small caps
│ You said 1970s · off 6 yrs ·   │
│ region ✓                       │
│ ───────────────────────────────│
│ IN THIS PHOTO                  │
│ LIGHT · you named this         │
│ The channel catches the ...    │
│ ORDER                          │
│ Study towers step ...          │
│ ───────────────────────────────│
│ BEYOND THE FRAME            ▾  │
│ ───────────────────────────────│
│ Now that you know, where are   │
│ you?  [ ][ ][ ][ ][●][ ][ ]    │
│ Disagree with this reading? ▸  │
│                       [ Next ] │
└────────────────────────────────┘
```

**Pair**
```
┌────────────────────────────────┐
│ Which moves you more?          │
│ ┌──────────────┐┌─────────────┐│
│ │   [ A ]      ││   [ B ]     ││  side by side, 4:3
│ └──────────────┘└─────────────┘│  (stacked < 360px)
│ By how much?                   │
│ (close call)(clear●)(no contest)│
│ What tipped it?                │
│ (Form)(Order)(Space)(Light) …  │
│                       [Reveal] │
└────────────────────────────────┘
```

**Taste (portrait)**
```
┌────────────────────────────────┐
│ YOUR TASTE · DEC 2026          │
│ "I trust buildings that show   │
│  how they're made and let one  │
│  light source do the work…"    │
│                 edit · v3 of 3 │
│ ───────────────────────────────│
│ Light ─────────●──── Massive   │
│ Restrained ──●────── Expressive│
│ …                              │
│ ───────────────────────────────│
│ YOUR CANON          (12)       │
│ 1 Kolumba        ▮▮▮▮▮▮▮  ±    │
│ 2 St. Peter's    ▮▮▮▮▮▮        │
│ ───────────────────────────────│
│ SIGNALS (vs your past)         │
│ Consistency  78%  ╱‾‾ ↑        │
│ Placement    11 yrs ╲_ ↓ good  │
│ Independence +0.3  (8/8)       │
│ Articulation 41 terms ╱        │
│ Calibration  4/20 repeats…     │
│ ───────────────────────────────│
│ ⚙ Backup: last export 9 days   │
└────────────────────────────────┘
```

**Notebook**
```
┌────────────────────────────────┐
│ Journal · Scrapbook · Words ·  │  ← segmented control
│ Statements                     │
│ ───────────────────────────────│
│ 18 DEC · KOLUMBA · +3 → +3     │
│ LIGHT, TECTONICS               │
│ "The brick lattice turns the   │
│  ruin into a lantern."         │
│ ───────────────────────────────│
│ 17 DEC · PAIR · Salk > Kimbell │
│ clear · ORDER                  │
└────────────────────────────────┘
```

---

## 5. Interaction details

**Inputs.** All targets are at least 44×44 px. Primary actions sit in the bottom third (the thumb zone), and the image sits in the top half. Each step's "Next" activates after its required tap: Pulse for reads, the pick plus margin for pairs. Lens chips cap at 3; a fourth tap replaces the oldest selection. Keyboard: on desktop, 1–7 sets the Pulse, A/B picks in pairs, Enter advances.

**Typing is encouraged, never required.** One-line fields with placeholders that ask a concrete question ("The thing I keep looking at is…"). A gentle generic-word nudge: if the text contains "nice, clean, cool, interesting, beautiful, striking, amazing, modern, simple" and no glossary term, show once per session, under the field, "What makes it *clean*? Try a word from the lens you picked." It never blocks. Brevity is praised and length is not counted, following Rubin's "Enough button".

**Vocabulary system.**
- **Lenses** (8, blind): form, order, space, light, tectonics, site, use, atmos. Keep the v3 keys and labels. The mentor's five categories map to them through v3's `OLD` table.
- **Reveal-only headings:** Moment (era, movement, technology, media) and Idea (concept, argument, reference).
- **Glossary** = paired opposites, about 56 pairs (112 terms) at launch, roughly 7 per lens, drawn from Ching, Unwin, Frampton, Rasmussen, Zumthor and Wölfflin. Examples: stereotomic/tectonic, compression/release, figural/fabric, top-lit/side-lit, diffuse/raking, centralised/linear, served/servant, closed/open form, heavy base/light crown, joint-expressed/joint-suppressed, grounded/lifted, intimate/public. Some pairs are tier 2 or 3 throughout (e.g. Wölfflin's linear/painterly is tier 3).
- **Tiers:** tier 1 (everyday professional) is shown from the start. In a lens, tier 2 unlocks after he has used 5 distinct tier-1 terms in that lens, and tier 3 after 5 tier-2 terms. Under each lens chip the Why step shows at most 4 pairs, the least-used unlocked ones first, so his range widens.
- **Every term has a visual anchor:** 2–3 view ids from the library. Long-pressing a term chip (or tapping it in Words) opens a card with the definition, the contrast term, the anchor thumbnails, the source, and how often and when he first used it. This answers the verbal-overshadowing finding: words only help when they are tied to percepts.
- **Text matching:** free text is lower-cased and matched against terms plus listed synonyms (`aliases`), and counted toward Articulation.

**Image filters** are CSS only, so they work offline and in the single file. Holding the image shows the original.

| Filter | CSS | Isolates | Paired lens |
|---|---|---|---|
| Squint | `filter: blur(7px) contrast(1.15)` | Mass, figure-ground, hierarchy | form, order |
| Mono | `filter: grayscale(1) contrast(1.1)` | Light, shadow, value structure | light, tectonics |
| Fragment | `transform: scale(2.5)` with `transform-origin` from the view's `fragment:[x,y]` (default: highest-variance quadrant chosen at build) | Material, joint, detail | tectonics, atmos |
| Flip | `transform: rotate(180deg)` | Composition without meaning | order, form |

Filters are used in the Tue deepening step, in the Quiet look of Study's Precedent study (all four), and never on the first blind Pulse.

**Pinch and zoom** on images: native on the dark stage, using `touch-action: pinch-zoom` on a scroll container. No custom gesture library.

**Accessibility.** Each blind image carries `alt_blind` (a neutral description that does not name the building), and the real `alt` appears after reveal. Colour is never the only signal. `prefers-reduced-motion` turns off the sheet slide and the hairline animation (a static "15 s" label replaces it).

---

## 6. Visual design direction

Calm and editorial: an architecture monograph, not an app. Think of the grid of *El Croquis*, the restraint of *DETAIL*, the captions of *Canadian Architect*. There are no badges, confetti, sounds, mascots, red/green right-wrong colours or leaderboards.

- **Type, using system fonts only** (offline-safe, nothing to load in the single file, and iOS's *New York* serif is excellent):
  - Display and reading: `ui-serif, "New York", "Iowan Old Style", Charter, Georgia, serif`. Building names at 32/36 on phone and 44/48 on desktop. Reveal prose at 17/1.55.
  - UI: `-apple-system, system-ui, "Segoe UI", Inter, sans-serif` at 15/1.45.
  - Labels: the UI face at 11.5 px, uppercase, letter-spacing .08em, for small-caps metadata ("LOUIS KAHN · 1965").
  - Numerals: `font-variant-numeric: tabular-nums` in the signals.
  - Drop the Google Fonts link, which costs network and fails offline.
- **Colour.** Keep `light-dark()` tokens and the build.py fallback that rewrites them for older iOS.

| Token | Light | Dark |
|---|---|---|
| `--bg` paper | #F6F4EF | #121211 |
| `--ink` | #161614 | #ECEAE4 |
| `--mute` | #6B6963 | #A19F98 |
| `--line` hairline | #DDD9D0 | #34322E |
| `--acc` drafting cobalt | #2343D6 | #8EA0FF |
| `--accbg` | #E7EBFF | #1F2547 |
| `--stage` image stage (both themes) | #0D0D0C | #0D0D0C |

The cobalt accent is the one colour, used only for "you": his selections and his named lenses. It carries over from v3's sketchbook blue.

- **Layout.** Images are always full width on the phone, with square corners and no shadows. Sections are divided by 1 px hairlines. Captions are small and mute, with the credit always under the image. Generous whitespace (24 px rhythm). The max text measure is 68ch.
- **Light/dark:** follows the system, with a manual override in Settings.
- **Motion:** 180 ms ease-out fades between steps, a 220 ms sheet rise, and the quiet-look hairline. Nothing bounces.
- **Charts:** hairline sparklines and single-hue bars only. Axes use the v3 track style.

---

## 7. Data model

### 7.1 localStorage: `dailycrit.v4`
The primary record is an **append-only event log**. Everything else (scheduler state, metrics, canon) is derived on load and cached in memory. This makes metrics easy to add later, makes migration simple, and makes cross-device merge trivial.

```js
{
  v: 4,
  device: "d7k2",                 // random 4-char id, created once
  created: "2026-12-20T14:02:11Z",
  settings: { theme:"auto", quiet:15, rollHour:4, rotation:"default",
              nudges:true, filters:true },
  meta: { migratedFrom:"dailycrit.v2", migratedAt:"…", lastExport:"…",
          lastImport:"…" },
  session: { day:"2026-12-20", steps:[…], i:2, phase:"why", cur:{…} }, // resume
  statements: [ { id, day, draft, text } ],
  events: [ /* see below, sorted by t */ ]
}
```

**Event envelope:** `{ id:"<device>-<seq>", t:"ISO", day:"YYYY-MM-DD", k:"<kind>", …payload }`. Event ids are unique across devices, so merge is a union by id.

| `k` | Payload |
|---|---|
| `pulse` | `view, p (−3..3, may be fractional after migration), ctx:"blind"|"reveal"|"flash"|"revisit"|"field", surprise?` |
| `why` | `view, lenses[], terms[] (term ids), text, cantSay?` |
| `place` | `view, decade (e.g. 1960, or −1 for pre-1750, 1750 for 1750–1899), region, errYears, regionHit` |
| `subtract` | `view, x, y, none?, kind?, text?` |
| `essence` | `view, text` |
| `filter` | `view, f:"squint"|"mono"|"fragment"|"flip", resp:"grows"|"holds"|"weakens"` |
| `reception` | `id, openGuess, nowGuess, openHit, nowHit` |
| `pair` | `a, b (view ids), win, margin:1|2|3|null, q:"moves"|"hour"|"design"|"like-you"|"plan"|"jury", lens, text, cls:"near"|"contrast"|"repeat"|"opposite"|"jury", juryGuess?, juryHit?` |
| `steal` | `view, over, text` |
| `revisit` | `view, interval:21|180, change, text` |
| `axis` | `id, axis (0–4), v (−2..2)` |
| `keep` | `view` |
| `field` | `blob (IndexedDB key), p, text, place?` |
| `look` | `week, items:[{ref, verdict}]` |
| `correct` | `id, text` (the "disagree" box) |
| `study` | `mode, id, ladder?, answer?, order?, prime?, fav?, hit?` |
| `day` | `complete:true, secs` (session duration, for the 3-minute check) |

Size estimate: about 15 events a day at roughly 180 B is about 1 MB a year, inside the roughly 5 MB localStorage limit for 4 or more years. At 3.5 MB the Taste tab warns and offers "archive events older than 2 years to a file". Field-note images live in IndexedDB (`dailycrit-media`), never in localStorage.

### 7.2 Migration from `dailycrit.v2`
Runs once when `dailycrit.v4` is absent and `dailycrit.v2` is present. **v2 is never deleted.** The game also offers to download a v2 backup file before migrating.

- `ratings[id]` produces:
  - `pulse{blind, p:(r−3)×1.5}`
  - `why{lenses (through OLD), text}`
  - `pulse{reveal}` from `r2`
  - `correct` from `notes`
  - each item in `revisits[]` becomes a `pulse{revisit}` plus a `revisit{text}`
  - `ans` becomes `study{mode:"ask"}`
  - The day comes from `date`, and the event time is set to noon that day.
- `pairs[]` becomes `pair{q:"hour", margin:null, cls:"contrast"}`. These are included in the canon fit at weight 0.75.
- `place` becomes `axis`. `deep` becomes `study{mode:"deep"}`. `tech` becomes `study{mode:"drawing"}`. `defend` becomes `steal`. `days` become `day{complete}`.
- View ids for v2 items are the precedent ids, which are the hero views.

### 7.3 Export and import
- **Export:** Taste → ⚙ → "Back up progress". It downloads `dailycrit-YYYY-MM-DD.json` through a Blob (on iOS Safari this opens the share sheet, where "Save to Files" works). There is also a "Copy to clipboard" fallback, and "include field-note photos" as a checkbox (default on; the images are base64 inside `media{}`).
  ```js
  { format:"dailycrit-export", v:4, exported:"ISO", device, store:{…v4 object minus session},
    media:{ "<blobKey>":"data:image/jpeg;base64,…" } }
  ```
- **Import:** pick a file or paste. The import is validated (format, version), then **merged**: union of events by id, statements by id, settings kept locally, and media added. It shows "Added 214 events from device x9p1; 0 duplicates." This is what lets him combine the GitHub Pages version and the phone file.
- **Nudge:** if `lastExport` is more than 14 days old and there are more than 50 new events, the Taste tab shows one quiet line: "Last backup 19 days ago." Never a modal.

### 7.4 Precedent content schema (v4)
One file per precedent, `src/library/<id>.json`, so agents can add content in parallel and diffs stay clean. It extends the v3 fields and folds in `V3`, `TECH`, `DEEP` and credits.

```json
{
  "id": "salk",
  "name": "Salk Institute",
  "arch": "Louis Kahn",
  "year": 1965, "yearNote": null,
  "place": "La Jolla, California", "country": "USA",
  "region": "usa", "subregion": null,
  "ca": false,
  "type": "laboratory", "scale": "campus",
  "era": "1945-1975", "mv": "Late modernism; Kahn's monumental order",
  "fame": 3,
  "divisive": false,
  "ax": [1, -1, -2, 2, 0],
  "intent": "…", "ask": "…",
  "bf": [["space","…"], ["tectonics","…"]],
  "moment": "…", "idea": "…",
  "cv": ["Kimbell Art Museum", "…"],
  "reception": { "open": "acclaimed", "now": "acclaimed", "note": "…", "src": "url" },
  "subtract": { "text": "Kahn and Barragán removed the planned garden…", "src": "url" },
  "sources": [ { "label": "Architectural Record…", "url": "…", "kind": "magazine" } ],
  "accolades": [ { "award": "AIA Twenty-five Year Award", "year": 1992 } ],
  "juries": [ { "source": "AIA 25-Year", "brief": "…" } ],
  "drop": "2027-01",
  "views": [
    { "vid": "salk", "type": "exterior", "hero": true,
      "alt": "…", "alt_blind": "A paved courtyard between two rows of concrete towers…",
      "credit": { "author": "…", "lic": "CC BY-SA 4.0", "page": "https://commons…" },
      "ph": [["order","…"], ["light","…"]],
      "fragment": [0.62, 0.40],
      "hotspots": null },
    { "vid": "salk_p1", "type": "plan", "caption": "Ground-floor plan",
      "credit": { … }, "ph": [ … ],
      "q": "Tap where the laboratories get their light.",
      "hotspots": [ { "x": 0.3, "y": 0.5, "r": 0.08, "a": "…" } ] }
  ],
  "tech": [ { "vid": "salk_s1", "q": "…", "a": "…" } ]
}
```

Rules:
- `views[].type` is one of `exterior | interior | plan | section | detail | context | model | drawing`.
- `region` is one of 8 guess regions; `subregion` is used for Canada (`west | prairies | central | atlantic | north`).
- `fame` is 1 (obscure), 2 (known) or 3 (canonical), and powers Independence.
- `ph` is **per view**, because "In this photo" depends on the photo. `bf` is per precedent.
- A view without a `credit` is dropped at build, as in v3.
- `src/glossary.json`: `[{id, term, lens, tier, def, contrast, aliases[], anchors[vid], src}]`.
- `src/sequences.json`: `[{id, problem, items[ids in chronological order], prime, note}]`.
- `src/insights.js`: the insight templates, each with a data guard.

---

## 8. Content pipeline

**Source layout:**
```
src/template.html            UI and logic (/*DATA*/ placeholder, as in v3)
src/app/*.js                 logic split: store, scheduler, model, metrics, ui (concatenated at build)
src/library/<id>.json        one per precedent (replaces precedents.js, photo3.js, tech.js, deep.js, credits*.json)
src/glossary.json  src/sequences.json  src/insights.js
raw/<vid>.jpg                originals (git-ignored)
img/<vid>.jpg                processed: max 1400 px long edge, JPEG q80 (Pages)
tools/scaffold.py <key>      makes src/library/<key>.json from research/2-library.json with TODOs
tools/migrate_v3.py          one-off: converts the 35 v3 entries plus credits into library files
build.py                     validates, resizes, and emits all outputs
```

**build.py v4:**
1. Load and **validate** every library file:
   - required fields present;
   - lens keys valid;
   - each view has a credit and an `alt_blind`;
   - the hero view has at least 2 `ph` notes;
   - glossary anchors resolve.
   It fails loudly with a list of problems.
2. Resize `raw/` to `img/`.
3. Emit `index.html` for GitHub Pages, with images by URL and `loading=lazy`, plus `sw.js`, a cache-first service worker for `img/` and network-first for `index.html`, so the Pages version works offline after the first visit and can be added to the Home Screen. Also emit `manifest.webmanifest`.
4. Emit `dist/daily-crit-phone.html`, the single file. It includes the **hero view of every released-or-upcoming precedent plus one extra view each, resized to 640 px at q58**, inlined. It has a **hard budget of 14 MB**: the build drops lowest-priority extra views (context, then model) until the file fits, and prints what it dropped. Views missing from the phone file are skipped by the scheduler. The phone build keeps v3's `light-dark()` fallback rewrite.
5. Print a report:
   - precedent count and % Canadian;
   - Prairie count;
   - views by type;
   - number with a plan or section;
   - era and region histogram;
   - drops by month;
   - phone file size.

**Phone delivery, decided:** **GitHub Pages added to the iOS Home Screen is the primary phone path.** It works on any recent iOS Safari, updates itself and caches offline. The single file remains as an offline fallback and archive. Because a Home Screen app and a file each have their own storage, Benjamin should pick one primary per device and use export/import to merge.

**Adding a precedent:**
1. Run `tools/scaffold.py <key>`.
2. Fill in readings; Claude drafts them with citations, and they are labelled "drafted by Claude" in-game.
3. Put originals in `raw/<vid>.jpg`. Images come from Commons, or from the architect's or magazine's site when Commons is empty (the library's `image_fallback`).
4. Check that the blind images carry no signage or name.
5. Set `drop`.
6. Run `python3 build.py`.

**Launch content (v4.0): 100 precedents.**
- **The 35 existing**, migrated and given `region`, `fame`, `reception` and per-view `ph`.
- **65 from the 124 candidates.** Choose them in this order:
  1. 24 Canadian, including at least 8 Prairie (Winnipeg, Calgary, Edmonton, Saskatoon, Regina area) and at least 3 from 2021–2026;
  2. those with Commons images (96 of 124 have them);
  3. era balance, with at least 10 before 1900 and at least 20 from 2015 or later across the whole library;
  4. at least 12 flagged `divisive`;
  5. those whose `rounds` include plan or section.
- **Canadian share:** 16 existing + 24 new = **40 of 100 (40%)**, well over the 30% floor.
- **Views:** every precedent has a hero. At least 60 have 2 or more views. **At least 25 have a plan or section drawing**, which is needed for Saturdays: about 52 drawing days a year, so 25 drawings plus 30 in drops covers the first year with some repeats of the same drawing used for different questions. At least 10 have a detail view.
- **Glossary:** 112 terms, each with at least 2 anchors. **Sequences:** 5. **Read the drawing:** 20 questions (the existing 9 tech questions plus 11 new). **Insight templates:** 30. **Jury briefs:** at least 6 sources (CA Awards 2025, GG 2024 and 2026, Record Houses, DETAIL Award, EUmies, Stirling).
- **Drops:** the remaining 59 candidates are pre-assigned to `drop` months 2027-02 through 2027-09 at roughly 7 a month, keeping at least 2 Canadian per drop, plus 2–3 genuinely current items added each month by a content session.
- **Consumption check:** about 4.5 new reads a week (Wed, Sat and Sun are not new reads) is about 19 a month, against about 9 a month added. Unseen stock runs down by about 10 a month, so 100 at launch plus drops lasts about 10 months before relying on further content. Later views of the same building (interior on Thursday, plan on Saturday) stretch this further.

---

## 9. Build plan (milestones, smallest playable first)

Content work (M5) can run **in parallel** from M0 onward, by separate agents writing library files.

**M0: Foundations (no visible change yet).**
- New source layout, `tools/migrate_v3.py`, library JSON for the 35, build.py v4 with validation and both outputs, the event-log store, v2→v4 migration, and export/import with merge.
- *Accept:*
  - `python3 build.py` passes validation and produces `index.html`, `sw.js` and a phone file under 14 MB.
  - A synthetic v2 store migrates with every rating, pair, revisit and note present.
  - export → import into an empty store → export produces identical event sets.
  - Importing the same file twice adds 0 events.

**M1: Smallest playable daily.**
- Quiet look, Pulse, Why (lens chips plus text, with the opposites rows stubbed to 2 per lens), Place it, Reveal with re-Pulse, one pair with margin and lens, a close card with a static insight, month dots, and session resume.
- New visual system (system serif, tokens, dark stage) and bottom tabs.
- *Accept:*
  - On a 375×667 viewport a full session can be completed with taps only in ≤ 3:15, measured by the `day.secs` event over 5 test runs.
  - Reloading mid-session resumes at the same step.
  - The name never appears in the DOM (including alt text and the title) before reveal.
  - Lighthouse accessibility ≥ 95.
  - It works when the single file is opened offline.

**M2: Rotation and memory.**
- The weekly rotation table, Subtract, Essence, Filters, Predict the reception, the Flash (hidden re-serve at days 7 and 60, with an alternate view at 60), Then & now (days 21 and 180), the overflow queue, interleaving rules and the Canadian quota.
- *Accept:*
  - A 60-day simulated run (scripted events) shows each weekday's step, ≤1 flash and ≤1 revisit a day, ≥2 Canadian per 7 reads, and no same-region back-to-back.
  - "I can't say yet" reschedules the item to about day 7.

**M3: Taste tab.**
- Bradley–Terry canon with uncertainty, axes, the six signals with minimum-data gating, durability, drift, independence, the tastemaker agreement map, statement drafting and versioning, the insight engine (30 templates), the crit-sheet print view, and the backup nudge.
- *Accept:*
  - On a synthetic profile with known preferences (e.g. always prefers massive), the canon ranking correlates (ρ ≥ 0.8) with the planted order, and the massive axis leans massive.
  - Each signal shows "n of N" before its threshold.
  - The statement draft renders five lines from data, and edits persist as new versions.

**M4: Vocabulary.**
- `glossary.json` (112 terms), opposites rows with tier unlocks, long-press term cards with anchors, text matching with aliases, the generic-word nudge, and Notebook → Words.
- *Accept:*
  - Tier 2 unlocks after 5 distinct tier-1 uses in a lens.
  - Every term card shows at least 2 anchor images.
  - The nudge fires at most once per session.

**M5: Content to 100 and delivery.**
- The 65 new precedents, views, drawings with hotspots, reception, fame, `drop` assignments, the Pages deploy, and service-worker offline.
- *Accept:*
  - The build report shows 100 precedents, ≥40% Canadian, ≥8 Prairie, ≥60 with 2+ views, ≥25 with a plan or section, and 0 validation errors.
  - Spot-check: 10 random blind images contain no legible name.
  - The Pages URL works offline after one visit on iOS Safari.

**M6: Study and the scrapbook.**
- Precedent study (all precedents with 3+ views), Read the drawing (20), Sequences (5), the pair run (capped at 20 a day), Jury day, the monthly drop banner and priority, and the scrapbook (Keep plus field notes in IndexedDB, included in export).
- *Accept:*
  - Changing the clock to a new month surfaces that month's drop.
  - A field-note photo survives export/import onto a fresh browser.
  - Sequence ordering is scored, and prime and favourite are recorded.

**M7: Review and polish.**
- A third-party design and code review, a copy pass (plain, second person, no "correct"), a performance check (first paint under 1.5 s on Pages over 4G, and the phone file opening in under 4 s), and an updated README and HANDOFF.

---

## 10. Risks and open questions

**Risks (handled by the plan):**
1. **Content volume and accuracy.** 65 new precedents × (readings, reception, subtract, per-view notes) is the largest job. *Mitigation:*
   - parallel content agents, one file each;
   - a citation required for `reception` and `subtract`;
   - `subtract` is optional, and the "choice or constraint?" fallback covers its absence;
   - the "drafted by Claude" label and the disagree box stay.
2. **Images for recent Canadian work** (about 28 candidates have no Commons image). *Mitigation:* use the architect's or magazine's site per `image_fallback`, credited as in `creditsx.json`. Prefer Commons-rich candidates for launch.
3. **Phone file size.** *Mitigation:* a 14 MB budget with priority dropping, and Pages as the primary path.
4. **Split progress across devices.** *Mitigation:* merge-import by event id, and the backup nudge.
5. **Metrics are noisy at small n.** *Mitigation:* minimum-data gating, trend lines rather than single numbers, and the formulas visible on tap.
6. **Ritual fatigue** (a quiet look every day). *Mitigation:* a configurable length, skip after 8 s, and an opt-out after 30 days.
7. **Recognition contaminates blindness** (he will know Ronchamp). This is accepted. Independence is measured on `fame` differences, and obscure work is the majority of new reads (aim for 60% with `fame` ≤ 2).

**Questions that truly need Benjamin (only these):**
1. **Phone path.** Is GitHub Pages saved to the Home Screen acceptable as the primary way to play on the phone, with the single file as a backup? (Default: yes.) Also, how does he currently open the phone file? If it opens in a viewer that doesn't keep localStorage, the single file cannot hold progress.
2. **Paywalled drawings.** DETAIL's 1:20 sections and some Canadian Architect pages need his login. (Default: launch with Commons and architect-site drawings, and ask him to save a handful of DETAIL sections only if Saturdays run short.)

Everything else in this spec is decided. If a default in §2 turns out wrong in play (quiet-look length, pair question wording, rotation), it is a setting or a one-line content change, not a redesign.
