# FUTURE.md

The backlog: ideas worth building, roughly grouped. When something ships, delete it from here.
When a brainstorm produces ideas that don't get built straight away, add them here so they aren't lost.

---

## Next up

### Beacon loot crate
The beacon (v0.21) pays a draining jackpot. A second reward idea to layer on:
- When a beacon's wave is cleared, it also drops a **crate** (shoot it or fly into it to open).
- The crate holds a guaranteed dilithium **or** a temporary power-up, e.g. spread shot for 20 s.
- This is a cheap way to try the build-changing upgrades (see Upgrades) before building the full system.
- A spawn option such as `crate: 'spread' | 'dilithium' | 'random'` would let a level choose.

### Other beacon ideas (not built)
- **Jam it:** shooting the beacon before it finishes hailing jams it, for a smaller wave and a smaller reward.
- **Greed bonus:** trigger it while rocks are still alive for a bigger multiplier.
- **Ambush multiplier:** kills during the ambush pay ×2 coins.
- **Lore:** some beacons carry a data-core message (Captain Chen thread), as salvage wrecks do.
- **Off-screen edge arrow** pointing at an unsprung beacon (only matters if the world ever outgrows the screen).

---

## Entities

### Defend target ("outpost" / "survivor pod" / "relay"): separate from the beacon
A stationary object with an HP bar that enemies target. Survive N seconds, or clear the wave, while it lives, for a bonus.
It's different from `civilian`, which is an escort that attaches to the ship. A natural payoff for the "the fifth beacon was real" story beat in a later act.
- Could start life as a beacon with `real: true` that releases the pod instead of an ambush.

### Remaining planned spawn types
`mothership`, `shielded`. `npm run check:levels` lists the levels that are waiting on each.

### Shields on any entity (replaces a dedicated `shielded` type)
A shield is a component (`src/entities/shield.js`) that any entity can wear, not its own entity.
- **Step 1, refactor (patch):** pull the enemy-only shield out into the component, and route all player damage through one gate (`_damage` / `_absorbByShield` in `game.js`) that checks `target.shield` first. Behaviour stays the same.
- **Step 2, v0.28.0:** a `shield` spawn option on every type:
  - a preset name (`shield: 'hollow'`), a number (the old enemy meaning: hp), or an object (`{ preset: 'mirror', hp: 1 }`);
  - `{ type: 'shielded' }` becomes an alias for `{ type: 'large', shield: 'hollow' }`, so L33/35/39/45/49/50 come alive;
  - `check:levels` validates the option.
- **Config:** `SHIELD.defaults` + `SHIELD.presets` (hollow, enemy, mirror, fortress). Per-spawn overrides on top.
- **Configurable per flavour:**
  - `hp`, `regenDelay`, `regenRate`, `color`;
  - `respawn` (seconds before a popped shield returns; 0 = never);
  - `bullets: 'absorb' | 'deflect'`;
  - `onRam: 'bounce' | 'kill'` (what the ship hitting the bubble does);
  - `cloud: 'strip' | 'none'` (plasma cloud removes it or stops regen);
  - `blast: 'pop' | 'none'` (bomber/mine explosions pop it).
- **Fixed, not configurable:**
  - Children don't inherit a shield (a 2→4→8 split would be a balance trap).
  - The bubble's look beyond its colour, and the pop effect.
- **Hollow look ("soap bubble"):**
  - an iridescent cyan→magenta ring with a wobbly radius, whose alpha and thickness show the shield's hp;
  - a hit makes a bright arc and a dent on the side that was struck;
  - a pop sends out droplet particles with a glassy sound;
  - regen redraws the ring as an arc filling clockwise.
- **Watch:**
  - A boss hp bar should show a shield segment.
  - Drone presets should lean toward `respawn: 0`, because eight regenerating drones are miserable.
  - A shield on a cloaked stealth must not give away its position.
- **Later:**
  - The mothership projects shields onto nearby entities, with a tether; killing it drops them.
  - A directional weak-spot shield as an elite flavour.
  - A shield link: two entities share one pool.
  - A ship-shield upgrade built on the same component.
  - Endless-mode "shielded" elites.

