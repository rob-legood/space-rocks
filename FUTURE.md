# FUTURE.md

The backlog: ideas worth building, roughly grouped. When something ships, delete it from here.
When a brainstorm produces ideas that don't get built straight away, add them here so they aren't lost.

---

## Next up

### Spoken lines
Banner text (boss taunts, Dobbs, Vex) is very hard to read during combat (L30 playtest, 2026-12-23), so speak it. The music should duck under a line, and one line at a time should play, with coaching lines beating taunts. Options:
- **Recorded clips:** generate one audio file per line with a text-to-speech tool (or record them) and ship them with the game. Best quality, a distinct voice per character and the same for every player. Costs download size, a licence to check, and regenerating a clip when its line changes.
- **The browser's own speech** (`speechSynthesis`): no files and new lines just work, but the voices differ by computer and sound robotic. Good as a trial to find out which lines need a voice.
- **Procedural babble** (a few blips per character): fits the look and says who is talking, but not what they said, so it doesn't fix the problem alone.
- Whatever is chosen: a VOICE setting, and the text stays for players without sound.

### Naming cleanup: outside the repo
The in-repo renames are done ("Asteroids" → Space Rocks in v0.31.3, "the Federation" → Space Command in v0.31.4). Still check the Cloudflare Pages project name and the GitHub repo description for "Asteroids" (a prerequisite for *Road to Steam*, below).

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

Every fifth level is a boss fight, named in the level title, and the story builds each one up in the level before and pays it off in the level after. The shared boss framework is built (v0.30: `boss` spawn type, HP bar, phases with taunts, music hook, death sequence, sub-parts; see LEVELS.md and docs/ARCHITECTURE.md). Each boss level has a `boss` entry, but only L5's (the Wrangler, v0.31), L10's (the Hollow, v0.38), L15's (the Tug), L20's (the Acquisitions Officer), L25's (the Inquisitor), L30's (Admiral Maxim), L35's (the Queen) and L40's (the doppel Original) have their own behaviour: the rest use the base `Boss` placeholder behaviour until their class is written and registered in `src/entities/bosses/index.js`. The ideas below come from each boss's story text; the quotes are lines from `levels.js`.

### Boss framework follow-ups
- **A unique music track for every boss**, playing for the whole fight in place of the `enemy` track (L20 literally opens with "Boss music time"). The hook is built: each `BOSS.roster` entry names its track (`bossWrangler` … `bossTruth`; the Wrangler's, the Hollow's, the Tug's, the Officer's and the Inquisitor's are done), and the game plays it as soon as it exists in `TRACKS`. A phase can name a faster or heavier variant (`phases[].music`). Use the `add-music-track` skill, and add each track to SONGS.md. Starting points:
  - **Original:** the player's own theme, played back wrong (echoed, reversed or detuned). The doppel boss uses the generic `enemy` track today (it isn't a framework `Boss`, so it would need a `music` hook of its own).
  - **Architect:** cold, precise arpeggios that build up layer by layer, like construction.
  - **Truth Engine:** a collage of fragments from the earlier boss themes, rewritten and colliding, that resolves for the finale.
- **Per-boss death flavours** (listed under each boss below): the shared sequence is chained blasts → explosion → slow-mo → loot. A boss's `onDeath()` hook and its `blast` events are where its own flavour goes (the Queen isn't killed at all: `peaceful`).
- **The doppel Original** gets the HP bar but not the framework's taunts or death sequence. Moving it onto the framework (or giving it the same hooks) would make L40 match the other fights. Its defeat taunt is already written by L41: "thank you, finally." (it surrenders and drifts at the end, which fits).
- **Arrival taunts** for the bosses other than the Wrangler, the Hollow, the Tug, the Officer, the Inquisitor and Maxim: each roster entry can take `arrival`, `defeat` and phase taunts. They show "Hostile signature inbound." until they're written.
- **L45 and L50 also list a `mothership`** (planned). L35's Queen is that level's mothership, so its entry is gone.

