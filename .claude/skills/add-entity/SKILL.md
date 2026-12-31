---
name: add-entity
description: Implement a new spawnable entity, enemy, hazard or pickup in space-rocks (e.g. the planned salvage, beacon, shielded, mothership, doppel types). Use whenever a level needs a spawn type that doesn't exist yet, or the task asks for a new enemy, boss, hazard or environmental effect.
argument-hint: "[entity type and behaviour]"
model: sonnet
---

# Add a new entity type

Task: $ARGUMENTS

Follow the pattern of the closest existing entity. Good references are `src/entities/plasmacloud.js` (hazard), `civilian.js` (friendly), `drone.js` / `bomber.js` (enemies) and `cargo.js` (loot).

## Read first
- The closest reference entity file, and its config block in `src/config.js`.
- In `src/game.js`, grep for that entity's array (e.g. `_plasmaClouds`) and read only ~15 lines around each hit.
  Don't read game.js top to bottom: it is ~3.1k lines and the grep finds all 8–10 wiring points.
- The levels that will spawn it (`LEVELS.md` / `src/levels.js`).

## Checklist (every item, in this order)
1. **Config:** add an UPPERCASE export block in `src/config.js` holding every tunable (sizes, speeds, timers, colours, loot). No magic numbers in the entity file.
2. **Class:** create `src/entities/<name>.js` exposing `pos`, `radius`, `update(dt, bounds)` (calls `wrap`) and `draw(ctx, bounds)` (uses `drawAtWrappedPositions`). Spawn options are passed as `opts`, with defaults taken from config.
3. **game.js:**
   - import the class and the config block
   - initialise the array in `_clearField()` (the smoke test fails if it's missing there)
   - add an `else if (entry.type === '<name>')` branch in `_spawnInitialAsteroids`, using the safe-radius placement loop
   - update pass in `update()`
   - collision passes with `circlesOverlap(a, b, this.bounds)`: player bullets (`_shootHostiles` + `_reap`, or `_shootTargets` if one hit destroys it), ship (add it to the `touching(...)` list, which respects `ship.dead` and `_invulnTimer`), free civilians if hostile (`_strikeCivilians`)
   - render call in `render()`, ordered sensibly against the other layers
   - if it must be destroyed to finish the level, add it to the level-complete condition (`// Level complete:` in `update()`)
   - if it's an enemy, review the `playMusic('enemy' | 'playing')` switching
   - if it should keep animating behind GAME OVER, add it to `_updateGameOver` / `_renderGameOver`
4. **Audio (optional):** add a `play<Name>…()` function to `src/audio.js` (procedural Web Audio, same style as its neighbours).
5. **Levels:** in the `src/levels.js` header comment, mark the type `- DONE!` so `check:levels` treats it as built.
6. **Docs:** add a spawn-options table and notes to `LEVELS.md`. If it's listed in `FUTURE.md`, move it to `FUTURE-COMPLETE.md` (steps in that file's header).
7. **Dev sandbox:** to try it in isolation, add it to `LEVEL_ZERO.spawn`. The user launches that with Shift+0 on the title screen. Tell them it's there; don't remove their existing sandbox entries without asking.

## Verify
- Make all edits first, then run `npm test` once (the hook already syntax-checks each edit). Re-run only after a fix.
  The level sweep exercises every level that uses the new type; the `check:levels` warning for the type disappears.
- One visual check: `npm run screenshot -- <a level that uses it> 4`, then look at the PNG.
  Write a custom Playwright script only if the entity has states a plain run won't reach (e.g. a trigger),
  and capture every state in that one run.
