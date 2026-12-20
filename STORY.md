# STORY.md

Review notes on the campaign story (`INTRO_TEXT`, `LEVELS[].storytext` and `ENDGAME_TEXT` in `src/levels.js`), from a pass on 2026-12-20. Nothing here has been applied yet. Delete each note once it's fixed or rejected.

**Overall:** the arc and the tone still work. Most problems come from the game growing around the text: the briefings for the built bosses describe the old placeholders, several hazards show up unannounced, and there are a few continuity slips. Each fix is a line or two, not a rewrite.

The notes fall into three kinds:
- **Mismatch:** the text no longer matches what the level actually does.
- **Continuity:** the text contradicts itself or another level.
- **Thread:** a loose end that could be tied up cheaply.

---

## By level

### Intro and L1: First Contact
- **Thread, "Last Captain":** the Act I title and L42's title ("The Last Captain Standing") rely on it, but L1 never says you're the only ship that made it back. One line here sets up the whole clone arc (L37: Command has been running the same captain on a loop), e.g. *"Every other ship in that tunnel has gone silent. You're the only one who came back."*
- **Thread, the narrator:** the voice from L1 onward is only identified at the very end ("— Commander"). L1 could have the Commander introduce themselves.

### L2: Of Coins and Concerns
- **Mismatch:** "the upgrade terminal is online." Upgrades are bought through the upgrade bay's doors (v0.27, sealed and rumble-open since v0.33). Make it "the upgrade bay."

### L3: The Paperwork
- **Continuity:** "We have no faces on staff" is said while the Commander, Dr. Penn, Engineering and the Quartermaster all exist. Possible fix: the only staff member available to notarize is the cat, and *"the cat does not count, regardless of what the cat says."*

### L5: The Wrangler
- **Mismatch:** it's called "a cosmic sheepdog," but the built boss is a cowboy: a stetson-shaped hull, tethered rocks, a whip, and "YEE-HAW" taunts. E.g. *"It's wearing a hat. The SHIP is wearing a hat."*
- **Mismatch, a hint:** the rocks are on leashes; cut the lines (shoot the emitters). Then it gets angry and starts whipping the small rocks.

### L6: Salvage Rights
- Fine as is. Its salvage message (*"Voice match to Rusty Lemon captain: 97%"*) is paid off at L36 (see there).

### L7: Distress Becomes You
- **Continuity:** "I have been wrong about this exact thing four times this year. Captain Chen made it twice before the fifth one ate him." The numbers don't add up, and "this year" clashes with L34 ("names I haven't said out loud in years") and the century-long clone loop. Fix: *"I've been wrong about this exact thing four times. Captain Chen answered the fifth."*
- **Mismatch, a hint:** the beacon's jackpot drains while the ambush is alive. Something like *"whatever they're using as bait shrinks the longer you take."*

### L8 and L9: The Suit From Sector 12, Pretty in Purple
- **Thread:** the Suit ("regrettable outcomes," the recurring "your demise" calendar invite) is never paid off. Proposal: make him the yacht's owner at L20 (see there).

### L10: The Hollow
- **Mismatch:** "we found what's been eating warp tunnels … grinding up our infrastructure." The built boss eats *rocks*. It's armoured while its maw is shut, opens the maw to charge or feed (the weak spot), and a purple rock bursts inside it. L9 has just introduced purple rocks, so a hint is natural, e.g. *"It eats rocks. Dr. Penn suggests feeding it a purple one and standing well back."*
- **Thread:** seed the alien reveal (L32: "the mining vessel was a baby"), e.g. *"No markings. No transponder. No windows."*

### L11: Suspiciously Quiet
- **Mismatch:** cargo makes its first appearance here with no mention. One line, e.g. drifting cargo pods nobody has claimed, worth shooting open.

### L15: The Tug
- **Mismatch:** this is the campaign's first black hole, and the Tug tows it on a cable. The briefing mentions neither, e.g. *"It's towing a black hole. On a rope. Dr. Penn is furious nobody told her you could do that."*
- **Mismatch, a hint:** the field breathes, pulling and then shoving, and rocks caught in its ring block your shots.

### L16: A Merchant Arrives
- **Continuity:** "By 'the crew,' I mean the four people who haven't resigned this week." The sentence it refers to is missing (e.g. *"The crew cheered."* before it).
- **Mismatch:** "Protect him until he docks." In the game you fly into the civilian, he tucks in beside you, and you take him out through the exit wormhole. His ship also drifts in random bursts, e.g. *"He flies like he's never seen a joystick."*
- **Thread:** the Tug's collapse also drags its black hole into the core. Possible addition: *"It ate its own black hole."*

### L18: Trust Issues
- **Thread, the coffee maker:** it's broken in the intro, "likely beyond repair" in L1, and stolen here. Lean in: *"Took our coffee maker. It didn't even work. That's how you know he's a professional."*

### L20: The Acquisitions Officer
- **Thread:** make the yacht the Suit's (L8). *"Remember that calendar invite? It's today."* FUTURE.md has a matching boss-taunt note.

### L22: Stand Up
- **Continuity:** three crew vote 2–1, then "the cat abstained" yet is "technically a deciding vote." Make it 1–1 and let the cat break the tie (e.g. it knocks the directive off the desk: motion carried).

### L31: Beyond the Map
- **Mismatch:** comets make their first appearance here but are only described in L32's aftermath. Move or copy a line into L31.
- **Continuity:** "Space Command built warp tunnels to feed it ships." L45 says the Architect built them, "not Space Command." Fix it at L45 (see there).

### L32: First Contact (For Real This Time)
- **Mismatch:** the drones are called "new contacts," but the player met them on L10, where the Hollow spits them. E.g. *"Remember the little things the Hollow spat out? There are hundreds of them."* It also makes Dr. Penn's "it was a baby" theory land.

### L34: The Whisper Network
- **Mismatch:** plasma clouds "eat hulls SLOWLY." In the game your guns go offline inside one, and it kills you after 3 s.
- **Continuity:** Chen's voice is among "names I haven't said out loud in years." That works only once L7's "this year" is fixed.

### L35: The Queen
- **Continuity:** "the size of a small moon" reuses L3's phrase for the massive rocks. Make it a deliberate callback (an actual small moon this time).

### L36: The Recording
- **Thread:** pay off L6's Wrangler audio log, e.g. *"Remember that Wrangler log with the 97% voice match? The other 3% was static."*

### L37: Lookalike
- **Continuity:** opens with "More salvage out here … Their black boxes are intact," but L37 has no salvage. Reword it as finishing the cut on L36's wrecks.
- **Thread:** Chen and Lopez had different names but were the same captain, e.g. *"Different names on the uniforms. Same voice."*
- **Mismatch, a hint:** the doppel echoes your inputs at first, then learns and hunts. E.g. *"It copies everything you do. For a while. Then it gets ideas."*

### L45: The Architect
- **Continuity:** "It's the one who built the warp tunnels. Not Space Command." That contradicts L31. Have the Commander own it: *"Remember when I said Command built the tunnels? I was wrong. Command just inherited the keys."*
- **Continuity:** "Space Command called it home." It's unclear what this means. Rework it, or cut it.

### L41, L50 and the ending
- **Thread, crew count:** the crew shrinks to three by L22, but the ending says "The whole crew is there." Make the joke explicit: *"The whole crew is there. All three of them. Four, counting the cat."*
