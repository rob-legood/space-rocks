# SONGS.md — Music System

All music is procedurally synthesised via the Web Audio API. No audio files are used. The sequencer lives in `src/music.js`.

## Architecture

The music system uses a **look-ahead scheduler** pattern — a `setTimeout` loop wakes up every 30 ms and pre-schedules notes 120 ms ahead using `AudioContext.currentTime`. This is the standard technique for drift-free Web Audio sequencing: the JS clock (setTimeout) handles coarse timing, the audio clock handles sample-accurate note placement.

Each note is a short-lived oscillator + gain envelope node, created on demand and discarded after it plays. There is no long-running oscillator kept alive.

A single master gain node (`_bus`) sits between all note nodes and the destination. This can be used for global music volume control.

### Public API (`src/music.js`)

| Function          | Description                                             |
|-------------------|---------------------------------------------------------|
| `playMusic(name)` | Start a named track; no-ops if already on that track   |
| `stopMusic()`     | Stop the scheduler immediately (notes already scheduled will play out naturally) |
| `hasTrack(name)`  | True if `name` is in `TRACKS`                           |
| `currentMusic()`  | The name of the track playing, or null                 |
| `musicClock(name)` | `{ time, beat, bar }` in seconds, for things that move in time with a track, and `seek(time)` to move the track. Null if it isn't playing, has no `beat`, or there's no sound |

**Groups.** Tracks that share a `group` (versions of one piece with the same number of steps; the tempo may differ) swap without losing their place, so one piece can gain and lose layers. `beat` (steps) and `bar` (beats) are only needed by `musicClock()`.

**Boss tracks.** Each `BOSS.roster` entry in `src/config.js` names a track (`bossWrangler`, `bossHollow`, … `bossTruth`), and a phase can name another. A boss whose track isn't written yet plays `enemy`. Add a track to `TRACKS` under the roster's name and the game plays it for that boss's fight with no other change (`_combatMusic()` in `game.js`). A boss can also change its own `music` and emit a `music` event; `silence` is an empty track for when it wants quiet. A `peaceful` boss's `exitMusic` plays over the open exit in place of `victory`.

### Adding a new track

1. Add a `name: { stepTime, steps[] }` entry to `TRACKS` in `src/music.js`.
2. `stepTime` — seconds per step (e.g. `0.25` = 120 BPM eighth notes).
3. `steps` — array of step entries, looped continuously. Each step is an array of note tuples `[freq, dur, vol, type]`. An empty array `[]` is a rest.
4. Call `playMusic('name')` from the appropriate game state transition in `src/game.js`.

### Note tuple format

```
[freq, dur, vol, type, held]   held (optional): true keeps the volume up until the note
 │     │    │    │             ends, like an organ pipe, instead of fading from the start
 │     │    │    └── oscillator type: 'square' | 'sine' | 'triangle' | 'sawtooth',
 │     │    │         or 'noise': white noise band-passed around `freq` (snares, hats, cracks)
 │     │    └─────── peak gain (0–1); fades to silence over `dur` seconds
 │     └──────────── note duration in seconds (should be ≤ stepTime)
 └────────────────── frequency in Hz
```

Multiple tuples per step play simultaneously (for chords or layered timbres).

---

## Current tracks

### `introCalm` — Another Day at the Office

> Plays under the captain's log text box at the start of a new campaign. Switches to `introDrama` when Space dismisses the box.

A lazy Fmaj7 → Cmaj7 lullaby in quiet sine waves. Major-seventh chords sound relaxed and a little bored, which suits a captain for whom nothing ever happens.

| Property   | Value                              |
|------------|------------------------------------|
| Tempo      | 100 BPM, quarter notes             |
| Loop       | 16 steps × 0.6 s = 9.6 s           |
| Bass       | Sine wave, F2 / C2, one per half-bar |
| Arpeggio   | Sine wave, Fmaj7 (A3 C4 E4 G4) then Cmaj7 (G3 B3 E4 D4) |
| Trigger    | `new Intro()` (from `_startIntro`) |

---

### `introDrama` — When Suddenly..

> Plays through the intro cinematic: the asteroid storm, the hit and the drift into the wormhole. Stops when the screen fades to black, and `playTitleSting()` (a sound effect in `audio.js`) plays under the SPACE ROCKS title card.

