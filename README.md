# Space Rocks

You are the Last Captain, flying the Last Crappy Ship (aka the Rusty Lemon, aka
the Inevitable Disappointment). Clear the rocks clogging the warp tunnels, dodge
hazards that get stranger by the act, spend your coins on upgrades at the space
station between missions, and work out who is really sending you out there.

- A 50-level story campaign in five acts, with a captain's log that has opinions
- Enemies, drones, bombers, mines, comets, black holes and plasma clouds
- A harder Nightmare Campaign, unlocked by finishing the first one
- Bosses, from the Wrangler and its rock herd to an echo of your own ship
- Ship upgrades bought with coins, platinum and dilithium
- Line-vector graphics, procedural sound effects and a procedural soundtrack

Built with vanilla JS + Vite + Canvas 2D, with no runtime dependencies.

## Quick start

```sh
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

## Controls

| Key             | Action                   |
| --------------- | ------------------------ |
| ← / A           | Rotate left              |
| → / D           | Rotate right             |
| ↑ / W           | Thrust                   |
| ↓ / S           | Call one of the Queen's children, once THE NURSERY is open (after level 35) |
| Space / Enter   | Fire (hold to auto-fire); select and continue in menus |
| Esc / P         | Pause; at the station, also SAVE & QUIT |

### Controller

Plug one in and press a button. The browser has to recognise it as a standard gamepad (Xbox pads and most others do).

| Control                    | Action                   |
| -------------------------- | ------------------------ |
| Left stick                 | Turn to face where the stick points |
| D-pad ← →                  | Rotate                   |
| LB / RB / LT / RT / D-pad up | Thrust                 |
| A                          | Fire (hold to auto-fire); select and continue in menus |
| Y / D-pad down             | Call one of the Queen's children |
| Start                      | Pause                    |
| B                          | Back, cancel or skip in menus |

## Development

See [CLAUDE.md](CLAUDE.md) for commands and the file map, and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the game works.
[LEVELS.md](LEVELS.md), [UPGRADE.md](UPGRADE.md), [SONGS.md](SONGS.md) and
[DEVTOOLS.md](DEVTOOLS.md) cover the levels, upgrades, music and dev tools.
