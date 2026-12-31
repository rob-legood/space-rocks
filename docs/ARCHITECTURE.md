# Architecture & design decisions

Detailed notes on *why* the code is shaped the way it is. CLAUDE.md links here; read the relevant section before changing that system. Corrected for v0.17.

## Game loop & timing

**Frame-rate independent updates.** `dt = Math.min((time - lastTime) / 1000, LOOP.maxFrame)`. The 1/30 s cap stops entities teleporting after a tab-restore pause. Ship friction uses `Math.pow(SHIP.friction, dt)` for correct exponential decay at any frame rate.

**Sub-steps.** `_loop` splits each frame into updates of at most `LOOP.maxStep` (1/90 s), so `update()` can run several times per render. Collisions only test where things are at the end of an update; at 30 fps a bullet used to pass straight through a tiny rock. Raise the top speed or shrink the smallest radius of anything and check that a closing pair still can't cross in one step.

**Errors don't stop the loop.** `_loop` requests the next frame first, then runs update and render each inside `_guard()`, which logs a distinct error once and resets the canvas context. The smoke test still fails on it, because it collects console errors.

**State machine.** `Game._state` is one of `'splash' | 'intro' | 'timeline' | 'station' | 'entering' | 'playing' | 'levelcomplete' | 'exiting' | 'ending' | 'gameover' | 'rewind'`. `update` and `render` branch on it at the top and return early.

