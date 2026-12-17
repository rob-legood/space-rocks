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

## Bosses

Every fifth level is a boss fight, named in the level title, and the story builds each one up in the level before and pays it off in the level after. The shared boss framework is built (v0.30: `boss` spawn type, HP bar, phases with taunts, music hook, death sequence, sub-parts; see LEVELS.md and docs/ARCHITECTURE.md). Each boss level has a `boss` entry, but only L40's (the doppel Original) has its own behaviour: the rest use the base `Boss` placeholder behaviour until their class is written and registered in `src/entities/bosses/index.js`. The ideas below come from each boss's story text; the quotes are lines from `levels.js`.

### Boss framework follow-ups
- **A unique music track for every boss**, playing for the whole fight in place of the `enemy` track (L20 literally opens with "Boss music time"). The hook is built: each `BOSS.roster` entry names its track (`bossWrangler` … `bossTruth`), and the game plays it as soon as it exists in `TRACKS`. A phase can name a faster or heavier variant (`phases[].music`). Use the `add-music-track` skill, and add each track to SONGS.md. Starting points:
  - **Wrangler:** a galloping space-western shuffle, with a whip-crack snare.
  - **Hollow:** slow industrial grind, with heavy low drones and a mechanical clank on the beat.
  - **Tug:** deep pulsing bass that swells and recedes with its pull and push.
  - **Acquisitions Officer:** smug corporate lounge funk that turns aggressive.
  - **Inquisitor:** organ-like chords in a hymn meter, synced to her volleys.
  - **Admiral Maxim:** a pompous military march, snare rolls and brass-like leads.
  - **Queen:** alien and choral, with detuned voices and an uneasy heartbeat.
  - **Original:** the player's own theme, played back wrong (echoed, reversed or detuned). The doppel boss uses the generic `enemy` track today (it isn't a framework `Boss`, so it would need a `music` hook of its own).
  - **Architect:** cold, precise arpeggios that build up layer by layer, like construction.
  - **Truth Engine:** a collage of fragments from the earlier boss themes, rewritten and colliding, that resolves for the finale.
- **Per-boss death flavours** (listed under each boss below): the shared sequence is chained blasts → explosion → slow-mo → loot. A boss's `onDeath()` hook and its `blast` events are where its own flavour goes (e.g. the Queen dissolving like ink).
- **The doppel Original** gets the HP bar but not the framework's taunts or death sequence. Moving it onto the framework (or giving it the same hooks) would make L40 match the other fights.
- **Arrival taunts** for the bosses other than the Wrangler: each roster entry can take `arrival`, `defeat` and phase taunts. They show "Hostile signature inbound." until they're written.
- **L35 / L45 / L50 also list a `mothership`** (planned). When it's built, decide whether L35's Queen *is* the mothership, replacing the `queen` boss entry, or rides alongside it.

### L5 The Wrangler: the asteroid herder
"It's herding asteroids toward us. Like a cosmic sheepdog." L4 says the rocks are "being shepherded … by something with intent."
- **Tether lines** to 2–3 large rocks, used to steer them at the ship. These are slow, steady glowing lines; the throwing is the whip's job (below), so the tethers no longer flail.
- **Breaking a tether** (shoot the emitter, or break the rock) frees that rock to drift. With no rocks tethered, it panics and runs, open to fire. Panic applies only in phase 1: from 50% it makes its own rocks and never runs out.
- **The whip:** when a small asteroid comes within range (~150 px), a short segmented whip lashes out, grabs it, swings it through a quick arc (the tell, ~0.3–0.4 s) and flings it at the ship's *current* position (no leading, so it can be dodged) at high speed, with a whip-crack SFX. Cooldown 5 s. Breaking the tethered large rocks makes the smalls that feed the whip, so the player's own shooting arms the boss.
  - A thrown rock is fast for ~1.5 s, then slows back to normal small-rock speed, so missed throws don't fill the toroidal field with fast rocks.
- **Phases** (taunt banner on each):
  - **100–50%:** tethers plus the whip (5 s), using only smalls the player made.
  - **50% "Stampede":** it vents 8 smalls from its hold and whips them out in quick succession (~0.25 s apart). After that it makes a new small and whips every 3 s.
  - **10% "Frenzy":** production and whipping every 1 s.
