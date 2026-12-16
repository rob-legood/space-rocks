# UPGRADE.md — Ship Upgrade System

Upgrades are purchased with space bucks (§) at the Space Station between levels. They persist for the entire run; starting a new game resets all upgrades.

## Upgrade definitions

All upgrades are defined in `src/upgrades.json`. Each entry has:

| Field    | Type       | Description                                              |
|----------|------------|----------------------------------------------------------|
| `id`     | string     | Internal key used by game logic                          |
| `name`   | string     | Display name shown in the upgrade screen                 |
| `unit`   | string     | Optional suffix appended to values in the UI (e.g. `s`) |
| `levels` | number[]   | Value at each tier; `levels[0]` is the default (free)   |
| `costs`  | number[]   | Space bucks to reach each tier; `costs[0]` is always 0  |

To add a new upgrade, add an entry to `upgrades.json` and apply its value in `game.js` via `this._getUpgradeValue(id)`.

## Current upgrades

### RECHARGE SPEED (`rechargeCooldown`)

Minimum time in seconds between shots. Hold Space to auto-fire at this rate. A tap during the cooldown is buffered for `BULLET.fireBuffer` (0.15 s) and fires as soon as the cooldown ends.

| Tier | Value | Shots/s | Cost |
|------|-------|---------|------|
| 0    | 0.25s | 4.0     | free |
| 1    | 0.21s | 4.8     | §8   |
| 2    | 0.18s | 5.6     | §18  |
| 3    | 0.15s | 6.7     | §30  |
| 4    | 0.13s | 7.7     | §45  |
| 5    | 0.11s | 9.1     | §65  |
| 6    | 0.1s  | 10.0    | §90  |

### THRUST POWER (`thrustAccel`)

Acceleration applied each frame when thrusting, in px/s². Higher values let the ship reach top speed faster and feel more responsive. With `SHIP.friction` 0.45, the top speed is about thrust × 1.25, capped at `SHIP.maxSpeed` (420 px/s), so tier 3 and above reach the cap and only add acceleration.

| Tier | Value | Cost |
|------|-------|------|
| 0    | 250   | free |
| 1    | 300   | §10  |
| 2    | 350   | §24  |
| 3    | 410   | §42  |
| 4    | 470   | §64  |
| 5    | 540   | §90  |

## UI flow

1. At the Space Station, select **UPGRADE** from the main menu.
2. The upgrade list shows each upgrade with its current → next value and cost:
   - Affordable upgrades are shown at full brightness.
   - Unaffordable upgrades are dimmed gold.
   - Maxed upgrades show `[MAX]` and are greyed out.
3. Press **Space** to purchase the selected upgrade. Space bucks will never go negative.
4. Select **BACK** to return to the station main menu.
