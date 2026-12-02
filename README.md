# STAR SALVAGE

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/walterhayes1918-lab/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/walterhayes1918-lab/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game built for the [make.fun "Make the best arcade game" bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

**STAR SALVAGE** is a vertical arcade space shooter. Pilot a salvage skiff through
waves of rogue drones, blast them apart, and collect the salvage cores they drop.
Chain kills and cores to build a combo multiplier — but one hit breaks the chain.

## How to play

- **Move:** Arrow keys / WASD, or steer with the mouse
- **Fire:** hold Space or the mouse button
- **Pulse bomb:** X (or right-click) — clears nearby hazards; recharges by collecting cores
- **Restart instantly:** R after game over

## Features

- Escalating waves: drifters, weavers, splitters, and tanky elites
- Power-ups: Spread shot, Shield, Rapid fire, Magnet
- Combo scoring that pays for risk, with a persistent high score
- Particles, hit flashes, damage numbers, screen shake, and hitstop
- Synthesized WebAudio sound effects — no audio files, no network requests

## Play it

Open `game/index.html` in a desktop browser (serve the `game/` folder with any
static HTTP server, e.g. `python3 -m http.server --directory game`). The game
runs entirely offline from its own files.

## Layout

- `main.ts` — entry program: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json`
- `game/` — the playable game (plain Canvas 2D, no dependencies)
- `screenshots/` — real renders of the game
- `vendor/makefun-game.ts` — make.fun game library, copied from the kit unchanged

## License

MIT — see [LICENSE](LICENSE).
