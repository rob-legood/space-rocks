---
name: playtest
description: Run, screenshot or smoke-test the space-rocks game to verify a change actually works in the browser. Use after any gameplay, rendering, level or UI change, and whenever asked to run the game, check how something looks, or confirm a fix.
argument-hint: "[level number or what to check]"
---

# Playtest the game

Task: $ARGUMENTS

Everything here runs headless Chromium through Playwright, against the Vite dev server that the scripts start themselves. You don't need `npm run dev` running.

## Tools
- `npm test` runs three checks in about 15 s. This is what CI gates deploys on.
  - `test:unit`: utils tests (collision, vectors, wrap)
  - `check:levels`: validates level data with no browser; warns about levels that use unbuilt spawn types
  - `test:smoke`: real key-driven flow (splash → station → playing), then a sweep that simulates ~20 s of every level with an invulnerable ship. Fails on any runtime error. On failure it writes `test-results/smoke-failure.png`.
- `npm run screenshot -- [level] [seconds] [--keys=ArrowUp,Space]` starts a new game on that level, launches, plays for N seconds (holding the given keys), then writes:
  - `test-results/level-<n>-station.png` (station or story panel)
  - `test-results/level-<n>.png` (gameplay)

  Read the PNGs with the Read tool to inspect them.
- Ad-hoc checks: in dev builds the game is `window.__game`, and `?level=N` starts every new game on level N. Use `openGame()` / `driveToPlaying()` from `tests/harness.mjs` in a short script in the scratchpad (not in the repo) to inspect state, e.g. `page.evaluate(() => window.__game._score)`.

## Procedure
1. Run `npm test`. If it fails, fix it before anything else.
2. If the change is visual or level-specific, screenshot the most relevant level and look at it. Say what you saw; don't just report that the file exists.
3. Report pass/fail with the actual output lines. Mention any new warnings.

Key codes the game reads: arrows or WASD to steer and thrust, Space (or Enter) to fire or select, ↑↓ for menus, F2 to toggle dev mode, then Shift+H for the list of dev keys (`DEV_HELP` in `src/config.js`; details in `DEVTOOLS.md`).
