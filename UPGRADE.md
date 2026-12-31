# UPGRADE.md — Station Shop and Ship Upgrades

Space bucks (§) are spent at the Space Station between levels. The dock pane is the **LAUNCH** button; below it is a 5 × 4 grid of cargo doors: one per entry in `src/upgrades.json`, each at the grid `slot` it names (scattered, not in order), and the remaining slots are `??????` placeholders. Everything bought persists for the entire run; starting a new game resets it all (`_resetGame`), except two doors: PAY IT BACKWARD and DO NOT OPEN. EVER.

## Doors

| Door state | Looks like | SPACE does |
|------------|------------|------------|
| Not available yet | Closed grey doors, name `??????` | "NOT AVAILABLE YET" |
| Pay to open (`unlockCost`) | Closed amber doors with a padlock and the price; name shown | First press asks "UNLOCK X UPGRADES FOR §N?  SPACE/ENTER TO CONFIRM - ESC TO CANCEL"; Space or Enter buys it open. Esc (which doesn't pause here) or moving away cancels. |
| Open | Panels slid apart; inside, three lines (see *Inside an open door*) | Buys the next tier at once |

- **Bay blast door:** until any door is available (the station before level 1, or whenever nothing has unlocked yet), one huge `UPGRADE BAY [ SEALED ]` blast door covers the whole station interior, and down from LAUNCH does nothing. The first time doors become available (the station before level 2), closing the story window starts a low rumble (`playBayRumble()`) as the top half slides up and the bottom half down over `SHOP.bayOpenDuration`, shuddering slightly, with a clunk at the end. `SHOP.bayBeat` later the new doors start their power-on flicker. Settings are the `bay*` keys in `SHOP`; the code is `_bayClosed` / `_bayOpenness` / `_drawBayDoor` in `game.js`. With `?level=N` past 1 the bay starts open.
- A door becomes available once its `unlockLevel` has been cleared, i.e. at the station before level `unlockLevel + 1`. Newly available doors are revealed once the ship has docked and the story window is closed. Each one powers on like a halogen tube: it sputters on and off (dark, it still looks like a `??????` door), flares to a white glow, then fades back to its proper colour, with a ballast buzz (`playDoorBuzz()`) that cuts in and out with the flicker and fades with the glow. Doors revealed together light up one after another in grid order (`flicker*` settings in `SHOP`; `_doorFlicker` / `_drawDoorGlow` in `game.js`). Then pay-to-open doors show their name and price; free doors (no `unlockCost`) slide open once lit, staggered, with `playDoorOpen()`. A paid door slides open when bought. All current doors are pay-to-open: the first three cost §1 to teach the player that doors are bought open.
- With `?level=N`, doors unlocked by earlier levels start revealed (no animation); pay-to-open doors start locked, except those with a `locked` value that an earlier station visit could have opened, which start open so the ship isn't crippled (`_openBasicDoors`). The dev sandbox opens those too.
- Navigation: arrow keys move through the grid (left/right wrap within a row, `??????` doors included); up from the top row selects the dock pane (LAUNCH turns from grey to white and the pane gets corner brackets) and down from it returns to the column you left. The pane starts selected every visit.
- "Can't afford it" and "not available" messages replace the key hint at the bottom for `SHOP.messageDuration` seconds.
- **Room intro:** when a door opens, its `intro` text shows in a small transmission window (header `NAME // NOW OPEN`, styled like the story panel) over the title block beside the LAUNCH pane. It never covers a door and takes no input. It stays while the cursor is on that door, and for at least `minTime + perChar × length` seconds, then fades and the title block returns. A door bought open replaces the current intro; free doors that open together on arrival take turns. Launching clears it. Settings are in `ROOM_INTRO` in `src/config.js`; the code is `_showRoomIntro` / `_updateRoomIntro` / `_renderRoomIntro` in `game.js`.
- **The station interior** behind the doors (decks, light panels, crew, the cat) is decoration; see `docs/ARCHITECTURE.md`.
- **Inside an open door** is a lit room with its own props, and the player sees levels, never the stat values behind them:
  1. the power's name (`stat`), in white;
  2. where it stands now, in grey;
  3. the price and what it buys, gold if affordable and dim amber if not, or a grey end label when there's nothing left to buy.

  | Door type | Line 2 | Line 3 | At the end |
  |-----------|--------|--------|------------|
  | Tiered (default) | `Level N` (tier 0 is Level 1) | `§cost → Level N+1` | `MAX LEVEL` |
  | `life` | `3 Lives` (`item` / `items`) | `§cost → +1 Life` | `MAX LIVES` |
  | `single` | `Installed` | n/a | `OWNED` (paying the door open is the purchase) |
  | `rewind` | `Charged` / `Used` | `§cost → Recharge` once used | `READY` while charged |

  The words are in `SHOP` (`levelWord`, `maxLabel`, `ownedText`, `ownedLabel`); the code is `_doorOffer` in `src/station.js`.
- Layout, colours and timings are in `SHOP` in `src/config.js`; the code is the "Station upgrade doors" section of `src/station.js` (`_updateDoors`, `_selectDoor`, `_renderDoors`).

### EXTRA LIFE (`extraLife`, `"type": "life"`)

+1 life per purchase; can't go past `SHOP.maxLives` (9). Price is `lifeBaseCost + lifeCostStep × lives bought this run`: §5, §10, §15, … Slot 0 (top left). Available after level 1; §1 to open.

## Upgrade definitions

All doors are defined in `src/upgrades.json` under `doors`. Each entry has:

| Field    | Type       | Description                                              |
|----------|------------|----------------------------------------------------------|
| `id`     | string     | Internal key used by game logic                          |
| `slot`   | number     | Grid position, 0–19, row by row from the top left (5 per row); must be unique |
| `name`   | string     | Door name, shown under it once available                 |
| `intro`  | string     | Optional: what the room does, in the story's voice, shown in the room-intro window when the door opens. Name the stat it upgrades; keep it to about 300 characters so it fits at full size |
| `prop`   | string     | What stands in the open room, either side of the level text: a name in `ROOM_PROPS` (`src/station-scene.js`). Every door needs its own, drawn from its `intro`; a unit test checks it exists and stays clear of the text |
| `stat`   | string     | Short stat label shown inside the open door. `{value}` becomes the current tier's value |
| `unlockLevel` | number | The door becomes available after this level is cleared |
| `unlockCost`  | number | Optional: the door stays locked until bought open for this many § |
| `locked` | number     | Optional, tiered doors with an `unlockCost`: the value until the door is bought open, worse than `levels[0]`, so that opening it is the first upgrade |
| `type`   | string     | Optional: `life` for the EXTRA LIFE door, `single` for a one-off purchase, `rewind` for the DO-OVER door, `portal` for DO NOT OPEN. EVER. (none of them has `levels`/`costs`). A unit test checks each door has its type's fields |
| `item`, `items` | string | `life` only: singular and plural item name (`Life`, `Lives`) for lines 2 and 3 |
| `unlockCost` on a `single` door | number | The one-off price: paying the door open buys it, and `_getUpgradeValue(id)` then returns `true` |
| `recharge` | number[] | `rewind` only: price of each recharge in turn |
| `persists` | boolean  | PAY IT BACKWARD only: its tier outlives the run (`src/timeline.js`) |
| `message` | string    | `portal` only: the status line when the player selects the open door |
| `levels` | number[]   | Value at each tier; `levels[0]` is the default (free)   |
| `costs`  | number[]   | Space bucks to reach each tier; `costs[0]` is always 0  |

To add a new upgrade, add an entry to `upgrades.json` with a free `slot` (pick one away from the others so the grid doesn’t fill in order), draw its room in `ROOM_PROPS`, and apply its value in `game.js` via `this._getUpgradeValue(id)`.

## Current upgrades

### WEAPONS: FIRE DELAY (`rechargeCooldown`)

Available after level 1; §1 to open.

Minimum time in seconds between shots. Hold Space to auto-fire at this rate. A tap during the cooldown is buffered for `BULLET.fireBuffer` (0.15 s) and fires as soon as the cooldown ends.

| Tier | Value | Shots/s | Cost |
|------|-------|---------|------|
| Door closed | 0.34s | 2.9 | n/a |
| 0    | 0.25s | 4.0     | §1 to open the door |
| 1    | 0.21s | 4.8     | §8   |
| 2    | 0.18s | 5.6     | §18  |
| 3    | 0.15s | 6.7     | §30  |
| 4    | 0.13s | 7.7     | §45  |
| 5    | 0.11s | 9.1     | §65  |
| 6    | 0.1s  | 10.0    | §90  |

### THRUSTERS: THRUST (`thrustAccel`)

Available after level 1; §1 to open.

Acceleration applied each frame when thrusting, in px/s². Higher values let the ship reach top speed faster and feel more responsive. With `SHIP.friction` 0.45, the top speed is about thrust × 1.25 (about 210 px/s with the door closed, 310 once it's open), capped at `SHIP.maxSpeed` (420 px/s), so tier 3 and above reach the cap and only add acceleration.

| Tier | Value | Cost |
|------|-------|------|
| Door closed | 170 | n/a |
| 0    | 250   | §1 to open the door |
| 1    | 300   | §10  |
| 2    | 350   | §24  |
| 3    | 410   | §42  |
| 4    | 470   | §64  |
| 5    | 540   | §90  |

### HEAT SINK: HEAT LIMIT (`heatSink`) and COOLANT: COOLING (`coolant`)

Both available after level 2; §5 each to open. L1's story text warns that the laser overheats, and L3's introduces the doors.

The cannon overheats from the start of the game. Every shot adds 1 heat. At the HEAT LIMIT it overheats and goes offline until all of its heat is gone, at the COOLING rate. Short of that, it starts to cool after `HEAT.coolDelay` (0.5 s) without a shot, so firing in bursts avoids overheating altogether. A bar under the ship appears from 35% of the limit, turns red at 75%, and flashes `OVERHEATED` while the cannon is offline. Every level and every new ship starts cold.

A higher limit also means more heat to lose after overheating, and a faster FIRE DELAY reaches the limit sooner, so the doors work best together.

| Tier | HEAT LIMIT (shots) | COOLING (shots/s) | Cost (each) |
|------|--------------------|-------------------|-------------|
| Door closed | 24 | 10 | n/a |
| 0    | 30 | 13 | §5 to open the door |
| 1    | 38 | 17 | §6  |
| 2    | 48 | 22 | §14 |
| 3    | 60 | 28 | §26 |
| 4    | 74 | 35 | §40 |
| 5    | 90 | 44 | §60 |

With both doors closed that is about 8 s of held fire, then 2.4 s offline. Values are placeholders, to be tuned. Code: `src/heat.js` (`HEAT` in config).

### MAGNET: RADIUS (`magnetRadius`)

Available after level 1 as a locked door; §15 (`unlockCost`) buys it open, which turns the pickup magnet on at tier 0.

Pull radius in px: coins, platinum and dilithium inside it are steered toward the ship. Pull speed and grip are in `MAGNET` in `src/config.js`. Placeholder values, to be tuned.

| Tier | Value | Cost |
|------|-------|------|
| 0    | 20px  | §15 to open the door |
| 1    | 35px  | §10  |
| 2    | 50px  | §20  |
| 3    | 70px  | §35  |
| 4    | 90px  | §50  |
| 5    | 110px | §70  |
| 6    | 140px | §95  |

### SALVAGE BEAM: SALVAGE SPEED (`salvageSpeed`)

Available after level 5 as a locked door; §10 (`unlockCost`) buys it open, which installs the salvage beam at tier 0. Until then, salvage wrecks (the Wrangler's dropped wreck, and L6's) can only be shot for scrap. L6's story text announces it.

Seconds of beaming to cut a wreck open. Starts slower than the beam used to be and gets faster with each tier. A salvage spawn's `salvageTime` overrides it. Code: the "Salvage beam" pass in `update()` in `game.js`, gated on `_paidDoors.salvageSpeed`.

| Tier | Value | Cost |
|------|-------|------|
| 0    | 5s    | §10 to open the door |
| 1    | 4s    | §8   |
| 2    | 3.2s  | §16  |
| 3    | 2.5s  | §28  |
| 4    | 1.9s  | §42  |
| 5    | 1.4s  | §60  |

### DO-OVER (`doOver`, `"type": "rewind"`)

Available after level 11: Dr. Penn studied the wreck of the Mulligan, and L12's story text introduces it. It's a locked door; paying §100 to open it buys the first rewind.

With a rewind charged, losing the last life plays the level backwards instead of ending the game, and puts the player back at the station before that level:
- § goes back to what the player had at LAUNCH, after shopping. Upgrades can't change during a level, so they are untouched.
- Lives go back to what the level started with, but at least `REWIND.minLives` (3).
- The rewind is used up. Recharges cost §150, §250, §400, then `REWIND.priceStep` (§150) more each time. The price depends on the rewinds used this run.

An unused rewind carries over from level to level, and a small hourglass under the life icons shows it's ready. It works on deaths only; it doesn't save the run if the page is closed. Code: `src/rewind.js`; Ensign Dobbs's lines are `REWIND_TEXTS` in `src/levels.js`.

### WORMHOLE EARPLUGS: EARLY EXIT (`earplugs`, `"type": "single"`)

Available after level 13; L14's story text introduces it. It's a locked door; paying §40 to open it installs it, and the door then reads `Installed` / `OWNED`.

Rocks are full of nopium, an element that says no, which keeps the exit wormhole shut. With the earplugs the exit opens as soon as only rocks are left. Anything else jams it: ships, drones, doppels, Mulligans, bosses, missiles, mines, comets and beacons, including any still to arrive. Rocks still to arrive don't.

- The level goes on while the exit is open (`_state` stays `playing`): rocks, black holes and plasma clouds stay dangerous, and late rocks still rift in. The player can mine or leave. Breaking the last rock clears the level as usual, with the same exit.
- Coins still in the rocks are lost by leaving. With the WORMHOLE MAGNET too, loose pickups are drawn into the early exit while the player mines.
- L35's false exit takes the early exit's place in the same way.
- Every level after 13 needs at least one spawn that isn't a rock, or the exit opens as it starts. A unit test checks this.

Code: `_checkExit` / `_onlyRocksLeft` in `game.js`.

### WORMHOLE MAGNET (`wormholeMagnet`, `"type": "single"`)

Available after level 18: Dr. Penn salvaged the gravity generator of L15's Tug, and L19's story text introduces it. It's a locked door; paying §75 to open it installs it, and the door then reads `Installed` / `OWNED`.

Once installed, after a level is clear (or the WORMHOLE EARPLUGS open the exit early) and the exit wormhole has been open for `WORMHOLE.magnetDelay` (0.6 s), every coin, platinum and dilithium on the field is pulled into the wormhole (shortest path across the wrap, at `WORMHOLE.magnetSpeed`, boosted as it closes in) and banked at full value. Pickups being pulled don't expire. While it pulls, it replaces the ship's own magnet; the ship can still grab pickups by flying into them. Code: `_wormholeMagnetOn` / `_pullToward` in `game.js`.

### PAY IT BACKWARD: SENDS § (`payBackward`, `"persists": true`)

Available after level 21, which has two Mulligans; L22's story text introduces it. It's a locked door; paying §75 to open it gives tier 0.

**The only upgrade that outlives a run.** Once it's bought, every new campaign:
- plays a second cinematic after the intro, in which a borrowed Mulligan beams the money aboard (Esc skips it; the money still arrives);
- starts with the money, whatever ended the last run;
- finds the upgrade bay already open at level 1, with level 2's doors (EXTRA LIFE, WEAPONS, THRUSTERS, MAGNET) there to buy at their usual prices, and this door open at the level it had reached;
- shows `storytextAgain` instead of `storytext` on the levels that have one (L1, L2, L22).

| Tier | Sent to each new campaign | Cost |
|------|------|------|
| 0    | §40  | §75 to open the door |
| 1    | §80  | §100 |
| 2    | §130 | §150 |
| 3    | §200 | §225 |
| 4    | §300 | §325 |

Each upgrade must cost more than the tier before it sends, or restarting over and over would max the door out for nothing (a unit test checks). Prices are placeholders, to be tuned. The tier is in `localStorage` under `TIMELINE.key`, apart from the SAVE & QUIT slot, and never goes down. Purchases in the dev sandbox aren't stored. Code: `src/timeline.js` (`TIMELINE` in config).

### DO NOT OPEN. EVER. (`doNotOpen`, `"type": "portal"`)

Appears after level 21, in red, at §200. It sells nothing: its room is the whole doorway.
- **The first time it opens:** the title screen in miniature, with ENDLESS MODE flickering on. After a few seconds a portal opens over it, and the room's intro text appears.
- **From then on, in every run:** the portal, with a small game of Space Rocks playing itself. The door is already open when it lights up at L22, with nothing to pay, and L22's story ends with `storytextPortal` instead of its usual last paragraph.

That it has been opened is kept in `localStorage` under `PORTAL.key`; opening it in the dev sandbox isn't stored. ENDLESS MODE itself isn't built, so its title-screen item stays greyed out. Code: `src/portal.js` (`PORTAL` in config).

### THE BUBBLE: SHIELD (`shipShield`)

Available after level 25: Dr. Penn salvaged a piece of the Inquisitor's cathedral wall, and L26's story text introduces it. L33's text then reveals the same shields on the Queen's rocks. It's a locked door; paying §60 to open it gives tier 0.

A bubble round the ship that takes a fixed number of hits. It never recharges in flight. It's full at every launch, and again each time a lost ship is replaced. The bubble is brighter the more hits are left, and barely there on the last one. A ring under the life icons shows a segment per hit.

| Tier | Hits | Cost |
|------|------|------|
| 0    | 1    | §60 to open the door |
| 1    | 2    | §60  |
| 2    | 3    | §90  |

| Threat | With the bubble up |
|--------|--------------------|
| Rocks, wrecks, hostiles, bosses, comets | 1 hit, and the ship bounces off |
| Shots, missiles, comet trails | 1 hit |
| Mine shockwave | Takes every hit left, but the ship lives |
| Plasma cloud | Offline inside, back on the way out with the hits it had. Staying too long still kills |
| Black hole core | Still kills |

After a hit the ship is invulnerable for `SHIP_SHIELD.grace` (1 s). The bubble doesn't make the ship bigger to hit. Prices are placeholders, to be tuned. Code: `src/ship-shield.js` (`SHIP_SHIELD` in config).

### THE NURSERY: RECHARGE (`nursery`)

Available after level 35, where the player frees the Queen; L36's story text introduces it. It's a locked door; paying §60 to open it gives tier 0.

**Down (or S) in flight calls one of her children.** It comes out of a tear behind the ship, stays `BROOD.visit` (10 s), and goes home. Upgrades only shorten the recharge, which runs from the call; it starts every level rested. It goes for the nearest hostile whose edge is within `BROOD.range` (150 px) of the ship (rocks if there are none, bosses' parts before their bodies), bites about once every 2 seconds for 1 damage, and circles the ship when nothing is close. Nothing can hurt it, it spares wrecks, mines and civilians, and it never holds up a level. An icon under the lives shows a ring filling, and a down arrow when it's ready.

| Tier | Recharge | Cost |
|------|----------|------|
| 0    | 30 s     | §60 to open the door |
| 1    | 26 s     | §20  |
| 2    | 22 s     | §35  |
| 3    | 18 s     | §50  |
| 4    | 15 s     | §70  |

Code: `src/brood.js` (`BROOD`, `CHILD` in config). A bite is a short player bullet with `bite: true`.
