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

### PAY IT BACKWARD: playtest and retune
What it sends (§40 to §300) and its prices (§75 to §325) are first guesses. So is L21 with two Mulligans at three charges each.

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

Every fifth level is a boss fight, named in the level title, and the story builds each one up in the level before and pays it off in the level after. The shared boss framework is built (v0.30: `boss` spawn type, HP bar, phases with taunts, music hook, death sequence, sub-parts; see LEVELS.md and docs/ARCHITECTURE.md). Each boss level has a `boss` entry, but only L5's (the Wrangler, v0.31), L10's (the Hollow, v0.38), L15's (the Tug), L20's (the Acquisitions Officer), L25's (the Inquisitor), L30's (Admiral Maxim), L35's (the Queen) and L40's (the Original) have their own behaviour: the rest use the base `Boss` placeholder behaviour until their class is written and registered in `src/entities/bosses/index.js`. The ideas below come from each boss's story text; the quotes are lines from `levels.js`.

### Boss framework follow-ups
- **A unique music track for every boss**, playing for the whole fight in place of the `enemy` track (L20 literally opens with "Boss music time"). The hook is built: each `BOSS.roster` entry names its track (`bossWrangler` … `bossTruth`; the Wrangler's, the Hollow's, the Tug's, the Officer's and the Inquisitor's are done), and the game plays it as soon as it exists in `TRACKS`. A phase can name a faster or heavier variant (`phases[].music`). Use the `add-music-track` skill, and add each track to SONGS.md. Starting points:
  - **Truth Engine:** a collage of fragments from the earlier boss themes, rewritten and colliding, that resolves for the finale.
- **Per-boss death flavours** (listed under each boss below): the shared sequence is chained blasts → explosion → slow-mo → loot. A boss's `onDeath()` hook and its `blast` events are where its own flavour goes (the Queen isn't killed at all: `peaceful`).
- **Arrival taunts** for the bosses other than the Wrangler, the Hollow, the Tug, the Officer, the Inquisitor and Maxim: each roster entry can take `arrival`, `defeat` and phase taunts. They show "Hostile signature inbound." until they're written.
- **L50 also lists a `mothership`** (planned). At L35 the Queen is it, and at L45 the Architect's ship is.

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

### L40 Yourself: the Original (built)
The Mirror, the two heals, the hunt, the turn and the ending are built (LEVELS.md). Follow-ups:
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

### L45 The Architect: the builder (built)
"The Architect built them. Command just inherited the keys." "It designed the captain catapult." He is in L45 (LEVELS.md).
- **Decided 2026-12-26: fought from the inside.** The ship is too big to kill. The player flies in through the bow, fights through it to a weak point deep inside, and destroying that blows up the rest. The route: hangar and two locks → tram tunnel → press shaft → laser spine → barracks (two waves of guards) → reactor (four couplings, then the core) → a race against the fire down a new way out.
- **After the first playtest (2026-12-26):** too easy, too roomy, too small, and it gave its size away. Now the crew fly guard ships that shoot back, walls kill (a shield takes it and bounces), solid structure hides the stars from every room, the arrival shows only the bow, and the pull-out at the end first shows only a stretch of the ship.
- **After the second playtest:** much tougher, and liked. The first version's big reveal is back, at the end only: the camera goes on out from that stretch until the whole ship is in view, then it blows.
- **Play it in L45 with real upgrades.** It was tuned in Level 0 with the starting ship. Only the core's hp went up (50 → 100); the locks, couplings, turrets and guards are as they were, so a fast gun, the bubble and the Queen's child make the way in easier.
- **Retune after the second playtest:** guard hp, fire rate and squad sizes, the fire's speed (205 px/s) and the blasts ahead of it are first guesses. Guards chase you out of their room; if that snowballs, have them give up at the door.
- **Trams and presses could kill guards** you lure into them.
- **Blueprints:** he designs things at you. A dashed outline with dimension lines draws itself in the corridor and becomes a real turret, wall or cage unless you shoot its drafting point first.
- **The catapult** (L38 promised to "do something rude to it"): a room that fires doppels at you. A shot into the barrel while it's loading goes off inside.
- **More rooms:** a fabricator line, a gravity shaft, a branching route, rocks swallowed with you.
- **On death:** "It used its dying breath to deliver a lecture" (L46), which Dobbs mutes mid-sentence.
- **Rejected:** lit windows with people in them, as targets or as rescues. Fighting the hull from outside as it slides past.

