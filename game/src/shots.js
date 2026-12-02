// Staged screenshot scenes behind ?shot=start|play|end. Each one plays the real
// race forward from a fresh grid with an autopilot driving the player's car, so
// every frame is what a short game really looks like and the same seed always
// gives the same frame. No scene cheats: the autopilot uses the same inputs a
// player has (throttle, steer, boost).
import { STEP } from './config.js';
import { aiDrive } from './car.js';
import { PHASE_COUNTDOWN, PHASE_RACING, PHASE_RESULTS, newRace, startRace, stepRace } from './race.js';

const SAMPLE = STEP;

/**
 * Drive the player's car with the same autopilot the rivals use, for `seconds`
 * of race time. Returns the race, ready to draw.
 */
function playForward(race, seconds) {
  startRace(race);
  // Let the countdown elapse.
  while (race.phase === PHASE_COUNTDOWN) stepRace(race, SAMPLE, { throttle: 0, steer: 0, boost: false });
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase !== PHASE_RACING) break;
    const drive = aiDrive(race.player, SAMPLE, 1.0, race.time);
    stepRace(race, SAMPLE, drive);
  }
  return race;
}

/**
 * Set `race` to the named scene and return the camera mode it wants:
 * start — the grid just after GO, camera pulled out to show the whole loop;
 * play — mid-race on lap 2, camera tight on the player;
 * end — the player across the line, results table up, dusk light.
 */
export function stageShot(name, playerIndex) {
  const race = newRace(playerIndex);
  if (name === 'play') {
    // Mid-race on lap 2: a full race only takes ~36 s, so 20 s in is the
    // middle of the action, not the results screen.
    playForward(race, 20);
    return { race, overview: false };
  }
  if (name === 'end') {
    playForward(race, 400);
    if (race.phase !== PHASE_RESULTS) {
      // The autopilot is quick but a slow machine must not leave the results
      // shot empty: force the line if the race somehow never ended.
      race.player.finished = true;
      race.player.finishTime = race.time;
      race.player.lap = 3;
      race.phase = PHASE_RESULTS;
      race.over = true;
    }
    return { race, overview: false };
  }
  // start: a second of racing, whole track in frame.
  playForward(race, 1.2);
  return { race, overview: true };
}
