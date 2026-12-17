## DEVTOOLS

### Dev sandbox (Level 0)

On the title screen, press **Shift + 0** to start a new game in the Level 0 dev sandbox instead of Level 1. This works without Dev-Tools mode, and the sandbox game starts with § 10,000 (`HUD.sandboxStartBucks` in `src/config.js`) so you can try the shop straight away. NEW CAMPAIGN always begins at Level 1.

Level 0's spawn list is `LEVEL_ZERO` in `src/levels.js`. Change it freely to test new entities and combinations. Finishing Level 0 continues to the normal station flow for Level 1, where the upgrade doors are still closed (they unlock after Level 1).

On the dev server (`npm run dev`) only, you can also add `?level=N` to the URL to make every new game start on level N.

### Dev-Tools mode

Once Dev-Tools mode is activated by pressing F2, the following commands become available. For all commands, press Shift + the letter.

W - immediately spawn the wormhole to the next level
G - Add one spacebuck to the player total
T - Add 1000 spacebucks to the player total
K - Knock 10% of max hp off the boss on screen (`BOSS.devDamage`), ignoring its shield and armour. Use it to step through boss phases and the death sequence. Works on the doppel Original too.

`LEVEL_ZERO` currently holds the Wrangler (warps in after 1 s with its herd of 3 tethered large rocks; set `herd: N` on its entry to change that) plus some small rocks as whip ammo. Or start the dev server with `?level=5` for the real fight.
