# FUTURE.md

The backlog: ideas that are not built yet, roughly grouped.
- **When something ships,** move it to [FUTURE-COMPLETE.md](FUTURE-COMPLETE.md) in the same commit, with its version. If only part of it shipped, move that part and leave the rest here. That file's header has the steps.
- **When a brainstorm produces ideas that don't get built straight away,** add them here so they aren't lost.
- Ideas that were rejected or set aside stay here, marked as such, so they aren't proposed again.

---

## Next up

### Spoken lines
Banner text (boss taunts, Dobbs, Vex) is very hard to read during combat (L30 playtest, 2026-12-23), so speak it. The music should duck under a line, and one line at a time should play, with coaching lines beating taunts. Options:
- **Recorded clips:** generate one audio file per line with a text-to-speech tool (or record them) and ship them with the game. Best quality, a distinct voice per character and the same for every player. Costs download size, a licence to check, and regenerating a clip when its line changes.
- **The browser's own speech** (`speechSynthesis`): no files and new lines just work, but the voices differ by computer and sound robotic. Good as a trial to find out which lines need a voice.
- **Procedural babble** (a few blips per character): fits the look and says who is talking, but not what they said, so it doesn't fix the problem alone.
- Whatever is chosen: a VOICE setting, and the text stays for players without sound.

### PAY IT BACKWARD: playtest and retune
What it sends (§40 to §300) and its prices (§75 to §325) are first guesses. So is L21 with two Mulligans at three charges each.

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

Every fifth level is a boss fight, and all ten bosses are built (LEVELS.md, docs/ARCHITECTURE.md; what shipped is in FUTURE-COMPLETE.md). What's left is retuning and extra ideas. The numbers listed under "Playtest and retune" are first guesses.

### Boss framework follow-ups
- **Per-boss death flavours** (listed under each boss below): the shared sequence is chained blasts → explosion → slow-mo → loot. A boss's `onDeath()` hook and its `blast` events are where its own flavour goes (the Queen isn't killed at all: `peaceful`).

