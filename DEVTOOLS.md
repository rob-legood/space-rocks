## DEVTOOLS

### Dev sandbox (Level 0)

On the title screen, press **Shift + 0** to start a new game in the Level 0 dev sandbox instead of Level 1. This works without Dev-Tools mode, and the sandbox game starts with § 10,000 (`HUD.sandboxStartBucks` in `src/config.js`) so you can try the shop straight away: the upgrade bay is open and every door is there to buy, whatever level it normally unlocks at. NEW CAMPAIGN always begins at Level 1.

Level 0's spawn list is `LEVEL_ZERO` in `src/levels.js`. Change it freely to test new entities and combinations. Finishing Level 0 continues to the normal station flow for Level 1, and the doors stay open.

On the dev server (`npm run dev`) only, you can also add `?level=N` to the URL to make every new game start on level N.

### Dev-Tools mode

Once Dev-Tools mode is activated by pressing F2, the following commands become available. For all commands, press Shift + the letter. Dev mode also shows a `[DEV]` tag at the top of the screen (on the title screen too) and the phase-threshold tick marks on the boss HP bar (hidden in normal play).

X - immediately spawn the wormhole to the next level
G - Add one spacebuck to the player total
T - Add 1000 spacebucks to the player total
K - Knock 10% of max hp off the boss on screen (`BOSS.devDamage`), ignoring its shield and armour. Use it to step through boss phases and the death sequence. Works on the doppel Original too.
J - Jump To: opens a level picker over whatever is on screen (title, station, mid-level, even the pause menu). ↑ / ↓ step one level (wrapping 1 ↔ 50), ← / → step ten, SPACE/ENTER jumps and Esc cancels. You land at that level's space dock, with its story transmission. Mid-run your score, lives, upgrades and opened doors carry over, and doors unlocked by the new level open as usual when you close the story. From the title, intro or game-over screen it starts a fresh run on that level, like `?level=N`. Picker layout and the ← / → step size are in `DEV_JUMP` in `src/config.js`.

`LEVEL_ZERO` currently holds the prototype of the Original (hp 120 a life, `ORIGINAL` in `src/config.js`): he moves as you move, reflected through the printer in the middle. Fly him into a rock and his tether comes off: he drifts for 10 s while the printer sends out drones and rocks; shoot him then. Out of hp, the printer heals him while it prints two copies of him; Shift+K gets you there quickly but can't cut a heal short. From the second life the printer flies him as other captains would, and shooting through the cable makes him tumble. After the second heal he turns on the printer, and Shift+K lands a ram for him. L40 itself still has the old doppel Original. The other bosses are in the spawn list, commented out.