### Doppel follow-ups (the doppel itself shipped)
- **L39 spin-off:** once doppels have appeared, drones lead their shots (they "learn from the doppels"). This is a small drone change.
- Its bullets could break asteroids too, making the field messier.
- It could steal coins with its own magnet and drop them when killed.
- Draw the backwards-N hull joke, mirrored on the copy.
- Allow `doppel` in beacon waves (`BEACON.waveTypes`; `_spawnHostile` already builds it).

---

## Feel and pace (from the "game feels slow / not modern" review)
Hold-to-fire, faster thrust and the coin magnet shipped in v0.18. The rest:
- **Juice:** small screen shake on asteroid breaks, a 30–50 ms hit-stop on large kills, pitch-varied fire sounds at high fire rates, and a coin-pickup sound that rises in pitch as you chain pickups.
- **Dead-time fixes:** auto-collect (or global magnet) leftover coins when the level clears; spawn the exit wormhole near the ship.
- **Early-level density:** once the faster fire rate has had some play, check whether L1–4 (1–4 large rocks) still feel empty. Consider large + a few smalls, or bringing drones in sooner.
- **Heat/ammo meter (optional):** bursts of ~6 fast shots and a short reload, if the ship should feel "rusty" again.

---

## Upgrades
- **Upgrades that change how you play** (the biggest remaining "modern feel" item):
  - spread shot (2 → 3 → 5 bullets)
  - piercing (bullets pass through smalls)
  - rear gun
  - ricochet (bounce to the nearest rock)
  - damage +1 (large rocks in 2 hits, then 1)
- **Delivery, a design decision to settle first:**
  - cheaper, more frequent station purchases, **or**
  - Archero-style "pick 1 of 3" perks at each level end that last for the current run, on top of the permanent station upgrades
- Rebalance upgrade prices now that each tier is a smaller step (flagged after v0.18).

---

## Ship abilities
- **Hyperspace:** instantly warp to another location (classic panic button; maybe a cooldown or a cost).

---

## Game modes

### Endless Mode (roguelike)
A second mode alongside the campaign. **ENDLESS MODE** is already on the title screen, greyed out and not selectable (`TITLE_MENU.items` in `config.js`); enable it when this ships.
- **Run-based:** one life pool, no saves. Death ends the run, and the score and depth reached go on a high-score table.
- **Procedural sectors:** each sector is generated from the existing spawn types, with difficulty scaling by depth rather than following the 50 story levels.
- **Branching route:** after each sector, pick the next jump from 2–3 choices (e.g. combat, salvage, beacon, elite, station), so the player steers risk against reward.
- **Draft upgrades:** instead of the station's fixed tier shop, offer a pick-one-of-three upgrade after a sector, including build-changing ones (spread shot, piercing, orbiting drones) that stack in odd ways.
- **Elites and bosses:** a boss sector every N sectors (mothership, once built), and elite variants with a modifier such as shielded, fast or splitting.
- **Meta progression (optional):** a small persistent currency earned per run that unlocks new starting ships or upgrades for the pool, kept small so skill matters more than grind.
- **Seeds:** show the run's seed so a run can be replayed or shared.

---

## Meta
- **Save a game in progress:** let the player stop and pick up a run later.
  - **What to save:** level, score, lives, upgrade tiers (`_upgradeState`), revealed and paid-open doors (`_revealedDoors`, `_paidDoors`) and life purchases.
  - **When:** save at the station (between levels), not mid-level. That avoids serialising every entity array.
  - **Where:** `localStorage`, versioned (`{ v: 1, ... }`) so a format change can discard old saves safely.
  - **UI:** a CONTINUE item on the title screen when a save exists. Clear the save on GAME OVER. QUIT TO TITLE on the pause menu could say "progress saved at the last station".
- **High scores:** keep and display them (localStorage), and show the final score on the game-over screen.

---

## Housekeeping
- `package.json` still says `"name": "asteroids"`, `"version": "0.1.0"`.
- README.md still says "Asteroids… a modern take on the 1979 arcade classic".
- LEVELS.md says L16–17 civilians are "not yet implemented", but `civilian` exists.
- Split `game.js` (~3k lines): state modules, `particles.js`, a spawn registry, named collision passes. Do this on a branch with the tests as a safety net.
- Remove the now-unused coin-shot effects (`_spawnCoinParticles`, `_spawnPlatinumParticles`, `playCoinDestroy`) once v0.18 pace is settled.
