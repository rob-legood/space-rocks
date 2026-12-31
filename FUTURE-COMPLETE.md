# FUTURE-COMPLETE.md

What has shipped from the backlog in [FUTURE.md](FUTURE.md): a record of what was built and what was decided along the way. For how things work now, read LEVELS.md, UPGRADE.md, SONGS.md and docs/ARCHITECTURE.md; notes here aren't updated when the game changes.

**When a backlog item ships, in the same commit:**
1. Check it in the code. Something planned, or only prototyped, isn't done.
2. Cut it from FUTURE.md and paste it here, under the same section heading, with its version (`vX.Y.Z`). Keep decisions, playtest verdicts and rejected versions; they explain why it is the way it is.
3. If only part of it shipped, move that part and leave the rest in FUTURE.md, reworded so it reads as work still to do.
4. Add any follow-ups, such as numbers to playtest, to FUTURE.md.

This file was started on 2026-12-31, from an audit of FUTURE.md against the code at v0.79.1. Items that shipped earlier and had already been deleted from the backlog aren't here: see `git log -p -- FUTURE.md`.

---

## Next up

### Naming cleanup
"Asteroids" → Space Rocks (v0.31.3) and "the Federation" → Space Command (v0.31.4). Outside the repo, checked 2026-12-31: the Cloudflare Pages project is `spacerocks` and the GitHub repo is `space-rocks` with an empty description, so neither mentions "Asteroids".

### Beacon (v0.21)
The distress-call ambush, with a draining jackpot.

---

## Bosses

### Boss framework (v0.30)
The `boss` spawn type, HP bar, phases with taunts, music hook, death sequence and sub-parts. All ten campaign bosses now have their own class in `src/entities/bosses/index.js`; none uses the base `Boss` placeholder behaviour.
- **Arrival taunts:** every campaign boss has its own. The Queen arrives in disguise, so she has a reveal line instead.

### L5 The Wrangler (v0.31)
Tethers, the brim crack and shed, the whip, Stampede and Frenzy are built (LEVELS.md).

### L10 The Hollow (v0.38)
The rock-eating mining vessel is built: distraction, swallowing whole, the maw weak spot, gag, the purple burst, the charge, the 50% vent with its jammed maw, suction and belching, the meal-loot spill, and both music tracks (LEVELS.md, SONGS.md).

### L15 The Tug (v0.40)
The gravity structure is built: the breathing PULL/VENT/PUSH field, the orbiting ring it throws, bullet bending, the towed black hole cut loose at 66%, radiator fins, the 33% runaway, trawling for rocks, the collapse that crushes the ring and the hole, and the broken-transmission taunts (LEVELS.md).
- **Stronger push and pull** (v0.40.1): the flatter falloff, the PUSH kick, colours by mode, dust streaks and the 0.8 s warning.

### L20 The Acquisitions Officer (v0.44)
The CEO's yacht is built: the takeover beam that drains the bank, the vault and its paid security, the deck guns, coin leaks, the 66% spreads, the 33% liquidation, the payback with interest, and the arrival, lock, vault and defeat taunts ("I have a non-compete with God.") (LEVELS.md).
- **Debt and collections:** a lock on an empty bank books debt, the bank goes negative, collections can't be outflown, and debt is paid back exactly at death.

### L25 The Inquisitor (v0.49 to v0.51, second version)
Swallowed by the cathedral, the gargoyles, the swallowed rocks as ammo, the ejection and the rebuild race are built (LEVELS.md). The first version was far too hard and is kept as a spare (the Jailer: FUTURE.md, *Spare boss abilities*).

### L30 Admiral Maxim (v0.53 to v0.55)
Friendly fire is built: the speech, the three orders, hull breaches, Vex's beacons, the last stand, the mutiny and the escape pod (LEVELS.md).
- **Playtests:** the first playtest found lining him up too hard, shooting the escorts too safe and PROTECT ME (since cut) confusing. Now the escorts park and track the ship, friendly fire breaches the hull, and the escorts are tougher. The second asked for Vex's codes more often, so they are now beacons through the whole fight, each a short hijack. The third found beacons too strong and the last stand flat: beacons are now spaced out, and Vex's last one brings the fleet back to finish him.

