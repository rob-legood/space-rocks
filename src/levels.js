// =============================================================
// SPACE ROCKS — 50-LEVEL CAMPAIGN
// =============================================================
// The Last Captain in the Last Crappy Ship.
// (Aka. The Rusty Lemon. Aka. The Inevitable Disappointment.)
//
// STORY ARC
//   Act I   (L1–L10)  Last Captain Standing
//   Act II  (L11–L20) What Lies Beneath
//   Act III (L21–L30) Inside Job
//   Act IV  (L31–L40) Going Rogue
//   Act V   (L41–L50) Endgame
//
// NIGHTMARE CAMPAIGN plays the same levels. A spawn entry marked
// `nightmare: true` is an extra that only it has.
//
// Each level has a single `storytext` field shown before the
// mission starts. It opens with the aftermath of the previous
// level and rolls into the briefing for the current one.
//
// BOSSES: every fifth level is a named boss fight: a `boss` entry whose `name`
// is a BOSS.roster key in config.js. Until a boss's
// own class exists in src/entities/bosses/, it uses the base Boss placeholder
// behaviour (drift and shoot) with the shared HP bar, taunts and death sequence
// (see FUTURE.md, "Bosses").
//
// SUGGESTED NEW ENTITY TYPES used below (not yet implemented).
// They are referenced in `spawn` so you can ctrl-F and wire them up:
//
//   'cargo'      — drifting container, destroy for bonus coins - DONE!
//   'mine'       — stationary, explodes on proximity (or shot) - DONE! - DONE!
//   'comet'      — very fast rock with a particle trail - DONE!
//   'civilian'   — friendly ship; bonus if alive, penalty if dead - DONE!
//   'bomber'     — slow enemy with heavy, slow projectiles - DONE!
//   'stealth'    — enemy that cloaks between shots - DONE!
//   'drone'      — small fast enemy in swarms - DONE!
//   'shielded'   — asteroid in a regenerating soap-bubble shield (alias: `shield: 'hollow'` on any asteroid/hostile) - DONE!
//   'blackhole'  — env hazard, pulls everything toward it - DONE!
//   'plasmacloud'— env hazard, weapons offline inside; kills after 3s exposure - DONE!
//   'beacon'     — fake distress beacon; hover to hail, springs an ambush wave, pays a draining jackpot - DONE!
//   'salvage'    — derelict ship; fly close and the salvage beam strips it for loot + optional data-core message - DONE!
//   'mulligan'   — armoured hourglass; regrows small and medium rocks into large ones, open to attack while it recharges - DONE!
//   'boss'       — named boss (`name`: BOSS.roster key): HP bar, phases, taunts, death sequence - DONE!
//   'doppel'     — copy of the player ship: echoes your inputs, then learns and hunts - DONE!
//
// SUGGESTED NEW CURRENCY TIERS (These have been implemented):
//   §  — Space Bucks (existing)
//   ₧  — Platinum (rare drop from medium/+ asteroids)
//   ♦  — Dilithium (rare drop from bosses and deep-space rocks)
//
// =============================================================

import { story } from './utils/story.js';

// Campaign intro: shown in a text box when a new campaign starts, before the
// cinematic (src/intro.js). Same `story` format as a level's storytext.
export const INTRO_TEXT = {
  title: 'Another Day at the Office',
  storytext: story`
    Captain's log. Stardate... honestly, who's counting anymore.

    Another day, another warp tunnel. Pick up a crate on one side of Space Command's jurisdiction, drop it off on the other. Sign here, initial there, try not to scratch the paint. (There is no paint.)

    The ship is humming along at a respectable 60% of rated speed. The coffee maker is broken again. The autopilot is doing all the work, and I am here to supervise the autopilot, which does not need supervising.

    Nothing ever happens out here. Nothing has ever happened out here. I have made my peace with the fact that nothing will ever happen out here.

    When suddenly..
  `,
};

// Shown at the station after a DO-OVER rewind, in place of the level's own text: the first
// for the first rewind of a run, and so on. The last one repeats.
export const REWIND_TEXTS = [
  story`
    Captain. Have we... had this conversation?

    I have the strangest feeling I just watched you explode. Dr. Penn says that's because I did, and then I didn't. She is writing "IT WORKS" on the wall. In mustard.

    Your money is back. Your ship is back. The coffee I spilled when you blew up is back in the cup, and I am not going to drink it.

    The hourglass is out of sand. Engineering can refill it, for a fee. Same mission as before. Maybe do it differently.
  `,
  story`
    You died again. I know, because I wrote it down on my hand. The ink went back into the pen, but I remember writing it.

    The cat remembers everything. The cat has always remembered everything. That explains the cat.

    Dr. Penn says every rewind makes the sand more expensive. I asked where the sand comes from. She said "later."

    Same mission. You know the one. Off you go. Again.
  `,
  story`
    Hello, Captain. You're about to say "not this again." There it is.

    I've stopped filing the paperwork for your deaths. It un-files itself. Honestly, it's the best our records department has ever run.

    Same rocks. Same mission. Slightly less of the universe's patience. Try dodging.
  `,
];