A driving D-minor sixteenth-note bass line (D → Bb → A) with a square lead that climbs F → G → A → Bb each bar, then snaps to the G# tritone over the E. The lead never resolves, so the tension keeps building until the wormhole.

| Property   | Value                              |
|------------|------------------------------------|
| Tempo      | 115 BPM, sixteenth notes           |
| Loop       | 16 steps × 0.13 s ≈ 2.1 s          |
| Bass       | Square wave, D2 / Bb1 / A1 pulse with octave and fifth fills |
| Lead       | Square wave, D4 F4 G4 A4 Bb4 G#4   |
| Trigger    | Space on the intro text box (`Intro.update`) |

---

### `playing` — Asteroid Field

> Plays from the moment the player emerges from the entry wormhole. Switches to `enemy` when the first enemy appears.

A slow heartbeat pulse: two alternating deep bass tones (A1/E2) that create a sense of lurking danger. A sparse triangle-wave melody adds texture without distracting from gameplay.

| Property   | Value                              |
|------------|------------------------------------|
| Tempo      | 120 BPM, eighth notes              |
| Loop       | 16 steps × 0.25 s = 4 s           |
| Bass       | Square wave, A1 (55 Hz) / E2 (82 Hz) alternating |
| Melody     | Triangle wave, Am pentatonic (E3, D3, C3) |
| Trigger    | `_updateEntering` → `'playing'` state transition |

---

### `enemy` — Combat Alert

> Triggered the first time an enemy physically appears on screen (not when they are pending). Stays active for the rest of the level.

Faster tempo with a syncopated bass line and tritone (Bb) dissonance — the flat second / tritone interval is a classic horror/tension device. A high square-wave stab on beats 1 and 5 adds a menacing edge.

| Property   | Value                              |
|------------|------------------------------------|
| Tempo      | 150 BPM, eighth notes              |
| Loop       | 8 steps × 0.2 s = 1.6 s           |
| Bass       | Square wave, A1 with Bb1 tritone alternation |
| Lead stab  | Square wave, E4 / Bb3 (tritone pair) |
| Trigger    | First enemy spawns from `_pendingEnemySpawns` |

---

### `victory` — Level Clear

> Plays the moment the exit wormhole appears (all required enemies and asteroids cleared). Stops naturally when the player flies through the wormhole and `_startStation()` switches to the station theme.

A-major rising triad fanfare — A → C# → E → A (octave) — gives the classic "you did it" lift. The bass provides a driving pulse while the triangle melody climbs to a peak on beat 9 then resolves back down.

| Property   | Value                                         |
|------------|-----------------------------------------------|
| Tempo      | 143 BPM, eighth notes                         |
| Loop       | 16 steps × 0.21 s ≈ 3.36 s                   |
| Bass       | Square wave, A2 / E2 alternating              |
| Melody     | Triangle wave, A major: A3 Cs4 E4 A4 descend |
| Trigger    | The exit wormhole opens: level clear, only rocks left with the WORMHOLE EARPLUGS, or the dev shortcut |

---

### `station` — Starbase Calm

> Plays throughout the Space Station phase (docking animation, menu, upgrades, story text).

A slow A-minor arpeggio in sine waves — ascending from A2 to A3 then descending back. The sine timbre and slow tempo (80 BPM) create a calm, safe feeling that contrasts with the combat themes.

| Property   | Value                              |
|------------|------------------------------------|
| Tempo      | 80 BPM, quarter notes              |
| Loop       | 8 steps × 0.75 s = 6 s            |
| Arpeggio   | Sine wave, Am: A2 C3 E3 G3 A3 G3 E3 C3 |
| Bass drone | Sine wave, A1 on alternating steps |
| Trigger    | `_startStation()`                  |

### `bossWrangler` — The Wrangler (L5 boss), plus `bossWranglerStampede` and `bossWranglerFrenzy`

> Plays from the moment the Wrangler warps in. Its 50% and 10% phases switch to the faster versions (`BOSS.roster.wrangler.phases[].music`).

A galloping space-western shuffle in E minor (Em | Em | Am | B7), built by `wranglerSteps()` in `music.js`. Each beat is three triplet steps: the bass gallops DUM-da-da (root, octave, fifth) and a twangy lead (triangle plus a quiet sawtooth) rides on top. The whip-crack snare is a burst of band-passed noise with a short sine ping, on beats 2 and 4. Each phase plays the same tune faster and adds a layer.