- **Flow:** splash → (NEW CAMPAIGN) `_resetGame()` (level 1) → `_startIntro` → intro → `_startStation`, or (Shift+0) `_resetGame(0)` for the LEVEL_ZERO sandbox → station → (LAUNCH) `_startEntering` → entering → playing → levelcomplete (exit wormhole appears; with the WORMHOLE EARPLUGS it opens while still `playing`, once only rocks are left) → exiting → `_advanceLevel` → station …
- **Campaign intro** (`src/intro.js`, tunables in `INTRO`): an `Intro` object owned by the game while `_state === 'intro'`, with its own phases `'text'` (the captain's log from `INTRO_TEXT` in `levels.js`; Space continues) → `'cinematic'` → `'title'` (SPACE ROCKS card) → `'done'`, when the game calls `_startStation`. Esc skips it at any point. It only plays when the campaign starts on level 1, so `?level=N` goes straight to the station. The cinematic is scripted, not simulated: the ship's pose and every rock's position are pure functions of cinematic time (`shipPose`, `buildRails`), so it plays the same at any frame rate, and `tests/unit/intro.test.mjs` checks that the clip rock touches the ship, the close calls miss, and no two rocks cross on screen.
- **Ending** (`src/ending.js`, tunables in `ENDING`): leaving L50 calls `_startEnding` instead of `_advanceLevel` alone. It docks as usual but with `ENDGAME_TEXT` and `_ending` set, which hides the level number and SAVE & QUIT. Closing the last page goes to state `'ending'`: the dock, a fade, the title card, then the title screen.
- **Station sub-phases** (`_stationPhase`): `'docking'` → `'storytext'` (waits while the story window is still open) → `'docked'` → `'launching'`. The story window (`_storyOpen`) spans the width under the pane and opens on arrival, over the docking animation; Space closes it at any point. Once docked, the pane is the LAUNCH button over a 5×4 grid of upgrade doors (`_doorIndex`: `-1` = pane/LAUNCH, else the grid slot). Doors are revealed on entering `'docked'` (`_revealDoors`); see `UPGRADE.md` for the shop.
- **Timeline cinematic** (`src/timeline.js`, tunables in `TIMELINE`): once the PAY IT BACKWARD door has been bought in any run, `_takeHeadStart` sets `_headStart` on a new campaign and the intro leads to state `'timeline'` before the station. A `Handout` delivers the money: `_score` follows its `paid`. Like the intro, the choreography is pure functions of time. The rocks are laid out at random by `layRocks`, which rejects any path that would touch the ship, the device, a wormhole or another rock.
- **The stored tier** lives in its own `localStorage` key. `_syncTimeline` (new game, CONTINUE, purchase) raises both the run and the store to the higher of the two.
- **Station scenery** (`src/station-scene.js`, tunables in `DECKS` and `DOCK_ART`): the dock pane's artwork and the cutaway behind the doors. `_startStation` makes a `StationScene` per visit. It's decoration: no input, nothing saved, nothing in the shop reads it. The crew and the cat each run a list of steps (walk, wait, climb, ride the lift, use the transporter), and `_planCrew` / `_planCat` write the next list when one runs out. One rider at a time has the lift, and one the transporter; the others wait. `DECKS.crewByLevel` thins the crew as the story text says, so **change it when the text says who is left**. `drawDockBackdrop` is separate from `drawDockStation` so the view can change with the story later.
- **Spawning:** `_advanceLevel` (and `_resetGame`) spawns the next level's entities up front; they stay frozen until `'playing'`. `_spawnInitialAsteroids` splits each entry into single instances (`_splitEntry`) and builds each with `_placeEntry(entry, x, y)`, which returns a rock without adding it to the field so its caller decides where it goes.
- **Delayed arrivals:** an entry with `minSpawnTime`/`maxSpawnTime` (and every `enemy`/`boss`, plus any untimed `WARP_IN_TYPES` hostile, which gets `ARRIVAL.startMinTime`–`startMaxTime`) waits in `_pendingEnemySpawns`. With the field empty, `_hurryNextWave` moves every timer up so the next one lands soon. `_arrivalLead(p)` s before its timer runs out, `_startArrival` moves it to `_arrivals`, which `_updateArrivals` runs in every state. A rock goes through a **rift**, which owns the rock until it has cleared the tear, so the collision passes, bosses and bullets never see it: it's harmless by construction, not by a flag. The rift draws only the part of the rock that is in front of the tear (a clip). Once clear, the rock joins `this.asteroids` at the throw speed, and `Asteroid.cruise` eases it down to its own speed. Any other type gets a **flare**, which calls `_placeEntry` when it ends. Bosses skip both and keep the arena pull-back. While the camera is mid pull-back, other arrivals are held until it lands: their spot is picked in the grown world, which the camera may not show yet. The level-complete check waits until every arrival has `landed`. A rift's seal animation doesn't hold up completion.
- **Pause** is an overlay flag, not a state: `_paused` freezes whichever of `PAUSE.states` is underneath (playing, levelcomplete, entering, exiting, station). `update()` consumes the Esc/P press every frame; while paused it runs only `_updatePause` (RESUME / QUIT TO TITLE, plus SAVE & QUIT at the station), and `render()` draws the frozen scene via `_renderScene()` then `_renderPause`. Pausing stops the thrust and salvage hums and turns the music down with `setMusicLevel(PAUSE.musicLevel)` rather than stopping the sequencer. A hidden browser tab (`visibilitychange`) or a window losing focus (`blur`) pauses too. QUIT TO TITLE goes through `_resetGame()`, like dismissing GAME OVER.
- **SAVE & QUIT** (`src/save.js`) puts a run away; it isn't a second chance, which is the DO-OVER door's job. It saves only at the station, to a versioned `localStorage` slot (`SAVE`; the campaign and NIGHTMARE CAMPAIGN have one each), and returns to the title, where CONTINUE or CONTINUE NIGHTMARE appears while `_saves` has that run. A continued run (`_fromSave`) erases the slot in `_startEntering`, not on loading, so a crash at the station costs nothing. Other runs leave the slot alone, and saving over it asks first. `parseSave` rejects or repairs bad data. **New per-run state set at the station must be added to `_writeSlot`, `parseSave` and `_continueRun`.** In production builds, closing the page mid-run asks first (`_runAtRisk`, `main.js`).
- **NIGHTMARE CAMPAIGN** (`src/nightmare.js`, tunables in `NIGHTMARE`): `_startEnding` stores `'unlocked'`, so closing the page during the ending can't lose it. The next time the title screen is up, a `Reveal` plays and the menu ignores input; at its end (or on Esc) `'revealed'` is stored and the item stays. `_resetGame(level, { nightmare })` sets the mode for a run, in `_nightmare` and in `src/difficulty.js`. The health rules live in that module because bosses build rocks and parts themselves, without the Game. `_spawnInitialAsteroids` skips `nightmare: true` entries in a normal run.
- **SETTINGS** (`src/settings.js`, tunables in `SETTINGS`) is drawn over state `'splash'` while `_settings` is set, in place of the title menu. RESET CAMPAIGN is its only setting. Its dialog starts on CANCEL and lists what this browser holds (`_campaignProgress`), so it never names a door the player hasn't found; with nothing stored the item is greyed out. `_eraseCampaign` clears the saved run too, because continuing a run that owns PAY IT BACKWARD or DO NOT OPEN. EVER. would store them again.
- **Render isolation:** each `_render*` helper wraps its body in `ctx.save()` / `ctx.restore()`, so `textAlign`, `font` and similar state can't leak into the game render.

## Input

**Lost focus.** The browser never sends the keyup for a key held as the window loses focus, so `Input` releases every held key on `blur`.

**Edge-triggered input.** `Input` suppresses OS key-repeat (`if (!e.repeat)`) on keydown. The `consume*()` methods (`consumeFire`, `consumeUp`, `consumeDown`, `consumePause`, and the dev-key ones) each return and clear a one-shot flag.

Every state drains every consume flag every frame, even the ones it doesn't use. For example, `_updateGameOver` drains Up/Down. Otherwise a press made while dead or on another screen would replay later, e.g. a queued menu jump on return to splash, or a shot on the respawn frame. A menu that opens over the flight (pause, the dev panels) calls `_dropPresses` first, because nothing drains Up while flying.

**Controllers** (tunables in `GAMEPAD`). Browsers send no events for controller buttons, so `_loop` calls `input.poll()` once per frame, before the updates. It sets the same flags the keys do, plus `aim`.
- **Held flags** (`left`, `right`, `thrust`, `fire`) are the keyboard's or the controller's. `poll` writes them only when the controller's change.
- **Stick:** `input.aim` is where it points (rad), or null. `steer()` in `ship.js` turns a heading the short way round to it, at the usual turn rate, and stops there; left/right win over it. Anything the player steers must turn through `steer()` (the ship, its echoes, the Truth Engine's rocks, hole and boss), and ask `isTurning()` whether it still is.
- **One-shots** compare with the last poll. In menus a stick counts as one press per push, in the direction it leans most, and re-arms at the centre; `on`/`off` thresholds stop it flickering at the edge.
- **`flying`** (`Game._flying`) changes two things: B is Esc in menus but does nothing in flight, and the stick only aims in flight, so pulling it down doesn't call a child.
- **Focus:** a background page still sees the controller, so `poll` ignores it without focus. Unplugging the controller in use pauses.
- **Layout:** only controllers the browser reports with the `standard` mapping work; on others the button numbers mean something else.
- **Prompts:** hints are written for the keyboard. Draw them through `keyHint()` (`src/utils/prompts.js`), which names the buttons instead while a controller was the last thing used.

## Rendering

**Dual-edge wrap rendering.** `drawAtWrappedPositions(pos, radius, bounds, drawFn)` in `canvas.js` takes the Cartesian product of up to two x-positions and two y-positions (normal + mirror), so it makes up to four draw calls and an entity slides smoothly across edges and corners. For asteroids the threshold radius is `radius * (1 + ASTEROID.jaggedness)`, the furthest a jittered vertex can reach.

**drawPolygon convention.** Shapes are defined in local space with the front at +x. `drawPolygon(ctx, points, {x, y, angle, scale})` translates, rotates, then strokes. The ship's nose is at `{x: SHIP.size, y: 0}`, and bullets spawn at `ship.pos + fromAngle(ship.angle) * SHIP.size`.

**Colour isolation.** `drawPolygon`'s internal save/restore covers only the transform. Wrap any coloured stroke (e.g. the ship's flame) in your own `ctx.save()` / `ctx.restore()`, or the colour leaks into later draws. Coin `globalAlpha` follows the same rule.

## Collision

**Toroidal collision.** `circlesOverlap(a, b, bounds)` wraps each axis delta at the halfway point before squaring, which matches the visual wrap exactly. There's no sqrt: the comparison is done in squared space. Every collision pass uses it.

**Bullets vs asteroids.** Each bullet hits at most one asteroid (`break`). Hits are gathered into a `Map` (asteroid → `{damage, impactPos}`) and applied after the loop, so two bullets hitting one asteroid in the same frame stack their damage but split it only once. Asteroids with `dyingDuration` run a countdown before exploding and are immune while `dying`.

**Damage gate and shields.** Player bullets damage things through one gate in `game.js`:
- `_damage(target, amount, at, hitFlashDuration)` covers hostiles with plain hp: enemy, drone, stealth and bomber.
- The asteroid pass and `_hitDoppel` keep their own death handling, but call `_absorbByShield` first.

A shield is a component (`src/entities/shield.js`) held in `entity.shield`, attached at spawn from the `shield` option: asteroids in `_spawnInitialAsteroids`, hostiles in `_spawnHostile` (which wraps `_buildHostile`). Children of a split asteroid don't get one. The game owns every shield, and entity classes don't know about them:
- **Update:** each frame, `_shieldOwners()` collects them. `_updateShields` ticks timers and applies plasma-cloud strips and shockwave pops.
- **Bullets:** `_bulletsVsShields` catches player bullets at the shield's rim (`radiusFor(owner)`, which uses `outerRadius` for jagged asteroids). It runs before the body passes, so a bullet is absorbed or deflected before it can reach the body.
- **Ramming:** `_shipVsShields` runs before the ship-collision passes, so a `bounce` shield pushes the ship out before it can touch the body.
- **Drawing:** `_drawShields` runs after all hostiles.

**The player's shield** (`src/ship-shield.js`, THE BUBBLE door) is the same component in `ship.shield`, but it isn't one of `_shieldOwners()`: those are for things the player shoots. `_hitShip(by)` is the gate for anything lethal that touches the ship, and calls `_killShip` if the bubble is down. A new hazard should call `_hitShip`, unless it's meant to kill through the bubble, as black holes and plasma exposure do. The ship's collision radius doesn't grow with it. `_chargeShipShield` fills it at launch and on respawn, so nothing about it is saved but the door and its tier.

While a shield is up, `absorb()` eats the whole hit, with no spill-over into hp. Flavours are `SHIELD.presets` in `config.js`, and spawn options override any field (LEVELS.md has the table). Instant kills (explosions, mines) bypass the gate.

**Pass ordering matters.** Bullet-vs-cargo, mine and comet passes run before the bullet filter and skip `b.dead`, so a bullet already spent on an asteroid can't also hit something else in the same frame.

## Ship life cycle

**Invuln blink phase.** The blink comes from *elapsed* invuln time: `Math.floor((INVULN.invulnDuration - invulnTimer) / INVULN.blinkInterval) % 2`. That guarantees the ship is visible at the moment of respawn; counting down instead hit a floating-point quirk that started the ship hidden. The first life also starts with full invuln, to match every later respawn.

**Warp respawn.** On a non-final death, `_killShip` sets `ship.dead = true` and `_warpPhase = 'out'`.
- At `WARP.outDuration` the ship teleports to a random position, at least `WARP.holeClearance` from any black hole, and the phase becomes `'in'`.
- At `WARP.inDuration` the ship comes back to life with full invuln. Black holes neither pull nor kill an invulnerable ship.
- Rendering scales the hull around its centre (1→0 on the way out, 0→1 on the way in) and draws two expanding cyan rings.
- The HUD shows `_lives + (warpPhase === 'out' ? 1 : 0)`, so the life icon drops when the ship visually vanishes rather than at impact.

**Final death.**
- **Fragments:** `Ship.explode(ship, FRAGMENT)` (static, in `ship.js` so the shape stays in one place) turns `SHIP_SHAPE`'s edges into world-space line fragments that wrap and persist until GAME OVER is dismissed.
- **Particles:** 55 are spawned in a red→yellow palette, with alpha `(1 - age/maxAge)^1.5` so they stay bright, then snap off. They don't wrap.
- **Game-over scene:** `_state` becomes `'gameover'` immediately. `_updateGameOver` keeps asteroids, hazards, fragments and particles animating, and `_renderGameOver` draws the live scene, then a dim overlay, then the text.

**DO-OVER rewind (`rewind.js`).** With a rewind charged, `_killShip` calls `_startRewind` on the final death instead of going to `'gameover'`.
- **Snapshot:** `_takeSnapshot` runs at launch and keeps `{ level, score, lives }`. `_startRewind` restores it at once; everything after that is show.
- **Tape:** while a rewind is charged, `_captureTape` copies the finished frame to a small canvas `REWIND.fps` times a second, in a ring of the last few seconds (about 60 MB at the default settings). It is a real recording, so new entities need no work to appear in it.
- **Phases:** `'over'` (GAME OVER, then glitches), `'tape'` (the ring played newest to oldest with worn-video effects), `'off'` (the picture collapses). Then `_advanceLevel` rebuilds the level and docks, with a line from `REWIND_TEXTS` in place of the level's story.

## Economy

**Coins.** Small asteroids, enemies and cargo drop § coins, plain objects that drift, wrap and spin (`ctx.scale(|cos(rotAngle)|, 1)` fakes the 3D flip).
- **Lifetime:** 15 s. Alpha pulses slowly from 10 s and quickly from 13 s, to signal urgency.
- **Magnet:** off until the MAGNET door is bought open at the station (`_paidDoors.magnetRadius`). Then, within the `magnetRadius` upgrade value of the live ship, a pickup's velocity blends toward the ship (shortest toroidal path), faster as it closes. `_applyMagnet()` runs on coins, platinum and dilithium before they move.
- **Ship contact:** collects the coin (+1 `_score`).
- **Bullet contact:** none. Bullets pass through all pickups, so hold-to-fire doesn't shred the economy.

Platinum (₧) and dilithium (♦) follow the same pattern. The score shows top-left as `§ N` in `COIN.color`.

**Upgrades.**
- **Definitions:** `src/upgrades.json`; see `UPGRADE.md`.
- **Reading values:** `_getUpgradeValue(id)` returns the value for the current tier.
- **State:** `_upgradeState` (id → tier), `_revealedDoors`, `_paidDoors` and `_lifePurchases` persist across levels and reset only in `_resetGame`.
- **Firing:** holding Space auto-fires once per `rechargeCooldown`. `_fireTimer` advances every frame and starts at 999 so the first shot is immediate; after a shot it keeps at most one frame of overshoot so held fire has an even cadence. A tap during the cooldown sets `_fireBuffer` (`BULLET.fireBuffer` s), so it fires as soon as the cooldown ends instead of being lost. Each shot adds heat; an overheated cannon can't fire until it has cooled (`src/heat.js`, see UPGRADE.md).

## Entities

**Where the code lives.** `Game` (`game.js`) is built from these mixins: `withWalls` (`walls.js`), `withBrood` (`brood.js`), `withShipShield` (`ship-shield.js`), `withHeat` (`heat.js`), `withStation` (`station.js`), `withSave` (`save.js`), `withNightmare` (`nightmare.js`), `withTimeline` (`timeline.js`), `withPortal` (`portal.js`), `withRewind` (`rewind.js`) and `withEffects` (`effects.js`). Their methods run on the same object and share its state; the split only keeps the files readable.

**Resetting.** `_clearField()` is the one place per-level state is initialised. `_resetGame` (which the constructor also uses), `_advanceLevel` and GAME OVER all call it; GAME OVER passes `keepBackdrop` so the rocks, black holes and clouds keep drifting behind the text.

Class instances, managed in arrays in `game.js`: ship, asteroids, enemies, drones, stealth, bombers, doppels, Mulligans, bosses, cargo, mines, comets, blackholes, plasma clouds, civilians, wormholes.

Plain objects, integrated directly in `game.js`: particles, fragments, coins and other pickups, sparks, missiles, shockwaves, comet trail.

`Starfield` is draw-only, generated once per level.

**Game feel (`JUICE`, `ROCK_BREAK`).** `splitAsteroid` is where every rock break lands, so its effects live there. It plays the layered `playBang` (all bangs go through one shared compressor, so a big chain thickens instead of clipping). It adds screen shake by `bangSize` to `_shake`, which decays in real time and is applied in `_applyShake` alongside the arena shake. It sets `_hitStop`, which `update()` uses to scale `dt` by `JUICE.hitStop.scale`, in the same way as the boss slow-mo. Every break puffs dust (`_spawnRockDust`). A final break (a rock with no children) also throws sparks and shatters its outline into `_debris` shards (`_spawnRockShatter`); a shard can carry its own `maxAge`. Shots get pitch jitter that grows with fire rate (`_firePitch`), and pickups chime a semitone higher for each one chained within `JUICE.coinChain.window` (`_collectChime`).

## Energized walls

**A mode of the world, not an entity.** `this.bounds.walls` is null, or `{ x, y, inset, sight, strays }` while the left/right (`x`) or top/bottom (`y`) edges are walls. `wrap()`, `wrappedDelta()`, `circlesOverlap()` and `drawAtWrappedPositions()` all read it, so an axis with walls up has no wrap in movement, aiming, collision or drawing. That only works if everything goes through those helpers: never write the "shortest way round" test by hand.

**One bounce pass.** `_updateWalls` (`src/walls.js`, a Game mixin) runs once everything has moved and before the collision passes, and calls `bounceOffWalls` on every array. A new entity array has to be added to its list, or its members will leave the field. `_raiseWalls` / `_dropWalls(axis)` switch it; the Inquisitor does so with `raiseWalls` / `dropWalls` events. `_clearField` drops the walls, GAME OVER included, so the rocks behind the text wrap again.

**The bank sight** (`_bankSightPath`, only when the walls were raised with `sight`) steps an imaginary bullet through the same `wrap` and `bounceOffWalls`, so it can't disagree with a real shot at a target that holds still.

## Bosses

**One framework, one class per boss.** A `boss` spawn entry names a `BOSS.roster` key. `createBoss` (`src/entities/bosses/index.js`) builds that boss's registered subclass, or the base `Boss` (`src/entities/boss.js`) when it has none. The base class's `think()` is the placeholder behaviour, so every boss level plays before its boss is written. A subclass overrides `think()` (movement and attacks), `drawBody()` and the hooks `onPhase()`, `onPartDestroyed()` and `onDeath()`.

**The boss never touches game state.** It queues bullets (`takeShots()`) and events (`takeEvents()`: `phase`, `partDestroyed`, `dying`, `blast`, plus the ones a subclass sends with `emit()`: `taunt`, `sfx`, `spawnAsteroid`, `crumbleAsteroids` (`quiet` for a swallowed rock), `spawnHostile`, `sparks`, `shed`, `loot`; listed at the top of `boss.js`), and the game drains both every frame: after `boss.update()`, and again after the bullet pass, since hits queue events too. `_onBossEvent` turns them into banners, stings, music changes and explosions.

**Bosses that use the field.** A boss gets `{ target, asteroids, drones, enemies, bombers, bank, bullets, blackholes }` in `think()`. It may steer and reposition asteroid objects it is handed (the Wrangler's tethers and whip do, and the Hollow's reel and suction), and nudge the ship's velocity (the Hollow's suction), but it adds and removes them only through `spawnAsteroid` / `crumbleAsteroids` events. A rock it spawns isn't in the list until the game handles the event, which can be a frame later when the spawn happened during a hit, so the Wrangler treats a rock it made as alive until it has first seen it in the field (`_gone`).