### L50 The Truth Engine: the final boss
- **The Queen returns** (decided 2026-12-23): freed at L35, she comes back to help. How is open. Ideas: she arrives at the lowest point, when the Engine has taken something away (controls, guns); a hole opens and a claw drags part of the Engine off it; her holes give the player shots at its back; the Engine tries the leash voice on her and it no longer works. It should pay off for players who never bought THE NURSERY too.
"The thing that wrote your story for a hundred years. It's the thing that decided who you were." Defended by everything that's left, "including the last few of you."
- **Chapters:** each phase it rewrites a rule of the game, announced as story text being typed over Ensign Dobbs's voice. Examples: controls flip, your bullets turn hostile-coloured and hurt you, gravity changes direction, or the HUD lies.
- **A recap:** it replays a signature attack from each earlier boss in turn (tethers, the gravity well, the audit beam, the speech shield, eggs …), a story-driven boss rush.
- **Rewind:** it rewinds you a few seconds (as the doppel echo does), "deciding" your past.
- **Finale:** its last weak point is its text cursor, typing your story. Shooting the cursor ends it, and the ENDGAME text takes over.

**Leading idea, 2026-12-27: it bends reality (Rob's structure).** The typing prototype below was played and rejected: shooting words was underwhelming, two at once was boring, and a stationary target does nothing.
- **The loop:** a warp changes a rule of the game. Meet its condition and reality breaks, which opens a free-for-all on the Engine (lots of health). Every earlier free-for-all replays alongside, so past selves pile up: 1 ship, then 2, 3, 4. Then reality rips, it's back to full, and the next warp starts.
- **Law:** every rule it changes applies to it too.
- **Warps and conditions** (three successes each; each one cracks the screen, the third shatters it):
  - *You're the Rock:* you steer an asteroid and its pieces, and it flies your ship and shoots you. Crush the ship.
  - *Time Is Yours:* time only moves when you do. Cross a storm of hanging shots to reach its anchors.
  - *Down:* the arena gets a "down" and tips like a box. Drop rocks on it.
  - *Wrong Size:* tiny, then enormous. Break it from inside, then ram it.
  - *Backwards:* old shots fly back to your gun. Stand so they pass through it.
- **Free-for-all, to solve:** the Engine must fly the same path each time or the replays miss (it must still move). Dying in one means that past self dies there too. Mark the lowest point of its health bar each round, so a refill still shows progress. Fix the number of rounds, and size its health from the first one, so weak shooting or few upgrades can't stall the fight.
- **Ending:** false victory. It reforms and erases the past selves, since it made those realities. The Queen tears the holes open, and every captain lost in a century of printing comes through: those really happened, so it can't unwrite them. The Original first, returning his L40 line ("Cover me, Captain"). The player stays in control and fires the last shot.
- **The finale, built 2026-12-28, not yet judged** (`truth-finale.js`; Level 0 starts there). Chaos and fun: the payoff, and the player can't die in it.
  1. Alone. The Engine says it has been toying with you: it has done this for eons, all you kill it can reform, and after you another will come and the cycle will go on.
  2. It reforms the bosses you killed one at a time (Wrangler, Hollow, Tug, Officer, Inquisitor, Maxim), each to its own theme and with a line from the Engine. Each attacks while the next forms. The Architect comes late in the battle.
  3. The Queen is last, but you never killed her, so she isn't its copy. Told to attack, she only watches; then she looks at the Engine, and tears its shell open. It gives her orders in your voice; she ignores them.
  4. The Original comes out first ("Covering you, Captain."), then Chen, Lopez and more and more captains, with Dobbs reading names until he can't keep up. They take the bosses apart, and you can help. The Engine can't erase them: they really happened.
  5. The last boss falls, the shell comes off, and every ship turns on the heart.
  6. Everyone stops. It bargains, faster and faster. The last shot is the player's, and cuts it off mid-word.
  7. One small thing is left in the wreck. Fly over it: it's a recording, and it plays the game's first line (`INTRO_TEXT`) in the player's own voice.
  - **Decided:** ships lost in the player's own campaign aren't counted. The heart is the Engine's own; the player rescues themself rather than shooting themself.
  - **Still to do for L50:** show `ENDGAME_TEXT` after it (Dr. Penn and the name; it isn't shown anywhere yet), give the Engine its own music, and move the fight into L50.
- **Look:** a turning 3D wireframe that folds through itself, in a game where all else is flat.
- **Prototype built** (Level 0, `truthDraft`, `src/entities/bosses/truth.js`): You're the Rock, then the free-for-all with stacking selves, Time Is Yours, and You're the Black Hole, one a round, then the false victory and You're the Boss. Then the finale above. Losing the last piece of rock costs a life.
- **Verdict, 2026-12-27:** "serious legs". The rock warp is fun; more warps wanted.
- **More warps, not built:**
  - *Inside Out:* space is solid and the rocks are holes in it. The ship can only be inside a rock, and crosses when two drift into each other. Crack: lure the Engine, which hunts through the same holes, into one as it closes. **Set aside 2026-12-27:** too hard to navigate with a ship that drifts and can't stop.
  - *Both of You:* two realities side by side, one ship in each, one set of controls. Crack: get both ships to their tears at once.
  - *You're the Bullet:* fired from the ship, steering for a few seconds through a maze of rocks. Crack: hit it.
  - *You're the Boss* is built (2026-12-28). The past selves keep the player's routes and firing moments but aim at the player, since exact replays would miss. In simulated runs it takes about half a minute and may cost a life. Verdict: working well.
- **You're the Black Hole, built 2026-12-28:** in simulated runs, lining rocks up takes about 13 s, circling and hoping about 57 s, and holding the pull down loses about three lives. Verdict: works; it takes a soft touch, and pulling too hard gets you into real trouble (keep that).
- **Verdict on Time Is Yours, 2026-12-27:** unique, and it works. With enough warps, not every one has to be perfect.
- **Showing why it's vulnerable in the free-for-all (built, except the heart turning into the player's ship and the alternatives):** the Engine *is* the reality, so breaking one breaks it.
  - *The open shell:* its outer cube bursts with the screen, and a heart shows inside. The pieces drift back and lock on one by one, so they are also the clock: the last one shuts it. More of it is missing each round.
  - *The heart* is the first recording of the Captain (L50's story), drawn as a voice's waveform that jumps when hit. It can look more like the player's ship each round.
  - *It catches its own rule:* after the rock warp, hits knock rubble off it; after the time warp, it stutters and leaves after-images (looks only: its path has to stay the same for the replays).
  - *Alternatives:* it stitches up a hole torn in the screen, or shards of the screen are stuck in it.
- **Possible order:** Rock, Time Is Yours, a third to pick (Black Hole?), false victory, You're the Boss, the captains.
- **Other ideas from the same talk:** *The Editor* (a giant mouse pointer that drags selection boxes, deletes, pastes and undoes; lure it into deleting its own health bar). *The Screen Fights Back* (lives, score digits and the health bar attack you). *Wrong Game* (the genre changes every 20 s).

**Earlier brainstorm, 2026-12-27: what it types comes true (prototype played and rejected; the Queen, cat and name ideas may still be useful):**
- The typing prototype's code is gone (it was never committed).
- **Core idea, "what it types comes true":** the Engine types short sentences across the arena in big solid letters. At the full stop, the sentence happens. One word is red: shoot it out before the full stop and the sentence changes.
  - THE ENGINE CAN**NOT** BE HURT (this opens its damage window) · THE CAPTAIN HAS **NO** GUNS · THE CAPTAIN COULD **NOT** TURN LEFT · ROCKS FELL ON THE **CAPTAIN** (Dobbs types ENGINE into the gap) · THE CAPTAIN WAS **REPLACED** (otherwise doppels).
  - Banner text is hard to read in combat (L30 playtest), so: five or six words at most, always the same place, and "shoot the red word" must work without reading the rest. A late twist could be a red word that's better left alone.
- **Look:** a spinning type wheel in the middle of the arena, letters round the rim as armour, a blinking cursor as its eye.
- **Act 1, The Edit (100-70%):** the sentences, one at a time, then two.
- **Act 2, Previously (70-40%):** it retells three earlier fights as lies ("THE WRANGLER WON"), with white outline ghosts of the bosses: the Wrangler's tethers, the Tug's gravity, Maxim's volleys. The answer the player already learned beats each one.
- **Act 3, Level 1 (40%):** "AND THEN THE CAPTAIN DIED." A fake GAME OVER, then Level 1 with its original text and one rock. The cursor is still blinking at the end of Dobbs's text: shoot it to tear the page. About 15 s, never touches the save, and Dobbs breaks in early ("Captain? We've done this one.") so nobody quits.
- **Act 4, Everyone (40-10%):** the Queen's holes open in the torn page. The Engine orders her in the Captain's voice and she ignores it. Her claw stops the wheel, and her tunnels give shots at its back.
- **Act 5, The Cursor (the last 10%):** everything goes but the ship and the cursor, typing THE CAPTAIN DIED a letter at a time. Each hit is a backspace. Then one last shot.
- **The cat can't be written:** THERE WAS NO CAT fails, and the cat walks across the sentence and ruins it. It already "remembers everything" (REWIND_TEXTS).
- **The name:** the cursor is left over, and it's yours: the player enters a name, arcade-initials style, and ENDGAME_TEXT uses it. If kept between runs, add it to RESET CAMPAIGN.
- **Spawn list:** drop the `mothership`, and let the drones, bombers and doppels arrive as things it types.
- **Alternatives:** *The Boss Rush* (Act 2 as the whole fight) and *The Rewind* (it rewinds the arena on a loop, and your past selves fight beside you).
- **Build order:** one sentence with a red word in `LEVEL_ZERO` first. If that isn't fun, the rest doesn't matter.

---

## Entities

### Defend target ("outpost" / "survivor pod" / "relay"): separate from the beacon
A stationary object with an HP bar that enemies target. Survive N seconds, or clear the wave, while it lives, for a bonus.
It's different from `civilian`, which is an escort that attaches to the ship. A natural payoff for the "the fifth beacon was real" story beat in a later act.
- Could start life as a beacon with `real: true` that releases the pod instead of an ambush.

### Remaining planned spawn types
`mothership`. `npm run check:levels` lists the levels that are waiting on it. Only L50 still does; decide what it is there (see Bosses above).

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

### Ship shield follow-ups (THE BUBBLE shipped in v0.64)
- **Prices and hits** (§60 / §60 / §90 for 1 / 2 / 3) are guesses: play L26–L50 with it, then tune.
- **Earlier, if runs still end in L21–25:** unlock it after L20 instead, salvaged from the Suit's yacht. That needs new text for L21, L26 and L33.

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

**Waits until the campaign is finished** (decided 2026-12-27).

**How it unlocks:** by opening the DO NOT OPEN. EVER. door (§200, on the station from after L21). The door is built, and `_portalOpened` (`src/portal.js`) already remembers it across runs, so players who have opened it will have the mode when it ships. To do then: enable the title-screen item when `_portalOpened` is set, drop "NOT READY YET" from the door's `intro` and `message` in `upgrades.json`, and make the RESET CAMPAIGN dialog (`SETTINGS.losses.portal`) say whether a reset locks the mode again.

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