| Property   | Value                                                         |
|------------|---------------------------------------------------------------|
| Tempo      | 120 BPM → 140 (Stampede) → 165 (Frenzy), triplet eighths       |
| Loop       | 48 steps (4 bars): 8 s → 6.9 s → 5.8 s                         |
| Bass       | Square wave gallop: root, octave, fifth on every beat          |
| Lead       | Triangle + sawtooth twang, E minor melody; Frenzy doubles it an octave up |
| Percussion | Noise whip-crack on beats 2 and 4; Stampede and Frenzy crack on every beat and add a noise hat on each beat's last triplet |
| Trigger    | The Wrangler arrives (`_combatMusic()`); phase changes switch the variant |

---

### `bossHollow` — The Hollow (L10 boss), plus `bossHollowVent`

> Plays from the moment the Hollow warps in. Its 50% phase (it vents its hold) switches to the heavier version (`BOSS.roster.hollow.phases[0].music`).

A slow industrial grind in C Phrygian, built by `hollowSteps()` in `music.js`. A sawtooth motor chugs on every sixteenth on C, slipping up a semitone to D♭ in the second half of bars 2 and 4, so the machinery sounds strained. Low sine pistons thump on beats 1 and 3, a metal clank (band-passed noise plus two inharmonic square pings) lands on 2 and 4, and quiet noise ticks ratchet on the off-steps. Sparse sine beeps are the mining computer. Far above it all, a faint, slightly detuned triangle **music box** plays a lullaby fragment in bars 3–4: the baby inside, which L32 reveals. The vent version is heavier rather than much faster: a two-tone square klaxon in bars 1 and 3, a clank on every beat, and the music box through all four bars, louder and further out of tune.

| Property   | Value                                                         |
|------------|---------------------------------------------------------------|
| Tempo      | 84 BPM → 96 (Vent), sixteenth notes                           |
| Loop       | 64 steps (4 bars): 11.4 s → 10 s                              |
| Bass       | Sawtooth chug on C2 / D♭2, accented on the beat; sine piston thump on 1 and 3 |
| Lead       | Sine terminal beeps; triangle music box (two detuned voices) in bars 3–4 (all bars in Vent) |
| Percussion | Noise-and-square clank on 2 and 4 (every beat in Vent); noise ratchet on off-steps; Vent adds a square klaxon (740 / 523 Hz) in bars 1 and 3 |
| Trigger    | The Hollow arrives (`_combatMusic()`); its 50% phase switches to `bossHollowVent` |

---

### `bossTug` — The Tug (L15 boss), plus `bossTugHaul`, `bossTugRowdy` and `bossTugRunaway` (and `…Runaway1`, `2`)

> A foghorn as it warps in, then a haunted hauling shanty that is its gravity cycle.

An original shanty in D minor, built by `tugSteps()`. The field's cycle (`TUG.cycle`, 10 s) is exactly 20 beats, and the shanty follows it: **PULL is the heave** (10 beats: the tune over a squeezebox drone and a bass that leans in harder and harder), **VENT** drops to a creaking rope, radio static and a three-note pickup (3 beats, rising before a PUSH, falling before a PULL), and **PUSH is the "HO!"** (4 beats: stomps and shouted chords). The odd note of the tune is lost to static. The cycle hurries or drags by up to 15% to stay on the beat, and if the two are more than 0.5 s apart (after a pause) the music jumps to match the cycle (`Tug._keepTime`, `TUG.sync`). At 66% the music speeds up with the cycle and gets rowdy: stomps, claps, squeezebox offbeats and an out-of-tune second voice. At 33% the field sticks on PULL, so **the "HO!" never comes** (`tugRunaway()`): the tune's first line goes round three semitones higher each time under a siren that seems to rise for ever (a Shepard tone), and two more layers join as the pull grows (`TUG.runaway.layers`). It falls silent as the field collapses.

| Property   | Value                                                         |
|------------|---------------------------------------------------------------|
| Tempo      | 120 BPM → 171 (Rowdy and Runaway, `TUG.overclock`), triplets  |
| Loop       | Foghorn 4 s; shanty 120 steps, two verses (20 s → 14 s); Runaway 48 steps (5.6 s) |
| Bass       | Plucked triangle and sawtooth on the beat                     |
| Chords     | Held sawtooth and square drone on D and A; Rowdy adds square offbeats |
| Lead       | Held triangle and sawtooth; the "HO!" is detuned held squares |
| Percussion | Sine stomps, noise claps (Rowdy), hats and snare (Runaway1); static is band-passed noise |
| Trigger    | It arrives; its first PULL; 66%; 33%; its death (silence)      |