### L5 The Wrangler
- **Playtest and retune:** hp 50, tether pull (`accel` 28, `maxSpeed` 65), whip range and throw speed, and the phase cooldowns are first guesses.
- **Decided against for L5** (to keep the first boss's ability count low): a large-rock flail (the whip throws only small rocks), and a shield while tethers hold. Both are candidate modifiers for random boss encounters in Endless Mode.

### L10 The Hollow
- **Phase 2 feels odd and needs more playtesting** before deciding how to fix it. It's the 2 s warning, then the vent, the jammed maw, suction and belching. Play it a few more times first, then decide what to change.
- **Playtest and retune:** hp 40, `distractRadius` 150, the heal per meal, `gagDamage` 3, the charge range and speed, the suction strength, and the phase 2 belch rate and size mix are first guesses. Watch that the belched rocks don't clutter the field: every one has to be cleared to finish the level.
- **Death flavour:** the hull doesn't visibly split yet; it uses the shared blasts and spills its loot as it starts dying. A split into two drifting halves would match the design.
- **Hit feedback:** a hit on its shut hull clinks like a shield. A distinct metal clang, and sparks on the armour, would teach "shut means armoured" faster.

### L15 The Tug
- **Playtest and retune:** hp 35, size 90, the cycle lengths (5 / 1.5 / 2 s, ×0.7 after 66%), the field forces (ship pull 95, push 140, bullet bend 260), the ring radius and throw speed, the cable length (280) and the freed hole's drift, fin hp 4, the runaway ramp, and the trawl floor/budget (3 / 8) are first guesses. Watch that L15's 4 starting rocks give it enough of a ring, and that the free hole doesn't park somewhere unfair.
- **Push and pull, the next steps if they still feel weak:**
  - Stronger numbers: pull ~150, push ~260 (beats thrust, but only for 2 s); bullet bend ~450 so curving shots are obvious.
  - Visuals: brighter (alpha ~0.4), thicker rings; a shockwave ring and small screen shake as PUSH fires; a solid line marking the field's edge; a faint line from the ship to the core while it's being pulled.
- **No guns yet** (decided for the first pass). If it's too easy, try slow "grav mines" that become short-lived mini-wells.
- **Jammed HUD:** L14's interference could make the score and § digits flicker to static while it lives. Only the taunts are jammed so far.
- **Death flavour:** the collapse crushes the ring and the hole into the core, but the hull itself uses the shared blasts. An inward-collapsing hull (rings shrinking to a point) would sell "the field collapsed".

### L20 The Acquisitions Officer
- **Playtest and retune:** hp 50, size 115, the standoff (230 px), the beam (range 320, pull 150, 5 §/s for 3.5 s, cooldown 6 / 3.5 s), the vault (start §30, 14 hp, 2 § per hit), the contractor prices and cap (§10 enemy, §25 bomber, 3 live), the gun cadence and the 35% leak chance are first guesses. Watch whether the drain stings enough to make the beam worth dodging, and whether a player with an empty bank shrugs it off.
- **Debt and collections, check after playtesting.** Watch for:
  - **Abuse:** with no interest on debt there's nothing to farm from it, but stalling still earns coins from rocks, leaks and contractors. If stalling pays, add an **enrage timer** (e.g. after N minutes the yacht stops buying and goes all-out).
  - **Debt after the fight:** if the payback coins expire uncollected, the player reaches the station in debt. Decide whether that's fine, or whether the debt should clear when the yacht dies.
  - **Contractors when broke:** debt doesn't fill the vault, so a broke player still faces only the §30 starting budget's contractors. A small steady vault income (capped, so the vault spill can't be farmed) would fix that.
- **Drain feedback:** in collections, "-§N" rises off the ship and the HUD § turns red once negative. An ordinary drain shows only the § counter dropping and a blip.
- **Contractor flavour:** they're plain enemies and bombers with the shared flare. A gold trim, or a little "§" on their hull, would mark them as bought.
- **Contractors after the kill:** live contractors stay and have to be cleared. They could instead warp out ("contract terminated") when the yacht dies.
- **Death flavour:** the hull uses the shared blasts. The yacht could break in two at the superstructure, with the vault tumbling free and bursting.

### L25 The Inquisitor
- **Playtest and retune:** gargoyle hp (5), rock and purple damage, the hymn's density, the door interval, piece hp, the flyers (how many, how fast they carry, how often they dive) and the bell and rose window's timers are first guesses. Watch whether the rebuild feels like a race: she should win some pieces, and the bell should toll in most fights. The second half is busy; that's kept on purpose until the balance pass, when the ship will likely have more abilities. If it's still too much then, start with two flyers awake at the burst instead of three (`flyer.start`) and hold off the first dive for a few seconds.
- **Swallowed twice:** a full rebuild could swallow the ship again. Decided against for L25 (it loses progress); a candidate for Endless Mode.

### Spare boss abilities
Built or designed, and not used in the campaign. For later bosses, or as Endless Mode modifiers.
- **The Jailer** (`src/entities/bosses/jailer.js`, `JAILER`, tested in `tests/unit/jailer.test.mjs`): a complete, working boss, the first version of the Inquisitor. To play it, uncomment its line in `LEVEL_ZERO` and press Shift+0 on the title screen. Its parts:
  - **The turning shield:** covers ~220° and turns to face the ship, so only a shot in the back hurts (`shield`, `armoured()`, `overlaps()`).
  - **The bank sight:** a dotted line showing where a shot will go, bounce included, green when it would hurt the boss. Raise the walls with `sight: true` (`src/walls.js`).
  - **Lethal ricochets:** the player's own banked shots can kill them. Raise the walls with `strays: true`.
  - **Organs:** parts that open mid-fight; breaking one drops the shield, breaking both brings down a pair of walls, so the field wraps one way only (`dropWalls` with an `axis`).
  - **The sermon fan:** a telegraphed spread of shots. **Rings:** full circles with gaps that turn each time.
  - **Closing doors:** the walls slide in round the arena as the boss arrives.
- **Tractor lines** (built, then replaced by the flying gargoyles; the code is in commit `1aee0e5`, `_pull` in `inquisitor.js`): the boss reels loose pieces in on beams, a few at a time. A hit on its body snaps the lines and stops it pulling for a moment.
- **Collecting the player** (not built): the same beam locks on to the ship and reels it in like one more piece, until the player breaks the lock.
- **Edicts** (not built): the boss proclaims a rhyming rule for a few seconds ("Thou shalt not thrust. In stillness, trust."). Obeying is safe but it stays armoured; breaking it opens the weak spot and brings down judgment.
- **The searchlight** (not built): a sweeping beam that marks you for every gun. Rocks cast shadows, so they're cover you'd rather not destroy.
- **The closing cell** (not built): the walls move in at each phase.

### L30 Admiral Maxim
- **Playtest and retune:** check the beacon spacing and the last stand first, since both changed after the third playtest. In scripted runs a player who uses both the beacons and the orders wins in about 90-140 s, with 2-4 beacons and 2-4 orders turned on him; shooting escorts takes 225-240 s.
- **Garbled orders** (held back as one idea too many): shoot the signal mast mid-order and the fleet carries out the wrong one ("BROAD... SLIDE?").
- **"Chain of Command"** (not built): the flagship can't be hurt while its officers' ships live. Each officer owns one order, so killing one removes that order from the fight.
- **"The Speech" as an attack** (not built): sentences leave the ship as solid lines of vector letters that you dodge or shoot gaps in. Watch the overlap with L50's typed story text.
- **Death flavour:** the hull uses the shared blasts. It could break its back amidships.

### L35 The Queen: The False Exit
- **Playtest and retune:** hp 150, the 7 s dwell, the claw's 2.8 s, the brood cap, bolt hp 16, the children's bite and the gap between orders are first guesses. Watch whether the last act drags, and whether the player sees that the bolts are the target.

**THE NURSERY** (UPGRADE.md):
- **More than one child** was built and cut: even two felt overpowered. It's one, close to the ship, and upgrades only shorten the recharge.
- **Freeing leashed drones** went with it (a top upgrade that let children bite through a hostile drone's leash, so it joined the player for the level). It could come back as something rarer.
- **Coins:** the child could carry pickups back to the ship. Not built; the magnets already do that job.

**Set aside** (same brainstorm; for later bosses or Endless Mode):
- **The Stare:** looking at the boss (nose within a cone) freezes it and opens its weak spots, but fills a whisper meter that tugs the nose toward it; looking away drains the meter and lets it reach for you. Wrapped shots hit it unseen.
- **The Serpent:** a segmented body that eats to grow; cut in the middle, it becomes two.
- **The Bloom:** a growth spreads over the arena; shots trim it, purple rocks crater it, comets carve lanes, and hearts inside must be reached.
- **The Brood Learns:** each generation is immune to what killed the last. Close to the doppels.
- **The Lullaby:** a sleeping boss that noise wakes and food puts back under.
- **The Hand:** fingers close in from the edges; break gaps before the fist shuts.

### L40 Yourself: the Original
- **Playtest and retune:** the fight was tuned by hand in the sandbox up to the heals ("difficult, but not impossible", hp 120). hp 160 a life in L40, the hunt, the three rams and the 11.5 s of quiet are first guesses.
- **Doppels felt deadly** in the first full playtest; left alone, since upgrades still to come may help.
- **Coins during his speech** last 15 s, so players may chase them while he talks. They could wait until he's gone.
- **If the first life needs more:** the printer could clone him slowly during it, or throw a few rocks as he arrives.
- **Drones that carry the plug back** to him, so shooting them delays the reconnect.
- **If the hunt is one idea too many,** cut the captains and keep the cable.
- **Rejected:** shots that push him while he drifts (nothing else in the game moves when shot).
- **Never state it outright:** he may be letting the player win ("Good. Again.").

**Set aside** (same brainstorm):
- **Takes:** each round also plays back the player's own flight from the last one as a ghost whose shots hurt everyone, so you set up your own crossfire.
- **Your Ship, Maxed:** he has every upgrade at the top tier and the player shoots them off one at a time. His magnet steals coins.
- **The Hundred Captains:** old captains launched one by one, each with one habit; he takes over whichever body is left.
- **The Last Duel:** one ship each, one hit each.
- **Clones carry the heal** to him and can be shot down on the way. Rejected: the printer does the healing.

### L45 The Architect: the builder
- **Play it in L45 with real upgrades.** It was tuned in Level 0 with the starting ship. Only the core's hp went up (50 → 100); the locks, couplings, turrets and guards are as they were, so a fast gun, the bubble and the Queen's child make the way in easier.
- **Retune after the second playtest:** guard hp, fire rate and squad sizes, the fire's speed (205 px/s) and the blasts ahead of it are first guesses. Guards chase you out of their room; if that snowballs, have them give up at the door.
- **Trams and presses could kill guards** you lure into them.
- **Blueprints:** he designs things at you. A dashed outline with dimension lines draws itself in the corridor and becomes a real turret, wall or cage unless you shoot its drafting point first.
- **The catapult** (L38 promised to "do something rude to it"): a room that fires doppels at you. A shot into the barrel while it's loading goes off inside.
- **More rooms:** a fabricator line, a gravity shaft, a branching route, rocks swallowed with you.
- **On death:** "It used its dying breath to deliver a lecture" (L46), which Dobbs mutes mid-sentence.
- **Rejected:** lit windows with people in them, as targets or as rescues. Fighting the hull from outside as it slides past.

### L50 The Truth Engine: the final boss
- **Playtest in L50:** the finale, the ending (`src/ending.js`) and the Engine's music have been in L50 since 2026-12-28 and are not yet judged there. The finale should be chaos and fun: the payoff, and the player can't die in it.
- **The heart** could look more like the player's ship each round.
- **Alternatives for showing why it's vulnerable:** it stitches up a hole torn in the screen, or shards of the screen are stuck in it.

**More warps, not built.** Each changes a rule of the game, and every rule it changes applies to the Engine too. Three successes each; each one cracks the screen, the third shatters it. With enough warps, not every one has to be perfect.
- *Down:* the arena gets a "down" and tips like a box. Drop rocks on it.
- *Wrong Size:* tiny, then enormous. Break it from inside, then ram it.
- *Backwards:* old shots fly back to your gun. Stand so they pass through it.
- *Inside Out:* space is solid and the rocks are holes in it. The ship can only be inside a rock, and crosses when two drift into each other. Crack: lure the Engine, which hunts through the same holes, into one as it closes. **Set aside 2026-12-27:** too hard to navigate with a ship that drifts and can't stop.
- *Both of You:* two realities side by side, one ship in each, one set of controls. Crack: get both ships to their tears at once.
- *You're the Bullet:* fired from the ship, steering for a few seconds through a maze of rocks. Crack: hit it.
- *Smaller rule changes* (from the first brainstorm): controls flip, your bullets turn hostile-coloured and hurt you, gravity changes direction, or the HUD lies.
- *Rewind:* it rewinds you a few seconds (as the doppel echo does), "deciding" your past.

- **Other ideas from the same talk:** *The Editor* (a giant mouse pointer that drags selection boxes, deletes, pastes and undoes; lure it into deleting its own health bar). *The Screen Fights Back* (lives, score digits and the health bar attack you). *Wrong Game* (the genre changes every 20 s).

**Left over from the typing brainstorm, 2026-12-27.** The idea itself, "what it types comes true", was prototyped and rejected (FUTURE-COMPLETE.md). These may still be useful:
- **Act 2, Previously (70-40%):** it retells three earlier fights as lies ("THE WRANGLER WON"), with white outline ghosts of the bosses: the Wrangler's tethers, the Tug's gravity, Maxim's volleys. The answer the player already learned beats each one.
- **Act 3, Level 1 (40%):** "AND THEN THE CAPTAIN DIED." A fake GAME OVER, then Level 1 with its original text and one rock. The cursor is still blinking at the end of Dobbs's text: shoot it to tear the page. About 15 s, never touches the save, and Dobbs breaks in early ("Captain? We've done this one.") so nobody quits.
- **Act 5, The Cursor (the last 10%):** everything goes but the ship and the cursor, typing THE CAPTAIN DIED a letter at a time. Each hit is a backspace. Then one last shot.
- **The cat can't be written:** THERE WAS NO CAT fails, and the cat walks across the sentence and ruins it. It already "remembers everything" (REWIND_TEXTS).
- **The name:** the cursor is left over, and it's yours: the player enters a name, arcade-initials style, and ENDGAME_TEXT uses it. If kept between runs, add it to RESET CAMPAIGN.
- **Spawn list:** let the drones, bombers and doppels arrive as things it types.
- **Alternative:** *The Boss Rush* (Act 2 as the whole fight).

---

## Entities

### Defend target ("outpost" / "survivor pod" / "relay"): separate from the beacon
A stationary object with an HP bar that enemies target. Survive N seconds, or clear the wave, while it lives, for a bonus.
It's different from `civilian`, which is an escort that attaches to the ship. A natural payoff for the "the fifth beacon was real" story beat in a later act.
- Could start life as a beacon with `real: true` that releases the pod instead of an ambush.

### Remaining planned spawn types
`mothership`: boss-class, periodically spawns drones. No level uses it any more (the Queen and the Architect's ship took its place), so it's only an idea for ENDLESS or a new level.

### Delayed-arrival follow-ups
- **Per-type entrances.** Everything except rocks and bosses uses the shared cyan flare. Some ideas: drones drop out of a swarm streak; a stealth arrives already cloaked, so only a shimmer shows; a mine is towed in by a tiny tug, which leaves; a comet's tail shows up first from off-screen; a black hole starts as a point that pulls in the starfield; a plasma cloud seeps in from a haze; a cargo pod falls out of a passing freighter's warp; a civilian makes a panicked, wobbly warp-in. Add a kind to `_startArrival` / `_renderArrivals`.
- **More delayed arrivals in levels.** Still unused: a late comet, or a beacon that appears only once the field is half clear. The story could also comment on the rifts again after L3, since they now run through the whole campaign.
- **Arrival triggers other than time,** e.g. `arriveWhen: 'cleared'` (the field is empty, so the player thinks it's over) or `arriveWhen: { remaining: 2 }`.
- **The sender's signature:** rifts could change colour or shape over the campaign as the being behind them gets closer, or aim rocks at the ship in later acts ("Almost like they were aimed").

### Shield follow-ups
- **The mothership projects shields** onto nearby entities, with a visible tether; killing it drops them all. `Shield.fromSpec` / `entity.shield = ...` make this an attach/detach.
- **"Eggs":** L34's story says the shielded rocks were hiding drone eggs. A spawn option such as `contains: { type: 'drone', count: 3 }` could release a wave when the rock breaks.
- **Drone presets** should lean toward `respawn: 0`: eight regenerating drones would be miserable. Worth a `swarm` preset if drones get shields in levels.
- **A directional weak-spot shield** as an elite flavour (a gap or bright seam in the rim that rotates with the owner).
- **A shield link:** two entities share one shield pool, with a tether drawn between them.
- **Endless-mode elites** with a shield modifier.
- **Enemy and doppel bullets vs shields:** they currently pass through; only player bullets meet a shield.

### Doppel follow-ups
- **L39 spin-off:** once doppels have appeared, drones lead their shots (they "learn from the doppels"). This is a small drone change.
- Its bullets could break asteroids too, making the field messier.
- It could steal coins with its own magnet and drop them when killed.
- Draw the backwards-N hull joke, mirrored on the copy.
- Allow `doppel` in beacon waves (`BEACON.waveTypes`; `_spawnHostile` already builds it).

---

## Feel and pace (from the "game feels slow / not modern" review)

- **Juice follow-ups:** playtest and retune the `JUICE` / `ROCK_BREAK` numbers (shake amounts, the 35/50 ms hit-stop, the chain window). Maybe also add shake and hit-stop to hostile kills, which currently only get the explosion.
- **WORMHOLE EARPLUGS follow-ups:** playtest the price (§40, was §60), L14's three added enemies and L36's two stealths, and `WORMHOLE.nearDistance` (260 px). The exit can be hit by accident while mining near it; if that annoys, open it further out.
- **Early-level density:** L4's rocks now arrive one at a time, and there is cargo from L2 on and an enemy ship on L3 and L4. Check whether L1-L4 still feel empty. If so, consider large + a few smalls, or bringing drones in sooner.
- **Weapon heat follow-ups:** playtest the limits, cooling rates and prices (UPGRADE.md), above all with the fastest FIRE DELAY and in the boss fights, which were tuned before the cannon could overheat.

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

### Ship shield follow-ups (THE BUBBLE)
- **Prices and hits** (§60 / §60 / §90 for 1 / 2 / 3) are guesses: play L26–L50 with it, then tune.
- **Earlier, if runs still end in L21–25:** unlock it after L20 instead, salvaged from the Suit's yacht. That needs new text for L21, L26 and L33.

### Station screen follow-ups
- **Dock backdrop that follows the story:** the pane always shows the same blue planet. Change the view behind the station to match where the story is: wreckage after a boss, the Hollow's leftovers, running dark (L26 on), the edge of known space (L32 on), the Truth Engine looming before L50. `drawDockBackdrop` in `src/station-scene.js` is already separate from the station; it needs the level and a per-level (or per-act) table in config.
- **Reactions:** a crew member cheers, or runs to the room, when you buy something.
- **Work in progress:** a welder throws sparks at a `??????` door that's about to unlock.
- **The ending at the dock** (`src/ending.js`) shows the crew and the cat's medal, but they walk about as usual. They could line up to meet the ship, medal and all.

---

## Ship abilities
- **Hyperspace:** instantly warp to another location (classic panic button; maybe a cooldown or a cost).

---

## Controls

### Controller extras
Not built:
- **Rumble** through `vibrationActuator` on hits and boss kills (about 20 lines; best supported in Chrome).
- **Controllers without the browser's `standard` mapping** are ignored. Supporting them needs a remapping screen.
- **PlayStation button names** in the prompts (they say A and B on every controller).

---

## Game modes

### Endless Mode (roguelike)
A second mode alongside the campaign. **ENDLESS MODE** is already on the title screen, greyed out and not selectable (`TITLE_MENU.items` in `config.js`); enable it when this ships.

**Waits until the campaign is finished** (decided 2026-12-27).

**How it unlocks:** by opening the DO NOT OPEN. EVER. door, which is built. `_portalOpened` (`src/portal.js`) already remembers it across runs, so players who have opened it will have the mode when it ships. To do then: enable the title-screen item when `_portalOpened` is set, drop "NOT READY YET" from the door's `intro` and `message` in `upgrades.json`, and make the RESET CAMPAIGN dialog (`SETTINGS.losses.portal`) say whether a reset locks the mode again.

- **Run-based:** one life pool, no saves. Death ends the run, and the score and depth reached go on a high-score table.
- **Procedural sectors:** each sector is generated from the existing spawn types, with difficulty scaling by depth rather than following the 50 story levels.
- **Branching route:** after each sector, pick the next jump from 2–3 choices (e.g. combat, salvage, beacon, elite, station), so the player steers risk against reward.
- **Draft upgrades:** instead of the station's fixed tier shop, offer a pick-one-of-three upgrade after a sector, including build-changing ones (spread shot, piercing, orbiting drones) that stack in odd ways.
- **Elites and bosses:** a boss sector every N sectors (mothership, once built), and elite variants with a modifier such as shielded, fast or splitting.
  - **Boss ability modifiers:** random boss encounters can add an extra ability on top of a boss's campaign kit. The Wrangler ideas held back from L5 are a starting point: a large-rock flail, and a shield that holds while any tether does.
- **Walled sectors:** energized walls (`src/walls.js`, built for L25) as a sector modifier: everything bounces, shots bank. They can be up on one axis only, and could switch on and off mid-sector.
- **Meta progression (optional):** a small persistent currency earned per run that unlocks new starting ships or upgrades for the pool, kept small so skill matters more than grind.
- **Seeds:** show the run's seed so a run can be replayed or shared.

### Nightmare Campaign
The mode is built (v0.80.0; LEVELS.md, *Nightmare Campaign*). Still to do:
- **Playtest and retune:** the extra spawns, the doubled boss health and the Truth's (about five rounds by the numbers) are first guesses. So is starting with no upgrades and the usual prices.
- **Replace L50 with more levels.** In Nightmare the campaign shouldn't end where the normal one does: new levels take L50's place and lead to a different finale, against the Truth that reformed.
- **Bosses:** more than extra hp, which only makes them longer. Give each one a harder number or an extra ability (see *Spare boss abilities*). Put off until the first version has been played (Rob, 2026-12-31).
- **The Truth leaks in:** pieces of it turn up in ordinary levels, more of them each act, building to the new finale. Late on, one of its warps could take over a normal level for a few seconds.
- **Dobbs remembers:** a few Nightmare versions of the story text (`storytextNightmare`, like `storytextAgain`), where the crew half-notice they have done this before.
- **Its own look:** a tint on the title card and a small mark in the HUD.
- **A reward for finishing it:** e.g. a ship colour, or a mark on the title screen.

### Hardcore Campaign
The main campaign with no space station and one life: each level leads straight into the next. The title menu shows the furthest level the player has reached.
- **Furthest level:** kept in localStorage, apart from the save slot. There's no SAVE & QUIT, since that happens at the station.
- **To decide:**
  - **Upgrades:** no station means no shop, so either the whole run is on the starting ship (check the later levels and bosses can be beaten that way) or upgrades come some other way, e.g. dropped by bosses.
  - **Coins, platinum and dilithium:** nothing to spend them on. They could be a score, or not drop at all.
  - **Story:** it's shown at the station. Skip it, or show a line or two as the next level starts.

---

## Meta
- **Carry-over between playthroughs (ideas):** for if the campaign proves too hard to finish. SAVE & QUIT stays a one-use pause, so help should come from here instead. The ship shield (THE BUBBLE) was built first: play the later levels through before deciding whether these are still needed.
  - **Black-box salvage:** your lost ship drifts in the level where the last run ended; cut it open for a share of the § it carried.
  - **Dr. Penn's archive:** beating a boss for the first time permanently opens one station door, or knocks something off its price, in later runs.
  - **Veteran start:** begin at the start of any act already reached, with a fixed kit.
- **High scores:** keep and display them (localStorage), and show the final score on the game-over screen.

---

## Road to Steam (far future)
Listing the game on Steam is possible: many Steam games are web games in a desktop wrapper. This is a planning note for when the campaign is complete and polished, not current work. Check the Steamworks docs for current fees and rules before starting; the details below are from memory (Dec 2026).

### 1. Package it as a desktop app
Steam ships downloadable builds, not URLs, so the Vite build needs a desktop shell.
- **Electron** (the usual choice for web games on Steam): mature, and `steamworks.js` exposes achievements, cloud saves and the overlay. Builds are large (~100 MB+), which rarely matters for a game.
- **Tauri:** much smaller builds, but it uses the OS web view, so audio and rendering can differ between Windows, macOS and Linux.
- No runtime dependencies and procedural audio make this an easy wrap.

### 2. The Steam side (Steamworks)
- A Steamworks partner account: identity, bank and tax details.
- The Steam Direct fee per game (US $100 last checked, refunded after $1,000 gross).
- A store page: capsule art in several required sizes, screenshots, description, ideally a trailer, and the content survey.
- Valve reviews the store page and the build. The page should go public as "Coming Soon" a couple of weeks or more before launch; wishlists gathered then drive launch visibility.

### 3. Polish PC players (and the review) expect
- **Resolution:** the canvas is a fixed 800×600. Add fullscreen with scaling or letterboxing for widescreen.
- **More settings:** music and sound-effect volume, fullscreen toggle, ideally key rebinding. The SETTINGS screen exists (`src/settings.js`), but holds only RESET CAMPAIGN.
- **Steam Deck:** controllers work, which a "Verified" badge needs; check it on a real Deck.
- **Quit to desktop**, and the dev keys (F2 cheats, Shift+0 sandbox) stripped from release builds.
- Optional Steam features: achievements (e.g. one per boss) and cloud saves.

### 4. Legal and policy
- **Stay clear of the "Asteroids" trademark:** game mechanics can't be copyrighted, but the name is Atari's trademark and they have gone after look-alikes. The title, story, ships and bosses are original, which is good. Keep "Asteroids" out of the game's name and marketing.
- **AI disclosure:** the content survey asks about AI-generated content. The rules have focused on content players see (art, text, audio) more than on AI-assisted code, but they've changed over time. Read the current wording and answer accurately.

### 5. A lower-effort first step
itch.io takes a web build directly, with no fee and no review: a cheap way to find players and feedback before committing to Steam.

---

## Housekeeping
- LEVELS.md says "Enemies do not count toward level completion", but they do: the level-complete check in `game.js` waits for every enemy, pending enemy spawn and hostile.
- Split `game.js` further (~3.6k lines): state modules, a spawn registry, named collision passes. Do this on a branch with the tests as a safety net.
- Remove the unused `playCoinDestroy` in `src/audio.js`; nothing calls it any more.