// A level's `storytextAgain` replaces its `storytext` in a run that began with money from an
// earlier timeline (the PAY IT BACKWARD door, src/timeline.js). `storytextPortal` replaces the
// last paragraph of either once DO NOT OPEN. EVER. has been opened in any run (src/portal.js).
export const LEVELS = [

  // ===================== ACT I — LAST CAPTAIN STANDING =====================

  {
    id: 1,
    title: 'Level 1: First Contact',
    spawn: [
      { type: 'massive', count: 1 },
      { type: 'large', count: 1, minSpawnTime: 10, maxSpawnTime: 14, nightmare: true },
    ],
    storytext: story`
      CAPTAIN!!

      You made it back alive! Ensign Dobbs here. I'm... in charge now, I think. The first wave of rocks took out everyone above me on the org chart, which was everyone.

      Large Space Rocks.. asteroids if you will.. are littering our warp tunnels, destroying ships and preventing travel anywhere in Space Command territory. Every other ship in range has gone dark. You're the only one who came back.

      We've been able to get your thrusters and laser dots back online. Barely. The thrusters have one speed, and it's "eventually." The laser overheats if you lean on the trigger, so don't lean on the trigger. The coffee maker is likely beyond repair.

      No time to settle in — long-range sensors have picked up a large asteroid drifting toward the station. One rock, but it's a big one. Intercept and destroy it before it reaches us. I know your ship isn't our finest model, but it's all we've got!

      Good luck out there.
    `,
    storytextAgain: story`
      CAPTAIN!!

      You made it back alive! Ensign Dobbs here. I'm... in charge now, I think. The first wave of rocks took out everyone above me on the org chart, which was everyone.

      I had a whole speech ready about how bad things are. Then the upgrade bay opened. By itself. It's been sealed since before I got here, and this morning it was wide open with the lights on. The doors inside still want paying. THRUSTERS and WEAPONS are one space buck each to open. Start there.

      One of the rooms isn't on the blueprints. The sign says PAY IT BACKWARD. There's a note inside: "YOU'RE WELCOME. SPEND IT ON THE SHIP." Dr. Penn says she has never seen that room in her life. She also says it's her handwriting. In mustard.

      And you have money. You came out of that wormhole with space bucks in the hold, and nobody has paid you since I've known you, which is four minutes. I'm not going to ask. The cat isn't surprised. The cat looked at you and sighed.

      So look around, buy something, and then please go and deal with the very large asteroid drifting toward the station. Have we done this before? No. Obviously not. Good luck out there.
    `,
  },

  {
    id: 2,
    title: 'Level 2: Of Coins and Concerns',
    spawn: [
      { type: 'massive', count: 1 },
      { type: 'large', count: 1, minSpawnTime: 8, maxSpawnTime: 12 }, // rifts in
      { type: 'cargo', count: 1 },
      { type: 'medium', count: 2, nightmare: true },
      { type: 'enemy', count: 1, speed: 50, shotInterval: 1.5, minSpawnTime: 14, maxSpawnTime: 18, hp: 1, nightmare: true },
    ],
    storytext: story`
      Captain. I have questions.

      The rock you destroyed? Rained gold. The crew is calling you a magician. Engineering is calling you a sucker, because they've already invoiced you for repairs.

      Look — I don't know why asteroids contain currency. Physics doesn't know either. But the upgrade bay is open, and frankly, your ship sounds like a dishwasher full of cutlery. THRUSTERS and WEAPONS are one space buck each to open. Start there. Spend wisely.

      Two more rocks are inbound. Trajectory is... let's say "interesting." Almost like they were aimed. I'm sure that's nothing. Rocks don't aim. Get going.
    `,
    storytextAgain: story`
      Captain. I have questions.

      The rock you destroyed? Rained gold. The crew is calling you a magician. Engineering is calling you a sucker, because they've already invoiced you for repairs. For upgrades they don't remember installing.

      Look — I don't know why asteroids contain currency. Physics doesn't know either. You didn't look surprised, though. You had your hand out before it broke.

      Two more rocks are inbound. Trajectory is... let's say "interesting." Almost like they were aimed. I'm sure that's nothing. Rocks don't aim. Why are you making that face? Get going.
    `,
  },

  {
    id: 3,
    title: 'Level 3: The Paperwork',
    spawn: [
      { type: 'massive', count: 2 },
      { type: 'large', count: 1 },
      { type: 'enemy', count: 1, speed: 50, shotInterval: 1.5, minSpawnTime: 8, maxSpawnTime: 8, hp: 1 }, // the first ship of the campaign
      { type: 'cargo', count: 1 },
      { type: 'large', count: 1, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
      { type: 'enemy', count: 1, speed: 50, shotInterval: 1.5, minSpawnTime: 14, maxSpawnTime: 18, hp: 1, nightmare: true },
    ],
    storytext: story`
      I spent the night filling out Form 7-J ("Unexplained Currency Emission from Inorganic Bodies"). Space Command requires it in triplicate. One copy must be notarized by an Admiral.

      We have no Admirals on staff. The cat does not count, regardless of what the cat says.

      Then there's Form 7-K, for the second rock. It didn't drift in like a normal, law-abiding asteroid. Space tore open like a cheap zipper and threw it at you. Sensors logged the event as "rock: arrived." There is no form for that. I checked. I'm writing one.

      And that cargo box drifting around out there yesterday? It has a ship's name stencilled on the side. One of the missing ones. Nobody's claimed it. I'm going to tell myself they've been sending us supplies. Yeah... that's it. There's another one out there today. Shoot it open.

      Engineering read your flight recorder. Apparently you fire the cannon until it cooks itself, then say a word I had to look up. They've added two more doors to the upgrade bay. HEAT SINK gets you more shots before it overheats. COOLANT gets it working again sooner. They built both out of things from the cafeteria. We no longer have a cafeteria sink.

      Three asteroids inbound today. Two of them are the size of a small moon, and the third is merely large, which is how low our standards have sunk. Make it look easy. The crew is taking bets — I've got money on you. I've got money on you NOT exploding. Just to be clear.
    `,
  },

  {
    id: 4,
    title: 'Level 4: Welcome Aboard the Rusty Lemon',
    spawn: [
      { type: 'massive', count: 1 },
      { type: 'large', count: 1, minSpawnTime: 6, maxSpawnTime: 8 }, // the rest rift in, one at a time
      { type: 'enemy', count: 1, speed: 55, shotInterval: 1.4, minSpawnTime: 11, maxSpawnTime: 13, hp: 1 },
      { type: 'massive', count: 1, minSpawnTime: 15, maxSpawnTime: 18 },
      { type: 'large', count: 1, minSpawnTime: 23, maxSpawnTime: 27 },
      { type: 'cargo', count: 1 },
      { type: 'fragile', count: 1, nightmare: true },
      { type: 'enemy', count: 2, speed: 55, shotInterval: 1.4, minSpawnTime: 18, maxSpawnTime: 24, hp: 1, nightmare: true },
    ],
    storytext: story`
      Quick note from Engineering: your ship has been officially renamed.

      They're calling it "The Rusty Lemon." I'm told the name was chosen democratically, in a vote you weren't invited to. I'm sorry. On the bright side, the dock crew painted it on the hull for free. The N is backwards. They were very drunk.

      About that ship yesterday. The one that shot at you. It didn't answer our hails, and it isn't one of ours. Engineering measured it off your flight recorder, and it's too small to carry a warp drive. It's barely big enough to carry a sandwich. So it didn't warp in on its own. Something bigger dropped it off.

      Four rocks inbound today, one after another, like they're taking turns. There's another of those little ships in with them. Science team thinks the rocks are being shepherded — like, by something with intent. Dr. Penn is drawing diagrams on the cafeteria wall. With mustard. I don't love where this is going.
    `,
  },

  {
    id: 5,
    title: 'Level 5: The Wrangler',
    spawn: [
      { type: 'small', count: 4 },
      { type: 'boss', name: 'wrangler', herd: 3, minSpawnTime: 3, maxSpawnTime: 5, hp: 50, size: 60, minCoins: 25, maxCoins: 35, minPlatinum: 2, maxPlatinum: 4, minDilithium: 0, maxDilithium: 0 },
      { type: 'medium', count: 2, nightmare: true },
      { type: 'enemy', count: 1, speed: 55, shotInterval: 1.4, minSpawnTime: 12, maxSpawnTime: 16, hp: 1, nightmare: true },
    ],
    storytext: story`
      Captain. We have eyes on it.

      There's a BIG ship out there, and it's herding asteroids toward us. Like a cosmic cowboy. A cosmic cowboy with a mortgage.

      We're calling it "The Wrangler," because sensors say it's dragging space rocks around on ropes. Take it out. Try not to die. The crew has stopped taking bets — apparently the odds got "uncomfortable."
    `,
  },

  {
    id: 6,
    title: 'Level 6: Salvage Rights',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'large', count: 1, minSpawnTime: 12, maxSpawnTime: 18 }, // rifts in
      { type: 'salvage', count: 4, message: 'Wrangler audio log: "Hold position. New orders follow." Voice match to Rusty Lemon captain: 97%. Probably a glitch.' },
      { type: 'cargo', count: 2 },
      { type: 'dangerous', count: 1, nightmare: true },
      { type: 'enemy', count: 2, speed: 60, shotInterval: 1.2, minSpawnTime: 8, maxSpawnTime: 14, hp: 1, nightmare: true },
    ],
    storytext: story`
      The Wrangler is debris. It left a TRAIL of strange material. Glittery. Heavier than gold. Quartermaster called it "platinum." ₧ Sales floor called it "Tuesday." Either way: pricier coins. Spend better.

      Half a starfield of debris floated this way after the Wrangler went down. Drifting cargo, scorched hull plating, a teapot. A whole teapot. Out here. Plus the Wrangler's own wreck, which you may have noticed. Possibly by shooting it.

      Shooting a wreck gets you pocket change. The good loot is INSIDE. Engineering has been developing a SALVAGE BEAM to cut them open. The prototype is in the upgrade bay. It's slow. Engineering says "thorough."

      Get out there and collect what you can. Some of it might be valuable. Some of it might be a teapot.
    `,
  },

  {
    id: 7,
    title: 'Level 7: Distress Becomes You',
    spawn: [
      { type: 'beacon', count: 1, wave: [
        { type: 'enemy', count: 3, speed: 60, shotInterval: 1.2, hp: 1 },
      ] },
      { type: 'large', count: 2 },
      { type: 'cargo', count: 1 },
      { type: 'fragile', count: 1, nightmare: true },
      { type: 'enemy', count: 2, speed: 60, shotInterval: 1.2, minSpawnTime: 10, maxSpawnTime: 16, hp: 1, nightmare: true },
    ],
    storytext: story`
      Sensors picked up a distress beacon at the edge of the salvage field.

      I want to believe it's a survivor. I have been wrong about this exact thing four times. Captain Chen answered the fifth. His last transmission was "Aww, it's got a little blinking light."

      We're going anyway, because Space Command policy says we always respond. Approach the beacon and "help." That's in air quotes. The whole sentence is in air quotes.
    `,
  },

  {
    id: 8,
    title: 'Level 8: The Suit From Sector 12',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'enemy', count: 5, speed: 65, shotInterval: 1.0, minSpawnTime: 4, maxSpawnTime: 10, hp: 1 },
      { type: 'enemy', count: 2, speed: 65, shotInterval: 1, minSpawnTime: 8, maxSpawnTime: 14, hp: 1, nightmare: true },
      { type: 'drone', count: 3, minSpawnTime: 10, maxSpawnTime: 14, nightmare: true },
    ],
    storytext: story`
      It was a trap. I am stunned. STUNNED, I tell you.

      Now a man in a very nice suit just called the station and threatened me politely. He used the phrase "regrettable outcomes." He spelled "regrettable" correctly. I find that more terrifying than the threat itself.

      We don't know who he is. We know his ships are now coming for you. Probably an HR thing.
    `,
  },

  {
    id: 9,
    title: 'Level 9: Pretty in Purple',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'fragile', count: 2 },
      { type: 'fragile', count: 1, minSpawnTime: 8, maxSpawnTime: 12 }, // rifts in
      { type: 'cargo', count: 1 },
      { type: 'fragile', count: 1, minSpawnTime: 14, maxSpawnTime: 18, nightmare: true },
      { type: 'enemy', count: 3, speed: 65, shotInterval: 1, minSpawnTime: 5, maxSpawnTime: 12, hp: 1, nightmare: true },
    ],
    storytext: story`
      Suit Man sent me a calendar invite for "your demise." It's set as recurring. Delete, delete, delete.

      Meanwhile: new rocks on sensors. They're PURPLE. Dr. Penn is delighted. Dr. Penn is the only one who is delighted.

      Apparently they're structurally unstable — one shot and they'll fragment into a swarm of smaller pieces. Like a piñata, if the piñata wanted to kill you and your loved ones.
    `,
  },

  {
    id: 10,
    title: 'Level 10: The Hollow',
    spawn: [
      { type: 'fragile', count: 2 },
      { type: 'large', count: 2 },
      // The Hollow eats rocks (it spits drones instead of the old escorts); feed it a purple one.
      { type: 'boss', name: 'hollow', minSpawnTime: 5, maxSpawnTime: 8, hp: 40, size: 100, minCoins: 30, maxCoins: 40, minPlatinum: 4, maxPlatinum: 8, minDilithium: 1, maxDilithium: 2 },
      { type: 'large', count: 1, nightmare: true },
      { type: 'enemy', count: 2, speed: 65, shotInterval: 1, minSpawnTime: 12, maxSpawnTime: 18, hp: 1, nightmare: true },
    ],
    storytext: story`
      Long-range pickup: we found what's been eating the rocks out there.

      It's a mining vessel. A MINING vessel. No markings. No transponder. No windows. It swallows asteroids whole, and whatever it doesn't digest comes back out as little angry ships. I'd like to retire now.

      It's called "The Hollow." It's armoured while its mouth is shut. It eats rocks. Dr. Penn suggests feeding it a purple one and standing well back.
    `,
  },

  // ===================== ACT II — WHAT LIES BENEATH =====================

  {
    id: 11,
    title: 'Level 11: Suspiciously Quiet',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'large', count: 1, minSpawnTime: 15, maxSpawnTime: 20 }, // rifts in
      { type: 'cargo', count: 3 },
      { type: 'small', count: 5 },  // for the Mulligan to work on
      { type: 'medium', count: 3 },
      { type: 'mulligan', count: 1, minSpawnTime: 4, maxSpawnTime: 6, minCoins: 12, maxCoins: 18, minPlatinum: 2, maxPlatinum: 3,
        message: 'Is that an HOURGLASS? It\'s un-breaking the rocks! Hit it while its armour is open!' },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
      { type: 'enemy', count: 2, speed: 65, shotInterval: 1, minSpawnTime: 10, maxSpawnTime: 16, hp: 1, nightmare: true },
    ],
    storytext: story`
      The Hollow is debris. The crew threw a party. The party was small because there's also fewer crew now. Don't ask.

      Quartermaster says the Hollow was dropping dilithium. ♦ That's big-league. The upgrade store just unlocked some... let's call them "questionable" items.

      But it's quiet out there now. Real quiet. I hate it. The cat hates it. Even Dr. Penn hates it, and Dr. Penn hasn't blinked since Tuesday. Do a sweep. Pretend it's routine.

      There are more of those cargo boxes drifting out there, too. Three of them, from three different ships. I've stopped reading the names out loud. Shoot them open.
    `,
  },

  {
    id: 12,
    title: 'Level 12: Red Light, Red Right',
    spawn: [
      { type: 'large', count: 3 },
      { type: 'dangerous', count: 1 },
      { type: 'dangerous', count: 1, minSpawnTime: 10, maxSpawnTime: 15 }, // rifts in
      { type: 'cargo', count: 2 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'dangerous', count: 2, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'mine', count: 3, nightmare: true },
      { type: 'enemy', count: 2, speed: 70, shotInterval: 1, minSpawnTime: 6, maxSpawnTime: 12, hp: 1, nightmare: true },
    ],
    storytext: story`
      So. A giant hourglass was giving the rocks a second chance. Engineering calls it "The Mulligan." I have filled in a form about it. The form was blank again this morning.

      Dr. Penn has the wreckage in her lab. She says it doesn't repair rocks. It asks time to reconsider. Her first test un-ate a sandwich. Her second test was the same as her first test, and she's fairly sure that's a good sign.

      She thinks it could work on a ship. She thinks it could work on YOU. There's a new door in the upgrade bay. It's called the DO-OVER, and it's for when things go badly. Things go badly a lot.

      Meanwhile, the quiet brought teeth.

      RED asteroids, Captain. They show up bright red on long-range and Dr. Penn is making a noise that I've previously only heard from injured wildlife.

      They're unstable. They detonate. They split into a cloud of tiny, fast, angry shards. I'm told the technical term is "owie."
    `,
  },

  {
    id: 13,
    title: 'Level 13: Crossfire',
    spawn: [
      { type: 'large', count: 3 },
      { type: 'fragile', count: 1 },
      { type: 'enemy', count: 4, speed: 70, shotInterval: 1.0, minSpawnTime: 5, maxSpawnTime: 12, hp: 1 },
      { type: 'blackhole', count: 1 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 4, speed: 70, shotInterval: 1.0, minSpawnTime: 22, maxSpawnTime: 28, hp: 1 },
      { type: 'bomber', count: 1, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
      { type: 'enemy', count: 2, speed: 70, shotInterval: 1, minSpawnTime: 8, maxSpawnTime: 14, hp: 1, nightmare: true },
    ],
    storytext: story`
      Mixed waves today. The enemy has discovered "synergy." I'm furious about it.

      Rocks AND ships in the same wave. The rocks aren't with the ships, exactly, but they're not NOT with the ships. It's like a really inconvenient party.

      Also, there's a black hole out there. A small one. Dr. Penn says black holes don't just show up. It showed up. Don't fly into it. It pulls.

      The Suit's calendar invite moved itself up a week. It has an agenda now. Item one is "your demise." There is no item two.

      Keep moving. Don't pick a fight, pick a vector.
    `,
  },

  {
    id: 14,
    title: 'Level 14: Static Cling',
    spawn: [
      { type: 'large', count: 1 },
      { type: 'large', count: 1, minSpawnTime: 8, maxSpawnTime: 12 }, // rifts in
      { type: 'dangerous', count: 2 },
      { type: 'fragile', count: 1 },
      { type: 'enemy', count: 3, speed: 70, shotInterval: 1.0, minSpawnTime: 6, maxSpawnTime: 14, hp: 1 }, // they jam the exit
      { type: 'blackhole', count: 1 },
      { type: 'cargo', count: 1 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 3, speed: 70, shotInterval: 1.0, minSpawnTime: 22, maxSpawnTime: 28, hp: 1 },
      { type: 'dangerous', count: 1, nightmare: true },
      { type: 'bomber', count: 1, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
    ],
    storytext: story`
      Comms are full-on broken now. Static. Half-words. A burst that sounded like someone laughing.

      And another black hole. Same size as the last one. Dr. Penn says they're being dragged in from somewhere, and the interference is coming from the same place, "like a mosquito made of math." I asked what that meant. She just stared at me. For three minutes. While eating an apple.

      In better news, we know why the exit wormhole never opens until you've broken every last rock. I'd assumed it was a union thing. It isn't. Dr. Penn put a rock in the blender and found a new element. It says no. That's all it does. She asked it nine questions. She's calling it NOPIUM.

      Every rock out there is packed with it, all quietly muttering "no," and wormholes are apparently very sensitive. They won't open while anyone is being negative. So she's made one a pair of EARPLUGS. New door, upgrade bay. Fit them, and the exit opens as soon as there's nothing left out there but rocks.

      Ships are another matter. Remember what the Hollow ate, and what came out? The little ships are MADE of rock. A rock mutters no. A ship shouts it, and there's a pilot inside agreeing. No earplug is that good. Anything that's trying to kill you on purpose still has to go first. There are some hiding in the static today.

      I can still hear you, mostly. You can still hear me, allegedly. We'll make do.
    `,
  },

  {
    id: 15,
    title: 'Level 15: The Tug',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'fragile', count: 2 },
      { type: 'boss', name: 'tug', minSpawnTime: 4, maxSpawnTime: 8, hp: 35, size: 90, minCoins: 35, maxCoins: 45, minPlatinum: 6, maxPlatinum: 10, minDilithium: 0, maxDilithium: 1 },
      { type: 'blackhole', count: 1 },
      { type: 'large', count: 1, nightmare: true },
      { type: 'enemy', count: 2, speed: 70, shotInterval: 1, minSpawnTime: 12, maxSpawnTime: 18, hp: 1, nightmare: true },
    ],
    storytext: story`
      We've triangulated the interference. It's a structure. A BIG structure, pulling rocks toward us with what we're generously calling "gravity."

      We're calling it "The Tug." Real working title: "The Reason We Keep Finding Rocks On Our Front Porch."

      And it's towing a black hole. On a rope. So that's where they've been coming from. Dr. Penn is furious nobody told her you could do that.

      It projects a localized gravity field that breathes: it pulls, then it shoves. Rocks caught in its ring will soak up your shots. Stay out of the suck-zone. Yes, "suck-zone" is the official technical term. Dr. Penn named it. Dr. Penn names everything now. Yesterday she named her left hand "Geoffrey."
    `,
  },

  {
    id: 16,
    title: 'Level 16: A Merchant Arrives',
    spawn: [
      { type: 'civilian', count: 1, reward: 50 },
      { type: 'large', count: 2 },
      { type: 'enemy', count: 2, speed: 60, shotInterval: 1.2, minSpawnTime: 6, maxSpawnTime: 12, hp: 1 },
      { type: 'cargo', count: 1 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 2, speed: 60, shotInterval: 1.2, minSpawnTime: 22, maxSpawnTime: 28, hp: 1 },
      { type: 'stealth', count: 1, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
      { type: 'enemy', count: 2, speed: 70, shotInterval: 1, minSpawnTime: 10, maxSpawnTime: 16, hp: 1, nightmare: true },
    ],
    storytext: story`
      The Tug is debris. The gravity field collapsed and took half the inbound rocks with it. Then it ate its own black hole. That was satisfying. The crew cheered. By "the crew," I mean the four people who haven't resigned this week.

      In other news: a merchant ship just dropped out of normal-space at the edge of our system. Bright paint, bigger logo, the works. He says his name is "Bex." Just Bex. He flies like he's never seen a joystick.

      Fly up to him and he'll tuck in beside you. Then get him out through the exit wormhole in one piece. I have a bad feeling. I always have a bad feeling. It's how I know I'm awake.
    `,
  },

  {
    id: 17,
    title: 'Level 17: Escort Service',
    spawn: [
      { type: 'civilian', count: 2, reward: 75 },
      { type: 'large', count: 1 },
      { type: 'large', count: 1, minSpawnTime: 12, maxSpawnTime: 18 }, // rifts in
      { type: 'fragile', count: 1 },
      { type: 'enemy', count: 3, speed: 70, shotInterval: 1.0, minSpawnTime: 5, maxSpawnTime: 10, hp: 1 },
      { type: 'cargo', count: 2 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 3, speed: 70, shotInterval: 1.0, minSpawnTime: 22, maxSpawnTime: 28, hp: 1 },
      { type: 'drone', count: 4, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
      { type: 'enemy', count: 1, speed: 70, shotInterval: 1, minSpawnTime: 8, maxSpawnTime: 12, hp: 1, nightmare: true },
    ],
    storytext: story`
      Bex is in. He's shaking hands and selling thruster polish. THRUSTER POLISH, Captain. You don't polish thrusters. He laughed at me when I said this. He has a great laugh. I'm suspicious of his laugh.

      Now he says he has a sister ship inbound with "the good stuff." Used those exact words. Twice.

      We'll escort her in because (a) Bex says so, (b) we need supplies, and (c) Bex has very persuasively offered us 12% off a thing called "ThrustMaster Premium." Try not to think about it too hard.
    `,
  },

  {
    id: 18,
    title: 'Level 18: Trust Issues',
    spawn: [
      { type: 'large', count: 3 },
      { type: 'dangerous', count: 1 },
      { type: 'enemy', count: 4, speed: 70, shotInterval: 0.9, minSpawnTime: 4, maxSpawnTime: 10, hp: 1 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 4, speed: 70, shotInterval: 0.9, minSpawnTime: 22, maxSpawnTime: 28, hp: 1 },
      { type: 'bomber', count: 1, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
      { type: 'stealth', count: 1, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
      { type: 'enemy', count: 2, speed: 70, shotInterval: 0.9, minSpawnTime: 8, maxSpawnTime: 14, hp: 1, nightmare: true },
    ],
    storytext: story`
      Bex left in the night. Took the polish. Took the petty cash. Took our coffee maker. It didn't even work. That's how you know he's a professional.

      Also took, and I cannot stress this enough, a complete schematic of our defense grid.

      He was a corporate spy. From a company we've never heard of, which is the worst kind of company. Their ships are already on long-range. Brace.
    `,
  },

  {
    id: 19,
    title: 'Level 19: Corporate Synergy',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'bomber', count: 2 },
      { type: 'enemy', count: 4, speed: 65, shotInterval: 1.0, minSpawnTime: 4, maxSpawnTime: 12, hp: 2 },
      { type: 'cargo', count: 1 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'bomber', count: 2, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'bomber', count: 1, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
    ],
    storytext: story`
      Bex sent a polite email apologizing for the "scope creep" of his visit. He included a coupon. The coupon is for thruster polish. It was cc'd to a man in a very nice suit. I have set my desk on fire.

      New ship type on sensors. Slow, fat, full of ordnance. We're calling them "bombers" because we're tired and naming things is hard.

      They lob big slow shells. You can outmaneuver them, but they hit like an audit. Don't get hit by an audit.

      Also: with the petty cash gone, we need every coin we can get. Dr. Penn kept the Tug's gravity generator. It's been humming in her closet since the wreck. She's bolted a coin magnet to it, and now every exit wormhole will vacuum up the loose change you leave behind. It's in the upgrade bay. Engineering is charging for it. Of course.
    `,
  },

  {
    id: 20,
    title: 'Level 20: The Acquisitions Officer',
    spawn: [
      { type: 'bomber', count: 1, minSpawnTime: 1, maxSpawnTime: 2 }, // warps in (flare) before the yacht
      { type: 'large', count: 2 },
      // Its contractors (enemies, bombers) are bought from its vault: OFFICER.security.
      { type: 'boss', name: 'officer', minSpawnTime: 3, maxSpawnTime: 6, hp: 50, size: 115, minCoins: 40, maxCoins: 60, minPlatinum: 8, maxPlatinum: 14, minDilithium: 1, maxDilithium: 2 },
      { type: 'fragile', count: 1, nightmare: true },
      { type: 'enemy', count: 2, speed: 70, shotInterval: 1, minSpawnTime: 10, maxSpawnTime: 16, hp: 2, nightmare: true },
    ],
    storytext: story`
      Boss music time. The Suit From Sector 12 has arrived. In person. Remember that calendar invite? It's today.

      Turns out he's the CEO. Of Bex's company. And he came in a YACHT, Captain. A literal yacht. With guns. It has a name: "The Acquisitions Officer." There's a logo on the side. The logo is a handshake on fire.

      We've also heard rumors that The Suit really hates it when you run out of money.  Be careful out there.

      This is the company that's been chewing up warp tunnels for raw materials. They tried to buy Space Command. Command said no. They're trying again with fewer steps. Make them say no harder.
    `,
  },

  // ===================== ACT III — INSIDE JOB =====================

  {
    id: 21,
    title: 'Level 21: Stand Down',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'large', count: 1, minSpawnTime: 6, maxSpawnTime: 10 }, // rifts in
      { type: 'fragile', count: 1 },
      { type: 'fragile', count: 1, minSpawnTime: 14, maxSpawnTime: 20 }, // rifts in
      { type: 'small', count: 4 },  // for the Mulligans to work on
      { type: 'medium', count: 2 },
      { type: 'mulligan', count: 1, charges: 3, minSpawnTime: 4, maxSpawnTime: 6, minCoins: 12, maxCoins: 18, minPlatinum: 2, maxPlatinum: 3,
        message: 'Another hourglass! Dr. Penn wants this one in better condition than the last one.' },
      { type: 'mulligan', count: 1, charges: 3, minSpawnTime: 12, maxSpawnTime: 15, minCoins: 12, maxCoins: 18, minPlatinum: 2, maxPlatinum: 3,
        message: 'TWO of them? Who is leaving these lying around?' },
      { type: 'cargo', count: 2 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 3, speed: 70, shotInterval: 1.0, minSpawnTime: 22, maxSpawnTime: 28, hp: 2 },
      { type: 'dangerous', count: 1, nightmare: true },
      { type: 'drone', count: 4, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
      { type: 'mulligan', count: 1, charges: 3, minSpawnTime: 20, maxSpawnTime: 24, minCoins: 12, maxCoins: 18, minPlatinum: 2, maxPlatinum: 3, nightmare: true },
    ],
    storytext: story`
      The yacht is wreckage. We pulled a LOT of dilithium out of it. ♦♦♦ The CEO's last words, per the black box, were "I have a non-compete with God." So that was a thing. Also in the galley: our coffee maker. Price tag still on it. Bex sold it to him. It still doesn't work. It's back in its spot.

      Then Space Command HQ sent us a directive. We are to "stand down, take no further hostile action, and await inspection" regarding the "unauthorized destruction of Acquisitions Inc. proprietary assets."

      Command just sided with the corporation. Whose CEO. Was eating. Our warp tunnels.

      I am... taking a moment. OK. Moment over. We're ignoring it. There are still rocks coming.
    `,
  },

  {
    id: 22,
    title: 'Level 22: Stand Up',
    spawn: [
      { type: 'large', count: 3 },
      { type: 'dangerous', count: 1 },
      { type: 'dangerous', count: 1, minSpawnTime: 10, maxSpawnTime: 16 }, // rifts in
      { type: 'enemy', count: 3, speed: 70, shotInterval: 1.0, minSpawnTime: 6, maxSpawnTime: 12, hp: 2 },
      { type: 'cargo', count: 1 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 3, speed: 70, shotInterval: 1.0, minSpawnTime: 22, maxSpawnTime: 28, hp: 2 },
      { type: 'bomber', count: 1, nightmare: true },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
    ],
    storytext: story`
      Space Command sent a follow-up directive. We replied with a screenshot of the first directive in the trash folder.

      They did not find this charming. They are sending marshals. Space Command marshals. The cool kind, with badges and ego.

      The crew is taking sides. Or, rather, the three remaining crew members are taking sides. Dr. Penn abstained, on scientific grounds. The vote was 1–1. The cat broke the tie by knocking the directive off my desk. Motion carried: "yeah, screw 'em." The cat is, technically, the deciding vote in our internal politics. This is fine.

      Now, those two Mulligans. Dr. Penn has them wired together in her lab, facing each other. She says one hourglass moves a ship back a few minutes. Two of them can move something much further, and sideways, into another timeline. Not a ship. Not a person. She tried a sandwich, and it came back as an invoice. Money, though. Money goes through fine.

      So there's a new door: PAY IT BACKWARD. If you meet an unfortunate end, it sends space bucks to a Captain who hasn't yet. You. Earlier. Elsewhere. I asked who pays us back. She said, "Who do you think paid for the hourglass?"

      One more thing. All that tinkering made another door. We didn't build it. It wasn't there yesterday, and the wall it's on wasn't there either. It says DO NOT OPEN. EVER. There is also a price on it. I don't know which part worries me more.
    `,
    storytextAgain: story`
      Space Command sent a follow-up directive. We replied with a screenshot of the first directive in the trash folder.

      They did not find this charming. They are sending marshals. Space Command marshals. The cool kind, with badges and ego.

      The crew is taking sides. Or, rather, the three remaining crew members are taking sides. Dr. Penn abstained, on scientific grounds. The vote was 1–1. The cat broke the tie by knocking the directive off my desk. Motion carried: "yeah, screw 'em." The cat is, technically, the deciding vote in our internal politics. This is fine.

      Now, those two Mulligans. Dr. Penn wired them together and worked out how to send money into another timeline. Then she went to build a room for it, and stood in the doorway of PAY IT BACKWARD for a while. "Oh," she said. "I've already done it." We know where your money came from now, Captain. You died for it. Thank you. I'm sorry. It's a good room.

      One more thing. All that tinkering made another door. We didn't build it, and this time I checked. It says DO NOT OPEN. EVER. There is also a price on it. I don't know which part worries me more.
    `,
    storytextPortal: story`
      One more thing. All that tinkering made another door. We didn't build it. It says DO NOT OPEN. EVER. It's already open. There's a very small ship in there, shooting very small rocks, and it doesn't seem to be getting to the end of them. I waved. I think it waved back.
    `,
  },

  {
    id: 23,
    title: 'Level 23: Marshals',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'stealth', count: 2 },
      { type: 'enemy', count: 3, speed: 75, shotInterval: 0.9, minSpawnTime: 6, maxSpawnTime: 12, hp: 2 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'stealth', count: 2, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'stealth', count: 1, nightmare: true },
      { type: 'bomber', count: 1, minSpawnTime: 10, maxSpawnTime: 14, nightmare: true },
      { type: 'enemy', count: 1, speed: 75, shotInterval: 0.9, minSpawnTime: 10, maxSpawnTime: 14, hp: 2, nightmare: true },
    ],
    storytext: story`
      Marshals are here. They came with stealth ships, because of course they did. Cloaks engage between shots. You'll see a flash, then nothing. Then more flashes. It's like fighting a bad ringtone.

      Aim where they were a second ago. Pretend it's archery. With trauma.
    `,
  },

  {
    id: 24,
    title: 'Level 24: The Vanguard',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'stealth', count: 2 },
      { type: 'bomber', count: 1 },
      { type: 'enemy', count: 4, speed: 80, shotInterval: 0.8, minSpawnTime: 5, maxSpawnTime: 10, hp: 2 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 4, speed: 80, shotInterval: 0.8, minSpawnTime: 22, maxSpawnTime: 28, hp: 2 },
      { type: 'large', count: 2, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'enemy', count: 4, speed: 80, shotInterval: 0.8, minSpawnTime: 40, maxSpawnTime: 46, hp: 2 },
      { type: 'stealth', count: 1, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
      { type: 'bomber', count: 1, minSpawnTime: 10, maxSpawnTime: 14, nightmare: true },
      { type: 'enemy', count: 2, speed: 80, shotInterval: 0.8, minSpawnTime: 10, maxSpawnTime: 16, hp: 2, nightmare: true },
    ],
    storytext: story`
      Marshals retreated. Marshals don't retreat. They're coming back with friends.

      Dr. Penn identified one of their ships from an old archive — it belonged to the Inquisitor's office. We don't have an Inquisitor's office. Or we shouldn't. Or we used to. The records are weird about it.

      The vanguard incoming travels in formation. They believe formation is sacred. Their hymn, if you pick up the transmission, is just the word "compliance" sung at different pitches.
    `,
  },

  {
    id: 25,
    title: 'Level 25: The Inquisitor',
    spawn: [
      { type: 'large', count: 2 }, // swallowed along with the ship
      // Her cathedral swallows the ship, and she brings no escort: INQUISITOR.
      { type: 'boss', name: 'inquisitor', minSpawnTime: 3, maxSpawnTime: 6, hp: 60, minCoins: 50, maxCoins: 80, minPlatinum: 12, maxPlatinum: 18, minDilithium: 1, maxDilithium: 3 },
      { type: 'large', count: 1, nightmare: true },
      { type: 'medium', count: 2, nightmare: true },
    ],
    storytext: story`
      Boss fight. The Inquisitor's flagship is shaped like a cathedral. In space. With gargoyles. The gargoyles have guns. She's not here to shoot you, Captain. She's here to take you into CUSTODY. The doors open, you go in, you don't come out.

      She delivered a sermon over open comms about "the holiness of the audit." It was eleven minutes long. It rhymed in places.

      Dr. Penn says it swallows rocks along with the prisoners, and nobody has ever checked what that does to its digestion. If you wake up inside: break the gargoyles. Everything bounces in there, so let the rocks help. Purple ones help the most.
    `,
  },

  {
    id: 26,
    title: 'Level 26: Wanted',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'large', count: 1, minSpawnTime: 12, maxSpawnTime: 18 }, // rifts in
      { type: 'enemy', count: 4, speed: 80, shotInterval: 0.9, minSpawnTime: 4, maxSpawnTime: 10, hp: 2 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 4, speed: 80, shotInterval: 0.9, minSpawnTime: 22, maxSpawnTime: 28, hp: 2 },
      { type: 'large', count: 3, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'enemy', count: 4, speed: 80, shotInterval: 0.9, minSpawnTime: 40, maxSpawnTime: 46, hp: 2 },
      { type: 'dangerous', count: 1, nightmare: true },
      { type: 'bomber', count: 1, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
    ],
    storytext: story`
      Nobody has ever broken out of the Inquisitor's cathedral. You broke out by breaking the cathedral. We pulled SO much dilithium out of the wreckage. ♦♦♦♦ Also: hymnals. Hundreds of them. The crew is using them as drink coasters.

      Dr. Penn kept a piece of the wall. You remember the walls. Everything bounced off them, including you. She's worked out how to wrap one around the Rusty Lemon, and there's a new door in the upgrade bay. It takes a hit so you don't have to. Then it's gone until you're back here, or until you explode. She calls that "a maintenance schedule."

      We are now, officially, fugitives. Space Command has put a bounty on the station. I am offended by how small it is.

      Running dark now. No transponder. No friendlies. The cat says it's "vibe-good." I don't know what that means but I'm taking it. Bounty hunters incoming. Most of them are bad at their jobs. Most. Not all.
    `,
  },

  {
    id: 27,
    title: 'Level 27: The Underground',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'salvage', count: 2, message: 'Patrol log, final entry: "Route 7 coordinates do not match the charts. Requesting clarification." Clarification received 4 minutes later. Log ends.' },
      { type: 'civilian', count: 1, reward: 100 },
      { type: 'stealth', count: 1 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'stealth', count: 1, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'large', count: 2, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'stealth', count: 1, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'mine', count: 2, nightmare: true },
      { type: 'stealth', count: 1, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
      { type: 'enemy', count: 3, speed: 80, shotInterval: 0.9, minSpawnTime: 8, maxSpawnTime: 16, hp: 2, nightmare: true },
    ],
    storytext: story`
      A contact reached out on a dead channel. Name: Vex. Used to be Space Command Intelligence. Quit when her job started feeling like "homework for an evil child."

      We're meeting her in the void zone three sectors out. Her ship looks like a pile of old refrigerators, which is reassuring — nobody fakes a pile of refrigerators.

      Salvage drifting nearby — old Space Command patrol craft. Wrecks of ships that "went missing." Officially. Unofficially: ships that asked the wrong question. Collect what you can while she briefs us.
    `,
  },

  {
    id: 28,
    title: 'Level 28: Off the Grid',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'large', count: 1, minSpawnTime: 10, maxSpawnTime: 16 }, // rifts in
      { type: 'dangerous', count: 2 },
      { type: 'mine', count: 4 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'stealth', count: 2, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'large', count: 3, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'stealth', count: 2, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'mine', count: 2, nightmare: true },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
      { type: 'enemy', count: 2, speed: 80, shotInterval: 0.9, minSpawnTime: 10, maxSpawnTime: 16, hp: 2, nightmare: true },
    ],
    storytext: story`
      Vex says the warp tunnel sabotage isn't Acquisitions Inc. It's not the Inquisitor. It's something OLDER. Something Space Command has known about for a hundred years and quietly fed.

      Fed it WHAT, you ask. That's the part she didn't want to say out loud.

      We're heading into a sector Command deleted from the maps. Literally deleted. There used to be a star system here. There is now an absence where a star system was. The path is mined. Not "watch out for mines," more like, "the mines have a homeowners association." Thread carefully.

      Dr. Penn scanned one. It's solid nopium with a fuse in it. The exit won't open while there's a single one left, earplugs or not. She says a mine is the purest form of "no" there is.
    `,
  },

  {
    id: 29,
    title: 'Level 29: The Setup',
    spawn: [
      { type: 'large', count: 3 },
      { type: 'fragile', count: 2, minSpawnTime: 6, maxSpawnTime: 10 }, // rifts in
      { type: 'bomber', count: 1 },
      { type: 'enemy', count: 4, speed: 80, shotInterval: 0.9, minSpawnTime: 4, maxSpawnTime: 10, hp: 2 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 4, speed: 80, shotInterval: 0.9, minSpawnTime: 22, maxSpawnTime: 28, hp: 2 },
      { type: 'large', count: 3, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'enemy', count: 4, speed: 80, shotInterval: 0.9, minSpawnTime: 40, maxSpawnTime: 46, hp: 2 },
      { type: 'bomber', count: 1, minSpawnTime: 10, maxSpawnTime: 14, nightmare: true },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
      { type: 'enemy', count: 1, speed: 80, shotInterval: 0.9, minSpawnTime: 8, maxSpawnTime: 12, hp: 2, nightmare: true },
    ],
    storytext: story`
      We made it through. The absence-where-a-star-system-was is beautiful and very, very wrong. Dr. Penn has gone quiet. Dr. Penn does not go quiet.

      Then: ambush. We were set up. Vex is dead. I'm sorry, Captain — there's no good way to say that. She got off one transmission before they hit her: an Admiral's flag.

      Space Command sent a top brass to silence us PERSONALLY. His name is Admiral Maxim. He's the kind of man who'd give a speech at his own funeral. To preempt the criticism. He's coming. Be ready.
    `,
  },

  {
    id: 30,
    title: 'Level 30: Admiral Maxim',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'boss', name: 'maxim', minSpawnTime: 3, maxSpawnTime: 5, hp: 180, size: 210, minCoins: 60, maxCoins: 100, minPlatinum: 15, maxPlatinum: 22, minDilithium: 2, maxDilithium: 4 },
      { type: 'large', count: 1, nightmare: true },
      { type: 'comet', count: 1, nightmare: true },
    ],
    storytext: story`
      You held the line. Vex's last data packet got through to our buffer. It's still decrypting. The cat is helping. The cat is unhelpful but enthusiastic.

      The packet wasn't all she sent. Before they got her, Vex stole the command codes for Maxim's entire fleet, loaded them into beacons and scattered them across this sector. Fly through one and his ships turn on him. Not for long. He'll change the password. But she sent a LOT of beacons.

      Admiral Maxim's flagship is on approach. He gave a forty-minute pre-battle speech. We muted it after eight. The cat lasted twelve, for the record.

      The flagship is called "The Necessary Order." Subtle. Our guns will barely scratch it. His fleet's guns are another matter. They do exactly what he says, even if he's standing in the way.

      They WANT us to swing first. So swing first.
    `,
  },

  // ===================== ACT IV — GOING ROGUE =====================

  {
    id: 31,
    title: 'Level 31: Beyond the Map',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'large', count: 1, minSpawnTime: 10, maxSpawnTime: 16 }, // rifts in
      { type: 'comet', count: 2 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'comet', count: 2, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'large', count: 3, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'comet', count: 2, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'stealth', count: 1, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
      { type: 'drone', count: 6, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
    ],
    storytext: story`
      The Necessary Order is wreckage. Maxim's escape pod jettisoned and was immediately hit by his own debris. The universe has a sense of humor, and it's a mean one.

      Vex's data is decrypted. Captain. Sit down for this. The warp tunnel sabotage started over a century ago. Not as a war. As a CONTAINMENT. Something out beyond the rim was eating ships. Space Command built warp tunnels to feed it ships on purpose. Sacrificial.

      The more we lost, the more it slept. Until it stopped sleeping.

      There's an invoice in there, too. Nopium, four million tons, "for application to rocks." It was never natural, Captain. Command put it there, so the exit would stay shut until the job was finished. Or the captain was.

      We're going past the rim. Out where the maps say "here be a polite request to please not."
    `,
  },

  {
    id: 32,
    title: 'Level 32: First Contact (For Real This Time)',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'drone', count: 8 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'drone', count: 8, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'large', count: 2, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'drone', count: 8, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'shielded', count: 1, nightmare: true },
      { type: 'comet', count: 1, nightmare: true },
      { type: 'drone', count: 4, minSpawnTime: 10, maxSpawnTime: 14, nightmare: true },
    ],
    storytext: story`
      Were those COMETS? Those were comets. Nobody ordered comets. Real fast. Real cold. They don't come from anywhere — they just appear in our scope and then they're past us. I've asked Dr. Penn three times if she saw them too. The edge of space is acting weird. Or we're acting weird. Hard to tell. She did catch a bit of the tail in a jar. It's nopium, and it isn't muttering. It's screaming. That's why the exit wouldn't open until they were gone.

      Now: remember the little things the Hollow spat out? There are hundreds of them out here. They don't respond to hails. They don't broadcast a transponder. They don't make sense.

      Dr. Penn is calling them "the Hollows," after the mining vessel. She thinks they're the same... thing. She thinks the mining vessel was a baby. She used the word "baby." She seemed unbothered by the word "baby."
    `,
  },

  {
    id: 33,
    title: 'Level 33: Weird Tech',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'shielded', count: 1 },
      { type: 'shielded', count: 1, minSpawnTime: 10, maxSpawnTime: 16 }, // rifts in
      { type: 'drone', count: 6 },
      { type: 'shielded', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'drone', count: 6, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'shielded', count: 2, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'drone', count: 6, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'shielded', count: 1, nightmare: true },
      { type: 'drone', count: 4, minSpawnTime: 10, maxSpawnTime: 14, nightmare: true },
      { type: 'doppel', count: 1, minSpawnTime: 14, maxSpawnTime: 18, nightmare: true },
    ],
    storytext: story`
      The Hollows died easy. Before one died, it transmitted a single packet. It was a star map. It was OUR star map. The one we use. With one star circled.

      It's our home system.

      Their bigger rocks have SHIELDS. Soap bubbles, same as the one in our upgrade bay. Dr. Penn held the two readings side by side and stopped talking. It's not similar. It's the SAME. Command didn't invent that cathedral wall, Captain. They took it from whoever lives out here.

      Also, theirs grow back. Ours doesn't. I have filed a complaint.
    `,
  },

  {
    id: 34,
    title: 'Level 34: The Whisper Network',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'plasmacloud', count: 3 },
      { type: 'drone', count: 6 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'drone', count: 6, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'large', count: 2, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'drone', count: 6, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'fragile', count: 1, nightmare: true },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
      { type: 'drone', count: 2, minSpawnTime: 10, maxSpawnTime: 14, nightmare: true },
    ],
    storytext: story`
      The shielded rocks were hiding... eggs, I guess? Sacs? Big translucent ones full of more drones. We're calling them eggs because nobody wants to call them anything else.

      This is a nursery, Captain. We are deep inside someone's nursery.

      Plasma clouds drifting through the sector now. We don't know what they'll do to you. Or to your ship. Dr. Penn has guesses. None of her guesses are good. Be careful.

      Also: comms are picking up whispers. Old voices. Captain Chen's voice. Captain Lopez's voice. Names I haven't said out loud in years. Saying my name.
    `,
  },

  {
    id: 35,
    title: 'Level 35: Almost Out',
    spawn: [
      { type: 'drone', count: 4 },
      { type: 'shielded', count: 2 },
      { type: 'boss', name: 'queen', lure: true, hp: 150, minCoins: 70, maxCoins: 120, minPlatinum: 18, maxPlatinum: 28, minDilithium: 3, maxDilithium: 6 },
      { type: 'shielded', count: 1, nightmare: true },
      { type: 'drone', count: 3, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
    ],
    storytext: story`
      Dr. Penn says we're close to the source. The actual thing. The big one. The one Space Command's been feeding for a hundred years.

      The Queen is here.

      Except she isn't. Scopes show some rocks, a few Hollows and nothing else. The whispers have stopped too. Dr. Penn says that's worse. I have decided it's better.

      So: clear the sector, take the exit, touch nothing. The exit reading is already strong and we haven't even opened one yet. How convenient! I love it when things are convenient.
    `,
  },

  {
    id: 36,
    title: 'Level 36: The Recording',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'large', count: 1, minSpawnTime: 12, maxSpawnTime: 18 }, // rifts in
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14 }, // after the transmitter; they jam the exit
      { type: 'salvage', count: 3, message: 'Recording 4,112 of 9,880: "Seal the tunnel behind them. Nobody needs to know." Speaker: you. Date: before you were born.' },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'stealth', count: 2, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'large', count: 3, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'stealth', count: 2, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'drone', count: 3, nightmare: true },
      { type: 'stealth', count: 1, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
      { type: 'doppel', count: 1, minSpawnTime: 16, maxSpawnTime: 20, nightmare: true },
    ],
    storytext: story`
      The Queen is gone. Not dead. Gone. She opened a door, held it for us, and took the children home. The crew was silent for a long time afterward.

      She left us the transmitter. A Space Command transmitter. Ancient. Still active. For a hundred years it told her what to eat. It told her in YOUR VOICE.

      We pulled the transmitter apart. The audio archive is... extensive. Decades of recordings. Coordinates. Orders. Sacrificial routes for warp tunnels. All in your voice, going back further than you've been alive.

      Remember that Wrangler log with the 97% voice match? The other 3% was static.

      Dr. Penn has a theory. She says you're not going to like it. The cat agrees. The theory has the word "clone" in it, and not in a fun science-fair way.

      Command wants its transmitter back, by the way. It hasn't asked. It's sent cloaked ships to not ask. You won't see them, but the exit will know they're there. Nothing says no like a marshal.

      One more thing. There's a new door on the station. We didn't build it. It's warm in there, something is chirping, and the cat has moved in.
    `,
  },

  {
    id: 37,
    title: 'Level 37: Lookalike',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'doppel', count: 1 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'drone', count: 4, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'large', count: 2, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'drone', count: 4, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'drone', count: 3, minSpawnTime: 6, maxSpawnTime: 10, nightmare: true },
      { type: 'doppel', count: 1, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
    ],
    storytext: story`
      We finished cutting open the wrecks from the last sweep. Space Command patrol craft, every one. And in every one... all the captains, Captain. The ones who came before. Chen. Lopez. The ones I stopped naming. Their black boxes are intact.

      Different names on the uniforms. Same voice. They all sound like you. They all WERE you. Command has been running the same captain on a loop for a century, sacrificing them one at a time.

      And now there's a ship out there. It's a Rusty Lemon. It's YOUR ship. Reading our transponder. Flying our profile. Painted with our hull damage. Dr. Penn says Command must've had backup copies. "In case of mission failure." We are, evidently, mission failure.
    `,
  },

  {
    id: 38,
    title: 'Level 38: Stockpile',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'doppel', count: 2 },
      { type: 'drone', count: 4 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'drone', count: 4, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'large', count: 2, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'drone', count: 4, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'shielded', count: 1, nightmare: true },
      { type: 'comet', count: 1, nightmare: true },
      { type: 'doppel', count: 1, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
    ],
    storytext: story`
      You destroyed the lookalike. It exploded the same way you would. The crew is unsettled. So am I. The cat is unaffected — the cat continues to be the only consistent thing in our lives.

      Now two more of you are coming in through a service warp tunnel that, officially, doesn't exist.

      Unofficially: it's a CATAPULT. Space Command has a captain catapult, Captain. They've been launching versions of you into space for a hundred years to keep the Queen fed. She never asked. Nobody asked her either. The Hollows out here still have little transmitters bolted on, by the way. Same voice. We are going to find that catapult, and we are going to do something rude to it.
    `,
  },

  {
    id: 39,
    title: 'Level 39: The Door',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'shielded', count: 1 },
      { type: 'shielded', count: 1, minSpawnTime: 8, maxSpawnTime: 14 }, // rifts in
      { type: 'doppel', count: 1 },
      { type: 'plasmacloud', count: 2 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'doppel', count: 1, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'large', count: 2, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'doppel', count: 1, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
      { type: 'doppel', count: 1, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
    ],
    storytext: story`
      Doppels down. The drones are getting clever, by the way. I think they're LEARNING. From the doppels. From us.

      We found the catapult facility. It's defended by a "research station." That's an air-quotes "research station." There is no research.

      There is a door. The door leads somewhere worse. Get us in.
    `,
  },

  {
    id: 40,
    title: 'Level 40: Yourself',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'boss', name: 'original', hp: 160, size: 14, minSpawnTime: 2, maxSpawnTime: 3, minCoins: 80, maxCoins: 140, minPlatinum: 20, maxPlatinum: 35, minDilithium: 4, maxDilithium: 8 },
      { type: 'drone', count: 3 },
      { type: 'large', count: 1, nightmare: true },
      { type: 'drone', count: 2, nightmare: true },
    ],
    storytext: story`
      You're through. The facility is yours. The schematic has a single name on it, repeated in every directory, every file, every backup: yours. With a number after it. The number is in the four digits, Captain. We are not the original. We are not even close.

      The Original is in there. The first Captain. The one they've been printing for a century. Still alive. Still flying. Wired into the facility like a man who's forgotten what an outside is.

      He's flying out to meet us. He knows what we are. He knows what we know. He's smiling. I can see it from here. He is SMILING. Be quick.
    `,
  },

  // ===================== ACT V — ENDGAME =====================

  {
    id: 41,
    title: 'Level 41: After the Funeral',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'large', count: 1, minSpawnTime: 10, maxSpawnTime: 16 }, // rifts in
      { type: 'comet', count: 2 },
      { type: 'salvage', count: 2, message: 'Personal log, unsent: "If you are reading this, you are me. Sorry about the ship. Look after the cat."' },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'comet', count: 2, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'large', count: 3, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'comet', count: 2, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'comet', count: 2, nightmare: true },
      { type: 'stealth', count: 2, minSpawnTime: 6, maxSpawnTime: 12, nightmare: true },
      { type: 'drone', count: 4, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
    ],
    storytext: story`
      He's gone. The Original is gone. He went easy at the end — almost like he wanted to. His last transmission was three words: "thank you, finally."

      We held a funeral. For all of you. For the Captain we're standing in for. The crew read every name out of the archive. It took six hours. The cat sat through the whole thing. The cat understood, somehow.

      Space Command's leadership wants a meeting. They're begging. They're terrified. We're not meeting. We're BROADCASTING. Every recording, every coordinate, every receipt. To everyone.

      It'll take twenty-four hours to upload. Twenty-four hours of holding the station. You ready, Captain?
    `,
  },

  {
    id: 42,
    title: 'Level 42: The Last Captain Standing',
    spawn: [
      { type: 'large', count: 3 },
      { type: 'fragile', count: 1 },
      { type: 'fragile', count: 1, minSpawnTime: 8, maxSpawnTime: 14 }, // rifts in
      { type: 'enemy', count: 5, speed: 85, shotInterval: 0.8, minSpawnTime: 4, maxSpawnTime: 10, hp: 2 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 5, speed: 85, shotInterval: 0.8, minSpawnTime: 22, maxSpawnTime: 28, hp: 2 },
      { type: 'large', count: 3, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'enemy', count: 5, speed: 85, shotInterval: 0.8, minSpawnTime: 40, maxSpawnTime: 46, hp: 2 },
      { type: 'bomber', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
      { type: 'enemy', count: 2, speed: 85, shotInterval: 0.8, minSpawnTime: 10, maxSpawnTime: 16, hp: 2, nightmare: true },
    ],
    storytext: story`
      They're coming with everything. Space Command's last reserves. Volunteers. Conscripts. A guy who I think is just lost. Lots of ships.

      The upload is at 4%. Hold the line.
    `,
  },

  {
    id: 43,
    title: 'Level 43: Operation: Bad Idea',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'bomber', count: 3 },
      { type: 'stealth', count: 2 },
      { type: 'enemy', count: 4, speed: 80, shotInterval: 0.9, minSpawnTime: 5, maxSpawnTime: 12, hp: 2 },
      { type: 'large', count: 2, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 4, speed: 80, shotInterval: 0.9, minSpawnTime: 22, maxSpawnTime: 28, hp: 2 },
      { type: 'large', count: 2, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'bomber', count: 3, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'stealth', count: 2, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'dangerous', count: 2, nightmare: true },
      { type: 'stealth', count: 1, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
      { type: 'bomber', count: 1, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
    ],
    storytext: story`
      Wave one held. Upload at 14%. Engineering is welding things to other things. Some of those things needed to remain unwelded. We'll see how that goes.

      Space Command just rolled out a new strategy. We're calling it "Operation: Bad Idea" because that's what their internal memo called it. They accidentally CC'd us. I'm not making that up.

      The plan is "everything, all at once, until they break." It's working a little. Don't break. Upload at 27%.
    `,
  },

  {
    id: 44,
    title: 'Level 44: The Edge of Forever',
    spawn: [
      { type: 'large', count: 3 },
      { type: 'dangerous', count: 1 },
      { type: 'dangerous', count: 1, minSpawnTime: 10, maxSpawnTime: 15 }, // rifts in
      { type: 'fragile', count: 1 },
      { type: 'bomber', count: 2 },
      { type: 'enemy', count: 5, speed: 90, shotInterval: 0.8, minSpawnTime: 4, maxSpawnTime: 10, hp: 2 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 5, speed: 90, shotInterval: 0.8, minSpawnTime: 22, maxSpawnTime: 28, hp: 2 },
      { type: 'large', count: 3, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'bomber', count: 2, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'enemy', count: 3, speed: 90, shotInterval: 0.8, minSpawnTime: 40, maxSpawnTime: 46, hp: 2 },
      { type: 'blackhole', count: 1, nightmare: true },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
      { type: 'enemy', count: 2, speed: 90, shotInterval: 0.8, minSpawnTime: 10, maxSpawnTime: 16, hp: 2, nightmare: true },
    ],
    storytext: story`
      Wave two held. Upload at 41%. The plant on my desk just bloomed for the first time in eight years. I'm taking that as a sign.

      The sign is, I think, "you are dying and your plant is concerned for you." But I'm taking it as a good sign. Choice is a thing you can do.

      Upload at 58%. Space Command comms are panicking. They're trying to JAM us, which doesn't work — the signal is already out there, bouncing off relays — but they don't know that, and watching them try is honestly therapeutic. New wave inbound. Mixed everything.
    `,
  },

  {
    id: 45,
    title: 'Level 45: The Architect',
    // Alone: he is the level. Rocks would only end up inside his walls.
    spawn: [
      { type: 'boss', name: 'architect', hp: 100, minSpawnTime: 2, maxSpawnTime: 3, minCoins: 130, maxCoins: 220, minPlatinum: 32, maxPlatinum: 55, minDilithium: 8, maxDilithium: 16 },
      // NIGHTMARE CAMPAIGN: more of his crew in every room instead (DREADNOUGHT.squads in config.js).
    ],
    storytext: story`
      Wave three held. Upload at 73%. The cat caught a mouse. The mouse is suing. There is, somehow, still bureaucracy.

      Long-range sensors picking up something. Big. Old. Older than the Queen. It's called "The Architect."

      Remember when I said Command built the warp tunnels? I was wrong. The Architect built them. Command just inherited the keys. It lives in its own ship, and the ship is the size of a city. We can't shoot down a city. I asked Engineering. Engineering laughed until they had to sit down.

      But a city needs a power plant, and this one has a front door. Go in. Find the reactor. Break it. Don't touch the walls. Then come out again, faster than you went in.

      The Architect also designed the captain catapult. It designed the Queen's feeding cycle. It is, technically, your CREATOR, Captain. So this is going to be a weird family dinner.
    `,
  },

  {
    id: 46,
    title: 'Level 46: Empty Stars',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'comet', count: 3 },
      { type: 'comet', count: 2, nightmare: true },
      { type: 'shielded', count: 1, nightmare: true },
      { type: 'doppel', count: 2, minSpawnTime: 10, maxSpawnTime: 16, nightmare: true },
    ],
    storytext: story`
      The Architect is dead. It died slowly. It used its dying breath to deliver a lecture on intergenerational responsibility. We muted it.

      Upload at 96%. Space Command has gone DARK. No new ships incoming. No comms. No nothing.

      This is either "they've surrendered" or "they're cooking something." I have not lived this long by guessing the first option. Quiet patrol. Stay alert.
    `,
  },

  {
    id: 47,
    title: 'Level 47: Burn the Maps',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'large', count: 1, minSpawnTime: 8, maxSpawnTime: 12 }, // rifts in
      { type: 'fragile', count: 2 },
      { type: 'dangerous', count: 1 },
      { type: 'dangerous', count: 1, minSpawnTime: 14, maxSpawnTime: 20 }, // rifts in
      { type: 'mine', count: 4 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 4, speed: 85, shotInterval: 0.8, minSpawnTime: 22, maxSpawnTime: 28, hp: 2 },
      { type: 'large', count: 3, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'enemy', count: 4, speed: 85, shotInterval: 0.8, minSpawnTime: 40, maxSpawnTime: 46, hp: 2 },
      { type: 'mine', count: 2, nightmare: true },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
      { type: 'drone', count: 4, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
    ],
    storytext: story`
      Upload at 100%. The truth is out there. Officially. Publicly. Forever. The response is starting. Whole star systems are revolting. The cat is, somehow, on the news. The cat is now famous. I don't understand the universe.

      Space Command's last card was the warp tunnels themselves. They're COLLAPSING them. On purpose. Cutting Command off from itself so the truth can't spread further.

      It won't work — the data is already out — but it WILL strand a lot of innocent people. Our nearby tunnels are unstable. Mined, even. Their mines, this time. Clear a path. We have somewhere to be.
    `,
  },

  {
    id: 48,
    title: 'Level 48: Bring Everything',
    spawn: [
      { type: 'large', count: 3 },
      { type: 'bomber', count: 3 },
      { type: 'stealth', count: 2 },
      { type: 'enemy', count: 6, speed: 85, shotInterval: 0.7, minSpawnTime: 3, maxSpawnTime: 8, hp: 2 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'enemy', count: 6, speed: 85, shotInterval: 0.7, minSpawnTime: 22, maxSpawnTime: 28, hp: 2 },
      { type: 'large', count: 3, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'bomber', count: 3, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'stealth', count: 2, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'fragile', count: 2, nightmare: true },
      { type: 'bomber', count: 1, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
      { type: 'stealth', count: 1, minSpawnTime: 8, maxSpawnTime: 12, nightmare: true },
      { type: 'enemy', count: 2, speed: 85, shotInterval: 0.7, minSpawnTime: 8, maxSpawnTime: 14, hp: 2, nightmare: true },
    ],
    storytext: story`
      Path is clear. We have one warp tunnel left, and it points exactly where we need to go: Space Command's last bastion. The capital. The fortress. The big shiny one with the spires.

      Command's elite guard is here to meet us. They're actually pretty good. I want to say "they're the best they have left," but, like, they ARE the best they have left, and that's on us.

      Dr. Penn made cookies. Dr. Penn does not bake. The cookies are concerning. Eat one for luck.
    `,
  },

  {
    id: 49,
    title: 'Level 49: The Long Approach',
    spawn: [
      { type: 'large', count: 2 },
      { type: 'large', count: 1, minSpawnTime: 10, maxSpawnTime: 16 }, // rifts in
      { type: 'doppel', count: 2 },
      { type: 'shielded', count: 2 },
      { type: 'drone', count: 6 },
      { type: 'large', count: 3, minSpawnTime: 18, maxSpawnTime: 22 }, // wave 2
      { type: 'doppel', count: 2, minSpawnTime: 22, maxSpawnTime: 28 },
      { type: 'large', count: 3, minSpawnTime: 36, maxSpawnTime: 40 }, // wave 3
      { type: 'doppel', count: 2, minSpawnTime: 40, maxSpawnTime: 46 },
      { type: 'comet', count: 1, nightmare: true },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
      { type: 'doppel', count: 1, minSpawnTime: 12, maxSpawnTime: 16, nightmare: true },
    ],
    storytext: story`
      Elite guard: down. Cookies: surprisingly OK. The Council has issued a formal apology. It's 11,000 pages long. Most of them are passive voice.

      We're going anyway. Approach to the capital. Auto-defenses are firing on us already.

      There's also... more of you out here. They had a stockpile after all. A bigger one. Command staff is reportedly evacuating. Their escape pods are gold-plated. I'm not making that up either. The gold-plating is in the budget under "morale."
    `,
  },

  {
    id: 50,
    title: 'Level 50: The Truth',
    spawn: [
      { type: 'large', count: 3 },
      { type: 'shielded', count: 2 },
      { type: 'doppel', count: 2 },
      { type: 'bomber', count: 2 },
      { type: 'drone', count: 8 },
      { type: 'boss', name: 'truth', last: true, minSpawnTime: 3, maxSpawnTime: 4, hp: 72, size: 75, minCoins: 120, maxCoins: 200, minPlatinum: 40, maxPlatinum: 60, minDilithium: 12, maxDilithium: 20 },
      { type: 'fragile', count: 1, nightmare: true },
      { type: 'stealth', count: 2, minSpawnTime: 8, maxSpawnTime: 14, nightmare: true },
      { type: 'doppel', count: 1, minSpawnTime: 14, maxSpawnTime: 18, nightmare: true },
    ],
    storytext: story`
      You're through the perimeter. The capital is below you. Inside it, the High Council. Inside them, in a vault, the original recording. The first time YOU were ever made.

      Dr. Penn identified the consciousness in that recording. She has a name for you. A real name. Not "Captain." She says you can have it back. After. If there's an after.

      Final wave, Captain. The Council's last machine is rising from the capital — the Truth Engine. It's the thing that wrote your story for a hundred years. It's the thing that decided who you were and why.

      It's defended by everything they have left. Including the last few of you. They printed extras for this exact moment.

      The crew is on the line, all three of them. Even the cat. The cat says, and I quote: "go."
    `,
  },
];