### L35 The Queen: The False Exit (v0.56 to v0.58)
The false exit, the holes, the claw, the brood, the leash and the freed ending are built, and L35, L36 and L38's story text is rewritten (LEVELS.md). L35's title and text no longer give the trap away.
- **THE NURSERY** (v0.59): the station door that calls one of her children to fight beside you (UPGRADE.md).

### L40 Yourself: the Original (v0.60 to v0.63)
The Mirror, the two heals, the hunt, the turn and the ending are built (LEVELS.md).

### L45 The Architect: the builder (v0.65, v0.66)
"The Architect built them. Command just inherited the keys." "It designed the captain catapult." He is in L45 (LEVELS.md).
- **Decided 2026-12-26: fought from the inside.** The ship is too big to kill. The player flies in through the bow, fights through it to a weak point deep inside, and destroying that blows up the rest. The route: hangar and two locks → tram tunnel → press shaft → laser spine → barracks (two waves of guards) → reactor (four couplings, then the core) → a race against the fire down a new way out.
- **After the first playtest (2026-12-26):** too easy, too roomy, too small, and it gave its size away. Now the crew fly guard ships that shoot back, walls kill (a shield takes it and bounces), solid structure hides the stars from every room, the arrival shows only the bow, and the pull-out at the end first shows only a stretch of the ship.
- **After the second playtest:** much tougher, and liked. The first version's big reveal is back, at the end only: the camera goes on out from that stretch until the whole ship is in view, then it blows.
- **The Dreadnought,** a spare boss idea, became his ship, though fought from the inside: "a ship too long for the screen. You fly along it and strip it deck by deck: turrets, hangar, bridge."

### L50 The Truth Engine: the final boss (v0.72 to v0.77)
In L50 since v0.76.0, with its music and the ending. Changes in v0.77.0: the Mulligan brings back the Original.

**First brainstorm.** Built, though mostly in another form: the Queen's return, a rule of the game changing each phase (the warps), and the recap of earlier bosses (the finale). The text cursor as its last weak point was replaced by the heart.
- **The Queen returns** (decided 2026-12-23): freed at L35, she comes back to help. How is open. Ideas: she arrives at the lowest point, when the Engine has taken something away (controls, guns); a hole opens and a claw drags part of the Engine off it; her holes give the player shots at its back; the Engine tries the leash voice on her and it no longer works. It should pay off for players who never bought THE NURSERY too.
"The thing that wrote your story for a hundred years. It's the thing that decided who you were." Defended by everything that's left, "including the last few of you."
- **Chapters:** each phase it rewrites a rule of the game, announced as story text being typed over Ensign Dobbs's voice. Examples: controls flip, your bullets turn hostile-coloured and hurt you, gravity changes direction, or the HUD lies.
- **A recap:** it replays a signature attack from each earlier boss in turn (tethers, the gravity well, the audit beam, the speech shield, eggs …), a story-driven boss rush.
- **Finale:** its last weak point is its text cursor, typing your story. Shooting the cursor ends it, and the ENDGAME text takes over.

