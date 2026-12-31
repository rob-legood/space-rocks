# CLAUDE.md — space-rocks

A vector-style space shooter: a 50-level story campaign with a space station, upgrades, enemies and hazards. Vanilla JS + Vite + Canvas 2D, with no runtime dependencies. Deployed to Cloudflare Pages from `main` by `.github/workflows/deploy.yml`; the deploy is gated on `npm test`.

```
npm run dev            # Vite dev server (http://localhost:5173). ?level=N starts new games on level N
npm test               # unit tests + level-data check + Playwright smoke test (~15 s). Run before every commit
npm run check:levels   # level data only, no browser
npm run screenshot -- <level> [seconds] [--keys=ArrowUp,Space]   # PNGs in test-results/
npm run build          # production bundle to dist/
```

## Verify your work
- Run `npm test` after any code change. The smoke test plays every level and fails on any runtime error.
- For visual or gameplay changes, take a screenshot and **look at it** before saying the change works (see the `playtest` skill).
- A PostToolUse hook runs `node --check` on every JS file you edit and reports syntax errors back to you.

## Rules
- **Every tunable lives in `src/config.js`.** Entity files import their config block; they never hard-code speeds, sizes, timers or colours.
- **Frame-rate independence:** scale motion by `dt` (at most 1/90 s; a frame may run several updates, see `LOOP`). Use `Math.pow(x, dt)` for decay.
- **Toroidal world:** wrap with `wrap(pos, bounds)`, draw with `drawAtWrappedPositions()`, collide with `circlesOverlap(a, b, this.bounds)` and aim with `wrappedDelta(a, b, bounds)`. Never hand-write the wrap: energized walls (`bounds.walls`) switch it off. Add new entity arrays to `_updateWalls` in `src/walls.js`.
- **Steering:** turn anything the player flies with `steer()` from `src/entities/ship.js`, which handles the keys and a controller's stick.
- **Input:** consume one-shot keys every frame in every state, even ones the state ignores, so presses don't replay later.
- **Canvas state:** wrap any style change (stroke colour, alpha, font) in `ctx.save()` / `ctx.restore()`.
- **New state arrays** are initialised in `Game._clearField()`, which runs for a new game, a new level and GAME OVER. The smoke test fails if one is missing there.
- **Anything new kept between runs** (localStorage) must be added to `_campaignProgress` and `_eraseCampaign` in `src/settings.js`, so RESET CAMPAIGN erases it and its dialog says so.
- **Nightmare health:** anything new with hp goes through `src/difficulty.js` (`Asteroid`, `BossPart` and `_buildHostile` already do). Every level needs a spawn entry with `nightmare: true`; `check:levels` fails without one.
- **Unbuilt spawn types are skipped.** A spawn type the game doesn't handle reaches the asteroid fallback in `_spawnInitialAsteroids`, which logs a console warning and skips it, so the level loads without it. `check:levels` lists the levels affected (planned types warn; any other unknown type is an error).
- Commit message style: `vX.Y.Z Short description`. A minor bump is for a new feature or entity; a patch bump is for fixes. In the same commit, run `npm version X.Y.Z --no-git-tag-version` so `package.json` and the lockfile match the message. The title screen shows that version.

## Skills (use them, they carry the full procedure)
| Task | Skill |
|------|-------|
| New or changed level, spawn list, story text | `add-level` |
| New enemy / hazard / pickup / spawn type | `add-entity` |
| New or changed ship upgrade (every new door gets its own room art) | `add-upgrade` |
| New or changed music track | `add-music-track` |
| Run, screenshot or verify the game | `playtest` |

