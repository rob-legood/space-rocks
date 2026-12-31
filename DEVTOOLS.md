## DEVTOOLS

### Dev sandbox (Level 0)

On the title screen, press **Shift + 0** to start a new game in the Level 0 dev sandbox instead of Level 1. This works without Dev-Tools mode, and the sandbox game starts with § 10,000 (`HUD.sandboxStartBucks` in `src/config.js`) so you can try the shop straight away: the upgrade bay is open and every door is there to buy, whatever level it normally unlocks at. WEAPONS, THRUSTERS, HEAT SINK and COOLANT are already open, at Level 1. NEW CAMPAIGN always begins at Level 1.

Level 0's spawn list is `LEVEL_ZERO` in `src/levels.js`. Change it freely to test new entities and combinations. Finishing Level 0 continues to the normal station flow for Level 1, and the doors stay open.

On the dev server (`npm run dev`) only, you can also add `?level=N` to the URL to make every new game start on level N.

### Testing PAY IT BACKWARD

Its tier is stored in the browser, so it changes every new campaign on that machine. In the browser console, then reload:
- **See the head start:** `localStorage.setItem('space-rocks.timeline', '{"v":1,"tier":2}')` (tier 0 to 4), then NEW CAMPAIGN.
- **Go back to a first campaign:** press Shift+U on the title screen in Dev-Tools mode (below), or `localStorage.removeItem('space-rocks.timeline')`.

### Testing DO NOT OPEN. EVER.

The dev sandbox (Shift+0) has the door for sale and never stores it, so its first opening can be replayed there. In a campaign it opens for good; to undo that, press Shift+U on the title screen in Dev-Tools mode, or run `localStorage.removeItem('space-rocks.portal')` in the browser console and reload. To start with it open, `localStorage.setItem('space-rocks.portal', 'open')`.

### Dev-Tools mode

Once Dev-Tools mode is activated by pressing F2, the following commands become available. For all commands, press Shift + the letter. Dev mode also shows a `[DEV]` tag at the top of the screen (on the title screen too) and the phase-threshold tick marks on the boss HP bar (hidden in normal play).

H - Help: lists every dev key on screen, over whatever is running, which freezes until Shift+H or Esc closes it. The list is `DEV_HELP.keys` in `src/config.js`: **a new dev key must be added there as well as here** (a unit test fails if it's missing).
X - immediately spawn the wormhole to the next level
G - Add one spacebuck to the player total
T - Add 1000 spacebucks to the player total
N - On the title screen: unlock NIGHTMARE CAMPAIGN and play the scene that adds it to the menu (Esc skips it). To test a later Nightmare level, start a Nightmare run and then use Shift+J, which keeps the mode.
U - On the title screen: forget NIGHTMARE CAMPAIGN and the doors that outlive a run (PAY IT BACKWARD and DO NOT OPEN. EVER.), so NEW CAMPAIGN starts like a first one. Dev mode lists what is unlocked under the `[DEV]` tag there. A saved run that owns one brings it back if you CONTINUE it; the player's own SETTINGS > RESET CAMPAIGN erases the saved run as well.
K - Knock 10% of max hp off the boss on screen (`BOSS.devDamage`), ignoring its shield and armour. Use it to step through boss phases and the death sequence.
J - Jump To: opens a level picker over whatever is on screen (title, station, mid-level, even the pause menu). ↑ / ↓ step one level (wrapping 1 ↔ 50), ← / → step ten, SPACE/ENTER jumps and Esc cancels. You land at that level's space dock, with its story transmission. Mid-run your score, lives, upgrades and opened doors carry over, doors from the levels you skipped are already lit, and doors new at that level light up as usual when you close the story. From the title, intro or game-over screen it starts a fresh run on that level, like `?level=N`. Picker layout and the ← / → step size are in `DEV_JUMP` in `src/config.js`.

`LEVEL_ZERO` currently holds L50's Truth Engine (`TRUTH` in `src/config.js`, boss name `truth`) on its own, without L50's opening wave. It swaps places with you: you steer a rock (SPACE lunges) and it flies your ship. Crushing the ship cracks the screen; the last crack (3, then 2, then 2) opens a 12 s free-for-all, in which your flights from earlier rounds replay beside you. The Engine's shell bursts with the screen and shows its heart, then closes piece by piece until time is up. Then it heals and starts again. Round 2 is another warp: time only moves while you turn, thrust or fire, and three anchors have to be shot from inside their rings. The third (`src/entities/bosses/truth-hole.js`): you're a black hole; hold SPACE to pull, and drag three rocks through the Engine without swallowing too many. One warp a round, in the order of the spawn entry's `warps` (`['hole', 'still', 'rock']` for now, so the newest comes first; without it, `TRUTH.warps`), and it can be killed from round 3 on. From round 3 a kill is a false victory: it comes back and swaps with you once more (`src/entities/bosses/truth-boss.js`). You're the Engine, and your own recorded flights attack you, four lives each. When the last is gone comes the finale (`src/entities/bosses/truth-finale.js`, `TRUTH_FINALE` in `src/config.js`), in which nothing can kill you: the bosses you killed come back one by one, the Queen turns on the Engine and tears at the Engine's shell, a Mulligan brings back the Original and then hundreds of captains, and the last shot is yours. **The entry has `start: 'finale'` for now, which goes straight there.** `start: 'boss'` goes to You're the Boss, against made-up flights; take `start` out for the whole fight. Shift+K crushes the ship, breaks an anchor or lands a rock, during a warp, takes a life from a past self when you're the boss, and damages the Engine in the free-for-all. In the finale it fells a boss once the captains are winning, drops the heart to a sliver, and lands the last shot.

L45's Architect (`DREADNOUGHT` in `src/config.js`) is commented out there, with a 50 hp core instead of 100 to suit a ship with no upgrades: fly in through the bow, shoot both hangar locks, get past the trams, presses and lasers, clear the barracks, shoot the reactor's four couplings and the reactor, then outrun the fire through the hole it leaves in the right-hand wall (it pulls you over to it). The camera then pulls out twice, the second time far enough to show the whole ship. Touching a wall is fatal without a shield. **Before the reactor, Shift+K skips to the next checkpoint** (hangar, tram tunnel, foot of the shaft, top of the shaft, barracks, reactor) instead of doing damage. In the reactor it hurts the core as usual, couplings or not.

The Original is commented out there (hp 120 a life, `ORIGINAL` in `src/config.js`): he moves as you move, reflected through the printer in the middle. Fly him into a rock and his tether comes off: he drifts for 10 s while the printer sends out drones and rocks; shoot him then. Out of hp, the printer heals him while it prints two copies of him; Shift+K gets you there quickly but can't cut a heal short. From the second life the printer flies him as other captains would, and shooting through the cable makes him tumble. After the second heal he turns on the printer, and Shift+K lands a ram for him. The other bosses are in the spawn list, commented out.