**Leading idea, 2026-12-27: it bends reality (Rob's structure).** The typing prototype below was played and rejected: shooting words was underwhelming, two at once was boring, and a stationary target does nothing.
- **The loop:** a warp changes a rule of the game. Meet its condition and reality breaks, which opens a free-for-all on the Engine (lots of health). Every earlier free-for-all replays alongside, so past selves pile up: 1 ship, then 2, 3, 4. Then reality rips, it's back to full, and the next warp starts.
- **Law:** every rule it changes applies to it too.
- **Warps and conditions** (three successes each; each one cracks the screen, the third shatters it):
  - *You're the Rock:* you steer an asteroid and its pieces, and it flies your ship and shoots you. Crush the ship.
  - *Time Is Yours:* time only moves when you do. Cross a storm of hanging shots to reach its anchors.
- **Free-for-all, to solve:** the Engine must fly the same path each time or the replays miss (it must still move). Dying in one means that past self dies there too. Mark the lowest point of its health bar each round, so a refill still shows progress. Fix the number of rounds, and size its health from the first one, so weak shooting or few upgrades can't stall the fight.
- **Ending:** false victory. It reforms and erases the past selves, since it made those realities. The Queen tears the holes open, and every captain lost in a century of printing comes through: those really happened, so it can't unwrite them. The Original first, returning his L40 line ("Cover me, Captain"). The player stays in control and fires the last shot.
- **The finale, built 2026-12-28, not yet judged** (`truth-finale.js`; Level 0 starts there). Chaos and fun: the payoff, and the player can't die in it.
  1. Alone. It comes apart and reforms itself, bigger. The Engine says it has been toying with you: it has done this for eons, all you kill it can reform, and after you another will come and the cycle will go on.
  2. It reforms the bosses you killed one at a time (Wrangler, Hollow, Tug, Officer, Inquisitor, Maxim), each to its own theme and with a line from the Engine. Each attacks while the next forms. The Architect comes late in the battle.
  3. The Queen is last, but you never killed her, so she isn't its copy. Told to attack, she only watches; then she looks at the Engine, and tears its shell open. It gives her orders in your voice; she ignores them.
  4. Dr. Penn sends a Mulligan. The Engine can only make copies; the Mulligan gives people another go. It turns time back for the Original first (he died at L40: "Covering you, Captain."), then Chen, Lopez and more and more captains, with Dobbs reading names until he can't keep up, and then it burns out. They take the bosses apart, and you can help. The Engine can't erase them: they really happened.
  5. The last boss falls, the shell comes off, and every ship turns on the heart. The Queen lets go, and her eye watches.
  6. Everyone stops. It bargains, faster and faster. The last shot is the player's, and cuts it off mid-word.
  7. One small thing is left in the wreck. Fly over it: it's a recording, and it plays the game's first line (`INTRO_TEXT`) in the player's own voice.
  - **Decided:** ships lost in the player's own campaign aren't counted. The heart is the Engine's own; the player rescues themself rather than shooting themself.
  - **In L50 since 2026-12-28, not yet judged there:** the fight after the opening wave, the ending (`src/ending.js`) and the Engine's music.
- **Look:** a turning 3D wireframe that folds through itself, in a game where all else is flat.
- **Built** (L50, and Level 0 for testing, `src/entities/bosses/truth.js`): You're the Rock, then the free-for-all with stacking selves, Time Is Yours, and You're the Black Hole, one a round, then the false victory and You're the Boss. Then the finale above. Losing the last piece of rock costs a life.
- **Verdict, 2026-12-27:** "serious legs". The rock warp is fun; more warps wanted.
  - *You're the Boss* is built (2026-12-28). The past selves keep the player's routes and firing moments but aim at the player, since exact replays would miss. In simulated runs it takes about half a minute and may cost a life. Verdict: working well.
- **You're the Black Hole, built 2026-12-28:** in simulated runs, lining rocks up takes about 13 s, circling and hoping about 57 s, and holding the pull down loses about three lives. Verdict: works; it takes a soft touch, and pulling too hard gets you into real trouble (keep that).
- **Verdict on Time Is Yours, 2026-12-27:** unique, and it works. With enough warps, not every one has to be perfect.
- **Showing why it's vulnerable in the free-for-all (built, except the heart turning into the player's ship and the alternatives):** the Engine *is* the reality, so breaking one breaks it.
  - *The open shell:* its outer cube bursts with the screen, and a heart shows inside. The pieces drift back and lock on one by one, so they are also the clock: the last one shuts it. More of it is missing each round.
  - *The heart* is the first recording of the Captain (L50's story), drawn as a voice's waveform that jumps when hit. It can look more like the player's ship each round.
  - *It catches its own rule:* after the rock warp, hits knock rubble off it; after the time warp, it stutters and leaves after-images (looks only: its path has to stay the same for the replays).
- **Possible order:** Rock, Time Is Yours, a third to pick (Black Hole?), false victory, You're the Boss, the captains.

**What it types comes true (2026-12-27): prototyped, played and rejected.** Shooting words was underwhelming, two at once was boring, and a stationary target does nothing. The ideas from it that may still be useful are in FUTURE.md.
- The typing prototype's code is gone (it was never committed).
- **Core idea, "what it types comes true":** the Engine types short sentences across the arena in big solid letters. At the full stop, the sentence happens. One word is red: shoot it out before the full stop and the sentence changes.
  - THE ENGINE CAN**NOT** BE HURT (this opens its damage window) · THE CAPTAIN HAS **NO** GUNS · THE CAPTAIN COULD **NOT** TURN LEFT · ROCKS FELL ON THE **CAPTAIN** (Dobbs types ENGINE into the gap) · THE CAPTAIN WAS **REPLACED** (otherwise doppels).
  - Banner text is hard to read in combat (L30 playtest), so: five or six words at most, always the same place, and "shoot the red word" must work without reading the rest. A late twist could be a red word that's better left alone.
- **Look:** a spinning type wheel in the middle of the arena, letters round the rim as armour, a blinking cursor as its eye.
- **Act 1, The Edit (100-70%):** the sentences, one at a time, then two.
- **Act 4, Everyone (40-10%):** the Queen's holes open in the torn page. The Engine orders her in the Captain's voice and she ignores it. Her claw stops the wheel, and her tunnels give shots at its back. (Built in the finale in another form: she ignores its orders and tears its shell open.)
- **Alternative:** *The Rewind* (it rewinds the arena on a loop, and your past selves fight beside you). (Built as the past selves in the free-for-all.)
- **Build order:** one sentence with a red word in `LEVEL_ZERO` first. If that isn't fun, the rest doesn't matter.

---

## Entities
- **Delayed arrivals** (v0.42): rocks tear in through rifts, everything else warps in with a shared cyan flare. Rift rocks were spread through about half the non-boss levels in v0.45.2.
- **Shields** on any asteroid or hostile (v0.28).
- **The doppel** (v0.26).

---

## Feel and pace (from the "game feels slow / not modern" review)

Hold-to-fire, faster thrust and the coin magnet shipped in v0.18. The juice pass (rock-break shake, hit-stop, fire pitch jitter, coin-chain chime, fuller rock bangs, rock dust and shatter) shipped in v0.41.
- **WORMHOLE EARPLUGS** (v0.78): leave a level once only rocks are left. Its price went from §60 to §40 in v0.79.1.
- **Early-level density:** L4's rocks arrive one at a time, the first enemy ships are on L3 and L4 (v0.67.1), and cargo from L2 on (v0.67.2).
- **Weapon heat** (v0.67): the cannon overheats, and the HEAT SINK and COOLANT doors help.

---

## Upgrades
- **THE BUBBLE,** the ship's own shield (v0.64).
- **The station screen makeover** (v0.48): new dock art, a crewed interior and themed rooms.
- **PAY IT BACKWARD** (v0.68).

---

## Controls
- **Controller support** (v0.79; see *Input* in `docs/ARCHITECTURE.md`).

---

## Game modes
- **The door that will unlock Endless Mode:** DO NOT OPEN. EVER. (v0.69; §200, on the station from after L21). `_portalOpened` remembers it across runs. The mode itself isn't built.

### Nightmare Campaign (v0.80.0)
The first version: the unlock and its title-screen scene, tougher rocks, enemies and bosses, extra spawns in every level, and a save slot of its own (LEVELS.md, *Nightmare Campaign*). It replaced the "Extreme Campaign" idea.
- **The Truth Engine:** planned at +500% health, cut to +100% (Rob, 2026-12-31). It heals to full after every round, so six times the health would have taken a dozen rounds or so. Letting it keep its damage instead was the alternative.
- **Boss parts** are doubled as well as the bosses: the Inquisitor's and the Queen's health is mostly their parts.
- **Saves:** separate slots, so the two modes can't overwrite each other.
- **L45** has no open field, so its extras are more of the Architect's crew.

---

## Road to Steam
- **Controller support,** which a Steam Deck "Verified" badge needs (v0.79).
- **A SETTINGS screen** (v0.71), so far with only RESET CAMPAIGN in it.
- **`?level=N`** works only on the dev server, so release builds don't have it.

---

## Housekeeping
- **First split of `game.js`:** the station and effects (particles included) moved out in v0.45.4, and newer systems are mixins in files of their own (see the file map in CLAUDE.md).
- **Unused coin-shot effects:** `_spawnCoinParticles` is gone. `_spawnPlatinumParticles` stays, since the boss `shed` event uses it.
