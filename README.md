# Kite Harbor GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/makaloni6/kart-racer-makefun/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/makaloni6/kart-racer-makefun/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Three laps around a harbour town on the day of its kite festival. You start last of eight karts; drift, items and
two shortcuts are how you finish first. It is a 3D game drawn with hand-written WebGL2 and no libraries: every kart,
house, sound and icon is made by the code in `game/src/`, and it plays offline.

![Racing through the item crates on lap 2](screenshots/1-cover.jpg)

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

## Play

| Key | Does |
| --- | --- |
| W / Up, S / Down | accelerate, brake and reverse |
| A D / Left Right | steer |
| Space or Shift | hold in a turn to drift; let go for the boost |
| E or left click | use the item you hold |
| P, R, M | pause, restart, mute |

- **Drift:** blue sparks pay a short boost, orange sparks a long one.
- **Items:** Gust (speed), Spin Top (seeks the kart ahead), Jelly (drop it behind), Bubble (blocks one hit) and
  Storm Kite (a comeback ride). The further back you are, the stronger the draw. A hit spins you once, then shields you.
- **Lagoon Leap:** the plank ramp after the hill cuts out the hairpin, if you bring a boost to clear the water.
- **Lighthouse Cut:** a narrow sand track behind the lighthouse. Slow on plain tyres, quick with a boost.

## Where things are

- `game/src/track/`: the circuit, its racing line and the shortcuts
- `game/src/sim/`: karts, drifting, laps, items, collisions and rival drivers, with no drawing in them
- `game/src/render/`: WebGL2, models, scenery, camera, effects and the overlay
- `game/src/shots.js`: the scenes behind `screenshots/`, taken from races run by the autopilot
- `tests/`: whole races without a browser (`npm test`)
- `tools/`: takes the screenshots and plays a race in Chromium with real key presses (needs Playwright)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
