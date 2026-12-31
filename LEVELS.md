# LEVELS.md — Level System

Levels define what spawns at the start of each wave and the story text shown at the Space Station between levels. All level definitions live in `src/levels.js`.

## Level definition schema

Each entry in the `LEVELS` array has:

| Field       | Type                | Description                                              |
|-------------|---------------------|----------------------------------------------------------|
| `id`        | number              | Level number (1-based, matches array index)              |
| `title`     | string              | Display name shown beside the dock pane at the station   |
| `spawn`     | `{ type, count }[]` | Objects to place at level start (see below)              |
| `storytext` | string \| null      | Story text shown at the station before launch            |
| `storytextAgain` | string (optional) | Replaces `storytext` in a run that began with PAY IT BACKWARD money (UPGRADE.md). L1, L2 and L22 have one |
| `storytextPortal` | string (optional) | Replaces the last paragraph of either story once DO NOT OPEN. EVER. has been opened in any run (UPGRADE.md). L22 has one |

### `spawn` entries

Each entry in `spawn` is `{ type: string, count: number, ...options }`. `type` is either an `ASTEROID.sizes` key (`'large'`, `'medium'`, `'small'`, etc.), `'enemy'`, `'cargo'`, `'salvage'`, `'beacon'`, `'mine'`, or another entity type below. Multiple entries are supported — e.g., a mix of large asteroids and an enemy on the same level.

**Later waves:** most levels from L12 to L49, bosses aside, bring more rocks and more of the level's featured enemy partway through: one more wave on L12–L23, two on L24–L49. Rocks rift in at 18–22 s and hostiles land at 22–28 s; for the third wave, 36–40 s and 40–46 s. The hostiles come last so the exit can't open early (WORMHOLE EARPLUGS) before the rocks have come. Both campaigns have them. Where more of the featured thing would contradict the story, something else comes: L21 (its two Mulligans) and L47 (mines) get enemies, L28 (mines) stealth ships, and L37 (its one lookalike) and L38 (its two) drones. L46 gets no extra waves: it is the quiet before the finale.

