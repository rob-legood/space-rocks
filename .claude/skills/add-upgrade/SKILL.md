---
name: add-upgrade
description: Add or change a purchasable ship upgrade in space-rocks (src/upgrades.json, the station upgrade doors, tier values and costs). Use when the task mentions upgrades, the upgrade shop, tiers, or making a ship stat purchasable.
argument-hint: "[upgrade to add or change]"
---

# Add or change an upgrade

Task: $ARGUMENTS

## Read first
1. `UPGRADE.md`: schema and the current upgrades with their tier tables.
2. `src/upgrades.json`.
3. `_getUpgradeValue` in `src/game.js` and the "Station upgrade doors" section of `src/station.js` (`_doorOffer`, `_selectDoor`, `_renderDoors`), plus every existing call site of `_getUpgradeValue(` (grep for it) to see the wiring pattern.
4. The relevant constant in `src/config.js`. Tier 0 should normally equal today's config value, so the free default doesn't change game feel.

## Steps
1. Add an entry to `src/upgrades.json` with these fields:
   - `id`, `name` (UPPERCASE door name), `stat` (the power's name, shown in white inside the open door, ~12 chars). The door shows "Level N" and "§cost → Level N+1", never the raw values. For a one-off purchase use `"type": "single"` with an `unlockCost` (paying the door open is the purchase) instead of `levels`/`costs` (`_getUpgradeValue` then returns true/false)
   - `intro`: 2–4 sentences shown when the room opens. Say what the room does (name the stat in CAPS) in the story's voice: the Commander's dry humour, Engineering and the Quartermaster as running jokes. About 300 characters at most
   - `unlockLevel`: the door opens after this level is cleared; optional `unlockCost` makes it a pay-to-open door
   - `slot`: its grid position, 0–19 row by row (5 per row); pick a free one that isn't next in order, since the doors are deliberately scattered (a unit test checks slots are unique)
   - `levels[]`: index 0 is the free default
   - `costs[]`: `costs[0]` is always 0 and must be the same length as `levels`
2. Wire it in: replace the hard-coded config read at the point of use with `this._getUpgradeValue('<id>')`. If the stat needs its own timer or check (as the fire-rate cooldown uses `_fireTimer`), add it to the constructor, `_resetGame` and the relevant update path.
3. Upgrade state (`_upgradeState`) persists across levels and resets only in `_resetGame`. Nothing extra is needed unless you add new state.
4. Document the upgrade in `UPGRADE.md` with a short description and a Tier / Value / Cost table.
5. Verify:
   - Run `npm test`.
   - Run `npm run screenshot` to confirm the station still renders. The door grid is visible in `test-results/level-N-station.png` once docked; for N > unlockLevel the door is open. To check buying, drive it in Playwright with a short wait (~80 ms) between key presses (presses within one frame collapse): set `window.__game._score`, ArrowDown into the grid, arrows to the door, Space.
