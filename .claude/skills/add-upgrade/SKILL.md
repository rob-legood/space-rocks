---
name: add-upgrade
description: Add or change a purchasable ship upgrade in space-rocks (src/upgrades.json, the station UPGRADE screen, tier values and costs). Use when the task mentions upgrades, the upgrade shop, tiers, or making a ship stat purchasable.
argument-hint: "[upgrade to add or change]"
---

# Add or change an upgrade

Task: $ARGUMENTS

## Read first
1. `UPGRADE.md`: schema and the current upgrades with their tier tables.
2. `src/upgrades.json`.
3. In `src/game.js`: `_getUpgradeValue`, `_updateUpgradeScreen` and `_renderUpgradeScreen`, plus every existing call site of `_getUpgradeValue(` (grep for it) to see the wiring pattern.
4. The relevant constant in `src/config.js`. Tier 0 should normally equal today's config value, so the free default doesn't change game feel.

## Steps
1. Add an entry to `src/upgrades.json` with these fields:
   - `id`, `name` (UPPERCASE) and optional `unit`
   - `levels[]`: index 0 is the free default
   - `costs[]`: `costs[0]` is always 0 and must be the same length as `levels`
2. Wire it in: replace the hard-coded config read at the point of use with `this._getUpgradeValue('<id>')`. If the stat needs its own timer or check (as the fire-rate cooldown uses `_fireTimer`), add it to the constructor, `_resetGame` and the relevant update path.
3. Upgrade state (`_upgradeState`) persists across levels and resets only in `_resetGame`. Nothing extra is needed unless you add new state.
4. Document the upgrade in `UPGRADE.md` with a short description and a Tier / Value / Cost table.
5. Verify:
   - Run `npm test`.
   - Run `npm run screenshot` to confirm the station still renders. The upgrade screen isn't reachable by the screenshot script, so to check the layout, drive it in Playwright: Space on START, wait for docked, ArrowUp to UPGRADE, then Space.