- **HP 50** (up from the placeholder's 12; retune after playtesting), so the 10% phase lasts 5 hp instead of one hit. Shown on the shared boss HP bar.
- **Caps and cleanup:** limit live boss-made smalls (e.g. 12) so the field doesn't flood. On death, every boss-made rock crumbles, so the level can still clear.
- **Music:** the shuffle gallops faster at each phase.
- **On hit:** it sheds glittering platinum. L6: "It left a TRAIL of strange material … platinum."
- **What it teaches:** the first boss shows that rocks can be weapons, and that breaking rocks near it is risky.
- **Decided against for L5** (to keep the first boss's ability count low): no large-rock flail (the whip throws only small rocks), and no shield while tethers hold. Both are candidate modifiers for random boss encounters in Endless Mode.
- **Testing:** when it's ready to test, add a Wrangler entry to `LEVEL_ZERO` (Shift+0 sandbox) with the boss plus 4 small rocks as its starting whip ammo, and note it in DEVTOOLS.md.

### L10 The Hollow: the mining vessel
"Somebody is grinding up our infrastructure for parts." L32 later reveals that "the mining vessel was a baby" of the Hollows (the drones).
- **It eats asteroids:** it flies to a rock and grinds it down, healing or spitting out small fast enemies. That explains the three escort enemies in the spawn list.
- **The purple trick:** if it swallows a fragile purple rock (L9's "piñata"), the rock bursts inside it for heavy damage. Baiting it is the clever kill.
- **Its maw** is vulnerable while open and eating, and closed and armoured while it travels.
- **On death:** dilithium spills out (L11 unlocks the dilithium economy).

### L15 The Tug: the gravity structure
A "BIG structure, pulling rocks toward us … Stay out of the suck-zone." The level already has a black hole.
- **A slow structure with a gravity well** (reuses the black hole's pull) that drags the ship and asteroids in. Rocks orbit it as a moving shield belt you shoot through.
- **Pulse phases:** it alternates pull and push, so dodging changes direction.
- **Jamming:** L14's interference ("a mosquito made of math") could scramble parts of the HUD while it lives.
- **On death:** the field collapses and every orbiting rock implodes with it. L16: "took half the inbound rocks with it."

### L20 The Acquisitions Officer: the CEO's yacht
"A literal yacht. With guns." The logo is "a handshake on fire," from the company that "tried to buy the Federation."
- **A hostile takeover beam:** a tractor beam that drains your coins into the yacht while it's on you. Killing it pays them back with interest.
- **Paid security:** it spends coins to summon the bombers (its contractors) and escorts. A visible vault counter shows its budget, and shooting the vault cuts the reinforcements.
- **It leaks money:** hits knock loose coins.
- **On death:** a black-box quip in a banner. L21: "I have a non-compete with God."

### L25 The Inquisitor: the flying cathedral
"The flagship is shaped like a cathedral … guns where the gargoyles should be." Her sermon is "about 'the holiness of the audit.' … It rhymed in places." L24's vanguard "believe formation is sacred."
- **Gargoyle turrets** as sub-parts. Destroy them to expose the core.
- **Hymn-rhythm volleys:** bursts of fire on the beat of the music, so you can learn the rhythm.
- **The audit beam:** a sweeping searchlight cone. If it catches you, you're marked: every hostile targets you for a few seconds, or it fines you coins.
- **Escorts fly in formation** and re-form when broken. The level's stealth ships also suit "procedural violation."

### L30 Admiral Maxim: The Necessary Order
"They WANT us to swing first." Maxim gave "a forty-minute pre-battle speech."
- **The speech phase:** he monologues in banners behind a **`mirror` shield**, so early shots bounce back at you (they want you to swing first). The shield drops when the speech ends, or when you've been patient. This uses the shield system as it is.
- **Fleet orders:** he barks commands in banners, such as "BROADSIDE" or "PINCER", and the escorts (4 enemies, hp 2) carry them out as readable patterns.
- **The escape pod:** at 0 hp, a pod launches and flees for the edge. Catch it for a bonus; if you don't, it's "immediately hit by his own debris" (L31) anyway.

### L35 The Queen: the mothership (the `mothership` planned type)
"The size of a small moon … the shape of a hand, sort of … eyes that aren't eyes … several things at once … She's spawning more Hollows." L34: the shielded rocks were "eggs … full of more drones"; it's a nursery.
- **Eggs:** shielded rocks release drones when they break (see the "Eggs" shield follow-up). The Queen lays new ones.
- **"Several things at once":** several eyes, each a weak point with its own hp. Eyes open and close; only open eyes take damage.
- **"Don't look at her":** pointing your nose at an open eye for too long sets off the whispers (L34's dead captains' voices): screen distortion or briefly reversed controls.
- **Shields:** she projects shields onto her eggs and drones, with a tether (see Shield follow-ups).
- **On death:** "her body is dispersing into the void, like ink in water." A big particle dissolve, not an explosion.

### L40 Yourself: the Original (shipped)
The doppel boss already does this. Follow-ups are listed under Doppel follow-ups.

### L45 The Architect: the builder
"It's the one who built the warp tunnels … a vessel the size of a city. It has windows. The windows have people in them." "It designed the captain catapult." The level has a `mothership` plus a placeholder boss `enemy`.
- **It builds the arena mid-fight:** it lays pairs of warp tunnels (wormholes) that move rocks, bullets and the ship around. It builds turrets and walls, and its fabricator rebuilds destroyed parts until you kill the fabricator.
- **The catapult:** it fires doppels at you (the level has one). This ties in the "printing captains" plot.
- **Lit windows** are the weak points. They go dark as it takes damage.
- **On death:** "It used its dying breath to deliver a lecture" (L46). A long banner you can skip by finishing it off.

### L50 The Truth Engine: the final boss
"The thing that wrote your story for a hundred years. It's the thing that decided who you were." Defended by everything that's left, "including the last few of you."
- **Chapters:** each phase it rewrites a rule of the game, announced as story text being typed over the Commander's voice. Examples: controls flip, your bullets turn hostile-coloured and hurt you, gravity changes direction, or the HUD lies.
- **A recap:** it replays a signature attack from each earlier boss in turn (tethers, the gravity well, the audit beam, the speech shield, eggs …), a story-driven boss rush.
- **Rewind:** it rewinds you a few seconds (as the doppel echo does), "deciding" your past.
- **Finale:** its last weak point is its text cursor, typing your story. Shooting the cursor ends it, and the ENDGAME text takes over.

---

## Entities

### Defend target ("outpost" / "survivor pod" / "relay"): separate from the beacon
A stationary object with an HP bar that enemies target. Survive N seconds, or clear the wave, while it lives, for a bonus.
It's different from `civilian`, which is an escort that attaches to the ship. A natural payoff for the "the fifth beacon was real" story beat in a later act.
- Could start life as a beacon with `real: true` that releases the pod instead of an ambush.

### Remaining planned spawn types
`mothership`. `npm run check:levels` lists the levels that are waiting on it. It's the Queen (L35), and it reappears at L45 and L50: see Bosses above.

### Shield follow-ups (shields on any asteroid or hostile shipped in v0.28)
- **The mothership projects shields** onto nearby entities, with a visible tether; killing it drops them all. `Shield.fromSpec` / `entity.shield = ...` make this an attach/detach.
- **"Eggs":** L34's story says the shielded rocks were hiding drone eggs. A spawn option such as `contains: { type: 'drone', count: 3 }` could release a wave when the rock breaks.
- **Drone presets** should lean toward `respawn: 0`: eight regenerating drones would be miserable. Worth a `swarm` preset if drones get shields in levels.
- **A directional weak-spot shield** as an elite flavour (a gap or bright seam in the rim that rotates with the owner).
- **A shield link:** two entities share one shield pool, with a tether drawn between them.
- **A ship-shield upgrade** built on the same component.
- **Endless-mode elites** with a shield modifier.
- **Enemy and doppel bullets vs shields:** they currently pass through; only player bullets meet a shield.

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
  - **Boss ability modifiers:** random boss encounters can add an extra ability on top of a boss's campaign kit. The Wrangler ideas held back from L5 are a starting point: a large-rock flail, and a shield that holds while any tether does.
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
- LEVELS.md says "Enemies do not count toward level completion", but they do: the level-complete check in `game.js` waits for every enemy, pending enemy spawn and hostile.
- Split `game.js` (~3k lines): state modules, `particles.js`, a spawn registry, named collision passes. Do this on a branch with the tests as a safety net.
- Remove the now-unused coin-shot effects (`_spawnCoinParticles`, `_spawnPlatinumParticles`, `playCoinDestroy`) once v0.18 pace is settled.
