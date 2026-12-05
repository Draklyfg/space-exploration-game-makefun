# space-exploration-game-makefun

[![Best Space Exploration Game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/draklyfg/space-exploration-game-makefun/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/draklyfg/space-exploration-game-makefun/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**Emberdrift Survey** — pilot the survey skiff *Lantern* through the Ember Reach star system. Scan seven original worlds, mine the asteroid belt, resolve drifting signal anomalies, and mind your fuel: every burn is a decision, and the survey window lasts only eight minutes.

## How to play

- **W** thrust · **A / D** steer · **S** brake — the skiff drifts, so fly ahead of where you want to be.
- **Hold E** near a planet to scan it (first scan surveys the world and banks its yield), near an asteroid to mine ore.
- **Click the map** to set a nav marker — a dashed line, a distance readout, and a plan.
- **Dock at Lantern Station** (near Hearth) to refuel and repair. **Skim Zephyr's cloud tops** for hydrogen when the station is too far.
- Watch the **fuel gauge** and the **8:00 clock**: run dry far from help, or let the window close, and the survey ends. Survey all seven worlds for the best grade.

What you are looking at: the top bar shows ore, bio, data, score, fuel, hull and time left; the right panel is the discovery log; the bottom-left map shows the whole Reach, surveyed worlds in gold.

## Run it

No build step, no network requests — plain static files.

```sh
cd game
python3 -m http.server 8000
```

Then open http://localhost:8000 in a desktop browser. Keyboard and mouse only; sound is synthesized in the browser and can be muted with **M**.

## Layout

- `game/index.html` — page shell and canvas
- `game/src/main.js` — bootstrap, game loop, phases, demo presets
- `game/src/world.js` — the Ember Reach star system (planets, belt, anomalies)
- `game/src/ship.js` — skiff physics, fuel, hull
- `game/src/input.js` — keyboard and mouse, nav marker
- `game/src/scan.js` — scanning, mining, scooping, docking, discovery log
- `game/src/render.js` — all canvas drawing: starfield, planets, HUD, minimap
- `game/src/random.js` — seeded random numbers
- `game/src/audio.js` — synthesized sound effects (WebAudio, no files)
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

MIT licensed. Built for the make.fun best space exploration game bounty.

---

[Build software for cash rewards](https://make.fun/?ref=5w65hma6)