---

### `bossOfficer` — The Acquisitions Officer (L20 boss), plus `bossOfficerHostile` and `bossOfficerLiquidation`

> Plays from the moment the yacht warps in. Its 66% phase ("Let's circle back. With guns.") switches to the hostile groove, and its 33% phase (the liquidation sale) to the harsh one (`BOSS.roster.officer.phases[].music`).

Smug corporate lounge funk that turns aggressive, built by `officerSteps()` in `music.js`. A ii–V vamp in C with a turnaround (Dm9 | G13 | Cmaj9 | A7♭9): a plucked funk bass with an octave pop and a chromatic walk into each bar, electric-piano stabs on the offbeats (sine, with a faint bell overtone), a kick and rimshot, brushed hats and a lazy vibes melody. Bar 4 ends on a two-note cash-register **ka-ching** (G6 → C7), the same pitches as the `playKaching` sound the yacht makes when it buys a contractor. The hostile version tightens the groove: slap bass, a hat on every sixteenth, a clap on the snare, more stabs and the melody as square synth brass. The liquidation turns it minor and harsh: bar 2 becomes a ♭II E♭maj7 clash, the bass goes sawtooth with driving root eighths, the kick goes four-on-the-floor, the lead jumps an octave up through a sawtooth, a two-tone sale siren drones underneath, and the ka-ching rings at the end of every bar.

| Property   | Value                                                         |
|------------|---------------------------------------------------------------|
| Tempo      | 100 BPM → 112 (Hostile) → 128 (Liquidation), sixteenth notes  |
| Loop       | 64 steps (4 bars): 9.6 s → 8.6 s → 7.5 s                      |
| Bass       | Triangle + square pluck (lounge), square slap with triangle pop (hostile), sawtooth with root eighths (liquidation) |
| Chords     | Sine electric-piano stabs on the offbeats; square bite (hostile), sawtooth (liquidation) |
| Lead       | Sine vibes (lounge), square + triangle brass (hostile), sawtooth an octave up (liquidation); triangle ka-ching G6 / C7 |
| Percussion | Sine kick, noise snare and square rimshot on 2 and 4, noise hats (every eighth, then every sixteenth), open hat; hostile adds a clap; liquidation is four-on-the-floor with a bar-4 fill and a square siren (880 / 622 Hz) |
| Trigger    | The yacht arrives (`_combatMusic()`); its 66% and 33% phases switch the variant |

---

### `bossInquisitor` — The Inquisitor (L25 boss), plus `…Beam`, `…Choir` (and `…Choir1` to `3`), `…Chase` and `…Bare`

> One hymn in A minor, told four ways. She picks the track herself as the fight goes (`_play()` in `inquisitor.js`).

The tune is `INQUISITOR.hymn.notes` in `config.js`, the notes the gargoyles sing as they fire. She arrives on one great held organ chord, which climbs an octave as the beam reels the ship in and cuts out when the doors slam. **Inside, the track leaves the tune out**: it's only chords, walking pedals and a bell every four bars, and the gargoyles' shots are the melody. They speed up or slow down by up to 15% until they're on its beat (`hymn.catchUp`), and keep their own beat when there's no sound. Each wall that goes dark adds a layer without the music restarting: a pulse and a kick, then a higher organ, then drums. It falls silent while the nave heaves. **Outside**, her choir gone, she blasts the tune out herself over a galloping bass and toccata runs, and her docked bell, tuned to A, tolls on the first beat of a bar. **With no pieces left**, it becomes a fairground organ: the same tune in a major key, oom-pah-pah, slightly out of tune.