## File map
```
src/
  main.js          entry. Dev only: ?level=N, window.__game
  game.js          the Game class: state machine, spawning, update/collision passes, render, HUD (~3.1k lines; grep for section comments)
  station.js       Game mixin: the space station (docking, story window, upgrade doors)
  station-scene.js the station's scenery: dock pane art, decks, crew, the cat, and each door's room (ROOM_PROPS)
  effects.js       Game mixin: particles, debris, explosions, the salvage beam
  rewind.js        Game mixin: the DO-OVER rewind (snapshot, screen recording, playback)
  brood.js         Game mixin: THE NURSERY, calling one of the Queen's children to fight (Down)
  ship-shield.js   Game mixin: THE BUBBLE, the player's own shield (hits taken, the bounce, its HUD ring)
  heat.js          Game mixin: weapon heat (HEAT SINK and COOLANT doors), overheating and its bar
  walls.js         Game mixin: energized walls (edges that bounce instead of wrapping), bank shots, the bank sight
  hull.js          Game mixin: inside the Architect's ship: deadly walls, the camera that follows the ship, checkpoints
  save.js          Game mixin: SAVE & QUIT at the station, CONTINUE on the title screen
  timeline.js      Game mixin: PAY IT BACKWARD, the door that outlives a run: its stored tier, the head start, and the cinematic that delivers the money
  nightmare.js     Game mixin: NIGHTMARE CAMPAIGN: its unlock, and the title-screen scene that adds it to the menu
  difficulty.js    its health rules (rockHp, hostileHp, bossHp), read wherever rocks, enemies, bosses and boss parts are built
  settings.js      Game mixin: SETTINGS on the title screen, and RESET CAMPAIGN
  portal.js        Game mixin: DO NOT OPEN. EVER.: the title-screen reveal and the small self-playing game behind the door
  intro.js         campaign intro: captain's log text box, scripted cinematic, title card
  ending.js        Game mixin: the end of the campaign after L50: ENDGAME_TEXT at the dock, THE END, back to the title
  config.js        all tunables, one UPPERCASE export per system
  levels.js        INTRO_TEXT, LEVELS[50], REWIND_TEXTS, LEVEL_ZERO dev sandbox (Shift+0 on title screen), getLevel(n), ENDGAME_TEXT
  upgrades.json    upgrade definitions
  input.js         keyboard and controller state + consume*() one-shot flags
  audio.js         procedural Web Audio sound effects (play*())
  music.js         procedural look-ahead sequencer, TRACKS, playMusic/stopMusic
  entities/        ship, bullet, asteroid, enemy, drone, stealth, bomber, cargo, mine,
                   comet, blackhole, plasmacloud, civilian, wormhole, starfield, doppel, mulligan,
                   salvage, beacon, shield (a component others wear), child (a freed drone's looks),
                   boss (shared boss framework), bosses/ (tesseract.js is the Truth's shape; per-boss classes + registry; cathedral.js is the Inquisitor's scenery,
                   jailer.js a spare boss; dreadnought.js is the Architect and dreadnought-hull.js his ship, walls and hazards; queen-leash.js is the end of the Queen's fight, queen-art.js her teeth; original-finale.js is the end of the Original's)
  utils/           vector.js, canvas.js (drawPolygon, drawAtWrappedPositions, wrap), collision.js, walls.js (bounceOffWalls),
                   prompts.js (keyHint: draw every on-screen key prompt through it, so it names the controller's buttons),
                   save-data.js (checks a stored save, and the stored PAY IT BACKWARD tier), story.js (the story`` tag for level text)
scripts/           check-levels.mjs, level-data.mjs, screenshot.mjs
tests/             unit/*.test.mjs (node:test), smoke.mjs, harness.mjs (Playwright + Vite)
.claude/           settings.json (shared permissions + hook), hooks/, skills/
```

## Docs (read the one for the system you're touching)
- `docs/ARCHITECTURE.md`: design decisions and how things work (state machine, input, collision, warp/respawn, economy).
- `LEVELS.md`: level schema, spawn options per type, all 50 levels. Update it when levels or spawn types change.
- `UPGRADE.md`: the upgrade system and the tier tables. Update it when upgrades change.
- `SONGS.md`: the music system and every track. Update it when tracks change.
- `DEVTOOLS.md`: the Shift+0 dev sandbox and the dev-mode cheat keys (F2, then Shift+H lists them all on screen). When you add a dev key, add it here and to that pop-up list, `DEV_HELP.keys` in `src/config.js` (a unit test fails if it's missing there).
- `STORY.md`: open review notes on the campaign story text. Remove notes as they're fixed or rejected.
- `FUTURE.md`: the backlog, unbuilt ideas only. When an item ships, move it to `FUTURE-COMPLETE.md` in the same commit, with its version. If only part shipped, move that part and leave the rest.
- `FUTURE-COMPLETE.md`: what shipped from the backlog, with the decisions behind it. Its header has the steps for moving an item. No need to read it unless you want that history.