// =============================================================
// Shown at the dock after L50, instead of a level's story
// (src/ending.js).
// =============================================================
export const ENDGAME_TEXT = story`
  It's done.

  The Truth Engine is dust. The Council is in custody — actual custody, the kind with rules. The warp tunnels are coming back online, one by one, the right way this time. Free.

  You carried the recording out of there yourself. Dr. Penn only had to listen once. Then she handed you the name. Your name. The first one, before any of this.

  You're docking now, Captain. The bay doors are open. The whole crew is there. All three of them. Four, counting the cat. The cat is wearing a tiny medal that Engineering welded together out of dilithium shavings. The N on the hull is still backwards.

  Welcome home.

  — Ensign Dobbs. Still an Ensign. There was nobody left to promote me.
`;

// =============================================================
// Dev sandbox level. Press Shift+0 on the title screen to start a
// new game here (START always begins at L1). Populate spawn[] with
// whatever entities you're testing; it's expected to change often.
// Never counts toward the campaign — completing it drops straight
// into the normal station flow for L1.
// =============================================================
export const LEVEL_ZERO = {
  id: 0,
  title: 'Level 0: Dev Sandbox',
  spawn: [
    // L50's Truth Engine: it bends reality. Break each reality, then shoot the Engine with your past selves.
    // `warps` is the order they come in ('rock', 'still', 'hole'): put the one you're testing first.
    // `start: 'finale'` goes straight to how it ends, and 'boss' to You're the Boss, against made-up flights. Take it out for the whole fight.
    { type: 'boss', name: 'truth', start: 'finale', warps: ['hole', 'still', 'rock'], hp: 72, size: 75, minSpawnTime: 1, maxSpawnTime: 1, minCoins: 20, maxCoins: 30, minPlatinum: 5, maxPlatinum: 8 },
    // The Architect, with a core to suit a ship with no upgrades: fly in through the bow and find the reactor. Shift+K skips ahead.
//    { type: 'boss', name: 'architect', hp: 50, minSpawnTime: 1, maxSpawnTime: 1, minCoins: 20, maxCoins: 30, minPlatinum: 5, maxPlatinum: 8 },
    // The Original: he mirrors you through the printer. Fly him into rocks.
//    { type: 'large', count: 2 },
//    { type: 'drone', count: 3 },
//    { type: 'boss', name: 'original', hp: 120, size: 14, minSpawnTime: 1, maxSpawnTime: 1, minCoins: 5, maxCoins: 10 },
    // The Queen: clear the small rock, and an exit opens.
//    { type: 'small', count: 1 },
//    { type: 'boss', name: 'queen', lure: true, hp: 80, minCoins: 5, maxCoins: 10 },
//    { type: 'massive', count: 2 },
//    { type: 'dangerous', count: 2 },
//    { type: 'doppel', count: 1 },
//    { type: 'enemy', count: 1, speed: 40, shotInterval: 2, minSpawnTime: 2, maxSpawnTime: 4, hp: 1, size: 15, shield: 2, minCoins: 5, maxCoins: 10 },
//    { type: 'boss', name: 'officer', title: 'The Acquisitions Officer', hp: 50, size: 115, minSpawnTime: 1, maxSpawnTime: 1, minCoins: 5, maxCoins: 10 },
    // The Hollow: rocks to eat, and a purple one to feed it.
//    { type: 'boss', name: 'tug', title: 'The Tug', hp: 35, size: 90, minSpawnTime: 1, maxSpawnTime: 1, minCoins: 5, maxCoins: 10 },
//    { type: 'blackhole', count: 1 },
//    { type: 'boss', name: 'jailer', title: 'The Jailer', hp: 60, size: 34, minSpawnTime: 1, maxSpawnTime: 1, minCoins: 5, maxCoins: 10 }, // spare boss: FUTURE.md
//    { type: 'boss', name: 'hollow', title: 'The Hollow', hp: 40, size: 100, minSpawnTime: 1, maxSpawnTime: 1, minCoins: 5, maxCoins: 10, minDilithium: 1, maxDilithium: 1 },
//    { type: 'small', count: 10, minSpawnTime: 8, maxSpawnTime: 12 },
//    { type: 'medium', count: 3, minSpawnTime: 10, maxSpawnTime: 13 },
//    { type: 'fragile', count: 1 },
    // The Wrangler: brings its own tethered herd (default 3 large; `herd: N` to
    // change), plus small rocks as its first whip ammo.
//    { type: 'boss', name: 'wrangler', title: 'The Wrangler', hp: 50, size: 60, minSpawnTime: 1, maxSpawnTime: 1, minCoins: 5, maxCoins: 10 },
//    { type: 'small', count: 3 },
//    { type: 'large', count: 1 },
//    { type: 'mulligan', count: 1, minSpawnTime: 1, maxSpawnTime: 2, minCoins: 12, maxCoins: 18 }, // works on the small and medium rocks above
//    { type: 'shielded', count: 2 },
//    { type: 'enemy', count: 1, shotInterval: 2, minSpawnTime: 2, maxSpawnTime: 3, hp: 2, shield: 'hollow' },
//    { type: 'medium', count: 2, shield: 'mirror' },
//    { type: 'large', count: 2, shield: 'fortress' },
//    { type: 'drone', count: 3, shield: { preset: 'hollow', hp: 1, respawn: 0 } },
//    { type: 'large', count: 2 },
//    { type: 'civilian', count: 2, reward: 50 },
//    { type: 'drone', count: 5 },
//    { type: 'plasmacloud', count: 1, size: 110, speed: 60 },
//    { type: 'salvage', count: 3, message: 'Sandbox data core: this is a test message long enough to wrap onto a second line of the banner.' },
//    { type: 'beacon', count: 1, wave: [{ type: 'enemy', count: 2, hp: 1 }, { type: 'drone', count: 2 }] },

//    { type: 'stealth', count: 3 },
//    { type: 'large', count: 0, maxCoins: 10, maxCoins: 10, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0 },
//    { type: 'small', count: 1, maxCoins: 1, maxCoins: 3, minPlatinum: 0, maxPlatinum: 0, minDilithium: 0, maxDilithium: 0 },
//    { type: 'enemy', count: 1, speed: 60, shotInterval: 1.2, minSpawnTime: 8, maxSpawnTime: 14, hp: 1, maxCoins: 0, maxCoins: 0, minPlatinum: 0, maxPlatinum: 0, minDilithium: 2, maxDilithium: 5 },
//    { type: 'cargo', count: 3, minCoins: 3, maxCoins: 8, minPlatinum: 0, maxPlatinum: 1, minDilithium: 0, maxDilithium: 0 },
//    { type: 'mine', count: 3 },
//    { type: 'comet', count: 2 },
  ],
  storytext: null,
};

export function getLevel(n) {
  if (n === 0) return LEVEL_ZERO;
  if (n <= LEVELS.length) return LEVELS[n - 1];
  // Beyond defined levels: escalate with no story text
  const extra = n - LEVELS.length;
  return {
    id: n,
    title: `Level ${n}: Deep Space`,
    spawn: [{ type: 'large', count: LEVELS[LEVELS.length - 1].spawn[0].count + extra }],
    storytext: null,
  };
}