| Property   | Value                                                         |
|------------|---------------------------------------------------------------|
| Tempo      | Choir 120 BPM (from `hymn.beat`), Chase 150, Bare 143         |
| Loop       | Arrival 4 s; Beam 3.6 s, then silence; Choir 64 eighths (16 s); Chase 128 sixteenths (12.8 s); Bare 96 triplets (13.4 s) |
| Chords     | Am \| Dm Am \| C \| F E, then F \| G Am \| C \| Dm E; Bare: A \| D A \| A E \| D E |
| Organ      | Held triangle pipes with a sine an octave up                  |
| Bass       | Held triangle and sine pedals (Choir), square octaves (Chase), plucked triangle (Bare) |
| Lead       | The gargoyles (Choir), held sawtooth and square with a square toccata run (Chase), two detuned triangles (Bare) |
| Percussion | Sine kick from Choir1; noise snare and hats in Choir3 and Chase; hats in Bare |
| Trigger    | She arrives; beam; doors shut (silence); doors open; each silent wall; the last gargoyle (silence); the cathedral bursts; her last piece breaks |

### `bossMaxim` — Admiral Maxim (L30 boss), plus `…March`, `…Vex`, `…Alone` and `…Mutiny`

> One pompous march, told five ways. He picks the track himself as the fight goes (`_setMode()` in `maxim.js`).

An original march, built by `maximSteps()`. **The key says whose side the fleet is on**: C minor while it's his, C major when a beacon or the mutiny turns it on him. His bugle calls (`playBugle`) match. **During the speech** the band only marks time: snare, tuba, and a horn that starts the tune every four bars and is cut off. **When the shooting starts** it all comes in: strutting dotted brass over an oom-pah, a parade snare that rolls into every fourth bar, and cymbals. **While a beacon has the fleet**, Vex has the band too: the same tune in major, cheeky, on a piccolo with an echo, over a bouncing bass and claps. **In the last stand** the band has deserted with the ships, leaving one snare and Maxim himself on the bugle, out of tune, cracking a note and stopping for breath. **In the mutiny** the band comes back for the other side, in major, with a descant and more cymbals. The versions swap without losing their place. He gives orders on the half-bar, and the first volley of each order lands on a beat, with the rest a half or a whole beat apart (`MAXIM.march`). With no sound he doesn't wait.

| Property   | Value                                                         |
|------------|---------------------------------------------------------------|
| Tempo      | 120 BPM (`MAXIM.march.beat`), sixteenth notes                 |
| Loop       | 128 steps (8 bars), 16 s                                      |
| Chords     | Minor: Cm \| G Cm \| Fm Cm \| D7 G \| Cm \| E♭ A♭ \| Fm Cm \| G Cm. Major: C \| G C \| F C \| D7 G \| C \| E7 Am \| F C \| G C |
| Bass       | Triangle and sawtooth tuba, root and fifth; square octaves (Vex) |
| Lead       | Held sawtooth and square brass over a triangle an octave down; plucked triangle piccolo (Vex); detuned square and sawtooth (Alone); triangle an octave up and a square descant (Mutiny) |
| Percussion | Noise snare with a triangle body, sine bass drum, noise cymbals; claps and hats (Vex); snare only (Alone) |
| Trigger    | He arrives; the speech ends or is cut off; a beacon is used, and wears off; 25%; the last beacon; his death (silence) |

---

### `bossQueen` — The Queen (L35 boss), plus `…Claw`, `…Brood`, `…Leash` (and `…Leash1`, `2`) and `…Free`

> The level-clear fanfare, gone wrong, and slowly put right.

**The whole fight is one tune: `victory`.** Her false exit plays the real thing, the bite cuts it off, and when the holes open it comes back at half speed in A minor, on a music box that answers itself flat, over a heartbeat and a choir whose voices don't quite agree (`queenSteps()`). It takes two bars, so it goes round four times in the loop, wrong in a different way each time: minor, with its fifth and its peak slipped, reaching too far, and backwards. **The claw** quickens it and something creeps up underneath in half-steps. **The brood** quickens it again and adds scuttling. The holes tear open in silence. **On the leash** the heart pounds, the tune is a roar and the transmitter's two beeps cut across it. **Each of the first two bolts** puts two of the four passes right, in A major and up high, and the beeps drop out. The last bolt brings silence, then **free** (`queenFree()`): the tune as it should be, slowly, with a heart at rest. Then the real exit opens, and `victory` plays for real. Versions before `…Free` swap without losing their place.

