---
name: add-level
description: Add, edit or rebalance a level in space-rocks (spawn lists, story text, bosses, LEVEL_ZERO dev sandbox). Use whenever the task touches src/levels.js or LEVELS.md, or asks for a new wave, mission or story beat.
argument-hint: "[level number or description of the change]"
---

# Add or edit a level

Task: $ARGUMENTS

## Read first
1. `LEVELS.md`: schema, per-type spawn options, and the table for the act you're changing.
2. The level's entry in `src/levels.js` plus its neighbours. Story text chains: each `storytext` opens with the aftermath of the previous level, so read the one before and after.
3. To see every spawn type the game supports today, run `npm run check:levels`. Types are derived from `_spawnInitialAsteroids` in `src/game.js` plus the keys of `ASTEROID.sizes` in `src/config.js`.

## Rules
- `id` must equal the 1-based array position.
- If the text says how many crew are left, or who quit, match it in `DECKS.crewByLevel` (`src/config.js`): the station shows them walking about.
- Only use supported spawn types. An unknown type is **skipped at runtime with only a console warning**, and `check:levels` reports it as an error. Types listed as planned in the levels.js header (not marked DONE) are skipped until they're built; to build one, use the `add-entity` skill first.
- A spawn option that isn't listed in LEVELS.md for that type is silently ignored. Check `_spawnInitialAsteroids` if unsure.
- Story text: match the existing voice (dry, sardonic Commander narrator). Write it as a ``story`...` `` tagged template (see any existing level): plain prose, each paragraph on one line, a blank line between paragraphs, no `\n` or quote escaping. Keep it a similar length to its neighbours.
- `LEVEL_ZERO` is the user's personal dev sandbox (Shift+0 on the title screen). Its spawn list changes constantly, so don't tidy or "fix" it unless asked, and don't document its contents in LEVELS.md.

## Steps
1. Edit `src/levels.js`.
2. Update the matching row in the act table in `LEVELS.md`, plus the "Notes" bullets if the level introduces something new.
3. Verify:
   - `npm run check:levels` must report 0 errors.
   - `npm run test:smoke` plays every level for about 20 s of simulated time and fails on runtime errors.
   - For a visual check, run `npm run screenshot -- <level> 3`, then look at `test-results/level-<n>.png` and `test-results/level-<n>-station.png`.
4. Report what changed, and any warnings the checks printed.
