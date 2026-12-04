[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sura19/space-exploration-game-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sura19/space-exploration-game-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Vela Drift — Chart the Kestrel Reach

A complete, original 2D space exploration game that plays offline in a desktop browser from its own files. No network, no downloaded assets — all art is drawn in code and all sound is synthesised with WebAudio.

You fly the survey skiff **SSV Kestrel** across the Kestrel Reach, a 2600×1800 star map with seven original systems: Auralis, Brindle, Corvo, Kaveth, Lumen, Sable and Irix. **Scan all 7 systems, then fly to the Relay Beacon and light it** before your fuel runs out or the 10-minute mission clock expires.

## Why every route is a decision

- **Fuel** drains on every burn and every scan. Helium-3 clouds refuel you — flying out of your way for one is a real choice.
- **Time** runs the whole mission. Detours for relics and data buoys pay score, but the clock never stops.
- **Discoveries change the next move**: each scan logs what the planet hides and points you at the next system; asteroids cost hull on every hit.
- **Win**: all 7 systems charted + beacon lit (fuel and time left become bonus points). **Lose**: fuel empty, hull breached, or clock expired.

## How to play

Serve the game locally (`node serve.ts`, then open http://localhost:8080) or open `game/index.html` from any static server.

| Control | What it does |
| --- | --- |
| WASD / Arrow keys | Thrust (with drift — the ship keeps sliding) |
| Click a point | Fly there (autopilot thrust) |
| E (hold, near a planet) | Scan the system / light the beacon |
| Space | Tractor pulse — pulls nearby nodes in |
| P / Esc | Pause · M mute |

HUD: objective banner and score up top, fuel + hull bars, the systems list (with distances), cargo counts (Helium-3 / Relics / Data), the discovery log, a star-map minimap, and an arrow pointing to your next uncharted system.

## Structure

- `game/src/config.js` — tuning, colours, the seven systems, the beacon
- `game/src/random.js` — seeded random (repeatable starfields and layouts)
- `game/src/world.js` — rules and state: ship physics, scanning, cargo, asteroids, win/lose
- `game/src/input.js` — keyboard + mouse, click-to-fly steering
- `game/src/audio.js` — synthesised WebAudio sounds (thruster hum, blips, chimes, fanfare)
- `game/src/render.js` — all drawing: star map, planets, ship, HUD, title/win/lose screens
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|discovery|victory&seed=1`)
- `game/src/main.js` — boot and the fixed-step game loop
- `main.ts` — the hand-in program (Node 22): copies `game/` + `screenshots/` and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).
