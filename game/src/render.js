// Everything the player sees: the track, the cars, the HUD, the minimap and the
// title / countdown / results screens. All drawing is plain canvas 2D, no images.
import { CARS, LAPS, ROAD_HALF, SUNSET, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { CENTRELINE, TRACK_LENGTH, headingAt } from './track.js';
import { CAR_LENGTH, CAR_WIDTH } from './car.js';
import { formatTime, ordinal, PHASE_COUNTDOWN, PHASE_RACING, PHASE_RESULTS, PHASE_TITLE, positionOf } from './race.js';
import { mulberry32 } from './race.js';

const particles = [];
const rng = mulberry32(777);
const trees = [];
for (let i = 0; i < 90; i += 1) {
  trees.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, r: 10 + rng() * 16, shade: rng() });
}
const tufts = [];
for (let i = 0; i < 260; i += 1) {
  tufts.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, r: 2 + rng() * 5 });
}

export function spawnDust(x, y) {
  if (particles.length > 220) return;
  particles.push({ x, y, vx: (rng() - 0.5) * 40, vy: (rng() - 0.5) * 40, life: 0.7, max: 0.7, size: 5 + rng() * 6, color: '190,170,130' });
}
export function spawnSmoke(x, y) {
  if (particles.length > 220) return;
  particles.push({ x, y, vx: (rng() - 0.5) * 26, vy: (rng() - 0.5) * 26, life: 0.9, max: 0.9, size: 4 + rng() * 5, color: '220,220,220' });
}
export function spawnBoost(x, y, angle) {
  if (particles.length > 220) return;
  particles.push({ x, y, vx: -Math.cos(angle) * 160, vy: -Math.sin(angle) * 160, life: 0.28, max: 0.28, size: 5 + rng() * 4, color: '255,150,40' });
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Camera: follows the player with a little velocity lead, or frames the whole loop. */
export function makeCamera() {
  return { x: WORLD_W / 2, y: WORLD_H / 2, zoom: 0.5, overview: true };
}
export function updateCamera(cam, race, dt) {
  if (race.phase === PHASE_TITLE || cam.overview) {
    cam.x += (WORLD_W / 2 - cam.x) * Math.min(1, dt * 2);
    cam.y += (WORLD_H / 2 - cam.y) * Math.min(1, dt * 2);
    cam.zoom += (Math.min(VIEW_W / WORLD_W, VIEW_H / WORLD_H) * 0.98 - cam.zoom) * Math.min(1, dt * 2);
    return;
  }
  const p = race.player;
  const tx = p.x + p.velX * 0.28;
  const ty = p.y + p.velY * 0.28;
  cam.x += (tx - cam.x) * Math.min(1, dt * 5);
  cam.y += (ty - cam.y) * Math.min(1, dt * 5);
  cam.zoom += (0.92 - cam.zoom) * Math.min(1, dt * 2);
}

function drawGround(ctx, cam, lap) {
  const mood = SUNSET[Math.min(lap - 1, 2)];
  ctx.fillStyle = mood.grass;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Mown stripes across the infield, for texture at speed.
  ctx.save();
  ctx.translate(-cam.x * cam.zoom + VIEW_W / 2, -cam.y * cam.zoom + VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.fillStyle = mood.grassDark;
  for (let y = 0; y < WORLD_H; y += 180) {
    if (Math.floor(y / 180) % 2 === 0) ctx.fillRect(0, y, WORLD_W, 90);
  }
  for (const t of tufts) {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTrack(ctx, cam) {
  ctx.save();
  ctx.translate(-cam.x * cam.zoom + VIEW_W / 2, -cam.y * cam.zoom + VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(CENTRELINE[0][0], CENTRELINE[0][1]);
    for (let i = 1; i < CENTRELINE.length; i += 1) ctx.lineTo(CENTRELINE[i][0], CENTRELINE[i][1]);
    ctx.closePath();
  };
  // Asphalt, then pale edges, then a dashed centre line.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trace();
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.stroke();
  trace();
  ctx.strokeStyle = '#e8e4d8';
  ctx.lineWidth = ROAD_HALF * 2 + 6;
  ctx.stroke();
  trace();
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.stroke();
  // Red/white curbs on the tight corners.
  ctx.lineWidth = 7;
  for (let i = 0; i < CENTRELINE.length; i += 12) {
    const h = headingAt(i);
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    const px = CENTRELINE[i][0];
    const py = CENTRELINE[i][1];
    ctx.strokeStyle = Math.floor(i / 12) % 2 === 0 ? '#d23b2e' : '#f2ede0';
    ctx.beginPath();
    ctx.moveTo(px + nx * (ROAD_HALF - 2), py + ny * (ROAD_HALF - 2));
    ctx.lineTo(px + nx * (ROAD_HALF + 5), py + ny * (ROAD_HALF + 5));
    ctx.stroke();
  }
  // Centre dashes.
  ctx.setLineDash([26, 30]);
  trace();
  ctx.strokeStyle = 'rgba(232,228,216,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  // Chequered start/finish line across the road at sample 0.
  const h0 = headingAt(0);
  const nx0 = Math.cos(h0 + Math.PI / 2);
  const ny0 = Math.sin(h0 + Math.PI / 2);
  const cell = 9;
  for (let r = -ROAD_HALF; r < ROAD_HALF; r += cell) {
    for (let c = 0; c < 2; c += 1) {
      const even = (Math.floor(r / cell) + c) % 2 === 0;
      ctx.fillStyle = even ? '#111' : '#fff';
      const cx = CENTRELINE[0][0] + nx0 * r + Math.cos(h0) * (c * cell - cell);
      const cy = CENTRELINE[0][1] + ny0 * r + Math.sin(h0) * (c * cell - cell);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(h0);
      ctx.fillRect(0, 0, cell, cell);
      ctx.restore();
    }
  }
  // Trees well clear of the road.
  for (const t of trees) {
    let near = false;
    for (let i = 0; i < CENTRELINE.length; i += 8) {
      const dx = CENTRELINE[i][0] - t.x;
      const dy = CENTRELINE[i][1] - t.y;
      if (dx * dx + dy * dy < (ROAD_HALF + 40) * (ROAD_HALF + 40)) {
        near = true;
        break;
      }
    }
    if (near) continue;
    ctx.fillStyle = t.shade > 0.5 ? '#4d7a33' : '#5d8a3c';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.arc(t.x + t.r * 0.4, t.y + t.r * 0.5, t.r * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** One car, drawn from above: silhouette by body type, number, drift smoke. */
function drawCar(ctx, car, isPlayer, lap) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow, stretched by the sinking sun.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  const shx = 6 + (lap - 1) * 5;
  roundRect(ctx, -CAR_LENGTH / 2 + shx, -CAR_WIDTH / 2 + 4, CAR_LENGTH, CAR_WIDTH, 8);
  ctx.fill();
  // Headlights on the last lap, as the light goes.
  if (lap >= 3) {
    const grad = ctx.createLinearGradient(CAR_LENGTH / 2, 0, CAR_LENGTH / 2 + 120, 0);
    grad.addColorStop(0, 'rgba(255,240,170,0.35)');
    grad.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(CAR_LENGTH / 2, -8);
    ctx.lineTo(CAR_LENGTH / 2 + 120, -34);
    ctx.lineTo(CAR_LENGTH / 2 + 120, 34);
    ctx.lineTo(CAR_LENGTH / 2, 8);
    ctx.closePath();
    ctx.fill();
  }
  const def = car.def;
  // Wheels.
  ctx.fillStyle = '#151515';
  for (const [wx, wy] of [[-14, -11], [14, -11], [-14, 11], [14, 11]]) {
    roundRect(ctx, wx - 6, wy - 3, 12, 6, 2);
    ctx.fill();
  }
  // Body by silhouette.
  ctx.fillStyle = def.color;
  ctx.strokeStyle = def.dark;
  ctx.lineWidth = 2;
  if (def.body === 'wedge') {
    ctx.beginPath();
    ctx.moveTo(CAR_LENGTH / 2, 0);
    ctx.lineTo(CAR_LENGTH / 2 - 14, -CAR_WIDTH / 2);
    ctx.lineTo(-CAR_LENGTH / 2, -CAR_WIDTH / 2 + 3);
    ctx.lineTo(-CAR_LENGTH / 2, CAR_WIDTH / 2 - 3);
    ctx.lineTo(CAR_LENGTH / 2 - 14, CAR_WIDTH / 2);
    ctx.closePath();
  } else if (def.body === 'hatch') {
    roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 10);
  } else if (def.body === 'truck') {
    roundRect(ctx, -CAR_LENGTH / 2 - 6, -CAR_WIDTH / 2, CAR_LENGTH + 6, CAR_WIDTH, 6);
  } else {
    roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 8);
  }
  ctx.fill();
  ctx.stroke();
  // Cabin and windshield.
  ctx.fillStyle = 'rgba(20,28,40,0.85)';
  if (def.body === 'truck') {
    roundRect(ctx, 2, -CAR_WIDTH / 2 + 4, 12, CAR_WIDTH - 8, 3);
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 + 3, 12, CAR_WIDTH - 6);
  } else {
    roundRect(ctx, -6, -CAR_WIDTH / 2 + 4, 18, CAR_WIDTH - 8, 4);
    ctx.fill();
  }
  // Player marker: a small white ring and number on the roof.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(def.name[0], -2, 0);
  if (isPlayer) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, CAR_LENGTH / 2 + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, cam) {
  ctx.save();
  ctx.translate(-cam.x * cam.zoom + VIEW_W / 2, -cam.y * cam.zoom + VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  for (const p of particles) {
    ctx.fillStyle = `rgba(${p.color},${(p.life / p.max) * 0.7})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - p.life / p.max), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSun(ctx, lap) {
  const mood = SUNSET[Math.min(lap - 1, 2)];
  const sx = VIEW_W - 150;
  const sy = 60 + mood.sunY * 150;
  const grad = ctx.createRadialGradient(sx, sy, 6, sx, sy, 90);
  grad.addColorStop(0, 'rgba(255,214,120,0.9)');
  grad.addColorStop(0.4, 'rgba(255,160,80,0.45)');
  grad.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffdf8a';
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3a28';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(mood.label.toUpperCase(), sx, sy + 48);
}

/** The race HUD: lap, speed, position, boost, timer and minimap. */
function drawHud(ctx, race) {
  const p = race.player;
  const pos = positionOf(race, p);
  const kmh = Math.round(Math.abs(p.speed) * 0.42);
  ctx.textBaseline = 'alphabetic';
  // Lap + timer, top left.
  ctx.fillStyle = 'rgba(12,14,20,0.72)';
  roundRect(ctx, 16, 14, 250, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, 30, 44);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`TIME ${formatTime(race.time)}`, 30, 66);
  // Speed + position, top right: position on the left of the box, speed on
  // the right, so the two never collide.
  ctx.fillStyle = 'rgba(12,14,20,0.72)';
  roundRect(ctx, VIEW_W - 266, 14, 250, 64, 10);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = pos === 1 ? '#ffd94a' : '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(ordinal(pos), VIEW_W - 250, 48);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${kmh} km/h`, VIEW_W - 30, 48);
  // Boost meter, bottom left.
  ctx.fillStyle = 'rgba(12,14,20,0.72)';
  roundRect(ctx, 16, VIEW_H - 58, 260, 42, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BOOST  [SPACE]', 28, VIEW_H - 20);
  ctx.fillStyle = '#222';
  roundRect(ctx, 150, VIEW_H - 46, 112, 18, 5);
  ctx.fill();
  ctx.fillStyle = p.boosting ? '#ff9a2a' : p.boost > 25 ? '#ffb63c' : '#8a7a5a';
  const bw = Math.max(0, (p.boost / 100) * 112);
  if (bw > 0) {
    roundRect(ctx, 150, VIEW_H - 46, bw, 18, 5);
    ctx.fill();
  }
  if (p.offTrack) {
    ctx.fillStyle = '#ffcf5e';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('OFF TRACK — SLOW', 28, VIEW_H - 66);
  }
  drawMinimap(ctx, race);
}

function drawMinimap(ctx, race) {
  const w = 190;
  const h = 122;
  const x0 = VIEW_W - w - 16;
  const y0 = VIEW_H - h - 16;
  const s = Math.min(w / WORLD_W, h / WORLD_H);
  ctx.fillStyle = 'rgba(12,14,20,0.72)';
  roundRect(ctx, x0, y0, w, h, 10);
  ctx.fill();
  ctx.save();
  ctx.translate(x0 + (w - WORLD_W * s) / 2, y0 + (h - WORLD_H * s) / 2);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(CENTRELINE[0][0], CENTRELINE[0][1]);
  for (let i = 1; i < CENTRELINE.length; i += 1) ctx.lineTo(CENTRELINE[i][0], CENTRELINE[i][1]);
  ctx.closePath();
  ctx.strokeStyle = '#8a8f9a';
  ctx.lineWidth = 26;
  ctx.stroke();
  ctx.strokeStyle = '#e8e4d8';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car === race.player ? '#fff' : car.def.color;
    ctx.beginPath();
    ctx.arc(car.x, car.y, car === race.player ? 16 : 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

function button(ctx, x, y, w, h, label, hover) {
  ctx.fillStyle = hover ? '#ff8a3c' : '#ff6a2a';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  return { x, y, w, h };
}

function drawTitle(ctx, race, input, selected) {
  ctx.fillStyle = 'rgba(10,12,20,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('EMBER DRIFT', VIEW_W / 2, 108);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('SUNSET LOOP  •  3 LAPS BEFORE NIGHT FALLS', VIEW_W / 2, 146);
  ctx.fillStyle = '#dfe3ea';
  ctx.font = '16px sans-serif';
  ctx.fillText('Drift the corners to charge your boost. Beat 4 rivals to the line.', VIEW_W / 2, 178);
  // Car cards.
  const cw = 196;
  const gap = 14;
  const total = CARS.length * cw + (CARS.length - 1) * gap;
  const x0 = (VIEW_W - total) / 2;
  const y0 = 218;
  const cards = [];
  CARS.forEach((car, i) => {
    const x = x0 + i * (cw + gap);
    const hover = input.mouseX >= x && input.mouseX <= x + cw && input.mouseY >= y0 && input.mouseY <= y0 + 190;
    const sel = i === selected;
    ctx.fillStyle = sel ? 'rgba(255,214,138,0.95)' : hover ? 'rgba(255,255,255,0.22)' : 'rgba(12,14,20,0.72)';
    roundRect(ctx, x, y0, cw, 190, 12);
    ctx.fill();
    if (sel) {
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 3;
      roundRect(ctx, x, y0, cw, 190, 12);
      ctx.stroke();
    }
    // Little top-down car drawing on the card.
    ctx.save();
    ctx.translate(x + cw / 2, y0 + 52);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = car.color;
    roundRect(ctx, -22, -11, 44, 22, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,28,40,0.85)';
    roundRect(ctx, -6, -7, 18, 14, 4);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = sel ? '#1a1208' : '#fff';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(car.name, x + cw / 2, y0 + 108);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = sel ? '#5a3a28' : '#c8ccd6';
    ctx.fillText(car.blurb, x + cw / 2, y0 + 130);
    ctx.fillStyle = sel ? '#5a3a28' : '#c8ccd6';
    ctx.fillText(`Top ${Math.round(car.top * 0.42)} km/h`, x + cw / 2, y0 + 152);
    ctx.fillText(`Grip ${car.grip.toFixed(2)}x`, x + cw / 2, y0 + 172);
    cards.push({ x, y: y0, w: cw, h: 190, index: i });
  });
  const btn = button(ctx, VIEW_W / 2 - 130, 448, 260, 56, 'START RACE', input.mouseX >= VIEW_W / 2 - 130 && input.mouseX <= VIEW_W / 2 + 130 && input.mouseY >= 448 && input.mouseY <= 504);
  ctx.fillStyle = '#dfe3ea';
  ctx.font = '15px sans-serif';
  ctx.fillText('Drive: WASD / arrows  •  Drift: SHIFT  •  Boost: SPACE  •  Pause: P  •  Restart: R  •  Mute: M', VIEW_W / 2, 548);
  ctx.fillText('Click a car to pick it, or press ← → then ENTER.', VIEW_W / 2, 574);
  return { cards, button: btn };
}

function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,12,20,0.35)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 120px sans-serif';
  ctx.fillText(n > 0 ? String(n) : 'GO!', VIEW_W / 2, VIEW_H / 2 + 40);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('GET READY — THE SUN IS ALREADY SINKING', VIEW_W / 2, VIEW_H / 2 + 92);
}

function drawResults(ctx, race) {
  const p = race.player;
  const pos = positionOf(race, p);
  ctx.fillStyle = 'rgba(10,12,20,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = pos === 1 ? '#ffd94a' : '#fff';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(pos === 1 ? 'YOU WIN THE SUNSET!' : `FINISHED ${ordinal(pos).toUpperCase()}`, VIEW_W / 2, 96);
  ctx.fillStyle = '#ffd98a';
  ctx.font = '20px sans-serif';
  ctx.fillText(`Sunset Loop  •  ${formatTime(p.finishTime)}  •  Best lap ${formatTime(p.bestLap)}`, VIEW_W / 2, 130);
  const rows = standingsOf(race);
  const x0 = VIEW_W / 2 - 300;
  const y0 = 168;
  ctx.font = '17px sans-serif';
  rows.forEach((car, i) => {
    const y = y0 + i * 46;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
    roundRect(ctx, x0, y, 600, 38, 8);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = car === p ? '#ffd94a' : '#fff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`${ordinal(i + 1)}`, x0 + 16, y + 25);
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(x0 + 84, y + 19, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '18px sans-serif';
    ctx.fillText(car.def.name + (car === p ? '  (YOU)' : ''), x0 + 104, y + 25);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : '—', x0 + 584, y + 25);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dfe3ea';
  ctx.font = '15px sans-serif';
  ctx.fillText('Press R or click below to race again.', VIEW_W / 2, y0 + rows.length * 46 + 36);
}

function standingsOf(race) {
  // Reuse the race module's ordering via progress/finish.
  return [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return (b.progress || 0) - (a.progress || 0);
  });
}

/** Draw one frame. Returns clickable regions for the current screen. */
export function draw(ctx, race, cam, input, selected, dt) {
  updateParticles(dt);
  const lap = Math.min(race.player ? race.player.lap : 1, LAPS);
  drawGround(ctx, cam, lap);
  drawSun(ctx, lap);
  drawTrack(ctx, cam);
  drawParticles(ctx, cam);
  // Cars, worst first so the leader draws on top.
  ctx.save();
  ctx.translate(-cam.x * cam.zoom + VIEW_W / 2, -cam.y * cam.zoom + VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  const order = [...race.cars].sort((a, b) => (a.progress || 0) - (b.progress || 0));
  for (const car of order) drawCar(ctx, car, car === race.player, lap);
  ctx.restore();
  if (race.phase === PHASE_TITLE) return drawTitle(ctx, race, input, selected);
  if (race.phase === PHASE_COUNTDOWN) {
    drawHud(ctx, race);
    drawCountdown(ctx, race);
    return {};
  }
  if (race.phase === PHASE_RESULTS) {
    drawHud(ctx, race);
    drawResults(ctx, race);
    // The button goes on top of the results overlay, not under it.
    const again = button(ctx, VIEW_W / 2 - 130, VIEW_H - 92, 260, 52, 'RACE AGAIN', input.mouseX >= VIEW_W / 2 - 130 && input.mouseX <= VIEW_W / 2 + 130 && input.mouseY >= VIEW_H - 92 && input.mouseY <= VIEW_H - 40);
    return { againButton: again };
  }
  drawHud(ctx, race);
  return {};
}

export { TRACK_LENGTH };
