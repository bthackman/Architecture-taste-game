# Handoff: taste game redesign

Updated: 2026-12-19 12:45 (America/Edmonton). Read this first if you are picking the work up.

## Goal
Benjamin asked (2026-12-19) for a research-led redesign of the Daily crit game, with these agents:
1. Rick Rubin / *The Creative Act*: how taste is developed, applied to the game.
2. Magazines (Architectural Record, Detail, Canadian Architect): widen the precedent library, current and historical.
3. Expert game designer + UI builder: the game's structure and how it runs.
4. Academic literature: taste, vocabulary, history, why things trend.
5. Orchestrator (main session): synthesize -> plan -> third-party review -> build -> review -> push.

Standing choices from Benjamin:
- "Best taste game," whatever it turns out to look like. Reshape anything if the research supports it. Keep the core framing: taste is personal, not right answers.
- Use defaults; ask only the most critical questions.
- Host via GitHub Pages (repo is public, which he's fine with) and also keep the single-file phone build (his iOS is below 26.2).
- Copyright isn't a concern (personal app). Credit images anyway.
- Back up to GitHub + update this file roughly every 25% of the work.
- He's fine with this running over several 5-hour usage windows.

## Status
| Phase | State | Output |
|---|---|---|
| Repo set up | done | this repo |
| Research 1, 2, 4 | done | research/1-rubin.md, 2-library.md/.json (124 candidates), 4-academic.md |
| Game design (3) | done | research/3-game-design.md | research/game-design.md |
| Spec review + plan | done | research/5-review.md (build with changes), PLAN.md (authoritative) |
| Build (engine, library, vocabulary agents in parallel) | running | src/app, src/library, src/glossary.json |
| Build review + fixes | not started | |

## Next step
Three build agents are running per PLAN.md 'Work split'. When they finish, run build.py, have an independent agent review the build, fix, push, and update README/HANDOFF.
