# EMBER DRIFT — Sunset Loop

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Bradestudio/ember-drift/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Bradestudio/ember-drift/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

An original top-down racing game for the make.fun "Make the best racing game"
bounty (`best-racing-game-20261202-2000`).

Race 3 laps of the Sunset Loop against 4 rivals — and against the sun itself.
Every lap the light sinks a little lower: golden hour, then dusk, then last
light with your headlights on. Drift the corners to charge your boost meter,
then spend it on the straights. Corners reward braking early, the field stays
close all race, and the finish line decides everything.

## How to play

- **WASD / arrow keys** — steer and drive (Up = accelerate, Down = brake/reverse)
- **SHIFT** — drift through a corner (tail slides out, charges the boost meter)
- **SPACE** — boost, when the meter has charge
- **Mouse** — pick your car on the title screen, click START RACE
- **← → then ENTER** — pick a car without the mouse
- **P** — pause, **M** — mute, **R** — restart the race

## The twist: drift to boost, race the sunset

- **Drift charges boost.** Hold SHIFT and steer hard at speed and the tail
  slides out, laying smoke and filling the boost meter. Boost on the exit
  and you fly.
- **The sun sets as you race.** Lap 1 is golden hour, lap 2 is dusk, lap 3
  is last light — headlights on, shadows long. Finish before night falls.
- **Five cars, five silhouettes.** Ember (balanced), Comet (top speed),
  Bramble (grip), Violet (launch), Goldie (acceleration). Pick one; the
  other four race you, each with its own pace and line.
- **Off-track costs you.** Run wide onto the grass and the car bogs down —
  stay on the asphalt, clip the red-and-white curbs, mind the hairpins.

## HUD

Lap counter and race timer (top left), speed in km/h and your position
(top right), boost meter (bottom left), live minimap with every car
(bottom right), and the sinking sun (top right of the track).

## Run it

Serve `game/` with any static server (`node serve.ts` → http://localhost:8080)
and open `game/index.html` in desktop Chrome. No network, no build step,
no external assets — all art and sound are drawn and synthesised in code.