**`nightmare: true`** (any type): the entry only exists in NIGHTMARE CAMPAIGN. See [Nightmare Campaign](#nightmare-campaign) for the list.

**Asteroid entries** — placed at random positions at least `ASTEROID.safeRadius` px from the ship start point. Spawn is called once when `_advanceLevel` runs; the objects drift in place until the player launches.

Asteroid sizes (`ASTEROID.sizes` in `src/config.js`): `massive` (radius 90, slow, 5 hits → 2 large), `large` (3 hits → 2 medium), `medium` (2 hits → 2 small), `small` (1 hit, drops coins), `fragile` (1 hit → 10 small), `dangerous` (red; 1 hit, then blinks faster and faster for 2 s → 12 tiny; optional), `tiny` (fast red shard; blinks the same way for the last 2 s of its 5 s life, then bursts into a coin).

**Delayed arrivals (any type)** — give any entry `minSpawnTime` and/or `maxSpawnTime` (seconds from when the level starts) and each of its `count` instances waits a random time in that range instead of being placed at level start. A missing bound defaults to 5 / 10 s (`ARRIVAL.defaultMinTime` / `defaultMaxTime`). **Hostiles always warp in:** a `stealth`, `drone`, `bomber` or `doppel` entry with no spawn times isn't there at level start either; each one warps in between `ARRIVAL.startMinTime` and `startMaxTime` (0.5–2 s). The level isn't complete until every delayed spawn has landed. Each one foreshadows its arrival so that nothing pops in unannounced:
- **Rocks** (any `ASTEROID.sizes` key, and `shielded`) tear in through a **rift**: a purple crack opens across the rock's path (`ARRIVAL.rift.openTime`, 1.3 s), the rock is thrown out of it at `emergeSpeed` and slows to its own drift speed, and the rift seals. A rock is ghosted, unshootable and harmless until it has fully cleared the rift. It never lands on the ship, and it's never thrown straight at it. In the story, someone is sending the rocks.
- **Everything else** (enemies included) gets a cyan **warp flare**: rings contract onto the landing point for `ARRIVAL.flare.time` (1 s), then the entity appears there.
- **Bosses** keep their own entrance (the arena pull-back and a materialise).

**The clock skips ahead when the field is empty** (`_hurryNextWave`): with no rocks (other than optional ones), hostiles or hazards that jam the exit left, the next arrival lands within `ARRIVAL.nextWave` (2.5 s), and everything after it moves up by the same amount. So these times are the latest a spawn can come, not a wait. It doesn't happen while there's a wreck left to cut open, or once the exit is open.

The timer marks when the spawn *lands*: the effect starts its lead time early.

**Enemy entries** — enemies do not spawn immediately. Instead they are registered as pending spawns with a random delay between `minSpawnTime` and `maxSpawnTime` seconds (measured from when the level starts). The enemy then appears at a random safe position, drifts in a single direction, and fires in random directions on a timer.

| Enemy option     | Type   | Default | Description                                 |
|------------------|--------|---------|---------------------------------------------|
| `count`          | number | —       | Number of enemies to schedule               |
| `speed`          | number | 60      | Movement speed in px/s                      |
| `shotInterval`   | number | 1       | Seconds between shots                       |
| `minSpawnTime`   | number | 5       | Earliest the enemy can appear (seconds)     |
| `maxSpawnTime`   | number | 10      | Latest the enemy can appear (seconds)       |
| `hp`             | number | 1       | Hit points (1 shot = 1 damage)              |
| `shield`         | number \| string \| object | none | Shield (see **Shields** below). A number is shield HP in the `enemy` preset: bullets absorbed until depleted, recharges after a 3 s delay |
| `size`           | number | —       | Visual radius override                      |
| `minCoins`       | number | 0       | Min space bucks dropped on death            |
| `maxCoins`       | number | 0       | Max space bucks dropped on death            |
| `minPlatinum`    | number | 0       | Min platinum dropped on death               |
| `maxPlatinum`    | number | 0       | Max platinum dropped on death               |
| `minDilithium`   | number | 0       | Min dilithium dropped on death              |
| `maxDilithium`   | number | 0       | Max dilithium dropped on death              |

Enemies do not count toward level completion (all non-optional asteroid types must be cleared instead).

**Cargo entries** — drifting crates placed at random safe positions at level start. Destroyed by bullets (drops loot) or ship collision (no loot, ship unharmed). On destruction: brown wood-splinter particles burst outward and a woody thunk plays. Cargo is `optional = true` so it does not block level completion.

| Cargo option     | Type   | Default | Description                                 |
|------------------|--------|---------|---------------------------------------------|
| `count`          | number | —       | Number of crates to place                   |
| `minCoins`       | number | 2       | Min space bucks dropped when shot           |
| `maxCoins`       | number | 6       | Max space bucks dropped when shot           |
| `minPlatinum`    | number | 0       | Min platinum dropped when shot              |
| `maxPlatinum`    | number | 0       | Max platinum dropped when shot              |
| `minDilithium`   | number | 0       | Min dilithium dropped when shot             |
| `maxDilithium`   | number | 0       | Max dilithium dropped when shot             |

**Salvage entries**: slow drifting derelict ships (three hull shapes, picked at random), placed at random safe positions at level start. Once the SALVAGE BEAM door has been bought open at the station (`salvageSpeed` in UPGRADE.md; available after L5, §10), fly within `salvageRadius` of a wreck and the ship fires a crackling salvage beam from its nose that cuts the hull open, throwing sparks, while a progress ring around the wreck fills over the SALVAGE SPEED tier's time (5 s at Level 1, down to 1.4 s), or `salvageTime` if the entry sets one. Before the door is bought, the only option is to shoot it. Only the nearest wreck in range is beamed. When the beam breaks off, the ring drains over `SALVAGE.drainTime`. When the ring is full, the wreck is stripped: it drops its loot and a chime plays. If the entry has a `message`, **one wreck in the group** (picked at random, marked by a blinking cyan light) carries a data core, and salvaging it shows the message in a banner at the bottom of the screen. Shooting a wreck scraps it for a few coins, and its loot and data core are lost. The hull is solid: ramming a wreck costs a life (respecting invulnerability), and the wreck survives. Its collision radius (`SALVAGE.radius`) is smaller than its drawn size (`SALVAGE.size`) because the hulls are narrow. While the beam is locked on, a looping hum plays that rises in pitch as the cut progresses. Salvage is `optional = true`, so it never blocks level completion, and the player can keep salvaging after the exit wormhole opens. Defaults live in `SALVAGE` in `src/config.js`.

| Salvage option   | Type   | Default | Description                                               |
|------------------|--------|---------|-----------------------------------------------------------|
| `count`          | number | —       | Number of wrecks to place                                 |
| `message`        | string | none    | Data-core text, carried by one wreck of this entry. For several cores, add several entries |
| `salvageRadius`  | number | 80      | Beam range, ship centre to wreck centre (px)              |
| `salvageTime`    | number | upgrade | Seconds of beaming to complete; overrides the SALVAGE SPEED upgrade |
| `minCoins`       | number | 8       | Min space bucks on a completed salvage                    |
| `maxCoins`       | number | 14      | Max space bucks on a completed salvage                    |
| `minPlatinum`    | number | 1       | Min platinum on a completed salvage                       |
| `maxPlatinum`    | number | 2       | Max platinum on a completed salvage                       |
| `minDilithium`   | number | 0       | Min dilithium on a completed salvage                      |
| `maxDilithium`   | number | 0       | Max dilithium on a completed salvage                      |
| `scrapMinCoins`  | number | 1       | Min space bucks when the wreck is shot instead            |
| `scrapMaxCoins`  | number | 2       | Max space bucks when the wreck is shot instead            |

**Beacon entries**: a fake distress beacon, the lure for an ambush. It's a slowly drifting cyan diamond with an antenna, pulsing rings and a faint dashed circle showing its `triggerRadius`, placed well clear of the ship's start. Hover inside that circle and a hail arc fills over `hailTime`, with a sonar beep that speeds up and rises in pitch; leave and it drains over `BEACON.hailDrainTime`. When the arc is full the trap springs: the beacon turns red and stops drifting, a glitchy sting plays, and a blinking red marker appears at each landing point on a ring `BEACON.waveRadius` px around it (never closer than `BEACON.waveMinShipDist` to the ship). After `BEACON.springTime` the `wave` lands on the markers. At that moment a **jackpot** appears above the beacon: a § value and a bar that drain from full to `jackpotFloor` over `jackpotDrainTime`. When every wave member is dead, the jackpot pays out at the beacon as coins, platinum and dilithium (scaled by what's left), with a rising arpeggio. Bullets and the ship pass through the beacon. **A beacon blocks level completion** until it has been sprung and its wave beaten. Wave members are built the same way as top-level spawns of their type and carry their own loot options. Defaults live in `BEACON` in `src/config.js`.

| Beacon option       | Type   | Default | Description                                                     |
|---------------------|--------|---------|-----------------------------------------------------------------|
| `count`             | number | —       | Number of beacons to place                                      |
| `wave`              | array  | `[]`    | Spawn entries that land when the trap springs. Types: `enemy`, `drone`, `bomber`, `stealth` (`BEACON.waveTypes`); `minSpawnTime`/`maxSpawnTime` are ignored. `check:levels` validates them |
| `triggerRadius`     | number | 110     | Hail range, ship centre to beacon centre (px)                   |
| `hailTime`          | number | 2.0     | Seconds in range to spring the trap                             |
| `speed`             | number | 8       | Drift speed before it springs (px/s)                            |
| `jackpotCoins`      | number | 40      | Full jackpot coins                                              |
| `jackpotPlatinum`   | number | 4       | Full jackpot platinum                                           |
| `jackpotDilithium`  | number | 0       | Full jackpot dilithium                                          |
| `jackpotDrainTime`  | number | 25      | Seconds for the jackpot to drain from full to the floor         |
| `jackpotFloor`      | number | 0.25    | Fraction of the jackpot paid however slow the clear             |

**Mine entries** — slowly drifting hazards placed at random safe positions at level start. When shot or collided with, the mine is destroyed and an expanding shockwave ring erupts outward. The shockwave kills the player when the ring sweeps over the ship. Mines do not drop loot. All mines must be destroyed for the exit wormhole to appear.

| Mine option         | Type   | Default   | Description                                   |
|---------------------|--------|-----------|-----------------------------------------------|
| `count`             | number | —         | Number of mines to place                      |
| `shockwaveRadius`   | number | 160       | Max radius the shockwave expands to (px)      |
| `shockwaveSpeed`    | number | 220       | How fast the shockwave expands (px/s)         |

**Boss entries** (`type: 'boss'`): a named boss from the shared boss framework (`src/entities/boss.js`, tunables in `BOSS` in `src/config.js`). `name` picks its entry in `BOSS.roster` (colour, music, phases, taunts) and its class in `src/entities/bosses/index.js`. A boss without its own class yet uses the base `Boss`, the placeholder behaviour: it drifts at `speed`, turns slowly and fires in a random direction every `shotInterval`. Like timed enemies, it warps in between `minSpawnTime` and `maxSpawnTime` seconds after the level starts, clear of the ship. It's untouchable and harmless for `BOSS.warpInDuration` while a ring collapses onto it. Every boss gets:
- **An HP bar** at the top of the screen with its title (the entry's `title`, else the roster's, else the level title after "Level N:"), tick marks at its phase thresholds, a white chip that trails each loss, and a cyan strip for a shield.
- **Taunt banners** (bottom centre) on arrival, at each phase and on defeat.
- **Phases:** crossing a roster `phases[].at` hp fraction calls the boss's `onPhase` hook once, plays an alarm sting, shows the taunt and can switch the music.
- **Music:** the roster's `music` track, or `enemy` while that track doesn't exist yet.
- **A death sequence:** chained blasts across the hull for `BOSS.death.duration` (it stops shooting and isn't solid), then a big explosion with hull debris, a slow-mo beat and the loot burst.
- **Sub-parts** (for built bosses): turrets or emitters with their own hp that go through the shield gate. A part with `protects: true` armours the body (bullets clink off) until it's destroyed.

Its bullets and hull kill the ship. **Bosses block level completion** until the death sequence ends. Boss names are checked by `check:levels`.

| Boss option      | Type   | Default         | Description                                         |
|------------------|--------|-----------------|-----------------------------------------------------|
| `name`           | string | —               | `BOSS.roster` key: `wrangler`, `hollow`, `tug`, `officer`, `inquisitor`, `maxim`, `queen`, `original`, `architect`, `truth`, or the spare `jailer` |
| `title`          | string | level title     | Name on the HP bar and banners                      |
| `count`          | number | 1               | Number of bosses to schedule                        |
| `hp`             | number | 50              | Hit points                                          |
| `size`           | number | 110             | Collision and visual radius (px)                    |
| `speed`          | number | 25              | Drift speed (px/s)                                  |
| `shotInterval`   | number | 1.5             | Seconds between shots (placeholder behaviour)       |
| `minSpawnTime`   | number | 4               | Earliest it warps in (seconds)                      |
| `maxSpawnTime`   | number | 6               | Latest it warps in (seconds)                        |
| `last`           | boolean | false          | It waits until only rocks are left, and only then do its spawn times start |
| `shield`         | number \| string \| object | none | Shield (see **Shields** below)        |
| `minCoins` … `maxDilithium` | number | 0    | Loot burst on death                                 |

**The Wrangler** (`name: 'wrangler'`, L5; `src/entities/bosses/wrangler.js`, tunables in `WRANGLER`): a stetson-shaped herder that fights with rocks, not bullets. It circles the ship at `WRANGLER.standoff`.
- **Its herd:** `herd` large rocks (spawn option, default `WRANGLER.herd.count` = 3) warp in with it, on its far side from the ship, each on a tether from an emitter on its brim. It doesn't take rocks already on the level. Tethered rocks are steered at points around the ship and reeled back in past `tether.leash`. Shooting an emitter (2 hp) or breaking the rock frees it. Losing its last tether (at any hp) makes it **crack**: it stalls in place, sparking and shaking while cracks spread across its brim, for `shell.crackTime` (2.5 s), a free window to hit it. Then the brim blows off as `shell.rocks` (4) medium rocks, which the whip can throw too, and it fights on as just the crown: half the radius and faster (`shell.speed` 75 px/s). With `herd: 0` it keeps its brim.
- **The whip:** when a small rock is within `whip.range` px of its hull and the cooldown is up, the whip lashes out, swings the rock around the hull (the tell) and throws it at the ship's *current* position at `whip.throwSpeed`. A thrown rock slows to normal speed after `whip.fastTime`. Shooting the rock mid-swing breaks the throw. Breaking the tethered rocks makes the smalls that feed the whip.
- **50% Stampede:** it vents 8 small rocks, waits `stampede.delay` (1.2 s), then whips them out one every ~0.45 s. After that it makes its own ammo when none is in reach. Whip cooldown 5 s → 3 s.
- **Music:** `bossWrangler`, switching to faster versions at 50% and 10% (SONGS.md).
- **10% Frenzy:** cooldown 1 s.
- **Limits:** at most `madeRockCap` (12) live rocks it made, worth 0–1 coins each. When it dies every one of them crumbles.
- **Loot:** every hit sheds platinum glitter, and each phase drops 1 ₧.

**The Hollow** (`name: 'hollow'`, L10; `src/entities/bosses/hollow.js`, tunables in `HOLLOW`): a mining vessel that eats rocks. It has no guns. It flies where it faces and chases the ship with its maw shut.
- **Armour:** while the maw is shut, every hit clinks off. While it's open (at least `vulnerableAt`), only bullets that strike within `mawArc` (about 90°) of its nose do damage. An orange glow in the throat shows when it can be hurt.
- **Distraction:** a medium, large, massive or fragile rock within `distractRadius` (150 px) of its hull pulls it off the chase. It hunts the rock, opens its jaws as it closes, reels the rock in and swallows it whole. Small rocks never distract it. For `appetiteDelay` s after a meal, gag or vent, nothing does. You can lead it to a rock, or kite it along paths with no rocks to starve it.
- **Feeding:** it grinds the rock inside, stalled, with its maw open and turning slowly toward the ship: a damage window. When it finishes, it heals (`meals[size].heal`: large +2, medium +1) and spits drones from its mouth (up to `droneCap` live). **Gag:** `gagDamage` (3) to the maw during one meal makes it cough the rock up as small rocks and stall open for `gagStall`.
- **The purple trick:** a fragile rock bursts inside it: `burst.damage` (20%) of its max hp, shards spray from the maw, and the maw jams open for `burst.jamTime` (3 s).
- **Charge:** when the ship is within `charge.range` of its hull and roughly in front, it opens its maw to feed on the ship and speeds up a little (`charge.speed` 70 px/s, from 45). It's a damage window, and the danger is contact.
- **50% Vent:** first a warning: its maw shuts and it shakes and sparks in place for `vent.warn` (2 s), invulnerable, so you can get clear of the maw. Then, in a burst of sparks, it vents `vent.sizes` out of its maw (always one fragile rock), and the maw **jams open** for the rest of the fight. The bent jaws spit sparks now and then. The open maw sucks in small rocks (swallowing them, with no heal) and pulls the ship toward it (`suction.shipAccel`, weaker than full thrust). Every `belch.interval` s (2.2 ± 0.6) while the ship is in front and it isn't grinding, it **belches** a rock at the ship: small or medium, now and then fragile (`belch.sizes` weights). It still hunts and grinds medium and larger rocks. A rock it spat, vented or belched can't distract it for `distractGrace` s, so a belched purple rock can be steered back into it.
- **Contact:** touching it anywhere kills the ship. Rocks pass through its hull.
- **Death:** it spills one `mealLoot` burst per rock it ate, plus the entry's loot. L10 guarantees at least 1 dilithium.
- **Music:** `bossHollow`, switching to `bossHollowVent` at 50% (SONGS.md).

**The Tug** (`name: 'tug'`, L15; `src/entities/bosses/tug.js`, tunables in `TUG`): a gravity structure that fights with forces. It has no guns (the entry's `speed` and `shotInterval` are ignored). It crawls toward the ship at `TUG.speed` (22 px/s).
- **The breathing field:** a fixed cycle of PULL (5 s) → VENT (1.5 s) → PUSH (2 s) → VENT. On PULL, the ship, free rocks and player bullets are drawn toward the core; on PUSH they're shoved away. Forces are full strength out to `field.plateau` (60%) of `field.radius` (480 px), then ease to 0 at the edge; the ship pull (95 px/s²) is weaker than thrust. PUSH also lands a one-off `field.pushKick` (180 px/s) on the ship. Rings and dust streaks show the field: violet and flowing inward on PULL, orange, dashed and blasting outward on PUSH, faint while it vents. **Warning:** for the last `warn.time` (0.8 s) of each VENT, the rings and core flicker in the colour of what's coming and three ticks play (rising before a PUSH, falling before a PULL).
- **The ring:** on PULL, a rock that reaches `ring.radius` (1.75 × its radius) + `ring.capture` is caught and orbits it (up to `ring.max`, 12), blocking shots at the core. PUSH throws the whole ring outward at `ring.throwSpeed`; the next PULL catches them again.
- **The tow:** once it has warped in it harpoons the nearest black hole, reels the cable in to `tow.length` (280 px) and drags the hole behind it, swinging when it turns. It's immune to the hole (holes pull only the ship). The hole is kept at least `hole.minDist` × its radius from it.
- **Armour:** radiator fins on its rim (4 hp each, `protects`) armour the core: while any stands, hits clink off. A fin sheds a slat per hit. The core glows when it's open.
- **66% Cut loose:** the cable snaps and the hole drifts free for the rest of the fight: drawn in on PULL, shoved off on PUSH, never closer than `hole.minDist`. It grows 3 fresh fins, and the cycle runs at `overclock` (×0.7) of its length.
- **33% Runaway:** the fins blow off, the field sticks on PULL, and its ship pull and radius keep growing (to 180 px/s² and 700 px). The core stays open: a race.
- **Trawling:** with fewer than `trawl.floor` (3) rocks on the field, it hauls a medium or large rock in from the edge of the world on a tractor beam, every `trawl.interval` s, up to `trawl.budget` (8) per fight.
- **Contact:** touching the hull or a fin kills the ship. Rocks pass through its hull.
- **Death:** the field collapses: every ring rock and the freed black hole fall into the core and are crushed (each rock drops `implode.loot`), so a full ring at the kill clears the level faster.
- **Music:** a shanty as long as the field's cycle: the heave on PULL, the "HO!" on PUSH. It speeds up at 66%, and the "HO!" never comes at 33% (SONGS.md).

**The Acquisitions Officer** (`name: 'officer'`, L20; `src/entities/bosses/officer.js`, tunables in `OFFICER`): the CEO's yacht, with a vault, a takeover dish and deck guns. The entry's `speed` and `shotInterval` are ignored. It flies where it faces, at `OFFICER.speed` (38 px/s), and circles the ship broadside at `standoff` (230 px). Its hull is long, so its hitbox is a capsule along its heading (`hullSpine`, `hullBeam`), not its bounding circle.
- **The hostile takeover beam:** the dish on the bow charges for `beam.charge` (1.2 s), showing a flickering dashed aim line, then locks on if the ship is within `beam.range` (320 px). While locked (up to `beam.duration`, 3.5 s) it reels the ship in to `beam.holdDist` (170 px) from its centre, clear of the hull and in front of its guns (`beam.pull` 150 px/s², weaker than thrust), and drains `beam.drainRate` (5) § per second from the player's **bank** into the vault. Coins drawn flowing up the beam show it. The lock snaps if the ship gets past `beam.breakRange` (400 px) or the dish is shot off. The dish (6 hp) reboots after `dish.repairTime` (6 s). There's a cooldown of `beam.cooldown` (6 s) between locks.
- **Collections (debt):** when a lock drains a bank that is at 0 or below, each § becomes debt instead: the bank goes negative (the HUD § turns red), and coins collected later pay it off. The lock goes into collections: the beam turns red with IOU slips sliding down it onto the ship, "-§N" rises off the ship per tick, a rubber stamp and a "denied" buzz play, and it shows the next line of `BOSS.roster.officer.debt`. In collections it can't be outflown (no break range, and a spring beyond `holdDist` that beats any thrust tier), and it lasts `beam.debtExtend` (1.5 s) longer. Shoot the dish or wait it out.
- **The vault:** a strongbox on the stern, with its budget printed on it (`§N`). It starts with `vault.start` (30) and gains whatever the beam drains. Each hit knocks `vault.spillPerHit` (2) § loose as coins. Destroying it (14 hp) spills the rest and ends the reinforcements.
- **Paid security:** every `security.interval` (7 s) it buys a contractor from the vault, warping it in near the yacht: an enemy (§10) or, less often, a bomber (§25). It keeps at most `security.max` (3) alive at once. Contractors are ordinary hostiles: they have to be cleared to finish the level.
- **Deck guns:** two turrets (5 hp each) fire aimed shots every `guns.interval` (2 s) at a ship within `guns.range`.
- **It leaks money:** a hull hit has a `leakChance` (35%) of knocking a free coin loose.
- **66% Circle back:** the guns fire 3-shot spreads, faster, and the beam cooldown drops to `beam.lateCooldown` (3.5 s).
- **33% Liquidation:** it buys as many contractors as the vault affords at once (up to `security.lateMax`, 5), dumps the rest of the vault overboard as coins and cruises faster.
- **Payback:** § spilled from the vault come off what it owes first. When it dies it pays back whatever it still owes × `interest` (1.5), plus **exactly** the debt it booked (no interest, however the vault was spent, so debt can't be farmed), on top of its normal loot. The payback comes as coins, with part of it as platinum above `payoutMaxCoins`. Debt never fills the vault.
- **Contact:** touching the hull or a part kills the ship.
- **Music:** `bossOfficer` (lounge funk), switching to `bossOfficerHostile` at 66% and `bossOfficerLiquidation` at 33% (SONGS.md).

**The Inquisitor** (`name: 'inquisitor'`, L25; `src/entities/bosses/inquisitor.js`, tunables in `INQUISITOR`, `CATHEDRAL` and `WALLS`): her flagship is a cathedral, and the fight has two halves: break out of it, then stop her rebuilding it. The entry's `size`, `speed` and `shotInterval` are ignored.
- **Swallowed:** her cathedral appears, small, its doors shut. Then the doors open and a tractor beam reels in the ship and every rock (`beam.time`, 3 s) while the cathedral grows to fill the screen. The player has no controls and can't be hurt. The doors shut over the screen and open on the nave.
- **Inside:** the walls are energized: nothing wraps, everything bounces, missiles explode on them. The ship is thrown back unharmed. Bullets ricochet once with 460 px of fresh range; the player's hit for ×2 after a bounce, and never hurt the player here.
- **Gargoyles:** eight (5 hp each). They sing the hymn (`hymn.notes`): each note lights one gargoyle's eyes, and two beats later it fires at the ship. At most 2 are lit at once. The ones left cover for the ones that are gone. Touching one is safe.
- **Rocks as ammo:** a rock bouncing into a gargoyle damages it by size (`gargoyle.rockDamage`: small 2, medium 3, large 5). A purple rock going off does 4 to every gargoyle within 330 px.
- **The doors:** she keeps swallowing. Every 4.5 s a door in a wall away from the ship glows for 1.2 s, then a rock comes in: first the ones from the field, then medium ones, every third one purple. At most 5 rocks at a time. As gargoyles go, the rocks come faster: with one left, about every 2 s, up to 11 at a time (`door.last*`). 35 per fight.
- **Sick:** a wall whose two gargoyles are gone goes dark and cracks. When the last one breaks, the nave heaves and throws the ship out of the front doors (safe for 2.5 s after, with rings and arrows pointing it out). Rocks still inside are pulverised for a few coins.
- **Outside:** the cathedral bursts into 10 pieces: 4 towers, 3 walls, the doors, the rose window and the bell. The doors and the rose window are still docked to her. A piece the player breaks, loose or docked, is gone for good. Her pulpit shrugs off shots while any piece is left.
- **Flying gargoyles** (`flyer`, 2 hp): three wake as the cathedral bursts, then another every 2 s or so, up to 5 at once, until 8 pieces are broken. Up to 2 at a time carry loose pieces back to her, going out of their way for the bell and the rose window; shoot a carrier and it drops its piece. The rest circle the ship and dive at it, one at a time (two once 5 pieces are broken). A diver stops, turns pink and screeches for 0.7 s first, then goes straight.
- **Docked pieces fight:** a tower shoots. The bell swings, then tolls (`toll`): a ring that throws the ship back and destroys its shots, within 420 px. The rose window lights a wedge round the ship for 1.3 s, then sweeps a deadly beam across it (`sweep`, 400 px long). The doors and walls are armour.
- **Breaking the bell** turns her flyers to stone for 4 s, and she stops too. Carriers drop their pieces.
- **Rebuilt:** if every piece that's left is docked (4 or more), they gain 1 hp and she moves and shoots faster for the rest of the fight.
- **Bare:** with no pieces left the flyers crumble, she runs, and 6 hits finish her.
- **HP bar:** the whole fight: gargoyles are the first half, pieces most of the second.
- **Music:** one hymn that changes with the fight, from `bossInquisitor` to `bossInquisitorBare` (SONGS.md). The gargoyles' shots are its melody, and the docked bell tolls on the first beat of a bar.

**Admiral Maxim** (`name: 'maxim'`, L30; `src/entities/bosses/maxim.js`, tunables in `MAXIM`): the flagship *The Necessary Order* and the fleet it commands. The fight is friendly fire: his fleet does exactly what he says, so you beat him with his own orders. The entry's `speed` and `shotInterval` are ignored. His hitbox is a capsule along the hull, like the Officer's.
- **Armour:** the player's shots clink off and do `playerDamage` (15%). His own side's fire does full damage: a fleet bullet 2, a rammer 8, a homing missile 6 (`friendly`). Yellow numbers rise off the hull, and he complains.
- **Hull breach:** friendly fire cracks the hull (drawn on it). Every 18 hp of it opens a breach (a beacon alone is about 12) for 4.5 s: the player's shots do full damage and he gives no orders (`breach`).
- **The speech:** the fleet lines up on parade and nobody fires while he talks. Hitting him or an escort cuts him off: the fleet scrambles for 3 s and shots do 50%. Left alone, he finishes after about 40 s and attacks; meanwhile more escorts arrive, one every 5 s.
- **The fleet:** enemies (5 hp), stealths (4 hp) and bombers (10 hp), 15 in all (`fleet.list`). Four come with him; between orders he tops up to 6. They fire only on orders.
- **Orders:** a bugle call (a different one for each), a banner and a sign on the hull name the order. The escorts park near where the ship was and keep aiming at it for about 2 s. Lanes show where they'll shoot, **gold where a lane would hit him**, so the player flies until he's in the way. The aim then locks (solid lanes and a sound, 0.6 s) and they fire. Ensign Dobbs explains this on the first two orders.
  - **BROADSIDE** (always first): a firing line with one gap, 3 volleys. Bombers launch a homing missile.
  - **PINCER:** two ranks either side of the ship, 2 volleys. They hit each other.
  - **RAMMING SPEED:** they charge one after another. A rammer that hits him or another escort is destroyed.
- **Vex's beacons:** once the fighting starts, green **V** beacons turn up one at a time (the first after 14 s, the next 16 s after one is used or 9 s after one is missed), 190-420 px from the ship, for 12 s each. Fly through one and the fleet drops its order, rings itself in green, surrounds him and fires 2 volleys into the hull. Then he changes the password (`codes`, `orders.forged`).
- **50%** (or when his reserves run low): he calls in the last 6 ships (`fleet.lastShips`).
- **25% The last stand** (or when he has no ships left): the fleet deserts. He fights alone, faster, with full broadsides down both flanks, homing missiles and a fan from the bow, giving himself the orders (the sign and the bugle) while the hull burns. The player's shots do 40%, and his own missiles still hurt him. If he got here by losing his ships, still above 25%, his armour holds and shots do only 25% (`armouredDamage`), so shooting down the fleet is the slow way to win.
- **10% The mutiny:** Vex's last beacon turns up, and keeps coming back until it's used. Flying through it warps ten deserters in around him, and they fire until he's finished (`fleet.mutineers`, `friendly.mutiny`). The player can also just shoot him down.
- **Contact:** touching the hull or an escort kills the ship.
- **Death:** his escape pod launches, and his own debris hits it about 2 s later. Shoot it or catch it first for extra loot (`pod.loot`).
- **Music:** one march told five ways, from `bossMaxim` to `bossMaximMutiny` (SONGS.md). Orders come on the half-bar and the first volley of each lands on a beat.

**The Queen** (`name: 'queen'`, L35; `src/entities/bosses/queen.js`, tunables in `QUEEN`): she lives behind space and reaches in through holes. She isn't killed but freed. The end of the fight is in `src/entities/bosses/queen-leash.js`. The entry's `size`, `speed` and `shotInterval` are ignored.
- **`lure: true`:** she has no spawn time. She waits until the exit would open (the rest of the level is cleared or, with the WORMHOLE EARPLUGS, only rocks are left), then opens as a copy of the exit wormhole, with the level-clear music, no banner and no HP bar. One tell: it turns the wrong way. With the WORMHOLE MAGNET it swallows the loose pickups, and she gives them back when she's beaten. Without `lure` she warps in like any boss and goes straight to the holes.
- **The bite:** within 85 px it grows teeth and bites, but the ship is thrown clear, invulnerable for 2.5 s. If the player hangs back for 10 s, it drifts toward them. Then the arena grows.
- **The holes:** four, in two pairs told apart by colour and by beads or barbs on the rim. A pair is the two ends of one tunnel. An empty pair carries shots, rocks, drones and the ship across, keeping their course; arrows run down it, and near one a dotted line shows where it comes out.
- **Only teeth kill.** The ship bounces off anything else of hers.
- **The eye** sits in one end for 7 s at a time and shoots out of the other, which glows first (never at point-blank range). Shots from the front clink off its lid. The other end shows the back of the eye in a target: shots and rocks sent in there hurt it, a pulse runs down the tunnel, and the eye winces.
- **The mouth** visits the pair without the eye. Both ends flash red and show teeth for 1.4 s, then it breathes in for 3 s, pulling the ship and rocks. It can be shot while it's open. It kills the ship at either end of its tunnel. As it leaves it spits a rock; the first and every third is purple.
- **Choking:** a purple rock fed to the mouth, by either end, does 12% damage, and for 4 s the eye is stuck open and can be shot from the front.
- **Coaching:** Ensign Dobbs gives a tip, once each, whenever something new turns up (`BOSS.roster.queen.coach`).
- **70%, the claw:** it takes turns with the mouth in the pair without the eye. Fingers feel round the rim for 1.2 s while a dotted line follows the ship, then the arm lunges 360 px at where the ship is. It doesn't kill. It drags the ship back at up to 95 px/s (never less than 2.8 s) to its hole, where teeth come up. Shots at the arm, or into the other end of its tunnel, hurt her, and 5 damage makes it let go. A miss leaves it hanging for 0.7 s.
- **40%, the brood:** the holes travel round the arena, she's quicker, she fires two shots at a time and the claw lunges twice. The visits become brood, claw, mouth: eggs swell in both ends of a tunnel for 1.5 s, then each lets out 2 drones, up to 5 alive. The brood changes sides when she's freed.
- **15%, dragged through:** the holes circle in, tear into one and clear the field of rocks, and she comes through (3.3 s, ship invulnerable): a hand with an eye in its palm and a Space Command transmitter on its back. Shots at her clink off. The rest of her hp is the transmitter's **three bolts** (16 hp each), on the rim of her palm, which turns. The ship bounces off her.
- **The orders:** the transmitter speaks in the Captain's voice, and each order is a 1.3 s warning. *Burn:* her fingertips glow, then fire three volleys. *Send the children:* drones from her fingertips, up to 4 alive. *Hold:* the claw, out of her palm. *Feed:* her palm turns red and becomes a mouth, and she comes for the ship for 2.6 s. The gap between orders shrinks as the bolts go.
- **Freed children:** each of the first two bolts frees 3 drones (green, harmless to the player), who dive at the bolts that are left.
- **Free:** her shots vanish, the brood changes sides, and the transmitter floats off. She speaks, gives back the loot and anything the false exit swallowed, and leaves through a hole after 8.3 s. The real exit opens there (`peaceful`, `Game._exitAt`).
- **Music:** the level-clear tune, wrong until she's freed: `bossQueen` to `bossQueenFree` (SONGS.md).

**The Original** (`name: 'original'`, L40; `src/entities/bosses/original.js`, tunables in `ORIGINAL`): the first Captain, ship-sized, on a cable from the printer in the middle of the arena. The printer won't let him die. The end of the fight is in `original-finale.js`. The entry's `size`, `speed` and `shotInterval` are ignored; `hp` is one life.
- **The printer:** nothing the player has can hurt it. Shots of either side stop at it and the ship bounces off. It locks an aim line on the ship for 0.7 s, then fires a fan of 3. It keeps at least 4 rocks worth hitting on the field (30 per life).
- **The Mirror (first life):** he is always at the ship's position reflected through the printer, facing the other way, thrusting and firing when the player does. A shot lined up to hit him has a twin lined up to hit the player, and twins that meet cancel out. Where the two ships meet at the edges they're thrown apart. If the ship sits still for 5 s the printer fires twice as often.
- **Smashing him:** flown into a rock he loses a share of his max hp by its size (`daze.rockDamage`: large 35%, medium 28%, small 15%) and his tether comes off. He drifts, unarmed, for 10 s, and the tether reaches out for him over the last 4. The printer holds its fire and launches 3 drones, with a rock thrown the opposite way from each.
- **The heal (twice):** out of hp, he's shielded, reeled in and healed over 10 s (to 100%, then 60%). Nothing gets through the shield. The printer makes 2 copies each time: a scan, his outline running down the cable, a print, then a 2 hp doppel that hunts after 3 s. The second time he struggles.
- **The hunt (second life):** the printer flies him itself, with the player's thrust and fire rate, as captains it has kept, 11 s each. *Current Captain:* keeps its distance and leads its shots. *Chen:* shows a line, then rams along it, and can be led into a rock (half the damage of the Mirror's, and a 3 s tumble). *Lopez:* circles, firing from both sides. Touching him kills the ship.
- **The cable:** in the hunt, 12 hits on it drop the signal. He tumbles for 2.4 s and the next captain is loaded; it can't be hit again until 4 s after that.
- **The turn:** after the second heal he tears the tether out and rams the printer three times, shielded. The HP bar is the printer's. It sends drones at him (every third at the player), fires at the player, and prints a copy after each of the first two rams. A drone or rock that reaches him knocks him back, at most twice a ram, so it can't be failed.
- **The ending:** the printer blows up with all the loot, every hostile and rock goes, and the music stops. He speaks, then lowers his shield 11.5 s later. One shot (on a fresh press of the key) ends it; otherwise his ship gives out after 12 s. There's no explosion, and the exit opens where he was.
- **Music:** the player's own theme, mirrored, stuttered, and in the end played right: `bossOriginal` to `bossOriginalEnd` (SONGS.md).

**The Truth Engine** (`name: 'truth'`, L50; `src/entities/bosses/truth.js` and its `truth-*.js` files, tunables in `TRUTH` and `TRUTH_FINALE`): it bends reality. The entry's `speed` and `shotInterval` are ignored, and `hp` is only for round 1: after that it's sized from the damage the player did.
- **The entrance:** it settles in the middle and sends out a blast wave that breaks every rock on the field (`TRUTH.wave`). The wave doesn't hurt the ship.
- **The loop:** a warp changes the rules. Breaking it three times (two for some) shatters the screen and opens a 12 s free-for-all on the Engine, with the player's flights from earlier rounds replayed beside them. Then it heals and warps again.
- **The warps** (`warps` sets the order; default `TRUTH.warps`): `rock` (you're an asteroid, and it flies your ship), `still` (time only moves when you do), `hole` (you're a black hole).
- **The false victory:** from round 3 it can be killed. It comes back, and you're the boss, against your own recorded flights.
- **The finale:** nothing can kill the ship. It comes apart and reforms itself, 1.8 times the size, then reforms the bosses one by one. The Queen turns on it. Dr. Penn sends a Mulligan, which turns time back for the Original (dead since L40), then for Chen, Lopez and 300 captains, and burns out. Once the shell is off the Queen lets go, and her eye watches the rest. During the bargaining the cannon is held (`holdsFire`) until the last shot counts. That shot and the recording are the player's.
- **`start`:** `'boss'` or `'finale'` skips to that part, for testing.
- **Music:** `bossTruth` and its versions, one for each warp (SONGS.md).

**The Jailer** (`name: 'jailer'`; `src/entities/bosses/jailer.js`, tunables in `JAILER`): a spare boss, in no campaign level. It is the first version of the Inquisitor; see FUTURE.md, *Spare boss abilities*.

**Doppel entries**: a printed copy of the player's ship, drawn in yellow. It uses the player's ship physics and the player's current THRUST POWER and RECHARGE SPEED upgrade values, so it keeps pace as the player upgrades. It materialises over `DOPPEL.warpInDuration`, facing the way the player faces (immune and harmless while a ring collapses onto it), then runs in one of two modes:
- **Echo** (translucent, dashed outline): it records the player's left, right and thrust inputs and replays them `echoDelay` seconds later, firing exactly when the player fired. It flies the player's own arc, so the player can bait it into rocks or into their own crossfire.
- **AI** (solid outline): on its first hit, or after `learnTime` seconds, a ring bursts out and a chirp plays as it *learns*. From then on it steers with the same left/right/thrust controls, leads its shots, holds about `DOPPEL.standoff` px, backs off when too close, jukes sideways and avoids asteroids. Its fire rate is the player's cooldown × `DOPPEL.cooldownMult`.

Its yellow bullets kill the ship. Touching it costs a life. Asteroids bump it away and cost it 1 hp (at most once per `DOPPEL.bumpCooldown`). It dies with the player's own death sound and hull debris. **Doppels block level completion.** Defaults live in `DOPPEL` in `src/config.js`.

| Doppel option    | Type    | Default        | Description                                              |
|------------------|---------|----------------|----------------------------------------------------------|
| `count`          | number  | —              | Number of doppels to place                               |
| `hp`             | number  | 3              | Hit points                                               |
| `echoDelay`      | number  | 1.5            | Seconds the echo lags the player's inputs                |
| `learnTime`      | number  | 15             | Seconds of echoing before it learns without being hit    |
| `minCoins`       | number  | 8              | Min space bucks dropped on death                         |
| `maxCoins`       | number  | 16             | Max space bucks dropped on death                         |
| `minPlatinum`    | number  | 1              | Min platinum dropped on death                            |
| `maxPlatinum`    | number  | 3              | Max platinum dropped on death                            |
| `minDilithium`   | number  | 0              | Min dilithium dropped on death                           |
| `maxDilithium`   | number  | 0              | Max dilithium dropped on death                           |

**Mulligan entries**: "The Mulligan", an armoured hourglass that tumbles slowly across the field and gives rocks a second chance. It has no guns, but touching it kills the ship. It drifts toward the nearest rock it can regrow (small or medium, unshielded) and works in a cycle:
- **Hunt** (armour shut, shots glance off): with a rock within `MULLIGAN.range` it aims for `lockDelay` s, taking small rocks in range before medium ones.
- **Beam**: time runs backwards for the rock, which grows back into a full large one (`growTime`: 3 s from small, 1.8 s from medium). Neither the rock nor the Mulligan can be hurt, and the beam can't be interrupted.
- **Recharge** (5 s, armour open, drawn in gold): the time to shoot it.

After `charges` regrowths it burns out for good: the armour blows off, the glass cracks and the sand leaks away, leaving a grey husk that can always be hurt. The burst also kicks it off across the field at `spentSpeed` (75 px/s), tumbling, so it is still a threat. Now and then the husk tries its beam on a rock in range; it fizzles and does nothing. The Mulligan also hangs open whenever there is nothing left to regrow, so a level can always be finished. **Mulligans block level completion.** Give the level some small and medium rocks for it to work on. Defaults live in `MULLIGAN` in `src/config.js`.

| Mulligan option  | Type    | Default        | Description                                              |
|------------------|---------|----------------|----------------------------------------------------------|
| `count`          | number  | —              | Number of Mulligans to place                             |
| `hp`             | number  | 10             | Hit points                                               |
| `speed`          | number  | 22             | Drift in px/s                                            |
| `charges`        | number  | 5              | Regrowths before it burns out                            |
| `message`        | string  | none           | Banner from Ensign Dobbs as it arrives                   |
| `minCoins`, `maxCoins` | number | 0         | Space bucks dropped on death; likewise `minPlatinum`/`maxPlatinum`, `minDilithium`/`maxDilithium` |

### Shields

Every asteroid size and every hostile (`enemy`, `drone`, `stealth`, `bomber`, `doppel`, including beacon wave members) takes a `shield` option. Other types can't wear one, and `check:levels` reports it as an error. The component is `src/entities/shield.js`; presets and tunables live in `SHIELD` in `src/config.js`.

| `shield` value                         | Meaning                                                                 |
|----------------------------------------|-------------------------------------------------------------------------|
| none / `0`                             | No shield                                                               |
| `'hollow'` (a preset name)             | That preset as it is                                                    |
| `3` (a number)                         | Shield HP in the default preset: `enemy` for enemies, `hollow` for everything else |
| `{ preset: 'mirror', hp: 1, ... }`     | A preset (default as for a number) with any of the fields below overridden |

**`shielded` type:** `{ type: 'shielded', count: 2 }` is shorthand for `{ type: 'large', count: 2, shield: 'hollow' }`. Use `size` to choose another asteroid size (e.g. `size: 'massive'`) and `shield` to choose another shield.

| Field        | `enemy` | `hollow` | `mirror` | `fortress` | Meaning |
|--------------|---------|----------|----------|------------|---------|
| `hp`         | 2       | 3        | 3        | 8          | Shield HP. A hit is absorbed whole and never spills over into the owner's hp |
| `regenDelay` | 3       | 2.5      | 2.5      | 3          | Seconds after the last hit before a damaged shield regenerates |
| `regenRate`  | 2       | 1        | 1        | 0          | HP per second while regenerating |
| `respawn`    | 3       | 6        | 6        | 0          | Seconds after popping before it regrows from 0 (0 = never comes back) |
| `bullets`    | absorb  | absorb   | deflect  | absorb     | `absorb`: the bullet is spent. `deflect`: it bounces off the bubble, still costing shield HP |
| `onRam`      | kill    | bounce   | bounce   | bounce     | `bounce`: the ship bounces off the bubble, unharmed, for 1 shield HP. `kill`: a normal collision |
| `cloud`      | none    | strip    | strip    | none       | `strip`: inside a plasma cloud the shield pops and stays down |
| `blast`      | none    | pop      | pop      | pop        | `pop`: a mine shockwave sweeping over it pops the shield |
| `look`       | ring    | bubble   | bubble   | ring       | `ring`: a plain arc in `color`. `bubble`: a wobbly iridescent rim in `hues` |
| `color`      | `#4af`  | `#8cf`   | `#ddf`   | `#fc4`     | Ring colour, and the glow of both looks |
| `hues`, `lightness` | | 180–300, 65 | 200–240, 85 | | The bubble's colour sweep (degrees) and HSL lightness |

Bullets meet a shield at its rim (around the owner's outline), before they can reach the body. How lit the shield is shows the hits left: barely there at 1, full at `SHIELD.brightHp` (3) or more. A hit flashes white and dents the rim at the point of impact. When the shield pops, droplets spray out with a glassy pop, and a returning shield is back to 1-hit brightness within 0.2 s, because even a sliver of HP stops a whole hit. Children of a split asteroid never inherit a shield. A cloaked stealth's shield fades with it.

### Story text

`storytext` is written with the `story` tag from `src/utils/story.js`, so you can type plain prose with no escaping:

```js
storytext: story`
  First paragraph, all on one line. Apostrophes and "quotes" need no escaping.

  A blank line starts a new paragraph.
`,
```

Keep each paragraph on one line and turn on the editor's word wrap (Alt+Z in VS Code) to read it. Indentation doesn't matter, and an accidental line break inside a paragraph is joined back with a space. The game word-wraps the text to fit the full-width story window under the dock pane (it opens on arrival, over the docking animation). A story too long for the window is split into pages, breaking between paragraphs where it can; the prompt shows `NEXT 1/2`, and **Space** or **Enter** turns the page (`paginateLines` in `src/utils/canvas.js`). A `null` value skips the story phase entirely. The panel uses an "INCOMING TRANSMISSION" heading and is dismissed with **Space** or **Enter** on its last page. The intro's captain's log pages the same way (`INTRO.maxLines`).

The campaign intro's captain's log is `INTRO_TEXT` at the top of `src/levels.js` (a `title` and a `storytext` in the same format). It's shown before the intro cinematic when a new campaign starts on level 1.

## `getLevel(n)` fallback

`getLevel(n)` returns the matching `LEVELS` entry for 1 ≤ n ≤ 50. Beyond that it generates a synthetic level with `null` story text and escalating large asteroid counts (L51 = 4 large, L52 = 5 large, …). The campaign never gets there: the ending follows L50. It's a fallback for `?level=N` and the tests.

## Adding a new level

1. Append an entry to the `LEVELS` array in `src/levels.js`. Keep `id` equal to the 1-based array position.
2. Set `spawn` to the list of objects you want at level start.
3. Write the `storytext` with the `story` tag (or `null` if no story text is needed).
4. Update this file with the new level entry below.

No changes to `game.js` or `config.js` are needed unless the spawn introduces a new entity type.

---

## Level 0: Dev Sandbox

A scratch level for testing new entities and combinations. Its contents change often, so they aren't listed here; see `LEVEL_ZERO.spawn` in `src/levels.js`.

- **Start it:** press **Shift + 0** on the title screen. START always begins at L1, so the sandbox never reaches players by accident.
- **Finish it:** completing it drops straight into the normal station flow for L1. It never counts toward the campaign.
- **Story:** none (`storytext: null`).
- **Checks:** `npm run check:levels` and the smoke test cover L0 like any other level, so a typo in a spawn type is still caught.

---

## Current levels

> **Bosses.** Every fifth level is a named boss fight: a `boss` entry with the shared HP bar, taunts and death sequence. All ten have their own class in `src/entities/bosses/`. Follow-up ideas are in FUTURE.md, *Bosses*.

### Act I — Last Captain Standing (L1–L10)

| Level | Title                           | Spawn                                                                               |
|-------|---------------------------------|-------------------------------------------------------------------------------------|
| 1     | First Contact                   | 1 massive                                                                           |
| 2     | Of Coins and Concerns           | 1 massive · 1 large (rifts in at 8–12 s) · 1 cargo |
| 3     | The Paperwork                   | 2 massive · 1 large · 1 enemy (hp 1, spawns at 8 s) · 1 cargo |
| 4     | Welcome Aboard the Rusty Lemon  | 2 massive · 2 large (one massive at the start; the rest rift in: large 6–8 s, massive 15–18 s, large 23–27 s) · 1 enemy (hp 1, spawns 11–13 s) · 1 cargo |
| 5     | The Wrangler                    | 4 small · **Wrangler** with a herd of 3 large (hp 50, size 60, spawns 3–5 s, drops 25–35 coins + 2–4 ₧) |
| 6     | Salvage Rights                  | 3 large (1 rifts in at 12–18 s) · 4 salvage · 2 cargo |
| 7     | Distress Becomes You            | 1 beacon (wave: 3 enemies, hp 1) · 2 large · 1 cargo |
| 8     | The Suit From Sector 12         | 2 large · 5 enemies (hp 1, spawns 4–10 s)                                          |
| 9     | Pretty in Purple                | 2 large · 3 fragile (1 rifts in at 8–12 s) · 1 cargo |
| 10    | The Hollow                      | 2 fragile · 2 large · **Hollow** (hp 40, size 100, spawns 5–8 s, drops 30–40 coins + 4–8 ₧ + 1–2 ♦) |

**Notes:**
- L1–L4 open on massive asteroids (5 hits → 2 large): one on L1–L2, two on L3. L4 has two as well, but its four rocks arrive one at a time.
- L2 introduces cargo crates, and L3's story text says they carry the missing ships' names. One to three drift through a little over half of the levels up to L22 (none in the boss fights).
- L3 has the campaign's first enemy ship. L4's story text says it was too small to warp in on its own, so something bigger dropped it off, which leads to the Wrangler on L5.
- L1–L2 are flown on a slower ship: THRUSTERS and WEAPONS open before L2 for §1 each, and L2's story text points to them. L1's warns that the laser overheats, and L3's introduces the HEAT SINK and COOLANT doors (UPGRADE.md).
- L2 introduces delayed arrivals: its large rock tears in through a rift partway through. L3's story text reacts to it ("Space tore open like a cheap zipper and threw it at you").
- From L4 on, rifts keep coming: about one level in two (boss levels aside) has a rock or two that tear in partway through, usually one of the level's own rocks held back rather than an extra. The exceptions add to the field: L11's quiet breaks with a third large rock at 15–20 s, and both of L29's fragile rocks rift in early, as part of the setup.
- L5 introduces the first named boss — The Wrangler, who tethers the three large rocks and whips small ones at the ship. It leaves one salvage wreck when it dies (`BOSS.roster.wrangler.salvage`); there's no beam yet, so it can only be shot.
- L6 introduces salvage: its story text announces the SALVAGE BEAM prototype (door opens at this station, §10); fly close to a derelict and the beam cuts it open. Each salvage level (6, 27, 36, 41) carries one data-core message.
- L7 introduces the beacon: a fake distress call that springs an ambush of 3 enemies, with a draining jackpot for a fast clear.
- L9 introduces fragile asteroids (purple; 1 shot → 10 small shards).
- L10 is the Act I finale boss fight — The Hollow, a mining vessel that eats rocks. Feed it a purple one.

---

### Act II — What Lies Beneath (L11–L20)

| Level | Title                   | Spawn                                                                                    |
|-------|-------------------------|------------------------------------------------------------------------------------------|
| 11    | Suspiciously Quiet      | 3 large (1 rifts in at 15–20 s) · 3 medium · 5 small · 3 cargo · 1 mulligan (warps in 4–6 s) |
| 12    | Red Light, Red Right    | 3 large · 2 dangerous (1 rifts in at 10–15 s) · 2 cargo · **wave 2:** 3 large, 2 dangerous |
| 13    | Crossfire               | 3 large · 1 fragile · 4 enemies (hp 1, spawns 5–12 s) · 1 blackhole · **wave 2:** 3 large, 4 enemies                    |
| 14    | Static Cling            | 2 large (1 rifts in at 8–12 s) · 2 dangerous · 1 fragile · 3 enemies (hp 1, spawns 6–14 s) · 1 blackhole · 1 cargo · **wave 2:** 2 large, 3 enemies |
| 15    | The Tug                 | 2 large · 2 fragile · **Tug** (hp 35, size 90, spawns 4–8 s) · 1 blackhole (towed by the Tug) |
| 16    | A Merchant Arrives      | 1 civilian · 2 large · 2 enemies (hp 1, spawns 6–12 s) · 1 cargo · **wave 2:** 2 large, 2 enemies |
| 17    | Escort Service          | 2 civilian · 2 large (1 rifts in at 12–18 s) · 1 fragile · 3 enemies (hp 1, spawns 5–10 s) · 2 cargo · **wave 2:** 2 large, 3 enemies |
| 18    | Trust Issues            | 3 large · 1 dangerous · 4 enemies (hp 1, spawns 4–10 s) · **wave 2:** 3 large, 4 enemies                                |
| 19    | Corporate Synergy       | 2 large · 2 bomber · 4 enemies (hp 2, spawns 4–12 s) · 1 cargo · **wave 2:** 2 large, 2 bomber |
| 20    | The Acquisitions Officer| 1 bomber (warps in 1–2 s) · 2 large · **Officer** (hp 50, size 115, spawns 3–6 s; buys its own enemies and bombers) |

**Notes:**
- L11 introduces the Mulligan, with small and medium rocks for it to regrow. L12's story text has Dr. Penn study its wreck, which introduces the DO-OVER door (UPGRADE.md).
- L12 introduces dangerous asteroids (red; 1 shot → 12 tiny fast shards, `dyingDuration` countdown).
- L13 introduces the blackhole environmental hazard (DONE — gravity well; pulls ship toward center, instant kill at event horizon; no effect on an invulnerable ship; indestructible). L14 has another; the story reveals at L15 where they come from.
- L14's story text introduces nopium, the element in the rocks that keeps the exit shut, and the WORMHOLE EARPLUGS door (UPGRADE.md). **From L14 on every level needs something besides rocks and hazards** to jam the exit (a unit test checks). The story explains the jammers: ships are made of digested rock (L14), mines are solid nopium (L28), comets scream it (L32). L31 reveals who put it in the rocks: Space Command.
- L15 introduces the boss The Tug, which tows a black hole, cuts it loose at 66% and takes it down with it when it dies.
- `plasmacloud` (DONE) — drifting, shape-shifting, indestructible cloud. Optional per-spawn `size` (px radius) and `speed` (px/s drift). Inside it the ship cannot fire; after 1 s a warning flashes, and 3 s of continuous exposure destroys the ship (timers in `PLASMACLOUD` config).
- L16–L17 introduce civilian ships.
- L19 introduces bomber enemies. Its story text also introduces the WORMHOLE MAGNET upgrade (UPGRADE.md), unlocked after L18.
- L20 is the Act II boss fight — The Acquisitions Officer, the CEO's yacht. Its takeover beam drains the player's bank, and it spends the money on contractors instead of the level scheduling enemies.

---

### Act III — Inside Job (L21–L30)

| Level | Title              | Spawn                                                                                       |
|-------|--------------------|---------------------------------------------------------------------------------------------|
| 21    | Stand Down         | 3 large (1 rifts in at 6–10 s) · 2 fragile (1 rifts in at 14–20 s) · 4 small · 2 medium · 2 mulligan (3 charges each; warp in at 4–6 s and 12–15 s) · 2 cargo · **wave 2:** 2 large, 3 enemies |
| 22    | Stand Up           | 3 large · 2 dangerous (1 rifts in at 10–16 s) · 3 enemies (hp 2, spawns 6–12 s) · 1 cargo · **wave 2:** 3 large, 3 enemies |
| 23    | Marshals           | 2 large · 2 stealth · 3 enemies (hp 2, spawns 6–12 s) · **wave 2:** 2 large, 2 stealth                                     |
| 24    | The Vanguard       | 2 large · 2 stealth · 1 bomber · 4 enemies (hp 2, spawns 5–10 s) · **wave 2:** 2 large, 4 enemies; **wave 3:** 2 large, 4 enemies                          |
| 25    | The Inquisitor     | 2 large · **boss** (hp 60, spawns 3–6 s, drops 50–80 coins + 12–18 ₧)|
| 26    | Wanted             | 3 large (1 rifts in at 12–18 s) · 4 enemies (hp 2, spawns 4–10 s) · **wave 2:** 3 large, 4 enemies; **wave 3:** 3 large, 4 enemies                          |
| 27    | The Underground    | 2 large · 2 salvage · 1 civilian · 1 stealth · **wave 2:** 2 large, 1 stealth; **wave 3:** 2 large, 1 stealth                                               |
| 28    | Off the Grid       | 3 large (1 rifts in at 10–16 s) · 2 dangerous · 4 mine · **wave 2:** 3 large, 2 stealth; **wave 3:** 3 large, 2 stealth                                     |
| 29    | The Setup          | 3 large · 2 fragile (both rift in at 6–10 s) · 1 bomber · 4 enemies (hp 2, spawns 4–10 s) · **wave 2:** 3 large, 4 enemies; **wave 3:** 3 large, 4 enemies |
| 30    | Admiral Maxim      | 2 large · **boss** (hp 180, spawns 3–5 s, brings its own fleet)|

**Notes:**
- L23 introduces stealth enemies (not yet implemented; cloak between shots).
- L25 is the Act III boss fight — The Inquisitor. Her cathedral swallows the ship: break the gargoyles to be thrown out, then break the pieces before she rebuilds it.
- L26's story text introduces THE BUBBLE, the ship's own shield (UPGRADE.md), made from the cathedral's wall. L33's text pays it off.
- L28 introduces mine hazards (DONE — slow-drifting, shockwave on contact or shot).
- L30 is the Act III climax boss — Admiral Maxim. Its enemies, stealths and bombers are his fleet, called in by the boss rather than the level.

---

### Act IV — Going Rogue (L31–L40)

| Level | Title                              | Spawn                                                                                    |
|-------|------------------------------------|------------------------------------------------------------------------------------------|
| 31    | Beyond the Map                     | 3 large (1 rifts in at 10–16 s) · 2 comet · **wave 2:** 3 large, 2 comet; **wave 3:** 3 large, 2 comet                                                |
| 32    | First Contact (For Real This Time) | 2 large · 8 drone · **wave 2:** 2 large, 8 drone; **wave 3:** 2 large, 8 drone                                                                        |
| 33    | Weird Tech                         | 2 large · 2 shielded (1 rifts in at 10–16 s) · 6 drone · **wave 2:** 2 shielded, 6 drone; **wave 3:** 2 shielded, 6 drone                                   |
| 34    | The Whisper Network                | 2 large · 3 plasmacloud · 6 drone · **wave 2:** 2 large, 6 drone; **wave 3:** 2 large, 6 drone                                                        |
| 35    | Almost Out                         | 4 drone · 2 shielded · **boss** (hp 150, `lure`: appears as the exit once the rest is cleared) |
| 36    | The Recording                      | 3 large (1 rifts in at 12–18 s) · 3 salvage · 2 stealth (warp in at 8–14 s) · **wave 2:** 3 large, 2 stealth; **wave 3:** 3 large, 2 stealth              |
| 37    | Lookalike                          | 2 large · 1 doppel · **wave 2:** 2 large, 4 drone; **wave 3:** 2 large, 4 drone                                                                       |
| 38    | Stockpile                          | 2 large · 2 doppel · 4 drone · **wave 2:** 2 large, 4 drone; **wave 3:** 2 large, 4 drone                                                             |
| 39    | The Door                           | 2 large · 2 shielded (1 rifts in at 8–14 s) · 1 doppel · 2 plasmacloud · **wave 2:** 2 large, 1 doppel; **wave 3:** 2 large, 1 doppel                  |
| 40    | Yourself                           | 2 large · **boss** (hp 160, spawns 2–3 s) · 3 drone                                     |

**Notes:**
- L31 introduces comets, unannounced; L32's story text reacts to them.
- L32 brings the first placed drone swarm (the Hollow spits drones at L10, and L32's story text calls back to it).
- L33 introduces shielded asteroids (`shielded`: large rocks in the `hollow` soap-bubble shield).
- L34 introduces plasma cloud hazards (not yet implemented).
- L35 is the Act IV midpoint boss — The Queen, whose mouth is the level's false exit. She is this level's mothership.
- From L36 on, hostile drones wear a little yellow transmitter (`DRONE.leashedAfter`): Space Command's own leashed brood. L36's story text introduces THE NURSERY (UPGRADE.md).
- L37 introduces the doppel: a copy of the player's ship that echoes their inputs, then learns and hunts.
- L40 is the Act IV climax: the Original, ship-sized, flown by the printer that has kept him alive for a century. He ends the fight himself.

---

### Act V — Endgame (L41–L50)

| Level | Title                | Spawn                                                                                                    |
|-------|----------------------|----------------------------------------------------------------------------------------------------------|
| 41    | After the Funeral    | 3 large (1 rifts in at 10–16 s) · 2 comet · 2 salvage · **wave 2:** 3 large, 2 comet; **wave 3:** 3 large, 2 comet                                                    |
| 42    | The Last Captain Standing | 3 large · 2 fragile (1 rifts in at 8–14 s) · 5 enemies (hp 2, spawns 4–10 s) · **wave 2:** 3 large, 5 enemies; **wave 3:** 3 large, 5 enemies                     |
| 43    | Operation: Bad Idea  | 2 large · 3 bomber · 2 stealth · 4 enemies (hp 2, spawns 5–12 s) · **wave 2:** 2 large, 4 enemies; **wave 3:** 2 large, 3 bomber, 2 stealth                                       |
| 44    | The Edge of Forever  | 3 large · 2 dangerous (1 rifts in at 10–15 s) · 1 fragile · 2 bomber · 5 enemies (hp 2, spawns 4–10 s) · **wave 2:** 3 large, 5 enemies; **wave 3:** 3 large, 2 bomber, 3 enemies |
| 45    | The Architect        | **boss** (hp 100, spawns 2–3 s), alone                                                                   |
| 46    | Empty Stars          | 2 large · 3 comet                                                                                        |
| 47    | Burn the Maps        | 3 large (1 rifts in at 8–12 s) · 2 fragile · 2 dangerous (1 rifts in at 14–20 s) · 4 mine · **wave 2:** 3 large, 4 enemies; **wave 3:** 3 large, 4 enemies               |
| 48    | Bring Everything     | 3 large · 3 bomber · 2 stealth · 6 enemies (hp 2, spawns 3–8 s) · **wave 2:** 3 large, 6 enemies; **wave 3:** 3 large, 3 bomber, 2 stealth                                        |
| 49    | The Long Approach    | 3 large (1 rifts in at 10–16 s) · 2 doppel · 2 shielded · 6 drone · **wave 2:** 3 large, 2 doppel; **wave 3:** 3 large, 2 doppel                                       |
| 50    | The Truth            | 3 large · 2 shielded · 2 doppel · 2 bomber · 8 drone · **boss** (hp 72, once the field is clear) |

**Notes:**
- L45 is the Act V mid-boss: the Architect, fought from inside his ship (`DREADNOUGHT` in config, `src/hull.js`). In through the bow; shoot the hangar's two locks; trams, presses and laser gates; clear the barracks; shoot the reactor's four couplings, then its core (the hp above), which blows a hole in the wall that sucks the ship over to it; then outrun the fire down a new way out. Walls kill, or cost the bubble a hit. A lost ship comes back at the last checkpoint. The core has 100 hp for a gun with a few upgrades; Level 0's has 50, which is what the fight was tuned at with the starting gun.
- L50 is the finale: a last wave of everything. Once only rocks are left the Truth Engine warps in (`last: true`) and clears them itself.
- After L50 comes the ending (`src/ending.js`, `ENDING` in config): the ship docks with `ENDGAME_TEXT` in the story window, then the title card and THE END, then the title screen. No level follows L50 in play.

## Nightmare Campaign

The same 50 levels and story, unlocked by finishing the campaign (`src/nightmare.js`). Two things make it harder:

- **Health** (`NIGHTMARE` in `src/config.js`, applied in `src/difficulty.js`): small and medium rocks +1, large +2, massive +5 (the other sizes are unchanged). Every enemy × 1.5, rounded up, so 1 hp becomes 2. Bosses × 2, their parts included. The Truth Engine's is × 2 in every round, so by the numbers it takes about five rounds instead of three.
- **Extra spawns**: the entries marked `nightmare: true`, on top of what is in the act tables. Times are when they arrive; the hp is before the × 1.5. `check:levels` fails if a level has none.

| Level | Extra spawns |
|-------|--------------|
| 1 | 1 large (10–14 s) |
| 2 | 2 medium · 1 enemy (hp 1, 14–18 s) |
| 3 | 1 large (12–16 s) · 1 enemy (hp 1, 14–18 s) |
| 4 | 1 fragile · 2 enemies (hp 1, 18–24 s) |
| 5 | 2 medium · 1 enemy (hp 1, 12–16 s) |
| 6 | 1 dangerous · 2 enemies (hp 1, 8–14 s) |
| 7 | 1 fragile · 2 enemies (hp 1, 10–16 s) |
| 8 | 2 enemies (hp 1, 8–14 s) · 3 drone (10–14 s) |
| 9 | 1 fragile (14–18 s) · 3 enemies (hp 1, 5–12 s) |
| 10 | 1 large · 2 enemies (hp 1, 12–18 s) |
| 11 | 2 stealth (8–14 s) · 2 enemies (hp 1, 10–16 s) |
| 12 | 3 mine · 2 enemies (hp 1, 6–12 s) |
| 13 | 1 bomber (8–12 s) · 2 enemies (hp 1, 8–14 s) |
| 14 | 1 dangerous · 1 bomber (12–16 s) |
| 15 | 1 large · 2 enemies (hp 1, 12–18 s) |
| 16 | 1 stealth (8–12 s) · 2 enemies (hp 1, 10–16 s) |
| 17 | 4 drone (12–16 s) · 1 enemy (hp 1, 8–12 s) |
| 18 | 1 bomber (8–12 s) · 1 stealth (12–16 s) · 2 enemies (hp 1, 8–14 s) |
| 19 | 1 bomber (12–16 s) · 2 stealth (8–14 s) |
| 20 | 1 fragile · 2 enemies (hp 2, 10–16 s) |
| 21 | 1 dangerous · 4 drone (8–12 s) · 1 mulligan (20–24 s) |
| 22 | 1 bomber · 2 stealth (8–14 s) |
| 23 | 1 stealth · 1 bomber (10–14 s) · 1 enemy (hp 2, 10–14 s) |
| 24 | 1 stealth (8–12 s) · 1 bomber (10–14 s) · 2 enemies (hp 2, 10–16 s) |
| 25 | 1 large · 2 medium |
| 26 | 1 dangerous · 1 bomber (8–12 s) · 2 stealth (8–14 s) |
| 27 | 2 mine · 1 stealth (8–12 s) · 3 enemies (hp 2, 8–16 s) |
| 28 | 2 mine · 2 stealth (8–14 s) · 2 enemies (hp 2, 10–16 s) |
| 29 | 1 bomber (10–14 s) · 2 stealth (8–14 s) · 1 enemy (hp 2, 8–12 s) |
| 30 | 1 large · 1 comet |
| 31 | 1 stealth (8–12 s) · 6 drone (12–16 s) |
| 32 | 1 shielded · 1 comet · 4 drone (10–14 s) |
| 33 | 1 shielded · 4 drone (10–14 s) · 1 doppel (14–18 s) |
| 34 | 1 fragile · 2 stealth (8–14 s) · 2 drone (10–14 s) |
| 35 | 1 shielded · 3 drone (8–12 s) |
| 36 | 3 drone · 1 stealth (12–16 s) · 1 doppel (16–20 s) |
| 37 | 3 drone (6–10 s) · 1 doppel (12–16 s) |
| 38 | 1 shielded · 1 comet · 1 doppel (12–16 s) |
| 39 | 2 stealth (8–14 s) · 1 doppel (12–16 s) |
| 40 | 1 large · 2 drone |
| 41 | 2 comet · 2 stealth (6–12 s) · 4 drone (12–16 s) |
| 42 | 2 bomber (8–14 s) · 2 enemies (hp 2, 10–16 s) |
| 43 | 2 dangerous · 1 stealth (8–12 s) · 1 bomber (12–16 s) |
| 44 | 1 blackhole · 2 stealth (8–14 s) · 2 enemies (hp 2, 10–16 s) |
| 45 | one more guard in each wave of his crew (`nightmare` in `DREADNOUGHT.squads`) |
| 46 | 2 comet · 1 shielded · 2 doppel (10–16 s) |
| 47 | 2 mine · 2 stealth (8–14 s) · 4 drone (12–16 s) |
| 48 | 2 fragile · 1 bomber (8–12 s) · 1 stealth (8–12 s) · 2 enemies (hp 2, 8–14 s) |
| 49 | 1 comet · 2 stealth (8–14 s) · 1 doppel (12–16 s) |
| 50 | 1 fragile · 2 stealth (8–14 s) · 1 doppel (14–18 s) |
