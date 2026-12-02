// The Sunset Loop track: a closed Catmull-Rom spline through the control points,
// sampled into a dense centreline, with helpers to find where a car is on it.
import { CONTROL_POINTS } from './config.js';

/** One Catmull-Rom segment between p1 and p2, eased by p0 and p3. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Sample the closed spline into evenly spaced centreline points. */
function sampleCentreline(step = 6) {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const raw = [];
  const per = 24;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < per; k += 1) raw.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  // Cumulative length along the raw polyline, then fresh interpolated points
  // every `step` units. Every point here is a new array: nothing aliases raw,
  // so no later step can move a point an earlier step already placed.
  const m = raw.length;
  const cum = [0];
  for (let i = 1; i <= m; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % m];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[m];
  const count = Math.floor(total / step);
  const out = [];
  let seg = 0;
  for (let k = 0; k < count; k += 1) {
    const d = k * step;
    while (seg < m - 1 && cum[seg + 1] < d) seg += 1;
    const a = raw[seg];
    const b = raw[(seg + 1) % m];
    const segLen = cum[seg + 1] - cum[seg] || 1;
    const t = (d - cum[seg]) / segLen;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

export const CENTRELINE = sampleCentreline();
export const TRACK_LENGTH = CENTRELINE.length * 6;

/** Heading of the centreline at sample index i (radians). */
export function headingAt(i) {
  const n = CENTRELINE.length;
  const a = CENTRELINE[((i - 1) % n + n) % n];
  const b = CENTRELINE[(i + 1) % n];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** How sharply the track bends ahead of sample i (0 = straight, 1 = hairpin). */
export function bendAhead(i, ahead = 26) {
  const n = CENTRELINE.length;
  const h0 = headingAt(i);
  const h1 = headingAt((i + ahead) % n);
  let d = h1 - h0;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.min(1, Math.abs(d) / 1.4);
}

/**
 * Nearest centreline sample to (x, y), searching outward from a hint index so a
 * full scan is only needed once. Returns { index, dist, along }.
 */
export function nearestOnTrack(x, y, hint = 0) {
  const n = CENTRELINE.length;
  const norm = (v) => ((v % n) + n) % n;
  let best = norm(hint);
  let bestD = Infinity;
  const scan = (i) => {
    const p = CENTRELINE[norm(i)];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) {
      bestD = d;
      best = norm(i);
    }
  };
  // Walk both ways from the hint until the distance grows twice in a row.
  let grows = 0;
  for (let k = 0; k < n / 2 && grows < 2; k += 1) {
    const before = bestD;
    scan(hint + k);
    scan(hint - k);
    if (bestD >= before) grows += 1;
    else grows = 0;
  }
  // A hint far from the truth still needs one full pass; the walk above only
  // helps when the hint is close, so fall back to a full scan when the best
  // distance is implausible for a car that should be near the road.
  if (bestD > 220 * 220) {
    for (let i = 0; i < n; i += 1) scan(i);
  }
  return { index: best, dist: Math.sqrt(bestD), along: best * 6 };
}

/** Point `ahead` units along the track from sample i, with its heading. */
export function pointAhead(i, ahead) {
  const n = CENTRELINE.length;
  const steps = Math.round(ahead / 6);
  const idx = ((i + steps) % n + n) % n;
  return { x: CENTRELINE[idx][0], y: CENTRELINE[idx][1], heading: headingAt(idx), index: idx };
}