| Property   | Value                                                         |
|------------|---------------------------------------------------------------|
| Tempo      | Heartbeats a minute: 38 (Holes), 44 (Claw), 50 (Brood), 107 (Leash). Steps: 0.2, 0.17, 0.15, 0.14 s; 0.18 s (Free) |
| Loop       | 128 steps (8 bars), 25.6 to 17.9 s; Free: 32 steps, 5.8 s     |
| Chords     | Am \| Am \| B♭ \| A° \| F \| F/B♭ \| B♭ \| E; Free: A \| D/A |
| Choir      | Held triangle and sine a fifth of a semitone apart; plus a sawtooth octave below (Leash) |
| Lead       | Triangle music box with a detuned sine octave and a flat echo; held sawtooth and square (Leash); clean triangle and sine (mended passes, Free) |
| Bass       | Sine heartbeat; creeping sawtooth (Claw, Brood, Leash); square pulse (Leash) |
| Trigger    | The holes open; 70%; 40%; 15% (silence); she comes through; each bolt; 1.8 s after the last one |

### `bossOriginal` — The Original (L40 boss), plus `…Loose`, `…Heal`, `…Hunt`, `…Turn` and `…End`

> Your own theme, in somebody else's hands.

**The whole fight is `playing`:** the four notes the player has flown to since Level 1, E C D E (`CAPTAIN_THEME`), over its heartbeat. **The Mirror** plays the tune together with its reflection (`reflectTune()`): turned through the middle the way he is, so upside down and backwards, a buzzing voice below that swells into each note. The two agree on the outer notes and clash on the inner ones. A dry rattle is the print head. **With the tether off** the reflection drops out, and the player's tune is left alone over a thin pulse until it reconnects. **The heal** starts from the top and lasts exactly as long as the healing: the printer's arpeggio climbs a semitone every eight steps while the tune lies under it, slow and out of tune. **The hunt** is the printer's own performance: every note stuttered, a tritone underneath, a copy twelve steps behind. When he strains at the tether there is silence, and as it tears out comes **the turn**: no print head, a running bass, and for the first time the tune goes past its four notes and climbs, a step higher each pass. The printer's death brings silence again, through everything he says and while he waits. Then **the end** (`originalEnd()`): the four notes the right way round, slowly, over major chords. It plays on until the player leaves, in place of `victory`. The Mirror, Loose and Hunt swap without losing their place.

| Property   | Value                                                         |
|------------|---------------------------------------------------------------|
| Tempo      | 120 BPM (Mirror, Loose), 130 (Hunt), 143 (Turn); End: a note every 1.7 s |
| Loop       | 128 steps, 16.0, 14.7 and 13.4 s; Heal: 96 steps, 11.2 s (from `ORIGINAL.heal`); End: 32 steps, 13.4 s |
| Chords     | Am \| F \| G \| E; End: F \| Am \| G \| C \| Dm \| F \| G \| C |
| Lead       | Triangle with a fading repeat; stuttered square (Hunt); held triangle, sawtooth and square (Turn); triangle and sine (End) |
| Reflection | Held sawtooth and a detuned square, mirrored in time and through G♯3 (Mirror only) |
| Bass       | Square root and fifth over a sine kick; running sawtooth (Turn) |
| Percussion | Print-head noise (Mirror, Heal, Hunt); snare and hats (Turn)   |
| Trigger    | He arrives, and reconnects; a smash; out of hp; healed; the tether tears; he lets go |

### `bossArchitect` — The Architect (L45 boss), plus `…1` to `…5`, `…Core`, `…Exposed`, `…Fall` (and `…Fall1` to `3`) and `…Whole`

> Music that gets built, floor by floor, and then has to be outrun.

**Everything stands on one ground bass:** four bars going down, Gm F E♭ D (`GROUND`), which never stops while his ship does. **On the way in, each checkpoint adds a floor** and takes nothing away (`architectSteps()`): the bass and a drawing-office clock at the bow; clicking machinery in the hangar; the trams' kick and wheels; a tune from the foot of the shaft, in two halves that take turns; from the top of the shaft both halves at once, as a round (`STONES`, slow and low, under `SPIRES`); drums and a hammer in the barracks. **In the reactor** it's the finished building, quicker, with an alarm for a clock, and quicker again over a running bass once the couplings are down. These versions swap without losing their place. The core's death brings a second of silence, then **the race out** (`architectFall()`): the same bass at a sprint under a siren, up a key at each turn of the tunnel. **When the camera pulls out** (`architectWhole()`) the ground is played once more as four vast chords, each wider than the last. It is exactly as long as `DREADNOUGHT.finale.breakAt`, so the ship breaks up on the dominant and the last chord never comes home. The boss picks the track itself (`dreadnought.js`).