**Hitbox.** Bullets and ramming test the body with `boss.overlaps(obj, bounds)`: a circle of `radius` by default. A long hull overrides it (the Officer's yacht is a capsule along its heading). `radius` stays the bounding size used for drawing, placement and death blasts.

**A boss that takes over the ship.** While `boss.gripping` is true the game leaves the ship to the boss: `Ship.update` and the guns are skipped, walls ignore it, and `_killShip` does nothing (the Inquisitor's beam moves `target.pos` and `target.drawScale` itself). It must let go again, and it waits for a live ship before it grips. A `harmless` boss can be touched safely. `drawBackdrop` and `drawOverlay` draw scenery under and over everything in play (the cathedral, and its doors shutting over the screen while the field is swapped for the nave).

**The Inquisitor's hp** isn't damage taken: `_tally` sets it from the gargoyles and pieces that are left, so the shared bar shows the whole fight. Her loose pieces are ordinary `Asteroid`s with a `piece` kind, and she notices one has been broken when it's missing from `ctx.asteroids`.

**A boss that hides as the exit.** A boss entry with `lure: true` waits in `_pendingEnemySpawns` with an infinite timer. The exit check (`_checkExit`) ignores it until the exit would open (field clear, or only rocks left with the WORMHOLE EARPLUGS), then `_springTrap()` puts the boss where the exit wormhole would go and the state stays `playing`. While it's `lurking` it gets no banner or HP bar, and `_pickupHole()` points the WORMHOLE MAGNET at its `lure` (what it takes goes to `boss.swallow`, not the bank). It asks for the arena with an `expandArena` event when it shows itself (the L35 Queen).

**A boss that isn't killed.** The Queen's `hit()` never lets her hp reach 0, so the death sequence doesn't run. Once her last bolt goes she is `freed` (no HP bar, not `vulnerable`), and when she's `finished` and `peaceful` the game drops her without an explosion and opens the exit at `_exitAt`, where she left.

**The Original doesn't use the shared death either.** Out of hp, `_startDying()` starts a heal instead. In his last scene he is `freed` and `peaceful`, and sets his own `finished`. A drone with a `quarry` (a spawn entry option) chases that instead of the ship: his printer sends some after him.

**The Queen's tunnels** run in her `think()`, before the game's bullet pass. She moves things from hole to hole herself, and remembers what is still coming out of which hole so it doesn't go straight back in. The holes are her hitbox: `overlaps()` for whatever shows at the front, `strikes()` for the ship at either end of the open mouth (nothing else of hers kills it).

**A boss that commands hostiles.** While a hostile's `owner` is a boss with `commanding` true, the game skips its `update()` and `tryFire()` (only its hit flash decays), and the boss moves and fires it (Admiral Maxim's fleet). It's still an ordinary hostile for bullets, contact, loot and level completion. Shots he can be hurt by carry a `fleet` tag, and he checks them himself against `ctx.enemyBullets` and `ctx.missiles`: he marks a spent one `dead`, and sets an escort's hp to 0 to have the game blow it up. A shot counts only once it has been clear of the hull. `fireMissile` launches a homing missile, and `dismissHostiles` warps the fleet out.

**The bank.** A boss can take the player's § with a `drain` event (`amount`): the game takes all of it from `_score`, which can go negative (debt; the HUD shows it red, and pickups pay it off), and calls `boss.deposit(paid, debt)` with how much the bank held and how much became debt (the Officer's takeover beam). Bosses see the bank as `ctx.bank` in `think()`. It buys hostiles with a `warpHostile` event (`kind`, `at`, `entry`), which warps them in through a flare like a delayed spawn. `_spawnHostile` copies the entry's `owner` onto the hostile, so the boss can count its own.

