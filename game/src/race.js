// The race itself: grid, countdown, laps, checkpoints, positions and results.
import { CARS, COUNTDOWN_SECONDS, LAPS, START_SPACING } from './config.js';
import { CENTRELINE, TRACK_LENGTH } from './track.js';
import { aiDrive, collideCars, makeCar, stepCar } from './car.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_RESULTS = 'results';

/** A seeded RNG so staged screenshots and AI wobble are repeatable. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh race: the chosen car at the back of a staggered 5-car grid. */
export function newRace(playerIndex) {
  const order = [...CARS.keys()];
  const grid = [playerIndex, ...order.filter((i) => i !== playerIndex)];
  const startIndex = 0;
  const cars = grid.map((defIndex, slot) => {
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -1 : 1;
    const behind = row * START_SPACING + (slot % 2) * START_SPACING * 0.5;
    const idx = (startIndex - Math.round(behind / 6) + CENTRELINE.length) % CENTRELINE.length;
    const car = makeCar(CARS[defIndex], idx, side * 26);
    // Unwrapped distance along the track; the grid sits just behind the line.
    car.along = -behind;
    car.maxFrac = 0;
    return car;
  });
  return {
    phase: PHASE_TITLE,
    cars,
    player: cars[0],
    playerIndex,
    time: 0,
    countdown: COUNTDOWN_SECONDS,
    results: [],
    rng: mulberry32(20261203),
    over: false,
  };
}

/** Start the countdown from the title screen. */
export function startRace(race) {
  race.phase = PHASE_COUNTDOWN;
  race.countdown = COUNTDOWN_SECONDS;
  race.time = 0;
  for (const car of race.cars) {
    car.lapStart = 0;
    car.bestLap = 0;
    car.lap = 1;
    car.checkpoints = 0;
    car.maxFrac = 0;
    car.finished = false;
    car.finishTime = 0;
  }
}

/** Total race progress for standings: unwrapped distance along the track. */
function progressOf(car) {
  return car.along;
}

/** Positions right now, best first, as car references. */
export function standings(race) {
  return [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return progressOf(b) - progressOf(a);
  });
}

/** 1-based position of a car. */
export function positionOf(race, car) {
  return standings(race).indexOf(car) + 1;
}

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

/** Record a car crossing the line: lap time, best lap, finish after lap 3. */
function crossLine(race, car) {
  const lapTime = race.time - car.lapStart;
  if (race.time > 1 && (car.bestLap === 0 || lapTime < car.bestLap)) car.bestLap = lapTime;
  car.lap += 1;
  car.lapStart = race.time;
  car.maxFrac = 0;
  if (car.lap > LAPS) {
    car.finished = true;
    car.finishTime = race.time;
    car.lap = LAPS;
    race.results.push(car);
    if (car === race.player) {
      race.phase = PHASE_RESULTS;
      race.over = true;
    }
  }
}

/** Advance the race one step; `drive` is the player's input for this step. */
export function stepRace(race, dt, drive) {
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = PHASE_RACING;
      race.time = 0;
      for (const car of race.cars) car.lapStart = 0;
    }
    return;
  }
  if (race.phase !== PHASE_RACING) return;
  race.time += dt;

  const n = CENTRELINE.length;
  for (const car of race.cars) {
    const isPlayer = car === race.player;
    const input = isPlayer ? drive : aiDrive(car, dt, 0.94 + (car.def.top - 600) / 900, race.time);
    const before = car.trackIndex;
    stepCar(car, dt, input);
    // Unwrap the index step so `along` grows monotonically around the loop.
    let d = car.trackIndex - before;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    car.along += d * 6;
    // A lap only counts after the car has swept three quarters of it: no
    // cutting the hairpin to teleport across the line.
    const lapStart = (car.lap - 1) * TRACK_LENGTH;
    const frac = Math.max(0, (car.along - lapStart) / TRACK_LENGTH);
    if (frac > car.maxFrac) car.maxFrac = frac;
    if (car.along >= car.lap * TRACK_LENGTH && car.maxFrac >= 0.75 && !car.finished) {
      crossLine(race, car);
    }
    car.progress = progressOf(car);
  }
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) collideCars(race.cars[i], race.cars[j]);
  }
}

/** Seconds as m:ss.t for the HUD and results table. */
export function formatTime(t) {
  if (!t || t <= 0) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