| Property   | Value                                                         |
|------------|---------------------------------------------------------------|
| Tempo      | 120 BPM; Core 130; Exposed 140; Fall 158; Whole: a chord every 1.9 s |
| Loop       | 128 steps (8 bars), 16.0 to 13.7 s; Fall: 64 steps, 6.1 s; Whole: 16 steps, 7.6 s |
| Chords     | Gm \| F \| E♭ \| D; Fall: up 0, 2, 3 and 5 semitones          |
| Bass       | Held triangle and sawtooth ground; off-beat square (from 2); running sawtooth (Exposed); square octaves (Fall) |
| Lead       | Held sawtooth and square (`STONES`) and held triangle (`SPIRES`), four bars apart |
| Percussion | Noise clock; sine kick and noise wheels (from 2); snare and a struck-metal hammer (from 5) |
| Trigger    | He arrives; each checkpoint; the reactor; the last coupling; 1.1 s after the core dies; each turn; clear of the ship; it breaks up (silence) |

### `bossTruth` — The Truth Engine (L50 boss), plus `…Rock`, `…Still`, `…Hole`, `…Open` (and `…Open1` to `3`), `…You` and `…End`

> It has no tune of its own. It writes other people's.

**A machine typing out scraps** of Maxim's march, the Architect's round and the Queen's tune, bent into A minor over a bass that never settles (Am F B♭ E). Between the scraps the player's theme (`CAPTAIN_THEME`) runs backwards. Each reality has its own version, and they're one group, so a warp changes the music without losing its place:

- **Rock:** heavy, stone on stone, with the player's theme an octave down.
- **Still:** no pulse, only a clock ticking, and the theme hung out high like glass.
- **Hole:** a line in four octaves that falls for ever and never gets lower.
- **Open** (the free-for-all): the player's theme the right way round over a running bass. `1` to `3` add a voice in canon for each past self.
- **You** (you're the boss): the theme upside down in the bass, and the right way up against it.
- **End** (the heart): every voice at once, over chords that resolve at last (F G Am C).

The false victory plays silence, then the real `victory`, then silence. The finale borrows each returning boss's own theme (`TRUTH_FINALE`), then `bossTruthEnd`, silence for the bargaining, `bossQueenFree` and `bossOriginalEnd`, which plays on over the exit.

| Property   | Value                                                         |
|------------|---------------------------------------------------------------|
| Tempo      | 115 BPM; Open 136; You 125; End 150                           |
| Loop       | 128 steps (8 bars), 16.6 to 12.8 s                            |
| Chords     | Am \| F \| B♭ \| E; End: F \| G \| Am \| C                      |
| Bass       | Held triangle with a faint tritone; running sawtooth (Open, End) |
| Lead       | Square and sawtooth scraps; held triangle theme               |
| Percussion | Noise typewriter and a carriage bell; sine kick, noise snare and hats (Open, End) |
| Trigger    | `TRUTH.music` in config: one track for each state of the fight |

### `home` — The ending

> The first music in the game, with the player's tune come back to sit on top of it.

`introCalm`'s two chords, with `CAPTAIN_THEME` over them, which finally ends on the home note.

| Property   | Value                                                         |
|------------|---------------------------------------------------------------|
| Loop       | 32 steps, 14.4 s                                              |
| Lead       | Triangle, with a sine an octave up                            |
| Trigger    | Docking after L50 (`src/ending.js`); stops at the title card   |

---

## State machine

```
[splash] ── new campaign ──► [introCalm] ── Space ──► [introDrama] ── fade ──► (title sting) ──► [station]
                (after PAY IT BACKWARD:) (title sting) ──► [introDrama] ── money delivered ──► [station]
   │                                                                                                   ▲
   └───────────────────── level ≠ 1 (dev ?level=N), or Esc skips the intro ─────────────────────────────┘

                                 [station] ── launch ──► [entering] ── wormhole done ──► [playing]
                                     ▲                                                        │
                                     │                                                  enemy spawns
                                     │                                                        │
                              [exiting/station] ◄── player exits wormhole                 [enemy]
                                                                  │                          │
                                                           [victory] ◄── level complete ─────┘
                                                        (wormhole appears)

[exiting] ── after L50 ──► [ending: home] ── last page, fade ──► (title sting) ──► [splash]

[gameover] — stopMusic() — silence until new game starts
[reset]    — stopMusic()
```