**Damage gate.** `_hitBoss` runs the shield first (`_absorbByShield`), then `Boss.hit()`, which refuses damage while the boss is materialising, dying, or armoured by a `protects` part (`exposed` is false: the bullet clinks). A subclass can also armour itself by hit position with `armoured(at)`: the Hollow takes damage only on its open maw, from the front. Sub-parts are hit before the body, and go through the same shield gate. `hit()` checks the phase thresholds high to low, so one big hit can cross two phases and each fires once.

**Death.** At 0 hp the boss turns `dying`: it stops firing, isn't solid, tumbles and queues `blast` events for `BOSS.death.duration`. When it's `finished`, the game removes it with the big explosion, loot and `_slowMo`: `update()` scales `dt` by `BOSS.death.slowMoScale`, easing back to 1 over `slowMoDuration` real seconds. The level can't complete until the boss is removed.

**HP bar.** `_bossBarTarget()` is the first boss, or its `barTarget` if it has one (the Original's printer), so anything with `hp`, `maxHp`, `title` and optionally `phaseMarks`, `bossColor` and `shield` can use it. `_bossBar` keeps the display state (fade, fill-in, the trailing chip) and outlives the boss long enough to fade out.

**Arena pull-back.** `ARENA.zoomLead` s before the first pending boss warps in, `_expandArena()` grows `this.bounds` to `ARENA.scale` × the canvas (800×600 → 1200×900) and moves every `.pos` in play (the ship, wormholes and every array on the game) by half the growth, so the old field sits in the middle of the new one. `_camera()` then eases the zoom from 1 to `1 / ARENA.scale` around the world centre over `zoomDuration`, with `playArenaExpand()`, a screen shake that builds through the pull-back and jolts as it lands (`ARENA.shake`), and the starfield following part of the zoom (`ARENA.starParallax`; `Starfield.draw` tiles the stars so the edges fill in). At zoom 1 the camera shows exactly the old screen, so nothing jumps. The boss waits in `_pendingEnemySpawns` until the pull-back lands. The world never shrinks mid-level (rocks in the outer band would have nowhere to go). Instead, the exit animation eases the camera back to 1× on the wormhole, and `_advanceLevel` / `_resetGame` restore the canvas-sized bounds. The camera covers the world pass only: the HUD, banners and boss bar stay in screen space. **So world-space code must use `this.bounds`, never `CANVAS.width/height`**, which is the screen.

**Music.** `_combatMusic()` returns the live boss's track if `hasTrack()` knows it, else `enemy`. Every place that used to start `enemy` asks it instead, so a boss track takes over as soon as it's added to `TRACKS`. A boss that changes its own `music` emits a `music` event. Bosses also get `music` (`musicClock`) in `think()`, so they can act on the beat; it returns null when there's no sound, and they must carry on without it.