### L5 The Wrangler (shipped in v0.31)
Tethers, the brim crack and shed, the whip, Stampede and Frenzy are built (LEVELS.md). Follow-ups:
- **Playtest and retune:** hp 50, tether pull (`accel` 28, `maxSpeed` 65), whip range and throw speed, and the phase cooldowns are first guesses.
- **Decided against for L5** (to keep the first boss's ability count low): a large-rock flail (the whip throws only small rocks), and a shield while tethers hold. Both are candidate modifiers for random boss encounters in Endless Mode.

### L10 The Hollow (shipped in v0.38)
The rock-eating mining vessel is built: distraction, swallowing whole, the maw weak spot, gag, the purple burst, the charge, the 50% vent with its jammed maw, suction and belching, the meal-loot spill, and both music tracks (LEVELS.md, SONGS.md). Follow-ups:
- **Phase 2 feels odd and needs more playtesting** before deciding how to fix it. It's the 2 s warning, then the vent, the jammed maw, suction and belching. Play it a few more times first, then decide what to change.
- **Playtest and retune:** hp 40, `distractRadius` 150, the heal per meal, `gagDamage` 3, the charge range and speed, the suction strength, and the phase 2 belch rate and size mix are first guesses. Watch that the belched rocks don't clutter the field: every one has to be cleared to finish the level.
- **Death flavour:** the hull doesn't visibly split yet; it uses the shared blasts and spills its loot as it starts dying. A split into two drifting halves would match the design.
- **Hit feedback:** a hit on its shut hull clinks like a shield. A distinct metal clang, and sparks on the armour, would teach "shut means armoured" faster.

### L15 The Tug (shipped)
The gravity structure is built: the breathing PULL/VENT/PUSH field, the orbiting ring it throws, bullet bending, the towed black hole cut loose at 66%, radiator fins, the 33% runaway, trawling for rocks, the collapse that crushes the ring and the hole, and the broken-transmission taunts (LEVELS.md). Follow-ups:
- **Playtest and retune:** hp 35, size 90, the cycle lengths (5 / 1.5 / 2 s, ×0.7 after 66%), the field forces (ship pull 95, push 140, bullet bend 260), the ring radius and throw speed, the cable length (280) and the freed hole's drift, fin hp 4, the runaway ramp, and the trawl floor/budget (3 / 8) are first guesses. Watch that L15's 4 starting rocks give it enough of a ring, and that the free hole doesn't park somewhere unfair.
- **Push and pull, the next steps if they still feel weak:** the flatter falloff, the PUSH kick, colours by mode, dust streaks and the 0.8 s warning are built (2026-12-20). Not yet tried:
  - Stronger numbers: pull ~150, push ~260 (beats thrust, but only for 2 s); bullet bend ~450 so curving shots are obvious.
  - Visuals: brighter (alpha ~0.4), thicker rings; a shockwave ring and small screen shake as PUSH fires; a solid line marking the field's edge; a faint line from the ship to the core while it's being pulled.
- **No guns yet** (decided for the first pass). If it's too easy, try slow "grav mines" that become short-lived mini-wells.
- **Jammed HUD:** L14's interference could make the score and § digits flicker to static while it lives. Only the taunts are jammed so far.
- **Death flavour:** the collapse crushes the ring and the hole into the core, but the hull itself uses the shared blasts. An inward-collapsing hull (rings shrinking to a point) would sell "the field collapsed".

### L20 The Acquisitions Officer (shipped)
The CEO's yacht is built: the takeover beam that drains the bank, the vault and its paid security, the deck guns, coin leaks, the 66% spreads, the 33% liquidation, the payback with interest, and the arrival, lock, vault and defeat taunts ("I have a non-compete with God.") (LEVELS.md). Follow-ups:
- **Playtest and retune:** hp 50, size 115, the standoff (230 px), the beam (range 320, pull 150, 5 §/s for 3.5 s, cooldown 6 / 3.5 s), the vault (start §30, 14 hp, 2 § per hit), the contractor prices and cap (§10 enemy, §25 bomber, 3 live), the gun cadence and the 35% leak chance are first guesses. Watch whether the drain stings enough to make the beam worth dodging, and whether a player with an empty bank shrugs it off.
- **Debt and collections, check after playtesting** (built: a lock on an empty bank books debt, the bank goes negative, collections can't be outflown, debt is paid back exactly at death). Watch for:
  - **Abuse:** with no interest on debt there's nothing to farm from it, but stalling still earns coins from rocks, leaks and contractors. If stalling pays, add an **enrage timer** (e.g. after N minutes the yacht stops buying and goes all-out).
  - **Debt after the fight:** if the payback coins expire uncollected, the player reaches the station in debt. Decide whether that's fine, or whether the debt should clear when the yacht dies.
  - **Contractors when broke:** debt doesn't fill the vault, so a broke player still faces only the §30 starting budget's contractors. A small steady vault income (capped, so the vault spill can't be farmed) would fix that.
- **Drain feedback:** in collections, "-§N" rises off the ship and the HUD § turns red once negative. An ordinary drain shows only the § counter dropping and a blip.
- **Contractor flavour:** they're plain enemies and bombers with the shared flare. A gold trim, or a little "§" on their hull, would mark them as bought.
- **Contractors after the kill:** live contractors stay and have to be cleared. They could instead warp out ("contract terminated") when the yacht dies.
- **Death flavour:** the hull uses the shared blasts. The yacht could break in two at the superstructure, with the vault tumbling free and bursting.

### L25 The Inquisitor (built, second version)
Swallowed by the cathedral, the gargoyles, the swallowed rocks as ammo, the ejection and the rebuild race are built (LEVELS.md). The first version was far too hard and is kept as a spare (below). Follow-ups:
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
- **The Dreadnought** (not built; liked, but saved for something other than L30): a ship too long for the screen. You fly along it and strip it deck by deck: turrets, hangar, bridge. A candidate for L45's Architect, whose vessel is "the size of a city".

### L30 Admiral Maxim (built)
Friendly fire is built: the speech, the three orders, hull breaches, Vex's beacons, the last stand, the mutiny and the escape pod (LEVELS.md). Follow-ups:
- **Playtest and retune:** the first playtest found lining him up too hard, shooting the escorts too safe and PROTECT ME (since cut) confusing. Now the escorts park and track the ship, friendly fire breaches the hull, and the escorts are tougher. The second asked for Vex's codes more often, so they are now beacons through the whole fight, each a short hijack. The third found beacons too strong and the last stand flat: beacons are now spaced out, and Vex's last one brings the fleet back to finish him. In scripted runs a player who uses both wins in about 90-140 s, with 2-4 beacons and 2-4 orders turned on him; shooting escorts takes 225-240 s.
- **Garbled orders** (held back as one idea too many): shoot the signal mast mid-order and the fleet carries out the wrong one ("BROAD... SLIDE?").
- **"Chain of Command"** (not built): the flagship can't be hurt while its officers' ships live. Each officer owns one order, so killing one removes that order from the fight.
- **"The Speech" as an attack** (not built): sentences leave the ship as solid lines of vector letters that you dodge or shoot gaps in. Watch the overlap with L50's typed story text.
- **Death flavour:** the hull uses the shared blasts. It could break its back amidships.

### L35 The Queen: The False Exit (built)
The false exit, the holes, the claw, the brood, the leash and the freed ending are built, and L35, L36 and L38's story text is rewritten (LEVELS.md). L35's title and text no longer give the trap away. Follow-ups:
- **Playtest and retune:** hp 150, the 7 s dwell, the claw's 2.8 s, the brood cap, bolt hp 16, the children's bite and the gap between orders are first guesses. Watch whether the last act drags, and whether the player sees that the bolts are the target.

**THE NURSERY** is built (UPGRADE.md). Follow-ups:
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

### L40 Yourself: the Original (brainstormed 2026-12-24, not built)
Today he is a doppel with `boss: true`: ship-sized, 200 hp, the doppel AI, two waves of printed copies, then a surrender. The plan is to make him a full framework boss (`name: 'original'`), still ship-sized, with the printer as the big thing on screen.

**Rob's direction:** the Original isn't simply killed. The printer is the villain: it has kept him alive for ages and won't let him die. When he's beaten, it puts an invulnerable shield round him and heals him, and prints weak clones of him while the heal runs. That happens twice. Then, tired of being cloned, he flies at the printer, still in the shield, and smashes its emitter, which destroys it and cripples him. He says he doesn't want this any more, lowers his shield and waits for the end.

**Agreed on top of that (2026-12-24):**
- **The Mirror (Life 1):** he sits at the player's position reflected through the printer and does what they do. Fly him into rocks to knock him out of it: the damage window. **Why it works:** the player isn't controlling him, the printer is. He has been wired in for a century and can't really fly any more, so the printer reads its newest copy (the player) and pipes their flying down the cable. It copies the moves but doesn't look where he's going. It's the doppel echo with no delay.
- **He may be letting the player do it:** he smiles as he flies out, and says "Good. Again." at the first rock. Never stated outright.
- **The ending:** the clones go dark, the music and HP bar stop, and no prompt is shown. For the first time the player moves and he doesn't. His shield stays up until he has finished talking, and firing then needs a fresh key press. One shot ends it; if the player holds fire, his ship gives out by itself after about 12 s. Either way: "Thank you, finally." (fixed by L41). All the loot comes from the printer.

**Prototype built:** the whole fight (the Mirror, both heals, the hunt, the turn and the ending), in the dev sandbox (Shift+0): `src/entities/bosses/original.js`, `ORIGINAL` in config. `original-finale.js` has the turn and the ending. Left to do: playtest the last act, move it into L40 (hp for late upgrades, LEVELS.md, and take out the doppel's `boss: true`), and the music (the player's own theme played wrong, right at the end). From the first playtest: the Mirror feels ok but wasn't dangerous enough (the printer now shoots), and the 3 s tumble felt too long to do nothing in. From the second: it dragged, so a smash now does far more damage and takes his tether off for 10 s while the printer launches 3 drones and 3 rocks, and each heal makes just 2 copies, visibly scanned off him. Idea not built: drones flying the plug back to him, so shooting them delays the reconnect. Rejected: shots that push him while he drifts (nothing else in the game moves when shot). If Life 1 still needs more, the printer could clone him slowly during it. When it ships it replaces the doppel's `boss: true` mode, and L40 needs a Dobbs line for the mirror.

**Proposed (not discussed further):**
- **The heal is the scan:** the printer can only copy him while it holds him still to heal him, so every time the player beats him, the printer gets what it wants.
- **Only he can break it:** the player's shots clink off the printer's shield from the start. His gets through because it's the printer's own.
- **Life 2 (built, not playtested):** the printer cuts the link and flies him with captains it has kept, in turn, using the player's thrust and fire rate: the player's own style, Chen (rams; can be led into a rock) and Lopez (circles, firing from both sides). Shooting the cable through drops the signal, he tumbles, and the next captain is loaded. If it's one idea too many, cut the captains and keep the cable.
- **The turn (built, not playtested):** he tears out the cable and rams the printer three times, still shielded. The HP bar is the printer's. Drones sent at him knock him back (at most twice a ram, so the player can't fail it, only make it longer) while its gun and copies go for the player.
- **Lines:** "Again." / "No. Not again." / "Cover me, Captain." The printer is flat and polite: "Captain integrity restored." / "Please remain still."
- **Keep clear of:** L35 (the Queen is rescued; he frees himself), L50's rewind and its "last few of you", and L45's catapult.

**Set aside** (same brainstorm):
- **Takes:** each round also plays back the player's own flight from the last one as a ghost whose shots hurt everyone, so you set up your own crossfire.
- **Your Ship, Maxed:** he has every upgrade at the top tier and the player shoots them off one at a time. His magnet steals coins.
- **The Hundred Captains:** old captains launched one by one, each with one habit; he takes over whichever body is left.
- **The Last Duel:** one ship each, one hit each.
- **Clones carry the heal** to him and can be shot down on the way. Rejected: the printer does the healing.

### L45 The Architect: the builder
"It's the one who built the warp tunnels … a vessel the size of a city. It has windows. The windows have people in them." "It designed the captain catapult." The level has a `mothership` plus a placeholder boss `enemy`.
- **The Dreadnought** (decided 2026-12-23): a ship too long for the screen that you fly along and strip deck by deck (see *Spare boss abilities*). The warp tunnel pairs once planned here went to L35's Queen.
- **It builds the arena mid-fight:** it builds turrets and walls, and its fabricator rebuilds destroyed parts until you kill the fabricator.
- **The catapult:** it fires doppels at you (the level has one). This ties in the "printing captains" plot.
- **Lit windows** are the weak points. They go dark as it takes damage.
- **On death:** "It used its dying breath to deliver a lecture" (L46). A long banner you can skip by finishing it off.

### L50 The Truth Engine: the final boss
- **The Queen returns** (decided 2026-12-23): freed at L35, she comes back to help. How is open. Ideas: she arrives at the lowest point, when the Engine has taken something away (controls, guns); a hole opens and a claw drags part of the Engine off it; her holes give the player shots at its back; the Engine tries the leash voice on her and it no longer works. It should pay off for players who never bought THE NURSERY too.
"The thing that wrote your story for a hundred years. It's the thing that decided who you were." Defended by everything that's left, "including the last few of you."
- **Chapters:** each phase it rewrites a rule of the game, announced as story text being typed over Ensign Dobbs's voice. Examples: controls flip, your bullets turn hostile-coloured and hurt you, gravity changes direction, or the HUD lies.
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
`mothership`. `npm run check:levels` lists the levels that are waiting on it. L35's Queen took its place there; decide what it is at L45 and L50 (see Bosses above).

### Delayed-arrival follow-ups (the rift and the shared warp flare shipped)
- **Per-type entrances.** Everything except rocks and bosses uses the shared cyan flare. Some ideas: drones drop out of a swarm streak; a stealth arrives already cloaked, so only a shimmer shows; a mine is towed in by a tiny tug, which leaves; a comet's tail shows up first from off-screen; a black hole starts as a point that pulls in the starfield; a plasma cloud seeps in from a haze; a cargo pod falls out of a passing freighter's warp; a civilian makes a panicked, wobbly warp-in. Add a kind to `_startArrival` / `_renderArrivals`.
- **More delayed arrivals in levels.** Rift rocks are now spread through about half the non-boss levels (LEVELS.md). Still unused: a late comet, or a beacon that appears only once the field is half clear. The story could also comment on the rifts again after L3, since they now run through the whole campaign.
- **Arrival triggers other than time,** e.g. `arriveWhen: 'cleared'` (the field is empty, so the player thinks it's over) or `arriveWhen: { remaining: 2 }`.
- **The sender's signature:** rifts could change colour or shape over the campaign as the being behind them gets closer, or aim rocks at the ship in later acts ("Almost like they were aimed").

### Shield follow-ups (shields on any asteroid or hostile shipped in v0.28)
- **The mothership projects shields** onto nearby entities, with a visible tether; killing it drops them all. `Shield.fromSpec` / `entity.shield = ...` make this an attach/detach.
- **"Eggs":** L34's story says the shielded rocks were hiding drone eggs. A spawn option such as `contains: { type: 'drone', count: 3 }` could release a wave when the rock breaks.
- **Drone presets** should lean toward `respawn: 0`: eight regenerating drones would be miserable. Worth a `swarm` preset if drones get shields in levels.
- **A directional weak-spot shield** as an elite flavour (a gap or bright seam in the rim that rotates with the owner).
- **A shield link:** two entities share one shield pool, with a tether drawn between them.
- **A ship-shield upgrade** built on the same component: see *Ship shield* under Upgrades.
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
Hold-to-fire, faster thrust and the coin magnet shipped in v0.18. The juice pass (rock-break shake, hit-stop, fire pitch jitter, coin-chain chime, fuller rock bangs, rock dust and shatter) shipped in v0.41. The rest:
- **Juice follow-ups:** playtest and retune the `JUICE` / `ROCK_BREAK` numbers (shake amounts, the 35/50 ms hit-stop, the chain window). Maybe also add shake and hit-stop to hostile kills, which currently only get the explosion.
- **Dead-time fix:** spawn the exit wormhole near the ship. (Collecting leftover coins at level end is the WORMHOLE MAGNET upgrade, v0.37.)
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

### Ship shield (a station door; not designed yet)
Absorbs a hit or two, then recharges. Reuse the shield component (`src/entities/shield.js`). The first choice for making the campaign easier to finish, ahead of the carry-over ideas (see Meta). Settle before building:
- **Recharging:** during the level, or only at the station? Probably the biggest balance decision.
- **What it blocks:** rocks, bullets, ramming, shockwaves, black holes, plasma clouds.
- **After a hit:** how long the ship is safe, and whether it bounces off what it hit.
- **The door:** when it unlocks, the price, what the tiers improve (hits, recharge time), and the story text that introduces it.
- **Look and sound:** the shield up, hit, down and back; and whether the HUD shows it.
- **Save:** any per-run state it adds has to go in SAVE & QUIT (see `docs/ARCHITECTURE.md`).

### Station screen follow-ups (the makeover itself shipped)
- **Dock backdrop that follows the story:** the pane always shows the same blue planet. Change the view behind the station to match where the story is: wreckage after a boss, the Hollow's leftovers, running dark (L26 on), the edge of known space (L32 on), the Truth Engine looming before L50. `drawDockBackdrop` in `src/station-scene.js` is already separate from the station; it needs the level and a per-level (or per-act) table in config.
- **Reactions:** a crew member cheers, or runs to the room, when you buy something.
- **Work in progress:** a welder throws sparks at a `??????` door that's about to unlock.
- **The cat's medal** (`DECKS.medalLevel`) only shows from level 51, since nothing shows `ENDGAME_TEXT` or an ending scene yet. An ending at the dock could have the whole crew and the cat lined up.

---

## Ship abilities
- **Hyperspace:** instantly warp to another location (classic panic button; maybe a cooldown or a cost).

---

## Controls

### Controller support (Gamepad API)
Estimated at half a day for the basics. All input already goes through `src/input.js` (the `left` / `right` / `thrust` / `fire` flags and the `consume*()` one-shots), so a controller only has to set the same flags, and no game logic changes.
- **Polling:** browsers send no gamepad button events, so add an `input.poll()` that `navigator.getGamepads()` reads once per frame, at the top of the game loop.
- **Edge detection:** a one-shot press is "down now, up last frame". Keep last frame's button state to set `_firePressed`, `_upPressed` and the rest.
- **Mapping** (standard layout): left stick or D-pad turns the ship and moves through menus; A or the right trigger fires and selects; up on the stick or a button/trigger thrusts; Start pauses; B goes back or cancels.
- **Stick as menu navigation:** a held stick must count as one press, so it needs a threshold with hysteresis (a gap before it re-arms) to stop flicker at the edge.
- **Config:** a new `GAMEPAD` block in `config.js` for the deadzone, button indices and stick thresholds.
- **Prompts:** about 8 strings say "SPACE/ENTER" or "ESC" (`config.js`, `game.js`, `intro.js`). Optionally switch them to "A" / "B" while a controller was the last device used.
- **Browser quirk:** a controller isn't reported until a button has been pressed (a privacy rule). Pressing A at the title screen covers this.
- **Testing:** Playwright can't plug in a controller, but a unit test can stub `navigator.getGamepads()` to check the mapping and the edge detection. Try a real controller by hand as well.
- **Later options:**
  - Analog turning, where the turn rate follows how far the stick is tilted (a small change to `ship.js`).
  - Rumble through `vibrationActuator` on hits and boss kills (about 20 lines; best supported in Chrome).
  - A twin-stick "face where you point" mode, which is a design change and needs its own decision.
- Needed for a Steam Deck "Verified" badge (see *Road to Steam*).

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
- **Walled sectors:** energized walls (`src/walls.js`, built for L25) as a sector modifier: everything bounces, shots bank. They can be up on one axis only, and could switch on and off mid-sector.
- **Meta progression (optional):** a small persistent currency earned per run that unlocks new starting ships or upgrades for the pool, kept small so skill matters more than grind.
- **Seeds:** show the run's seed so a run can be replayed or shared.

### Extreme Campaign
The same 50-level campaign and story, but harder: more enemies, harder boss fights and more expensive upgrades.
- **Enemies and prices:** could be multipliers in one config block (spawn counts, upgrade costs), applied as a level or a price is read, so `levels.js` and `upgrades.json` aren't duplicated.
- **Bosses:** more than extra hp, which only makes them longer. Give each boss a few harder numbers or an extra ability (see *Spare boss abilities*).
- **To decide:** whether it's open from the start or unlocked by finishing the campaign, and whether it gets its own SAVE & QUIT slot (there is one slot now, and a save doesn't record a mode).

### Hardcore Campaign
The main campaign with no space station and one life: each level leads straight into the next. The title menu shows the furthest level the player has reached.
- **Furthest level:** kept in localStorage, apart from the save slot. There's no SAVE & QUIT, since that happens at the station.
- **To decide:**
  - **Upgrades:** no station means no shop, so either the whole run is on the starting ship (check the later levels and bosses can be beaten that way) or upgrades come some other way, e.g. dropped by bosses.
  - **Coins, platinum and dilithium:** nothing to spend them on. They could be a score, or not drop at all.
  - **Story:** it's shown at the station. Skip it, or show a line or two as the next level starts.

---

## Meta
- **Carry-over between playthroughs (ideas):** for if the campaign proves too hard to finish. SAVE & QUIT stays a one-use pause, so help should come from here instead. Build the ship shield first (see Upgrades), then play the later levels through before deciding whether these are still needed.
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
- **Settings menu:** music and sound-effect volume, fullscreen toggle, ideally key rebinding.
- **Controller support:** close to expected, and needed for a Steam Deck "Verified" badge. The plan is under *Controls*, above.
- **Quit to desktop**, and the dev keys (F2 cheats, Shift+0 sandbox, `?level=N`) stripped from release builds.
- Optional Steam features: achievements (e.g. one per boss) and cloud saves.

### 4. Legal and policy
- **Stay clear of the "Asteroids" trademark:** game mechanics can't be copyrighted, but the name is Atari's trademark and they have gone after look-alikes. The title, story, ships and bosses are original, which is good. Keep "Asteroids" out of the game's name and marketing (the repo is clean of it as of v0.31.3; the Cloudflare Pages project name and GitHub repo description still need checking).
- **AI disclosure:** the content survey asks about AI-generated content. The rules have focused on content players see (art, text, audio) more than on AI-assisted code, but they've changed over time. Read the current wording and answer accurately.

### 5. A lower-effort first step
itch.io takes a web build directly, with no fee and no review: a cheap way to find players and feedback before committing to Steam.

---

## Housekeeping
- LEVELS.md says "Enemies do not count toward level completion", but they do: the level-complete check in `game.js` waits for every enemy, pending enemy spawn and hostile.
- Split `game.js` (~3k lines): state modules, `particles.js`, a spawn registry, named collision passes. Do this on a branch with the tests as a safety net.
- Remove the now-unused coin-shot effects (`_spawnCoinParticles`, `_spawnPlatinumParticles`, `playCoinDestroy`) once v0.18 pace is settled.
