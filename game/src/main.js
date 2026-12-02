// Ember Drift — Sunset Loop: the game loop. Owns the canvas, the screen state
// (title, countdown, racing, results, paused), the car-select choice, particles
// and the staged ?shot= scenes used for screenshots.
import { CARS, COUNTDOWN_SECONDS, STEP, VIEW_H, VIEW_W } from './config.js';
import { makeInput, readDrive, consumeClick, pressed } from './input.js';
import { makeAudio } from './audio.js';
import { newRace, startRace, stepRace, PHASE_TITLE, PHASE_COUNTDOWN, PHASE_RACING, PHASE_RESULTS } from './race.js';
import { draw, makeCamera, spawnBoost, spawnDust, spawnSmoke, updateCamera } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = makeInput(canvas);
const audio = makeAudio();

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed') || '0');
const playerIndex = Number.isInteger(seedParam) && seedParam >= 0 && seedParam < CARS.length ? seedParam : 0;

let race;
let cam = makeCamera();
let selected = playerIndex;
let paused = false;
let lastCount = COUNTDOWN_SECONDS + 1;
let lastLap = 1;
let regions = {};

if (shotName) {
  const staged = stageShot(shotName, playerIndex);
  race = staged.race;
  cam.overview = staged.overview;
  if (staged.overview) cam.zoom = 0.4;
  else cam.overview = false;
  // Point the camera at the player for the tight shots.
  if (!staged.overview) {
    cam.x = race.player.x;
    cam.y = race.player.y;
    cam.zoom = 0.92;
  }
  updateCamera(cam, race, 1);
  regions = draw(ctx, race, cam, input, selected, 0);
  document.title = `Ember Drift — shot ${shotName}`;
} else {
  race = newRace(selected);
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    while (acc >= STEP) {
      tick(STEP);
      acc -= STEP;
    }
    updateCamera(cam, race, dt);
    regions = draw(ctx, race, cam, input, selected, dt);
  }
  requestAnimationFrame(frame);
}

/** One fixed step of game logic. */
function tick(dt) {
  const click = consumeClick(input);
  if (click) audio.unlock();

  if (race.phase === PHASE_TITLE) {
    if (click && regions.cards) {
      for (const card of regions.cards) {
        if (click.x >= card.x && click.x <= card.x + card.w && click.y >= card.y && click.y <= card.y + card.h) {
          selected = card.index;
          race = newRace(selected);
          audio.unlock();
        }
      }
      if (regions.button && click.x >= regions.button.x && click.x <= regions.button.x + regions.button.w && click.y >= regions.button.y && click.y <= regions.button.y + regions.button.h) {
        startRace(race);
        audio.unlock();
      }
    }
    if (pressed(input, 'ArrowLeft', 'KeyA')) {
      selected = (selected + CARS.length - 1) % CARS.length;
      race = newRace(selected);
      input.keys.delete('ArrowLeft');
      input.keys.delete('KeyA');
    }
    if (pressed(input, 'ArrowRight', 'KeyD')) {
      selected = (selected + 1) % CARS.length;
      race = newRace(selected);
      input.keys.delete('ArrowRight');
      input.keys.delete('KeyD');
    }
    if (pressed(input, 'Enter', 'Space')) {
      startRace(race);
      audio.unlock();
    }
    return;
  }

  if (pressed(input, 'KeyP')) {
    paused = !paused;
    input.keys.delete('KeyP');
  }
  if (paused) {
    audio.engineOff();
    return;
  }

  if (pressed(input, 'KeyM')) {
    audio.toggleMute();
    input.keys.delete('KeyM');
  }
  if (pressed(input, 'KeyR') && (race.phase === PHASE_RACING || race.phase === PHASE_RESULTS)) {
    race = newRace(selected);
    startRace(race);
    paused = false;
    lastLap = 1;
    lastCount = COUNTDOWN_SECONDS + 1;
    input.keys.delete('KeyR');
  }

  if (race.phase === PHASE_COUNTDOWN) {
    const n = Math.ceil(race.countdown);
    if (n !== lastCount && n > 0) {
      audio.count(n === 1);
      lastCount = n;
    }
    if (race.countdown <= 0.2 && lastCount !== 0) {
      audio.count(true);
      lastCount = 0;
    }
    stepRace(race, dt, { throttle: 0, steer: 0, boost: false });
    return;
  }

  if (race.phase === PHASE_RESULTS) {
    audio.engineOff();
    if (click && regions.againButton) {
      const b = regions.againButton;
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        race = newRace(selected);
        startRace(race);
        lastLap = 1;
        lastCount = COUNTDOWN_SECONDS + 1;
      }
    }
    return;
  }

  if (race.phase === PHASE_RACING) {
    const drive = readDrive(input);
    const beforeLap = race.player.lap;
    stepRace(race, dt, drive);
    const p = race.player;
    if (race.player.lap !== beforeLap) {
      audio.checkpoint();
      lastLap = race.player.lap;
    }
    if (p.drifting) spawnSmoke(p.x - Math.cos(p.angle) * 18, p.y - Math.sin(p.angle) * 18);
    if (p.offTrack && Math.abs(p.speed) > 80) spawnDust(p.x, p.y);
    if (p.boosting) spawnBoost(p.x - Math.cos(p.angle) * 24, p.y - Math.sin(p.angle) * 24, p.angle);
    audio.engine(Math.abs(p.speed), p.def.top, p.boosting);
    if (race.phase === PHASE_RESULTS) audio.finish();
    statusEl.textContent = `Lap ${Math.min(p.lap, 3)} of 3, ${Math.round(Math.abs(p.speed) * 0.42)} kilometres per hour.`;
  }
}
