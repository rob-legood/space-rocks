## DEVTOOLS

### Dev sandbox (Level 0)

On the title screen, press **Shift + 0** to start a new game in the Level 0 dev sandbox instead of Level 1. This works without Dev-Tools mode, and the sandbox game starts with § 10,000 (`HUD.sandboxStartBucks` in `src/config.js`) so you can try the shop straight away. NEW CAMPAIGN always begins at Level 1.

Level 0's spawn list is `LEVEL_ZERO` in `src/levels.js`. Change it freely to test new entities and combinations. Finishing Level 0 continues to the normal station flow for Level 1, where the upgrade doors are still closed (they unlock after Level 1).

On the dev server (`npm run dev`) only, you can also add `?level=N` to the URL to make every new game start on level N.

### Dev-Tools mode

Once Dev-Tools mode is activated by pressing F2, the following commands become available. For all commands, press Shift + the letter. Dev mode also shows a `[DEV]` tag at the top of the screen (on the title screen too) and the phase-threshold tick marks on the boss HP bar (hidden in normal play).

W - immediately spawn the wormhole to the next level
G - Add one spacebuck to the player total
T - Add 1000 spacebucks to the player total
K - Knock 10% of max hp off the boss on screen (`BOSS.devDamage`), ignoring its shield and armour. Use it to step through boss phases and the death sequence. Works on the doppel Original too.
J - Jump To: opens a level picker over whatever is on screen (title, station, mid-level, even the pause menu). ↑ / ↓ step one level (wrapping 1 ↔ 50), ← / → step ten, SPACE/ENTER jumps and Esc cancels. You land at that level's space dock, with its story transmission. Mid-run your score, lives, upgrades and opened doors carry over, and doors unlocked by the new level open as usual when you close the story. From the title, intro or game-over screen it starts a fresh run on that level, like `?level=N`. Picker layout and the ← / → step size are in `DEV_JUMP` in `src/config.js`.

`LEVEL_ZERO` currently holds the Queen (hp 80): shoot the one small rock, then fly to the exit that opens. Shift+K stops at 15%, when she comes through; after that each press breaks a bolt. Or start the dev server with `?level=35` for the real fight. The other bosses are in its spawn list, commented out.
