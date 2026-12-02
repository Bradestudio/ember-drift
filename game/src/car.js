// One race car: arcade physics with drift and boost, plus the AI that drives rivals.
import { PHYSICS, ROAD_HALF } from './config.js';
import { bendAhead, headingAt, nearestOnTrack, pointAhead } from './track.js';

export const CAR_LENGTH = 44;
export const CAR_WIDTH = 22;

/** A fresh car on the grid, facing along the track at sample `startIndex`. */
export function makeCar(def, startIndex, lateral = 0) {
  const heading = headingAt(startIndex);
  const px = Math.cos(heading + Math.PI / 2);
  const py = Math.sin(heading + Math.PI / 2);
  const p = pointAhead(startIndex, 0);
  return {
    def,
    x: p.x + px * lateral,
    y: p.y + py * lateral,
    angle: heading,
    speed: 0,
    velX: 0,
    velY: 0,
    boost: 40,
    boosting: false,
    drifting: false,
    offTrack: false,
    trackIndex: startIndex,
    trackDist: 0,
    finished: false,
    finishTime: 0,
    lap: 1,
    progress: 0,
    bestLap: 0,
    lapStart: 0,
    checkpoints: 0,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Advance one car a step. `drive` is { throttle: -1..1, steer: -1..1, boost: bool, drift: bool }.
 * The car keeps a velocity vector: steering turns the nose, grip pulls the velocity
 * toward the nose, and drifting loosens that grip so the tail slides out.
 */
export function stepCar(car, dt, drive) {
  const top = car.def.top * (car.boosting ? PHYSICS.boostTop : 1);
  const near = nearestOnTrack(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.trackDist = near.dist;
  car.offTrack = near.dist > ROAD_HALF;
  const maxHere = car.offTrack ? top * PHYSICS.offTrackMax : top;

  const speedFactor = Math.min(1, Math.abs(car.speed) / 220);
  const steerAuthority = 1 - Math.min(0.35, Math.abs(car.speed) / top) * 0.35;
  const wantDrift = drive.drift && Math.abs(drive.steer) > 0.5 && Math.abs(car.speed) > PHYSICS.driftSpeed && drive.throttle > 0;
  car.drifting = wantDrift && !car.offTrack;
  const grip = car.drifting ? PHYSICS.driftGrip : PHYSICS.grip * car.def.grip;

  car.angle += drive.steer * PHYSICS.steerRate * speedFactor * steerAuthority * dt * Math.sign(car.speed || 1);

  let accel = 0;
  if (drive.throttle > 0) accel = PHYSICS.accel * car.def.accel * drive.throttle;
  else if (drive.throttle < 0) accel = car.speed > 12 ? -PHYSICS.brake : PHYSICS.accel * 0.55 * drive.throttle;

  car.boosting = false;
  if (drive.boost && car.boost > 0 && car.speed > 60 && drive.throttle > 0) {
    car.boosting = true;
    accel += PHYSICS.boostAccel;
    car.boost = Math.max(0, car.boost - PHYSICS.boostDrain * dt);
  }
  if (car.drifting) car.boost = Math.min(100, car.boost + PHYSICS.boostCharge * dt);

  car.speed += accel * dt;
  car.speed -= car.speed * (car.offTrack ? PHYSICS.offTrackDrag : PHYSICS.drag) * dt * 0.4;
  if (car.speed > maxHere) car.speed = Math.max(maxHere, car.speed - PHYSICS.brake * dt);
  if (car.speed < -PHYSICS.reverseMax) car.speed = -PHYSICS.reverseMax;
  if (Math.abs(car.speed) < 4 && drive.throttle === 0) car.speed = 0;

  // Blend velocity toward the nose direction; low grip while drifting slides wide.
  const noseX = Math.cos(car.angle);
  const noseY = Math.sin(car.angle);
  const blend = Math.min(1, grip * dt);
  car.velX += (noseX * car.speed - car.velX) * blend;
  car.velY += (noseY * car.speed - car.velY) * blend;
  car.x += car.velX * dt;
  car.y += car.velY * dt;
  return car;
}

/** Simple bumper contact: push two overlapping cars apart, swap a little speed. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_LENGTH * 0.85;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const swap = (a.speed - b.speed) * 0.12;
  a.speed -= swap;
  b.speed += swap;
}

/**
 * The autopilot that drives the rivals (and stages the screenshots): aim at a
 * point ahead on the centreline, brake for bends, boost on straights.
 */
export function aiDrive(car, dt, skill, raceTime) {
  // Off the road, the only job is getting back on it: aim at the nearest
  // centreline point, not at a point far ahead across the infield.
  if (car.offTrack) {
    const near = pointAhead(car.trackIndex, 0);
    const desired = Math.atan2(near.y - car.y, near.x - car.x);
    const steer = Math.max(-1, Math.min(1, wrapAngle(desired - car.angle) / 0.6));
    return { throttle: 0.6, steer, boost: false, drift: false };
  }
  const look = 70 + Math.abs(car.speed) * 0.3;
  const target = pointAhead(car.trackIndex, look);
  // Aim a little to one side of the centreline so rivals spread out instead
  // of driving in perfect formation.
  const lat = aiLateral(car, raceTime);
  target.x += Math.cos(target.heading + Math.PI / 2) * lat;
  target.y += Math.sin(target.heading + Math.PI / 2) * lat;
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  let steer = wrapAngle(desired - car.angle) / 0.9;
  steer = Math.max(-1, Math.min(1, steer));
  const bend = bendAhead(car.trackIndex, 30);
  const cornerSpeed = car.def.top * (1 - bend * 0.62) * skill;
  // Brake for real when arriving too fast: easing off still accelerates, so
  // only a negative throttle sheds speed before a hairpin.
  const throttle = Math.abs(car.speed) > cornerSpeed ? -1 : 1;
  const boost = bend < 0.12 && car.boost > 55 && Math.abs(car.speed) > 300;
  // Drift the sweepers on purpose to charge the boost meter: only where the
  // bend is moderate, the speed is high and the meter wants filling.
  const drift = bend > 0.22 && bend < 0.65 && Math.abs(car.speed) > 380 && car.boost < 85;
  // A little wobble so rivals do not drive in perfect formation.
  const wobble = Math.sin(raceTime * 0.9 + car.def.top) * 0.06;
  return { throttle, steer: Math.max(-1, Math.min(1, steer + wobble)), boost, drift };
}

/** Where a rival sits sideways on the road, so the field spreads out. */
export function aiLateral(car, raceTime) {
  return Math.sin(raceTime * 0.23 + car.def.top * 1.7) * 26;
}
